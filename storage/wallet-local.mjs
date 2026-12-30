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
function apply(db,id,before,state,central=false){
 ensure(digest(state.identity)===digest(before.identity));
 if(central){
  // Replace only the materialized school mirror. The central ledger is immutable here.
  for(const table of Object.keys(fields)){
   if(digest(before[table])===digest(state[table])||['coin_balance','point_balance','rank_coins','rank_points'].includes(table))continue;
   db.prepare('DELETE FROM '+table+' WHERE owner=?').run(id);
   before[table]=[];
  }
 }
 // Refuse destructive history rewrites. Existing rewards may have been equipped locally.
 const rewards=new Map(state.student_rewards.map(row=>[row[0],row]));
 for(const row of before.student_rewards){
  const next=rewards.get(row[0]);
  ensure(next&&digest(next.slice(0,5))===digest(row.slice(0,5)));
  if(next[5]!==row[5])db.prepare('UPDATE student_rewards SET equipped=? WHERE owner=? AND entry=?').run(next[5],id,row[0]);
  rewards.delete(row[0]);
 }
 const additions=[...rewards.values()].sort((a,b)=>b[3]-a[3]);
 // A central admin credit and subsequent purchase can arrive in the same poll.
 // Give the debit trigger room until the authoritative balances are set below.
 const debits=additions.reduce((n,row)=>n+Math.max(0,-row[3]),0);
 if(debits)db.prepare('UPDATE coin_balance SET amount=max(amount,?) WHERE owner=?').run(debits,id);
 const exchanged=additions.reduce((n,[key,,,amount])=>n+(key.startsWith('exchange:')?amount*10:0),0);
 if(exchanged)db.prepare('UPDATE point_balance SET amount=amount+? WHERE owner=?').run(exchanged,id);
 for(const row of additions)db.prepare('INSERT INTO student_rewards(owner,entry,course,title,amount,created,equipped) VALUES(?,?,?,?,?,?,?)').run(id,...row);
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
function inventory(db,products){
 if(!products)return;
 const fields='id,title,image,kind,stock,original,sale,description,youtube,archived,version,active,category'.split(',');
 const save=db.prepare('INSERT INTO shop_products('+fields.join(',')+') VALUES('+fields.map(()=>'?').join(',')+
  ') ON CONFLICT(id) DO UPDATE SET '+fields.slice(1).map(k=>k+'=excluded.'+k).join(',')+
  ' WHERE '+fields.slice(1).map(k=>k+' IS NOT excluded.'+k).join(' OR '));
 for(const item of products)save.run(...fields.map(k=>item[k]));
}
export async function adoptWallets(db,origin,send){
 const rows=db.prepare(`SELECT id FROM users WHERE active=1 AND role='user'
  AND id NOT IN (SELECT owner FROM lumi_mirrors)
  AND NOT EXISTS(SELECT 1 FROM lumi_outbox o JOIN attempts a ON a.id=o.attempt WHERE a.user=users.id AND o.delivered IS NULL)
  ORDER BY id LIMIT 10`).all();
 if(!rows.length)return 0;
 const owners=rows.map(({id})=>{
  const before=snapshot(read(db),id);
  return {identity:before.identity,previous:digest(before)};
 });
 const {result,products}=await send({owners,inventory:true});
 ensure(result.length===rows.length);
 transaction(db,()=>{
  guard(db);
  inventory(db,products);
  for(const [i,{id,previous,hash,state}] of result.entries()){
   const before=snapshot(read(db),id);
   ensure(rows[i].id===id&&previous===owners[i].previous&&digest(before)===previous);
   ensure(!db.prepare('SELECT 1 FROM lumi_outbox o JOIN attempts a ON o.attempt=a.id WHERE a.user=? AND o.delivered IS NULL').get(id));
   if(state)apply(db,id,before,state,true);
   ensure(digest(snapshot(read(db),id))===hash);
   db.prepare('INSERT INTO lumi_mirrors(owner,origin,digest,checked) VALUES(?,?,?,?)').run(id,origin,hash,Date.now());
  }
 });
 return rows.length;
}
export async function syncWallets(db,origin,send,watch=false,central=false,purchase=null){
 const job=db.prepare(outgoing+'o.delivered IS NULL AND EXISTS(SELECT 1 FROM lumi_mirrors WHERE owner=a.user AND origin=?) AND NOT EXISTS(SELECT 1 FROM lumi_wallet_retry WHERE owner=a.user AND retry>?) ORDER BY o.seq LIMIT 1').get(origin,Date.now());
 const packet=job&&!purchase?batch([job])[0]:undefined;
 const rows=purchase?[db.prepare('SELECT * FROM lumi_mirrors WHERE owner=? AND origin=?').get(purchase.id,origin)]:
  job?[db.prepare('SELECT * FROM lumi_mirrors WHERE owner=?').get(job.user)]:
  db.prepare("SELECT * FROM lumi_mirrors m WHERE origin=? AND checked<? AND EXISTS(SELECT 1 FROM users WHERE id=m.owner AND active=1 AND role='user') AND NOT EXISTS(SELECT 1 FROM lumi_wallet_retry r WHERE r.owner=m.owner AND retry>?) AND NOT EXISTS(SELECT 1 FROM lumi_outbox o JOIN attempts a ON a.id=o.attempt WHERE o.delivered IS NULL AND a.user=m.owner) ORDER BY checked,owner LIMIT 10").all(origin,Date.now()-(central?30000:120000),Date.now());
 if(!rows.length)return 0;
 async function processRows(rows){
 const owners=rows.map(r=>({identity:snapshot(read(db),r.owner).identity,previous:r.digest}));
 const {ack,result,products}=await send({packet,owners,shop:purchase?.shop,inventory:central});
 ensure(ack===packet?.event&&result.length===owners.length);
 transaction(db,()=>{
  inventory(db,products);
  for(const [i,{id,hash,previous,state,log}] of result.entries()){
   ensure(id===rows[i].owner&&previous===rows[i].digest);
   const before=snapshot(read(db),id);
   ensure(digest(before)===previous);
   ensure(db.prepare('UPDATE lumi_mirrors SET writing=1 WHERE owner=? AND origin=? AND digest=? AND checked=?').run(id,origin,previous,rows[i].checked).changes===1);
   if(state)apply(db,id,before,state,central);
   if(packet){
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
