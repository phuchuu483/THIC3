import {createHash} from 'node:crypto';
import {rewards} from '../student-rewards.mjs';
import {receiveArgs,checks,classify} from './exchange.mjs';

// Explicit column order keeps native SQLite and the Cloudflare SQLite replica comparable.
export const fields={
 student_rewards:'entry,course,title,amount,created,equipped',
 Streak:'day',streak_adjustments:'day,value',learning_rest:'day,kind',
 learning_makeups:'gap_end,done',learning_boost:'day,xp,coins',play_perks:'source,kind,value,expires,used',
 learner_xp:'xp,level,fraction',coin_balance:'amount',rank_coins:'amount',point_balance:'amount',rank_points:'amount'
};
const singleton=new Set(['learner_xp','coin_balance','point_balance','rank_points','rank_coins']);
export const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
export function ensure(ok){
 if(!ok)throw Object.assign(Error('Không thể đối chiếu ví Lumi.'),{status:409});
}
export function snapshot({get,query},id){
 const user=get("SELECT id,username,created FROM users WHERE active=1 AND role='user' AND id=?",id);
 ensure(user);
 const data={identity:[id,user.username,user.created]};
 for(const [table,cols] of Object.entries(fields)){
  const names=cols.split(',');
  data[table]=query('SELECT '+cols+' FROM '+table+' WHERE owner=? ORDER BY '+(table==='learning_rest'?'1,2':'1'),id).map(r=>names.map(k=>r[k]));
 }
 for(const table of singleton)if(table!=='learner_xp')ensure(data[table].length===1);
 return data;
}
function settle(db,a){
 const {get,query,run}=db;
 const [[person,...p],[sql,...args]]=checks(a);
 const account=get(person,...p);
 const draft=account?.existing&&get('SELECT * FROM attempts WHERE user=? AND course=? AND mode=? AND started=? AND ended IS NULL',a.user,a.course,a.mode,a.started);
 if(draft){
  ensure(draft.questions===a.questions&&draft.deadline===a.deadline&&draft.signature===a.signature&&draft.lesson===a.lesson);
  const prior=JSON.parse(draft.answers),submitted=JSON.parse(a.answers);
  ensure(prior.every((v,i)=>v===null||submitted[i]===v||a.mode!=='training'&&submitted[i]!==null));
  account.existing=0;
 }
 ensure(classify(a,account,query(sql,...args))==='accepted');
 const {user,course,lesson,signature,mode,questions,answers,marks,position,started,deadline,ended,correct}=a;
 const size=JSON.parse(questions).length,answered=JSON.parse(answers).every(x=>x!==null);
 ensure(ended<=Date.now()+300000&&Array.isArray(JSON.parse(marks))&&Number.isSafeInteger(position));
 const wallet=rewards({...db,clock:()=>ended,fail:()=>ensure(false)});
 const baseline=wallet.learning.freeze(user);
 const day=Math.floor((ended+25200000)/86400000);
 baseline.newDay=!get('SELECT 1 FROM Streak WHERE owner=? AND day=?',user,day);
 // Insert closed to avoid sending the school attempt back through the history feed.
 const id=draft?draft.id:Number(run('INSERT INTO attempts(user,course,lesson,signature,mode,questions,answers,marks,position,started,deadline,ended,correct,percent) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
 user,course,lesson,signature,mode,questions,answers,marks,position,started,deadline,ended,correct,100*correct/size).lastInsertRowid);
 if(draft){
  run('UPDATE attempts SET answers=?,marks=?,position=?,ended=?,correct=?,percent=? WHERE id=? AND ended IS NULL',answers,marks,position,ended,correct,100*correct/size,id);
  // The closing UPDATE already ran the legacy settlement triggers.
  db.remoteWrite('DELETE FROM lumi_outbox WHERE attempt=?',id);
 }
 const legacy=get('SELECT points FROM attempt_points WHERE id=?',id)?.points;
 if(legacy&&!draft)for(const table of ['point_balance','rank_points'])run('UPDATE '+table+' SET amount=amount+? WHERE owner=?',legacy,user);
 if(answered&&mode!=='mock')run('INSERT OR IGNORE INTO Streak VALUES(?,?)',user,day);
 const receipt=wallet.learning.settle({...a,id},correct,size,answered,ended,baseline);
 wallet.awardBonuses(user,course);
 receipt();
}
export async function walletExchange(remote,request,withDatabase){
 const {owners,packet,shop}=request;
 if(shop)ensure(!packet&&owners?.length===1);
 ensure(Array.isArray(owners)&&owners.length>0&&owners.length<=10&&(!packet||owners.length===1));
 let a,prior;
 if(packet){
  receiveArgs(packet);
  a=JSON.parse(packet.payload);
  ensure(a.user===owners[0].identity[0]);
  prior=await remote.prepare('SELECT digest,state FROM lumi_inbox WHERE event=?').bind(packet.event).first();
  if(prior)ensure(prior.digest===packet.digest&&prior.state==='settled');
 }
 return withDatabase(remote,db=>{
  const result=[];
  for(const {identity,previous} of owners){
   const id=identity[0];
   ensure(Number.isSafeInteger(id)&&/^[a-f0-9]{64}$/.test(previous));
   const user=db.get("SELECT username,created FROM users WHERE id=? AND role='user' AND active=1",id);
   ensure(user&&user.username===identity[1]&&user.created===identity[2]);
   let log;
   if(shop){
    const wallet=rewards({...db,fail:(status,message)=>{throw Object.assign(Error(message),{status})}});
    const student=db.get("SELECT * FROM users WHERE id=? AND active=1 AND role='user'",id);
    if(shop.action==='exchange')wallet.exchange(student,shop.points,shop.requestId);
    else{
     ensure(shop.wear===true||Number.isSafeInteger(shop.price));
     wallet.purchase(student,shop.id,shop.wear===true,shop.price);
    }
   }
   if(a){
    if(!prior){
     settle(db,a);
     db.remoteWrite("INSERT INTO lumi_inbox(event,digest,payload,received,state) VALUES(?,?,'',?,'settled')",packet.event,packet.digest,Date.now());
    }
    log=db.get('SELECT l.stamp,l.title,l.points,l.xp,l.rate,l.details,r.body FROM attempts t JOIN learning_log l ON l.attempt=t.id JOIN learning_receipts r ON r.attempt=t.id WHERE t.user=? AND t.course=? AND t.mode=? AND t.started=?',id,a.course,a.mode,a.started);
    ensure(log);
   }
   const state=snapshot(db,id),hash=digest(state);
   result.push({id,previous,hash,state:hash===previous?undefined:state,log});
  }
  const products=request.inventory===true?db.query('SELECT id,title,image,kind,stock,original,sale,description,youtube,archived,version,active,category FROM shop_products'):undefined;
  return {result,ack:packet?.event,products};
 });
}
