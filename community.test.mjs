import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createHash,randomBytes,scryptSync} from 'node:crypto';
import {interactionReport,liveReport,onlineCommunity} from './cloud/live-presence.mjs';
import {localRead,readPlan} from './cloud/reads.mjs';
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
 const credentials=new Map();
 for(const username of ['admin','user']){
  const password=randomBytes(20).toString('hex'),salt=randomBytes(16).toString('hex');
  credentials.set(username,password);
  db.prepare('UPDATE users SET password=? WHERE username=?').run(salt+':'+scryptSync(password,salt,64).toString('hex'),username);
 }
 async function login(username){
  const password=credentials.get(username);
  await call('login',{username,password});
  key=createHash('sha256').update(headers.get('Set-Cookie').split(';')[0].split('=')[1]).digest('hex');
 }
 const act=(action,p={})=>call('community',{action,...p});
 const manage=(action,p)=>call('community?admin=1',{action,...p});
 await login('admin');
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
 const overview=id=>'community?student='+id+'&course=1';
 const peer=await call(overview(other));
 assert.equal(peer.balance,undefined);
 assert.equal(peer.email,undefined);
 assert.ok(peer.streak&&peer.stats);
 assert.equal(typeof (await call(overview(me)+'&board=week')).balance,'number');
 await assert.rejects(call(overview(other)+'&board=week'));
 db.prepare("INSERT INTO student_rewards(owner,entry,title,course,amount,created) VALUES(?, 'test-week', 'Test',1,18,?)").run(other,Date.now());
 assert.equal((await call(overview(other)+'&board=week')).weekly.coins,18);
 assert.equal(info.people.length,2);
 await assert.rejects(act('chat',{target:other,body:'Chào'}));
 const notices=id=>localRead(readPlan(new URL('https://test/api/notices?list=1&center=1'),{id}), (sql,...args)=>db.prepare(sql).all(...args));
 const invite=()=>act('invite',{target:other,agree:true,hello:info.greetings[0]});
 await invite();
 await assert.rejects(invite());
 assert.equal(notices(me).unread,0);
 assert.equal(notices(other).unread,1);
 const first=notices(other).items[0];
 assert.equal(first.kind,'friend');
 assert.equal(first.sender,me);
 assert.ok(first.body.includes(info.people.find(p=>p.id===me).name));
 assert.ok(first.body.includes(info.greetings[0]));
 await act('cancel',{target:other});
 assert.equal(notices(other).unread,0);
 await invite();
 await manage('assign',{room:'5B',ids:[me]});
 await assert.rejects(call(overview(other)));
 assert.equal(notices(other).items.length,0);
 await manage('assign',{room:'5A',ids:[me]});
 await invite();
 await assert.rejects(act('accept',{target:other}));
 const post=await act('post',{kind:'Hỏi đáp',body:'Chụp màn hình thế nào?'});
 key=undefined;
 await login('user');
 await assert.rejects(call('community?admin=1'));
 await assert.rejects(manage('createRooms',{names:['5C']}));
 await assert.rejects(call('community?admin=1&presence=1'),{status:403});
 const session=key,now=Date.now();
 function pulse(tab,time,idleMs,closed=false){
  const d={tab,attempt:null,closed,idleMs};
  for(const stmt of [liveReport(session,d,time),interactionReport(session,d,time)]){
   if(stmt)db.prepare(stmt[0]).run(...stmt.slice(1));
  }
 }
 function active(time){
  const [sql,...args]=onlineCommunity(time);
  return db.prepare(sql).all(...args).map(row=>row.id);
 }
 assert.deepEqual(active(now),[]);
 pulse('classroom-tab-1',now,0);
 assert.deepEqual(active(now),[other]);
 assert.deepEqual(active(now+76000),[]);
 pulse('classroom-tab-1',now+95000,95000);
 assert.deepEqual(active(now+95000),[]);
 pulse('classroom-tab-2',now,0);
 pulse('classroom-tab-1',now,0,true);
 assert.deepEqual(active(now),[other]);
 await assert.rejects(act('accept',{target:me,invitedAt:first.sent-1}));
 const activeInvite=notices(other).items[0];
 await act('reject',{target:me,invitedAt:activeInvite.sent});
 assert.equal(notices(other).items.length,0);
 key=undefined;
 await login('admin');
 await invite();
 key=session;
 const pendingInvite=notices(other).items[0];
 await act('accept',{target:me,invitedAt:pendingInvite.sent});
 assert.equal(typeof (await call(overview(me))).balance,'number');
 assert.equal(notices(other).unread,0);
 assert.equal(notices(other).items.length,0);
 const msg={target:me,body:'@Lumi chụp màn hình'};
 await act('chat',msg);
 assert.match((await call('community?peer='+me))[0].bot,/Shift/);
 await assert.rejects(act('chat',{...msg,body:'đồ ngu'}));
 const answer=await act('comment',{root:post.id,body:'Thử Windows + Shift + S nhé!'});
 await act('like',{id:post.id,on:true});
 await act('flag',{id:post.id,reason:'Kiểm tra'});
 key=undefined; // Admin uses a separate browser session.
 await login('admin');
 await manage('mute',{target:other});
 assert.deepEqual(await call('community?admin=1&presence=1'),[other]);
 assert.equal((await call('community?admin=1')).people.find(p=>p.id===other).online,true);
 await manage('mute',{target:other});
 pulse('classroom-tab-2',Date.now(),0,true);
 assert.deepEqual(await call('community?admin=1&presence=1'),[]);
 assert.equal((await call('community?admin=1')).people.find(p=>p.id===other).online,false);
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
 await login('user');
 const pending=await act('post',{body:'Cần giúp đỡ'});
 assert.ok(pending.notice);
 await login('admin');
 assert.ok(!(await call('community')).posts.some(p=>p.id===pending.id));
 await manage('approve',{id:pending.id});
 assert.ok((await call('community')).posts.some(p=>p.id===pending.id));
 await act('block',{target:other});
 await assert.rejects(call(overview(other)));
 await assert.rejects(call(overview(other)+'&board=week'));
 await login('user');
 await assert.rejects(act('chat',msg));
 assert.ok((await call('community')).posts.every(p=>p.author===other));
 const attempt=await call('attempts',{mode:'testing',course:1,lesson:1});
 assert.ok(attempt.id);
 assert.ok((await call('community')).lock);
 await assert.rejects(act('post',{body:'Xin chào'}));
});
