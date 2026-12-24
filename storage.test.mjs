import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {localStore,sendFile} from './storage/local.mjs';
import {mirror,notify,restore} from './storage/mirror.mjs';

async function temp(t){
 const dir=await mkdtemp(join(tmpdir(),'lumi-test-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 return dir;
}
test('60 simultaneous cache misses share one read, updates invalidate, memory stays bounded',async t=>{
 const dir=await temp(t),store=localStore({budget:12});
 const file=pathToFileURL(join(dir,'test.png'));
 await writeFile(file,'ABCDEF');
 await Promise.all(Array.from({length:60},()=>store.get(file)));
 assert.equal(store.stats().reads,1);
 await writeFile(file,'changed');
 assert.equal((await store.get(file)).bytes.toString(),'changed');
 for(let i=0;i<4;i++){
  const next=pathToFileURL(join(dir,i+'.png'));
  await writeFile(next,'12345678');
  await store.get(next);
 }
 assert.equal(store.stats().used,8);
});
test('LAN server supports HEAD, 304 and partial streaming on large media',async t=>{
 const file=pathToFileURL(join(await temp(t),'test.mp4'));
 await writeFile(file,'0123456789');
 const store=localStore({threshold:5});
 const server=createServer((req,res)=>sendFile(req,res,file,'video/mp4','no-cache',store)).listen(0,'127.0.0.1');
 await once(server,'listening');
 t.after(()=>server.close());
 const url='http://127.0.0.1:'+server.address().port;
 const head=await fetch(url,{method:'HEAD'});
 assert.equal(head.headers.get('Content-Length'),'10');
 assert.equal((await fetch(url,{headers:{'If-None-Match':head.headers.get('etag')}})).status,304);
 const partial=await fetch(url,{headers:{Range:'bytes=3-6'}});
 assert.equal(partial.status,206);
 assert.equal(await partial.text(),'3456');
 assert.equal(await (await fetch(url,{headers:{Range:'bytes=-2'}})).text(),'89');
 assert.equal((await fetch(url,{headers:{Range:'bytes=10-'}})).status,416);
 assert.equal(store.stats().used,0);
});
test('media snapshots deduplicate, preserve versions, refuse corruption and exclude records',async t=>{
 const root=await temp(t),folder=join(root,'Drive'),dir=join(root,'source');
 await mkdir(folder);await mkdir(dir);
 for(const name of ['x.glb','y.png','study.sqlite','.env'])await writeFile(join(dir,name),'sample');
 const opts={folder,dir,apply:true};
 assert.equal((await mirror({...opts,apply:false})).files,2);
 assert.deepEqual(await readdir(folder),[]);
 await assert.rejects(mirror({...opts,limit:1}),/budget/);
 const first=await mirror(opts);
 assert.equal(first.copied,1);
 assert.equal((await mirror(opts)).copied,0);
 await writeFile(join(dir,'x.glb'),'changed');
 assert.equal((await mirror(opts)).copied,1);
 const target=join(root,'restore');
 await restore(folder,first.snapshot,target);
 assert.equal(await readFile(join(target,'x.glb'),'utf8'),'sample');
 await assert.rejects(restore(folder,first.snapshot,target),{code:'EEXIST'});
 const blobs=join(folder,'LumiMedia-v1','objects');
 await writeFile(join(blobs,(await readdir(blobs))[0]),'broken');
 await assert.rejects(mirror(opts),/Verification/);
});
test('Telegram disabled by default, only sends counts, detects rejection',async()=>{
 assert.equal(await notify({},null,assert.fail),false);
 const env={LUMI_TELEGRAM_ENABLED:'1',LUMI_TELEGRAM_TOKEN:'123:test',LUMI_TELEGRAM_CHAT_ID:'-123'};
 await notify(env,{files:3,copied:1,student:'private'},async(url,{body})=>{
  assert.ok(!body.includes('private'));assert.ok(body.includes('3'));
  return Response.json({ok:true});
 });
 await assert.rejects(notify(env,null,async()=>Response.json({ok:false})),/unavailable/);
});
