import test from 'node:test';
import assert from 'node:assert/strict';
import {releaseManager} from './releases.mjs';

const local={method:'POST',socket:{remoteAddress:'127.0.0.1'},headers:{host:'localhost:3000',origin:'http://localhost:3000','content-type':'application/json'}};
const admin={role:'admin'};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
test('Only local admin can publish and simultaneous clicks share one job',async()=>{
 let calls=0;
 const r=releaseManager({enabled:true,latest:null,run:async()=>{calls++;return '1798623447'}});
 for(const req of [{lumiStudentLan:true},{method:'GET'},{socket:{remoteAddress:'192.168.1.2'}},{headers:{...local.headers,origin:'https://other.test'}}])
  assert.equal(r.start({...local,...req},admin).status,403);
 assert.equal(r.start(local,{role:'user'}).status,403);
 assert.equal(r.start(local,null).status,403);
 assert.equal(r.start(local,admin).body.phase,'building');
 assert.equal(r.start(local,admin).status,202);
 await tick();
 assert.equal(calls,1);
 assert.equal(r.info().phase,'published');
 assert.equal(r.report('pc','a',{'x-lumi-running':'1798623403','x-lumi-staged':'1798623447'}),'1798623447');
 assert.equal(r.status({id:'pc',instance:'b'}),null);
 assert.equal(r.status({id:'pc',instance:'a'}).staged,'1798623447');
 assert.equal(r.status({id:'pc',instance:'a'}).autoRestart,false);
 r.report('pc','b',{'x-lumi-running':'1798623447','x-lumi-auto-restart':'1'});
 assert.equal(r.status({id:'pc',instance:'b'}).autoRestart,true);
});
test('Failed publication keeps the last release and supports retry',async()=>{
 let failed=true;
 const r=releaseManager({enabled:true,latest:'1798623403',run:async()=>{if(failed)throw Error();return '1798623447'}});
 r.start(local,admin);
 await tick();
 assert.deepEqual(r.info(),{phase:'failed',latest:'1798623403'});
 failed=false;
 r.start(local,admin);
 await tick();
 assert.equal(r.info().latest,'1798623447');
});
