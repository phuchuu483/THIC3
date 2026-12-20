import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {fastApi} from './cloud/fast-api.mjs';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

test('Lumi community D1 access and moderation', async t=>{
 const dir=mkdtempSync(join(tmpdir(),'lumi-fast-'));
 let db;
 t.after(()=>{db?.close();rmSync(dir,{recursive:true,force:true});});
 process.env.STUDY_DB=join(dir,'test.db');
 delete process.env.STUDY_ADMIN_PASSWORD;
 (await import('./server.mjs')).closeDatabase();
 db=new DatabaseSync(process.env.STUDY_DB);

 db.exec('CREATE TABLE IF NOT EXISTS app_revision(id PRIMARY KEY, revision CHECK(revision>=0)); INSERT OR IGNORE INTO app_revision VALUES(1,0)');
 const DB={
  prepare(sql){
   const stmt=db.prepare(sql);
   let args=[];
   return {bind(...a){args=a;return this},first:()=>stmt.get(...args),run:()=>stmt.run(...args),
    all:()=>({results:stmt.all(...args),meta:{last_row_id:db.prepare('SELECT last_insert_rowid() AS id').get().id}})};
  },batch:stmts=>stmts.map(s=>s.all())
 };
 let key;
 const headers=new Headers();
 async function call(path,data){
  const req={method:data?'POST':'GET',headers:{},socket:{remoteAddress:'local'}};
  const r=await fastApi({DB},req,new URL('https://test/api/'+path),data||{},key,headers);
  assert.ok(r,path);
  return r.value;
 }
 async function login(username,password){
  await call('login',{username,password});
  key=createHash('sha256').update(headers.get('Set-Cookie').split(';')[0].split('=')[1]).digest('hex');
 }
 const act=(action,p={})=>call('community',{action,...p});
 const manage=(action,p)=>call('community?admin=1',{action,...p});
 await login('admin','1');
 const {people,cfg}=await call('community?admin=1');
 const [a,b]=people.map(p=>p.id).sort((a,b)=>a-b);
 db.prepare('INSERT INTO club_people(id,room) VALUES(?,?)').run(a,'Lớp 5.5');
 await manage('createRooms',{names:['5A','5B','Lớp  5.3','Lớp 5.10']});
 await assert.rejects(manage('createRooms',{names:['5C','5a']}));
 await assert.rejects(manage('createRooms',{names:['5D','5D']}));
 await assert.rejects(manage('assign',{room:'5A',ids:[a,999999]}));
 await manage('assign',{room:'5a',ids:[a,b]});
 const roster=await call('community?admin=1');
 assert.deepEqual(roster.rooms,['5A','5B','Lớp 5.3','Lớp 5.5','Lớp 5.10']);
 assert.ok(roster.people.every(p=>p.room==='5A'));
 await manage('assign',{room:'',ids:[b]});
 assert.equal((await call('community?admin=1')).people.find(p=>p.id===b).room,'');
 await manage('assign',{room:'5A',ids:[b]});
 await manage('config',{cfg:{...cfg,gifts:true}});
 const info=await call('community');
 const me=db.prepare("select id from users where username='admin'").get().id;
 const other=a+b-me;
 assert.equal(info.people.length,2);
 await assert.rejects(act('chat',{target:other,body:'Chào'}));
 await act('invite',{target:other,agree:true,hello:info.greetings[0]});
 await assert.rejects(act('accept',{target:other}));
 const post=await act('post',{kind:'Hỏi đáp',body:'Chụp màn hình thế nào?'});
 await login('user','UserLocal2026!');
 await assert.rejects(call('community?admin=1'));
 await assert.rejects(manage('createRooms',{names:['5C']}));
 await act('accept',{target:me});
 const msg={target:me,body:'@Lumi chụp màn hình'};
 await act('chat',msg);
 assert.match((await call('community?peer='+me))[0].bot,/Shift/);
 await assert.rejects(act('chat',{...msg,body:'đồ ngu'}));
 const answer=await act('comment',{root:post.id,body:'Thử Windows + Shift + S nhé!'});
 await act('like',{id:post.id,on:true});
 await act('flag',{id:post.id,reason:'Kiểm tra'});
 await login('admin','1');
 await act('helpful',{id:answer.id});
 assert.equal((await call('community')).posts.find(p=>p.id===answer.id).helpful,1);
 await manage('assign',{room:'5B',ids:[other]});
 await assert.rejects(call('community?peer='+other));
 await manage('assign',{room:'5A',ids:[other]});
 db.prepare('UPDATE coin_balance SET amount=500 WHERE owner=?').run(me);
 const balance=()=>db.prepare('SELECT amount FROM coin_balance WHERE owner=?').get(me).amount;
 await act('gift',{target:other,coins:50});
 assert.equal(balance(),450);
 await assert.rejects(act('gift',{target:other,coins:50}));
 db.prepare('INSERT OR IGNORE INTO grants VALUES(?,1)').run(me);
 db.prepare('INSERT OR IGNORE INTO grants VALUES(?,1)').run(other);
 await act('chat',{target:other,challenge:true});
 const history=await call('community?peer='+other);
 assert.ok(history.some(r=>r.course===1));
 const version=history.map(x=>x.id+':'+x.hidden).join(',');
 assert.equal(await call('community?peer='+other+'&version='+encodeURIComponent(version)),null);
 await manage('config',{cfg:{...cfg,review:true}});
 await login('user','UserLocal2026!');
 const pending=await act('post',{body:'Cần giúp đỡ'});
 assert.ok(pending.notice);
 await login('admin','1');
 assert.ok(!(await call('community')).posts.some(p=>p.id===pending.id));
 await manage('approve',{id:pending.id});
 assert.ok((await call('community')).posts.some(p=>p.id===pending.id));
 await act('block',{target:other});
 await login('user','UserLocal2026!');
 await assert.rejects(act('chat',msg));
 assert.ok((await call('community')).posts.every(p=>p.author===other));
 const attempt=await call('attempts',{mode:'testing',course:1,lesson:1});
 assert.ok(attempt.id);
 assert.ok((await call('community')).lock);
 await assert.rejects(act('post',{body:'Xin chào'}));
});
