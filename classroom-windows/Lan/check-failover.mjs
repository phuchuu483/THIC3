// Substitute only discovery and test ports. No contact with the live classroom.
import {createServer} from 'node:https';
import {readFileSync} from 'node:fs';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {setTimeout as wait} from 'node:timers/promises';
const read=f=>readFileSync(process.env.LOCALAPPDATA+'/LumiLanPilot/'+f);
const teacher=createServer({key:read('room.key'),cert:read('room.crt')},(req,res)=>res.end('{}'));
teacher.listen(0,'127.0.0.1');
await once(teacher,'listening');
const port=teacher.address().port;
await new Promise(resolve=>teacher.close(resolve));
const source=readFileSync(new URL('client.mjs',import.meta.url),'utf8')
 .replace("import {discover} from './discovery.mjs';","const discover=async()=>globalThis.teacherOnline?'127.0.0.1':null")
 .replace(/const targets=.*;/,"const targets=['127.0.0.1'];")
 .replace(/const ca=.*;/,"const ca=readFileSync(process.env.LOCALAPPDATA+'/LumiLanPilot/room.crt');")
 .replace('port:3443','port:'+port).replaceAll('server.listen(3000','server.listen(0')
 .replace('},10000).unref()', '},50)').replace('hybrid?7000','hybrid?100');
process.argv[1]='room.mjs';process.argv.push('--failover');
const {server}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
await once(server,'listening');
const {get}=await import('node:http');
const call=path=>new Promise((resolve,reject)=>{
 get({hostname:'127.0.0.1',port:server.address().port,headers:{host:'127.0.0.1:3000'},path},r=>{
  r.resume();r.on('end',()=>resolve(r.statusCode));
 }).on('error',reject);
});
async function reconnect(){
 teacher.listen(port,'127.0.0.1');await once(teacher,'listening');
 globalThis.teacherOnline=true;await wait(250);
 assert.equal(await call('/api/session'),503);
 assert.equal(await call('/api/station/policy'),200);
 assert.equal(await call('/api/session'),200);
}
try{
 assert.equal(await call('/api/station/enroll'),503);
 await reconnect();
 globalThis.teacherOnline=false;
 await new Promise(resolve=>teacher.close(resolve));
 assert.equal(await call('/api/station/policy'),502);
 assert.equal(await call('/api/session'),503);
 await reconnect();
 console.log('Agent bridge: offline start, recovery, outage, authenticated LAN recovery OK');
}finally{server.close();teacher.close();process.exitCode??=0}
