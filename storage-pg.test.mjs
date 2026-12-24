import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {createServer} from 'node:http';
import {once,EventEmitter} from 'node:events';
import {resilientClient} from './storage/pg-connection.mjs';
import {randomUUID} from 'node:crypto';
import {migrate} from './storage/postgres.mjs';
import {pgApplication} from './storage/pg-server.mjs';

test('Lost COMMIT acknowledgement never replays a write or silently opens another transaction',async()=>{
 const queries=[];
 const link=resilientClient(async()=>Object.assign(new EventEmitter(),{
  async end(){},
  async query(sql){
   queries.push(sql);
   if(sql==='COMMIT')throw Object.assign(Error('lost acknowledgement'),{code:'ECONNRESET'});
  }
 }));
 await link.query('BEGIN');
 await link.query('INSERT');
 await assert.rejects(link.query('COMMIT'),{code:'ECONNRESET'});
 await assert.rejects(link.query('ROLLBACK'),{code:'08006'});
 assert.equal(link.generation,1);
 await link.query('BEGIN');
 assert.equal(link.generation,2);
 await link.query('ROLLBACK');
 assert.deepEqual(queries,['BEGIN','INSERT','COMMIT','BEGIN','ROLLBACK']);
 await link.end();
});

test('Postgres staging: nine triggers, HTTP, duplicate submission, rollback and reload',async t=>{
 process.env.STUDY_DB=':memory:';
 process.env.HOST='127.0.0.1';
 delete process.env.STUDY_ADMIN_PASSWORD;
 const app=await import('./server.mjs?pgtest');
 const {db}=app.localStorageContext();
 const pg=new PGlite(),schema='lumi_stage_trial';
 const runtime=pgApplication(pg,schema,app,{LUMI_PG_GROUP:'1'});
 const server=createServer(runtime.handleRequest);
 t.after(async()=>{server.close();await runtime.close();await pg.close();app.closeDatabase()});
 const report=await migrate(db,pg,schema);
 assert.equal(report.triggers.length,9);
 assert.deepEqual(report.manualObjects,[]);
 assert.equal(report.backendReady,true);
 await pg.query('SET search_path TO lumi_stage_trial,public');
 const rows=async(sql,args)=>(await pg.query(sql,args)).rows;
 const one=async(sql,args)=>(await rows(sql,args))[0];
 await pg.query(`INSERT INTO users(username,first,last,password,role,created,opening_coins) VALUES('trial','A','B','x','user',0,11)`);
 assert.equal(Number((await one('SELECT amount FROM coin_balance WHERE owner=3')).amount),11);
 await pg.query("INSERT INTO sessions VALUES('fake',1,9999999999999)");
 await pg.query("INSERT INTO live_study_tabs(session_key,tab,reported,closed) VALUES('fake','old',1,1),('fake','fresh',500000,0)");
 assert.deepEqual(await rows('SELECT tab FROM live_study_tabs'),[{tab:'fresh'}]);
 await pg.query("INSERT INTO admin_devices VALUES('fake','fake','{}')");
 server.listen(0,'127.0.0.1');await once(server,'listening');
 let cookie='';
 async function call(path,body,method='POST'){
  const response=await fetch('http://127.0.0.1:'+server.address().port+'/api/'+path,{method,headers:{cookie,'Content-Type':'application/json'},body:JSON.stringify(body)});
  const data=await response.json();
  assert.equal(response.status,200,path+' '+data.error);
  if(path==='login')cookie=response.headers.get('set-cookie').split(';')[0];
  return data;
 }
 await call('login',{username:'user',password:'UserLocal2026!'});
 assert.match(cookie,/^lumi_stage_session=/);
 const session=cookie;
 cookie=session.replace('lumi_stage_session','study_session');
 assert.equal((await call('session',undefined,'GET')).user,null);
 cookie=session;
 assert.equal((await call('session',undefined,'GET')).user.username,'user');
 await call('profile',undefined,'GET');
 await call('student-rewards',undefined,'GET');
 const concurrent=await Promise.all(Array.from({length:60},()=>call('courses',undefined,'GET')));
 assert.ok(concurrent.every(list=>list[0].id===1));
 const a=await call('attempts',{course:1,lesson:1,mode:'testing'});
 const path='attempts/'+a.id;
 const questions=JSON.parse((await one('SELECT questions FROM attempts')).questions);
 for(const [index,question] of questions.entries())await call(path,{index,choice:question.answer},'PATCH');
 await Promise.all([call(path+'/submit',{}),call(path+'/submit',{})]);
 const points=async()=>Number((await one('SELECT amount FROM point_balance WHERE owner=2')).amount);
 assert.equal(await points(),questions.length*20);
 assert.equal((await rows('SELECT * FROM "Streak"')).length,1);
 assert.equal((await rows('SELECT * FROM lumi_outbox')).length,1);
 assert.equal((await one('SELECT username FROM lumi_origin')).username,'user');
 const exchange={action:'exchange',points:100,requestId:randomUUID()};
 await call('student-rewards',exchange);
 await call('student-rewards',exchange);
 assert.equal(await points(),questions.length*20-100);
 const balance=async()=>Number((await one('SELECT amount FROM coin_balance WHERE owner=2')).amount);
 const coins=await balance();
 await assert.rejects(pg.query("INSERT INTO student_rewards(owner,entry,title,amount,created) VALUES(2,'invalid','x',-99999999,0)"),{code:'23514'});
 assert.equal(await balance(),coins);
 // Force an error in PostgreSQL after a successful first statement, not just in the planner.
 await pg.query("ALTER TABLE courses ADD CONSTRAINT trial_reject CHECK(name<>'reject')");
 await assert.rejects(runtime.backend.run(local=>{
  local.exec("UPDATE users SET first='changed' WHERE id=2;UPDATE courses SET name='reject' WHERE id=1");
 }),{code:'23514'});
 assert.notEqual((await one('SELECT first FROM users WHERE id=2')).first,'changed');
 await pg.query("UPDATE users SET first='Reload' WHERE id=2");
 assert.equal((await call('session',undefined,'GET')).user.first,'Reload');
 await pg.query('INSERT INTO admin_exam_alerts(viewer,attempt) VALUES(1,$1) ON CONFLICT DO NOTHING',[a.id]);
 if(!(await rows('SELECT * FROM exam_mail')).length)await pg.query("INSERT INTO exam_mail(id,attempt,summary,due) VALUES('fake',$1,'{}',1)",[a.id]);
 assert.equal((await rows('SELECT * FROM exam_push')).length,1);
 const payload=await one('SELECT * FROM attempts WHERE id=$1',[a.id]);
 await pg.query("INSERT INTO lumi_inbox(event,digest,payload,received) VALUES('test','test',$1,1)",[JSON.stringify(payload,(_,x)=>typeof x==='bigint'?Number(x):x)]);
 await pg.query("UPDATE lumi_inbox SET state='accepted'");
 await pg.query("UPDATE lumi_inbox SET state='accepted'");
 assert.equal((await one('SELECT payload FROM lumi_inbox')).payload,'');
 assert.equal((await rows('SELECT * FROM attempts')).length,2);
 assert.equal((await rows('SELECT * FROM lumi_outbox')).length,1);
 assert.equal(await balance(),coins);
 await assert.rejects(runtime.backend.run(local=>{local.exec("DELETE FROM sessions");throw Error('rollback')}),/rollback/);
 assert.equal(await runtime.backend.run(local=>local.prepare('SELECT count(*) n FROM sessions').get().n),2);
 assert.equal(db.prepare('SELECT count(*) n FROM attempts').get().n,0);
 await call('login',{username:'admin',password:'1'});
 assert.equal((await call('session',undefined,'GET')).user.role,'admin');
 await pg.query('ALTER TABLE sessions ADD CONSTRAINT reject_admin CHECK("user"<>1) NOT VALID');
 const login=async(username,password)=>fetch('http://127.0.0.1:'+server.address().port+'/api/login',{
  method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,password})
 });
 const prior=(await rows('SELECT * FROM sessions WHERE "user"=2')).length;
 const responses=await Promise.all([login('user','UserLocal2026!'),login('admin','1'),login('user','incorrect'),login('user','UserLocal2026!')]);
 assert.deepEqual(responses.map(r=>r.status),[200,500,401,200]);
 assert.deepEqual(responses.map(r=>r.headers.has('set-cookie')),[true,false,false,true]);
 await Promise.all(responses.map(r=>r.json()));
 assert.equal((await rows('SELECT * FROM sessions WHERE "user"=2')).length,prior+2);
});
