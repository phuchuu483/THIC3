import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {createInterface} from 'node:readline';
import {randomBytes} from 'node:crypto';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {games} from './public/arcade/registry.js';

test('local startup seeds all six games and checks ownership before serving modules',{timeout:15000},async t=>{
 const password=randomBytes(20).toString('hex');
 const dir=await mkdtemp(join(tmpdir(),'lumi-local-'));
 const file=join(dir,'test.sqlite');
 const fakeCli=join(dir,'fake-wrangler.mjs');
 await writeFile(fakeCli,`const sql=process.argv.at(-1);
  if(!sql.startsWith('SELECT ')||/password|email|answers|;|DELETE|UPDATE|INSERT/i.test(sql))process.exit(1);
  console.log(JSON.stringify([{success:true,results:[{uid:22,username:'sample',created:200,role:'user',aid:null,coins:10,points:0,xp:0,rewards:0,days:0}]}]));`);
 const child=spawn(process.execPath,['local-server.mjs'],{
  cwd:new URL('.',import.meta.url),stdio:['ignore','pipe','inherit'],
  env:{...process.env,LOCALAPPDATA:dir,LUMI_WRANGLER_JS:fakeCli,STUDY_DB:file,HOST:'127.0.0.1',PORT:'0',STUDY_ADMIN_PASSWORD:password}
 });
 t.after(async()=>{
  if(child.exitCode===null&&child.signalCode===null){const done=once(child,'exit');child.kill();await done}
  await rm(dir,{recursive:true,force:true});
 });
 const lines=createInterface({input:child.stdout});
 const [line]=await once(lines,'line',{signal:t.signal});
 const base=line.match(/http:\/\/127\.0\.0\.1:\d+/)[0];
 const request=(path,init)=>fetch(base+path,init);
 const player=await request('/arcade/player.html');
 assert.equal(player.status,200);
 assert.match(player.headers.get('content-security-policy'),/frame-ancestors 'self'/);
 const login=await request('/api/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'admin',password})});
 assert.equal(login.status,200);
 const headers={cookie:login.headers.get('set-cookie').split(';')[0]};
 assert.equal((await request('/api/admin/storage/history')).status,403);
 const history=await request('/api/admin/storage/history',{headers});
 assert.equal(history.status,200);
 assert.ok(Array.isArray(await history.json()));
 assert.equal((await request('/api/admin/storage/sync')).status,403);
 assert.equal((await request('/api/admin/storage/stations')).status,403);
 assert.deepEqual((await (await request('/api/admin/storage/stations',{headers})).json()).rows,[]);
 const db=new DatabaseSync(file);
 try{
  for(let i=0;i<60;i++){
   db.prepare('INSERT INTO play_stations(id,name,secret) VALUES(?,?,?)').run(String(i),'PC'+i,'private'+i);
   if(i<55)db.prepare('INSERT INTO station_pulse VALUES(?,?)').run(String(i),Date.now()-(i<50?0:60000));
  }
 }finally{db.close()}
 const room=await (await request('/api/admin/storage/stations',{headers})).json();
 assert.equal(room.rows.length,60);
 assert.equal(room.rows.filter(r=>r.stamp>room.now-20000).length,50);
 assert.equal(room.rows.filter(r=>r.stamp===null).length,5);
 assert.ok(room.rows.every(r=>Object.keys(r).join(',')==='name,stamp'));
 assert.deepEqual(await (await request('/api/admin/storage/sync',{headers})).json(),{waiting:0,pending:0,conflicts:0,wallets:0,walletErrors:0,lastSent:null});
 const wallet=await (await request('/api/student-rewards',{headers})).json();
 const endpoint='/api/admin/storage/wallets';
 const opts={method:'POST',headers:{...headers,origin:base,'content-type':'application/json'},body:JSON.stringify({action:'status'})};
 const review='/api/admin/storage/reconcile';
 assert.equal((await request(review,{headers})).status,403);
 assert.equal((await request(review,{...opts,headers:{...opts.headers,cookie:''}})).status,403);
 assert.equal((await request(review,{...opts,headers:{...opts.headers,origin:'https://other.invalid'}})).status,403);
 assert.equal((await request(review,opts)).status,400);
 const compare=async body=>request(review,{...opts,body:JSON.stringify(body)});
 const report=await compare({action:'review'});
 assert.equal(report.status,200);
 assert.equal(report.headers.get('cache-control'),'no-store');
 const {rows}=await report.json();
 const sample=rows.find(r=>r.username==='sample');
 assert.equal(sample.identity,'d1');
 const save={action:'save',id:sample.id,version:sample.version,seq:0,kind:'test',plan:'exclude',note:'test only'};
 const updated=await compare(save);
 assert.equal(updated.status,200);
 assert.equal((await updated.json()).rows.find(r=>r.id===sample.id).plan,'exclude');
 assert.equal((await compare(save)).status,409);
 assert.equal((await request(endpoint,{...opts,headers:{...opts.headers,cookie:''}})).status,403);
 assert.equal((await request(endpoint,{...opts,headers:{...opts.headers,origin:'https://other.invalid'}})).status,403);
 const result=await (await request(endpoint,opts)).json();
 assert.equal(result.origin,null);
 assert.equal(result.automatic,false);
 assert.ok(result.students.every(row=>row.username!=='admin'&&!row.password));
 assert.equal((await request(endpoint,{...opts,body:JSON.stringify({action:'start'})})).status,409);
 for(const {id} of games){
  assert.ok(wallet.products.some(p=>p.kind==='game'&&p.id===id));
  const path='/arcade/modules/'+id+'.js';
  assert.equal((await request(path)).status,401);
  assert.equal((await request(path,{headers})).status,403);
 }
 assert.equal((await request('/arcade/unknown.js')).status,404);
});
