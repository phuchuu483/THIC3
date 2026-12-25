import {createServer} from 'node:http';
import {once} from 'node:events';
import {randomUUID,randomBytes,scryptSync} from 'node:crypto';
import assert from 'node:assert/strict';
import {migrate,q} from './postgres.mjs';
import {pgApplication} from './pg-server.mjs';
import {resilientClient} from './pg-connection.mjs';
import {DatabaseSync} from 'node:sqlite';
import {backupDatabase,restoreDatabase} from './database.mjs';
import {mkdtemp,writeFile,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {stagingConfig} from './pg-credential.mjs';

const mode=process.argv[2]??'memory';
if(!['memory','neon'].includes(mode))throw Error('Expected memory or neon');
const schema='lumi_stage_bench_'+randomUUID().replaceAll('-','');
async function readDirectUrl(){
 if(process.argv[3]!=='--prompt')return new URL(process.env.LUMI_PG_STAGE_URL);
 const input=process.stdin;
 if(!input.isTTY)throw Error('Interactive terminal required');
 input.setRawMode(true);
 try{
  console.log('Ready for private input');
  let value='';
  for await(const chunk of input){
   value+=chunk.toString();
   if(value.includes('\x03')||value.length>4096)throw Error('Cancelled');
   if(/[\r\n]/.test(value)){
    const url=new URL(value.trim());
    url.hostname=url.hostname.replace('-pooler.','.');
    url.search='';
    return url;
   }
  }
 }finally{input.setRawMode(false);input.pause()}
}
let pg,app,runtime,server,created=false,step='initialization',connect;
try{
 process.env.STUDY_DB=':memory:';
 process.env.STUDY_ADMIN_PASSWORD=randomUUID();
 process.env.HOST='127.0.0.1';
 app=await import('../server.mjs');
 const {db}=app.localStorageContext();
 assert.equal(db.location(),null);
 const students=Array.from({length:60},(_,i)=>({username:'bench'+i,password:randomUUID(),id:i+2}));
 for(const s of students){
  const salt=randomBytes(16).toString('hex');
  const digest=salt+':'+scryptSync(s.password,salt,64).toString('hex');
  db.prepare("INSERT INTO users(id,username,first,last,password,role,created) VALUES(?,?, 'Test','Lumi',?,'user',?)").run(s.id,s.username,digest,Date.now());
  db.prepare("INSERT INTO grants VALUES(?,1)").run(s.id);
 }
 if(mode==='neon'){
  step='connection';
  let config;
  if(process.argv[3]==='--protected')config=await stagingConfig(join(process.env.LOCALAPPDATA,'LumiBackup'));
  else{
   const url=await readDirectUrl();
   if(url.protocol!=='postgresql:'||!url.hostname.endsWith('.neon.tech')||url.search||url.hash||url.hostname.includes('-pooler.'))throw Error('Expected direct Neon URL');
   config={connectionString:url.href,ssl:{rejectUnauthorized:true},connectionTimeoutMillis:10000};
  }
  const {Client}=await import('pg');
  connect=async()=>{
   const client=new Client(config);
   await client.connect();
   return client;
  };
  pg=await connect();
 }else{
  const {PGlite}=await import('@electric-sql/pglite');
  pg=new PGlite();
 }
 step='migration';
 const result=await migrate(db,pg,schema);
 created=true;
 assert.equal(result.backendReady,true);
 runtime=pgApplication(pg,schema,app,{LUMI_PG_GROUP:'1'});
 server=createServer(runtime.handleRequest).listen(0,'127.0.0.1');
 await once(server,'listening');
 const base='http://127.0.0.1:'+server.address().port+'/api/';
 async function call(s,path,body,method=body?'POST':'GET'){
  const res=await fetch(base+path,{method,headers:{cookie:s.cookie||'','Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(180000)});
  assert.equal(res.status,200);
  if(path==='login')s.cookie=res.headers.get('set-cookie').split(';')[0];
  return res.json();
 }
 async function run(label,fn){
  step=label;
  const start=performance.now();
  const results=await Promise.allSettled(students.map(async s=>{await fn(s);return Math.round(performance.now()-start)}));
  const times=results.filter(r=>r.status==='fulfilled').map(r=>r.value).sort((a,b)=>a-b);
  console.log({mode,label,success:times.length,p50ms:times[29],p95ms:times[56],maxMs:times.at(-1)});
  assert.equal(times.length,60);
 }
 await run('login',async s=>{await call(s,'login',{username:s.username,password:s.password})});
 await run('courses',async s=>assert.equal((await call(s,'courses'))[0].id,1));
 await run('begin',async s=>{const a=await call(s,'attempts',{mode:'testing',course:1,lesson:1});s.path='attempts/'+a.id});
 await run('answer',s=>call(s,s.path,{index:0,choice:0},'PATCH'));
 await run('submit',s=>call(s,s.path+'/submit',{}));
 await run('retry',s=>call(s,s.path+'/submit',{}));
 step='verify';
 const {rows:[r]}=await pg.query(`SELECT count(*)::int AS total,count(distinct a."user")::int AS students,
  count(o.seq)::int AS queued FROM ${q(schema)}.attempts a LEFT JOIN ${q(schema)}.lumi_outbox o ON o.attempt=a.id WHERE a.ended IS NOT NULL`);
 assert.deepEqual(r,{total:60,students:60,queued:60});
 console.log(r);
 step='rollback';
 await pg.query(`ALTER TABLE ${q(schema)}.courses ADD CONSTRAINT bench_guard CHECK (size<>9999)`);
 await assert.rejects(runtime.backend.run(local=>{
  local.exec("UPDATE users SET first='Uncommitted' WHERE id=2;UPDATE courses SET size=9999 WHERE id=1");
 }),{code:'23514'});
 assert.equal((await pg.query(`SELECT first FROM ${q(schema)}.users WHERE id=2`)).rows[0].first,'Test');
 const restored=await call(students[0],'session');
 assert.equal(restored.user.first,'Test');
 assert.equal(await runtime.backend.run(local=>local.prepare('SELECT COUNT(*) n FROM attempts WHERE ended IS NOT NULL').get().n),60);
 console.log('Rollback and reload OK');
 step='isolation';
 await pg.query(`ALTER TABLE ${q(schema)}.users ADD CONSTRAINT login_guard CHECK(id<>4 OR seen<=${Number((await pg.query('SELECT seen FROM '+q(schema)+'.users WHERE id=4')).rows[0].seen)})`);
 const logins=await Promise.allSettled(students.slice(0,12).map(s=>call(s,'login',{username:s.username,password:s.password})));
 assert.deepEqual(logins.map(r=>r.status),students.slice(0,12).map(s=>s.id===4?'rejected':'fulfilled'));
 assert.equal((await call(students[2],'session')).user.id,4);
 console.log('Isolated one rejected login, 11 peers successful');
 if(connect){
  step='reconnect';
  let socket;
  const link=resilientClient(async()=>socket=await connect());
  const probe=pgApplication(link,schema,app);
  try{
   await assert.rejects(probe.backend.run(async local=>{
    local.exec("UPDATE users SET first='Disconnected' WHERE id=2");
    socket.connection.stream.destroy();
    await once(socket,'end');
   }));
   assert.equal(await probe.backend.run(local=>local.prepare('SELECT first FROM users WHERE id=2').get().first),'Test');
   assert.equal(link.generation,2);
   console.log('Disconnected during transaction and reconnected OK');
  }finally{await probe.close();await link.end()}
 }
 step='encrypted recovery';
 const home=await mkdtemp(join(tmpdir(),'lumi-pg-bench-'));
 try{
  const dbPath=join(home,'before.sqlite'),folder=join(home,'archive'),target=join(home,'restored.sqlite');
  await mkdir(folder);
  await writeFile(join(home,'recovery.key'),randomBytes(32),{mode:0o600});
  await writeFile(dbPath,await runtime.backend.run(local=>local.serialize()));
  const backup=await backupDatabase({home,folder,dbPath});
  await restoreDatabase({home,target,file:join(folder,'LumiDB-v1',backup.name)});
  const copy=new DatabaseSync(target,{readOnly:true});
  try{
   assert.equal(copy.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
   assert.equal(copy.prepare('PRAGMA foreign_key_check').get(),undefined);
   assert.equal(copy.prepare('SELECT count(*) n FROM attempts WHERE ended IS NOT NULL').get().n,60);
   assert.equal(copy.prepare('SELECT count(*) n FROM lumi_outbox').get().n,60);
  }finally{copy.close()}
  console.log('Encrypted snapshot restored with 60 submissions and 60 events');
 }finally{await rm(home,{recursive:true,force:true})}
}catch(e){
 console.error('Benchmark failed',step,e.code||e.name);
 process.exitCode=1;
}finally{
 server?.close();
 await runtime?.close();
 if(created&&mode==='neon'){
  try{await pg.query('DROP SCHEMA '+q(schema)+' CASCADE')}
  catch{console.error('Check temporary schema',schema);process.exitCode=1}
 }
 if(pg?.close)await pg.close();else await pg?.end();
 app?.closeDatabase();
}
