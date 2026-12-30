import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';

test('Lumi loads one consistent build without merge markers',()=>{
 const file=name=>new URL('./public/'+name,import.meta.url);
 const read=name=>readFileSync(file(name),'utf8');
 for(const name of ['index.html','style.css','app.js','version.json']){
  const conflict=read(name).split(/\r?\n/).findIndex(line=>/^(?:<{7}|={7}|>{7})(?:\s|$)/.test(line));
  assert.equal(conflict,-1,'Merge conflict in public/'+name+' at line '+(conflict+1));
 }
 const {version}=JSON.parse(read('version.json'));
 const html=read('index.html');
 assert.deepEqual([...html.matchAll(/<script type="module" src="([^"]+)"/g)].map(m=>m[1]),['/app.js?v='+version]);
 assert.ok(html.includes('data-href="/style.css?v='+version+'"'));
 const shared=read(read('app.js').match(/chunks\/common-[\w-]{8}\.js/)[0]);
 for(const part of ['login','interface','study','admin','shop']){
  const asset=shared.match(new RegExp('chunks/'+part+'-[a-f0-9]{12}\\.css'))?.[0];
  assert.ok(asset && existsSync(file(asset)),part);
 }
 const chunks=[...html.matchAll(/rel="modulepreload" href="\/(chunks\/common-[^"]+\.js)"/g)];
 assert.equal(chunks.length,1);
 assert.ok(existsSync(file(chunks[0][1]))&&read('app.js').includes(chunks[0][1]));
});

test('the active admin bundle includes live submission tracking',()=>{
 const read=name=>readFileSync(new URL('./public/'+name,import.meta.url),'utf8');
 const panel=read(read('app.js').match(/chunks\/app-[\w-]{8}\.js/)[0]).match(/import\(["']\.\/(admin-panels-[\w-]+\.js)["']\)/);
 assert.ok(panel,'Missing admin panel import');
 const admin=read('chunks/'+panel[1]);
 for(const label of ['Vừa chuyển bài','Đang theo dõi','/admin/submissions?history=1']){
  assert.ok(admin.includes(label),'Rebuild admin panel to include '+label);
 }
});

test('the served Lumi Play admin panel and stylesheet include the same dashboard views',()=>{
 const read=name=>readFileSync(new URL('./public/'+name,import.meta.url),'utf8');
 const path=read(read('app.js').match(/chunks\/app-[\w-]{8}\.js/)[0]).match(/import\(["']\.\/(admin-panels-[\w-]+\.js)["']\)/)?.[1];
 assert.ok(path,'Missing admin panel import');
 const panel=read("chunks/"+path),css=read('style.css');
 for(const marker of ['ps-conditions','lp-person','lp-tag','lp-pc','lp-ring','lp-manage']){
  assert.ok(panel.includes(marker)&&css.includes('.'+marker),'Missing Lumi Play UI in current build: '+marker);
 }
});

import {cleanAssetConflict} from './repair-entry.mjs';

test('Rebuild conflicts involving only generated URLs, preserving manual HTML conflicts',()=>{
 const links=hash=>[' <link rel="stylesheet" href="/style.css?v='+hash+'">',
   ' <link rel="modulepreload" href="/chunks/common-'+hash+'.js">',
   ' <script type="module" src="/app.js?v='+hash+'"></script>'].join('\n');
 const conflict=['<head>','<<<<<<< HEAD',links('abc123'),'=======',links('def456'),'>>>>>>> incoming','</head>'].join('\n');
 for(const nl of ['\n','\r\n']){
   const input=conflict.replaceAll('\n',nl);
   const hint=' <link rel="preload" href="/assets/nunito-vietnamese.woff2" as="font" type="font/woff2" crossorigin>';
   for(const hash of ['abc123','def456']){
     const block=links(hash).replaceAll('\n',nl);
     const merged=input.replace(block,hint+nl+block);
     assert.equal(cleanAssetConflict(merged),['<head>',hint,block,'</head>'].join(nl));
     assert.throws(()=>cleanAssetConflict(merged.replace(hint,hint+nl+'<title>Other</title>')),/Resolve merge/);
   }
   assert.equal(cleanAssetConflict(input),['<head>',links('abc123'),'</head>'].join('\n').replaceAll('\n',nl));
   assert.throws(()=>cleanAssetConflict(input.replace('=======','<title>Other</title>'+nl+'=======')),/Resolve merge/);
 }
});

import {createHash} from 'node:crypto';
import {recoverRelease,needsReleaseBuild,localRelease} from './repair-entry.mjs';

test('running server rebuilds a conflicted bundle and its chunks without writing files',async()=>{
 const read=name=>readFileSync(new URL('./public/'+name,import.meta.url),'utf8');
 const before=read('app.js');
 const conflict=(a,b)=>['<<<<<<< HEAD',a.trimEnd(),'=======',b.trimEnd(),'>>>>>>> upstream',''].join('\n');
 const version=JSON.parse(read('version.json')).version;
 const merged=name=>name==='app.js'?conflict('broken left','broken right'):
  name==='style.css'?read(name):conflict(read(name),read(name).replaceAll(version,'112233aabbcc'));
 const files=await localRelease(merged);
 const js=files['/app.js'],html=files['/index.html'];
 const hash=createHash('sha256').update(js).update(read('style.css')).digest('hex').slice(0,12);
 assert.equal(JSON.parse(files['/version.json']).version,hash);
 assert.ok(html.includes('/app.js?v='+hash));
 const chunk=html.match(/\/chunks\/common-[\w-]+\.js/)[0];
 assert.ok(files[chunk]&&js.includes(chunk.slice(1)));
 assert.equal(read('app.js'),before);
 await assert.rejects(localRelease(name=>name==='index.html'?conflict('<title>A</title>','<title>B</title>'):merged(name)),/Resolve merge/);
});

test('release ID matches the JavaScript and CSS served together',()=>{
 const read=name=>readFileSync(new URL('./public/'+name,import.meta.url));
 const version=createHash('sha256').update(read('app.js')).update(read('style.css')).digest('hex').slice(0,12);
 assert.equal(JSON.parse(read('version.json')).version,version);
});

test('local startup recovers both release files without choosing a merge side',()=>{
 const read=name=>readFileSync(new URL('./public/'+name,import.meta.url),'utf8');
 const {version}=JSON.parse(read('version.json'));
 const conflict=(a,b)=>['<<<<<<< HEAD',a.trimEnd(),'=======',b.trimEnd(),'>>>>>>> incoming',''].join('\n');
 assert.equal(recoverRelease(read),null);
 assert.equal(needsReleaseBuild(read),false);
 const badApp=name=>name==='app.js'?conflict('const a=1','const a=2'):read(name);
 assert.equal(needsReleaseBuild(badApp),true);
 const files={};
 for(const name of ['index.html','version.json']){
  const side=id=>read(name).replaceAll(version,id);
  files[name]=conflict(side('aaaaaaaaaaaa'),side('bbbbbbbbbbbb'));
 }
 const load=name=>files[name]??read(name);
 const output=recoverRelease(load);
 assert.equal(needsReleaseBuild(name=>name==='app.js'?badApp(name):load(name)),true);
 assert.equal(output['/index.html'],read('index.html'));
 assert.equal(output['/version.json'],read('version.json'));
 files['version.json']=files['version.json'].replace('"prefetch":true','"prefetch":false');
 assert.throws(()=>recoverRelease(load),/policy conflict/);
 assert.throws(()=>needsReleaseBuild(load),/policy conflict/);
});
