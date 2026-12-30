import test from 'node:test';
import assert from 'node:assert/strict';
import init from 'sql.js';
import {DatabaseSync} from 'node:sqlite';
import {policy,restore,seal,snapshot,unseal} from './archive.mjs';
test('Vietnam schedule and retention',()=>{
 const t=Date.parse('2026-05-31T10:00:00Z');
 assert.deepEqual(policy(t),{kind:'month',expires:Date.parse('2027-05-31T10:00:00Z'),verify:true});
 assert.equal(policy(t-86400000).kind,'day');
 assert.equal(policy(t-21600000).kind,'6h');
 assert.equal(policy(t,true).kind,'manual');
});
test('D1 batch, authenticated encryption, offline restore',async()=>{
 const db=new DatabaseSync(':memory:');
 db.exec("CREATE TABLE t(id INTEGER PRIMARY KEY AUTOINCREMENT,x BLOB);INSERT INTO t(x) VALUES (x'0123'); CREATE TRIGGER a AFTER INSERT ON t BEGIN SELECT 1; END;");
 const data=await snapshot({prepare:sql=>({all:()=>({success:true,results:JSON.parse(JSON.stringify(db.prepare(sql).all(),(_,v)=>v instanceof Uint8Array?[...v]:v))})}),batch:qs=>qs.map(q=>q.all())});
 const key=crypto.getRandomValues(new Uint8Array(32));
 const file=await seal(key,data);
 const SQL=await init();
 const copy=new SQL.Database(restore(SQL,await unseal(key,file)));
 assert.deepEqual(copy.exec('SELECT id,hex(x) FROM t')[0].values,[[1,'0123']]);
 copy.close();db.close();
 new Uint8Array(file)[25]^=1;
 await assert.rejects(unseal(key,file));
});
