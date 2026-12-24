import {DatabaseSync,constants} from 'node:sqlite';
import {installTriggers} from './pg-triggers.mjs';
import {readFileSync} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';

export const q=name=>{
 if(!/^[a-zA-Z_][a-zA-Z0-9_]{0,62}$/.test(name))throw Error('Unsupported identifier');
 return '"'+name+'"';
};
export function openSource(file){
 if(!file)throw Error('Missing source file');
 if(!file.endsWith('.sql'))return new DatabaseSync(file,{readOnly:true});
 // Only use trusted D1 exports. Block attached files and external operations.
 const src=new DatabaseSync(':memory:');
 try{
  src.exec('PRAGMA foreign_keys=OFF;PRAGMA temp_store=MEMORY');
  src.setAuthorizer((op,name,arg)=>{
   if([constants.SQLITE_ATTACH,constants.SQLITE_DETACH,constants.SQLITE_CREATE_VTABLE].includes(op))return constants.SQLITE_DENY;
   if(op===constants.SQLITE_PRAGMA&&!['defer_foreign_keys','foreign_keys'].includes(name))return constants.SQLITE_DENY;
   if(op===constants.SQLITE_FUNCTION&&['load_extension','writefile','readfile'].includes(arg))return constants.SQLITE_DENY;
   return constants.SQLITE_OK;
  });
  src.exec(readFileSync(file,'utf8'));
  src.setAuthorizer(null);
  return src;
 }catch(e){src.close();throw e}
}
const list=cols=>cols.map(q).join(',');
const literal=s=>"'"+s.replaceAll("'","''")+"'";
function defaultSQL(value){
 if(value===null)return '';
 if(/^-?\d+(?:\.\d+)?$|^NULL$/i.test(value))return ' DEFAULT '+value;
 if(/^'(?:[^']|'')*'$/.test(value))return ' DEFAULT '+literal(value.slice(1,-1).replaceAll("''","'"));
 return null;
}
// Translate only the expression vocabulary used by Lumi. Never execute source DDL on the target.
function checkRules(sql,cols){
 const tokens=sql.match(/'(?:[^']|'')*'|"(?:[^"]|"")*"|--[^\n]*|\/\*[\s\S]*?\*\/|\w+|<>|!=|<=|>=|[^\s]/g)??[];
 const column=t=>cols.find(c=>c.name.toLowerCase()===t?.toLowerCase());
 const rules=[];
 let skipped=0;
 for(let i=0;i<tokens.length;i++){
  if(!/^check$/i.test(tokens[i])||tokens[i+1]!=='(')continue;
  let depth=1,ok=true;
  const parts=[];
  for(i+=2;i<tokens.length;i++){
   const t=tokens[i];
   if(t==='(')depth++;
   if(t===')'&&!--depth)break;
   const c=column(t);
   if(c)parts.push(q(c.name));
   else if(/^(?:AND|OR|IN|NOT|BETWEEN|IS|NULL|\d+|[(),=<>]|<>|!=|<=|>=)$/i.test(t))parts.push(t);
   else if(t.startsWith("'"))parts.push(literal(t.slice(1,-1).replaceAll("''","'")));
   else if(tokens[i+1]==='('&&column(tokens[i+2])&&tokens[i+3]===')'){
    const arg=column(tokens[i+2]);
    if(/^json_valid$/i.test(t)&&arg.pg==='text'){
     parts.push('('+q(arg.name)+'::json IS NOT NULL)');i+=3;
    }else if(/^typeof$/i.test(t)&&arg.pg==='bigint'&&tokens[i+4]==='='&&tokens[i+5]==="'integer'"){
     parts.push('('+q(arg.name)+' IS NOT NULL)');i+=5;
    }else ok=false;
   }else ok=false;
  }
  if(ok&&!depth)rules.push('CHECK ('+parts.join(' ')+')');
  else skipped++;
 }
 return {rules,skipped};
}
function fkAction(action){
 if(!['NO ACTION','RESTRICT','CASCADE','SET NULL','SET DEFAULT'].includes(action))throw Error('Unsupported foreign key action');
 return action;
}
const describe=(db,name)=>{
 const cols=db.prepare('SELECT * FROM pragma_table_xinfo(?) ORDER BY cid').all(name);
 const pk=cols.filter(c=>c.pk).sort((a,b)=>a.pk-b.pk).map(c=>c.name);
 if(!pk.length||cols.some(c=>c.hidden))throw Error('Unsupported table '+name);
 for(const c of cols){
  const types=db.prepare('SELECT DISTINCT typeof('+q(c.name)+') t FROM '+q(name)).all().map(row=>row.t).filter(t=>t!=='null');
  c.pg={INTEGER:'bigint',REAL:'double precision',TEXT:'text',BLOB:'bytea'}[c.type.toUpperCase()];
  if(c.pg==='bigint'&&(types.includes('real')||name==='course_timing'&&c.name==='testing_minutes'))c.pg='numeric';
  if(!c.pg||types.some(t=>!(c.pg==='bytea'?t==='blob':c.pg==='text'?t==='text':['real','integer'].includes(t))))throw Error('Mixed types in '+name+'.'+c.name);
 }
 const unique=[],manual=[],expressions=[],indexes=[];
 for(const idx of db.prepare('SELECT * FROM pragma_index_list(?) WHERE "unique"=0').all(name)){
  const keys=db.prepare('SELECT * FROM pragma_index_xinfo(?) WHERE "key"=1 ORDER BY seqno').all(idx.name);
  if(keys.some(k=>!k.name||k.coll!=='BINARY')){manual.push(idx.name);continue}
  let predicate='';
  if(idx.partial){
   const {sql}=db.prepare("SELECT sql FROM sqlite_schema WHERE type='index' AND name=?").get(idx.name);
   const match=/\)\s*WHERE\s+(\w+)\s*(IS\s+(?:NOT\s+)?NULL|=\s*'pending')\s*$/i.exec(sql);
   if(!match||!cols.some(c=>c.name===match[1])){manual.push(idx.name);continue}
   predicate=' WHERE '+q(match[1])+' '+match[2];
  }
  indexes.push(' ('+keys.map(k=>q(k.name)+(k.desc?' DESC':'')).join(',')+')'+predicate);
 }
 for(const idx of db.prepare('SELECT * FROM pragma_index_list(?) WHERE "unique"=1 AND origin<>\'pk\'').all(name)){
  const keys=db.prepare('SELECT * FROM pragma_index_xinfo(?) WHERE "key"=1 ORDER BY seqno').all(idx.name);
  if(idx.partial||keys.some(k=>!k.name)){manual.push(idx.name);continue}
  if(name==='ui_assets'&&keys.length===1&&keys[0].name==='url'){
   expressions.push('image');continue;
  }
  if(keys.some(k=>k.coll==='NOCASE')){
   expressions.push(keys.map(k=>k.coll==='NOCASE'?
    "translate("+q(k.name)+",'ABCDEFGHIJKLMNOPQRSTUVWXYZ','abcdefghijklmnopqrstuvwxyz')":q(k.name)).join(','));
  }
  if(keys.some(k=>!['BINARY','NOCASE'].includes(k.coll)))manual.push(idx.name);
  unique.push('UNIQUE ('+list(keys.map(k=>k.name))+')');
 }
 const refs=new Map();
 for(const row of db.prepare('SELECT * FROM pragma_foreign_key_list(?) ORDER BY id,seq').all(name)){
  if(!refs.has(row.id))refs.set(row.id,[]);
  refs.get(row.id).push(row);
 }
 const {sql}=db.prepare('SELECT sql FROM sqlite_schema WHERE type=\'table\' AND name=?').get(name);
 const checks=checkRules(sql,cols);
 let identity=null;
 if(pk.length===1&&cols.find(c=>c.pk).pg==='bigint'&&!db.prepare("SELECT 1 FROM pragma_index_list(?) WHERE origin='pk'").get(name)){
  const max=db.prepare('SELECT CAST(max('+q(pk[0])+') AS TEXT) AS n FROM '+q(name)).get().n;
  const seq=/\bAUTOINCREMENT\b/i.test(sql)?db.prepare('SELECT CAST(seq AS TEXT) AS n FROM sqlite_sequence WHERE name=?').get(name)?.n:null;
  const last=[0n,BigInt(max??0),BigInt(seq??0)].reduce((a,b)=>a>b?a:b);
  identity={column:pk[0],next:last+1n};
 }
 return {name,cols,pk,unique,manual,refs,expressions,checks,identity,indexes};
};
const hash=row=>createHash('sha256').update(JSON.stringify(row)).digest('hex');
function values(cols,row){
 return cols.map(c=>{
  const v=row[c.name];
  if(v===null)return null;
  if(c.pg==='bytea')return Buffer.from(v).toString('hex');
  if(c.pg==='double precision')return String(Number(v));
  return String(v);
 });
}
export async function migrate(db,pg,schema){
 if(!/^lumi_stage_[a-z0-9_]+$/.test(schema))throw Error('Use a new staging schema');
 const target=name=>q(schema)+'.'+q(name);
 db.exec('BEGIN');
 try{
  if(db.prepare('PRAGMA integrity_check').get().integrity_check!=='ok'||db.prepare('PRAGMA foreign_key_check').get())throw Error('Source integrity failure');
  const tables=db.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT GLOB 'sqlite_*' AND name NOT GLOB '_cf_*' AND name NOT GLOB 'd1_*' ORDER BY name").all().map(t=>describe(db,t.name));
  if(!['users','attempts'].every(n=>tables.some(t=>t.name===n)))throw Error('Not a Lumi source');
  const report={schema,tables:tables.length,rows:0,foreignKeys:0,manualIndexes:[],fractional:[],counts:{}};
  report.checks=0;report.defaults=0;report.identities=0;report.indexes=0;report.views=0;
  report.manualChecks=[];report.manualDefaults=[];
  report.manualObjects=db.prepare("SELECT type,name FROM sqlite_schema WHERE type IN ('trigger','view') ORDER BY type,name").all();
  await pg.query('BEGIN');
  try{
   await pg.query('SET LOCAL standard_conforming_strings = on');
   await pg.query('CREATE SCHEMA '+q(schema));
   await pg.query('REVOKE ALL ON SCHEMA '+q(schema)+' FROM PUBLIC');
   for(const {name,cols,pk,unique,manual,expressions,checks,identity,indexes} of tables){
    report.manualIndexes.push(...manual);
    if(checks.skipped)report.manualChecks.push({name,count:checks.skipped});
    report.checks+=checks.rules.length;
    const def=cols.map(c=>{
     let suffix=defaultSQL(c.dflt_value);
     if(identity?.column===c.name){
      suffix=' GENERATED BY DEFAULT AS IDENTITY (START WITH '+identity.next+')';
      report.identities++;
     }else if(suffix===null)report.manualDefaults.push(name+'.'+c.name);
     else if(suffix)report.defaults++;
     return q(c.name)+' '+c.pg+(c.notnull?' NOT NULL':'')+(suffix??'');
    });
    def.push(...checks.rules);
    for(const c of cols)if(c.pg==='numeric')report.fractional.push(name+'.'+c.name);
    await pg.query('CREATE TABLE '+target(name)+' ('+[...def,'PRIMARY KEY ('+list(pk)+')',...unique].join(',')+')');
    for(let expression of expressions){
     if(expression==='image'){
      // Inline image URLs can be larger than a PostgreSQL btree page.
      if((await pg.query('SHOW server_encoding')).rows[0].server_encoding!=='UTF8')throw Error('Expected UTF8');
      const fn=target('asset_digest');
      await pg.query("CREATE FUNCTION "+fn+"(text) RETURNS bytea LANGUAGE SQL IMMUTABLE STRICT SET search_path = pg_catalog AS $$ SELECT sha256(convert_to($1,'UTF8')) $$");
      expression=fn+'("url")';
     }
     await pg.query('CREATE UNIQUE INDEX ON '+target(name)+' ('+expression+')');
    }
    const query=db.prepare('SELECT * FROM '+q(name));
    query.setReadBigInts(true);
    const expected=[],actual=[];
    let batch=[];
    async function flush(){
     if(!batch.length)return;
     const params=[];
     const rows=batch.map(row=>'('+cols.map(c=>{
      const v=row[c.name];
      const value=typeof v==='bigint'?String(v):v instanceof Uint8Array?Buffer.from(v):v;
      return '$'+params.push(value);
     }).join(',')+')');
     await pg.query('INSERT INTO '+target(name)+' ('+list(cols.map(c=>c.name))+') VALUES '+rows.join(','),params);
     batch=[];
    }
    for(const row of query.iterate()){
     expected.push(hash(values(cols,row)));batch.push(row);
     if(batch.length===100)await flush();
    }
    await flush();
    if(expected.length){
     await pg.query('DECLARE lumi_readback CURSOR FOR SELECT * FROM '+target(name));
     for(;;){
      const {rows}=await pg.query('FETCH 100 FROM lumi_readback');
      for(const row of rows)actual.push(hash(values(cols,row)));
      if(rows.length<100)break;
     }
     await pg.query('CLOSE lumi_readback');
    }
    if(expected.length!==actual.length||hash(expected.sort())!==hash(actual.sort()))throw Error('Verification failed for '+name);
    report.counts[name]=expected.length;report.rows+=expected.length;
    for(const index of indexes){
     await pg.query('CREATE INDEX ON '+target(name)+index);
     report.indexes++;
    }
   }
   // Only translate the known scoring rule. A changed rule requires review.
   const view=db.prepare("SELECT sql FROM sqlite_schema WHERE type='view' AND name='attempt_points'").get();
   if(view?.sql.replace(/\s+/g,' ').trim()===`CREATE VIEW attempt_points AS SELECT id,user,correct * CASE WHEN correct=json_array_length(questions) THEN 20 ELSE 10 END AS points FROM attempts WHERE ended IS NOT NULL AND mode IN ('testing','mock')`){
    await pg.query(`CREATE VIEW ${target('attempt_points')} AS
     SELECT id,"user",correct * CASE WHEN correct=CASE WHEN json_typeof(questions::json)='array'
      THEN json_array_length(questions::json) WHEN questions IS NOT NULL THEN 0 END THEN 20 ELSE 10 END AS points
     FROM ${target('attempts')} WHERE ended IS NOT NULL AND mode IN ('testing','mock')`);
    const source=db.prepare('SELECT * FROM attempt_points ORDER BY id');
    source.setReadBigInts(true);
    const digest=r=>hash([r.id,r.user,r.points].map(v=>v===null?null:String(v)));
    const expected=source.iterate();
    try{
     await pg.query('DECLARE lumi_scores CURSOR FOR SELECT * FROM '+target('attempt_points')+' ORDER BY id');
     for(;;){
      const {rows}=await pg.query('FETCH 100 FROM lumi_scores');
      for(const row of rows){
       const next=expected.next();
       if(next.done||digest(next.value)!==digest(row))throw Error('Verification failed for attempt_points');
      }
      if(rows.length<100)break;
     }
     if(!expected.next().done)throw Error('Verification failed for attempt_points');
     await pg.query('CLOSE lumi_scores');
    }finally{expected.return()}
    report.manualObjects=report.manualObjects.filter(o=>o.type!=='view'||o.name!=='attempt_points');
    report.views++;
   }
   for(const t of tables)for(const group of t.refs.values()){
    const r=group[0];
    const ref=tables.find(x=>x.name.toLowerCase()===r.table.toLowerCase());
    if(!ref)throw Error('Missing parent of '+t.name);
    const keys=group.map((col,i)=>col.to??ref.pk[i]);
    await pg.query('ALTER TABLE '+target(t.name)+' ADD FOREIGN KEY ('+list(group.map(c=>c.from))+') REFERENCES '+target(ref.name)+' ('+list(keys)+') ON DELETE '+fkAction(r.on_delete)+' ON UPDATE '+fkAction(r.on_update));
    report.foreignKeys++;
   }
   await installTriggers(db,pg,q(schema),report);
   if(report.triggers.length===9&&report.views===1&&
      ![report.manualObjects,report.manualChecks,report.manualDefaults,report.manualIndexes].some(a=>a.length)){
    const versions=target('_lumi_versions');
    await pg.query('CREATE TABLE '+versions+' (name text PRIMARY KEY, rev bigint NOT NULL DEFAULT 0)');
    await pg.query('INSERT INTO '+versions+'(name) SELECT unnest($1::text[])',[tables.map(t=>t.name)]);
    await pg.query(`CREATE FUNCTION ${target('_lumi_changed')}() RETURNS trigger LANGUAGE plpgsql
     SET search_path=pg_catalog AS $$ BEGIN
      UPDATE ${versions} SET rev=rev+1 WHERE name=TG_TABLE_NAME;
      RETURN NULL;
     END; $$`);
    for(const t of tables)await pg.query(`CREATE TRIGGER lumi_version AFTER INSERT OR DELETE OR UPDATE OR TRUNCATE ON ${target(t.name)}
     FOR EACH STATEMENT EXECUTE FUNCTION ${target('_lumi_changed')}()`);
    report.backendReady=true;
   }
   await pg.query('COMMIT');
   return report;
  }catch(e){await pg.query('ROLLBACK');throw e}
 }finally{db.exec('ROLLBACK')}
}
if(import.meta.main){
 const [file,mode='test']=process.argv.slice(2);
 let db,pg;
 try{
  db=openSource(file);
  if(mode==='test'){
   const {PGlite}=await import('@electric-sql/pglite');
   pg=new PGlite();
  }else if(mode==='stage'&&process.env.LUMI_PG_STAGE_URL){
   const {Client}=await import('pg');
   const url=new URL(process.env.LUMI_PG_STAGE_URL);
   if(!['postgres:','postgresql:'].includes(url.protocol)||url.search||url.hash)throw Error('Invalid staging URL');
   pg=new Client({connectionString:url.href,ssl:{rejectUnauthorized:true},connectionTimeoutMillis:10000});
   await pg.connect();
  }else throw Error('Unknown destination');
  const {counts,...report}=await migrate(db,pg,'lumi_stage_'+randomUUID().replaceAll('-',''));
  console.log({mode,...report,users:counts.users,attempts:counts.attempts});
 }catch(e){
  console.error('Migration failed',e.code||e.name,/^(Unsupported table|Mixed types in|Verification failed for|Missing parent of|Source integrity failure)/.test(e.message)?e.message:'');
  process.exitCode=1;
 }finally{db?.close();if(pg?.close)await pg.close();else await pg?.end()}
}
