import {buildPushPayload} from '@block65/webcrypto-web-push';
import {createHmac} from 'node:crypto';

export function recoveryProof(sessionKey,id){
 return createHmac('sha256',sessionKey).update('recovery-request:'+id).digest('hex');
}
// Workers rejects redirect: error. Use manual and reject all non-2xx responses.

export function mailReady(env){
 return Boolean(env.RESEND_API_KEY && env.MAIL_FROM && env.ADMIN_EMAIL);
}
export function pushReady(env){
 return Boolean(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY && env.ADMIN_EMAIL);
}
export function validDevice(sub){
 try{
  const url=new URL(sub.endpoint);
  return url.protocol==='https:' && !url.port && !url.username && !url.password &&
   /^(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/i.test(url.hostname) &&
   sub.endpoint.length<4096 && /^[\w-]{87}$/.test(sub.keys.p256dh) && /^[\w-]{22}$/.test(sub.keys.auth);
 }catch{return false;}
}

export async function sendDevicePush(env,sub,data,send=fetch){
 const vapid={subject:'mailto:'+env.ADMIN_EMAIL,publicKey:env.VAPID_PUBLIC_KEY,privateKey:env.VAPID_PRIVATE_KEY};
 const payload=await buildPushPayload({data,options:{ttl:600,urgency:data.kind==='chat'?'normal':'high'}},sub,vapid);
 return send(sub.endpoint,{...payload,redirect:'manual',signal:AbortSignal.timeout(9000)});
}

// Run after commit. Never include chat text or student names on the lock screen.
export async function pushChat(db,env,message,send=fetch){
 if(!pushReady(env))return;
 const kind=message?.kind;
 const rows=kind==='support'?await db.rows(`SELECT d.subscription,d.session_key FROM admin_devices d
   JOIN sessions s ON s.key=d.session_key JOIN users u ON s.user=u.id
   WHERE s.expires>? AND u.active=1 AND u.role='admin'`,Date.now())
  :kind==='recovery-request'?await db.rows(`SELECT d.subscription,d.session_key,r.created
   FROM admin_devices d JOIN sessions s ON s.key=d.session_key JOIN users u ON s.user=u.id
   JOIN password_requests r ON r.request_id=? AND r.state='pending' AND r.expires>?
   WHERE s.expires>? AND u.active=1 AND u.role='admin'`,message.id,Date.now(),Date.now())
  :kind==='recovery-result'?await db.rows(`SELECT subscription FROM password_requests
   WHERE request_id=? AND state IN ('approved','denied') AND expires>? AND subscription IS NOT NULL`,message.id,Date.now())
  :await db.rows(`SELECT d.subscription,d.session_key,(SELECT COUNT(*) FROM chat_unread WHERE viewer=u.id) AS unread
   FROM admin_devices d JOIN sessions s ON s.key=d.session_key JOIN users u ON s.user=u.id
   JOIN chat_unread r ON r.viewer=u.id AND r.message=?
   WHERE s.expires>? AND u.active=1 AND u.role='admin'`,message,Date.now());
 await Promise.all(rows.map(async row=>{
  try{
   const sub=JSON.parse(row.subscription);
   if(!validDevice(sub))return;
   const data=kind==='recovery-request'
    ?{kind,id:message.id,created:row.created,proof:recoveryProof(row.session_key,message.id)}
    :kind==='support'?{kind,id:message.id}:kind?{kind}:{kind:'chat',unread:row.unread};
   const res=await sendDevicePush(env,sub,data,send);
   if(kind==='recovery-result')await db.write('UPDATE password_requests SET subscription=NULL WHERE request_id=?',message.id);
   else if([404,410].includes(res.status))await db.write('DELETE FROM admin_devices WHERE endpoint=? AND session_key=?',sub.endpoint,row.session_key);
   else if(!res.ok)console.warn('Web Push HTTP',res.status);
  }catch{console.warn('Web Push delivery failed');}
 }));
}

// D1 queues only devices registered at submission time. Recheck the same
// admin session before sending, and never put student details in a push.
export async function pushExams(db,env,send=fetch){
 if(!pushReady(env))return;
 const now=Date.now();
 const rows=await db.rows(`SELECT p.id,p.attempt,p.session_key,p.tries,d.subscription
  FROM exam_push p JOIN admin_devices d ON d.endpoint=p.endpoint AND d.session_key=p.session_key
  JOIN sessions s ON s.key=p.session_key JOIN users u ON s.user=u.id
  JOIN admin_exam_alerts r ON r.attempt=p.attempt AND r.viewer=u.id
  WHERE p.due<=? AND p.created>? AND s.expires>? AND u.active=1 AND u.role='admin'
  ORDER BY p.due LIMIT 5`,now,now-86400000,now);
 const vapid={subject:'mailto:'+env.ADMIN_EMAIL,publicKey:env.VAPID_PUBLIC_KEY,privateKey:env.VAPID_PRIVATE_KEY};
 await Promise.all(rows.map(async job=>{
  const claimed=await db.write('UPDATE exam_push SET due=?,tries=tries+1 WHERE id=? AND attempt=? AND session_key=? AND due<=? AND tries=?',now+120000,job.id,job.attempt,job.session_key,now,job.tries);
  if(!claimed)return;
  let stage='subscription';
  try{
   const sub=JSON.parse(job.subscription);
   if(!validDevice(sub))throw Error('Invalid subscription');
   stage='encryption';
   const payload=await buildPushPayload({data:{kind:'exam',attempt:job.attempt},options:{ttl:600}},sub,vapid);
   stage='network';
   const res=await send(sub.endpoint,{...payload,redirect:'manual',signal:AbortSignal.timeout(9000)});
   stage='HTTP '+res.status;
   if([404,410].includes(res.status)){
    await db.write('DELETE FROM admin_devices WHERE endpoint=? AND session_key=?',sub.endpoint,job.session_key);
    return;
   }
   if(!res.ok)throw Error('Delivery failed');
  }catch(error){
   const code=String(error?.name||'Error').replace(/[^a-zA-Z]/g,'').slice(0,32);
   const detail=String(error?.message).match(/base64|export|extractable|importKey|deriveBits|Invalid character|not a function|key usage|JWK|HMAC|digest|ECDH|ECDSA|subrequests|network connection/i)?.[0]||'';
   console.warn('Exam push failure '+stage+' '+code+' '+detail+' attempt '+(job.tries+1));
   if(job.tries<5){
    await db.write('UPDATE exam_push SET due=? WHERE id=? AND attempt=?',Date.now()+30000*2**job.tries,job.id,job.attempt);
    return;
   }
  }
  await db.write('DELETE FROM exam_push WHERE id=? AND attempt=?',job.id,job.attempt);
 }));
 if(rows.length===0) {
  const stale=await db.rows('SELECT 1 FROM exam_push WHERE created<=? LIMIT 1',now-86400000);
  if(stale.length)await db.write('DELETE FROM exam_push WHERE created<=?',now-86400000);
 }
}

export async function deliverExams(db,env){
 await Promise.all([pushExams(db,env),deliverMail(db,env)]);
}

export async function deliverMail(db,env,send=fetch){
 if(!mailReady(env))return;
 const now=Date.now();
 const batch=await db.rows('SELECT m.* FROM exam_mail m JOIN attempts a ON a.id=m.attempt WHERE m.sent IS NULL AND m.due<=? AND m.tries<10 AND a.ended>=? ORDER BY m.due LIMIT 5',now,Number(env.EXAM_MAIL_FROM_MS||0));
 await Promise.all(batch.map(async job=>{
  const lease=now+120000;
  const claimed=await db.write('UPDATE exam_mail SET due=?,tries=tries+1 WHERE id=? AND sent IS NULL AND due<=? AND tries=?',lease,job.id,now,job.tries);
  if(!claimed)return;
  try{
   const res=await send('https://api.resend.com/emails',{method:'POST',signal:AbortSignal.timeout(7000),redirect:'manual',
    headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'exam-'+job.id},
    body:JSON.stringify({from:env.MAIL_FROM,to:[env.ADMIN_EMAIL],subject:'Lumi · Học sinh đã nộp bài',text:job.summary})});
   if(!res.ok)throw Error('Mail rejected');
   await db.write('UPDATE exam_mail SET sent=? WHERE id=?',Date.now(),job.id);
  }catch{
   await db.write('UPDATE exam_mail SET due=? WHERE id=? AND sent IS NULL',Date.now()+Math.min(3600000,30000*2**job.tries),job.id);
   console.warn('Exam mail delivery failed, attempt',job.tries+1);
  }
 }));
}

export function cloudDelivery(remote){
 return {
  rows:async(sql,...args)=>(await remote.prepare(sql).bind(...args).all()).results,
  write:async(sql,...args)=>(await remote.prepare(sql).bind(...args).run()).meta.changes
 };
}
