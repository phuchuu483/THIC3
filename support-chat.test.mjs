import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {supportRequest,supportStore} from './support-chat.mjs';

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
