import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {economy,localDay} from './learning-plus.mjs';

test('Economy uses Vietnamese calendar days and keeps today separate',t=>{
 const db=new DatabaseSync(':memory:');
 t.after(()=>db.close());
 db.exec(`
  CREATE TABLE users(id,role,username);
  CREATE TABLE student_rewards(created,entry,amount,title);
  CREATE TABLE coin_balance(owner,amount);
  CREATE TABLE learner_xp(owner,level,xp);
  CREATE TABLE rank_points(owner,amount);
  CREATE TABLE learning_log(owner,stamp,xp);
 `);
 const midnight=Date.parse('2026-12-25T00:00:00+07:00');
 const insert=db.prepare('INSERT INTO student_rewards VALUES (?,?,?,?)');
 for(const age of [0,6,7,29,30,89,90]){
  const stamp=midnight-age*86400000;
  insert.run(stamp,'shop:cat',-10,'Cat');
  insert.run(stamp,'daily:read',20,'Read');
 }
 const report=days=>economy((sql,...args)=>db.prepare(sql).all(...args),sql=>db.prepare(sql).get(),midnight+1000,days);
 assert.equal(report().days,30);
 for(const [days,count] of [[7,2],[30,4],[90,6]]){
  const r=report(days);
  assert.equal(r.flows.length,count);
  assert.equal(r.flows[0].day,localDay(midnight)-days+1);
  assert.equal(r.top[0].n,count);
  assert.equal(r.top[0].product,'cat');
  assert.equal(r.tasks[0].n,count);
  assert.equal(r.source[0].n,20);
 }
});
