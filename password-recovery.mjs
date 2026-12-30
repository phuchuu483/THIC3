import {randomBytes} from 'node:crypto';
import {pushReady,validDevice,recoveryProof} from './admin-delivery.mjs';

export const defaultPassword='lumi2026';
const lifetime=15*60_000;
const limits=new Map();

export async function passwordRecovery(deps,{admin,method,user,data,lan,address,requestId}){
 const {get,query,run,transact,now,digest,hash,password,fail,required,queuePush,env}=deps;
 const binding=u=>digest(JSON.stringify([u.owner??u.id,u.username,u.password]));
 const joined=`SELECT r.*,u.username,u.first,u.last,u.password FROM password_requests r
  JOIN users u ON u.id=r.owner WHERE u.active=1 AND u.role='user' AND r.expires>?`;
 const current=row=>row&&row.binding===binding(row);
 const expired=()=>fail(409,'Yêu cầu đã hết hạn hoặc đã được xử lý.');
 const key=pushReady(env)?env.VAPID_PUBLIC_KEY:null;
 if(admin){
  if(!user)fail(401,'Bạn cần đăng nhập.');
  if(user.role!=='admin'||lan)fail(403,'Chỉ quản trị viên được duyệt yêu cầu.');
  if(method==='GET'){
   const rows=requestId?query(joined+" AND r.state='pending' AND r.request_id=?",now(),requestId)
    :query(joined+" AND r.state='pending' ORDER BY r.created",now());
   return rows.filter(current).slice(0,20).map(({request_id,username,first,last,expires})=>({id:request_id,username,first,last,expires}));
  }
  if(method!=='POST'||typeof data.approve!=='boolean')fail(400,'Chọn đồng ý hoặc từ chối.');
  const id=required(data.id,'Yêu cầu',32);
  if(data.proof!==undefined&&data.proof!==recoveryProof(user.sessionKey,id))
   fail(403,'Phiên nhận thông báo đã thay đổi. Hãy mở Lumi để duyệt.');
  const pending=()=>get(joined+" AND r.request_id=? AND r.state='pending'",now(),id);
  if(!current(pending()))expired();
  // This hash is only valid in the ticket-bound exchange, never in normal login.
  const encoded=data.approve?'temporary:'+await hash(defaultPassword):null;
  transact(()=>{
   if(!get(`SELECT 1 AS ok FROM sessions s JOIN users u ON s.user=u.id
    WHERE s.key=? AND s.expires>? AND u.id=? AND u.active=1 AND u.role='admin'`,user.sessionKey,now(),user.id))
    fail(403,'Phiên quản trị đã thay đổi.');
   const row=pending();
   if(!current(row))expired();
   if(encoded){
    run('UPDATE users SET password=? WHERE id=?',encoded,row.owner);
    run('DELETE FROM sessions WHERE user=?',row.owner);
    run('DELETE FROM student_pins WHERE owner=?',row.owner);
    row.password=encoded;
   }
   run('UPDATE password_requests SET state=?,binding=?,expires=?,reviewer=? WHERE request_id=?',
    encoded?'approved':'denied',binding(row),now()+lifetime,user.id,id);
  });
  queuePush({kind:'recovery-result',id});
  return {ok:true};
 }
 if(method==='GET')return {publicKey:key};
 if(method!=='POST')fail(405,'Phương thức không hợp lệ.');
 if(data.action==='request'){
  const name=required(data.username,'Tên tài khoản',48);
  const time=now();
  for(const [ip,item] of limits)if(item.until<=time)limits.delete(ip);
  const limit=limits.get(address)??{count:0,until:time+60000};
  limits.set(address,limit);
  if(++limit.count>10)fail(429,'Đã gửi quá nhiều yêu cầu. Hãy thử lại sau một phút.');
  const id=randomBytes(16).toString('hex'),ticket=randomBytes(32).toString('hex');
  const sub=data.subscription;
  if(sub&&(!key||!validDevice(sub)))fail(400,'Thiết bị thông báo không hợp lệ.');
  const subscription=sub?JSON.stringify({endpoint:sub.endpoint,keys:{auth:sub.keys.auth,p256dh:sub.keys.p256dh}}):null;
  transact(()=>{
   const student=get("SELECT id,username,password FROM users WHERE username=? AND role='user' AND active=1",name);
   if(!student)fail(400,'Không thể gửi yêu cầu. Hãy kiểm tra tài khoản học sinh hoặc liên hệ giáo viên.');
   run('DELETE FROM password_requests WHERE expires<=?',time);
   const old=get('SELECT * FROM password_requests WHERE owner=?',student.id);
   if(old&&old.binding===binding(student)&&(old.state!=='denied'||old.created>time-60000))
    fail(429,'Đã có yêu cầu cho tài khoản này. Hãy kiểm tra thiết bị đã gửi hoặc thử lại sau.');
   run('DELETE FROM password_requests WHERE owner=?',student.id);
   run(`INSERT INTO password_requests(owner,request_id,ticket,binding,state,created,expires,subscription)
     VALUES(?,?,?,?,'pending',?,?,?)`,student.id,id,digest(ticket),binding(student),time,time+lifetime,subscription);
  });
  queuePush({kind:'recovery-request',id});
  return {ticket};
 }
 const token=digest(required(data.ticket,'Mã yêu cầu',64));
 const lookup=()=>get(joined+' AND r.ticket=?',now(),token);
 const row=lookup();
 if(!current(row))return {state:'expired'};
 if(data.action==='status')return {state:row.state,username:row.username,expires:row.expires,
  ...(row.state==='approved'?{temporary:defaultPassword}:{})};
 if(data.action!=='finish'||row.state!=='approved'||!row.password.startsWith('temporary:'))expired();
 if(typeof data.temporary!=='string'||data.temporary.length>128||!await deps.matches(data.temporary,row.password.slice(10)))
  fail(400,'Mật khẩu tạm không đúng.');
 if(data.password!==data.confirm||data.password===defaultPassword)fail(400,'Hai mật khẩu phải khớp và khác mật khẩu tạm.');
 const encoded=await hash(password(data.password));
 transact(()=>{
  const latest=lookup();
  if(!current(latest)||latest.state!=='approved'||latest.password!==row.password)expired();
  run('UPDATE users SET password=? WHERE id=?',encoded,row.owner);
  run('DELETE FROM password_requests WHERE ticket=?',token);
 });
 return {state:'done',username:row.username};
}
