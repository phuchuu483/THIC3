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
 assert.ok(html.includes('href="/style.css?v='+version+'"'));
 const chunks=[...html.matchAll(/rel="modulepreload" href="\/(chunks\/common-[^"]+\.js)"/g)];
 assert.equal(chunks.length,1);
 assert.ok(existsSync(file(chunks[0][1]))&&read('app.js').includes(chunks[0][1]));
});
