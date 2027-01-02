import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {directRead,rankingQuery,localRead,readPlan} from './cloud/reads.mjs';
import {changes,eventSQL} from './cloud/events.mjs';
import {communityTables} from './community.mjs';
import {fail} from './api.mjs';

function fixture(t){
 const db=new DatabaseSync(':memory:');
 t.after(()=>db.close());
 db.exec(`
  CREATE TABLE users(id INTEGER PRIMARY KEY,role,username,first,last,email,active,seen,chat_allowed);
  CREATE TABLE sessions(key,user,expires);
  CREATE TABLE chat_messages(id INTEGER PRIMARY KEY,owner,sender,body,reply,sent);
  CREATE TABLE chat_unread(viewer,message);
<<<<<<< HEAD
  CREATE TABLE user_notices(id INTEGER PRIMARY KEY,recipient,seen,revision,body,history_id,training_note);
  CREATE TABLE training_notes(owner,reply,replied,id,course);
  CREATE TABLE attempts(ended,id,user,course,percent,mode DEFAULT 'testing');
  CREATE TABLE learning_log(attempt,owner,points);
  CREATE TABLE attempt_points(id,points);
  CREATE TABLE majors(id INTEGER PRIMARY KEY,active); INSERT INTO majors VALUES(1,1);
  CREATE TABLE courses(id INTEGER PRIMARY KEY,active,name,major DEFAULT 1);
=======
  CREATE TABLE user_notices(id INTEGER PRIMARY KEY,recipient,seen,revision);
  CREATE TABLE training_notes(owner,reply,replied);
  CREATE TABLE attempts(ended,id,user,course,percent,lesson,mode,questions,answers);
  CREATE TABLE courses(id INTEGER PRIMARY KEY,active,name);
>>>>>>> 0d1c7072e70187689a219707295ee53f246be23b
  CREATE TABLE grants(user INTEGER,course INTEGER);
  CREATE TABLE rank_points(owner,amount);
  CREATE TABLE rank_coins(owner,amount);
  CREATE TABLE student_rewards(owner,amount,course INTEGER,created,entry,equipped);
  CREATE TABLE shop_products(id,image);
  CREATE TABLE point_balance(owner,amount);
  CREATE TABLE coin_balance(owner,amount);
  CREATE TABLE Streak(owner,day);
  CREATE TABLE streak_adjustments(owner,day,value);
  INSERT INTO users VALUES(1,'admin','admin','A','B','',1,0,1);
  INSERT INTO courses(id,active,name) VALUES(1,1,'IC3'),(2,1,'Logistics');
  INSERT INTO sessions VALUES('admin',1,9999999999999),('me',6,9999999999999),('expired',6,1);
  INSERT INTO chat_messages VALUES(1,2,2,'private',0,100),(2,6,1,'reply',1,101);
  INSERT INTO chat_unread VALUES(6,2),(1,1);
  INSERT INTO user_notices(id,recipient,seen,revision) VALUES(1,6,0,0),(2,2,0,0);
 `);
 for(const [name,columns] of Object.entries(communityTables))db.exec(`CREATE TABLE ${name} (${columns})`);
 for(let id=2;id<=7;id++){
  db.prepare("INSERT INTO users VALUES(?,'user','test','C','D','',?,0,1)").run(id,id===7?0:1);
  db.prepare('INSERT INTO grants VALUES(?,1)').run(id);
  db.prepare('INSERT INTO rank_points VALUES(?,?)').run(id,id===7?100:10);
  db.prepare('INSERT INTO student_rewards VALUES(?,?,1,?,?,0)').run(id,10-id,Date.now(),'earn');
 }
 const sql=[];
 const remote={prepare(query){
  sql.push(query);
  const stmt=db.prepare(query);
  return {args:[],bind(...args){this.args=args;return this},
   first(){return stmt.get(...this.args)},all(){return {results:stmt.all(...this.args)}},run(){return stmt.run(...this.args)}};
 }};
 return {db,sql,read:(path,key='me')=>directRead(remote,key,new URL('https://example.org/api/'+path),fail)};
}

test('Friend badge counts only delivered messages from current friends and emits updates',async t=>{
 const {db,read}=fixture(t);
 const snapshot=()=>db.prepare(eventSQL).get('me',Date.now());
 const before=snapshot();
 db.exec(`INSERT INTO club_people(id,room) VALUES(2,'A'),(3,'A'),(4,'A'),(6,'A');
 INSERT INTO club_links(room,a,b,state) VALUES('A',2,6,'friend'),('A',3,6,'friend'),('A',4,6,'block');
 INSERT INTO club_posts(id,room,author,peer,kind,hidden) VALUES
 ('a','A',2,6,'chat',0),('b','A',2,6,'chat',0),('c','A',3,6,'chat',0),
 ('d','A',4,6,'chat',0),('e','A',2,6,'chat',2),('f','A',6,2,'chat',0);
 INSERT INTO club_marks SELECT peer,id,'unread' FROM club_posts;`);
 const after=snapshot();
 assert.deepEqual(changes(before,after),['friend-chat']);
 assert.deepEqual(await read('chat/unread?friends=1'),{unread:1,friends:{2:2,3:1}});
 db.exec("DELETE FROM club_marks WHERE post IN ('a','b')");
 assert.deepEqual(await read('chat/unread?friends=1'),{unread:1,friends:{3:1}});
 assert.deepEqual(changes(after,snapshot()),['friend-chat']);
});

test('Direct reads authenticate and scope chat and notices without a snapshot',async t=>{
 const {read,sql}=fixture(t);
 assert.equal(await read('session?study=1'),undefined);
 assert.equal(await read('student-rewards'),undefined);
 assert.equal(sql.length,0);
 await assert.rejects(read('chat','expired'),{status:401});
 await assert.rejects(read('admin/chats/2'),{status:403});
 await assert.rejects(read('admin/training-notes?count=1'),{status:403});
 await assert.rejects(read('chat?after=-1'),{status:400});
 const thread=await read('chat?thread=1');
 assert.deepEqual(thread.messages.map(x=>x.body),['reply']);
 assert.equal(thread.adminName,'B A');
 assert.deepEqual(await read('chat?after=2'),[]);
 assert.equal((await read('chat/unread')).unread,1);
 assert.equal((await read('admin/chat-unread','admin')).unread,1);
 assert.equal((await read('admin/chats','admin')).find(x=>x.id===2).unread,1);
 assert.deepEqual(await read('notices'),{unread:1,through:1,items:[],more:false});
 assert.equal((await read('session')).presence.online,1);
 assert.ok(!sql.some(q=>/SELECT \*|sqlite_schema|FROM questions/i.test(q)));
});

test('Dashboard is private and counters use one authenticated D1 query',async t=>{
 const {db,sql,read}=fixture(t);
 await assert.rejects(read('admin/dashboard'),{status:403});
 await assert.rejects(read('admin/activity'),{status:403});
 db.prepare('INSERT INTO streak_adjustments VALUES(6,?,8)').run(Math.floor((Date.now()+25200000)/86400000));
 assert.equal((await read('admin/activity','admin')).find(row=>row.id===6).streak,8);
 await read('session');
 const before=sql.length;
 assert.equal((await read('session')).presence.online,1);
 assert.equal(sql.length-before,1);
 await assert.rejects(read('admin/chat-unread'),{status:403});
<<<<<<< HEAD
 db.prepare('INSERT INTO attempts(ended,id,user,course,percent) VALUES(?,1,2,1,95)').run(Date.now());
=======
 db.prepare(`INSERT INTO attempts VALUES(?,1,2,1,95,4,'testing','[1,2,3]','[0,null,1]')`).run(Date.now());
>>>>>>> 0d1c7072e70187689a219707295ee53f246be23b
 const stats=await read('admin/dashboard','admin');
 assert.equal(stats.daily[0].total,1);
 const {course,lesson,mode,answered,size,room}=stats.recent[0];
 assert.deepEqual([course,lesson,mode,answered,size,room],['IC3',4,'testing',2,3,null]);
 db.exec("CREATE TABLE lookup_classes(owner PRIMARY KEY,room); INSERT INTO lookup_classes VALUES(2,'4/1')");
 const dashboard=()=>localRead(readPlan(new URL('https://test/api/admin/dashboard'),{role:'admin'},fail,true),
  (sql,...args)=>db.prepare(sql).all(...args));
 assert.equal(dashboard().recent[0].room,'4/1');
 db.exec('DELETE FROM lookup_classes');
 assert.equal(dashboard().recent[0].room,null);
 for(const path of ['chat/unread','notices','admin/chat-unread','admin/training-notes?count=1']){
  const n=sql.length;
  await read(path,path.startsWith('admin/')?'admin':'me');
  assert.equal(sql.length-n,1);
 }
});

test('Ranking returns the podium and actual personal position, scopes access and preserves ties',async t=>{
 const {read,db}=fixture(t);
 await assert.rejects(read('ranking?course=2&period=week'),{status:404});
 for(const period of ['week','points']){
  const rows=await read('ranking?course=1&period='+period);
  assert.deepEqual(rows.map(r=>[r.id,r.position]),[[2,1],[3,2],[4,3],[6,5]]);
  assert.equal((await read('ranking?course=1&period='+period+'&all=1')).length,5);
 }
 const [sql,...args]=rankingQuery(1,'week',6,true,Date.now()+8*86400000);
 assert.deepEqual(db.prepare(sql).all(...args),[]);
});

test('Event stream separates notice, chat, read receipt and deletion',t=>{
 const {db}=fixture(t);
 const current=()=>db.prepare(eventSQL).get('me',Date.now());
 let previous=current();
 assert.deepEqual(changes(null,previous),[]);
 db.exec('UPDATE user_notices SET revision=1 WHERE id=1');
 assert.deepEqual(changes(previous,current()),['notice']);
 previous=current();
 db.exec('DELETE FROM chat_unread WHERE viewer=6');
 assert.deepEqual(changes(previous,current()),['read']);
 previous=current();
 db.exec("INSERT INTO chat_messages VALUES(3,6,1,'more',1,102)");
 assert.deepEqual(changes(previous,current()),['changed']);
 previous=current();
 db.exec('DELETE FROM chat_messages WHERE owner=6');
 assert.deepEqual(changes(previous,current()),['reset']);
});
