import {randomUUID,createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';

export function eligibility(row){
 if(row.identity!=='paired'||!row.d1||!row.local)return 'identity';
 const last=row.history[0];
 if(!last)return 'unreviewed';
 if(last.version!==row.version||row.stale)return 'stale';
 if(last.kind!=='real'||!['d1','local'].includes(last.plan)||!last.note?.trim())return 'decision';
 if(row.attempts.some(a=>a.status==='ambiguous'))return 'ambiguous';
 return 'ready';
}
export function trialPlan(rows){
 const approved=[],blocked={};
 for(const row of rows){
  const reason=eligibility(row);
  if(reason!=='ready'){blocked[reason]=(blocked[reason]||0)+1;continue}
  const {seq,plan}=row.history[0];
  approved.push([row.id,row.version,seq,plan]);
 }
 const token=createHash('sha256').update(JSON.stringify(approved)).digest('hex');
 return {token,ready:approved.length,blocked};
}

// Use fresh pseudonyms for each run. No account names, teacher notes, session
// data, raw answers, source IDs or passwords are sent to the trial database.
export function payload(rows){
 const users=[],attempts=[];
 for(const row of rows){
  if(eligibility(row)!=='ready')continue;
  const source=row.history[0].plan;
  const {coins,points,xp,days,rewards,submitted,attempts:count}=row[source];
  const owner=randomUUID();
  users.push({owner,source,coins,points,xp,days,rewards,submitted,count});
  const selected=row.attempts.map(r=>r[source]).filter(Boolean);
  if(selected.length!==count||selected.filter(r=>r.ended!=null).length!==submitted||
     new Set(selected.map(r=>r.aid)).size!==count)throw Error('Invalid attempt totals');
  for(const [index,a] of selected.entries()){
   const {course,lesson,mode,started,ended,correct,total}=a;
   attempts.push({owner,index,course,lesson,mode,started,ended,correct,total});
  }
 }
 return {users,attempts};
}
export async function rehearse(rows,connect,valid=()=>true){
 const plan=trialPlan(rows);
 if(!plan.ready)return {accounts:0,attempts:0,submitted:0,skipped:rows.length,ran:false};
 const data=payload(rows);
 const pg=await connect();
 try{
  if(!valid())throw Error('Expired review');
  await pg.query('BEGIN');
  try{
   await pg.query(`CREATE TEMP TABLE trial_accounts(
     owner uuid PRIMARY KEY,source text NOT NULL CHECK(source IN ('d1','local')),
     coins bigint CHECK(coins>=0),points bigint CHECK(points>=0),xp bigint,
     days bigint NOT NULL,rewards bigint NOT NULL,submitted bigint NOT NULL,count bigint NOT NULL) ON COMMIT DROP`);
   await pg.query(`CREATE TEMP TABLE trial_attempts(
     owner uuid REFERENCES trial_accounts(owner),index integer,course bigint,lesson bigint,mode text NOT NULL,
     started bigint NOT NULL,ended bigint,correct integer,total integer,PRIMARY KEY(owner,index)) ON COMMIT DROP`);
   for(const [table,items] of [['trial_accounts',data.users],['trial_attempts',data.attempts]]){
    for(let i=0;i<items.length;i+=200){
     const chunk=items.slice(i,i+200);
     const {rows:copied}=await pg.query('INSERT INTO pg_temp.'+table+
       ' SELECT * FROM jsonb_populate_recordset(NULL::pg_temp.'+table+',$1::jsonb) RETURNING to_jsonb('+table+'.*) AS record',[JSON.stringify(chunk)]);
     const key=r=>r.owner+':'+(r.index??'');
     const wanted=new Map(chunk.map(r=>[key(r),r]));
     for(const {record} of copied){
      if(!isDeepStrictEqual(wanted.get(key(record)),record))throw Error('Postgres verification failed');
      wanted.delete(key(record));
     }
     if(wanted.size)throw Error('Incomplete trial');
    }
   }
   const {rows:[stats]}=await pg.query(`SELECT count(*)::int AS accounts,sum(count)::int AS attempts,sum(submitted)::int AS submitted
    FROM pg_temp.trial_accounts u WHERE u.count=(SELECT count(*) FROM pg_temp.trial_attempts a WHERE a.owner=u.owner)
    AND u.submitted=(SELECT count(*) FROM pg_temp.trial_attempts a WHERE a.owner=u.owner AND ended IS NOT NULL)`);
   if(stats.accounts!==plan.ready||stats.attempts!==data.attempts.length||!valid())throw Error('Trial check failed');
   return {...stats,ran:true,skipped:rows.length-stats.accounts};
  }finally{
   await pg.query('ROLLBACK');
   const {rows:[check]}=await pg.query(`SELECT to_regclass('pg_temp.trial_accounts') IS NULL
     AND to_regclass('pg_temp.trial_attempts') IS NULL AS cleared`);
   if(!check.cleared)throw Error('Trial rollback not verified');
  }
 }finally{if(pg.close)await pg.close();else await pg.end()}
}
export async function inMemory(){
 const {PGlite}=await import('@electric-sql/pglite');
 return new PGlite();
}
