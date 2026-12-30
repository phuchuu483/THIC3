import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {agentPass,localSession,principal,sessionCookie,sessionHash} from './storage/agent-pass.mjs';

const device='a'.repeat(64);
function setup(t){
 const sql=new DatabaseSync(':memory:');
 t.after(()=>sql.close());
 sql.exec(`CREATE TABLE users(id INTEGER PRIMARY KEY,username,created,password,active,role);
 CREATE TABLE sessions(key TEXT PRIMARY KEY,user,expires);
 CREATE TABLE app_revision(revision INTEGER);
 INSERT INTO app_revision VALUES(0);
 CREATE TRIGGER revision_sessions_insert AFTER INSERT ON sessions BEGIN UPDATE app_revision SET revision=revision+1; END;
 INSERT INTO users VALUES(1,'demo',10,'test',1,'user'),(2,'teacher',11,'admin',1,'admin');`);
 sql.exec(readFileSync('storage/agent-pass.sql','utf8'));
 const db={prepare:s=>({bind:(...args)=>({
  first:()=>sql.prepare(s).get(...args),run:()=>{
   const before=sql.prepare('SELECT total_changes() n').get().n;
   sql.prepare(s).run(...args);
   return {meta:{changes:sql.prepare('SELECT total_changes() n').get().n-before}};
  }
 })}),batch:ss=>ss.map(s=>s.run())};
 const prepare=(id=1)=>({action:'prepare',device,id,binding:principal(sql.prepare('SELECT * FROM users WHERE id=?').get(id)),sessionEnd:Date.now()+600000});
 return {sql,db,prepare};
}
test('Agent moves a student session in both directions without reusing cookies',async t=>{
 const {db,sql,prepare}=setup(t);
 const request=prepare();
 const grant=await agentPass(db,request);
 const enter={action:'enter',device,code:grant.code};
 await assert.rejects(agentPass(db,{...enter,device:'c'.repeat(64)}));
 await assert.rejects(agentPass(db,{...enter,action:'redeem'}));
 const {token}=await agentPass(db,enter);
 await assert.rejects(agentPass(db,enter));
 const cookie=sessionCookie(token,true);
 assert.match(cookie,/HttpOnly; SameSite=Lax; Secure/);
 const back=await agentPass(db,{action:'return',device,source:sessionHash(cookie)});
 const redeem={action:'redeem',device,code:back.code};
 const data=await agentPass(db,redeem);
 const local=localSession(sql,data);
 assert.notEqual(local,token);
 assert.equal(sql.prepare('SELECT expires FROM sessions WHERE key=?').get(sessionHash(sessionCookie(local,false))).expires,request.sessionEnd);
 await assert.rejects(agentPass(db,redeem));
});
test('Refuse admin, expired, revoked, changed and disabled accounts',async t=>{
 const {db,sql,prepare}=setup(t);
 await assert.rejects(agentPass(db,prepare(2)));
 await assert.rejects(agentPass(db,{...prepare(),binding:'wrong'}));
 const ticket=async()=>({action:'enter',device,code:(await agentPass(db,prepare())).code});
 await assert.rejects(agentPass(db,await ticket(),Date.now()+121000));
 const {token}=await agentPass(db,await ticket());
 const back=await agentPass(db,{action:'return',device,source:sessionHash(sessionCookie(token,true))});
 sql.exec('DELETE FROM sessions');
 await assert.rejects(agentPass(db,{action:'redeem',device,code:back.code}));
 const changed=await ticket();
 sql.exec("UPDATE users SET password='new'");
 await assert.rejects(agentPass(db,changed));
 const disabled=await ticket();
 sql.exec('UPDATE users SET active=0');
 await assert.rejects(agentPass(db,disabled));
});
