import {classroomHosts,lanListener} from './listener.mjs';
import {announce,discover} from './discovery.mjs';
import {once} from 'node:events';
import {readFileSync} from 'node:fs';
import {request} from 'node:https';
import assert from 'node:assert/strict';
import {candidates} from '../../classroom.mjs';
const config={adapters:['Ethernet','Wi-Fi']};
const nic=address=>[{address,netmask:'255.255.255.0',internal:false}];
const wired=nic('192.168.1.179'),wifi=nic('192.168.1.164');
assert.deepEqual(classroomHosts(config,{Ethernet:wired,'Wi-Fi':nic('169.254.29.171')}),['192.168.1.179']);
assert.deepEqual(classroomHosts(config,{'Wi-Fi':wifi,VPN: wired}),['192.168.1.164']);
assert.deepEqual(classroomHosts(config,{Ethernet:wired,'Wi-Fi':wifi}),['192.168.1.179','192.168.1.164']);
assert.deepEqual(classroomHosts(config,{Ethernet:nic('192.168.10.1'),'Wi-Fi':nic('10.0.0.1')}),[]);
process.env.STUDY_DB=':memory:';
process.env.HOST='127.0.0.1';
process.env.STUDY_ADMIN_PASSWORD=crypto.randomUUID();
let db;
(await import('../../api.mjs')).onLocalApiReady(x=>{db=x});
const {handleRequest,closeDatabase}=await import('../../server.mjs');
const read=f=>readFileSync(process.env.LOCALAPPDATA+'/LumiLanPilot/'+f);
const cert=read('room.crt');
const server=lanListener({cert,key:read('room.key'),client:['127.0.0.1','127.0.0.2']},(req,res)=>{
 if(req.url==='/version.json')return res.end('{}');
 return handleRequest(req,res);
}).listen(0,'127.0.0.1');
await once(server,'listening');
const auth='LumiDesktop '+crypto.randomUUID().replaceAll('-','').repeat(2);
function call(path,ip='127.0.0.1',body,bridge='a'.repeat(32)){
 return new Promise((resolve,reject)=>{
  const req=request({hostname:'127.0.0.1',servername:'lumi-classroom.local',ca:cert,agent:false,localAddress:ip,
   port:server.address().port,path:'/api/'+path,method:body?'POST':'GET',
   headers:{host:'127.0.0.1:3000',authorization:auth,'content-type':'application/json','x-lumi-bridge':bridge}},
   res=>{res.resume();res.on('end',()=>resolve(res.statusCode))});
  req.on('error',reject);req.end(body&&JSON.stringify(body));
 });
}
const udp=announce(new Set(['127.0.0.1']),0,'127.0.0.1');
await once(udp,'listening');
try{
 const probe={ca:cert,port:udp.address().port,target:'127.0.0.1',tlsPort:server.address().port,fallback:'127.0.0.2'};
 assert.equal(await discover(probe),'127.0.0.1');
 assert.equal(await discover({...probe,ca:[],timeout:500}),null);
 assert.equal(await discover({...probe,target:'127.0.0.2',fallback:'127.0.0.1'}),'127.0.0.1');
 console.log('UDP discovery, certificate rejection and fallback OK');
 assert.equal(await call('station/enroll','127.0.0.1',{name:'LAB01'}),200);
 assert.equal(candidates(Date.now()).length,0);
 assert.equal(db.query("SELECT COUNT(*) n FROM play_stations WHERE name='LAB01'")[0].n,1);
 assert.equal(await call('session'),403);
 assert.equal(await call('station/policy'),200);
 assert.equal(await call('session'),200);
 assert.equal(await call('session','127.0.0.1',undefined,'b'.repeat(32)),403);
 assert.equal(await call('session','127.0.0.2'),403);
 console.log('LAN TLS automatic enrollment and IP isolation OK');
 const closed=once(server,'close');
 server.close();await closed;
 assert.equal(await discover({...probe,timeout:350}),null);
 server.listen(probe.tlsPort,'127.0.0.1');
 await once(server,'listening');
 assert.equal(await discover(probe),'127.0.0.1');
 assert.equal(await call('station/policy'),200);
 console.log('Offline and rediscovery after server restart OK');
}finally{udp.close();server.close();closeDatabase()}
