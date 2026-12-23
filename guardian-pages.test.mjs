import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createHash,randomBytes,scryptSync} from 'node:crypto';
import {directRead} from './cloud/reads.mjs';
import {fastApi} from './cloud/fast-api.mjs';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

test('Guardian Pages + SQLite · kiểm tra thu hồi qua fastApi', async t=>{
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
 const env={DB}; let key;
 const headers=new Headers();
 async function call(path,data){
  const req={method:data?'POST':'GET',headers:{},socket:{remoteAddress:'local'}};
  const r=await fastApi(env,req,new URL('https://test/api/'+path),data||{},key,headers);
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

 const me=db.prepare("select id from users where username='admin'").get().id;
 const other=db.prepare("select id from users where username='user'").get().id;
 await manage('createRooms',{names:['5A']});
 await manage('assign',{room:'5A',ids:[me,other]});
 db.prepare("INSERT INTO club_links VALUES('5A',?,?,?,'friend','',?)").run(Math.min(me,other),Math.max(me,other),me,Date.now());
 await login('user');
 const orig=globalThis.fetch;t.after(()=>globalThis.fetch=orig);
 const chat=body=>act('chat',{target:me,body});
 const first=await chat('Chào bạn');
 Object.assign(env,{GUARDIAN_MODE:'shadow',LMS_KEY:randomBytes(32).toString('hex'),GUARDIAN_URL:'https://guardian-lms-api.mkhoi3241.workers.dev'});
 let count=0;
 globalThis.fetch=async(url,opt)=>{
  count++;
  const x=JSON.parse(opt.body);
  assert.equal(x.window,'extended');
  assert.equal(x.turns[0].id,1);
  assert(!opt.body.includes(first.id));
  return Response.json({message_id:x.message_id,action:'REVIEW',allowed:false,shadow:false,
   reassessment:{preview:false,items:[{id:1,sender:x.turns[0].sender,reason:'Mẫu giả lập'}]}});
 };
 await chat('Tin quan sát');
 const read=()=>call('community?peer='+me);
 assert.equal((await read()).length,2);
 env.GUARDIAN_MODE='enforce';
 const result=await chat('Tin chờ duyệt');
 assert.equal(result.recalled,1);
 assert.equal(count,2);
 assert(!(await read()).some(r=>r.id===first.id));
 assert.equal(db.prepare("SELECT hidden FROM club_posts WHERE id=?").get(first.id).hidden,1);
 assert.match(db.prepare("SELECT reason FROM club_flags WHERE post=?").get(first.id).reason,/Thu hồi/);
 env.GUARDIAN_MODE='shadow';
 await assert.rejects(chat('https://example.org'),{status:400});
 await act('post',{body:'Bài thử',kind:'Chia sẻ'});
 db.prepare('INSERT OR IGNORE INTO grants(user,course) VALUES(?,1)').run(me);
 await act('chat',{target:me,challenge:true});
 assert.equal(count,2);
 globalThis.fetch=async()=>{count++;throw Error('offline')};
 const offline=await chat('Tin thử khi Guardian mất kết nối');
 assert.equal(count,3);
 assert.ok((await read()).some(row=>row.id===offline.id));
 assert.equal(db.prepare('SELECT count(*) n FROM club_flags WHERE post=?').get(offline.id).n,0);
 // Check the recipient's view separately: the sender can see pending reviews.
 db.prepare('UPDATE club_posts SET stamp=stamp-60000').run();
 env.GUARDIAN_MODE='enforce';
 let action='WARN';
 globalThis.fetch=async(_,opt)=>Response.json({
  message_id:JSON.parse(opt.body).message_id,action,allowed:action==='ALLOW',shadow:false
 });
 await assert.rejects(chat('cc'),{status:422});
 assert.equal(db.prepare('SELECT count(*) n FROM club_posts WHERE body=?').get('cc').n,0);
 action='REVIEW';
 const pending=await chat('xem sex không');
 assert.equal(db.prepare('SELECT hidden FROM club_posts WHERE id=?').get(pending.id).hidden,2);
 action='BLOCK';
 const blocked=await chat('Tin mẫu bị chặn');
 assert.equal(db.prepare('SELECT hidden FROM club_posts WHERE id=?').get(blocked.id).hidden,1);
 action='ALLOW';
 const normal=await chat('Cùng ôn tập bài hôm nay nhé!');
 await login('admin');
 const received=await call('community?peer='+other);
 assert.ok(received.some(r=>r.id===normal.id));
 assert.ok(!received.some(r=>r.id===blocked.id||r.id===pending.id));
 const badge=async()=> (await directRead(DB,key,new URL('https://test/api/chat/unread?friends=1'),assert.fail)).friends;
 assert.deepEqual(await badge(),{[other]:received.length});
 await act('readChat',{target:other,through:received.at(-1).id});
 assert.deepEqual(await badge(),{});
 await manage('approve',{id:pending.id});
 assert.deepEqual(await badge(),{[other]:1});
 await manage('hide',{id:pending.id});
 assert.deepEqual(await badge(),{});
});
