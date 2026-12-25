import {createHash,randomUUID} from 'node:crypto';
import {createReadStream,constants} from 'node:fs';
import {copyFile,lstat,mkdir,readdir,readFile,rename,unlink,writeFile,realpath} from 'node:fs/promises';
import {join,resolve,isAbsolute,relative} from 'node:path';
import {fileURLToPath} from 'node:url';

const source=fileURLToPath(new URL('../public/assets',import.meta.url));
export {digest,allowed};
const allowed=/^[a-zA-Z0-9-]+\.(?:png|jpe?g|gif|svg|webp|mp4|webm|glb|ogg|wav)$/i;
async function digest(file){
 const hash=createHash('sha256');
 for await(const part of createReadStream(file))hash.update(part);
 return hash.digest('hex');
}
export async function inventory(dir=source){
 const items=[];
 for(const entry of (await readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name,'en'))){
  if(!entry.isFile()||!allowed.test(entry.name))continue;
  const file=join(dir,entry.name);
  const info=await lstat(file);
  if(!info.isFile())throw Error('Invalid source');
  items.push({name:entry.name,size:info.size,sha256:await digest(file)});
 }
 return items;
}
async function existing(file){
 try{
  const s=await lstat(file);
  if(s.isSymbolicLink())throw Error('Unexpected link');
  return s;
 }catch(e){if(e.code!=='ENOENT')throw e}
}
async function verifiedCopy(from,to,item){
 const check=async file=>{
  const st=await existing(file);
  if(!st?.isFile()||st.size!==item.size||await digest(file)!==item.sha256)throw Error('Verification failed: '+item.name);
 };
 if(await existing(to)){await check(to);return false}
 const tmp=to+'.'+randomUUID()+'.part';
 try{
  await copyFile(from,tmp,constants.COPYFILE_EXCL);
  await check(tmp);
  await rename(tmp,to);
 }finally{await unlink(tmp).catch(()=>{})}
 return true;
}
export async function mirror({dir=source,folder,apply=false,limit=1_000_000_000}={}){
 const items=await inventory(dir);
 if(!items.length)throw Error('Empty source');
 const unique=new Map(items.map(x=>[x.sha256,x]));
 const total=[...unique.values()].reduce((n,x)=>n+x.size,0);
 const summary={files:items.length,objects:unique.size,bytes:total,copied:0};
 if(!apply)return summary;
 if(!folder||!isAbsolute(folder)||!Number.isSafeInteger(limit)||limit<=0)throw Error('Check LUMI_DRIVE_DIR and LUMI_MEDIA_LIMIT_BYTES');
 const root=await realpath(folder);
 const rel=relative(await realpath(dir),root);
 if(!rel||(!rel.startsWith('..')&&!isAbsolute(rel)))throw Error('Destination must be outside assets');
 const out=join(root,'LumiMedia-v1');
 if(!await existing(out))await mkdir(out);
 const dest=join(out,'objects');
 if(!await existing(dest))await mkdir(dest);
 const manifest=JSON.stringify({version:1,items},null,2);
 const snapshot=createHash('sha256').update(manifest).digest('hex');
 const index=join(out,snapshot+'.json');
 let usage=0;
 for(const d of [out,dest]){
  for(const entry of await readdir(d)){
   const meta=await existing(join(d,entry));
   if(meta?.isFile())usage+=meta.size;
  }
 }
 let extra=await existing(index)?0:Buffer.byteLength(manifest);
 for(const x of unique.values())if(!await existing(join(dest,x.sha256)))extra+=x.size;
 if(usage+extra>limit)throw Error('Media budget exceeded');
 for(const item of unique.values()){
  if(await verifiedCopy(join(dir,item.name),join(dest,item.sha256),item))summary.copied++;
 }
 if(!await existing(index)){
  const tmp=index+'.'+randomUUID()+'.part';
  try{await writeFile(tmp,manifest,{flag:'wx'});await rename(tmp,index)}
  finally{await unlink(tmp).catch(()=>{})}
 }
 if(await digest(index)!==snapshot)throw Error('Manifest verification failed');
 return {...summary,snapshot};
}
export async function restore(folder,snapshot,target){
 if(!/^[a-f0-9]{64}$/.test(snapshot)||!isAbsolute(folder)||!isAbsolute(target))throw Error('Invalid restore parameters');
 const root=join(folder,'LumiMedia-v1');
 const data=await readFile(join(root,snapshot+'.json'));
 if(createHash('sha256').update(data).digest('hex')!==snapshot)throw Error('Invalid manifest');
 const {version,items}=JSON.parse(data);
 if(version!==1||!Array.isArray(items)||!items.length)throw Error('Invalid snapshot');
 await mkdir(target); // refuse to overwrite an existing project or previous restore
 for(const item of items){
  if(typeof item.name!=='string'||!allowed.test(item.name)||typeof item.sha256!=='string'||!/^[a-f0-9]{64}$/.test(item.sha256))throw Error('Invalid entry');
  await verifiedCopy(join(root,'objects',item.sha256),join(target,item.name),item);
 }
 return {restored:items.length};
}
export async function notify(env,result,send=fetch,log){
 const text=result?'Lumi · Đã kiểm tra '+result.files+' tệp trên máy. Đã chép '+result.copied+' tệp mới vào thư mục Drive. Chưa xác nhận tải lên đám mây.':'Lumi · Sao chép tài nguyên thất bại. Kiểm tra máy chủ phòng học.';
 const db=log?.database==='verified'?'\nĐã kiểm tra bản sao SQLite mã hóa trên máy.':log?.database==='failed'?'\nLỗi sao lưu SQLite. Kiểm tra máy chủ.':'';
 const warning=log?.archive?.used>=log?.archive?.limit*0.8?'\nKho sao lưu đã dùng từ 80% giới hạn đã đặt.':'';
 const pg=log?.pgArchive;
 const status=log?.postgres==='verified'
  ?'\nNeon thử nghiệm · Đã khôi phục thử bản mã hóa ('+pg.bytes+' byte). '+(pg.tables===0?'Chưa có bảng ứng dụng.':pg.tables+' bảng.')+' Bản này không bao gồm D1 production.'
  :log?.postgres==='failed'?'\nNeon thử nghiệm · Sao lưu hoặc khôi phục thất bại. Kiểm tra máy chủ.':'';
 const quota=pg?.used>=pg?.limit*0.8?'\nKho PostgreSQL đã dùng từ 80% hạn mức.':'';
 return telegram(env,text+db+warning+status+quota,send);
}
export async function telegram(env,text,send=fetch){
 if(env.LUMI_TELEGRAM_ENABLED!=='1')return false;
 const token=env.LUMI_TELEGRAM_TOKEN,id=env.LUMI_TELEGRAM_CHAT_ID;
 if(!/^\d+:[\w-]+$/.test(token||'')||!/^-\d+$/.test(id||''))throw Error('Invalid Telegram configuration');
 const response=await send('https://api.telegram.org/bot'+token+'/sendMessage',{
  method:'POST',headers:{'Content-Type':'application/json'},redirect:'error',signal:AbortSignal.timeout(8000),
  body:JSON.stringify({chat_id:id,text})
 });
 if(!response.ok||!(await response.json()).ok)throw Error('Telegram unavailable');
 return true;
}
if(import.meta.main){
 const env=process.env;
 const folder=env.LUMI_DRIVE_DIR;
 const [mode,snapshot,target]=process.argv.slice(2);
 if(mode==='restore')console.log(await restore(folder,snapshot,resolve(target)));
 else{
  const apply=mode==='sync';
  if(mode&&mode!=='preview'&&!apply)throw Error('Unknown mode');
  let result;
  try{
   result=await mirror({folder,apply,limit:Number(env.LUMI_MEDIA_LIMIT_BYTES||1000000000)});
   console.log(apply?'Local copy verified':'Preview only',result);
  }finally{
   if(apply)try{await notify(env,result)}catch{console.error('Telegram notification failed');process.exitCode=1}
  }
 }
}
