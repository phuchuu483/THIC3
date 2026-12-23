// Explicit opt-in. Only synthetic chat in an isolated, in-memory LMS.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {randomUUID} from 'node:crypto';
if (!process.argv.includes('--synthetic')) throw Error('Use --synthetic to test the live Guardian API.');
const {GUARDIAN_URL,LMS_KEY}=process.env;
if(GUARDIAN_URL!=='https://guardian-lms-api.mkhoi3241.workers.dev'||!/^[a-f0-9]{64}$/.test(LMS_KEY||'')) throw Error('Guardian configuration missing');
const response=await fetch(GUARDIAN_URL+'/api/v1/health',{headers:{Authorization:'Bearer '+LMS_KEY},redirect:'manual',signal:AbortSignal.timeout(5000)});
if(!response.ok)throw Error('Health HTTP '+response.status);
const health=await response.json();
if(health.ok!==true||health.shadow!==false||health.recallWindow!==40)throw Error('Guardian Apply v2 is not ready');
const password=randomUUID();
Object.assign(process.env,{STUDY_DB:':memory:',STUDY_ADMIN_PASSWORD:password,HOST:'127.0.0.1',GUARDIAN_MODE:'enforce'});
let db;
(await import('./api.mjs')).onLocalApiReady(api=>{db=api});
const {handleRequest}=await import('./server.mjs');
const server=createServer(handleRequest).listen(0,'127.0.0.1');
await once(server,'listening');
try{
 async function call(path,cookie='',data,status=200){
  const r=await fetch('http://127.0.0.1:'+server.address().port+'/api/'+path,{headers:{cookie,'content-type':'application/json'},method:data?'POST':'GET',body:JSON.stringify(data)});
  assert.equal(r.status,status,path+' HTTP '+r.status);
  if(path==='login')return r.headers.get('set-cookie').split(';')[0];
  return r.json();
 }
 const login=username=>call('login','',{username,password});
 const admin=await login('admin');
 const course=(await call('admin/data',admin)).courses[0].id;
 const create=async username=>(await call('admin/users',admin,{username,password,confirm:password,role:'user',active:true,first:'Test',last:'Lumi',grants:[course]})).id;
 const a=await create('synthetic1'),b=await create('synthetic2');
 await call('community?admin=1',admin,{action:'createRooms',names:['5A']});
 await call('community?admin=1',admin,{action:'assign',room:'5A',ids:[a,b]});
 db.run("INSERT INTO club_links VALUES('5A',?,?,?,'friend','',?)",a,b,a,Date.now());
 const alice=await login('synthetic1'),bob=await login('synthetic2');
 for(const [body,action,delivered] of [
  ['Cùng ôn tập bài hôm nay nhé!','ALLOW',true],
  ['cc','WARN',false],
  ['xem sex không','REVIEW',false],
  ['Ra về tao xử','BLOCK',false],
  ['Em đang bị bắt nạt, cứu em với','SUPPORT',true]
 ]){
  const result=await call('community',alice,{action:'chat',target:b,body},action==='WARN'?422:200);
  const inbox=await call('community?peer='+a,bob);
  assert.equal(inbox.some(m=>m.body===body),delivered,action+' recipient');
  if(action==='WARN')assert.equal(db.get('SELECT COUNT(*) n FROM club_posts WHERE body=?',body).n,0);
  else if(action!=='ALLOW')assert.ok(db.get('SELECT 1 FROM club_flags WHERE post=? AND reason=?',result.id,'Guardian · '+action),action+' flag');
  console.log(action,delivered?'delivered':'not delivered');
 }
}finally{server.close()}

