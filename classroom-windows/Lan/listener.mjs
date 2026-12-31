import {createServer} from 'node:https';
import {createHash} from 'node:crypto';
import {readFileSync,existsSync,watchFile,createReadStream} from 'node:fs';
import {pipeline} from 'node:stream';
import {join} from 'node:path';
import {networkInterfaces} from 'node:os';
import {isIPv4} from 'node:net';
import {announce} from './discovery.mjs';

export function lanListener({key,cert,client,updates},serve){
 const clients=new Set(Array.isArray(client)?client:[client]);
 if(!clients.size||clients.size>254||![...clients].every(ip=>typeof ip==='string'&&isIPv4(ip)))throw Error('Invalid LAN client');
 const until=new Map();
 const server=createServer({key,cert,minVersion:'TLSv1.2'},(req,res)=>{
  const reject=()=>{res.writeHead(403,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end('{"error":"Lumi LAN: connect Agent first"}')};
  const ip=req.socket.remoteAddress;
  if(!clients.has(ip)||req.headers.host!=='127.0.0.1:3000'||!req.url.startsWith('/')||req.url.startsWith('//'))return reject();
  const policy=req.url==='/api/station/policy'&&req.method==='GET';
  const enroll=req.url==='/api/station/enroll'&&req.method==='POST';
  const bridge=req.headers['x-lumi-bridge']||'';
  delete req.headers['x-lumi-bridge'];
  if(bridge&&!/^[a-f0-9]{32}$/.test(bridge))return reject();
  const session=until.get(ip);
  if(req.url!=='/version.json'&&!policy&&!enroll){
   if(!session||Date.now()>=session.expires||session.bridge!==bridge)return reject();
   // WebView requests use the authenticated local bridge, without the desktop token.
   if(bridge&&session.agent)req.lumiLookupAgent=session.agent;
  }
  if(req.url.startsWith('/agent-release/')){
   const file=/^\/agent-release\/(latest\.json|[A-F0-9]{64})$/.exec(req.url)?.[1];
   if(!updates||!bridge||!file||req.method!=='GET')return reject();
   const source=createReadStream(join(updates,file));
   source.once('error',()=>{if(!res.headersSent)res.writeHead(404).end()});
   source.once('open',()=>{
    res.writeHead(200,{'Content-Type':'application/octet-stream','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
    pipeline(source,res,()=>{});
   });
   return;
  }
  if(policy){
   const token=/^LumiDesktop ([a-f0-9]{64})$/.exec(req.headers.authorization||'')?.[1];
   if(!token)return reject();
   const instance=req.headers['x-lumi-instance'];
   const agent=bridge&&/^[a-f0-9]{32}$/.test(instance||'')?
    {secret:createHash('sha256').update(token).digest('hex'),instance,bridge}:null;
   res.once('finish',()=>{
    if(res.statusCode===200)until.set(ip,{expires:Date.now()+15000,bridge,agent});
    else if(until.get(ip)===session&&session?.bridge===bridge)until.delete(ip);
   });
  }
  req.lumiStudentLan=true;
  serve(req,res);
 });
 server.on('connection',s=>{if(!clients.has(s.remoteAddress))s.destroy()});
 server.maxConnections=Math.max(60,Math.min(120,clients.size)*16);
 return server;
}
export function classroomHosts(config,interfaces){
 const names=Array.isArray(config.adapters)?config.adapters:[];
 return [...new Set(names.flatMap(name=>interfaces[name]??[])
  .filter(n=>!n.internal&&isIPv4(n.address)&&n.address.startsWith('192.168.1.')&&n.netmask==='255.255.255.0')
  .map(n=>n.address))];
}
export function startLan(serve){
 if(!process.env.LOCALAPPDATA)return;
 const dir=join(process.env.LOCALAPPDATA,'LumiLanPilot');
 const read=name=>readFileSync(join(dir,name));
 let current=[],udp,address;
 function stop(){
  if(udp){try{udp.close()}catch{}udp=null}
  for(const server of current){server.close();server.closeAllConnections()}
  current=[];address=null;
 }
 function refresh(){
 try{
  const room=existsSync(join(dir,'room.json'));
  const config=JSON.parse(read(room?'room.json':'pilot.json'));
  const {client,clients,project}=config;
  let host=config.host;
  if(project!==process.cwd()||!isIPv4(host))return stop();
  const interfaces=networkInterfaces();
  const multi=room&&config.subnet==='192.168.1.0/24'&&Array.isArray(config.adapters);
  const hosts=multi?classroomHosts(config,interfaces):[];
  if(multi&&!hosts.length)return stop();
  const addresses=(config.adapter?interfaces[config.adapter]||[]:Object.values(interfaces).flat()).filter(n=>!n.internal&&isIPv4(n.address));
  if(multi)host=hosts[0];
  else if(!addresses.some(n=>n.address===host)){
   const matches=addresses.filter(n=>n.address.startsWith('192.168.1.')&&n.netmask==='255.255.255.0');
   if(!room||!host.startsWith('192.168.1.')||matches.length!==1)return stop();
   host=matches[0].address;
  }
  if(!multi)hosts.push(host);
  const signature=hosts.join(',');
  if(address===signature)return;
  stop();
  const allowed=room&&config.subnet==='192.168.1.0/24'&&host.startsWith('192.168.1.')
   ?Array.from({length:254},(_,i)=>'192.168.1.'+(i+1)).filter(ip=>!hosts.includes(ip)):clients??client;
  const prefix=room?'room':'server';
  const options={key:read(prefix+'.key'),cert:read(prefix+'.crt'),client:allowed,updates:room?join(dir,'updates'):undefined};
  address=signature;
  for(const ip of hosts){
   const server=lanListener(options,serve);
   current.push(server);
   server.on('error',e=>{if(current.includes(server))stop();console.error('Lumi LAN:',e.code)});
   server.listen(3443,ip,()=>{
    if(!current.includes(server))return;
    if(room&&!udp)udp=announce(new Set(allowed),3444,ip);
    console.log('Lumi LAN TLS: '+ip+':3443');
   });
  }
 }catch(e){stop();if(e.code!=='ENOENT')console.error('Lumi LAN:',e.message)}
 }
 refresh();
 if(existsSync(join(dir,'room.json'))){
  watchFile(join(dir,'room.json'),{interval:2000,persistent:false},()=>{stop();refresh()});
  setInterval(refresh,10000).unref();
 }
}
