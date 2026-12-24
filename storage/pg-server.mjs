import {createApi,fail,prepareLogin} from '../api.mjs';
import {postgresBackend} from './pg-backend.mjs';
import {resilientClient} from './pg-connection.mjs';
import {createServer} from 'node:http';
import {randomUUID} from 'node:crypto';
import {deliverExams,pushChat} from '../admin-delivery.mjs';

export function pgApplication(pg,schema,app,env={}){
 const {db:template,file}=app.localStorageContext();
 if(file!==':memory:')throw Error('Use an isolated in-memory template');
 const backend=postgresBackend(pg,schema,template);
 const streams=new Map();
 const pending=[];
 let draining=false;
 async function drain(){
  if(draining)return;
  draining=true;
  try{
   while(pending.length)await processGroup(pending.splice(0,12));
  }finally{draining=false}
 }
 async function processGroup(group){
    const outcomes=[];
    try{
     const results=await backend.run(async db=>{
      for(const item of group)item.prepare?.(db);
      for(const {fn} of group){
       db.exec('SAVEPOINT request');
       try{outcomes.push({value:await fn(db)})}
       catch(error){db.exec('ROLLBACK TO request');outcomes.push({error})}
       db.exec('RELEASE request');
      }
      return outcomes;
     });
     results.forEach((r,i)=>r.error?group[i].reject(r.error):group[i].resolve(r.value));
    }catch(error){
     if(!error.constraintRolledBack||group.length===1){
      for(const item of group)item.reject(error);
      return;
     }
     // Only replay requests which succeeded locally. Reject invalid requests once.
     const retry=group.filter((item,i)=>{
      if(!outcomes[i].error)return true;
      item.reject(outcomes[i].error);
      return false;
     });
     const half=Math.ceil(retry.length/2);
     if(half)await processGroup(retry.slice(0,half));
     if(half<retry.length)await processGroup(retry.slice(half));
    }
 }
 function schedule(fn,grouped,prepare){
  if(!grouped)return backend.run(fn);
  return new Promise((resolve,reject)=>{pending.push({fn,resolve,reject,prepare});if(!draining)setImmediate(drain)});
 }
 const delivery={
  rows:(sql,...args)=>backend.run(db=>db.prepare(sql).all(...args)),
  write:(sql,...args)=>backend.run(db=>db.prepare(sql).run(...args).changes)
 };
 const deliver=()=>deliverExams(delivery,env).catch(()=>console.warn('Exams delivery unavailable'));
 async function call(action,grouped=false,prepare){
  const events=[];
  const result=await schedule(async db=>{
   events.length=0;
   const get=(sql,...a)=>db.prepare(sql).get(...a);
   const query=(sql,...a)=>db.prepare(sql).all(...a);
   const run=(sql,...a)=>db.prepare(sql).run(...a);
   function transact(fn){
    db.exec('SAVEPOINT api_write');
    try{const value=fn();db.exec('RELEASE api_write');return value}
    catch(e){db.exec('ROLLBACK TO api_write;RELEASE api_write');throw e}
   }
   const api=createApi({get,query,run,transact,env,secureCookie:env.STUDY_SECURE_COOKIE==='1',
    mirrored:id=>!!get('SELECT 1 FROM lumi_mirrors WHERE owner=?',id),
    queuePush(id){
     if(env.LUMI_PG_DELIVERY==='1')events.push(()=>pushChat(delivery,env,id).catch(()=>console.warn('Push unavailable')));
    },
    notifyChat(owner,change='changed'){
     if(change==='submission'&&env.LUMI_PG_DELIVERY==='1')events.push(deliver);
     for(const [res,key] of streams){
      const u=get('SELECT u.id,u.role FROM sessions s JOIN users u ON s.user=u.id WHERE s.key=? AND s.expires>? AND u.active=1',key,Date.now());
      if(!u)events.push(()=>res.end());
      else if(owner instanceof Set?owner.has(u.id):u.id===owner||u.role==='admin')events.push(()=>res.write('data: '+change+'\n\n'));
     }
    }});
   return action(api);
  },grouped,prepare);
  for(const event of events)event();
  return result;
 }
 const user=req=>call(api=>api.userOf(req));
 const routes={
  user,
  async listen(req,res){
   const viewer=await user(req);
   if(!viewer)fail(401,'Bạn cần đăng nhập.');
   if(req.lumiStudentLan&&viewer.role==='admin')fail(403,'Kênh LAN chỉ dành cho học sinh.');
   res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-store','X-Accel-Buffering':'no'});
   res.write(': connected\n\n');
   streams.set(res,viewer.sessionKey);
   const pulse=setInterval(()=>res.write(': keep-alive\n\n'),25000);
   res.on('close',()=>{clearInterval(pulse);streams.delete(res)});
  },
  async request(req,res,url,body){
   const headers=new Map();
   const value=await call(api=>{
    headers.clear();
    const viewer=api.userOf(req);
    if(req.lumiStudentLan&&viewer?.role==='admin')fail(403,'Kênh LAN chỉ dành cho học sinh.');
    return api.api(req,{setHeader:(k,v)=>headers.set(k,k.toLowerCase()==='set-cookie'?v.replace(/^study_session=/,'lumi_stage_session='):v)},url,viewer,body);
   },env.LUMI_PG_GROUP==='1'&&/^\/api\/(login|courses|attempts(?:\/\d+(?:\/submit)?)?)$/.test(url.pathname),
    url.pathname==='/api/login'&&req.method==='POST'?db=>prepareLogin(req,body,db):undefined);
   for(const [k,v] of headers)res.setHeader(k,v);
   return value;
  }
 };
 return {backend,handleRequest(req,res){
   // Cookies are shared across ports on localhost. Keep the main session separate.
   const token=/(?:^|;\s*)lumi_stage_session=([0-9a-f]{64})(?:;|$)/.exec(req.headers.cookie||'')?.[1];
   req.headers.cookie=token?'study_session='+token:'';
   return app.handleRequest(req,res,routes);
  },
  async expire(){
   await call(api=>api.expireAll());
   if(env.LUMI_PG_DELIVERY==='1')await deliver();
  },
  async close(){for(const res of streams.keys())res.end();await backend.close()}};
}

if(import.meta.main){
 // Dedicated local staging process. Never touch the configured SQLite file.
 process.env.STUDY_DB=':memory:';
 process.env.STUDY_ADMIN_PASSWORD=randomUUID();
 const app=await import('../server.mjs');
 const {Client}=await import('pg');
 if(!process.env.LUMI_PG_STAGE_URL||!process.env.LUMI_PG_SCHEMA)throw Error('Set LUMI_PG_STAGE_URL and LUMI_PG_SCHEMA');
 let url;
 try{url=new URL(process.env.LUMI_PG_STAGE_URL)}catch{throw Error('Invalid staging URL')}
 if(!['postgres:','postgresql:'].includes(url.protocol)||url.search||url.hash)throw Error('Invalid staging URL');
 const pg=resilientClient(async()=>{
  const client=new Client({connectionString:url.href,ssl:{rejectUnauthorized:true},connectionTimeoutMillis:10000});
  await client.connect();
  return client;
 });
 const runtime=pgApplication(pg,process.env.LUMI_PG_SCHEMA,app);
 try{await runtime.backend.run(()=>{})}
 catch(e){await pg.end();throw e}
 const server=createServer(runtime.handleRequest);
 server.listen(3100,'127.0.0.1',()=>console.log('Lumi PostgreSQL staging http://127.0.0.1:3100'));
 const timer=setInterval(()=>runtime.expire().catch(()=>console.warn('Expiry check failed')),15000);
 async function stop(){
  clearInterval(timer);server.close();await runtime.close();await pg.end();app.closeDatabase();
 }
 process.once('SIGINT',stop);process.once('SIGTERM',stop);
}
