import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer,get} from 'node:http';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import {classroomViews} from './classroom-views.mjs';
import {pilotProof} from './classroom.mjs';

test('60 clients: slow readers resync without blocking other stations',async t=>{
 const room=classroomViews({get:()=>({secret:'sample'}),now:Date.now,fail:()=>assert.fail()});
 const targets=Array.from({length:60},(_,i)=>({id:String(i),instance:'sample'}));
 const {key}=room.present('teacher',{action:'start',targets});
 const push=(keyFrame=false)=>{
  const bytes=Buffer.alloc(keyFrame?56000:9000);
  bytes.set(keyFrame?[0,0,0,157,1,42,64,0,64,0]:[1,0,0]);
  return room.present('teacher',{action:'vp8',key,bytes});
 };
 const pulse=()=>room.present('teacher',{action:'frame',key,image:'data:image/jpeg;base64,/9j/AAA'});
 pulse();push(true);
 const server=createServer((req,res)=>room.receive(req.url.slice(1),pilotProof('sample',Date.now()),'',res));
 server.listen(0,'127.0.0.1');await once(server,'listening');
 t.after(()=>{room.present('teacher',{action:'stop',key});server.closeAllConnections();server.close()});
 const counts=targets.map(()=>0);
 const clients=await Promise.all(targets.map(({id},i)=>new Promise((resolve,reject)=>{
  get('http://127.0.0.1:'+server.address().port+'/'+id,r=>{
   r.on('data',chunk=>{counts[i]+=chunk.length});
   if(i<3)r.pause();
   resolve(r);
  }).on('error',reject);
 })));
 assert.equal(push().waiting,60);
 let slow=0;
 for(let i=0;i<480;i++){
  if(i===400)clients.slice(0,3).forEach(c=>c.resume());
  const stats=push(i%30===0);slow=Math.max(slow,stats.slow);
  assert.equal(stats.receivers,60);
  if(i%5===0)await delay(2);
 }
 await delay(100);
 const before=counts.slice();
 push(true);push();await delay(100);
 assert.ok(counts.every((n,i)=>n>before[i]));
 assert.ok(counts.slice(3).every(n=>n>4000000));
 t.diagnostic('60 loopback streams, 3 paused and resumed, peak backpressure '+slow);
});
