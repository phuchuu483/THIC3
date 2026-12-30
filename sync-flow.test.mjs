import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync,backup} from 'node:sqlite';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {randomBytes} from 'node:crypto';
import {recovery,alerts} from './storage/safeguards.mjs';
import {startupFile} from './storage/startup.mjs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {round,reconcileLocal,batch,outgoing} from './storage/exchange.mjs';
import {pair,syncWallets} from './storage/wallet-local.mjs';
import {adminSync} from './storage/admin-sync.mjs';
import {walletExchange,snapshot} from './storage/wallet-sync.mjs';
import {adoptWallets} from './storage/wallet-local.mjs';
import {draftsCloud,syncDrafts,prepareDraft} from './storage/continuity.mjs';

async function setup(t){
 const dir=await mkdtemp(join(tmpdir(),'LumiFlow-'));
 const active=[];
 t.after(async()=>{
  for(const {http,db,app} of active){http.close();db.close();app.closeDatabase()}
  await rm(dir,{recursive:true,force:true});
 });
 process.env.HOST='127.0.0.1';
 delete process.env.STUDY_ADMIN_PASSWORD;
 async function open(name){
  const file=join(dir,name+'.sqlite');
  if(active.length)await backup(active[0].db,file);
  process.env.STUDY_DB=file;
  const app=await import('./server.mjs?flow='+encodeURIComponent(file));
  const http=createServer(app.handleRequest).listen(0,'127.0.0.1');
  const db=new DatabaseSync(file);
  active.push({app,http,db});
  await once(http,'listening');
  let cookie='';
  async function call(path,body,method=body?'POST':'GET'){
   const response=await fetch('http://127.0.0.1:'+http.address().port+'/api/'+path,{method,
    headers:{cookie,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
   if(path==='login')cookie=response.headers.get('set-cookie')?.split(';')[0];
   const data=await response.json();assert.equal(response.status,200,JSON.stringify(data.error));
   return data;
  }
  await call('login',{username:'user',password:'UserLocal2026!'});
  return {db,call,file,dir};
 }
 const a=await open('school'),b=await open('home');
 return {a,b,active};
}
test('Hybrid: continue in both directions, settle only once, keep inventory and interrupted work',async t=>{
 const {a,b}=await setup(t);
 const io={query:(s,...p)=>b.db.prepare(s).all(...p),get:(s,...p)=>b.db.prepare(s).get(...p),
  run:(s,...p)=>b.db.prepare(s).run(...p),remoteWrite:(s,...p)=>b.db.prepare(s).run(...p),transact:fn=>fn()};
 const remote={prepare:s=>({bind:(...p)=>({first:()=>io.get(s,...p),all:()=>({results:io.query(s,...p)})})})};
 const execute=(_,fn)=>{b.db.exec('BEGIN');try{const out=fn(io);b.db.exec('COMMIT');return out}catch(e){b.db.exec('ROLLBACK');throw e}};
 const origin='https://test.invalid',send=req=>walletExchange(remote,req,execute);
 const drafts=()=>syncDrafts(a.db,req=>draftsCloud(remote,req,execute));
 const id=io.get("SELECT id FROM users WHERE role='user'").id;
 io.run("INSERT INTO student_rewards(owner,entry,title,amount,created,equipped) VALUES(?,'shop:demo','Demo',-1,1,1)",id);
 io.run('UPDATE point_balance SET amount=100 WHERE owner=?',id);
 await adoptWallets(a.db,origin,send);
 assert.equal(a.db.prepare("SELECT equipped FROM student_rewards WHERE entry='shop:demo'").get().equipped,1);
 const purchase={id,shop:{action:'exchange',points:20,requestId:'test-exchange-id-01'}};
 for(let n=0;n<2;n++)await syncWallets(a.db,origin,send,false,true,purchase);
 assert.equal(a.db.prepare('SELECT amount FROM point_balance WHERE owner=?').get(id).amount,80);
 for(const [start,end,mode] of [[a,b,'training'],[b,a,'testing']]){
  const args={course:1,lesson:1,mode};
  const first=await start.call('attempts',args);
  if(start===a){
   const seed=owner=>prepareDraft(a.db,req=>draftsCloud(remote,req,execute),owner,first.id);
   await assert.rejects(seed(id+100));
   const mapped=await seed(id);
   assert.equal(mapped.started,first.started);
   assert.equal(io.get('SELECT started FROM attempts WHERE id=?',mapped.remote).started,first.started);
   assert.deepEqual(await seed(id),mapped);
  }
  await start.call('attempts/'+first.id,{choice:0,index:0,position:1},'PATCH');
  assert.equal((await drafts()).changes,1);
  const resumed=await end.call('attempts',args);
  assert.equal(resumed.answers[0],0);
  assert.equal(resumed.position,1);
  assert.equal(resumed.deadline,first.deadline);
  await end.call('attempts/'+resumed.id,{index:1,choice:1},'PATCH');
  await start.call('attempts/'+first.id,{index:2,choice:0},'PATCH');
  assert.equal((await drafts()).conflicts,0);
  for(const side of [a,b])assert.deepEqual(JSON.parse(side.db.prepare('SELECT answers FROM attempts WHERE mode=?').get(mode).answers).slice(0,3),[0,1,0]);
  await end.call('attempts/'+resumed.id+'/submit',{});
  if(end===a){
   await assert.rejects(syncWallets(a.db,origin,async req=>{await send(req);throw Error('lost ack')},false,true));
   await syncWallets(a.db,origin,send,false,true);
  }else{
   await round(a.db,async req=>({version:1,pull:batch(io.query(outgoing+'o.seq>?',req.after)),ack:[]}));
   reconcileLocal(a.db);
  }
  for(const side of [a,b])assert.equal(side.db.prepare('SELECT count(*) n FROM attempts WHERE mode=? AND ended IS NOT NULL').get(mode).n,1);
  assert.equal((await drafts()).changes,0);
 }
 assert.equal(io.get('SELECT count(*) n FROM lumi_outbox').n,1);
 const race=await a.call('attempts',{course:1,lesson:1,mode:'testing'});
 await drafts();
 const other=await b.call('attempts',{course:1,lesson:1,mode:'testing'});
 await a.call('attempts/'+race.id,{index:0,choice:0},'PATCH');
 await b.call('attempts/'+other.id,{index:0,choice:1},'PATCH');
 assert.equal((await drafts()).conflicts,1);
 assert.equal(JSON.parse(io.get('SELECT answers FROM attempts WHERE id=?',other.id).answers)[0],1);
 assert.equal(JSON.parse(a.db.prepare('SELECT answers FROM attempts WHERE id=?').get(race.id).answers)[0],0);
 await a.call('attempts/'+race.id,{index:0,choice:1},'PATCH');
 assert.equal((await drafts()).conflicts,0);
 assert.equal(a.db.prepare('SELECT sum(conflict) n FROM lumi_drafts').get().n,0);
});
test('Lumi HTTP: two independent LMS histories, duplicate submits and unchanged earned balances',async t=>{
 const {a,b,active}=await setup(t);
 for(const side of [a,b]){
  const row=await side.call('attempts',{course:1,lesson:1,mode:side===a?'testing':'training'});
  const path='attempts/'+row.id;
  for(let i=0;i<row.questions.length;i++)await side.call(path,{index:i,choice:0},'PATCH');
  await side.call(path+'/submit',{});
  await side.call(path+'/submit',{});
  side.origin=side.db.prepare('SELECT * FROM attempts WHERE id=?').get(row.id);
 }
 function wallet(db){
  return ['student_rewards','point_balance','coin_balance','learning_receipts','exam_mail','Streak'].map(table=>db.prepare('SELECT * FROM '+table).all());
 }
 const before=active.map(s=>wallet(s.db));
 function deliver(from,to){
  return round(from.db,async req=>{
   const pull=batch(to.db.prepare(outgoing+'o.seq>?').all(req.after));
   return {version:1,pull,ack:req.push.map(p=>p.event)};
  });
 }
 for(let n=0;n<2;n++){
  await deliver(a,b);await deliver(b,a);
  reconcileLocal(a.db);reconcileLocal(b.db);
 }
 for(const [side,other] of [[a,b],[b,a]]){
  assert.equal(side.db.prepare('SELECT count(*) n FROM attempts').get().n,2);
  assert.equal(side.db.prepare('SELECT count(*) n FROM lumi_outbox').get().n,1);
  const imported=await side.call('attempts/2');
  assert.deepEqual(imported.answers,JSON.parse(other.origin.answers));
  assert.equal(imported.correct,other.origin.correct);
 }
 assert.deepEqual(active.map(s=>wallet(s.db)),before);
});
test('Central wallet: opt-in, offline school submission, lost ACK, home purchase and streak',async t=>{
 const {a,b}=await setup(t);
 const origin='https://test.invalid';
 const io=db=>({
  query:(s,...p)=>db.prepare(s).all(...p),get:(s,...p)=>db.prepare(s).get(...p),
  run:(s,...p)=>db.prepare(s).run(...p),remoteWrite:(s,...p)=>db.prepare(s).run(...p)
 });
 const id=io(a.db).get("SELECT id FROM users WHERE username='user'").id;
 const state=side=>snapshot(io(side.db),id);
 const send=req=>walletExchange({
  prepare:s=>({bind:(...p)=>({first:()=>io(b.db).get(s,...p)})})
 },req,(_,fn)=>{
  b.db.exec('BEGIN IMMEDIATE');
  try{const result=fn(io(b.db));b.db.exec('COMMIT');return result}
  catch(e){b.db.exec('ROLLBACK');throw e}
 });
 const baseline=state(a);
 b.db.prepare('UPDATE coin_balance SET amount=amount+1 WHERE owner=?').run(id);
 await assert.rejects(pair(a.db,origin,id,send));
 assert.deepEqual(state(a),baseline);
 b.db.prepare('UPDATE coin_balance SET amount=amount-1 WHERE owner=?').run(id);
 await pair(a.db,origin,id,send);
 const debit="INSERT INTO student_rewards(owner,entry,title,amount,created) VALUES(?,'shop:demo','Demo',-1,1)";
 assert.throws(()=>a.db.prepare(debit).run(id),/LUMI_CENTRAL_WALLET/);
 for(const side of [a,b]){
  const attempt=await side.call('attempts',{course:1,lesson:1,mode:'testing'});
  const path='attempts/'+attempt.id;
  const questions=JSON.parse(io(side.db).get('SELECT questions FROM attempts WHERE id=?',attempt.id).questions);
  for(const [index,q] of questions.entries())await side.call(path,{index,choice:q.answer},'PATCH');
  const submitted=await side.call(path+'/submit',{});
  if(side===a){
   assert.equal(submitted.rewardPending,true);
   assert.deepEqual(state(a),baseline);
   await assert.rejects(syncWallets(a.db,origin,async req=>{await send(req);throw Error('lost ack')}),/lost ack/);
   assert.deepEqual(state(a),baseline);
   const earned=state(b);
   assert.ok(earned.learner_xp[0][0]>0&&earned.coin_balance[0][0]>baseline.coin_balance[0][0]);
   assert.equal(earned.Streak.length,1);
   await syncWallets(a.db,origin,send);
   assert.deepEqual(state(b),earned);
   assert.deepEqual(state(a),earned);
   assert.equal(io(a.db).get('SELECT count(*) n FROM learning_log').n,1);
  }
 }
 b.db.prepare(debit).run(id);
 a.db.exec('UPDATE lumi_mirrors SET checked=0');
 await syncWallets(a.db,origin,send);
 assert.deepEqual(state(a),state(b));
 assert.equal(state(a).Streak.length,1);
 assert.equal(io(b.db).get('SELECT count(*) n FROM attempts').n,2);
});

test('60 paired wallets: isolate one identity conflict, preserve the other 59 and resume',async t=>{
 const {a,b}=await setup(t);
 const origin='https://test.invalid';
 const read=db=>({query:(sql,...args)=>db.prepare(sql).all(...args),get:(sql,...args)=>db.prepare(sql).get(...args)});
 const send=req=>walletExchange({},req,(_,fn)=>fn(read(b.db)));
 const ids=Array.from({length:60},(_,n)=>100+n);
 for(const id of ids){
  for(const side of [a,b])side.db.prepare("INSERT INTO users(id,username,first,last,password,role,created) VALUES(?,?,'Test','Lumi','disabled','user',1)").run(id,'test'+id);
  await pair(a.db,origin,id,send);
  b.db.prepare("INSERT INTO student_rewards(owner,entry,title,amount,created) VALUES(?,'daily:1:training','Training',5,1)").run(id);
  b.db.prepare('INSERT INTO learner_xp VALUES(?,120,2,0.2)').run(id);
  b.db.prepare('INSERT INTO Streak VALUES(?,1)').run(id);
  b.db.prepare('INSERT INTO streak_adjustments VALUES(?,2,2)').run(id);
 }
 b.db.exec("UPDATE users SET username='other' WHERE id=103");
 for(let n=0;n<6;n++)assert.equal(await syncWallets(a.db,origin,send,true),10);
 assert.equal(read(a.db).get('SELECT owner FROM lumi_wallet_retry').owner,103);
 for(const id of ids)if(id!==103)assert.deepEqual(snapshot(read(a.db),id),snapshot(read(b.db),id));
 assert.equal(snapshot(read(a.db),103).student_rewards.length,0);
 b.db.exec("UPDATE users SET username='test103' WHERE id=103");
 a.db.exec('UPDATE lumi_wallet_retry SET retry=0');
 assert.equal(await syncWallets(a.db,origin,send,true),1);
 assert.deepEqual(snapshot(read(a.db),103),snapshot(read(b.db),103));
 assert.equal(read(a.db).get('SELECT count(*) n FROM lumi_wallet_retry').n,0);
});

test('Admin bulk pairing checks identities, pending submissions, balances, fresh confirmation and session',async t=>{
 const {a,b}=await setup(t);
 const origin='https://test.invalid';
 const read={query:(sql,...args)=>b.db.prepare(sql).all(...args),get:(sql,...args)=>b.db.prepare(sql).get(...args)};
 const ids=Array.from({length:60},(_,i)=>200+i);
 for(const id of ids)for(const side of [a,b])side.db.prepare("INSERT INTO users(id,username,first,last,password,role,created) VALUES(?,?,'Test','Lumi','disabled','user',1)").run(id,'test'+id);
 b.db.exec("UPDATE users SET username='other' WHERE id=201;UPDATE coin_balance SET amount=3 WHERE owner=202");
 await writeFile(join(a.dir,'recovery.key'),randomBytes(32));
 const manage=adminSync(a,()=>({origin,send:req=>walletExchange({},req,(_,fn)=>fn(read))}),recovery(a.file,a.dir,{}));
 const check=()=>manage({action:'preview',origin,ids},1);
 const confirm=(token,ids,user=1,auth)=>manage({action:'confirm',origin,ids,token},user,auth);
 await assert.rejects(manage({action:'preview',origin,ids:[...ids,300]},1));
 await assert.rejects(manage({action:'preview',origin,ids:[200,200]},1));
 const {token,checks}=await check();
 assert.equal(checks.filter(c=>c.reason).length,2);
 assert.match(checks.find(c=>c.id===202).reason,/xu/);
 await assert.rejects(confirm(token,[200],2));
 await assert.rejects(confirm(token,[202]));
 await assert.rejects(confirm(token,[200],1,()=>false));
 const second=await check();
 a.db.exec('UPDATE coin_balance SET amount=8 WHERE owner=205');
 await assert.rejects(confirm(second.token,[200,205]));
 assert.equal(a.db.prepare('SELECT count(*) n FROM lumi_mirrors').get().n,0);
 const final=await check();
 const ok=final.checks.filter(c=>!c.reason).map(c=>c.id);
 assert.equal((await confirm(final.token,ok)).paired,57);
 await assert.rejects(confirm(final.token,ok));
 assert.equal((await manage({action:'status'},1)).students.filter(s=>s.checked!==null).length,57);
});

test('Admin can pair a complete class, run, start and stop synchronization',async t=>{
 const {a,b}=await setup(t);
 const origin='https://test.invalid';
 const read={query:(sql,...args)=>b.db.prepare(sql).all(...args),get:(sql,...args)=>b.db.prepare(sql).get(...args)};
 const ids=Array.from({length:60},(_,i)=>300+i);
 for(const id of ids)for(const side of [a,b])side.db.prepare("INSERT INTO users(id,username,first,last,password,role,created) VALUES(?,?,'Test','Lumi','disabled','user',1)").run(id,'test'+id);
 const send=(req,route)=>route==='lumi-wallet'?walletExchange({},req,(_,fn)=>fn(read)):{version:1,ack:[],pull:[]};
 const manage=adminSync(a,()=>({origin,send}),recovery(a.file,a.dir,{}));
 const failed=await manage({action:'preview',ids,origin},1);
 await assert.rejects(manage({action:'confirm',ids,origin,token:failed.token},1),/sao mã hóa/);
 assert.equal(a.db.prepare('SELECT count(*) n FROM lumi_mirrors').get().n,0);
 await writeFile(join(a.dir,'recovery.key'),randomBytes(32));
 const {token}=await manage({action:'preview',ids,origin},1);
 assert.equal((await manage({action:'confirm',ids,origin,token},1)).paired,60);
 const [archive]=await manage({action:'archives'},1);
 assert.equal(archive.source,'local');
 assert.equal((await manage({action:'verify',...archive},1)).verified,true);
 await assert.rejects(manage({action:'restore',...archive,name:'../x.lumi'},1));
 const {target}=await manage({action:'restore',...archive},1);
 const restored=new DatabaseSync(target,{readOnly:true});
 try{
  assert.equal(restored.prepare('SELECT count(*) n FROM lumi_mirrors').get().n,0);
  assert.equal(restored.prepare('SELECT count(*) n FROM users').get().n,a.db.prepare('SELECT count(*) n FROM users').get().n);
 }finally{restored.close()}
 assert.equal(a.db.prepare('SELECT count(*) n FROM lumi_mirrors').get().n,60);
 assert.equal(startupFile({}),null);
 assert.equal(startupFile({STUDY_DB:a.file,LUMI_SYNC_ORIGIN:origin,LUMI_SYNC_KEY:'a'.repeat(64),LUMI_SYNC_AUTOSTART:'1',LUMI_SYNC_IMPORT:'1',LUMI_SYNC_WALLET:'1'}),a.file);
 assert.equal((await manage({action:'run',origin},1)).last.wallets,10);
 assert.equal((await manage({action:'start',origin},1)).automatic,true);
 assert.equal((await manage({action:'stop'},1)).automatic,false);
});

test('Automatic sync limits anonymous Telegram alerts and retries after loss of connectivity',async t=>{
 const {a}=await setup(t);
 const messages=[];
 let now=0;
 const alert=alerts({LUMI_TELEGRAM_TOKEN:'123:fake',LUMI_TELEGRAM_CHAT_ID:'-123',LUMI_TELEGRAM_ENABLED:'1'},async(_,options)=>{
  messages.push(JSON.parse(options.body).text);
  return Response.json({ok:true});
 },()=>now);
 const origin='https://test.invalid';
 const manage=adminSync(a,()=>({auto:true,origin,send:async()=>{throw Error('private student data')}}),{},alert);
 assert.equal((await manage({action:'status'},1)).automatic,true);
 await manage({action:'stop'},1);
 await assert.rejects(manage({action:'run',origin},1));
 await new Promise(resolve=>setImmediate(resolve));
 await assert.rejects(manage({action:'run',origin},1));
 assert.equal(messages.length,1);
 assert.doesNotMatch(messages[0],/private|student|123|fake/);
 now+=1800000;
 await alert();
 assert.equal(messages.length,2);
 let tries=0;
 const retry=alerts({LUMI_TELEGRAM_TOKEN:'123:fake',LUMI_TELEGRAM_CHAT_ID:'-123',LUMI_TELEGRAM_ENABLED:'1'},async()=>{
  if(++tries===1)throw Error('offline');
  return Response.json({ok:true});
 },()=>now);
 assert.equal(await retry(),false);
 now+=300000;
 assert.equal(await retry(false),true);
});
