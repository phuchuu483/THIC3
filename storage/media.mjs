import {createHash,randomUUID} from 'node:crypto';
import {readFile,copyFile,mkdir,rename,unlink,lstat,writeFile} from 'node:fs/promises';
import {readFileSync,constants} from 'node:fs';
import {join,isAbsolute} from 'node:path';
import {pathToFileURL} from 'node:url';
import {inventory,digest,allowed} from './mirror.mjs';
import {localStore} from './local.mjs';

const pin=new URL('../.env.media',import.meta.url);
const sha=data=>createHash('sha256').update(data).digest('hex');
const valid=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
async function manifest(folder,snapshot){
 if(!isAbsolute(folder)||!valid(snapshot))throw Error('Invalid source');
 const raw=await readFile(join(folder,'LumiMedia-v1',snapshot+'.json'));
 if(sha(raw)!==snapshot)throw Error('Invalid manifest');
 const {version,items}=JSON.parse(raw);
 if(version!==1||!Array.isArray(items)||!items.length)throw Error('Missing inventory');
 const map=new Map();
 for(const row of items){
  if(!allowed.test(row.name)||!valid(row.sha256)||!Number.isSafeInteger(row.size)||row.size<0||map.has(row.name))throw Error('Invalid asset');
  map.set(row.name,row);
 }
 return map;
}
async function verify(file,row){
 const meta=await lstat(file);
 if(!meta.isFile()||meta.size!==row.size||await digest(file)!==row.sha256)throw Error('Media verification failed');
}
export async function audit(folder,dir){
 const local=await inventory(dir);
 const snapshot=sha(JSON.stringify({version:1,items:local},null,2));
 const map=await manifest(folder,snapshot);
 const unique=new Map([...map.values()].map(row=>[row.sha256,row]));
 let bytes=0;
 for(const row of unique.values()){
  await verify(join(folder,'LumiMedia-v1','objects',row.sha256),row);
  bytes+=row.size;
 }
 return {snapshot,files:map.size,objects:unique.size,bytes};
}
// Local is preferred for low latency. Only recover missing public files from a pinned snapshot.
export function mediaStore({folder,snapshot,cache}={},source=localStore()){
 const pending=new Map(),verified=new Map();
 let index;
 async function load(name){
  if(!index)index=await manifest(folder,snapshot);
  const row=index.get(name);
  if(!row)throw Error('Unknown asset');
  await mkdir(cache,{recursive:true});
  const dest=join(cache,row.sha256);
  try{await verify(dest,row)}
  catch{
   const part=dest+'.'+randomUUID()+'.part';
   try{
    await copyFile(join(folder,'LumiMedia-v1','objects',row.sha256),part,constants.COPYFILE_EXCL);
    await verify(part,row);
    await rename(part,dest);
   }finally{await unlink(part).catch(()=>{})}
  }
  const meta=await lstat(dest);
  verified.set(name,{file:pathToFileURL(dest),stamp:meta.ctimeMs});
  return pathToFileURL(dest);
 }
 async function resolve(file){
  const name=file.pathname.split('/').at(-1);
  const old=verified.get(name);
  if(old){
   const meta=await lstat(old.file).catch(()=>null);
   if(meta?.isFile()&&meta.ctimeMs===old.stamp)return old.file;
  }
  if(!pending.has(name))pending.set(name,load(name).finally(()=>pending.delete(name)));
  return pending.get(name);
 }
 return {async get(file){
  try{return await source.get(file)}
  catch(e){
   if(e.code!=='ENOENT'||!folder||!cache||!/\/assets\/[A-Za-z0-9-]+\.[a-z0-9]+$/i.test(file.pathname))throw e;
   try{
    const resolved=await resolve(file);
    return {...await source.get(resolved),file:resolved};
   }catch{throw e}
  }
 }};
}
export function configuredMedia(){
 try{
  const {folder,snapshot}=JSON.parse(readFileSync(pin,'utf8'));
  if(valid(snapshot)&&isAbsolute(folder)&&process.env.LOCALAPPDATA)
   return mediaStore({folder,snapshot,cache:join(process.env.LOCALAPPDATA,'LumiBackup','MediaCache')});
 }catch{}
}
if(import.meta.main){
 const folder=process.env.LUMI_DRIVE_DIR;
 try{
  const result=await audit(folder);
  if(process.argv[2]==='enable')await writeFile(pin,JSON.stringify({folder,snapshot:result.snapshot}),{flag:'wx'});
  console.log(result);
 }catch(e){console.error('Media audit failed',e.code||e.message);process.exitCode=1}
}
