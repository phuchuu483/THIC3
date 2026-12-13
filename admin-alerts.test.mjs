import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {generateKeyPairSync,randomBytes} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {deliverMail,pushChat,validDevice} from './admin-delivery.mjs';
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
  return path==='/login'?response.headers.get('set-cookie').split(';')[0]:result;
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
 for(const [owner,mode] of [[user,'training'],[user,'testing'],[user,'mock'],[admin,'testing']]){
  const a=await req(owner,'/attempts',{course,mode,lesson:1});
  const submit='/attempts/'+a.id+'/submit';
  await req(owner,submit,{});await req(owner,submit,{});
 }
 const feed=await req(admin,'/admin/alerts');
 assert.equal(feed.unread,2);assert.equal(feed.pending,2);
 assert.deepEqual(feed.items.map(a=>a.mode).sort(),['mock','testing']);
 await req(admin,'/admin/alerts/read',{id:feed.items[0].id});
 assert.equal((await req(admin,'/admin/alerts')).unread,1);
 const sent=[];
 const fake=async(url,options)=>{
  assert.equal(url,'https://api.resend.com/emails');
  assert.deepEqual(JSON.parse(options.body).to,['admin@example.org']);
  sent.push(options.headers['Idempotency-Key']);
  return {ok:sent.length!==1};
 };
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
 const msg=await req(user,'/chat',{body:'Tin nhắn thử'});
 assert.equal((await req(admin,'/admin/chat-unread')).unread,1);
 let pushes=0;
 await pushChat(delivery,env,msg.id,async(url,options)=>{
  assert.equal(url,sub.endpoint);assert.match(options.headers.authorization,/^vapid /);
  assert.equal(options.headers['content-encoding'],'aes128gcm');
  pushes++;return {status:201,ok:true};
 });
 assert.equal(pushes,1);
 const student=(await req(admin,'/admin/data')).users.find(u=>u.username==='user');
 await req(admin,'/admin/chats/'+student.id+'?read=1',{through:msg.id});
 assert.equal((await req(admin,'/admin/chat-unread')).unread,0);
 await req(admin,'/logout',{});
 assert.equal(db.prepare('SELECT count(*) AS n FROM admin_devices').get().n,0);
});
