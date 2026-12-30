import {createHash,randomBytes} from 'node:crypto';

const hash=value=>createHash('sha256').update(value).digest('hex');
const secret=()=>randomBytes(32).toString('hex');
const valid=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
export function principal(u){
 return hash(JSON.stringify([u.id,u.created,u.username,u.password]));
}
function requirePass(ok){
 if(!ok)throw Object.assign(Error('Phiên không còn hợp lệ.'),{status:403});
}
export function sessionCookie(token,secure){
 return 'study_session='+token+'; Path=/; HttpOnly; SameSite=Lax'+(secure?'; Secure':'')+(token?'':'; Max-Age=0');
}
export async function agentPass(db,request,now=Date.now()){
 const {action,device}=request;
 requirePass(valid(device));
 if(action==='prepare'||action==='return'){
  const returning=action==='return';
  const row=returning?await db.prepare(`SELECT u.*,s.expires sessionEnd FROM sessions s JOIN users u ON s.user=u.id
    WHERE s.key=? AND s.expires>? AND u.active=1 AND u.role='user'`).bind(request.source,now).first():
   await db.prepare("SELECT * FROM users WHERE id=? AND active=1 AND role='user'").bind(request.id).first();
  requirePass(row&&(returning||principal(row)===request.binding));
  const sessionEnd=Math.min(now+43200000,returning?row.sessionEnd:request.sessionEnd);
  requirePass(Number.isSafeInteger(sessionEnd)&&sessionEnd>now);
  const code=secret(),expires=Math.min(now+120000,sessionEnd);
  await db.batch([
   db.prepare('DELETE FROM lumi_agent_pass WHERE expires<=?').bind(now),
   db.prepare('INSERT INTO lumi_agent_pass(digest,owner,direction,binding,expires,sessionEnd,source) VALUES(?,?,?,?,?,?,?)')
    .bind(hash(device+code),row.id,returning?'lan':'cloud',principal(row),expires,sessionEnd,returning?request.source:null)
  ]);
  return {code,expires,id:row.id};
 }
 requirePass((action==='enter'||action==='redeem')&&valid(request.code));
 const pass=await db.prepare('DELETE FROM lumi_agent_pass WHERE digest=? AND direction=? AND expires>? RETURNING *')
  .bind(hash(device+request.code),action==='enter'?'cloud':'lan',now).first();
 requirePass(pass);
 const user=await db.prepare("SELECT * FROM users WHERE id=? AND role='user' AND active=1").bind(pass.owner).first();
 requirePass(user&&principal(user)===pass.binding);
 if(action==='redeem'){
  requirePass(await db.prepare('SELECT 1 FROM sessions WHERE key=? AND user=? AND expires>?').bind(pass.source,user.id,now).first());
  return {id:user.id,binding:pass.binding,sessionEnd:pass.sessionEnd};
 }
 const token=secret();
 // D1 can include the revision trigger in its write count. Verify the session
 // actually created for the learner instead of counting all affected rows.
 const result=await db.prepare(`INSERT INTO sessions(key,user,expires)
  SELECT ?,id,? FROM users WHERE id=? AND password=? AND active=1 AND role='user'
  RETURNING user,expires`)
  .bind(hash(token),pass.sessionEnd,user.id,user.password).first();
 requirePass(result?.user===user.id&&result.expires===pass.sessionEnd);
 return {token};
}
export function sessionHash(cookie){
 const raw=/(?:^|;\s*)study_session=([0-9a-f]{64})(?:;|$)/.exec(cookie||'')?.[1];
 return raw?hash(raw):null;
}
export function localSession(db,pass){
 const u=db.prepare("SELECT * FROM users WHERE id=? AND role='user' AND active=1").get(pass.id);
 requirePass(u&&principal(u)===pass.binding&&pass.sessionEnd>Date.now());
 const token=secret();
 db.prepare('INSERT INTO sessions(key,user,expires) VALUES(?,?,?)').run(hash(token),u.id,pass.sessionEnd);
 return token;
}
