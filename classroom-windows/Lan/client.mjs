import {createServer} from 'node:http';
import {request} from 'node:https';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {networkInterfaces} from 'node:os';
import {isIPv4} from 'node:net';
import {randomBytes} from 'node:crypto';
import {discover} from './discovery.mjs';

const targets=readFileSync(new URL('laptop.txt',import.meta.url),'utf8').trim().split(/\s+/);
const hostname=targets[0];
const ca=readFileSync(new URL('server.crt',import.meta.url));
const options={hostname,port:3443,ca,minVersion:'TLSv1.2',timeout:8000};
const room=process.argv[1]?.endsWith('room.mjs');
const hybrid=room&&process.argv.includes('--failover');
let reachable=false,policyReady=false;
const bridge=randomBytes(16).toString('hex');
const cache=process.env.LOCALAPPDATA&&join(process.env.LOCALAPPDATA,'LumiStudent','last-server.txt');
const inClass=ip=>isIPv4(ip)&&ip.startsWith('192.168.1.')&&!/\.(0|255)$/.test(ip);
if(room){
 options.servername='lumi-classroom.local';
 try{
  const last=readFileSync(cache,'utf8').trim();
  if(inClass(last))options.hostname=last;
 }catch{} // First run or read-only profile.
}
let searching=false;
async function reconnect(){
 if(searching)return;
 searching=true;
 for(;;){
  const fallback=[...new Set([options.hostname,...targets].filter(inClass))].slice(0,4);
  let failure='';
  const ip=await discover({ca,fallback,onFailure:(address,code)=>{
   if(/CERT|TLS|SELF_SIGNED|ISSUER/.test(code))failure='Kiểm tra ngày giờ máy và chứng chỉ Lumi ('+code+').';
   else if(!failure&&code?.startsWith('HTTP '))failure='Máy chủ trả về '+code+'.';
   else if(!failure&&code==='ECONNREFUSED')failure='Máy '+address+' từ chối kết nối. Kiểm tra dịch vụ Lumi trên cổng TCP 3443.';
  }});
  if(ip){
   options.hostname=ip;searching=false;reachable=true;
   if(cache&&inClass(ip)){
    try{mkdirSync(dirname(cache),{recursive:true});writeFileSync(cache,ip)}catch{}
   }
   if(!server.listening)server.listen(3000,'127.0.0.1');
   return;
  }
  if(!server.listening){
   const connected=Object.values(networkInterfaces()).flat().some(n=>!n.internal&&inClass(n.address));
   console.log('STATUS '+(failure||(!connected&&fallback.length?'Hãy kết nối mạng lớp 192.168.1.x.':
    'Chưa kết nối được máy giáo viên '+fallback.join(', ')+' (TCP 3443).')));
  }
  await new Promise(resolve=>setTimeout(resolve,hybrid?7000:2000+Math.random()*3000));
 }
}
const host='127.0.0.1:3000';
export const server=createServer((req,res)=>{
 if(req.headers.host!==host||!req.url.startsWith('/')||req.url.startsWith('//')){res.writeHead(403);res.end();return}
 if(hybrid&&(!reachable||!policyReady&&req.url!=='/api/station/enroll'&&req.url!=='/api/station/policy'&&req.url!=='/version.json')){
  res.writeHead(503,{'Cache-Control':'no-store'});res.end();return
 }
 const headers={...req.headers,host};
 if(room)headers['x-lumi-bridge']=bridge;
 delete headers.connection;
 delete headers['proxy-authorization'];
 const start=performance.now();
 const out=request({...options,path:req.url,method:req.method,headers},incoming=>{
  if(process.argv.includes('--relay')&&req.method==='GET'&&req.url==='/api/station/policy'){
   let body='';
   incoming.on('data',chunk=>{if(body.length<4096)body+=chunk.toString()});
   incoming.on('end',()=>{
    let Host=null,Ttl=0;
    try{
     const p=JSON.parse(body);
     if(incoming.statusCode===200&&p.ticket&&['poki.com','www.crazygames.com'].includes(p.host)&&Number.isInteger(p.ttl)){
      Host=p.host;Ttl=Math.max(0,Math.min(12000,p.ttl)-Math.ceil(performance.now()-start));
     }
    }catch{}
    console.log('RULE '+JSON.stringify({Host,Ttl}));
   });
  }
  if(req.url==='/api/station/policy'&&incoming.statusCode===200&&!paired){
   console.log('Da ket noi Agent voi may chu Lumi.');paired=true;policyReady=true;
  }
  if(req.url==='/api/station/policy'&&incoming.statusCode===403)console.error('Ma may bi tu choi. Kiem tra ma do laptop cap.');
  res.writeHead(incoming.statusCode,incoming.headers);
  incoming.on('error',()=>res.destroy());
  incoming.pipe(res);
 });
 out.on('timeout',()=>out.destroy());
 out.on('error',e=>{
  if(room){if(req.url==='/api/station/policy'){reachable=false;policyReady=false}void reconnect()}
  console.error('Loi duong truyen Lumi:',e.code);paired=false;
  if(!res.headersSent)res.writeHead(502);
  res.end();
 });
 res.on('close',()=>out.destroy());
 req.pipe(out);
});
let paired=false;
server.on('error',e=>{console.error(e.code==='EADDRINUSE'?'Cong 3000 ban. Dong ban Ket-noi-Lumi.cmd cu hoac may chu thu ngay tren may hoc sinh.':e.code);process.exitCode=1});
if(room){
 if(hybrid)setTimeout(()=>{if(!server.listening)server.listen(3000,'127.0.0.1')},10000).unref();
 void reconnect();
}
else{
console.log('Kiem tra ket noi TLS den laptop '+hostname+':3443 ...');
const probe=request({...options,path:'/version.json',headers:{host}},r=>{
 r.resume();
 if(r.statusCode!==200){console.error('Loi HTTP '+r.statusCode);process.exitCode=1;return}
 server.listen(3000,'127.0.0.1',()=>console.log('Da ket noi laptop. Giu cua so nay mo.'));
});
probe.on('timeout',()=>probe.destroy());
probe.on('error',e=>{console.error('Khong ket noi duoc laptop:',e.code,'Kiem tra IP may hoc sinh, Wi-Fi va cong 3443.');process.exitCode=1});
probe.end();
}
