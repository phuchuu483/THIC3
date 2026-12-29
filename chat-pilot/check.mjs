import {file} from './setup.mjs';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const origin='https://lumi-chat27-pilot.phuchuu0120.workers.dev';
const config=JSON.parse(readFileSync(file,'utf8'));
async function post(path,code='',cookie='',source=origin){
 return fetch(origin+path,{method:'POST',headers:{Origin:source,Cookie:cookie},
  body:new URLSearchParams({code}),redirect:'error',signal:AbortSignal.timeout(12000)});
}
assert.equal((await post('/enter','invalid')).status,403);
assert.equal((await post('/check')).status,401);
assert.equal((await post('/enter','invalid','','https://other.invalid')).status,403);
console.log('Denied invalid code, missing cookie and foreign origin');
for(const [name,code] of [['Minh',config.PILOT_MINH],['An',config.PILOT_AN]]){
 const login=await post('/enter',code);
 assert.equal(login.status,200);
 assert.ok((await login.text()).includes('Demo '+name));
 const cookie=login.headers.get('set-cookie').split(';')[0];
 const check=await post('/check','',cookie);
 assert.equal(check.status,200);
 const html=await check.text();
 assert.ok(html.includes('Vé hợp lệ')&&!html.includes('name="ticket"'));
 assert.equal((await post('/open','',cookie)).status,404);
 console.log(name,'OK · internal ticket verified, external transfer disabled');
}
