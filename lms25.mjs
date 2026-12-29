// Pages Function. Only the LMS backend can read the signing key.
import {createHash,createPrivateKey,sign,randomUUID} from 'node:crypto';
import {Buffer} from 'node:buffer';
const hash=s=>createHash("sha256").update(s).digest("hex");
const part=o=>Buffer.from(JSON.stringify(o)).toString("base64url");
const claimsSQL=`SELECT u.id,trim(u.last||' '||u.first) AS display,p.room, v.id AS peer
 FROM sessions s JOIN users u ON s.user=u.id
 JOIN club_people p ON p.id=u.id
 JOIN users v ON v.id=? AND v.id<>u.id
 JOIN club_people q ON q.id=v.id AND q.room=p.room
 JOIN club_links l ON l.room=p.room AND l.a=min(u.id,v.id) AND l.b=max(u.id,v.id) AND l.state='friend'
 WHERE s.key=? AND s.expires>? AND u.role='user' AND v.role='user'
 AND u.active=1 AND v.active=1 AND u.chat_allowed=1 AND v.chat_allowed=1
 AND p.muted=0 AND q.muted=0 AND length(trim(p.room))>0
 AND NOT EXISTS (SELECT 1 FROM club_config WHERE id=1 AND COALESCE(json_extract(data,'$.enabled'),0)<>1)
 AND NOT EXISTS (SELECT 1 FROM attempts WHERE user IN (u.id,v.id) AND ended IS NULL
 AND mode IN ('testing','mock') AND (deadline IS NULL OR deadline>?))`;
const school={issuer:'lumi-lms-school-27',audience:'lumi-chat-school-27',revoke:'lumi-revoke-school-27',origin:'https://lumi-school27.mkhoi3241.workers.dev'};
export async function onRequestPost({request,env,body},contract=school){
 const headers={'Cache-Control':'no-store','Referrer-Policy':'no-referrer'};
 const deny=status=>new Response(null,{status,headers});
 if(env.LUMI27_ENABLED!=='1')return deny(404);
 if(request.method!=='POST')return deny(405);
 const url=new URL(request.url);
 if(!env.LUMI27_PROD_PKCS8 || env.LUMI27_LMS_ORIGIN!==url.origin || request.headers.get('Origin')!==url.origin || !/^application[/]json(?:;|$)/i.test(request.headers.get('Content-Type')||''))return deny(403);
 const cookie=/(?:^|;\s*)study_session=([0-9a-f]{64})(?:;|$)/.exec(request.headers.get("Cookie")||"");
 if(!cookie)return deny(401);
 if(Number(request.headers.get('content-length'))>512)return deny(413);
 const input=body??await request.json().catch(()=>null);
 if(!Number.isSafeInteger(input?.peer)||input.peer<1||Object.keys(input).length!==1)return deny(400);
 const now=Date.now(),iat=Math.floor(now/1000);
 const row=await env.DB.prepare(claimsSQL).bind(input.peer,hash(cookie[1]),now,now).first();
 if(!row?.display)return deny(403);
 if(await env.DB.prepare("SELECT uid FROM lumi_outbox25 WHERE uid IN (?,?) LIMIT 1").bind(row.id,row.peer).first())return deny(503);
 // A class change changes the conversation scope. Never put student names in URLs.
 const scope=hash(JSON.stringify([row.room,Math.min(row.id,row.peer),Math.max(row.id,row.peer)]));
 const data=part({alg:"EdDSA",typ:"JWT"})+"."+part({iss:contract.issuer,aud:contract.audience,iat,exp:iat+45,jti:randomUUID(),role:"student",sub:String(row.id),name:row.display,class:scope,revision:now});
 const key=createPrivateKey({key:Buffer.from(env.LUMI27_PROD_PKCS8,'base64'),type:'pkcs8',format:'der'});
 if(key.asymmetricKeyType!=='ed25519')return deny(503);
 return Response.json({ticket:data+"."+sign(null,Buffer.from(data),key).toString('base64url')},{headers});
}

// Drain after committed LMS writes and retry from a periodic job. No student content leaves the LMS.
export async function flush25(env,contract=school){
 if(env.LUMI27_ENABLED!=='1'||!env.LUMI27_PROD_PKCS8)return 0;
 const {results}=await env.DB.prepare('SELECT uid,rev FROM lumi_outbox25 ORDER BY rev LIMIT 12').all();
 if(!results.length)return 0;
 const key=createPrivateKey({key:Buffer.from(env.LUMI27_PROD_PKCS8,'base64'),type:'pkcs8',format:'der'});
 if(key.asymmetricKeyType!=='ed25519')throw Error('Signing key unavailable');
 const deliver=async({uid,rev})=>{
  const now=Math.floor(Date.now()/1000);
  const data=part({alg:'EdDSA',typ:'JWT'})+'.'+part({iss:contract.issuer,aud:contract.revoke,iat:now,exp:now+45,sub:String(uid),revision:rev});
  const ticket=data+'.'+sign(null,Buffer.from(data),key).toString('base64url');
  const r=await fetch(contract.origin+'/v1/lms-revoke',{method:'POST',redirect:'error',body:JSON.stringify({ticket}),headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(11000)}).catch(()=>null);
  if(r?.status!==200||(await r.json().catch(()=>null))?.ok!==true)return 0;
  const saved=await env.DB.prepare('DELETE FROM lumi_outbox25 WHERE uid=? AND rev=?').bind(uid,rev).run();
  return Number(saved.meta?.changes??saved.changes??0);
 };
 let count=0;
 for(let i=0;i<results.length;i+=4){
  const batch=await Promise.all(results.slice(i,i+4).map(deliver));
  count+=batch.reduce((n,v)=>n+v,0);
 }
 return count;
}
