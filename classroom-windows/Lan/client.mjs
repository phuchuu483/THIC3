import {createServer} from 'node:http';
import {request} from 'node:https';
import {readFileSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
import {discover} from './discovery.mjs';

const hostname=readFileSync(new URL('laptop.txt',import.meta.url),'utf8').trim();
const ca=readFileSync(new URL('server.crt',import.meta.url));
const options={hostname,port:3443,ca,minVersion:'TLSv1.2',timeout:8000};
const room=process.argv[1]?.endsWith('room.mjs');
const bridge=randomBytes(16).toString('hex');
if(room)options.servername='lumi-classroom.local';
let searching=false;
async function reconnect(){
 if(searching)return;
 searching=true;
 for(;;){
  const ip=await discover({ca,fallback:options.hostname});
  if(ip){
   options.hostname=ip;searching=false;
   if(!server.listening)server.listen(3000,'127.0.0.1');
   return;
  }
  await new Promise(resolve=>setTimeout(resolve,2000+Math.random()*3000));
 }
}
const host='127.0.0.1:3000';
export const server=createServer((req,res)=>{
 if(req.headers.host!==host||!req.url.startsWith('/')||req.url.startsWith('//')){res.writeHead(403);res.end();return}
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
   console.log('Da ket noi Agent voi may chu Lumi.');paired=true;
  }
  if(req.url==='/api/station/policy'&&incoming.statusCode===403)console.error('Ma may bi tu choi. Kiem tra ma do laptop cap.');
  res.writeHead(incoming.statusCode,incoming.headers);
  incoming.on('error',()=>res.destroy());
  incoming.pipe(res);
 });
 out.on('timeout',()=>out.destroy());
 out.on('error',e=>{
  if(room)void reconnect();
  console.error('Loi duong truyen Lumi:',e.code);paired=false;
  if(!res.headersSent)res.writeHead(502);
  res.end();
 });
 res.on('close',()=>out.destroy());
 req.pipe(out);
});
let paired=false;
server.on('error',e=>{console.error(e.code==='EADDRINUSE'?'Cong 3000 ban. Dong ban Ket-noi-Lumi.cmd cu hoac may chu thu ngay tren may hoc sinh.':e.code);process.exitCode=1});
if(room)void reconnect();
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
