import {execFileSync} from 'node:child_process';
import {PGlite} from '@electric-sql/pglite';
import {openSource,migrate} from './postgres.mjs';

// A single read-only aggregate snapshot. No user identifiers or raw records.
const metrics={
 users:'COUNT(*) FROM users',
 students:"COUNT(*) FROM users WHERE role='user'",
 courses:'COUNT(*) FROM courses',
 questions:'COUNT(*) FROM questions',
 attempts:'COUNT(*) FROM attempts',
 submitted:'COUNT(*) FROM attempts WHERE ended IS NOT NULL',
 studentSubmitted:`COUNT(*) FROM attempts a JOIN users u ON u.id=a."user" WHERE u.role='user' AND a.ended IS NOT NULL`,
 studentCoins:"COALESCE(SUM(b.amount),0) FROM coin_balance b JOIN users u ON u.id=b.owner WHERE u.role='user'",
 studentPoints:"COALESCE(SUM(b.amount),0) FROM point_balance b JOIN users u ON u.id=b.owner WHERE u.role='user'",
 studentXP:"COALESCE(SUM(b.xp),0) FROM learner_xp b JOIN users u ON u.id=b.owner WHERE u.role='user'",
 coins:'COALESCE(SUM(amount),0) FROM coin_balance',
 points:'COALESCE(SUM(amount),0) FROM point_balance',
 xp:'COALESCE(SUM(xp),0) FROM learner_xp',
 rewards:'COUNT(*) FROM student_rewards',
 streakDays:'COUNT(*) FROM "Streak"'
};
const sql='SELECT '+Object.entries(metrics).map(([name,expr])=>'(SELECT '+expr+') AS "'+name+'"').join(',');
const cli=process.argv[2];
if(!cli)throw Error('Wrangler CLI path required');
const local=openSource('data/study.sqlite');
const pg=new PGlite();
try{
 const raw=execFileSync(process.execPath,[cli,'d1','execute','im-db','--remote','--env','production','--json','--command',sql],{encoding:'utf8',stdio:'pipe',timeout:90000,env:{...process.env,WRANGLER_SEND_METRICS:'false'}});
 const [d1]=JSON.parse(raw);
 if(!d1.success||d1.results.length!==1)throw Error();
 const snapshot=d1.results[0];
 const report=await migrate(local,pg,'lumi_stage_compare');
 await pg.query('SET search_path TO lumi_stage_compare');
 const copy=(await pg.query(sql)).rows[0];
 const source=local.prepare(sql).get();
 let different=0;
 for(const name of Object.keys(metrics)){
  const a=Number(snapshot[name]),b=Number(copy[name]);
  if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||source[name]!==b)throw Error();
  if(a!==b)different++;
  console.log(name,'D1',a,'SQLite / local PG',b);
 }
 console.log('Local rows verified',report.rows,'D1 metrics different',different);
 if(different)process.exitCode=2;
}catch(e){console.error('Comparison incomplete',e.code||e.name);process.exitCode=1}
finally{local.close();await pg.close()}
