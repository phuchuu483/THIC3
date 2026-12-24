import {fields,snapshot,ensure,digest} from './wallet-sync.mjs';
import {batch,outgoing} from './exchange.mjs';

const read=db=>({query:(sql,...args)=>db.prepare(sql).all(...args),get:(sql,...args)=>db.prepare(sql).get(...args)});
function transaction(db,action){
 db.exec('BEGIN IMMEDIATE');
 try{action();db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}
}
function guard(db){
 for(const table of [...Object.keys(fields),'learning_fixes'])for(const op of ['INSERT','UPDATE','DELETE']){
  const col=op==='INSERT'?'NEW':'OLD';
  db.exec(`CREATE TRIGGER IF NOT EXISTS lumi_lock_${table}_${op} BEFORE ${op} ON ${table}
   WHEN EXISTS(SELECT 1 FROM lumi_mirrors WHERE owner=${col}.owner AND writing=0)
   BEGIN SELECT RAISE(ABORT,'LUMI_CENTRAL_WALLET'); END`);
 }
}
export function enroll(db,origin,approved){
 transaction(db,()=>{
  ensure(!db.prepare('SELECT 1 FROM lumi_mirrors WHERE origin<>?').get(origin));
  guard(db);
  for(const {id,previous} of approved){
   ensure(digest(snapshot(read(db),id))===previous);
   ensure(!db.prepare('SELECT 1 FROM lumi_outbox o JOIN attempts a ON o.attempt=a.id WHERE a.user=? AND o.delivered IS NULL').get(id));
   db.prepare('INSERT INTO lumi_mirrors(owner,origin,digest,checked) VALUES(?,?,?,0)').run(id,origin,previous);
  }
 });
}
export async function pair(db,origin,id,send){
 const before=snapshot(read(db),id),previous=digest(before);
 const {result}=await send({owners:[{identity:before.identity,previous}]});
 ensure(result.length===1&&result[0].id===id&&result[0].hash===previous);
 enroll(db,origin,[{id,previous}]);
}
function apply(db,id,before,state){
 ensure(digest(state.identity)===digest(before.identity));
 // Refuse destructive history rewrites. Existing rewards may have been equipped locally.
 const rewards=new Map(state.student_rewards.map(row=>[row[0],row]));
 for(const row of before.student_rewards){
  ensure(digest(rewards.get(row[0])??null)===digest(row));
  rewards.delete(row[0]);
 }
 const additions=[...rewards.values()].sort((a,b)=>b[3]-a[3]);
 // A central admin credit and subsequent purchase can arrive in the same poll.
 // Give the debit trigger room until the authoritative balances are set below.
 const debits=additions.reduce((n,row)=>n+Math.max(0,-row[3]),0);
 if(debits)db.prepare('UPDATE coin_balance SET amount=max(amount,?) WHERE owner=?').run(debits,id);
 const exchanged=additions.reduce((n,[key,,,amount])=>n+(key.startsWith('exchange:')?amount*10:0),0);
 if(exchanged)db.prepare('UPDATE point_balance SET amount=amount+? WHERE owner=?').run(exchanged,id);
 for(const row of additions)db.prepare('INSERT INTO student_rewards(owner,entry,course,title,amount,created) VALUES(?,?,?,?,?,?)').run(id,...row);
 for(const [table,cols] of Object.entries(fields)){
  if(table==='student_rewards')continue;
  const names=cols.split(','),single=['learner_xp','coin_balance','rank_coins','point_balance','rank_points'].includes(table);
  const keys=single?'owner':table==='learning_rest'?'owner,day,kind':'owner,'+names[0];
  const updates=names.slice(single?0:1).map(n=>n+'=excluded.'+n);
  const sql='INSERT INTO '+table+'(owner,'+cols+') VALUES(?'+',?'.repeat(names.length)+') ON CONFLICT('+keys+') DO '+(updates.length?'UPDATE SET '+updates.join(','):'NOTHING');
  const stmt=db.prepare(sql);
  const old=new Map(before[table].map(row=>[row[0],digest(row)]));
  for(const row of state[table])if(single||table==='learning_rest'||old.get(row[0])!==digest(row))stmt.run(id,...row);
 }
}
export async function syncWallets(db,origin,send,watch=false){
 const job=db.prepare(outgoing+'o.delivered IS NULL AND EXISTS(SELECT 1 FROM lumi_mirrors WHERE owner=a.user AND origin=?) AND NOT EXISTS(SELECT 1 FROM lumi_wallet_retry WHERE owner=a.user AND retry>?) ORDER BY o.seq LIMIT 1').get(origin,Date.now());
 const packet=job?batch([job])[0]:undefined;
 const rows=job?[db.prepare('SELECT * FROM lumi_mirrors WHERE owner=?').get(job.user)]:
  db.prepare('SELECT * FROM lumi_mirrors m WHERE origin=? AND checked<? AND NOT EXISTS(SELECT 1 FROM lumi_wallet_retry r WHERE r.owner=m.owner AND retry>?) AND NOT EXISTS(SELECT 1 FROM lumi_outbox o JOIN attempts a ON a.id=o.attempt WHERE o.delivered IS NULL AND a.user=m.owner) ORDER BY checked,owner LIMIT 10').all(origin,Date.now()-120000,Date.now());
 if(!rows.length)return 0;
 async function processRows(rows){
 const owners=rows.map(r=>({identity:snapshot(read(db),r.owner).identity,previous:r.digest}));
 const {ack,result}=await send({packet,owners});
 ensure(ack===packet?.event&&result.length===owners.length);
 transaction(db,()=>{
  for(const [i,{id,hash,previous,state,log}] of result.entries()){
   ensure(id===rows[i].owner&&previous===rows[i].digest);
   const before=snapshot(read(db),id);
   ensure(digest(before)===previous);
   ensure(db.prepare('UPDATE lumi_mirrors SET writing=1 WHERE owner=? AND origin=? AND digest=? AND checked=?').run(id,origin,previous,rows[i].checked).changes===1);
   if(state)apply(db,id,before,state);
   if(job){
    const attempt=db.prepare('SELECT attempt FROM lumi_outbox WHERE event=? AND delivered IS NULL').get(ack)?.attempt;
    ensure(attempt&&log);
    db.prepare('INSERT INTO learning_log(owner,attempt,stamp,title,points,xp,rate,details) VALUES(?,?,?,?,?,?,?,?)').run(id,attempt,log.stamp,log.title,log.points,log.xp,log.rate,log.details);
    db.prepare('INSERT INTO learning_receipts VALUES(?,?)').run(attempt,log.body);
    db.prepare('UPDATE lumi_outbox SET delivered=? WHERE event=?').run(Date.now(),ack);
   }
   ensure(digest(snapshot(read(db),id))===hash);
   db.prepare('UPDATE lumi_mirrors SET writing=0,digest=?,checked=? WHERE owner=?').run(hash,Date.now(),id);
   db.prepare('DELETE FROM lumi_wallet_retry WHERE owner=?').run(id);
  }
 });
 }
 async function attempt(group){
  try{await processRows(group);return group.length}
  catch(e){
   if(!watch||e.status!==409)throw e;
   if(group.length>1){
    const n=Math.floor(group.length/2);
    return await attempt(group.slice(0,n))+await attempt(group.slice(n));
   }
   db.prepare('INSERT INTO lumi_wallet_retry VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET retry=excluded.retry').run(group[0].owner,Date.now()+300000);
   console.warn('Wallet conflict. Deferred for five minutes.');
   return 1;
  }
 }
 return attempt(rows);
}
