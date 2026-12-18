import {test} from 'node:test';
import assert from 'node:assert/strict';
import {requestJSON} from './frontend/api-response.ts';

const html=(status=200)=>new Response('<!DOCTYPE html><title>Lumi</title>',{status,headers:{'Content-Type':'text/html'}});
test('session recovers from HTML without losing course params or credentials',async()=>{
 const urls=[];
 const result=await requestJSON('/api/session?study=1&course=3',{credentials:'same-origin'},async(url,init)=>{
  urls.push(url);
  assert.equal(init.credentials,'same-origin');
  assert.equal(init.cache,'no-store');
  assert.equal(init.headers.get('Accept'),'application/json');
  return urls.length===1?html():Response.json({user:null});
 });
 assert.equal(urls.length,2);
 assert.match(urls[1],/^\/api\/session\?study=1&course=3&_retry=\d+$/);
 assert.deepEqual(result.data,{user:null});
});
test('invalid JSON then HTML stops after one retry and offers a readable error',async()=>{
 let calls=0;
 await assert.rejects(requestJSON('/api/session',{},async()=>++calls===1?
  new Response('<html>',{headers:{'content-type':'application/json'}}):html(503)),
  {status:503,message:/Chưa tải được dữ liệu/});
 assert.equal(calls,2);
});
test('login and submission are never replayed, including when Pages returns HTML',async()=>{
 for(const path of ['/api/login','/api/attempts']){
  let calls=0;
  await assert.rejects(requestJSON(path,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'},async(_,init)=>{
   calls++;
   assert.equal(init.headers.get('Content-Type'),'application/json');
   assert.equal(init.body,'{}');
   return html();
  }),{status:502,message:/chưa xác nhận/});
  assert.equal(calls,1);
 }
});
test('JSON API errors keep their original status and message',async()=>{
 const {response,data}=await requestJSON('/api/login',{method:'POST'},async()=>Response.json({error:'Sai mật khẩu'},{status:401}));
 assert.equal(response.status,401);
 assert.equal(data.error,'Sai mật khẩu');
});
