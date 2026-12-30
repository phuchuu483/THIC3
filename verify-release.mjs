// Verify local artifacts only. Never deploy, connect to D1, or touch student files.
import {build} from 'vite';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {join} from 'node:path';

const conflict=/^(?:<{7}|={7}|>{7}|\|{7})(?:\s|$)/m;
const paths=execFileSync('git',['ls-files','-z','--cached','--others','--exclude-standard','--','frontend','functions','cloud','*.mjs','public/index.html','public/app.js','public/style.css','public/sw.js','public/version.json'],{encoding:'utf8'}).split('\0');
for(const path of paths){
 if(!/\.(?:[cm]?jsx?|tsx?|css|html|sql|json)$/.test(path))continue;
 assert.ok(!conflict.test(readFileSync(path,'utf8')),'Unresolved Git conflict in '+path);
}
const {output}=await build({logLevel:'error',build:{write:false}});
for(const asset of output){
 const file=join('public',asset.fileName);
 const compiled=Buffer.from(asset.type==='chunk'?asset.code:asset.source);
 assert.ok(compiled.equals(readFileSync(file)),'Stale build: '+file);
}
const version=createHash('sha256').update(readFileSync('public/app.js')).update(readFileSync('public/style.css')).digest('hex').slice(0,12);
assert.equal(JSON.parse(readFileSync('public/version.json','utf8')).version,version);
const html=readFileSync('public/index.html','utf8');
for(const name of ['app.js','style.css'])assert.ok(html.includes('/'+name+'?v='+version+'"'));
console.log('Verified',output.length,'build outputs for',version);
