// Local HTTP entry point. Reuse the study server's database, session and request handler.
import {createServer} from 'node:http';
import {existsSync,readFileSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {deliverExams,pushChat} from './admin-delivery.mjs';
import {onLocalApiReady} from './api.mjs';
import {adminSync} from './storage/admin-sync.mjs';
import {localSession,principal,sessionCookie} from './storage/agent-pass.mjs';
import {reconciliation} from './storage/reconciliation.mjs';
import {releaseManager} from './classroom-windows/Lan/releases.mjs';

const file=path=>new URL(path,import.meta.url);
const rosterFile=fileURLToPath(file('./data/lumi-school-local.sqlite'));
if(!process.env.STUDY_DB && existsSync(rosterFile) && (process.env.HOST||'127.0.0.1')==='127.0.0.1' && Number(process.env.PORT||3000)===3000)
 process.env.STUDY_DB=rosterFile;
if(!process.env.STUDY_DB&&existsSync(file('./.env.sync'))){
 const {configuredDatabase}=await import('./storage/startup.mjs');
 const database=configuredDatabase(true);
 if(database)process.env.STUDY_DB=database;
}
const localRoster=resolve(process.env.STUDY_DB||'.')===rosterFile;
if(localRoster){
 if(!existsSync(rosterFile)||(process.env.HOST||'127.0.0.1')!=='127.0.0.1')throw Error('Expected local roster on loopback');
 console.log('Lumi local roster: Production sync disabled');
}else if(existsSync(file('./.env.guardian')))process.loadEnvFile(file('./.env.guardian'));
let runtime;
onLocalApiReady(api=>{runtime=api});
// Account lookup is restricted to local requests by the API.
process.env.LUMI_LOCAL_LOOKUP??='1';
const {handleRequest,localStorageContext}=await import('./server.mjs');
const manageSync=adminSync(localStorageContext(),localRoster?()=>undefined:undefined);
runtime.purchase=manageSync.purchase;
const reviewData=reconciliation(localStorageContext());
const {get,run,query,userOf,expireAll,transact}=runtime;
const seed=readFileSync(file('./cloud/arcade.sql'),'utf8');
transact(()=>run(seed));
if(!localRoster&&existsSync(file('./.env.alerts')))process.loadEnvFile(file('./.env.alerts'));
const delivery={rows:query,write:(sql,...args)=>run(sql,...args).changes};
if(!localRoster)runtime.queuePush=id=>void pushChat(delivery,process.env,id).catch(()=>console.warn('Push unavailable'));

const types={html:'text/html',css:'text/css',js:'text/javascript'};
const releases=releaseManager();
async function serve(req,res){
 // Never use the Hybrid database, LAN routes or sync endpoints for the sample login.
 if(req.headers.host?.split(':')[0].toLowerCase()==='lumi-demo.localhost'){
  if(req.lumiStudentLan||req.socket.remoteAddress!=='127.0.0.1'||process.env.LUMI_LOCAL_LOOKUP!=='1')
   return res.writeHead(403).end();
  const demo=await import('./server.mjs?lookup-demo');
  return demo.handleRequest(req,res);
 }
 const route=new URL(req.url,'http://local').pathname;
 if(['/api/agent-ready','/api/agent-pass','/api/agent-enter'].includes(route)){
  res.setHeader('Cache-Control','no-store');
  const device=req.headers['x-lumi-device'];
  if(!req.lumiStudentLan||!/^[a-f0-9]{64}$/.test(device||''))return res.writeHead(403).end();
  if(route==='/api/agent-ready'){
   res.setHeader('Content-Type','application/json');
   return res.end(JSON.stringify({checked:manageSync.synced()}));
  }
  if(route==='/api/agent-pass'){
   if(req.method!=='POST'||req.headers.origin!=='http://127.0.0.1:3000')return res.writeHead(403).end();
   const user=userOf(req);
   if(user?.role!=='user'||get(`SELECT 1 FROM exam_rooms r JOIN exam_seats s ON r.id=s.room
     WHERE s.student=? AND r.cancelled=0 AND r.released=0 AND r.ends>?`,user.id,Date.now()))return res.writeHead(403).end();
   const sessionEnd=get('SELECT expires FROM sessions WHERE key=?',user.sessionKey)?.expires;
   try{
    const attempt=Number(req.headers['x-lumi-attempt']);
    const draft=Number.isSafeInteger(attempt)&&attempt>0?await manageSync.prepareDraft(user.id,attempt):{};
    const grant=await manageSync.transfer({action:'prepare',device,id:user.id,binding:principal(user),sessionEnd});
    if(userOf(req)?.sessionKey!==user.sessionKey)return res.writeHead(403).end();
    res.setHeader('Content-Type','application/json');
    return res.end(JSON.stringify({...grant,...draft}));
   }catch{return res.writeHead(503).end()}
  }
  if(req.method!=='GET')return res.writeHead(405).end();
  const code=req.headers['x-lumi-transfer'];
  let token='';
  if(code!=='guest'&&manageSync.synced())try{
   const pass=await manageSync.transfer({action:'redeem',device,code});
   token=localSession(localStorageContext().db,pass);
  }catch{}
  return res.writeHead(303,{'Set-Cookie':sessionCookie(token,false),Location:'/'}).end();
 }
 if(route==='/api/admin/stations/publish'){
  const result=releases.start(req,userOf(req));
  res.writeHead(result.status,{'Content-Type':'application/json','Cache-Control':'no-store'});
  return res.end(JSON.stringify(result.body));
 }
 if((req.lumiStudentLan&&route==='/api/station/policy')||
    (route==='/api/admin/stations'&&releases.local(req)))req.agentReleases=releases;
 if(route==='/api/admin/storage/wallets'||route==='/api/admin/storage/reconcile'){
  res.setHeader('Cache-Control','no-store');
  const reply=(code,body)=>{res.writeHead(code,{'Content-Type':'application/json'});res.end(JSON.stringify(body))};
  const admin=userOf(req);
  if(req.lumiStudentLan||!['127.0.0.1','::1'].includes(req.socket.remoteAddress)||admin?.role!=='admin'||
     !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host||'')||req.method!=='POST'||
     req.headers.origin!=='http://'+req.headers.host||!/^application\/json(;|$)/i.test(req.headers['content-type']||''))
   return reply(403,{error:'Chỉ dành cho admin trên máy giáo viên.'});
  let body='';
  for await(const chunk of req){body+=chunk;if(body.length>4096)return reply(413,{error:'Yêu cầu quá lớn.'})}
  if(localRoster&&route.endsWith('/reconcile'))return reply(409,{error:'Đang dùng dữ liệu học sinh local.'});
  const manage=route.endsWith('/reconcile')?reviewData:manageSync;
  try{return reply(200,await manage(JSON.parse(body),admin.id,()=>userOf(req)?.id===admin.id&&userOf(req)?.role==='admin'))}
  catch(e){return reply(e.publicMessage?e.status:503,{error:e.publicMessage||'Không thể đồng bộ. Kiểm tra kết nối và cấu hình máy chủ.'})}
 }
 if(route==='/api/admin/storage/history'||route==='/api/admin/storage/sync'||route==='/api/admin/storage/stations'){
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='GET'||req.lumiStudentLan||!['127.0.0.1','::1'].includes(req.socket.remoteAddress)||userOf(req)?.role!=='admin'){
   res.writeHead(403,{'Content-Type':'application/json'});return res.end(JSON.stringify({error:'Chỉ dành cho admin tại máy chủ.'}));
  }
  if(route==='/api/admin/storage/stations'){
   const rows=query('SELECT m.name,p.stamp FROM play_stations m LEFT JOIN station_pulse p ON p.id=m.id ORDER BY m.name');
   res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify({now:Date.now(),rows}));
  }
  if(route==='/api/admin/storage/sync'){
   const counts=get(`SELECT (SELECT count(*) FROM lumi_outbox WHERE delivered IS NULL) waiting,
    (SELECT count(*) FROM lumi_inbox WHERE state='pending') pending,
    (SELECT count(*) FROM lumi_inbox WHERE state NOT IN ('pending','accepted')) conflicts,
    (SELECT count(*) FROM lumi_mirrors) wallets,
    (SELECT count(*) FROM lumi_wallet_retry) walletErrors,
    (SELECT max(delivered) FROM lumi_outbox) lastSent`);
   res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify(counts));
  }
  let rows=[];
  if(process.env.LOCALAPPDATA)try{
   const log=await readFile(join(process.env.LOCALAPPDATA,'LumiBackup','history.jsonl'),'utf8');
   rows=log.trim().split('\n').filter(Boolean).slice(-7).reverse().map(line=>{
    const {finished,database,media,telegram,archive,copied,postgres,pgArchive}=JSON.parse(line);
    return {finished,database,media,telegram,copied,used:archive?.used,limit:archive?.limit,
     postgres,pgTables:pgArchive?.tables,pgBytes:pgArchive?.bytes};
   });
  }catch(e){if(e.code!=='ENOENT')throw e}
  res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify(rows));
 }
 if(!route.startsWith('/arcade/'))return handleRequest(req,res);
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Cache-Control','private, no-store');
 res.setHeader('Referrer-Policy','same-origin');
 res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'self'; base-uri 'none'; form-action 'none'");
 if(route==='/arcade/play.html')res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; frame-src https:; frame-ancestors 'self'; base-uri 'none'; form-action 'none'");
 function reject(status){res.writeHead(status);res.end()}
 if(!['GET','HEAD'].includes(req.method))return reject(405);
 const module=/^\/arcade\/modules\/([a-z0-9-]+)\.js$/.exec(route);
 let prefix='';
 if(module){
  const user=userOf(req);
  if(!user)return reject(401);
  if(!get("SELECT 1 FROM student_rewards r JOIN shop_products p ON r.entry='shop:'||p.id WHERE r.owner=? AND p.id=? AND p.kind='game'",user.id,module[1]))return reject(403);
  prefix='export const owner='+Number(user.id)+';\n';
 }else if(!/^\/arcade\/(?:play\.html|play\.js|player\.html|player\.css|(?:player|registry|audio|storage|three)\.js)$/.test(route))return reject(404);
 const path=file('./public'+route);
 if(!existsSync(path))return reject(404);
 const body=prefix+readFileSync(path,'utf8');
 res.writeHead(200,{'Content-Type':types[route.split('.').at(-1)]+'; charset=utf-8','Content-Length':Buffer.byteLength(body)});
 res.end(req.method==='HEAD'?undefined:body);
}
const host=process.env.HOST||'127.0.0.1';
const respond=async(req,res)=>{
 try{await serve(req,res)}
 catch(error){console.error(error);if(!res.headersSent)res.writeHead(500);res.end()}
};
const server=createServer(respond);
if(host==='127.0.0.1'&&Number(process.env.PORT||3000)===3000&&process.env.LOCALAPPDATA&&
 ['room','pilot'].some(name=>existsSync(process.env.LOCALAPPDATA+'/LumiLanPilot/'+name+'.json'))){
 // The TLS room listener accepts only configured student addresses.
 const {startLan}=await import('./classroom-windows/Lan/listener.mjs');
 const {configurePlayTrial}=await import('./classroom.mjs');
 try{
  const pilot=process.env.LOCALAPPDATA+'/LumiLanPilot/pilot.json';
  const config=existsSync(pilot)?JSON.parse(readFileSync(pilot,'utf8')):{};
  if(config.project===process.cwd()&&config.playTrial?.until>Date.now()){
   configurePlayTrial(config.playTrial);
   console.log('Lumi Play local trial until',new Date(config.playTrial.until).toLocaleString('vi-VN'));
  }
 }catch{console.warn('Lumi Play trial disabled')}
 startLan(respond);
}
server.listen(Number(process.env.PORT||3000),host,()=>console.log('Lumi: http://'+host+':'+server.address().port));
setInterval(()=>{
 try{
  expireAll();
  if(!localRoster)void deliverExams(delivery,process.env).catch(()=>console.warn('Mail queue unavailable'));
 }catch(error){console.error(error)}
},15000).unref();
