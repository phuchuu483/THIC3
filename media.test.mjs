import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {mediaRoute} from './cloud/media.mjs';
import {checkedPng,subjectStudio} from './subject-ui.mjs';
import {fail} from './api.mjs';

function setup(){
  const db=new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE users(id INTEGER PRIMARY KEY,role TEXT,active INTEGER);
    CREATE TABLE sessions(key TEXT,user INTEGER,expires INTEGER);
    CREATE TABLE ui_assets(id INTEGER PRIMARY KEY,name TEXT,url TEXT UNIQUE);
    INSERT INTO users VALUES(1,'admin',1),(2,'user',1),(3,'admin',0);`);
  for (const id of [1,2,3]) db.prepare('INSERT INTO sessions VALUES(?,?,?)')
    .run(createHash('sha256').update(String(id)).digest('hex'),id,Date.now()+60000);
  const DB={prepare(sql){
    const stmt=db.prepare(sql);
    return {bind:(...args)=>({first:()=>stmt.get(...args),run:()=>({meta:stmt.run(...args)})})};
  }};
  const objects=new Map();
  const MEDIA={get:key=>objects.get(key),put:(key,value)=>objects.set(key,value)};
  const env={DB,MEDIA};
  const path='/api/admin/ui/assets';
  function request(user,body,url=path,headers={}){
    const req=new Request('https://example.org'+url,{method:body?'POST':'GET',headers});
    return mediaRoute(env,req,String(user),()=>body,new Headers());
  }
  const image=readFileSync(new URL('./public/assets/lumi-192.png',import.meta.url)).toString('base64');
  const data={name:'Lumi',image};
  const png=checkedPng(image,fail);
  const studio=subjectStudio({kv:true,fail,query:(sql,...args)=>db.prepare(sql).all(...args),
    get:(sql,...args)=>db.prepare(sql).get(...args),run:(sql,...args)=>db.prepare(sql).run(...args)});
  return {db,objects,MEDIA,request,path,data,png,studio};
}

test('KV keeps bytes outside D1 and checks permissions even on cache hits',async()=>{
  const {db,objects,request,path,data,png,studio}=setup();
  await assert.rejects(request(2,data),{status:403});
  await assert.rejects(request(3,data),{status:401});
  await assert.rejects(request(1,{...data,image:'bad'}),{status:400});
  assert.equal(objects.size,0);
  const asset=await (await request(1,data)).json();
  assert.equal((await (await request(1,{...data,name:'Second'})).json()).duplicate,true);
  assert.equal(objects.size,1);
  assert.match(db.prepare('SELECT url FROM ui_assets').get().url,/^kv:\d+:[a-f0-9]{64}$/);
  studio.route(path,'PATCH',{id:asset.id,name:'Mèo'});
  assert.deepEqual(studio.route(path,'GET').items,[{id:asset.id,url:asset.url,name:'Mèo',storage:'KV',bytes:Buffer.from(png,'base64').length}]);
  const image=await request(2,null,asset.url);
  assert.equal(Buffer.from(await image.arrayBuffer()).toString('base64'),png);
  const headers={'If-None-Match':image.headers.get('ETag')};
  objects.clear();
  assert.equal((await request(2,null,asset.url,headers)).status,304);
  await assert.rejects(request(3,null,asset.url,headers),{status:401});
  await assert.rejects(request(2,null,asset.url),{status:503});
  db.close();
});

test('Migration preserves the old ID and keeps D1 intact on failed verification',async()=>{
  const {db,MEDIA,request,path,png}=setup();
  const legacy='data:image/png;base64,'+png;
  db.prepare('INSERT INTO ui_assets VALUES(7,?,?)').run('Old',legacy);
  const get=MEDIA.get;
  MEDIA.get=()=>null;
  const migrate=()=>request(1,{id:7},path+'/migrate');
  await assert.rejects(migrate(),{status:503});
  assert.equal(db.prepare('SELECT url FROM ui_assets').get().url,legacy);
  MEDIA.get=get;
  assert.equal((await (await migrate()).json()).url,'/api/ui-image/7');
  assert.equal(Buffer.from(await (await request(2,null,'/api/ui-image/7')).arrayBuffer()).toString('base64'),png);
  await assert.rejects(migrate(),{status:409});
  db.close();
});
