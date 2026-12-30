import initSQLite from 'sql.js/dist/sql-wasm-browser.js';
import wasm from 'sql.js/dist/sql-wasm-browser.wasm';
import {snapshot,restore,seal,unseal,policy} from './archive.mjs';

async function report(env,text){
 const res=await fetch('https://api.telegram.org/bot'+env.BOT+'/sendMessage',{
  method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({chat_id:env.CHAT,text:'Lumi · D1 production\n'+text})
 });
 if(!res.ok || !(await res.json()).ok) throw Error('telegram');
}
async function pending(env){
 const {keys,list_complete}=await env.STAGE.list({prefix:'im-db-'});
 if(!list_complete) throw Error('queue');
 return keys.filter(k=>!k.metadata.done).map(k=>({name:k.name,...k.metadata}));
}
async function run(env,time,manual){
 let step='đọc D1';
 try {
  const data=await snapshot(env.DB);
  const {kind,expires,verify}=policy(time,manual);
  const name='im-db-'+new Date(time).toISOString().replace(/[-:.]/g,'')+'-'+kind+'.lumi';
  step='mã hóa';
  const key=Uint8Array.from(atob(env.ARCHIVE),c=>c.charCodeAt(0));
  const file=await seal(key,data);
  const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',file)),b=>b.toString(16).padStart(2,'0')).join('');
  const metadata={sha,expires,verify};
  step='lưu bản mã hóa';
  await env.STAGE.put(name,file,{metadata,expiration:Math.ceil(expires/1000)});
  if(verify){
   step='khôi phục thử';
   globalThis.location ??= new URL('https://localhost/');
   const SQL=await initSQLite({instantiateWasm(imports,ready){
    const instance=new WebAssembly.Instance(wasm,imports);ready(instance);return instance.exports;
   }});
   restore(SQL,await unseal(key,file));
  }
  step='kiểm tra hàng đợi';
  const late=(await pending(env)).filter(k=>k.name!==name).length;
  step='Telegram';
  await report(env,'Đã sao lưu mã hóa · '+kind+' · '+Math.ceil(file.byteLength/1024)+' KiB\n'+
   (verify?'Khôi phục thử thành công.\n':'')+'Chờ Google Drive nhận.'+(late?' ⚠️ Còn '+late+' bản cũ chưa xác nhận.':''));
  return {name,verify,bytes:file.byteLength,telegram:true};
 } catch {
  if(step!=='Telegram') await report(env,'⚠️ Lỗi ở bước '+step+'.');
  throw Error(step);
 }
}
const json=value=>Response.json(value,{headers:{'Cache-Control':'no-store'}});
export default {
 async scheduled(event,env){await run(env,event.scheduledTime,false)},
 async fetch(req,env){
  const path=new URL(req.url).pathname;
  const auth=req.headers.get('Authorization');
  const admin=env.ADMIN && auth==='Bearer '+env.ADMIN;
  const missing=()=>new Response(null,{status:404});
  if(!admin && (!env.PULL || auth!=='Bearer '+env.PULL)) return missing();
  if(admin && path==='/run' && req.method==='POST'){
   try {return json(await run(env,Date.now(),true))}
   catch(e){return Response.json({error:e.message==='telegram'?'telegram':e.message.slice(0,30)},{status:503})}
  }
  if(path==='/pending' && req.method==='GET') return json(await pending(env));
  const [,action,name]=path.split('/');
  if(!/^im-db-\d{8}T\d{9}Z-(6h|day|month|manual)\.lumi$/.test(name)) return missing();
  const {value,metadata}=await env.STAGE.getWithMetadata(name,'arrayBuffer');
  if(!value) return missing();
  if(action==='file' && req.method==='GET') return new Response(value,{headers:{'Cache-Control':'no-store','Content-Type':'application/octet-stream'}});
  if(action==='ack' && req.method==='POST' && (await req.text())===metadata.sha){
   if(!metadata.done){
    await report(env,'✅ Google Drive đã lưu và đối chiếu SHA-256\n'+name);
    await env.STAGE.put(name,value,{metadata:{...metadata,done:true},expiration:Math.ceil(metadata.expires/1000)});
   }
   return json({ok:true});
  }
  return missing();
 }
};
