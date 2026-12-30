import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {ensureProfiles} from './cloud/profile-migration.mjs';
import {fastApi} from './cloud/fast-api.mjs';

test('PWA admits only fingerprinted UI files and excludes private data',()=>{
 const context={self:{addEventListener(){}}};
 runInNewContext(readFileSync('public/sw.js','utf8'),context);
 for(const path of ['/chunks/study-aabbccddeeff.css','/chunks/admin-aabbccddeeff.css','/chunks/shop-aabbccddeeff.css','/chunks/interface-123456789abc.css','/chunks/common-aB_8356-.js','/assets/opt-cat-123456789abc.webp'])
  assert.ok(context.immutableAsset(path));
 for(const path of ['/api/session','/api/login','/api/admin/data','/api/attempts/1','/assets/questions.png','/app.js','/version.json'])
  assert.equal(context.immutableAsset(path),false);
});

test('D1 migration skips a second cold start and serves distinct student sessions in three reads',async t=>{
 process.env.STUDY_DB=':memory:';
 process.env.HOST='127.0.0.1';
 delete process.env.STUDY_ADMIN_PASSWORD;
 const server=await import('./server.mjs');
 const {db}=server.localStorageContext();
 t.after(()=>server.closeDatabase());
 assert.ok(db instanceof DatabaseSync);
 db.exec('CREATE TABLE IF NOT EXISTS app_revision(id PRIMARY KEY, revision); INSERT OR IGNORE INTO app_revision VALUES (1,0)');
 let trips=0,batches=0;
 const DB={
  prepare(sql){
   let args=[];
   return {bind(...params){args=params;return this},
    first(){trips++;return db.prepare(sql).get(...args)},
    all(){return {results:db.prepare(sql).all(...args)}}};
  },
  async batch(stmts){
   trips++;batches++;
   db.exec('BEGIN');
   try{
    const result=stmts.map(stmt=>stmt.all());
    db.exec('COMMIT');
    return result;
   }catch(e){db.exec('ROLLBACK');throw e}
  }
 };
 await ensureProfiles(DB);
 await ensureProfiles({...DB});
 assert.equal(batches,1);
 for(const [sql,index] of [
  ['SELECT * FROM attempts WHERE ended IS NULL AND deadline<=123','attempts_pending_deadline'],
  ['SELECT * FROM lumi_logins WHERE owner=2 ORDER BY id DESC LIMIT 30','logins_by_owner_recent'],
  ['SELECT key FROM sessions WHERE user=2 AND expires>0','sessions_by_user_expiry'],
  ["SELECT owner FROM password_requests WHERE state='pending' AND expires>0",'recovery_by_state_expiry']
 ])assert.ok(db.prepare('EXPLAIN QUERY PLAN '+sql).all().some(r=>r.detail.includes(index)),index);
 const accounts=Array.from({length:50},(_,i)=>{
  const id=i+100;
  const token=createHash('sha256').update('synthetic-'+id).digest('hex');
  db.prepare("INSERT INTO users(id,username,first,last,password,role,created,seen) VALUES(?,?,?,?,'disabled','user',0,?)").run(id,'test'+id,'A','B',Date.now());
  db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(token,id,Date.now()+60000);
  db.prepare('INSERT INTO grants VALUES(?,1)').run(id);
  return {id,token};
 });
 for(const size of [30,50]){
  trips=0;
  await Promise.all(accounts.slice(0,size).map(async ({id,token})=>{
   const res=await fastApi({DB},{method:'GET',headers:{}},new URL('https://test/api/session?study=1&notesMonth=2026-12'),{},token,new Headers());
   assert.equal(res.value.user.id,id);
   assert.equal(res.value.home.course.id,1);
   assert.deepEqual(Object.keys(res.value.courses[0]).sort(),['id','logo','major','majorName','name']);
  }));
  t.diagnostic(size+' concurrent synthetic dashboard requests, D1 calls: '+trips);
  assert.equal(trips,3*size);
 }
});
