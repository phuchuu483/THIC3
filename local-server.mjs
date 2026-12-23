// Local HTTP entry point. Reuse the study server's database, session and request handler.
import {createServer} from 'node:http';
import {existsSync,readFileSync} from 'node:fs';
import {deliverExams,pushChat} from './admin-delivery.mjs';
import {onLocalApiReady} from './api.mjs';

const file=path=>new URL(path,import.meta.url);
if(existsSync(file('./.env.guardian')))process.loadEnvFile(file('./.env.guardian'));
let runtime;
onLocalApiReady(api=>{runtime=api});
const {handleRequest}=await import('./server.mjs');
const {get,run,query,userOf,expireAll,transact}=runtime;
const seed=readFileSync(file('./cloud/arcade.sql'),'utf8');
transact(()=>run(seed));
if(existsSync(file('./.env.alerts')))process.loadEnvFile(file('./.env.alerts'));
const delivery={rows:query,write:(sql,...args)=>run(sql,...args).changes};
runtime.queuePush=id=>void pushChat(delivery,process.env,id).catch(()=>console.warn('Push unavailable'));

const types={html:'text/html',css:'text/css',js:'text/javascript'};
function serve(req,res){
 const route=new URL(req.url,'http://local').pathname;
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
  void deliverExams(delivery,process.env).catch(()=>console.warn('Mail queue unavailable'));
 }catch(error){console.error(error)}
},15000).unref();
