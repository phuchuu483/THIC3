import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {createInterface} from 'node:readline';
import {randomBytes} from 'node:crypto';
import {games} from './public/arcade/registry.js';

test('local startup seeds all six games and checks ownership before serving modules',{timeout:15000},async t=>{
 const password=randomBytes(20).toString('hex');
 const child=spawn(process.execPath,['local-server.mjs'],{
  cwd:new URL('.',import.meta.url),stdio:['ignore','pipe','inherit'],
  env:{...process.env,STUDY_DB:':memory:',HOST:'127.0.0.1',PORT:'0',STUDY_ADMIN_PASSWORD:password}
 });
 t.after(()=>child.kill());
 const lines=createInterface({input:child.stdout});
 const [line]=await once(lines,'line',{signal:t.signal});
 const base=line.match(/http:\/\/127\.0\.0\.1:\d+/)[0];
 const request=(path,init)=>fetch(base+path,init);
 const player=await request('/arcade/player.html');
 assert.equal(player.status,200);
 assert.match(player.headers.get('content-security-policy'),/frame-ancestors 'self'/);
 const login=await request('/api/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'admin',password})});
 assert.equal(login.status,200);
 const headers={cookie:login.headers.get('set-cookie').split(';')[0]};
 const wallet=await (await request('/api/student-rewards',{headers})).json();
 for(const {id} of games){
  assert.ok(wallet.products.some(p=>p.kind==='game'&&p.id===id));
  const path='/arcade/modules/'+id+'.js';
  assert.equal((await request(path)).status,401);
  assert.equal((await request(path,{headers})).status,403);
 }
 assert.equal((await request('/arcade/unknown.js')).status,404);
});
