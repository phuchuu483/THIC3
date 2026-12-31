import {randomBytes,createHash} from 'node:crypto';

const day=86400000;
const digest=value=>createHash('sha256').update(value).digest('hex');
const cookieName='lumi_guest';
export const supportPath=path=>path==='/api/support'||path==='/api/admin/support';
export function supportLogin(url){
 const id=url.searchParams.get('support');
 return /^[a-f0-9]{32}$/.test(id)?'/?support='+id:'/';
}

export async function supportRequest({path,method,cookie,ip,admin,secure,body={},dispatch,fail,notify}){
 const staff=path==='/api/admin/support';
 if(staff&&!admin)fail(403,'Chỉ dành cho giáo viên.');
 if(!['GET','POST'].includes(method))fail(405,'Phương thức không hỗ trợ.');
 const token=/(?:^|;\s*)lumi_guest=([a-f0-9]{64})(?:;|$)/.exec(cookie)?.[1];
 const write=method==='POST';
 if(write&&!staff&&!['start','send','end'].includes(body.action))fail(400,'Thao tác không hợp lệ.');
 if(write&&staff&&!['read','send','resolve'].includes(body.action))fail(400,'Thao tác không hợp lệ.');
 const fresh=write&&body.action==='start'?randomBytes(32).toString('hex'):null;
 if(!staff&&!token&&!fresh){
  if(write)fail(410,'Hội thoại đã hết hạn.');
  return {data:{room:null}};
 }
 const result=await dispatch({staff,action:write?body.action:'list',key:token?digest(token):'',fresh:fresh?digest(fresh):'',
  source:digest(ip),id:body.id,text:body.text,name:body.name,group:body.group,topic:body.topic});
 if(result.error)fail(result.status,result.error);
 if(result.alert)notify({kind:'support',id:result.alert});
 const value=result.created?fresh:!staff&&body.action==='end'?'':null;
 return {data:result.data,cookie:value===null?null:cookieName+'='+value+'; Path=/api/support; Max-Age='+(value?86400:0)+'; HttpOnly; SameSite=Strict'+(secure?'; Secure':'')};
}

// A dedicated database, never part of the school database or its exports.
export function supportStore(sql){
 sql('CREATE TABLE IF NOT EXISTS rooms(id TEXT PRIMARY KEY, ticket TEXT UNIQUE, expires INTEGER, updated INTEGER, notified INTEGER, unread INTEGER, content TEXT)');
 sql('CREATE INDEX IF NOT EXISTS expiry ON rooms(expires)');
 sql('CREATE TABLE IF NOT EXISTS starts(source TEXT, at INTEGER)');
 const clean=now=>{
  sql('DELETE FROM rooms WHERE expires<=?',now);
  sql('DELETE FROM starts WHERE at<=?',now-3600000);
 };
 const next=()=>sql('SELECT min(due) due FROM (SELECT min(expires) due FROM rooms UNION ALL SELECT min(at)+3600000 FROM starts)')[0].due;
 function handle({staff,action,key,fresh,source,id,text,name,group,topic},now=Date.now()){
  const error=(status,error)=>({status,error});
  const valid=(s,max)=>typeof s==='string'&&s.trim()&&s.length<=max;
  if(staff&&action==='list'){
   const rooms=sql('SELECT id,expires,unread,json_extract(content,\'$.name\') name,json_extract(content,\'$.group\') AS className,json_extract(content,\'$.topic\') topic FROM rooms WHERE expires>? ORDER BY updated DESC',now);
   return {data:{rooms}};
  }
  if(staff&&(typeof id!=='string'||!/^[a-f0-9]{32}$/.test(id)))return error(400,'Hội thoại không hợp lệ.');
  const row=sql('SELECT * FROM rooms WHERE '+(staff?'id':'ticket')+'=? AND expires>?',staff?id:key,now)[0];
  let room=row?JSON.parse(row.content):null;
  if(action==='list')return {data:{room}};
  if(action==='start'){
   if(row)return {data:{room}};
   if(!valid(name,80)||!valid(group,30)||!valid(topic,60))return error(400,'Hãy nhập tên, lớp và chủ đề.');
   if(sql('SELECT count(*) n FROM starts WHERE source=? AND at>?',source,now-3600000)[0].n>=30||
    sql('SELECT count(*) n FROM rooms WHERE expires>?',now)[0].n>=500)return error(429,'Hiện có quá nhiều yêu cầu. Em thử lại sau nhé.');
   room={id:randomBytes(16).toString('hex'),name:name.trim(),className:group.trim(),topic:topic.trim(),expires:now+day,messages:[]};
  }
  if(!room)return error(410,'Hội thoại đã kết thúc hoặc hết hạn.');
  if(action==='end'||action==='resolve'){
   sql('DELETE FROM rooms WHERE id=?',room.id);
   return {data:{room:null}};
  }
  if(action==='read'){
   if(row.unread)sql('UPDATE rooms SET unread=0 WHERE id=?',room.id);
   return {data:{room}};
  }
  if(!valid(text,500))return error(400,'Tin nhắn cần từ 1 đến 500 ký tự.');
  if(room.messages.length>=200||room.messages.filter(m=>m.staff===staff&&m.at>now-60000).length>=10)
   return error(429,'Đã đạt giới hạn tin nhắn. Vui lòng thử lại sau.');
  room.messages.push({staff,text:text.trim(),at:now});
  const alert=!staff&&(!row||!row.unread||now-row.notified>=60000);
  if(!row){
   sql('INSERT INTO starts VALUES(?,?)',source,now);
   sql('INSERT INTO rooms VALUES(?,?,?,?,?,?,?)',room.id,fresh,room.expires,now,now,1,JSON.stringify(room));
  }else sql('UPDATE rooms SET content=?,updated=?,notified=?,unread=? WHERE id=?',JSON.stringify(room),now,alert?now:row.notified,staff?0:row.unread+1,room.id);
  return {data:{room},created:!row,alert:alert?room.id:null};
 }
 return {handle,clean,next};
}

// Re-arm the earliest deadline, including rate-limit records, after each alarm.
export function scheduledSupport(storage,clock=Date.now){
 const store=supportStore((sql,...args)=>storage.sql.exec(sql,...args).toArray());
 async function schedule(){
  const due=store.next();
  if(due!=null)await storage.setAlarm(due);
 }
 return {
  async handle(input){
   const result=storage.transactionSync(()=>store.handle(input,clock()));
   if(result.created)await schedule();
   return result;
  },
  async alarm(){
   storage.transactionSync(()=>store.clean(clock()));
   await schedule();
  }
 };
}
