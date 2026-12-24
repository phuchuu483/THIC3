// Schema only. Never request production rows or write to D1.
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {PGlite} from '@electric-sql/pglite';
import {openSource,migrate,q} from './postgres.mjs';
import {profileSchema} from '../profiles.mjs';
const cli=process.argv[2];
if(!cli||!process.env.LOCALAPPDATA)throw Error('Provide a local Wrangler CLI path');
const dir=mkdtempSync(join(process.env.LOCALAPPDATA,'LumiBackup','pg-test-'));
const file=join(dir,'snapshot.sql');
let db,pg,step='export';
try{
 execFileSync(process.execPath,[cli,'d1','export','im-db','--env','production','--remote','--no-data','--output',file],{stdio:'pipe',timeout:180000,env:{...process.env,WRANGLER_SEND_METRICS:'false'}});
 step='open';db=openSource(file);
 step='postgres';pg=new PGlite();
 const {counts,...report}=await migrate(db,pg,'lumi_stage_rehearsal');
 const local=openSource('data/study.sqlite');
 try{
  const tables=src=>src.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT GLOB 'sqlite_*' AND name NOT GLOB '_cf_*' AND name NOT GLOB 'd1_*'").all().map(r=>r.name).sort();
  const a=tables(local),b=tables(db);
  const columns=(src,name)=>src.prepare('SELECT name,type,"notnull",pk,dflt_value FROM pragma_table_info(?) ORDER BY name').all(name);
  const changed=a.filter(n=>b.includes(n)&&JSON.stringify(columns(local,n))!==JSON.stringify(columns(db,n)));
  const reviewed=new Set();
  for(const {name,sql,tbl_name} of db.prepare("SELECT * FROM sqlite_schema WHERE type='trigger'").all()){
   for(const op of ['INSERT','UPDATE','DELETE']){
    const rule=tbl_name==='theme_revision'&&op==='UPDATE'&&name==='revision_theme_studio'?name:`revision_${tbl_name}_${op}`;
    const expected=`CREATE TRIGGER ${rule} AFTER ${op} ON ${tbl_name} BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END`;
    if(sql.replace(/\s+/g,' ').toLowerCase()===expected.toLowerCase())reviewed.add(name);
   }
  }
  const {manualObjects,...summary}=report;
  console.log('Schema only',summary);
  console.log({localOnly:a.filter(n=>!b.includes(n)),d1Only:b.filter(n=>!a.includes(n)),changed,
   revisionTriggers:reviewed.size,otherObjects:manualObjects.filter(o=>!reviewed.has(o.name)).map(o=>o.name),
   manualTotal:manualObjects.length});
  // This is a disposable, empty D1 schema. Never run these transformations on a data export.
  step='compatibility';
  if(db.location()!==null&&db.location()!==''||summary.rows!==0||changed.length||
     b.some(n=>!a.includes(n)&&n!=='app_revision')||
     manualObjects.some(o=>o.type!=='trigger'||!reviewed.has(o.name)))throw Error('Schema review required');
  for(const name of reviewed)db.exec('DROP TRIGGER '+q(name));
  db.exec('DROP TABLE IF EXISTS app_revision');
  for(const sql of profileSchema)db.exec(sql);
  db.exec(readFileSync(new URL('exchange.sql',import.meta.url),'utf8'));
  if(JSON.stringify(a)!==JSON.stringify(tables(db))||
    a.some(n=>JSON.stringify(columns(local,n))!==JSON.stringify(columns(db,n))))throw Error('Schema mismatch');
  const result=await migrate(db,pg,'lumi_stage_aligned');
  console.log({alignedTables:result.tables,triggers:result.triggers.length,backendReady:!!result.backendReady});
  if(!result.backendReady)throw Error('Incomplete rehearsal');
 }finally{local.close()}
}catch(e){
 const code=String(e.stderr||'').match(/code:\s*\d+/i)?.[0];
 console.error('Failed',step,code||e.code||e.status||e.name,e.routine||'',/^(Unsupported table|Mixed types in|Verification failed for|Missing parent of|Source integrity failure)/.test(e.message)?e.message:'');
 process.exitCode=1;
}finally{
 try{db?.close();await pg?.close()}finally{rmSync(dir,{recursive:true,force:true})}
}
