import {join,resolve} from 'node:path';
import {Client} from 'pg';
import {openSource} from './postgres.mjs';
import {reconciliation} from './reconciliation.mjs';
import {eligibility,payload,trialPlan} from './verified-trial.mjs';
import {stagingConfig} from './pg-credential.mjs';
import {backupPostgres,exercisePilot} from './pg-backup.mjs';

async function localClient(cfg,fn){
 const conn=new Client({host:'127.0.0.1',port:Number(cfg.PGPORT),user:cfg.PGUSER,
  password:cfg.PGPASSWORD,database:cfg.PGDATABASE,ssl:false,connectionTimeoutMillis:10000});
 await conn.connect();
 try{return await fn(conn)}finally{await conn.end()}
}

export function selectPilot(rows){
 const ready=rows.filter(r=>r.role==='user'&&eligibility(r)==='ready'&&r.history[0].plan==='d1');
 const {users,attempts}=payload(ready);
 const grouped=new Map(users.map(({owner,...summary})=>[owner,{summary,attempts:[]}]));
 for(const {owner,...attempt} of attempts)grouped.get(owner).attempts.push(attempt);
 return {token:trialPlan(ready).token,records:[...grouped.values()],skipped:rows.length-ready.length};
}

// Compare every field and duplicate multiplicity, independent of physical row order.
export async function checkPilot(pg,records){
 if(!records.length)throw Error('Empty pilot');
 const result=await pg.query(`WITH expected AS (SELECT value AS doc FROM jsonb_array_elements($1::jsonb)),
 actual AS (SELECT doc FROM lumi_stage_76.learners)
 SELECT NOT EXISTS ((TABLE expected EXCEPT ALL TABLE actual)
 UNION ALL (TABLE actual EXCEPT ALL TABLE expected)) AS matched`,[JSON.stringify(records)]);
 if(!result.rows[0].matched)throw Error('Pilot data differs');
}

export async function stagePilot(pg,review){
 const {records,token,skipped}=await review();
 if(!records.length)throw Error('No verified learners');
 await pg.query('BEGIN');
 try{
  const exists=(await pg.query("SELECT to_regnamespace('lumi_stage_76') IS NOT NULL AS present")).rows[0].present;
  if(!exists){
   await pg.query('CREATE SCHEMA lumi_stage_76');
   await pg.query('REVOKE ALL ON SCHEMA lumi_stage_76 FROM PUBLIC');
   await pg.query('CREATE TABLE lumi_stage_76.learners(doc jsonb NOT NULL)');
   await pg.query('REVOKE ALL ON lumi_stage_76.learners FROM PUBLIC');
   await pg.query('INSERT INTO lumi_stage_76.learners SELECT value FROM jsonb_array_elements($1::jsonb)',[JSON.stringify(records)]);
  }
  await checkPilot(pg,records);
  if((await review()).token!==token)throw Error('Review changed');
  await pg.query('COMMIT');
  return {records,skipped,created:!exists};
 }catch(e){await pg.query('ROLLBACK');throw e}
}

if(import.meta.main){
 let db,pg,step='setup';
 try{
  const home=join(process.env.LOCALAPPDATA,'LumiBackup');
  const file=resolve('data/study.sqlite');
  db=openSource(file);
  const manage=reconciliation({db,file},{readOnly:true});
  const review=async()=>selectPilot((await manage({action:'review'},null,()=>true)).rows);
  if(process.argv[2]==='--local'){
   step='local restore';
   await exercisePilot(home,async cfg=>{
    const {records,skipped}=await localClient(cfg,conn=>stagePilot(conn,review));
    return async target=>{
     await localClient(target,conn=>checkPilot(conn,records));
     console.log('Local recovery verified',{accounts:records.length,skipped,attempts:records.reduce((n,r)=>n+r.attempts.length,0)});
    };
   });
  }else if(process.argv[2]!=='--apply'){
   const {records,skipped}=await review();
   console.log({eligible:records.length,skipped});
  }else{
   if(process.env.LUMI_PG_BACKUP!=='1'||!process.env.LUMI_DRIVE_DIR)throw Error('Backup disabled');
   step='staging';
   pg=new Client(await stagingConfig(home));
   await pg.connect();
   const {records,skipped,created}=await stagePilot(pg,async()=>{
    const plan=await review();
    if(plan.records.length!==1||plan.records[0].attempts.length!==1)
     throw Error('Pilot scope changed');
    return plan;
   });
   console.log({created,accounts:records.length,skipped,attempts:records.reduce((n,r)=>n+r.attempts.length,0)});
   step='restore';
   const archive=await backupPostgres({home,folder:process.env.LUMI_DRIVE_DIR,
    limit:Number(process.env.LUMI_PG_LIMIT_BYTES||1000000000),
    inspect:cfg=>localClient(cfg,conn=>checkPilot(conn,records))});
   console.log('Verified restored records',{tables:archive.tables,bytes:archive.bytes});
  }
 }catch(e){console.error('Stopped',step,e.publicMessage||e.code||e.name);process.exitCode=1}
 finally{db?.close();await pg?.end()}
}
