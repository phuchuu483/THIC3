import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createServer} from 'node:http';
import {scheduledSupport,supportLogin,supportRequest,supportStore} from './support-chat.mjs';

test('HTTP: liên hệ không đăng nhập, chuyển đến hộp thư admin và kết thúc',async t=>{
 process.env.STUDY_DB=':memory:';
 process.env.HOST='127.0.0.1';
 delete process.env.STUDY_ADMIN_PASSWORD;
 delete process.env.VAPID_PRIVATE_KEY;
 const {handleRequest,closeDatabase}=await import('./server.mjs');
 const server=createServer(handleRequest);
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(()=>{server.closeAllConnections();server.close();closeDatabase()});
 const base='http://127.0.0.1:'+server.address().port;
 const api=(path,cookie='',body)=>fetch(base+'/api/'+path,{method:body?'POST':'GET',
  headers:{cookie,'content-type':'application/json'},body:JSON.stringify(body)});
 const start=await api('support','',{action:'start',name:'QA',group:'5A',topic:'Testing',text:'Xin chào'});
 assert.equal(start.status,200);
 const guest=start.headers.get('set-cookie').split(';')[0];
 const {room:{id}}=await start.json();
 const link=await fetch(base+'/admin?support='+id,{redirect:'manual'});
 assert.equal(link.status,303);
 assert.equal(link.headers.get('location'),'/?support='+id);
 assert.equal((await api('admin/support',guest)).status,403);
 assert.equal((await (await api('support')).json()).room,null);
 const login=await api('login','',{username:'admin',password:'1'});
 const admin=login.headers.get('set-cookie').split(';')[0];
 const inbox=async()=>(await (await api('admin/support',admin)).json()).rooms;
 assert.equal((await inbox())[0].unread,1);
 assert.equal((await api('admin/support',admin,{action:'read',id})).status,200);
 assert.equal((await inbox())[0].unread,0);
 await api('admin/support',admin,{action:'send',id,text:'Thầy cô đã nhận'});
 const {room}=await (await api('support',guest)).json();
 assert.equal(room.messages.at(-1).text,'Thầy cô đã nhận');
 await api('admin/support',admin,{action:'resolve',id});
 assert.deepEqual(await inbox(),[]);
 assert.equal((await (await api('support',guest)).json()).room,null);
});

test('Thông báo mở lại đúng hội thoại sau khi đăng nhập admin',()=>{
 const id='a'.repeat(32);
 const url=new URL('https://example.org/admin?support='+id+'&extra=a');
 assert.equal(supportLogin(url),'/?support='+id);
 url.searchParams.set('support','không hợp lệ');
 assert.equal(supportLogin(url),'/');
});

test('Hẹn giờ xóa từng hội thoại kể cả khi không có người truy cập',async t=>{
 const db=new DatabaseSync(':memory:');
 t.after(()=>db.close());
 let now=1000,due;
 const storage={
  sql:{exec:(sql,...args)=>({toArray:()=>db.prepare(sql).all(...args)})},
  transactionSync:fn=>{db.exec('BEGIN');try{const r=fn();db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}},
  setAlarm:async time=>{due=time}
 };
 const service=scheduledSupport(storage,()=>now);
 const start=fresh=>service.handle({staff:false,action:'start',name:'Test',group:'5A',text:'Test',topic:'Test',source:'local',fresh,key:''});
 const one=await start('first');
 now+=2000;
 const two=await start('second');
 const tick=async expected=>{
  assert.equal(due,expected);
  now=due;due=undefined;
  await scheduledSupport(storage,()=>now).alarm();
 };
 await tick(3601000);
 await tick(3603000);
 await service.handle({staff:true,action:'send',id:one.alert,text:'Phản hồi'});
 await tick(86401000);
 assert.deepEqual(db.prepare('SELECT id FROM rooms').all().map(r=>r.id),[two.alert]);
 await tick(86403000);
 assert.equal(due,undefined);
 assert.equal(db.prepare('SELECT count(*) n FROM rooms').get().n,0);
});

test('Khách chỉ xem được chat của mình, admin đọc và trả lời, xóa sau 24 giờ',async t=>{
 const db=new DatabaseSync(':memory:');
 t.after(()=>db.close());
 const store=supportStore((sql,...args)=>db.prepare(sql).all(...args));
 const start=Date.now(),day=86400000;
 let now=start;
 const alerts=[];
 function call(cookie,body,staff=false,admin=false){
  return supportRequest({cookie,ip:'local',secure:true,body,admin,path:staff?'/api/admin/support':'/api/support',
   method:body?'POST':'GET',dispatch:x=>store.handle(x,now),notify:x=>alerts.push(x),
   fail:(status,message)=>{throw Object.assign(Error(message),{status})}});
 }
 const guest={action:'start',name:'Test',group:'5A',topic:'Bài học',text:'Xin chào'};
 const first=await call('',guest);
 assert.match(first.cookie,/HttpOnly; SameSite=Strict; Secure/);
 const cookie=first.cookie.split(';')[0],id=first.data.room.id;
 assert.equal(store.next(),start+3600000);
 assert.deepEqual(alerts,[{kind:'support',id}]);
 assert.equal((await call(cookie,guest)).data.room.id,id);
 assert.equal((await call('')).data.room,null);
 await assert.rejects(call('',{action:'send',id,text:'Test'}),{status:410});
 await assert.rejects(call(cookie,undefined,true),{status:403});
 await assert.rejects(call(cookie,{action:'read',id}),{status:400});
 const other=await call('',guest);
 assert.notEqual(other.data.room.id,id);
 await call(other.cookie.split(';')[0],{action:'end'});
 await call(cookie,{action:'send',text:'Em cần hỗ trợ'});
 assert.equal(alerts.length,2);
 const admin=body=>call('',body,true,true);
 const rows=(await admin()).data.rooms;
 assert.equal(rows.length,1);
 assert.equal(rows[0].unread,2);
 assert.equal(rows[0].ticket,undefined);
 assert.equal((await admin({action:'read',id})).data.room.messages.length,2);
 assert.equal((await admin()).data.rooms[0].unread,0);
 now+=3600000;
 store.clean(now);
 assert.equal(store.next(),start+day);
 await admin({action:'send',id,text:'Đã nhận'});
 assert.equal((await call(cookie)).data.room.messages.at(-1).staff,true);
 await assert.rejects(call(cookie,{action:'send',text:'a'.repeat(501)}),{status:400});
 for(let i=0;i<10;i++)await call(cookie,{action:'send',text:'Test'});
 await assert.rejects(call(cookie,{action:'send',text:'Test'}),{status:429});
 assert.equal(alerts.length,3);
 now=start+day;
 assert.equal((await call(cookie)).data.room,null);
 assert.deepEqual((await admin()).data.rooms,[]);
 await assert.rejects(admin({action:'read',id}),{status:410});
 store.clean(now);
 assert.equal(store.next(),null);
 assert.equal(db.prepare('SELECT count(*) n FROM rooms').get().n,0);
});
