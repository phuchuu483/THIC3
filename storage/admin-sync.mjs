import {readFileSync,realpathSync} from 'node:fs';
import {parseEnv} from 'node:util';
import {randomUUID} from 'node:crypto';
import {digest,snapshot} from './wallet-sync.mjs';
import {enroll,syncWallets} from './wallet-local.mjs';
import {reconcileLocal,round} from './exchange.mjs';
import {transport} from './transport.mjs';
import {recovery,alerts} from './safeguards.mjs';

function config(file){
 try{
  const env=parseEnv(readFileSync(new URL('../.env.sync',import.meta.url),'utf8'));
  if(!env.STUDY_DB||realpathSync(env.STUDY_DB)!==realpathSync(file)||env.LUMI_SYNC_IMPORT!=='1'||env.LUMI_SYNC_WALLET!=='1')return;
  return {origin:env.LUMI_SYNC_ORIGIN,auto:env.LUMI_SYNC_AUTOSTART==='1',send:transport(env.LUMI_SYNC_ORIGIN,env.LUMI_SYNC_KEY)};
 }catch{return}
}
function reject(message,status=409){throw Object.assign(Error(message),{status,publicMessage:message})}
export function adminSync({db,file},settings=()=>config(file),safe=recovery(file),alert=alerts()){
 const read={get:(sql,...args)=>db.prepare(sql).get(...args),query:(sql,...args)=>db.prepare(sql).all(...args)};
 let preview,busy=false,timer,automatic=false,last=null;
 function list(){
  return read.query(`SELECT u.id,u.username,trim(u.last||' '||u.first) name,m.checked,r.retry,
   (SELECT count(*) FROM lumi_outbox o JOIN attempts a ON o.attempt=a.id WHERE a.user=u.id AND o.delivered IS NULL) waiting
   FROM users u LEFT JOIN lumi_mirrors m ON m.owner=u.id LEFT JOIN lumi_wallet_retry r ON r.owner=u.id
   WHERE u.role='user' AND u.active=1 ORDER BY u.id`);
 }
 function status(ready){
  return {origin:ready?.origin||null,auto:!!ready?.auto,automatic:!!automatic,last,students:list()};
 }
 async function inspect(ids,send){
  const students=new Map(list().map(row=>[row.id,row]));
  const checks=[],owners=[];
  for(const id of ids){
   const row=students.get(id);
   if(!row||row.checked!==null||row.waiting){
    checks.push({id,reason:row?.waiting?'Còn bài chờ gửi':'Tài khoản không khả dụng hoặc đã ghép'});continue;
   }
   const state=snapshot(read,id);
   owners.push({identity:state.identity,previous:digest(state)});
  }
  async function compare(group){
   let result;
   try{({result}=await send({owners:group},'lumi-wallet'))}
   catch(e){
    if(e.status!==409)throw e;
    if(group.length===1){checks.push({id:group[0].identity[0],reason:'Không khớp tài khoản trên web'});return}
    const mid=Math.floor(group.length/2);
    await compare(group.slice(0,mid));await compare(group.slice(mid));return;
   }
   for(const [i,{identity:[id],previous}] of group.entries()){
    const row=result[i];
    if(row.id!==id||row.previous!==previous)reject('Phản hồi đối chiếu không hợp lệ.');
    if(row.hash===previous)checks.push({id,previous});
    else{
     const local=snapshot(read,id);
     const mismatch=Object.keys(local).filter(key=>digest(local[key])!==digest(row.state[key]));
     const reason=mismatch.includes('coin_balance')?'Lệch số dư xu':mismatch.includes('learner_xp')?'Lệch EXP hoặc cấp':
      mismatch.includes('point_balance')?'Lệch số điểm':mismatch.some(k=>['Streak','streak_adjustments','learning_rest','learning_makeups'].includes(k))?'Lệch chuỗi học':'Lệch lịch sử thưởng hoặc ưu đãi';
     checks.push({id,reason});
    }
   }
  }
  for(let i=0;i<owners.length;i+=10)await compare(owners.slice(i,i+10));
  return checks;
 }
 async function tick(ready){
  const {send,origin}=ready;
  const result=await round(db,send);
  reconcileLocal(db);
  result.wallets=await syncWallets(db,origin,body=>send(body,'lumi-wallet'),true);
  void alert(!!read.get('SELECT 1 FROM lumi_wallet_retry LIMIT 1'));
  last={...result,time:Date.now()};
  return result.sent||result.received||result.wallets;
 }
 function schedule(delay){
  clearTimeout(timer);
  if(!automatic)return;
  timer=setTimeout(async()=>{
   if(busy)return schedule(2000);
   busy=true;
   let next=120000;
   try{
    const ready=settings();
    if(!ready||ready.origin!==automatic){automatic=false;throw Error()}
    if(await tick(ready))next=1000;
   }catch{last={error:true,time:Date.now()};next=30000;void alert()}
   finally{busy=false;schedule(next)}
  },delay);
  timer.unref();
 }
 if(file&&file!==':memory:'){
  const ready=settings();
  if(ready?.auto&&!read.get('SELECT 1 FROM lumi_mirrors WHERE origin<>?',ready.origin)){
   automatic=ready.origin;schedule(3000);
  }
 }
 return async(data,admin,authorized=()=>true)=>{
  const ready=settings();
  if(data?.action==='status')return status(ready);
  if(data?.action==='archives')return safe.archives();
  if(data?.action==='verify'||data?.action==='restore'){
   if(busy)reject('Đang xử lý tác vụ khác.');
   busy=true;
   try{return await safe.check(data,data.action==='restore')}
   catch{reject('Chưa thể xác minh bản sao. Kiểm tra ổ đĩa, tệp và khóa khôi phục.')}
   finally{busy=false}
  }
  if(data?.action==='stop'){automatic=false;clearTimeout(timer);return status(ready)}
  if(!ready||data?.origin!==ready.origin||read.get('SELECT 1 FROM lumi_mirrors WHERE origin<>?',ready.origin))reject('Kiểm tra máy chủ và cấu hình .env.sync.');
  if(busy)reject('Đang đồng bộ. Vui lòng thử lại sau ít giây.');
  busy=true;
  try{
   const {origin,send}=ready;
   if(data.action==='run'||data.action==='start'){
    try{
     const more=await tick(ready);
     if(data.action==='start')automatic=origin;
     schedule(more?1000:120000);
    }
    catch(e){last={time:Date.now(),error:true};schedule(30000);void alert();throw e}
    return status(ready);
   }
   const ids=data.ids;
   if(!Array.isArray(ids)||!ids.length||ids.length>60||new Set(ids).size!==ids.length||!ids.every(Number.isSafeInteger))reject('Chọn từ 1 đến 60 học sinh.',400);
   if(data.action==='preview'){
    const checks=await inspect(ids,send);
    const token=randomUUID();
    preview={token,admin,origin,checks,expires:Date.now()+300000};
    return {token,checks:checks.map(({id,reason})=>({id,reason}))};
   }
   if(data.action!=='confirm'||!preview||preview.admin!==admin||preview.token!==data.token||preview.origin!==origin||preview.expires<Date.now())reject('Hãy đối chiếu lại trước khi ghép.');
   const approved=preview.checks.filter(c=>ids.includes(c.id)&&!c.reason);
   if(approved.length!==ids.length)reject('Chỉ ghép các tài khoản đã khớp.');
   preview=null;
   let archive;
   try{archive=await safe.backup()}
   catch{reject('Đã dừng ghép ví vì chưa tạo được bản sao mã hóa. Kiểm tra khóa và dung lượng trên laptop.')}
   const fresh=await inspect(ids,send);
   if(!authorized()||fresh.some(c=>c.reason||!approved.some(p=>p.id===c.id&&p.previous===c.previous)))reject('Thông tin đã thay đổi. Hãy đối chiếu lại.');
   enroll(db,origin,approved);
   if(automatic)schedule(1000);
   return {paired:approved.length,archive:archive.name};
  }finally{busy=false}
 };
}
