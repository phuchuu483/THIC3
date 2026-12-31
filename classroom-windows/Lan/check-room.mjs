import {classroomHosts,lanListener} from './listener.mjs';
import {announce,discover} from './discovery.mjs';
import {once} from 'node:events';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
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
process.env.LUMI_LOCAL_LOOKUP='1';
process.env.HOST='127.0.0.1';
process.env.STUDY_ADMIN_PASSWORD=crypto.randomUUID();
let db;
(await import('../../api.mjs')).onLocalApiReady(x=>{db=x});
const {handleRequest,closeDatabase}=await import('../../server.mjs');
const read=f=>readFileSync(process.env.LOCALAPPDATA+'/LumiLanPilot/'+f);
const cert=read('room.crt');
const lab=process.argv.includes('--lab50')?Array.from({length:50},(_,i)=>'127.0.0.'+(i+3)):[];
const server=lanListener({cert,key:read('room.key'),updates:process.env.LUMI_TEST_FEED,client:['127.0.0.1','127.0.0.2',...lab]},(req,res)=>{
 if(req.url==='/version.json')return res.end('{}');
 return handleRequest(req,res);
}).listen(0,'127.0.0.1');
await once(server,'listening');
const auth='LumiDesktop '+crypto.randomUUID().replaceAll('-','').repeat(2);
function call(path,ip='127.0.0.1',body,bridge='a'.repeat(32),identity=auth,readBody=false){
 return new Promise((resolve,reject)=>{
  const req=request({hostname:'127.0.0.1',servername:'lumi-classroom.local',ca:cert,agent:false,localAddress:ip,
   port:server.address().port,path:path.startsWith('/')?path:'/api/'+path,method:body?'POST':'GET',
   headers:{host:'127.0.0.1:3000',authorization:identity,'content-type':'application/json','x-lumi-bridge':bridge,'x-lumi-instance':'c'.repeat(32)}},
   res=>{let text='';res.on('data',data=>{if(readBody)text+=data});res.on('end',()=>resolve(readBody?JSON.parse(text):res.statusCode))});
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
 const noBroadcast={...probe,target:'127.0.0.2',fallback:['127.0.0.2','127.0.0.1']};
 assert.equal(await discover(noBroadcast),'127.0.0.1');
 const failures=[];
 assert.equal(await discover({...noBroadcast,ca:[],timeout:600,onFailure:(ip,code)=>failures.push([ip,code])}),null);
 assert(failures.some(([ip,code])=>ip==='127.0.0.1'&&/CERT|SELF_SIGNED|ISSUER/.test(code)));
 console.log('UDP discovery, certificate rejection and multiple direct addresses OK');
 assert.equal(await call('station/enroll','127.0.0.1',{name:'LAB01'}),200);
 assert.equal(candidates(Date.now()).length,0);
 assert.equal(db.query("SELECT COUNT(*) n FROM play_stations WHERE name='LAB01'")[0].n,1);
 assert.equal(await call('session'),403);
 assert.equal(await call('account-lookup'),403);
 assert.equal(await call('/agent-release/latest.json'),403);
 assert.equal(await call('station/policy'),200);
 // The embedded WebView supplies neither a station token nor a trusted station ID.
 const web=(path,body,bridge,read=false)=>call(path,undefined,body,bridge,'',read);
 assert.equal(await web('account-lookup'),200);
 assert.equal((await web('account-lookup',undefined,undefined,true)).studentAgent,true);
 assert.equal(await web('admin/account-lookup'),403);
 assert.equal(await web('account-lookup',undefined,'b'.repeat(32)),403);
 const username='student.demo',password=(await import('../../password-recovery.mjs')).defaultPassword,pin='0427';
 const info={name:'Nguyễn An',room:'3/1'};
 const salt=crypto.randomUUID();
 const encoded=salt+':'+(await import('node:crypto')).scryptSync(password,salt,64).toString('hex');
 db.run("INSERT INTO users(username,first,last,password,role,created) VALUES(?,?,?,?,?,?)",username,'An','Nguyễn',encoded,'user',Date.now());
 db.run('INSERT INTO lookup_classes SELECT id,? FROM users WHERE username=?',info.room,username);
 const find=()=>web('account-lookup',{...info,action:'find',pin},undefined,true);
 const draft=await find();
 assert.equal(draft.username,username);
 assert.equal(draft.initialPassword,password);
 assert.equal(draft.temporary,undefined);
 const enrollPin={...info,action:'enroll',pin,confirm:pin};
 assert.equal(await web('account-lookup',{...enrollPin,confirm:'9999'}),400);
 const attempts=await Promise.all([web('account-lookup',enrollPin),web('account-lookup',enrollPin)]);
 assert.deepEqual(attempts.sort(),[200,409]);
 assert.equal(await web('account-lookup',{...enrollPin,pin:'1111',confirm:'1111'}),409);
 const verified=await web('account-lookup',{...info,action:'verify',pin},undefined,true);
 assert.deepEqual(verified,{username,name:info.name,existing:true});
 assert.equal((await web('login',{action:'pin-status',username},undefined,true)).step,'pin');
 assert.equal((await web('login',{action:'password',username,password},undefined,true)).step,'pin');
 assert.equal((await web('login',{action:'set-pin',username,password,pin:'1234',confirm:'1234'},undefined,true)).step,'pin');
 assert.equal(await web('login',{action:'pin',username,pin}),200);
 assert.equal(await web('account-lookup',{...info,action:'find',pin:'9999'}),400);
 const {temporary,initialPassword}=await find();
 assert.equal(initialPassword,undefined);
 assert.ok(temporary?.password&&temporary.ticket);
 const login={action:'lookup-login',username,password:temporary.password,ticket:temporary.ticket};
 const other='b'.repeat(32);
 assert.equal(await call('station/policy',undefined,undefined,other),200);
 assert.equal(await web('login',login,other),401);
 assert.equal(await call('station/policy'),200);
 assert.equal(await web('login',login),200);
 assert.equal(await web('login',login),401);
 for(let i=1;i<=5;i++){
  const result=await web('login',{action:'pin',username,pin:'1111'},undefined,true);
  assert.equal(result.remaining,5-i);
  assert.equal(!!result.teacherRequired,i===5);
 }
 assert.equal((await web('login',{action:'pin-status',username},undefined,true)).teacherRequired,true);
 assert.equal(await web('login',{action:'password',username,password}),429);
 assert.equal((await web('login',{action:'pin',username,pin},undefined,true)).teacherRequired,true);
 assert.equal(await web('account-lookup',{...info,action:'request'}),200);
 assert.equal(db.query('SELECT COUNT(*) n FROM lookup_requests')[0].n,1);
 assert.equal(await web('admin/account-lookup',{approve:true}),403);
 const privatePassword=crypto.randomUUID();
 const privateHash=salt+':'+(await import('node:crypto')).scryptSync(privatePassword,salt,64).toString('hex');
 db.run("UPDATE users SET password=? WHERE username=?",privateHash,username);
 const status=()=>web('login',{action:'pin-status',username},undefined,true);
 assert.deepEqual(await status(),{step:'password'});
 assert.equal((await web('account-lookup',{...info,action:'check'},undefined,true)).teacherRequired,true);
 assert.equal(await web('login',{action:'set-pin',username,password:privatePassword,pin,confirm:pin}),200);
 for(let i=1;i<=5;i++){
  assert.deepEqual(await status(),{step:'pin'});
  const result=await web('login',{action:'pin',username,pin:'1111'},undefined,true);
  assert.deepEqual(result,{step:i===5?'password':'pin',remaining:5-i});
 }
 assert.deepEqual(await status(),{step:'password',remaining:0});
 assert.equal(await web('login',{action:'password',username,password:privatePassword}),200);
 assert.deepEqual(await status(),{step:'pin'});
 db.run('UPDATE station_agent SET stamp=0');
 assert.equal(await web('account-lookup'),403);
 assert.equal(await web('login',{action:'pin',username,pin}),403);
 assert.equal(await call('station/policy'),200);
 console.log('Agent lookup, PIN, one-time login, bridge isolation, teacher-only approval and stale session OK');
 if(process.env.LUMI_TEST_FEED){
  assert.equal(await call('/agent-release/latest.json'),200);
  assert.equal(await call('/agent-release/latest.json',undefined,undefined,'f'.repeat(32)),403);
  assert.equal(await call('/agent-release/../room.key'),403);
  assert.equal(await call('/agent-release/'+'0'.repeat(64)),404);
  console.log('LAN update access and file restrictions OK');
 }
 const departure={eventId:'d'.repeat(32),ageMs:10};
 assert.equal(await call('station/departure',undefined,departure),200);
 assert.equal(await call('station/departure',undefined,departure),200);
 assert.equal(db.query("SELECT COUNT(*) n FROM station_departures")[0].n,1);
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
 const kiosk='LumiDesktop '+crypto.randomUUID().replaceAll('-','').repeat(2);
 const ticket=crypto.randomUUID().replaceAll('-','').repeat(2);
 const prepare={name:'LAB01',prepareKiosk:true,kioskTransfer:ticket};
 const claim={name:'LAB01',kioskTransfer:ticket};
 const post=(key,body,ip='127.0.0.1')=>call('station/enroll',ip,body,undefined,key,true);
 const before=db.query("SELECT id FROM play_stations WHERE name='LAB01'")[0].id;
 assert.equal(await call('station/enroll',undefined,prepare,undefined,kiosk),403);
 if(process.argv.includes('--desktop')){
  const exe=fileURLToPath(new URL('../Desktop/bin/Debug/net8.0-windows/win-x64/LumiAgent.exe',import.meta.url));
  await promisify(execFile)(exe,['--test-kiosk-transfer'],{windowsHide:true,timeout:10000,env:{...process.env,
   LUMI_TEST_PORT:String(probe.tlsPort),LUMI_TEST_CERT:cert.toString(),LUMI_TEST_KEY:auth.split(' ')[1],LUMI_TEST_TICKET:ticket}});
  console.log('Windows Agent transfer authorization over pinned TLS OK');
 }else assert.equal((await post(auth,prepare)).prepared,true);
 assert.equal((await post(kiosk,claim)).retrying,true);
 db.run('UPDATE station_pulse SET stamp=0 WHERE id=?',before);
 assert.equal((await post(kiosk,claim,'127.0.0.2')).approved,false);
 assert.equal((await post(kiosk,{...claim,kioskTransfer:'0'.repeat(64)})).approved,false);
 assert.equal((await post(kiosk,claim)).approved,true);
 assert.equal(await call('station/policy'),403);
 assert.equal((await call('station/policy',undefined,undefined,undefined,kiosk,true)).stationId,before);
 assert.equal((await post(auth,claim)).approved,false);
 assert.equal((await post(kiosk,{name:'LAB01'})).approved,true);
 assert.equal(db.query("SELECT COUNT(*) n FROM play_stations WHERE name='LAB01'")[0].n,1);
 console.log('One-time kiosk transfer, same station, wrong IP, wrong ticket, busy session and replay OK');
 const fresh='LumiDesktop '+crypto.randomUUID().replaceAll('-','').repeat(2);
 const join={name:'LAB01',autoJoin:true};
 assert.equal((await post(fresh,join)).retrying,true);
 db.run('UPDATE station_pulse SET stamp=0 WHERE id=?',before);
 assert.equal((await post(fresh,join)).approved,true);
 assert.equal((await post(fresh,join)).approved,true);
 const policy=await call('station/policy',undefined,undefined,undefined,fresh,true);
 assert.notEqual(policy.stationId,before);
 assert.equal(policy.exitAllowed,false);
 assert.equal(db.query('SELECT COUNT(*) n FROM play_stations')[0].n,2);
 db.run('DELETE FROM lan_enrollment');
 const another='LumiDesktop '+crypto.randomUUID().replaceAll('-','').repeat(2);
 assert.equal((await post(another,join)).approved,true);
 assert.equal(db.query('SELECT COUNT(*) n FROM play_stations')[0].n,3);
 console.log('Automatic enrollment after profile migration OK');
 if(lab.length){
  const feed=process.env.LUMI_TEST_FEED;
  assert.ok(feed,'Set LUMI_TEST_FEED to the staged updates directory');
  const manifest=JSON.parse(readFileSync(feed+'/latest.json','utf8'));
  const ids=await Promise.all(lab.map(async(ip,i)=>{
   const key='LumiDesktop '+crypto.randomUUID().replaceAll('-','').repeat(2);
   const bridge=crypto.randomUUID().replaceAll('-','');
   const query=(path,body)=>call(path,ip,body,bridge,key,true);
   assert.equal((await query('station/enroll',{name:'PILOT'+i,autoJoin:true})).approved,true,ip);
   const {stationId}=await query('station/policy');
   assert.ok(stationId,ip);
   assert.equal(await call('account-lookup',ip,undefined,bridge,''),200);
   assert.deepEqual(await query('/agent-release/latest.json'),manifest);
   assert.equal(await call('session',ip,undefined,bridge,key),200,ip);
   return stationId;
  }));
  assert.equal(new Set(ids).size,lab.length);
  console.log('50 concurrent loopback clients: enrollment, policy, manifest and session OK');
 }
}finally{udp.close();server.close();closeDatabase()}
