import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {generateKeyPairSync,createHash,verify} from 'node:crypto';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
// Match Pages' compiled module import instead of Node's WASM instance import.
const loader=registerHooks({load(url,context,next){
 if(url.endsWith('/sql-wasm-browser.wasm'))return {format:'module',shortCircuit:true,
  source:"import {readFileSync} from 'node:fs';export default new WebAssembly.Module(readFileSync(new URL(import.meta.url)))"};
 return next(url,context);
}});
const {onRequest}=await import('./functions/api/[[route]].js');
loader.deregister();
import retry from './retry27.mjs';
import {onRequestPost as admin} from './admin27.mjs';
import {onRequestPost as issue,flush25} from './lms25.mjs';
const db=new DatabaseSync(':memory:');
db.exec("CREATE TABLE users(id integer primary key,first,last,active,role,chat_allowed);CREATE TABLE sessions(key,user,expires);CREATE TABLE club_people(id,room,muted);CREATE TABLE club_links(a,b,room,state);INSERT INTO users VALUES(1,'QL','A',1,'admin',0),(2,'Minh','B',1,'user',1),(3,'An','C',1,'user',1); INSERT INTO club_people VALUES(2,'6A',0),(3,'6A',0);INSERT INTO club_links VALUES(2,3,'6A','friend')");
db.exec('CREATE TABLE attempts(user,ended,mode,deadline);CREATE TABLE club_config(id INTEGER PRIMARY KEY,data TEXT);CREATE UNIQUE INDEX friends ON club_links(room,a,b)');
for(const n of ['events25','admin27','events25','admin27'])db.exec(readFileSync(new URL('./sql/'+n+'.sql',import.meta.url),'utf8'));
const {privateKey,publicKey}=generateKeyPairSync('ed25519');
const base='https://learning-6os.pages.dev';
const env={LUMI27_LMS_ORIGIN:base,LUMI27_ENABLED:'1',LUMI27_ADMIN:'1',LUMI27_CHAT_USER:'fixture',LUMI27_CHAT_PASSWORD:'mock',LUMI27_PROD_PKCS8:privateKey.export({type:'pkcs8',format:'der'}).toString('base64'),DB:{prepare(sql){
 const s=db.prepare(sql);const bind=(...a)=>({first:()=>s.get(...a),run:()=>s.run(...a),all:()=>({results:s.all(...a)})});return {...bind(),bind}
}}};
for(const i of [1,2,3])db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(createHash('sha256').update(String(i).repeat(64)).digest('hex'),i,Date.now()+60000);
const call=(fn,id,x,origin=base)=>fn({env,request:new Request(base+'/api/demo',{method:'POST',headers:{'Content-Type':'application/json',Origin:origin,Cookie:'study_session='+String(id).repeat(64)},body:JSON.stringify(x)})});
let calls=0,offline=false;
const originalFetch=globalThis.fetch;
globalThis.fetch=async(url,o)=>{
 calls++; const path=new URL(url).pathname.slice(4);
 if(path==='login')return Response.json({}, {headers:{'Set-Cookie':'__Host-lumi='+'a'.repeat(64)+'; HttpOnly'}});
 if(path==='lms-revoke')return Response.json({ok:!offline});
 assert(o.headers.Cookie);
 return Response.json(({me:{me:{admin:true},people:[{user:'admin',admin:true},{user:'lms_2'}]},reviews:{reviews:[{id:'9',from:'lms_2',text:'demo'},{id:'10',from:'minh'}]},performance:{online:2},dashboard:{counts:{},guardian:{groups:[]}},people:true})[path])
};
const summary={op:'summary'};
assert.equal((await call(admin,2,summary)).status,403);
assert.equal((await call(admin,1,summary,'https://foreign.invalid')).status,403);
assert.equal((await call(admin,1,{op:'lock',target:'admin'})).status,400);
assert.equal(calls,0);
const data=await (await call(admin,1,summary)).json();
assert.equal(data.reviews.length,1);assert.equal(data.users.length,1);
for(const op of ['BLOCK','ALLOW','lock','unlock'])assert.equal((await call(admin,1,{op,target:op===op.toLowerCase()?'lms_2':'9'})).status,200);
assert.equal((await call(admin,1,{op:'ALLOW',target:'10'})).status,409);
assert.equal(db.prepare('SELECT count(*) n FROM lumi_admin27 WHERE status=200').get().n,4);
const {ticket}=await (await call(issue,2,{peer:3})).json();
const [h,p,s]=ticket.split('.');
assert(verify(null,Buffer.from(h+'.'+p),publicKey,Buffer.from(s,'base64url')));
assert.equal(JSON.parse(Buffer.from(p,'base64url')).role,'student');
db.exec("UPDATE club_people SET muted=1 WHERE id=3");
assert.equal((await call(issue,2,{peer:3})).status,403);
db.exec("UPDATE club_people SET muted=0 WHERE id=3");
assert.equal((await call(issue,2,{peer:3})).status,503);
assert.equal(await flush25(env),1);
assert.equal((await call(issue,2,{peer:3})).status,200);
const route=(id=2,peer=3,config=env,path='lumi25')=>onRequest({env:config,request:new Request(base+'/api/'+path,{
 method:'POST',headers:{Origin:base,'Content-Type':'application/json',Cookie:'study_session='+String(id).repeat(64)},
 body:JSON.stringify(path==='lumi25'?{peer}:summary)})});
assert.equal((await route(2,3,{...env,LUMI27_ENABLED:'0'})).status,404);
assert.equal((await route(1,0,{...env,LUMI27_ADMIN:'0'},'lumi-admin27')).status,404);
assert.equal((await route(2,0,env,'lumi-admin27')).status,403);
assert.equal((await route(1,0,env,'lumi-admin27')).status,200);
assert.equal((await route(2,'x'.repeat(550))).status,413);
const claims=async(id,peer)=>JSON.parse(Buffer.from((await (await route(id,peer)).json()).ticket.split('.')[1],'base64url'));
const first=await claims(2,3),second=await claims(3,2);
assert.equal(first.class,second.class);
assert.equal(first.exp-first.iat,45);
assert.notEqual(first.jti,second.jti);
db.exec("INSERT OR REPLACE INTO club_links VALUES(2,3,'6A','block')");
assert.equal((await route()).status,403);
offline=true;
assert.equal(await flush25(env),0);
db.exec("UPDATE club_links SET state='friend'");
assert.equal((await route()).status,503);
offline=false;
let job;
await retry.scheduled(null,env,{waitUntil:p=>{job=p}});
assert.equal(await job,2);
assert.equal((await route()).status,200);
db.exec("INSERT INTO attempts VALUES(3,NULL,'testing',NULL)");
assert.equal(await flush25(env),1);
assert.equal((await route()).status,403);
db.exec("UPDATE attempts SET ended=1; INSERT INTO club_config VALUES(1,'{\"enabled\":false}')");
assert.equal(await flush25(env),2);
assert.equal((await route()).status,403);
db.exec("DELETE FROM club_config; UPDATE club_people SET room='6B' WHERE id=3");
assert.equal((await route()).status,403);
db.exec("UPDATE club_people SET room='6A' WHERE id=3; UPDATE users SET chat_allowed=0 WHERE id=2");
assert.equal((await route()).status,403);
db.exec("UPDATE users SET chat_allowed=1 WHERE id=2; DELETE FROM sessions WHERE user=2");
assert.equal(await flush25(env),2);
assert.equal((await route()).status,403);
globalThis.fetch=originalFetch;
db.close();console.log('PASS · SSO / ACL / audit / review / lock / revoke');
