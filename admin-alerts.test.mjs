import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {generateKeyPairSync,randomBytes} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {deliverMail,pushChat,pushExams,validDevice,recoveryProof} from './admin-delivery.mjs';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

function keys(){
 const jwk=generateKeyPairSync('ec',{namedCurve:'prime256v1'}).privateKey.export({format:'jwk'});
 return {publicKey:Buffer.concat([Buffer.from([4]),Buffer.from(jwk.x,'base64url'),Buffer.from(jwk.y,'base64url')]).toString('base64url'),privateKey:jwk.d};
}
test('Email tùy chọn, quyền admin, kết quả và gửi thử qua transport giả lập',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'thic3-alerts-'));
 process.env.STUDY_DB=join(dir,'test.sqlite');
 process.env.HOST='127.0.0.1';
 delete process.env.STUDY_ADMIN_PASSWORD;
 const k=keys();
 const env={ADMIN_EMAIL:'admin@example.org',RESEND_API_KEY:'test',MAIL_FROM:'test@example.org',VAPID_PUBLIC_KEY:k.publicKey,VAPID_PRIVATE_KEY:k.privateKey};
 Object.assign(process.env,env);
 const {handleRequest,closeDatabase}=await import('./server.mjs');
 const db=new DatabaseSync(process.env.STUDY_DB);
 db.exec('PRAGMA foreign_keys=ON');
 const delivery={rows:(sql,...args)=>db.prepare(sql).all(...args),write:(sql,...args)=>db.prepare(sql).run(...args).changes};
 const server=createServer(handleRequest);
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(()=>{server.closeAllConnections();server.close();db.close();closeDatabase();rmSync(dir,{recursive:true,force:true,maxRetries:3,retryDelay:100});});
 const origin='http://127.0.0.1:'+server.address().port+'/api';
 async function req(cookie,path,body,status=200,method=body?'POST':'GET'){
  const response=await fetch(origin+path,{method,body:JSON.stringify(body),headers:{cookie,'content-type':'application/json'}});
  const result=await response.json();
  assert.equal(response.status,status,JSON.stringify(result));
  return path==='/login'&&response.ok?response.headers.get('set-cookie').split(';')[0]:result;
 }
 const admin=await req('','/login',{username:'admin',password:'1'});
 const user=await req('','/login',{username:'user',password:'UserLocal2026!'});
 const course=(await req(admin,'/admin/data')).courses[0].id;
 const profile={fullName:'Học sinh thử'};
 await req(user,'/profile',{...profile,email:'invalid'},400);
 assert.equal((await req(user,'/profile',{...profile,email:'abc@example.org'})).email,'abc@example.org');
 assert.equal((await req(user,'/profile',profile)).email,'abc@example.org');
 assert.equal((await req(user,'/profile',{...profile,email:''})).email,null);
 const account={username:'learner',fullName:'Nguyễn An',role:'user',password:'abc',confirm:'abc',email:'sample@example.org',grants:[course]};
 const {id}=await req(admin,'/admin/users',account);
 assert.equal((await req(admin,'/admin/data')).users.find(u=>u.id===id).email,account.email);
 await req(admin,'/admin/users/'+id,{...account,email:'edit@example.org'},200,'PUT');
 assert.equal((await req(admin,'/admin/data')).users.find(u=>u.id===id).email,'edit@example.org');
 await req(user,'/admin/alerts',undefined,403);
 for(const [owner,mode] of [[user,'training'],[user,'testing'],[user,'testing'],[admin,'testing']]){
  const a=await req(owner,'/attempts',{course,mode,lesson:1});
  const submit='/attempts/'+a.id+'/submit';
  await req(owner,submit,{});await req(owner,submit,{});
 }
 const feed=await req(admin,'/admin/alerts');
 assert.equal(feed.unread,2);assert.equal(feed.pending,2);
 assert.deepEqual(feed.items.map(a=>a.mode).sort(),['testing','testing']);
 await req(admin,'/admin/alerts/read',{id:feed.items[0].id});
 assert.equal((await req(admin,'/admin/alerts')).unread,1);
 const sent=[];
 const fake=async(url,options)=>{
  assert.equal(options.redirect,'manual');
  assert.equal(url,'https://api.resend.com/emails');
  assert.deepEqual(JSON.parse(options.body).to,['admin@example.org']);
  sent.push(options.headers['Idempotency-Key']);
  return {ok:sent.length!==1};
 };
 await deliverMail(delivery,{...env,EXAM_MAIL_FROM_MS:Date.now()+10000},fake);
 await deliverMail(delivery,{},fake);
 assert.equal(sent.length,0);
 await Promise.all([deliverMail(delivery,env,fake),deliverMail(delivery,env,fake)]);
 assert.equal(sent.length,2);assert.equal((await req(admin,'/admin/alerts')).pending,1);
 db.exec('UPDATE exam_mail SET due=0 WHERE sent IS NULL');
 await deliverMail(delivery,env,fake);
 assert.equal(sent.length,3);assert.equal(sent[2],sent[0]);
 assert.equal((await req(admin,'/admin/alerts')).pending,0);
 const sub={endpoint:'https://fcm.googleapis.com/fcm/send/test',keys:{p256dh:keys().publicKey,auth:randomBytes(16).toString('base64url')}};
 assert.ok(validDevice(sub));
 await req(user,'/admin/devices',sub,403);
 await req(admin,'/admin/devices',{...sub,endpoint:'https://invalid.example/'},400);
 await req(admin,'/admin/devices',sub);
 assert.equal(db.prepare('SELECT count(*) n FROM exam_push').get().n,0);
 for(const mode of ['testing','training','testing']){
  const a=await req(user,'/attempts',{course,mode,lesson:1});
  await req(user,'/attempts/'+a.id+'/submit',{});
  await req(user,'/attempts/'+a.id+'/submit',{});
 }
 const queued=()=>db.prepare('SELECT count(*) n FROM exam_push').get().n;
 assert.equal(queued(),2);
 let examCalls=0;
 const sendExam=async(url,options)=>{
  assert.equal(options.redirect,'manual');
  assert.equal(url,sub.endpoint);
  assert.match(options.headers.authorization,/^vapid /);
  assert.equal(options.headers['content-encoding'],'aes128gcm');
  return ++examCalls===1?{status:503,ok:false}:{status:201,ok:true};
 };
 await Promise.all([pushExams(delivery,env,sendExam),pushExams(delivery,env,sendExam)]);
 assert.equal(examCalls,2);
 assert.equal(queued(),1);
 db.exec('UPDATE exam_push SET due=0');
 await pushExams(delivery,env,sendExam);
 assert.equal(queued(),0);
 assert.equal(examCalls,3);
 const msg=await req(user,'/chat',{body:'Tin nhắn thử'});
 assert.equal((await req(admin,'/admin/chat-unread')).unread,1);
 let pushes=0;
 await pushChat(delivery,env,msg.id,async(url,options)=>{
  assert.equal(options.redirect,'manual');
  assert.equal(url,sub.endpoint);assert.match(options.headers.authorization,/^vapid /);
  assert.equal(options.headers['content-encoding'],'aes128gcm');
  pushes++;return {status:201,ok:true};
 });
 assert.equal(pushes,1);
 const student=(await req(admin,'/admin/data')).users.find(u=>u.username==='user');
 await req(admin,'/admin/chats/'+student.id+'?read=1',{through:msg.id});
 assert.equal((await req(admin,'/admin/chat-unread')).unread,0);
 const reset='/password-recovery',review='/admin'+reset;
 const apple={...sub,endpoint:'https://web.push.apple.com/test'};
 await req(admin,'/admin/devices',apple);
 await req(user,'/admin/devices/test',{endpoint:apple.endpoint},403);
 await req(admin,'/admin/devices/test',{endpoint:'https://web.push.apple.com/unknown'},409);
 const start={action:'request',username:'user',subscription:sub};
 await req('',reset,{...start,username:'admin'},400);
 await req(user,review,undefined,403);
 const first=await req('',reset,start);
 const [pending]=await req(admin,review);
 const sessionKey=db.prepare('SELECT session_key FROM admin_devices WHERE endpoint=?').get(sub.endpoint).session_key;
 assert.deepEqual(await req(admin,review+'?request='+pending.id),[pending]);
 assert.deepEqual(await req(admin,review+'?request=missing'),[]);
 await req(admin,review,{id:pending.id,approve:true,proof:recoveryProof('other',pending.id)},403);
 assert.equal(pending.username,'user');
 await req('',reset,start,429);
 await req(user,review,{id:pending.id,approve:true},403);
 const check=ticket=>req('',reset,{action:'status',ticket});
 assert.equal((await check('unknown')).state,'expired');
 assert.equal((await check(first.ticket)).state,'pending');
 assert.equal((await check(first.ticket)).code,undefined);
 const deliveries=[];
 async function send(kind,id=pending.id){
  await pushChat(delivery,env,{kind,id},async(url,options)=>{
   assert.equal(options.headers['content-encoding'],'aes128gcm');
   assert.equal(options.redirect,'manual');
   deliveries.push(url);
   return {ok:true,status:201};
  });
 }
 await send('support','a'.repeat(32));
 assert.deepEqual(deliveries.sort(),[sub.endpoint,apple.endpoint].sort());
 deliveries.length=0;
 await send('recovery-request');
 assert.deepEqual(deliveries.sort(),[sub.endpoint,apple.endpoint].sort());
 deliveries.length=0;
 await req(admin,review,{id:pending.id,approve:false,proof:recoveryProof(sessionKey,pending.id)});
 await send('recovery-result');
 assert.deepEqual(deliveries,[sub.endpoint]);
 const denied=await check(first.ticket);
 assert.equal(denied.state,'denied');
 assert.equal(denied.temporary,undefined);
 assert.equal((await req(user,'/session')).user.username,'user');
 await req(admin,review,{id:pending.id,approve:true},409);
 db.exec('UPDATE password_requests SET created=created-61000');
 const {ticket}=await req('',reset,{action:'request',username:'user'});
 const [next]=await req(admin,review);
 deliveries.length=0;
 await send('recovery-request',next.id);
 assert.deepEqual(deliveries.sort(),[sub.endpoint,apple.endpoint].sort());
 await req('','/login',{action:'set-pin',username:'user',password:'UserLocal2026!',pin:'0123',confirm:'0123'});
 await req(admin,review,{id:next.id,approve:true,proof:recoveryProof(sessionKey,pending.id)},403);
 await req(admin,review,{id:next.id,approve:true,proof:recoveryProof(sessionKey,next.id)});
 assert.equal((await req(user,'/session')).user,null);
 assert.equal(db.prepare('SELECT count(*) n FROM student_pins').get().n,0);
 const approved=await check(ticket);
 assert.equal(approved.temporary,'lumi2026');
 assert.equal(approved.username,'user');
 for(const password of ['UserLocal2026!',approved.temporary])
  await req('','/login',{username:'user',password},401);
 const finish={ticket,action:'finish',temporary:approved.temporary,password:'NewLocal2026!',confirm:'NewLocal2026!'};
 await req('',reset,{...finish,temporary:'invalid'},400);
 assert.equal((await req('',reset,finish)).state,'done');
 assert.equal((await req('',reset,finish)).state,'expired');
 await req('','/login',{username:'user',password:finish.password});
 await req(admin,'/logout',{});
 assert.equal(db.prepare('SELECT count(*) AS n FROM admin_devices').get().n,0);
});

test('Recovery actions target a single request and fall back to the matching popup',async()=>{
 const {runInNewContext}=await import('node:vm');
 const {readFileSync}=await import('node:fs');
 const handlers={},posts=[],notices=[],opened=[];
 const self={
  Notification:{maxActions:2},
  addEventListener:(name,handler)=>handlers[name]=handler,
  registration:{showNotification:(title,options)=>notices.push(options)},
  clients:{matchAll:async()=>[],openWindow:url=>opened.push(url)}
 };
 let status=200;
 const fetch=async(path,options)=>{
  posts.push({path,credentials:options.credentials,...JSON.parse(options.body)});
  return {status,ok:status===200,json:async()=>({ok:true})};
 };
 runInNewContext(readFileSync(new URL('./public/sw.js',import.meta.url),'utf8'),{self,URL,fetch,AbortSignal});
 let done;
 const waitUntil=p=>{done=p};
 async function push(id){
  handlers.push({data:{json:()=>({kind:'recovery-request',id,proof:'a'.repeat(64),created:Date.now()})},waitUntil});
  await done;
  return notices.at(-1);
 }
 async function click(notification,action){
  handlers.notificationclick({notification:{...notification,close(){}},action,waitUntil});
  await done;
 }
 const a=await push('1'.repeat(32)),b=await push('2'.repeat(32));
 assert.notEqual(a.tag,b.tag);
 assert.equal(a.actions.map(x=>x.title).join(','),'Đồng ý,Từ chối');
 await click(b,'deny');
 await click(a,'approve');
 assert.equal(opened.length,0);
 assert.deepEqual(posts.map(p=>[p.id,p.approve]),[[b.data.id,false],[a.data.id,true]]);
 assert.ok(posts.every(p=>p.path==='/api/admin/password-recovery'&&p.credentials==='same-origin'&&p.proof===a.data.proof));
 status=403;
 await click(a,'approve');
 assert.match(notices.at(-1).body,/đăng nhập/);
 status=409;
 await click(a,'deny');
 assert.match(notices.at(-1).body,/hết hạn/);
 delete self.Notification;
 const ios=await push(a.data.id);
 assert.equal(ios.actions,undefined);
 await click(ios,'');
 assert.deepEqual(opened,['/admin?recovery='+a.data.id]);
 assert.equal(posts.length,4);
});

test('Exam notification hides results and opens the admin bell',async()=>{
 const {runInNewContext}=await import('node:vm');
 const {readFileSync}=await import('node:fs');
 const handlers={};
 let notice,opened,focused;
 const self={
  addEventListener:(name,callback)=>handlers[name]=callback,
  registration:{showNotification:(title,options)=>{notice={title,...options}}},
  clients:{matchAll:async()=>[],openWindow:url=>{opened=url}}
 };
 runInNewContext(readFileSync(new URL('./public/sw.js',import.meta.url),'utf8'),{self,URL});
 let done;
 const waitUntil=promise=>{done=promise};
 handlers.push({data:{json:()=>({kind:'exam',attempt:11,student:'PRIVATE',score:'PRIVATE'})},waitUntil});
 await done;
 assert.equal(notice.tag,'exam-11');
 assert.ok(!JSON.stringify(notice).includes('PRIVATE'));
 const notification={...notice,close(){}};
 handlers.notificationclick({notification,waitUntil});
 await done;
 assert.equal(opened,'/admin?exams=1');
 self.clients.matchAll=async()=>[{url:'https://example.org/admin',focus:async()=>{},postMessage:m=>{focused=m.kind}}];
 handlers.notificationclick({notification,waitUntil});
 await done;
 assert.equal(focused,'open-exams');
 self.clients.matchAll=async()=>[];
 handlers.push({data:{json:()=>({kind:'push-test'})},waitUntil});
 await done;
 assert.equal(notice.data.kind,'push-test');
 const supportId='b'.repeat(32);
 handlers.push({data:{json:()=>({kind:'support',id:supportId,text:'PRIVATE',name:'PRIVATE'})},waitUntil});
 await done;
 assert.match(notice.title,/Khẩn cấp/);
 assert.ok(!JSON.stringify(notice).includes('PRIVATE'));
 handlers.notificationclick({notification:{...notice,close(){}},waitUntil});
 await done;
 assert.equal(opened,'/admin?support='+supportId);
 self.clients.matchAll=async()=>[{url:'https://example.org/admin',focus:async()=>{},postMessage:m=>{focused=m}}];
 handlers.notificationclick({notification:{...notice,close(){}},waitUntil});
 await done;
 assert.equal(focused.kind,'open-support');
 assert.equal(focused.id,supportId);
 self.clients.matchAll=async()=>[];
 for(const kind of ['recovery-request','recovery-result']){
  handlers.push({data:{json:()=>({kind,password:'PRIVATE',username:'PRIVATE'})},waitUntil});
  await done;
  assert.equal(notice.tag,kind);
  assert.ok(!JSON.stringify(notice).includes('PRIVATE'));
  handlers.notificationclick({notification:{...notice,close(){}},waitUntil});
  await done;
  assert.equal(opened,kind==='recovery-request'?'/admin':'/');
 }
});
