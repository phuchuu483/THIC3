import {randomBytes,randomInt} from 'node:crypto';
import {defaultPassword} from './password-recovery.mjs';
import {setupClassSync} from './local-class-sync.mjs';
import {gradebook,setupGradebook,pupilGrades} from './local-gradebook.mjs';

const normalize=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/đ/g,'d').trim().replace(/\s+/g,' ');

// Local SQLite only. Membership is explicit, never inferred from login names.
export function setupLookup(db){
 db.exec(`
 CREATE TABLE IF NOT EXISTS lookup_classes(
   owner INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
   room TEXT NOT NULL CHECK(room GLOB '[1-9]/[1-9]'));
 CREATE TABLE IF NOT EXISTS lookup_requests(
   owner INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
   id TEXT NOT NULL UNIQUE, binding TEXT NOT NULL, created INTEGER NOT NULL);
 `);
 setupClassSync(db);
 setupGradebook(db);
}

export function localLookup({query,get,run,transact,fail,hash,matches,digest,pinBinding,writePin,now}){
 const limits=new Map();
 const grants=new Map();
 const roster=`SELECT u.id,u.username,u.first,u.last,u.password,c.room,p.pin_hash,p.binding
  FROM lookup_classes c JOIN users u ON u.id=c.owner LEFT JOIN student_pins p ON p.owner=u.id
  WHERE u.active=1 AND u.role='user'`;
 const hasPin=u=>u.binding===pinBinding(u);
 const stamp=u=>digest(JSON.stringify([pinBinding(u),u.pin_hash,u.room,u.first,u.last]));
 const pending=()=>query(`SELECT * FROM (${roster}) a JOIN
  (SELECT owner,id AS ticket,created,binding AS proof FROM lookup_requests) r
  ON a.id=r.owner WHERE r.created>? ORDER BY r.created`,now()-900000)
  .filter(u=>u.proof===stamp(u));
 const invalid=()=>fail(400,'Em kiểm tra lại thông tin hoặc nhờ thầy cô giúp nhé.');
 function clientScope(req){
  if(!req.lumiStudentLan)return 'local';
  const agent=req.lumiLookupAgent;
  const station=agent&&get(`SELECT m.id FROM play_stations m JOIN station_agent a ON a.id=m.id
   WHERE m.secret=? AND a.instance=? AND a.stamp>?`,agent.secret,agent.instance,now()-20000);
  if(!station)fail(403,'Máy chưa xác thực. Em hãy kết nối lại Lumi Agent.');
  return digest(JSON.stringify([station.id,agent.instance,agent.bridge,req.socket.remoteAddress]));
 }
 function consume(req,account,ticket,password){
  if(!account||typeof ticket!=='string'||ticket.length!==64)return false;
  const entry=grants.get(account.id);
  if(!entry||entry.scope!==clientScope(req)||entry.ticket!==digest(ticket))return false;
  const current=get(roster+' AND u.id=?',account.id);
  if(now()>=entry.expires||!current||!hasPin(current)||stamp(current)!==entry.stamp){
   grants.delete(account.id);
   return false;
  }
  if(digest(ticket+password)!==entry.proof){
   if(++entry.errors>=5)grants.delete(account.id);
   return false;
  }
  // Synchronous removal before handing control back to the login handler.
  grants.delete(account.id);
  return true;
 }
 async function handle(req,user,data,admin){
  if(admin){
   function authorize(){
    if(req.lumiStudentLan||user?.role!=='admin'||!get(`SELECT 1 FROM sessions s JOIN users u ON u.id=s.user
     WHERE s.key=? AND s.expires>? AND u.id=? AND u.role='admin' AND u.active=1`,user.sessionKey,now(),user.id))
     fail(403,'Cần quyền quản trị.');
   }
   authorize();
   if(req.method==='POST'&&data.action==='classes'){
    return query('SELECT owner,room FROM lookup_classes');
   }
   if(req.method==='POST'&&data.action==='assign'){
    if(!Number.isSafeInteger(data.owner)||typeof data.room!=='string'||(data.room!==''&&!/^[1-9]\/[1-9]$/.test(data.room)))
     fail(400,'Nhập lớp theo mẫu 3/1.');
    return transact(()=>{
     const student=get("SELECT id FROM users WHERE id=? AND username=? AND role='user'",data.owner,data.username);
     if(!student)fail(409,'Hãy kiểm tra lại tài khoản học sinh.');
     const previous=get('SELECT room FROM lookup_classes WHERE owner=?',student.id)?.room??'';
     if(previous!==data.previous)fail(409,'Lớp đã thay đổi, hãy tải lại trang.');
     if(previous!==data.room){
      run('DELETE FROM lookup_requests WHERE owner=?',student.id);
      if(!data.room)run('DELETE FROM lookup_classes WHERE owner=?',student.id);
      else run('INSERT INTO lookup_classes(owner,room) VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET room=excluded.room',student.id,data.room);
     }
     return {ok:true};
    });
   }
   if(req.method==='GET')return pending().map(u=>({id:u.ticket,name:u.last+' '+u.first,room:u.room,username:u.username,created:u.created,existing:hasPin(u)}));
   if(req.method!=='POST'||typeof data.approve!=='boolean')fail(400,'Chọn cấp lại hoặc từ chối.');
   const current=()=>pending().find(u=>u.ticket===data.id);
   const original=current();
   if(!original)fail(409,'Yêu cầu không còn hiệu lực.');
   let pin=null;
   if(data.approve){
    do{pin=String(randomInt(10000)).padStart(4,'0')}while(hasPin(original)&&await matches(pin,original.pin_hash));
   }
   const encoded=pin?await hash(pin):null;
   return transact(()=>{
    authorize();
    const student=current();
    if(!student)fail(409,'Yêu cầu đã thay đổi.');
    if(encoded)writePin(student,encoded);
    run('DELETE FROM lookup_requests WHERE id=?',data.id);
    return {pin};
   });
  }
  const scope=clientScope(req);
  if(req.method==='GET')return {enabled:true,pinEnrollment:true,studentAgent:!!req.lumiStudentLan};
  if(req.method!=='POST')fail(405,'Phương thức không hợp lệ.');
  const time=now(),address=req.socket.remoteAddress;
  for(const [owner,g] of grants)if(g.expires<=time)grants.delete(owner);
  for(const [k,v] of limits)if(v.until<=time)limits.delete(k);
  const bucket=limits.get(address)??{count:0,until:time+60000};
  limits.set(address,bucket);
  if(++bucket.count>20)fail(429,'Em chờ một phút rồi thử lại nhé.');
  if(typeof data.name!=='string'||data.name.length>100||!data.name.trim()||
     typeof data.room!=='string'||!/^([1-9])\/[1-9]$/.test(data.room))invalid();
  const find=()=>query(roster+' AND c.room=?',data.room).filter(u=>normalize(u.last+' '+u.first)===normalize(data.name));
  const rows=find();
  if(rows.length>1)fail(409,'Có bạn trùng tên trong lớp. Em nhờ thầy cô tìm giúp nhé.');
  if(rows.length!==1)invalid();
  const u=rows[0],binding=pinBinding(u);
  if(data.action==='request'){
   run('DELETE FROM lookup_requests WHERE created<=?',time-900000);
   run(`INSERT INTO lookup_requests(owner,id,binding,created) VALUES(?,?,?,?)
    ON CONFLICT(owner) DO UPDATE SET id=excluded.id,binding=excluded.binding,created=excluded.created
    WHERE lookup_requests.binding<>excluded.binding`,u.id,randomBytes(16).toString('hex'),stamp(u),time);
   return {sent:true};
  }
  if(data.action==='check'){
   if(!hasPin(u)&&!await matches(defaultPassword,u.password))
    return req.lumiStudentLan?{existing:false,teacherRequired:true}:{existing:false,passwordLogin:u.username};
   return {existing:hasPin(u)};
  }
  if(typeof data.pin!=='string'||!/^\d{4}$/.test(data.pin))invalid();
  const result={username:u.username,name:(u.last+' '+u.first).trim(),existing:hasPin(u)};
  if(data.action==='enroll'){
   if(hasPin(u))fail(409,'Tài khoản đã có PIN. Em tra cứu lại nhé.');
   if(data.confirm!==data.pin)fail(400,'Hai mã PIN chưa khớp.');
   // A personal password must still be verified via the rate-limited login flow.
   if(!await matches(defaultPassword,u.password))fail(403,'Em đăng nhập bằng mật khẩu riêng để tạo PIN nhé.');
   const encoded=await hash(data.pin);
   return transact(()=>{
    const latest=find();
    if(clientScope(req)!==scope||latest.length!==1||latest[0].id!==u.id||
       hasPin(latest[0])||stamp(latest[0])!==stamp(u))fail(409,'Thông tin đã thay đổi. Em tra cứu lại nhé.');
    writePin(u,encoded);
    run('DELETE FROM lookup_requests WHERE owner=?',u.id);
    return {...result,pinSaved:true};
   });
  }
  if(data.action!=='find'&&data.action!=='verify')invalid();
  if(data.action==='verify'&&!hasPin(u))invalid();
  if(hasPin(u)){
   const attempt=get(`UPDATE student_pins SET misses=misses+1 WHERE owner=? AND binding=? AND misses<5 RETURNING pin_hash,misses`,u.id,binding);
   if(!attempt)fail(429,'PIN đã bị khóa. Em dùng mật khẩu hoặc xin cấp lại PIN nhé.');
   if(!await matches(data.pin,attempt.pin_hash))fail(400,attempt.misses===5?'PIN đã bị khóa. Em dùng mật khẩu riêng hoặc xin thầy cô cấp lại PIN.':'Mã PIN chưa đúng. Em còn '+(5-attempt.misses)+' lần thử.');
   const latest=find();
   if(latest.length!==1||stamp(latest[0])!==stamp(u))invalid();
   run('UPDATE student_pins SET misses=0 WHERE owner=? AND pin_hash=?',u.id,attempt.pin_hash);
   if(data.action==='verify')return result;
   const ticket=randomBytes(32).toString('hex');
   const password=String(randomInt(10000000,100000000));
   const expires=now()+300000;
   if(clientScope(req)!==scope)invalid();
   grants.set(u.id,{scope,stamp:stamp(u),ticket:digest(ticket),proof:digest(ticket+password),expires,errors:0});
   result.temporary={ticket,password,expires};
  }
  else if(req.lumiStudentLan&&await matches(defaultPassword,u.password)){
   const latest=find();
   if(clientScope(req)!==scope||latest.length!==1||stamp(latest[0])!==stamp(u)||hasPin(latest[0]))invalid();
   result.initialPassword=defaultPassword;
  }
  // Only password-authenticated set-pin can save a first-time draft.
  return result;
 }
 const inRoster=id=>!!get('SELECT 1 FROM lookup_classes WHERE owner=?',id);
 return {handle,consume,clientScope,inRoster,myGrades:user=>pupilGrades({query,get,transact},user.id,user.role),grades:(teacher,data)=>gradebook({get,query,run,transact,fail,now},teacher,data)};
}
