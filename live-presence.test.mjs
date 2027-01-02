import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {onlineStudentsQuery} from './cloud/live-presence.mjs';

function presenceDB(){
 const db=new DatabaseSync(':memory:');
  db.exec(`
   CREATE TABLE users(id,username,first,last,seen,role,active);
   CREATE TABLE sessions(key,user,expires);
   CREATE TABLE live_study_tabs(session_key,attempt,reported,closed);
   CREATE TABLE attempts(id,user,ended,deadline,position,questions,answers,course,lesson,mode,started);
   CREATE TABLE majors(id,active); CREATE TABLE courses(id,name,major);
   CREATE TABLE student_rewards(owner,entry,equipped);
   CREATE TABLE shop_products(id,image);
  `);
 return db;
}

test('Chỉ cảnh báo khi mất tín hiệu trên bài đang làm, tự gỡ khi kết nối lại',()=>{
 const db=presenceDB();
 try {
  db.exec(`
   INSERT INTO users VALUES(1,'demo','An','Lê',1000,'user',1);
   INSERT INTO sessions VALUES('abc',1,999999);
   INSERT INTO attempts VALUES(1,1,NULL,NULL,1,'[1,2]','[0,null]',1,1,'testing',1000);
   INSERT INTO live_study_tabs VALUES('abc',1,1000,0);
  `);
  function read(time){
   const [sql,...args]=onlineStudentsQuery(time);
   const row=db.prepare(sql).get(...args);
   return [row.online,row.interrupted,row.attempt];
  }
  db.exec("INSERT INTO majors VALUES(1,0); INSERT INTO courses VALUES(1,'Hidden',1)");
  assert.deepEqual(read(75000),[1,0,null]);
  assert.deepEqual(read(77000),[0,0,null]);
  db.exec('UPDATE majors SET active=1');
  assert.deepEqual(read(75000),[1,0,1]);
  assert.deepEqual(read(77000),[0,1,null]);
  assert.deepEqual(read(602000),[0,0,null]);
  db.exec('UPDATE live_study_tabs SET reported=78000');
  assert.deepEqual(read(79000),[1,0,1]);
  db.exec('UPDATE live_study_tabs SET closed=1');
  assert.deepEqual(read(160000),[0,0,null]);
  db.exec('UPDATE live_study_tabs SET closed=0; UPDATE attempts SET ended=80000');
  assert.deepEqual(read(160000),[0,0,null]);
  db.exec('UPDATE attempts SET ended=NULL,deadline=100000');
  assert.deepEqual(read(160000),[0,0,null]);
 } finally {db.close();}
});

test('Online đang làm bài, Online chưa mở bài, mất tín hiệu, Offline rồi đến lần hoạt động gần nhất',()=>{
 const db=presenceDB();
 try {
  db.exec(`
   INSERT INTO users VALUES
    (1,'offline','','',99000,'user',1),(2,'lost','','',1000,'user',1),
    (3,'idle','','',98000,'user',1),(4,'doing','','',80000,'user',1),
    (5,'idle-new','','',99000,'user',1);
   INSERT INTO sessions VALUES('a',2,200000),('b',3,200000),('c',4,200000),('d',5,200000);
   INSERT INTO attempts VALUES(1,2,NULL,NULL,0,'[1]','[null]',1,1,'testing',500),
     (2,4,NULL,NULL,0,'[1]','[null]',1,1,'testing',500);
   INSERT INTO live_study_tabs VALUES('a',1,1000,0),('b',NULL,98000,0),('c',2,80000,0),('d',NULL,99000,0);
  `);
  const [sql,...params]=onlineStudentsQuery(100000);
  assert.deepEqual(db.prepare(sql).all(...params).map(u=>u.username),['doing','idle-new','idle','lost','offline']);
 } finally {db.close();}
});
