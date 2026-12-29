import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {generateKeyPairSync,verify} from 'node:crypto';
import pilot from './chat-pilot/worker.mjs';

const origin='https://lumi-chat27-pilot.phuchuu0120.workers.dev';
const chat='https://lumi-standalone11.mkhoi3241.workers.dev';
function setup(t,accepted){
 const db=new DatabaseSync(':memory:');
 t.after(()=>db.close());
 for(const f of ['chat-pilot/fixture.sql','sql/events25.sql','sql/admin27.sql'])
  db.exec(readFileSync(new URL(f,import.meta.url),'utf8'));
 const {privateKey,publicKey}=generateKeyPairSync('ed25519');
 const env={PILOT_MINH:'minh-demo',PILOT_AN:'an-demo',PILOT_UNTIL:String(Date.now()+60000),
  CHAT_ACCEPTED:accepted?'1':'0',LUMI24_PREVIEW_PKCS8:privateKey.export({type:'pkcs8',format:'der'}).toString('base64'),
  PILOT:{prepare(sql){
   const query=db.prepare(sql);
   const bind=(...args)=>({first:()=>query.get(...args),run:()=>query.run(...args),all:()=>({results:query.all(...args)})});
   return {...bind(),bind};
  }}};
 const post=(path,cookie='',code='')=>{
  const body=new URLSearchParams({code}).toString();
  return pilot.fetch(new Request(origin+path,{method:'POST',body,headers:{Cookie:cookie,Origin:origin,
   'Content-Type':'application/x-www-form-urlencoded','Content-Length':String(body.length)}}),env);
 };
 async function login(code){
  const response=await post('/enter','',code);
  assert.equal(response.status,200);
  return response.headers.get('set-cookie').split(';')[0];
 }
 function claims(ticket){
  const [head,data,sig]=ticket.split('.');
  assert.ok(verify(null,Buffer.from(head+'.'+data),publicKey,Buffer.from(sig,'base64url')));
  const info=JSON.parse(Buffer.from(data,'base64url'));
  assert.equal(info.iss,'lumi-lms-preview');
  assert.equal(info.exp-info.iat,45);
  return info;
 }
 async function retry(){
  let task;
  await pilot.scheduled({},env,{waitUntil(p){task=p}});
  return task;
 }
 return {post,login,claims,retry,env,db};
}
test('Closed preview only checks locally and expires the session at logout',async t=>{
 const {post,login,retry,env,db}=setup(t,false);
 const cookie=await login(env.PILOT_AN);
 assert.equal((await post('/open',cookie)).status,404);
 assert.doesNotMatch(await (await post('/check',cookie)).text(),/name="ticket"/);
 assert.equal((await post('/logout',cookie)).status,303);
 assert.equal((await post('/check',cookie)).status,403);
 assert.equal(await retry(),undefined);
 assert.equal(db.prepare('SELECT count(*) n FROM lumi_outbox25').get().n,0);
 env.PILOT_UNTIL='0';
 assert.equal((await post('/enter','',env.PILOT_MINH)).status,404);
});
test('Two preview tickets share one room and retry only targets preview after logout',async t=>{
 const {post,login,claims,retry,env,db}=setup(t,true);
 const minh=await login(env.PILOT_MINH),an=await login(env.PILOT_AN);
 async function open(cookie){
  const res=await post('/open',cookie);
  const html=await res.text();
  assert.ok(html.includes('action="'+chat+'/v1/lms-entry"'));
  const info=claims(html.match(/name="ticket" value="([^"]+)"/)[1]);
  assert.equal(info.aud,'lumi-chat-preview-24');
  return info;
 }
 const a=await open(minh),b=await open(an);
 assert.equal(a.class,b.class);
 assert.notEqual(a.sub,b.sub);
 assert.notEqual(a.jti,b.jti);
 assert.equal((await post('/logout',minh)).status,303);
 assert.equal((await post('/open',minh)).status,403);
 assert.equal((await post('/open',an)).status,503);
 let online=false;
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
  assert.equal(url,chat+'/v1/lms-revoke');
  const info=claims(JSON.parse(opts.body).ticket);
  assert.equal(info.aud,'lumi-chat-revoke-25');
  assert.equal(info.sub,a.sub);
  return Response.json({ok:online},{status:online?200:503});
 });
 assert.equal(await retry(),0);
 online=true;
 assert.equal(await retry(),1);
 assert.equal(db.prepare('SELECT count(*) n FROM lumi_outbox25').get().n,0);
 assert.equal((await open(an)).sub,b.sub);
});
