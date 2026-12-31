import {test} from 'node:test';
import assert from 'node:assert/strict';
import {preview} from './preview-account-lookup.mjs';

test('local lookup, enrollment, teacher approval and PIN replacement',async t=>{
 t.mock.timers.enable({apis:['Date'],now:Date.now()});
 const {server,db,demo}=await preview();
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(()=>server.close());
 const path='/account-lookup',admin='/admin'+path,username='minhan.demo';
 const info={name:'  NGUYEN  Minh An ',room:'3/1'};
 async function call(route,data,cookie='',status=200){
  const result=await fetch('http://127.0.0.1:'+server.address().port+'/api'+route,{
   method:data?'POST':'GET',headers:{cookie,'content-type':'application/json'},body:JSON.stringify(data)
  });
  const body=await result.json();
  assert.equal(result.status,status,body.error);
  return {...body,cookie:result.headers.get('set-cookie')?.split(';')[0]};
 }
 await call(admin,undefined,'',403);
 for(const room of ['0/1','3/0','10/1','3/10'])await call(path,{...info,room,action:'check'},'',400);
 assert.equal((await call(path,{...info,action:'check'})).existing,false);
 const draft={...info,action:'find',pin:'0934'};
 const found=await call(path,draft);
 assert.equal(found.username,username);
 assert(!('password' in found));
 assert.equal(found.temporary,undefined);
 assert.equal(db.prepare('SELECT COUNT(*) n FROM student_pins').get().n,0);
 const setup={username,password:demo[username],action:'set-pin',pin:draft.pin,confirm:draft.pin};
 const student=await call('/login',setup);
 await call(admin,undefined,student.cookie,403);
 const first=await call(path,draft);
 assert.equal(first.existing,true);
 const login=({temporary})=>({username,action:'lookup-login',password:temporary.password,ticket:temporary.ticket});
 assert.match(first.temporary.password,/^\d{8}$/);
 await call('/login',{...login(first),ticket:'a'.repeat(64)},'',401);
 t.mock.timers.tick(300001);
 await call('/login',login(first),'',401);
 const replaced=await call(path,draft);
 const current=await call(path,draft);
 await call('/login',login(replaced),'',401);
 const concurrent=await Promise.all([1,2].map(()=>fetch('http://127.0.0.1:'+server.address().port+'/api/login',{
  method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(login(current))
 })));
 assert.deepEqual(concurrent.map(r=>r.status).sort(),[200,401]);
 await call('/login',login(current),'',401);
 const beforeReset=await call(path,draft);
 await call(path,{...draft,pin:'1000'},'',400);
 const request={...info,action:'request'};
 await call(path,request);await call(path,request);
 const teacher=await call('/login',{username:'admin',password:demo.admin,action:'password'});
 const owner=db.prepare('SELECT id FROM users WHERE username=?').get(username).id;
 const assign={action:'assign',owner,username,room:'4/1',previous:'3/1'};
 await call(admin,assign,student.cookie,403);
 await call(admin,{...assign,room:'0/2'},teacher.cookie,400);
 assert.equal((await call(admin,{action:'classes'},teacher.cookie))[0].room,'3/1');
 const list=await call(admin,undefined,teacher.cookie);
 assert.equal(list[0].username,username);assert(!list[1]);
 await call(admin,{id:list[0].id,approve:false},teacher.cookie);
 await call(path,request);
 const id=(await call(admin,undefined,teacher.cookie))[0].id;
 const {pin}=await call(admin,{id,approve:true},teacher.cookie);
 assert.match(pin,/^\d{4}$/);
 await call('/login',login(beforeReset),'',401);
 await call(admin,{id,approve:true},teacher.cookie,409);
 assert.notEqual(pin,draft.pin);
 assert.equal((await call('/login',{username,action:'pin',pin:draft.pin})).step,'pin');
 assert.equal((await call('/login',{username,action:'pin',pin})).role,'user');
 await call(admin,assign,teacher.cookie);
 await call(admin,assign,teacher.cookie,409);
 await call(path,{...info,action:'check'},'',400);
 assert.equal((await call(path,{...info,room:'4/1',action:'check'})).existing,true);
 await call(admin,{...assign,previous:'4/1',room:'3/1'},teacher.cookie);
 db.exec(`INSERT INTO users(username,first,last,password,role,created)
 SELECT 'other',first,last,password,role,created FROM users WHERE username='minhan.demo';
 INSERT INTO lookup_classes VALUES(last_insert_rowid(),'3/1')`);
 await call(path,draft,'',409);
 db.exec("UPDATE lookup_classes SET room='4/2' WHERE owner=(SELECT id FROM users WHERE username='other')");
 const firstTime={...info,room:'4/2'};
 await call(path,{...firstTime,action:'request'});
 const enrollment=(await call(admin,undefined,teacher.cookie))[0];
 assert.equal(enrollment.existing,false);
 const grant=await call(admin,{id:enrollment.id,approve:true},teacher.cookie);
 const enrolled=await call(path,{...firstTime,action:'find',pin:grant.pin});
 assert.equal(enrolled.username,'other');
 assert.equal((await call('/login',{...login(enrolled),username:'other'})).role,'user');
});
