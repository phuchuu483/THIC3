import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';

test('Mở khóa và lưu số dư admin khi thiếu ví trong dữ liệu local',async t=>{
 process.env.STUDY_DB=':memory:';
 process.env.HOST='127.0.0.1';
 delete process.env.STUDY_ADMIN_PASSWORD;
 const {handleRequest,localStorageContext,closeDatabase}=await import('./server.mjs');
 const {db}=localStorageContext();
 const server=createServer(handleRequest);
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(()=>{server.closeAllConnections();server.close();closeDatabase()});
 const origin='http://127.0.0.1:'+server.address().port+'/api';
 let cookie='';
 async function request(path,body,status=200,method='POST'){
  const res=await fetch(origin+path,{method,headers:{cookie,'content-type':'application/json'},body:JSON.stringify(body)});
  assert.equal(res.status,status);
  if(path==='/login')cookie=res.headers.get('set-cookie').split(';')[0];
  return res.json();
 }
 const actor=await request('/login',{username:'admin',password:'1'});
 const account=db.prepare("SELECT id,username,first,last,role,active FROM users WHERE username='admin'").get();
 assert.equal(actor.role,'admin');
 const tables=['point_balance','coin_balance','rank_points','rank_coins'];
 const amounts=()=>tables.map(table=>db.prepare('SELECT amount FROM '+table+' WHERE owner=?').get(account.id)?.amount);
 assert.ok(amounts().every(Number.isSafeInteger));
 for(const table of tables)db.prepare('DELETE FROM '+table+' WHERE owner=?').run(account.id);
 const path='/admin/users/'+account.id;
 const proof={enabled:true,adminPassword:'1'};
 await request(path+'/unlock-balances',{...proof,adminPassword:'incorrect'},403);
 await request('/admin/users/999999/unlock-balances',proof,404);
 const permit=await request(path+'/unlock-balances',proof);
 assert.deepEqual(permit.before,{points:0,rankPoints:0,coins:0,rankCoins:0,streak:0});
 for(const table of tables)assert.equal(db.prepare('SELECT amount FROM '+table+' WHERE owner=?').get(account.id),undefined);
 const values={...permit.before,points:25,coins:4};
 const save=(permit,values,status=200)=>request(path,{...account,active:true,grants:[],
  adjustment:{...permit,enabled:true,values}},status,'PUT');
 await save({...permit,signature:'invalid'},values,403);
 await save(permit,{...values,streak:-1},400);
 assert.deepEqual(amounts(),[undefined,undefined,undefined,undefined]);
 await save(permit,values);
 assert.deepEqual(amounts(),[25,4,0,0]);
 const next=await request(path+'/unlock-balances',proof);
 assert.deepEqual(next.before,values);
 await save(permit,{...values,points:30},409);
 await save(next,{...values,rankPoints:10,rankCoins:2});
 assert.deepEqual((await request(path+'/unlock-balances',proof)).before,{...values,rankPoints:10,rankCoins:2});
 db.prepare('DELETE FROM rank_coins WHERE owner=?').run(account.id);
 const partial=await request(path+'/unlock-balances',proof);
 assert.deepEqual(partial.before,{...values,rankPoints:10});
 db.prepare('UPDATE coin_balance SET amount=7 WHERE owner=?').run(account.id);
 await save(partial,partial.before);
 assert.deepEqual(amounts(),[25,7,10,0]);
 const repaired=await request(path+'/unlock-balances',proof);
 await save(repaired,{...repaired.before,streak:3});
 assert.deepEqual((await request(path+'/unlock-balances',proof)).before,{...repaired.before,streak:3});
});
