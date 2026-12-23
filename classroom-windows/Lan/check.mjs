import {lanListener} from './listener.mjs';
import {readFileSync} from 'node:fs';
import {once} from 'node:events';
import {request} from 'node:https';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
process.env.STUDY_DB=':memory:';
process.env.HOST='127.0.0.1';
const password=process.env.STUDY_ADMIN_PASSWORD=crypto.randomUUID();
const {handleRequest}=await import('../../server.mjs');
const read=f=>readFileSync(process.env.LOCALAPPDATA+'/LumiLanPilot/'+f);
const {host}=JSON.parse(read('pilot.json'));
const cert=read('server.crt');
const srv=lanListener({key:read('server.key'),cert,client:host},handleRequest);
const local=createServer(handleRequest).listen(0,'127.0.0.1');
await once(local,'listening');
srv.listen(0,host);
await once(srv,'listening');
const login={username:'admin',password};
async function post(path,data,cookie=''){
 const r=await fetch('http://127.0.0.1:'+local.address().port+'/api/'+path,{method:'POST',headers:{'content-type':'application/json',cookie},body:JSON.stringify(data)});
 assert.equal(r.status,200);
 return path==='login'?r.headers.get('set-cookie').split(';')[0]:r.json();
}
function check(path,headers={},body){
 return new Promise((resolve,reject)=>{
  const r=request({hostname:host,createConnection:undefined,agent:false,port:srv.address().port,ca:cert,path,headers:{host:'127.0.0.1:3000','content-type':'application/json',...headers},method:body?'POST':'GET'},res=>{res.resume();resolve(res.statusCode)});
  r.on('error',reject);r.end(body?JSON.stringify(body):undefined);
 });
}
try{
 const cookie=await post('login',login);
 const {secret}=await post('admin/stations',{action:'add',name:'Test'},cookie);
 assert.equal(await check('/version.json'),200);
 assert.equal(await check('/api/session'),403);
 assert.equal(await check('/api/station/policy',{authorization:'LumiDesktop '+'0'.repeat(64)}),403);
 assert.equal(await check('/api/station/policy',{authorization:'LumiDesktop '+secret}),200);
 assert.equal(await check('/api/session'),200);
 assert.equal(await check('/api/login',{},login),403);
 assert.equal(await check('/api/admin/data',{cookie}),403);
 const {spawn}=await import('node:child_process');
 const {writeFileSync,unlinkSync}=await import('node:fs');
 const folder=new URL('../bin/Lumi-51/',import.meta.url);
 const sample=new URL('probe-local.mjs',folder);
 const source=readFileSync(new URL('client.mjs',folder),'utf8');
 writeFileSync(sample,source.replace('port:3443','port:'+srv.address().port).replace('server.listen(3000','server.listen(0').replace('console.log(\'Da ket noi laptop.', 'console.log(server.address().port, \'Da ket noi laptop.'),{flag:'wx'});
 const {fileURLToPath}=await import('node:url');
 const start=new URL('probe-start.mjs',folder);
 const script=readFileSync(new URL('start.mjs',folder),'utf8').replace('./client.mjs','./probe-local.mjs').replace("const expected=readFileSync(new URL('client-ip.txt',import.meta.url),'utf8').trim();","const expected='127.0.0.1';").replace(')launch();',")console.log(server.address().port,'Relay ready');");
 writeFileSync(start,script,{flag:'wx'});
 const child=spawn(fileURLToPath(new URL('node.exe',folder)),[fileURLToPath(start)],{windowsHide:true});
 try{
  child.stderr.on('data',b=>console.error(b.toString()));
  const port=await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error('Client timeout')),10000);
   child.stdout.on('data',b=>{const m=/([0-9]+) Relay ready/.exec(b.toString());if(m){clearTimeout(timer);resolve(m[1])}});
  });
  const res=await new Promise((resolve,reject)=>import('node:http').then(({get})=>get('http://127.0.0.1:'+port+'/api/station/policy',{headers:{host:'127.0.0.1:3000',authorization:'LumiDesktop '+secret}},resolve).on('error',reject)));
  assert.equal(res.statusCode,200);res.resume();
  console.log('Client relay test OK');
 }finally{child.kill();unlinkSync(sample);unlinkSync(start)}
 console.log('LAN TLS, station pairing, session and admin isolation OK');
}finally{srv.close();local.close()}
