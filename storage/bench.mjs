import {createServer,get} from 'node:http';
import {once} from 'node:events';
import {monitorEventLoopDelay} from 'node:perf_hooks';
import {randomUUID} from 'node:crypto';
process.env.STUDY_DB=':memory:';
process.env.STUDY_ADMIN_PASSWORD=randomUUID();
const {handleRequest,closeDatabase}=await import('../server.mjs');
const server=createServer(handleRequest).listen(0,'127.0.0.1');
await once(server,'listening');
const url='http://127.0.0.1:'+server.address().port+'/assets/logistics-sea.png';
function load(headers={}){
 return new Promise((resolve,reject)=>{
  const start=performance.now();
  get(url,{headers},r=>{
   r.resume().on('error',reject).on('end',()=>{
    if(r.statusCode!==(headers['If-None-Match']?304:200))return reject(Error('HTTP '+r.statusCode));
    resolve({ms:performance.now()-start,etag:r.headers.etag});
   });
  }).on('error',reject);
 });
}
try{
 const {etag}=await load();
 if(!etag)throw Error('Missing ETag');
 for(const headers of [{},{'If-None-Match':etag}]){
  const times=[],wait=monitorEventLoopDelay({resolution:2});
  wait.enable();
  for(let round=0;round<3;round++){
   const rows=await Promise.all(Array.from({length:60},()=>load(headers)));
   times.push(...rows.map(x=>x.ms));
  }
  wait.disable();times.sort((a,b)=>a-b);
  console.log(headers['If-None-Match']?'304':'200',{p95ms:Math.round(times[170]),maxLoopMs:Math.round(wait.max/1e6)});
 }
}finally{server.close();closeDatabase()}
