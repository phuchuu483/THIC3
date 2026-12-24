import {stat,readFile} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {pipeline} from 'node:stream/promises';
import {createHash} from 'node:crypto';

// Only use this after the caller's route and access checks.
export function localStore({budget=32*1024*1024,threshold=3*1024*1024}={}){
 const cache=new Map(),pending=new Map();
 let used=0,reads=0;
 async function lookup(file){
  const info=await stat(file);
  if(!info.isFile())throw Object.assign(Error('Not a file'),{code:'ENOENT'});
  const key=file.href,old=cache.get(key);
  const version=[info.ino,info.size,info.mtimeMs,info.ctimeMs].join('-');
  if(old){
   cache.delete(key);
   if(old.version===version){cache.set(key,old);return old}
   used-=old.size;
  }
  if(info.size>Math.min(threshold,budget))return {size:info.size,etag:'W/"'+version+'"'};
  reads++;
  const bytes=await readFile(file);
  const row={bytes,size:bytes.length,version,etag:'"'+createHash('sha256').update(bytes).digest('hex')+'"'};
  if(row.size<=budget){
   while(used+row.size>budget||cache.size>=512){
    const first=cache.keys().next().value;
    used-=cache.get(first).size;cache.delete(first);
   }
   used+=row.size;cache.set(key,row);
  }
  return row;
 }
 function get(file){
  const key=file.href;
  if(!pending.has(key))pending.set(key,lookup(file).finally(()=>pending.delete(key)));
  return pending.get(key);
 }
 return {get,stats:()=>({used,reads,count:cache.size})};
}
const store=localStore();
export async function sendFile(req,res,file,type,policy,source=store){
 const {bytes,size,etag,file:resolved=file}=await source.get(file);
 const headers={'Content-Type':type,'Cache-Control':policy,'Accept-Ranges':'bytes'};
 if(policy!=='no-store'){
  headers.ETag=etag;
  if(req.headers['if-none-match']?.split(',').some(v=>v.trim()===etag||v.trim()==='*')){
   res.writeHead(304,headers);return res.end();
  }
 }
 let start=0,end=size-1,status=200;
 const guard=req.headers['if-range'];
 const range=req.method==='GET'&&(!guard||(!etag.startsWith('W/')&&guard===etag))&&/^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
 if(range&&(range[1]||range[2])){
  start=range[1]?Number(range[1]):Math.max(0,size-Number(range[2]));
  if(range[1]&&range[2])end=Math.min(end,Number(range[2]));
  if(start>end){res.writeHead(416,{'Content-Range':'bytes */'+size});return res.end()}
  status=206;headers['Content-Range']='bytes '+start+'-'+end+'/'+size;
 }
 res.writeHead(status,{...headers,'Content-Length':end-start+1});
 if(req.method==='HEAD'||!size)return res.end();
 if(bytes){
  // Yield between chunks so simultaneous downloads leave time for API calls.
  const block=128*1024;
  if(end-start<block)return res.end(bytes.subarray(start,end+1));
  async function* chunks(){
   for(let i=start;i<=end;i+=block)yield bytes.subarray(i,Math.min(i+block,end+1));
  }
  return pipeline(chunks(),res);
 }
 await pipeline(createReadStream(resolved,{start,end}),res);
}
