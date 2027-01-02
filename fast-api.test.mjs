import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {fastApi} from './cloud/fast-api.mjs';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

test('D1 login, student, admin and logout without SQLite snapshot', async t=>{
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
 await assert.rejects(login('user','wrong'),{status:401});
 const student={username:'user',password:'UserLocal2026!'};
 const setup={...student,action:'set-pin',pin:'0123',confirm:'0123'};
 const pin={username:'user',action:'pin',pin:'0123'};
 const status=()=>call('login',{username:'user',action:'pin-status'});
 assert.deepEqual(await status(),{step:'password'});
 assert.deepEqual(await call('login',{...student,action:'password'}),{step:'setup'});
 assert.equal(headers.has('Set-Cookie'),false);
 await assert.rejects(call('login',{...setup,password:'wrong'}),{status:401});
 await assert.rejects(call('login',{...setup,confirm:'4567'}),{status:400});
 for(const value of ['12','12345','1e10',1234,' 123','１２３４'])
  await assert.rejects(call('login',{...setup,pin:value,confirm:value}),{status:400});
 assert.equal((await call('login',setup)).role,'user');
 assert.deepEqual(await status(),{step:'pin'});
 assert.notEqual(db.prepare('SELECT pin_hash FROM student_pins').get().pin_hash,pin.pin);
 headers.delete('Set-Cookie');
 for(let remaining=4;remaining>=0;remaining--){
  assert.deepEqual(await call('login',{...pin,pin:'1234'}),{step:remaining?'pin':'password',remaining});
  assert.equal(headers.has('Set-Cookie'),false);
 }
 assert.deepEqual(await status(),{step:'password'});
 assert.deepEqual(await call('login',pin),{step:'password'});
 assert.equal(headers.has('Set-Cookie'),false);
 await assert.rejects(login('user','wrong'),{status:401});
 assert.deepEqual(await status(),{step:'password'});
 await call('login',{...student,action:'password'});
 assert.deepEqual(await status(),{step:'pin'});
 assert.equal((await call('login',pin)).role,'user');
 assert.deepEqual(await call('login',{...pin,username:'admin'}),{step:'password'});
 await assert.rejects(call('login',{...setup,username:'admin',password:'1'}),{status:400});
 await login('user','UserLocal2026!');
 await assert.rejects(call('admin/data'),{status:403});
 await assert.rejects(call('admin/data?section=questions'),{status:403});
 await assert.rejects(call('admin/shop-policy'),{status:403});
 db.prepare('INSERT INTO store_policy VALUES(1,1,?)').run(JSON.stringify({enabled:true}));
 db.exec("INSERT INTO store_goal SELECT id,'memory' FROM users WHERE role='user'");
 const store=await call('student-rewards?course=1&rankings=skip');
 assert.equal(store.products.find(p=>p.goal)?.id,'memory');
 assert.equal(store.products.find(p=>p.goal)?.price,175);
 db.prepare("INSERT INTO store_rules(product,body) VALUES('pet-goku',?)").run(JSON.stringify({
  channel:'claim',event:'Lumi',period:'month',metric:'coins',top:1,training:2,course:1,start:0,end:0,limit:3,match:'all'
 }));
 const restricted=await call('student-rewards?course=1&rankings=skip');
 assert.equal(restricted.products.find(p=>p.id==='pet-goku').access.reason,'Chưa đủ điều kiện');
 assert.ok((await call('session?study=1')).home);
 for(const path of ['profile?course=1','student-rewards?course=1','student-catalog?course=1','courses/1','training-notes?course=1'])await call(path);
 const profile=await call('profile?course=1&overview=1');
 const lessons=(await call('courses/1')).lessons;
 assert.equal(profile.progress.find(c=>c.id===1).total,lessons.length);
 await call('profile/logout-others',{});
 const data={course:1,mode:'training',lesson:1};
 const attempt=await call('attempts',data);
 assert.ok(attempt.id>0);
 assert.equal((await call('attempts',data)).id,attempt.id);
 const {honorDefaults,honorPeriod}=await import('./honors.mjs');
 db.prepare('INSERT INTO learning_policy VALUES(1,1,?)').run(JSON.stringify({honors:{...honorDefaults,enabled:true}}));
 assert.equal((await call('honors',{course:1})).honor,null);
 const scored=await call('attempts',{course:1,mode:'testing',lesson:1});
 assert.equal((await call('courses/1/insights')).total,0);
 db.prepare('UPDATE attempts SET ended=?,correct=1,percent=5 WHERE id=?').run(honorPeriod(Date.now(),'week').start,scored.id);
 const analysis=await call('courses/1/insights');
 assert.equal(analysis.testing,1);
 assert.equal(analysis.estimate,null);
 assert.ok(analysis.total>0);
 assert.equal(analysis.topics.reduce((sum,t)=>sum+t.blank,0),analysis.total);
 await assert.rejects(call('courses/999999/insights'),{status:404});
 assert.equal((await call('honors',{course:1})).honor.winners[0].points,10);
 assert.equal((await call('honors',{course:1})).honor,null);
 await call('logout',{});
 assert.equal((await call('session?study=1')).user,null);
 await login('admin','1');
 assert.deepEqual(await call('admin/password-recovery'),[]);
 assert.deepEqual(await call('password-recovery',{action:'status',ticket:'missing'}),{state:'expired'});
 assert.equal((await call('admin/shop-policy?days=30')).stats.days,30);
 const full=await call('admin/data');
 assert.equal(full.users.length,2);
 const summary=await call('admin/data?section=summary');
 assert.deepEqual(summary,{...full,questions:[],questionCount:full.questions.length});
 assert.deepEqual(await call('admin/data?section=questions'),full.questions);
 assert.ok(JSON.stringify(summary).length<JSON.stringify(full).length);
 for(const path of ['admin/alerts','admin/dashboard','admin/activity'])await call(path);
 // The school mirror can contain admins without any student wallet rows.
 const admin=full.users.find(u=>u.username==='admin');
 const tables=['point_balance','coin_balance','rank_points','rank_coins'];
 for(const table of tables)db.prepare('DELETE FROM '+table+' WHERE owner=?').run(admin.id);
 const wallet=await call('student-rewards?rankings=skip');
 assert.equal(wallet.points,0);
 assert.equal(wallet.balance,0);
 for(const rows of [(await call('admin/data?section=summary')).users,await call('admin/activity')]){
  const row=rows.find(u=>u.id===admin.id);
  assert.deepEqual([row.points,row.coins],[0,0]);
  for(const u of full.users.filter(u=>u.role==='user')){
   const current=rows.find(r=>r.id===u.id);
   assert.deepEqual([current.points,current.coins],[u.points,u.coins]);
  }
 }
 for(const table of tables)assert.equal(db.prepare('SELECT 1 FROM '+table+' WHERE owner=?').get(admin.id),undefined);
});
