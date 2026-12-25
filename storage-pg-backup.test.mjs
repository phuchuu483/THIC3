import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {randomBytes} from 'node:crypto';
import {seal,unseal} from './storage/pg-backup.mjs';
import {notify} from './storage/mirror.mjs';

test('PG archives reject damage, wrong keys and overwrites',async t=>{
 const home=await mkdtemp(join(tmpdir(),'lumi-test-'));
 t.after(()=>rm(home,{recursive:true,force:true}));
 const path=name=>join(home,name);
 const secret=path('recovery.key'),src=path('source'),file=path('encrypted');
 const bytes=randomBytes(80000);
 await writeFile(secret,randomBytes(32));
 await writeFile(src,bytes);
 await seal(home,src,file);
 await assert.rejects(seal(home,src,file),{code:'EEXIST'});
 await unseal(home,file,path('copy'));
 assert.deepEqual(await readFile(path('copy')),bytes);
 await assert.rejects(unseal(home,file,src),{code:'EEXIST'});
 assert.deepEqual(await readFile(src),bytes);
 const data=await readFile(file);
 for(const i of [0,10,100,data.length-1]){
  const bad=Buffer.from(data);
  bad[i]^=1;
  await writeFile(path('bad'),bad);
  await assert.rejects(unseal(home,path('bad'),path('out'+i)));
 }
 await writeFile(secret,randomBytes(32));
 await assert.rejects(unseal(home,file,path('wrong')));
});

test('Telegram distinguishes empty Neon from production and excludes private fields',async()=>{
 const env={LUMI_TELEGRAM_ENABLED:'1',LUMI_TELEGRAM_TOKEN:'1:test',LUMI_TELEGRAM_CHAT_ID:'-1'};
 let text;
 const send=async(_,options)=>{
  text=JSON.parse(options.body).text;
  return {ok:true,json:async()=>({ok:true})};
 };
 for(const postgres of ['verified','failed']){
  await notify(env,{files:1,copied:0},send,{postgres,pgArchive:{name:'private',tables:0,bytes:911}});
  assert.doesNotMatch(text,/private|1:test/);
  assert.match(text,postgres==='verified'?/Chưa có bảng ứng dụng.*D1 production/:/thất bại/);
 }
});
