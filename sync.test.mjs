import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {round,exchange,reconcileLocal,reconcileCloud,authorize} from './storage/exchange.mjs';

function fixture(t){
 const db=new DatabaseSync(':memory:');
 t.after(()=>db.close());
 db.exec(`CREATE TABLE attempts(id INTEGER PRIMARY KEY,user,course,mode,lesson,signature,questions,answers,marks,position,started,deadline,ended,correct,percent);
 CREATE TABLE users(id,username,created,active,role);
 CREATE TABLE majors(id INTEGER PRIMARY KEY,active); INSERT INTO majors VALUES(1,1);
 CREATE TABLE courses(id,name,active,size,major DEFAULT 1);
 CREATE TABLE questions(id,course,slot,body,options,answer,active);
 CREATE TABLE grants(user,course);
 CREATE TABLE app_revision(id,revision CHECK(revision>=0));
 INSERT INTO app_revision VALUES(1,1);
 INSERT INTO courses(id,name,active,size) VALUES(1,'IC3 Spark Level 3',1,30),(2,'Logistics',1,30);
 INSERT INTO questions VALUES(1,1,1,'Question','["Yes","No"]',0,1),(2,2,1,'Question','["Yes","No"]',0,1);
 CREATE TABLE awards(id);
 CREATE TRIGGER award AFTER UPDATE OF ended ON attempts BEGIN INSERT INTO awards VALUES(NEW.id); END;`);
 db.exec(readFileSync(new URL('./storage/exchange.sql',import.meta.url),'utf8'));
 for(let id=1;id<=60;id++){
  db.prepare("INSERT INTO users VALUES(?,?,123,1,'user')").run(id,'student'+id);
  db.prepare('INSERT INTO grants VALUES(?,?)').run(id,id%2+1);
 }
 return db;
}
function submit(db,id,time){
 const course=id%2+1,questions=JSON.stringify([{id:course,body:'Question',options:['No','Yes'],answer:1}]);
 const signature=createHash('sha256').update(JSON.stringify([course])).digest('hex');
 const row=db.prepare("INSERT INTO attempts(user,course,mode,lesson,signature,questions,answers,marks,position,started) VALUES(?,?,?,1,?,?,'[1]','[]',0,?)").run(id,course,id%2?'testing':'training',signature,questions,time);
 db.prepare('UPDATE attempts SET correct=1,ended=? WHERE id=?').run(time+100,row.lastInsertRowid);
}
function remote(db){
 return {
  prepare(sql){
   const query=(...args)=>({all:()=>({results:db.prepare(sql).all(...args)})});
   return {...query(),bind:query};
  },
  batch(stmts){
   db.exec('BEGIN');
   try{const result=stmts.map(s=>s.all());db.exec('COMMIT');return result}
   catch(e){db.exec('ROLLBACK');throw e}
  }
 };
}
const count=(db,sql)=>db.prepare('SELECT count(*) AS n FROM '+sql).get().n;
test('60 students, both subjects, bidirectional retry after lost acknowledgement, no second settlement',async t=>{
 const a=fixture(t),b=fixture(t),cloud=remote(b);
 const send=async data=>{const result=await exchange(cloud,data);await reconcileCloud(cloud);return result};
 for(let i=1;i<=60;i++){submit(a,i,500);submit(b,i,1000)}
 await assert.rejects(round(a,async()=>{throw Error('offline')}));
 await assert.rejects(round(a,async data=>{await send(data);throw Error('lost ack')}));
 assert.equal(count(a,'lumi_outbox WHERE delivered IS NULL'),60);
 a.exec("UPDATE users SET username='renamed' WHERE id=1;UPDATE courses SET name='renamed' WHERE id=2");
 await round(a,send);
 a.exec("UPDATE users SET username='student1' WHERE id=1;UPDATE courses SET name='Logistics' WHERE id=2");
 for(let i=0;i<7;i++){await round(a,send);reconcileLocal(a)}
 for(const db of [a,b]){
  assert.equal(count(db,'attempts'),120);
  assert.equal(count(db,'lumi_outbox'),60);
  assert.equal(count(db,"lumi_inbox WHERE state='accepted'"),60);
  assert.equal(count(db,'awards'),60);
 }
});
test('invalid response rolls back, wrong student or course stays isolated',async t=>{
 const a=fixture(t),b=fixture(t),cloud=remote(b);
 submit(a,1,1);submit(b,2,2);submit(b,3,3);
 a.exec("UPDATE users SET created=456 WHERE id=2;UPDATE questions SET answer=1 WHERE id=2");
 await assert.rejects(round(a,async data=>{const r=await exchange(cloud,data);r.pull[1].digest='bad';return r}));
 assert.equal(count(a,'lumi_inbox'),0);
 assert.equal(count(a,'lumi_outbox WHERE delivered IS NULL'),1);
 await round(a,data=>exchange(cloud,data));reconcileLocal(a);
 assert.equal(count(a,"lumi_inbox WHERE state='identity'"),1);
 assert.equal(count(a,"lumi_inbox WHERE state='questions'"),1);
 assert.equal(count(a,'attempts'),1);
 assert.equal(authorize('Bearer undefined',undefined),false);
 assert.equal(authorize('Bearer '+('a'.repeat(64)),'b'.repeat(64)),false);
});
