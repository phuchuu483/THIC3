import {createServer} from 'node:https';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {networkInterfaces} from 'node:os';
import {isIPv4} from 'node:net';

export function lanListener({key,cert,client},serve){
 if(!isIPv4(client))throw Error('Invalid LAN client');
 let until=0;
 const server=createServer({key,cert,minVersion:'TLSv1.2'},(req,res)=>{
  const reject=()=>{res.writeHead(403,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end('{"error":"Lumi LAN: connect Agent first"}')};
  if(req.socket.remoteAddress!==client||req.headers.host!=='127.0.0.1:3000'||!req.url.startsWith('/')||req.url.startsWith('//'))return reject();
  const policy=req.url==='/api/station/policy'&&req.method==='GET';
  if(req.url!=='/version.json'&&!policy&&Date.now()>=until)return reject();
  if(policy){
   if(!/^LumiDesktop [a-f0-9]{64}$/.test(req.headers.authorization||''))return reject();
   res.once('finish',()=>{if(res.statusCode===200)until=Date.now()+15000});
  }
  req.lumiStudentLan=true;
  serve(req,res);
 });
 server.on('connection',s=>{if(s.remoteAddress!==client)s.destroy()});
 server.maxConnections=60;
 return server;
}
export function startLan(serve){
 if(!process.env.LOCALAPPDATA)return;
 const dir=join(process.env.LOCALAPPDATA,'LumiLanPilot');
 const read=name=>readFileSync(join(dir,name));
 try{
  const {host,client,project}=JSON.parse(read('pilot.json'));
  if(project!==process.cwd()||!isIPv4(host)||!Object.values(networkInterfaces()).flat().some(n=>n.address===host))return;
  const server=lanListener({key:read('server.key'),cert:read('server.crt'),client},serve);
  server.on('error',e=>console.error('Lumi LAN:',e.code));
  server.listen(3443,host,()=>console.log('Lumi LAN TLS: '+host+':3443 for '+client));
 }catch(e){if(e.code!=='ENOENT')console.error('Lumi LAN:',e.message)}
}
