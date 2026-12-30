import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import test from 'node:test';

test('Apps Script checks Drive content before ack, retries without duplicating files or triggers',()=>{
 const body=Buffer.from('ciphertext');
 const name='im-db-20261230T044417184Z-manual.lumi';
 const sha=createHash('sha256').update(body).digest('hex');
 const blob={getBytes:()=>body,setName(){return this}};
 const entries={},triggers=[],files=[];
 let ack=0,broken=true;
 const folder={
  getName:()=>'Lumi',isTrashed:()=>false,getSharingAccess:()=>1,
  getFoldersByName:()=>iterator([folder]),getFilesByName:()=>iterator(files),
  createFile:()=>{const f={getId:()=>'1',getBlob:()=>broken?{getBytes:()=>Buffer.alloc(0)}:blob};files.push(f);return f}
 };
 function iterator(items){let i=0;return {hasNext:()=>i<items.length,next:()=>items[i++]}}
 const ctx={
  DriveApp:{getFolderById:()=>folder,Access:{PRIVATE:1}},
  LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},
  PropertiesService:{getScriptProperties:()=>({setProperty:(k,v)=>entries[k]=v})},
  ScriptApp:{getProjectTriggers:()=>triggers,newTrigger:n=>({timeBased(){return this},everyMinutes(m){assert.equal(m,15);return this},create(){triggers.push({getHandlerFunction:()=>n})}})},
  Utilities:{DigestAlgorithm:{SHA_256:1},computeDigest:(_,bytes)=>[...createHash('sha256').update(bytes).digest()]},
  UrlFetchApp:{fetch:(url,options)=>{
   if(url.includes('/ack/')){assert.equal(options.payload,sha);ack++}
   return {getResponseCode:()=>200,getBlob:()=>blob,getContentText:()=>JSON.stringify([{name,sha,expires:Date.now()+86400000}])}
  }}
 };
 runInNewContext(readFileSync('storage/d1/Drive.gs','utf8'),ctx);
 assert.throws(()=>ctx.installLumi(),/Drive checksum/);
 assert.equal(ack,0);
 broken=false;
 ctx.installLumi();ctx.installLumi();
 assert.equal(ack,2);assert.equal(files.length,1);assert.equal(triggers.length,1);
 assert.equal(JSON.parse(entries[name]).sha,sha);
});
