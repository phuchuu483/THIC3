import {buildPushPayload} from '@block65/webcrypto-web-push';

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

// Run after commit. Never include chat text or student names on the lock screen.
export async function pushChat(db,env,message,send=fetch){
 if(!pushReady(env))return;
 const rows=await db.rows(`SELECT d.subscription,d.session_key,(SELECT COUNT(*) FROM chat_unread WHERE viewer=u.id) AS unread
   FROM admin_devices d JOIN sessions s ON s.key=d.session_key JOIN users u ON s.user=u.id
   JOIN chat_unread r ON r.viewer=u.id AND r.message=?
   WHERE s.expires>? AND u.active=1 AND u.role='admin'`,message,Date.now());
 const vapid={subject:'mailto:'+env.ADMIN_EMAIL,publicKey:env.VAPID_PUBLIC_KEY,privateKey:env.VAPID_PRIVATE_KEY};
 await Promise.all(rows.map(async row=>{
  try{
   const sub=JSON.parse(row.subscription);
   if(!validDevice(sub))return;
   const payload=await buildPushPayload({data:{kind:'chat',unread:row.unread},options:{ttl:600}},sub,vapid);
   const res=await send(sub.endpoint,{...payload,redirect:'error',signal:AbortSignal.timeout(9000)});
   if([404,410].includes(res.status))await db.write('DELETE FROM admin_devices WHERE endpoint=? AND session_key=?',sub.endpoint,row.session_key);
   else if(!res.ok)console.warn('Web Push HTTP',res.status);
  }catch{console.warn('Web Push delivery failed');}
 }));
}

export async function deliverMail(db,env,send=fetch){
 if(!mailReady(env))return;
 const now=Date.now();
 const batch=await db.rows('SELECT * FROM exam_mail WHERE sent IS NULL AND due<=? AND tries<10 ORDER BY due LIMIT 5',now);
 for(const job of batch){
  const lease=now+120000;
  const claimed=await db.write('UPDATE exam_mail SET due=?,tries=tries+1 WHERE id=? AND sent IS NULL AND due<=? AND tries=?',lease,job.id,now,job.tries);
  if(!claimed)continue;
  try{
   const res=await send('https://api.resend.com/emails',{method:'POST',signal:AbortSignal.timeout(7000),redirect:'error',
    headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'exam-'+job.id},
    body:JSON.stringify({from:env.MAIL_FROM,to:[env.ADMIN_EMAIL],subject:'Học Vui · Học sinh đã nộp bài',text:job.summary})});
   if(!res.ok)throw Error('Mail rejected');
   await db.write('UPDATE exam_mail SET sent=? WHERE id=?',Date.now(),job.id);
  }catch{
   await db.write('UPDATE exam_mail SET due=? WHERE id=? AND sent IS NULL',Date.now()+Math.min(3600000,30000*2**job.tries),job.id);
   console.warn('Exam mail delivery failed, attempt',job.tries+1);
  }
 }
}

export function cloudDelivery(remote){
 return {
  rows:async(sql,...args)=>(await remote.prepare(sql).bind(...args).all()).results,
  write:async(sql,...args)=>(await remote.prepare(sql).bind(...args).run()).meta.changes
 };
}
