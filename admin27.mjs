import {createHash,randomUUID} from 'node:crypto';
const origin='https://lumi-school27.mkhoi3241.workers.dev';
const hash=s=>createHash('sha256').update(s).digest('hex');
const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
const deny=status=>reply({error:status},status);
let cached;
async function session(env){
 const user=env.LUMI27_CHAT_USER,password=env.LUMI27_CHAT_PASSWORD;
 const key=hash(JSON.stringify([user,password]));
 if(cached?.key===key&&cached.until>Date.now())return cached.cookie;
 const r=await fetch(origin+'/v1/login',{method:'POST',redirect:'error',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({user,password}),signal:AbortSignal.timeout(12000)});
 const cookie=/^__Host-lumi=[0-9a-f]{64}(?=;)/.exec(r.headers.get('set-cookie')||'')?.[0];
 await r.body?.cancel();
 if(!r.ok||!cookie)throw Error('Unavailable');
 cached={cookie,key,until:Date.now()+2700000};return cookie;
}
export async function onRequestPost({request:r,env:e,body}){
 try{
 if(e.LUMI27_ENABLED!=='1'||e.LUMI27_ADMIN!=='1')return deny(404);
 const base=new URL(r.url).origin;
 if(r.method!=='POST'||base!==e.LUMI27_LMS_ORIGIN||r.headers.get('Origin')!==base||!/^application\/json(?:;|$)/i.test(r.headers.get('Content-Type')||''))return deny(403);
 const token=/(?:^|;\s*)study_session=([0-9a-f]{64})(?:;|$)/.exec(r.headers.get('cookie')||'')?.[1];
 if(!token)return deny(401);
 const actor=await e.DB.prepare("SELECT u.id FROM sessions s JOIN users u ON s.user=u.id WHERE s.key=? AND s.expires>? AND u.active=1 AND u.role='admin'").bind(hash(token),Date.now()).first();
 if(!actor)return deny(403);
 if(!e.LUMI27_CHAT_USER||!e.LUMI27_CHAT_PASSWORD)return deny(503);
 if(Number(r.headers.get('content-length'))>512)return deny(413);
 const x=body??await r.json().catch(()=>null);
 if(!x||typeof x.op!=='string')return deny(400);
 const {op,target}=x;
 const review=['ALLOW','BLOCK'].includes(op),lock=['lock','unlock'].includes(op);
 if(op!=='summary'&&!review&&!lock)return deny(400);
 if(op!=='summary'&&(typeof target!=='string'||!(review?/^[1-9]\d{0,18}$/:/^lms_[1-9]\d{0,15}$/).test(target)))return deny(400);
 const cookie=await session(e);
 async function call(path,body){
  const res=await fetch(origin+'/v1/'+path,{method:body?'POST':'GET',redirect:'error',headers:{Origin:origin,Cookie:cookie,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(14000)});
  if(res.status===401)cached=null;
  if(!res.ok){await res.body?.cancel();throw Error(res.status===409?'changed':'upstream')}
  return res.json();
 }
 if(op==='summary'){
  const [dash,perf,queue,me,outbox]=await Promise.all([call('dashboard'),call('performance'),call('reviews'),call('me'),e.DB.prepare('SELECT count(*) AS n FROM lumi_outbox25').first()]);
  if(!me.me?.admin)return deny(403);
  const {online,rooms,p95,errors,ram}=perf;
  const g=dash.guardian;
  return reply({online,rooms,p95,errors,ram,outbox:outbox.n,counts:dash.counts,redis:dash.redis,
   guardian:g?{revision:g.revision,rules:g.rules,groups:g.groups?.map(({title,action})=>({title,action}))}:null,
   reviews:(queue.reviews??[]).filter(x=>/^lms_\d+$/.test(x.from)).map(({id,from,text})=>({id,from,text})),
   users:me.people.filter(x=>!x.admin&&/^lms_\d+$/.test(x.user)).map(({user,name,active})=>({user,name,active}))});
 }
 const id=randomUUID();
 await e.DB.prepare('INSERT INTO lumi_admin27 VALUES(?,?,?,?,?,0)').bind(id,actor.id,op,target,Date.now()).run();
 let status=200;
 try{
  if(review){
   const q=await call('reviews');
   if(!q.reviews?.some(m=>String(m.id)===target&&/^lms_\d+$/.test(m.from)))throw Error('changed');
   await call('reviews',{action:op,id:target});
  }else await call('people',{op,user:target});
 }catch(err){status=err.message==='changed'?409:502}
 await e.DB.prepare('UPDATE lumi_admin27 SET status=? WHERE event=?').bind(status,id).run();
 return status===200?reply({ok:true}):deny(status);
 }catch{return deny(503)}
}
