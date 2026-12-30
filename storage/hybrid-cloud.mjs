import {createHash} from 'node:crypto';

// Whitelist both tables and fields. Never export admin credentials, sessions or station data.
export const catalog=[
 ['majors','id,name','id'],
 ['courses','id,name,size,active,major','id'],
 ['course_timing','course,mock_minutes,testing_minutes','course'],
 ['users','id,username,first,last,email,password,created,active,chat_allowed','id'," WHERE role='user'"],
 ['questions','id,course,slot,body,options,answer,explanation,source,active','id'],
 ['grants','user,course','user,course'," WHERE user IN (SELECT id FROM users WHERE role='user')"]
];
export const limit=100;
const stamp='SELECT token FROM lumi_catalog_version WHERE id=1';
const natural=n=>Number.isSafeInteger(n)&&n>=0;
function requireValid(valid){
 if(!valid)throw Object.assign(Error('Invalid hybrid request'),{status:400});
}

export async function hybridCloud(db,data){
 if(data.action==='version'){
  const {token}=await db.prepare(stamp).first();
  return {token};
 }
 if(data.action==='page'){
  const spec=catalog.find(([name])=>name===data.table);
  requireValid(spec&&natural(data.offset));
  const [table,fields,order,where='']=spec;
  const [version,page]=await db.batch([db.prepare(stamp),
   db.prepare('SELECT '+fields+' FROM '+table+where+' ORDER BY '+order+' LIMIT ? OFFSET ?').bind(limit,data.offset)]);
  return {token:version.results[0].token,rows:page.results};
 }
 requireValid(data.action==='scores'&&Array.isArray(data.rows)&&data.rows.length>0&&data.rows.length<=20);
 const writes=data.rows.map(row=>{
  const {event,student,created,username,course,title,lesson,started,submitted,correct,total,passScore}=row;
  requireValid(/^[a-f0-9]{32}$/.test(event)&&typeof title==='string'&&title.length<=120&&typeof username==='string'&&
   [student,created,course,lesson,started,submitted,correct,total,passScore].every(natural)&&
   submitted>=started&&total>0&&correct<=total&&passScore>=1&&passScore<=1000);
  const values=[event,student,course,title,lesson,started,submitted,correct,total,passScore];
  const digest=createHash('sha256').update(JSON.stringify(values)).digest('hex');
  // Fail the entire batch on identity mismatch or an altered retry.
  return db.prepare(`INSERT INTO lumi_room_scores(event,student,course,title,lesson,started,submitted,correct,total,passScore,digest)
   VALUES(?,(SELECT id FROM users WHERE id=? AND created=? AND username=? AND role='user'),?,?,?,?,?,?,?,?,?)
   ON CONFLICT(event) DO UPDATE SET digest=CASE WHEN digest=excluded.digest THEN digest ELSE NULL END`)
   .bind(event,student,created,username,...values.slice(2),digest);
 });
 await db.batch(writes);
 return {ack:data.rows.map(r=>r.event)};
}
