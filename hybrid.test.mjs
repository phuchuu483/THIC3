import {createHash} from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {hybridCloud} from './storage/hybrid-cloud.mjs';
import {pullCatalog,pushRooms} from './storage/hybrid-local.mjs';
import {adminSync} from './storage/admin-sync.mjs';
import {exchange,reconcileCloud} from './storage/exchange.mjs';
import {setupRooms} from './exam-rooms.mjs';
import {startupFile} from './storage/startup.mjs';
import {registerHooks} from 'node:module';
import {fileURLToPath} from 'node:url';

function fixture(t){
 const local=new DatabaseSync(':memory:'),cloud=new DatabaseSync(':memory:');
 for(const db of [local,cloud]){
  t.after(()=>db.close());
  db.exec(`CREATE TABLE majors(id INTEGER PRIMARY KEY,name UNIQUE,active INTEGER DEFAULT 1);
  CREATE TABLE courses(id INTEGER PRIMARY KEY,name,size,active,major);
  CREATE TABLE course_timing(course INTEGER PRIMARY KEY,testing_minutes);
  CREATE TABLE users(id INTEGER PRIMARY KEY,username UNIQUE,first,last,email,password,created,active,chat_allowed,role,seen);
  CREATE TABLE sessions(user);
  CREATE TABLE grants(user,course,PRIMARY KEY(user,course));
  CREATE TABLE questions(id INTEGER PRIMARY KEY,course,slot,body,options,answer,explanation,source,active,UNIQUE(course,slot));
  CREATE TABLE attempts(id INTEGER PRIMARY KEY,user,course,mode,lesson,signature,questions,answers,marks,position,started,deadline,ended,correct,percent);
  CREATE TABLE app_revision(id,revision CHECK(revision>=0));
  INSERT INTO app_revision VALUES(1,1);
  CREATE TABLE play_stations(secret);
  INSERT INTO play_stations VALUES('local-only');`);
  db.exec(readFileSync(new URL('./storage/exchange.sql',import.meta.url),'utf8'));
 }
 setupRooms(local);
 cloud.exec(readFileSync(new URL('./storage/hybrid.sql',import.meta.url),'utf8'));
 cloud.exec(`INSERT INTO majors(id,name) VALUES(1,'IT');
 INSERT INTO courses VALUES(2,'Spark',30,1,1);
 INSERT INTO course_timing VALUES(2,45);
 INSERT INTO users VALUES(1,'admin','','',NULL,'secret',1,1,1,'admin',0),(2,'student','Test','Mock',NULL,'hash',10,1,1,'user',0);
 INSERT INTO grants VALUES(2,2);
 WITH RECURSIVE nums(n) AS (VALUES(1) UNION ALL SELECT n+1 FROM nums WHERE n<105)
 INSERT INTO questions SELECT n,2,n,'Test','["A","B"]',0,'','',1 FROM nums;`);
 const d1={
  prepare(sql){
   const s=cloud.prepare(sql);
   let args=[];
   return {bind(...values){args=values;return this},first:()=>s.get(...args),all:()=>({results:s.all(...args)})};
  },
  batch(stmts){
   cloud.exec('BEGIN');
   try{const rows=stmts.map(s=>s.all());cloud.exec('COMMIT');return rows}
   catch(e){cloud.exec('ROLLBACK');throw e}
  }
 };
 const send=body=>hybridCloud(d1,body);
 const origin='https://example.test',safe={backup:async()=>({})};
 const pull=()=>pullCatalog(local,origin,send,safe);
 return {local,cloud,d1,send,origin,safe,pull};
}
test('Hybrid pages, identity, revocation, no admin or LAN export',async t=>{
 const {local,cloud,pull,send}=fixture(t);
 assert.equal(await pull(),true);
 assert.equal(local.prepare('SELECT count(*) n FROM questions').get().n,105);
 assert.equal(local.prepare('SELECT count(*) n FROM users').get().n,1);
 await assert.rejects(send({action:'page',table:'play_stations',offset:0}));
 cloud.exec('UPDATE users SET seen=1');
 assert.equal(await pull(),false);
 local.exec('INSERT INTO sessions VALUES(2)');
 cloud.exec("UPDATE users SET password='new' WHERE id=2; DELETE FROM grants; UPDATE questions SET body='changed' WHERE id=105");
 await pull();
 assert.equal(local.prepare('SELECT body FROM questions WHERE id=105').get().body,'changed');
 assert.equal(local.prepare('SELECT * FROM sessions').get(),undefined);
 assert.equal(local.prepare('SELECT * FROM grants').get(),undefined);
 cloud.exec("DELETE FROM questions WHERE id=105; INSERT INTO questions VALUES(110,2,105,'New','[]',0,'','',1)");
 await pull();
 assert.equal(local.prepare('SELECT id FROM questions WHERE slot=105').get().id,110);
 assert.equal(local.prepare('SELECT active FROM questions WHERE id=105').get().active,0);
 cloud.exec('DELETE FROM users WHERE id=2');
 await pull();
 assert.equal(local.prepare('SELECT active FROM users WHERE id=2').get().active,0);
});
test('No partial apply on interrupted snapshot, failed backup, identity or origin mismatch',async t=>{
 const {local,cloud,origin,send,safe,pull}=fixture(t);
 await assert.rejects(pullCatalog(local,origin,send,{backup(){throw Error('disk')}}));
 await assert.rejects(pullCatalog(local,origin,async body=>{
  if(body.offset===100)cloud.exec('UPDATE questions SET answer=1 WHERE id=1');
  return send(body);
 },safe));
 assert.equal(local.prepare('SELECT * FROM courses').get(),undefined);
 await pull();
 await assert.rejects(pullCatalog(local,'https://different.test',send,safe));
 local.exec("UPDATE users SET role='admin' WHERE id=2");
 cloud.exec("UPDATE courses SET name='New'; UPDATE users SET created=999 WHERE id=2");
 await assert.rejects(pull());
 assert.equal(local.prepare('SELECT name FROM courses').get().name,'Spark');
 assert.equal(local.prepare('SELECT role FROM users').get().role,'admin');
});
test('Hybrid scheduler without wallets, room publication, lost ACK and retry',async t=>{
 const {local,cloud,d1,send,origin,safe}=fixture(t);
 const manage=adminSync({db:local},()=>({origin,hybrid:send,wallets:false,
  send:async req=>{const result=await exchange(d1,req);await reconcileCloud(d1);return result}}),safe,()=>{});
 const run=()=>manage({action:'run',origin},1);
 assert.equal((await run()).last.updated,true);
 local.exec(`UPDATE lumi_hybrid SET since=1;
 INSERT INTO exam_rooms(id,title,course,subject,lesson,opens,starts,ends,total) VALUES(1,'Sample',2,'Spark',1,1,10,30,30);
 INSERT INTO exam_seats(room,student,name,questions,answers,joined,submitted,correct) VALUES(1,2,'Test','[]','[]',11,20,27);
 `);
 const rows=Array.from({length:30},(_,i)=>({id:i+1,body:'Test',options:['A','B'],answer:0}));
 const sig=createHash('sha256').update(JSON.stringify(rows.map(q=>q.id))).digest('hex');
 local.prepare(`INSERT INTO attempts(user,course,mode,lesson,signature,questions,answers,marks,position,started,correct)
 VALUES(2,2,'testing',1,?,?,?,'[]',0,10,30)`).run(sig,JSON.stringify(rows),JSON.stringify(rows.map(()=>0)));
 local.exec('UPDATE attempts SET ended=20');
 assert.equal((await run()).last.sent,1);
 assert.equal(cloud.prepare('SELECT percent FROM attempts').get().percent,100);
 assert.equal(cloud.prepare('SELECT * FROM lumi_room_scores').get(),undefined);
 local.exec('UPDATE exam_rooms SET released=1');
 await assert.rejects(pushRooms(local,async req=>{await send(req);throw Error('offline')}));
 assert.equal((await run()).last.rooms,1);
 assert.equal((await run()).last.rooms,0);
 assert.deepEqual(cloud.prepare('SELECT correct FROM lumi_room_scores').all().map(r=>r.correct),[27]);
});

test('Hybrid startup and Pages require independent server credentials',async t=>{
 const {d1,origin}=fixture(t);
 const hook=registerHooks({load(url,ctx,next){
  if(url.endsWith('/sql-wasm-browser.wasm'))return {format:'module',shortCircuit:true,
   source:"import {readFileSync} from 'node:fs';export default new WebAssembly.Module(readFileSync(new URL(import.meta.url)))"};
  return next(url,ctx);
 }});
 t.after(()=>hook.deregister());
 const {onRequest}=await import('./functions/api/[[route]].js');
 const env={DB:d1,LUMI_SYNC_IMPORT:'1',LUMI_SYNC_HYBRID:'1',LUMI_SYNC_KEY:'a'.repeat(64),LUMI_HYBRID_KEY:'b'.repeat(64),
  LUMI_SYNC_AUTOSTART:'1',LUMI_SYNC_ORIGIN:origin,STUDY_DB:fileURLToPath(import.meta.url)};
 assert.equal(startupFile(env),env.STUDY_DB);
 assert.throws(()=>startupFile({...env,LUMI_HYBRID_KEY:env.LUMI_SYNC_KEY}));
 const call=(key,headers={})=>onRequest({env,request:new Request(origin+'/api/lumi-hybrid',{
  method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+key,...headers},
  body:JSON.stringify({action:'page',table:'users',offset:0})})});
 assert.equal((await call(env.LUMI_SYNC_KEY)).status,403);
 assert.equal((await call(env.LUMI_HYBRID_KEY,{Origin:origin})).status,403);
 const response=await call(env.LUMI_HYBRID_KEY);
 assert.equal(response.status,200);
 assert.equal(response.headers.get('cache-control'),'no-store');
 assert.deepEqual((await response.json()).rows.map(r=>r.id),[2]);
 env.LUMI_SYNC_HYBRID='0';
 assert.equal((await call(env.LUMI_HYBRID_KEY)).status,403);
});
