import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {existsSync,mkdirSync,readdirSync} from 'node:fs';
import {join,isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
import {eligibility,trialPlan,rehearse,inMemory} from './verified-trial.mjs';

const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const reject=(publicMessage,status=400)=>{throw Object.assign(Error(publicMessage),{publicMessage,status})};
// One consistent statement per database. Do not select credentials, contacts,
// raw questions, answers or private messages. Compare submission summaries only.
export const reviewSQL=`SELECT u.id AS uid,u.username,u.created,u.role,
 c.amount AS coins,p.amount AS points,x.xp,
 (SELECT count(*) FROM student_rewards WHERE owner=u.id) AS rewards,
 (SELECT count(*) FROM "Streak" WHERE owner=u.id) AS days,
 a.id AS aid,a.course,k.name AS subject,a.lesson,a.mode,a.started,a.ended,
 a.correct,json_array_length(a.questions) AS total
 FROM users u LEFT JOIN coin_balance c ON c.owner=u.id
 LEFT JOIN point_balance p ON p.owner=u.id LEFT JOIN learner_xp x ON x.owner=u.id
 LEFT JOIN attempts a ON a.user=u.id LEFT JOIN courses k ON k.id=a.course
 ORDER BY u.id,a.id LIMIT 20001`;

function cliPath(){
 const root=fileURLToPath(new URL('../',import.meta.url));
 const paths=[process.env.LUMI_WRANGLER_JS,join(root,'node_modules','wrangler','bin','wrangler.js')];
 const cache=process.env.LOCALAPPDATA&&join(process.env.LOCALAPPDATA,'npm-cache','_npx');
 if(cache&&existsSync(cache))for(const key of readdirSync(cache).sort()){
  if(/^[a-f0-9]{16}$/.test(key))paths.push(join(cache,key,'node_modules','wrangler','bin','wrangler.js'));
 }
 return paths.find(p=>p&&isAbsolute(p)&&existsSync(p));
}
export async function readProduction(){
 const cli=cliPath();
 if(!cli)reject('Không tìm thấy Wrangler. Cấu hình LUMI_WRANGLER_JS trên máy giáo viên.',503);
 try{
  const {stdout}=await promisify(execFile)(process.execPath,[cli,'d1','execute','im-db','--remote','--env','production','--json','--command',reviewSQL.replace(/\s+/g,' ')],{
   cwd:fileURLToPath(new URL('../',import.meta.url)),timeout:60000,maxBuffer:24*1024*1024,windowsHide:true,
   env:{...process.env,WRANGLER_SEND_METRICS:'false'}});
  const [res]=JSON.parse(stdout);
  if(!res?.success||!res.results?.length||res.meta?.changed_db)throw Error();
  return res.results;
 }catch{reject('Không đọc được D1. Kiểm tra Internet và đăng nhập Wrangler trên máy giáo viên.',503)}
}

function accounts(rows){
 if(!rows.length||rows.length>20000)reject('Nguồn rỗng hoặc vượt giới hạn 20.000 dòng. Không lưu quyết định từ dữ liệu thiếu.',409);
 const result=new Map();
 for(const {uid,username,created,role,coins,points,xp,rewards,days,aid,course,subject,lesson,mode,started,ended,correct,total} of rows){
  if(!Number.isSafeInteger(uid)||!Number.isSafeInteger(created)||!['admin','user'].includes(role))reject('Định danh không hợp lệ.',409);
  const id=hash([uid,username,created,role]);
  if(!result.has(id))result.set(id,{id,uid,username,created,role,coins,points,xp,rewards,days,attempts:[]});
  if(aid!=null)result.get(id).attempts.push({aid,course,subject,lesson,mode,started,ended,correct,total});
 }
 return {result,ids:new Set(rows.map(r=>r.uid)),names:new Set(rows.map(r=>r.username?.toLowerCase()).filter(Boolean))};
}
function pairAttempts(a,b){
 const buckets=new Map();
 const key=r=>hash([r.course,r.subject,r.lesson,r.mode,r.started]);
 const signature=r=>hash([r.ended,r.correct,r.total]);
 for(const [side,list] of [['d1',a],['local',b]])for(const r of list){
  const k=key(r);
  if(!buckets.has(k))buckets.set(k,{d1:[],local:[]});
  buckets.get(k)[side].push(r);
 }
 const items=[];
 for(const {d1,local} of buckets.values()){
  if(d1.length>1||local.length>1){
   for(const r of d1)items.push({d1:r,local:null,status:'ambiguous'});
   for(const r of local)items.push({d1:null,local:r,status:'ambiguous'});
  }else{
   const x=d1[0]??null,y=local[0]??null;
   items.push({d1:x,local:y,status:!x?'local':!y?'d1':signature(x)===signature(y)?'same':'different'});
  }
 }
 return items.sort((x,y)=>(y.d1??y.local).started-(x.d1??x.local).started);
}
const fields=['coins','points','xp','rewards','days'];
export function compareAccounts(remote,school){
 const a=accounts(remote),b=accounts(school);
 const result=[];
 for(const id of new Set([...a.result.keys(),...b.result.keys()])){
  const x=a.result.get(id),y=b.result.get(id),user=x??y;
  const other=x?b:a;
  const collision=!(x&&y)&&(other.ids.has(user.uid)||other.names.has(user.username?.toLowerCase()));
  const identity=x&&y?'paired':collision?'collision':x?'d1':'local';
  const summary=v=>v?{...Object.fromEntries(fields.map(k=>[k,v[k]])),submitted:v.attempts.filter(r=>r.ended!=null).length,attempts:v.attempts.length}:null;
  const attempts=pairAttempts(x?.attempts??[],y?.attempts??[]);
  const diff=attempts.filter(t=>t.status!=='same').length;
  const metrics=x&&y?fields.filter(k=>x[k]!==y[k]):[];
  const {uid,username,role,created}=user;
  result.push({id,uid,username,role,created,identity,side:x&&y?'both':x?'d1':'local',version:hash([x,y]),
   d1:summary(x),local:summary(y),metrics,diff,attempts,conflict:identity!=='paired'||diff>0||metrics.length>0});
 }
 return result.sort((a,b)=>Number(b.conflict)-Number(a.conflict)||a.uid-b.uid);
}

export function reconciliation({db,file},{read=readProduction,home=process.env.LOCALAPPDATA,connect=inMemory,readOnly=false}={}){
 let current;
 const scope=hash(['im-db',file]);
 function journal(){
  if(!home)reject('Không tìm thấy thư mục riêng của giáo viên.',503);
  const dir=join(home,'LumiBackup');
  if(readOnly)return new DatabaseSync(join(dir,'reconciliation.sqlite'),{readOnly:true});
  mkdirSync(dir,{recursive:true});
  const log=new DatabaseSync(join(dir,'reconciliation.sqlite'));
  log.exec(`CREATE TABLE IF NOT EXISTS decisions(seq INTEGER PRIMARY KEY,scope TEXT,account TEXT,version TEXT,admin INTEGER,stamp INTEGER,kind TEXT,plan TEXT,note TEXT);
    CREATE INDEX IF NOT EXISTS review_account ON decisions(scope,account,seq DESC)`);
  return log;
 }
 return async function manage(input,admin,valid){
  if(!['review','save','trial'].includes(input?.action)||readOnly&&input.action==='save')reject('Thao tác không hợp lệ.');
  const saving=input.action==='save';
  if(saving&&(!['unknown','real','test'].includes(input.kind)||!['pending','d1','local','separate','exclude'].includes(input.plan)||
    typeof input.note!=='string'||input.note.length>300||!Number.isSafeInteger(input.seq)))reject('Kiểm tra lại lựa chọn và ghi chú.');
  if(saving&&input.plan!=='pending'&&!input.note.trim())reject('Nhập lý do cho phương án xử lý.');
  if(!current)current=Promise.resolve().then(read).finally(()=>{current=null});
  const remote=await current;
  if(!valid())reject('Phiên quản trị đã hết hạn.',403);
  const rows=compareAccounts(remote,db.prepare(reviewSQL).all());
  const log=journal();
  try{
   const history=log.prepare('SELECT seq,admin,stamp,kind,plan,note,version FROM decisions WHERE scope=? AND account=? ORDER BY seq DESC LIMIT 10');
   if(saving){
    log.exec('BEGIN IMMEDIATE');
    const row=rows.find(r=>r.id===input.id);
    if(!row||row.version!==input.version||(history.get(scope,row.id)?.seq??0)!==input.seq)
     reject('Dữ liệu hoặc quyết định đã thay đổi. Đọc lại hai nguồn trước khi lưu.',409);
    if(input.plan==='exclude'&&input.kind!=='test'||['d1','local'].includes(input.plan)&&(input.kind!=='real'||row.identity!=='paired'))
     reject('Chỉ chọn nguồn cho tài khoản thật đã khớp. Chỉ loại khỏi kế hoạch nếu là tài khoản thử.');
    log.prepare('INSERT INTO decisions(scope,account,version,admin,stamp,kind,plan,note) VALUES(?,?,?,?,?,?,?,?)')
     .run(scope,row.id,row.version,admin,Date.now(),input.kind,input.plan,input.note.trim());
    log.exec('COMMIT');
   }
   for(const row of rows){
    row.history=history.all(scope,row.id);
    const last=row.history[0];
    row.stale=!!last&&last.version!==row.version;
    row.kind=row.stale?'unknown':last?.kind??'unknown';
    row.plan=row.stale?'pending':last?.plan??'pending';
    row.eligibility=eligibility(row);
   }
   const plan=trialPlan(rows);
   const report={rows,checked:Date.now(),plan};
   if(input.action==='trial'){
    if(input.token!==plan.token)reject('Danh sách đủ điều kiện đã thay đổi. Đọc lại hai nguồn trước khi thử.',409);
    const same=()=>valid()&&rows.filter(r=>r.eligibility==='ready').every(r=>history.get(scope,r.id)?.seq===r.history[0].seq);
    report.trial=await rehearse(rows,connect,same);
    if(!same())reject('Phiên quản trị hoặc quyết định đã thay đổi. Hãy đối soát lại.',409);
   }
   return report;
  }finally{if(log.isTransaction)log.exec('ROLLBACK');log.close()}
 };
}
