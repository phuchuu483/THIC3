import {DatabaseSync} from 'node:sqlite';
import {q} from './postgres.mjs';

// The synchronous Lumi API evaluates its SQLite dialect in a disposable memory
// workspace. Only top-level row mutations go to PostgreSQL. Both engines execute
// their own triggers, so the application sees rewards within the current request.
function workspace(template){
 const db=new DatabaseSync(':memory:');
 try{
  db.function('search_text',{deterministic:true},v=>v.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replaceAll('đ','d'));
  const ddl=template.prepare("SELECT type,name,sql FROM sqlite_schema WHERE sql IS NOT NULL AND name NOT GLOB 'sqlite_*' ORDER BY CASE type WHEN 'table' THEN 1 WHEN 'index' THEN 2 WHEN 'view' THEN 3 ELSE 4 END").all();
  db.exec(`CREATE TEMP TABLE _guard(depth INTEGER,loading INTEGER);
   INSERT INTO _guard VALUES(0,0);
   CREATE TEMP TABLE _ops(t TEXT,op TEXT,prior TEXT,data TEXT);`);
  for(const {type,sql} of ddl){
   if(type!=='trigger'){db.exec(sql);continue}
   if(!/^CREATE TRIGGER /i.test(sql)||! /\bBEGIN\b/i.test(sql)||! /\bEND\s*$/i.test(sql))throw Error('Unknown trigger format');
   const condition='(SELECT loading FROM _guard)=0';
   const gated=/\bWHEN\b/i.test(sql)?
    sql.replace(/\bWHEN\b([\s\S]*?)\bBEGIN\b/i,(_,expr)=>'WHEN '+condition+' AND ('+expr+') BEGIN'):
    sql.replace(/\bBEGIN\b/i,'WHEN '+condition+' BEGIN');
   db.exec(gated.replace(/^CREATE TRIGGER /i,'CREATE TEMP TRIGGER ')
    .replace(/\bBEGIN\b/i,'BEGIN UPDATE _guard SET depth=depth+1;')
    .replace(/\bEND\s*$/i,'UPDATE _guard SET depth=depth-1; END'));
  }
  const tables=new Map();
  for(const {name} of ddl.filter(d=>d.type==='table')){
   const cols=db.prepare('SELECT * FROM pragma_table_info(?) ORDER BY cid').all(name);
   const keys=cols.filter(c=>c.pk).sort((a,b)=>a.pk-b.pk).map(c=>c.name);
   const names=cols.map(c=>c.name);
   const insert=db.prepare('INSERT INTO '+q(name)+' VALUES('+cols.map(()=>'?').join(',')+')');
   tables.set(name,{keys,names,insert,auto:/\bAUTOINCREMENT\b/i.test(ddl.find(d=>d.name===name).sql)});
   for(const op of ['INSERT','UPDATE','DELETE']){
    const old=op==='INSERT'?'NULL':'json_array('+keys.map(k=>'OLD.'+q(k)).join(',')+')';
    const data=op==='DELETE'?'NULL':'json_array('+names.map(k=>'NEW.'+q(k)).join(',')+')';
    db.exec(`CREATE TEMP TRIGGER ${q('track_'+op+'_'+name)} AFTER ${op} ON ${q(name)}
     WHEN (SELECT depth FROM _guard)=0 BEGIN INSERT INTO _ops VALUES('${name}','${op}',${old},${data}); END`);
   }
  }
  return {db,tables};
 }catch(e){db.close();throw e}
}

function scalar(v){
 if(typeof v==='bigint'||typeof v==='number'&&Number.isInteger(v)){
  if(!Number.isSafeInteger(Number(v)))throw Error('Unsafe integer in compatibility workspace');
  return Number(v);
 }
 return v;
}
const decode=s=>JSON.parse(s,(k,v,ctx)=>typeof v==='number'&&/^-?\d+$/.test(ctx.source)?ctx.source:v);

export function postgresBackend(pg,schema,template){
 if(!/^lumi_stage_[a-z0-9_]+$/.test(schema))throw Error('Expected isolated staging schema');
 const target=t=>q(schema)+'.'+q(t);
 let cache,tail=Promise.resolve(),closed=false;
 function reset(){cache?.db.close();cache=null}
 async function refresh(){
  const {rows}=await pg.query('SELECT name,rev FROM '+target('_lumi_versions')+' ORDER BY name FOR UPDATE');
  if(!cache){
   cache=workspace(template);
   cache.ids=new Map((await pg.query("SELECT table_name,column_name FROM information_schema.columns WHERE table_schema=$1 AND is_identity='YES'",[schema])).rows.map(r=>[r.table_name,r.column_name]));
   if(pg.connection)cache.types=new Map((await pg.query("SELECT table_name,column_name,udt_name FROM information_schema.columns WHERE table_schema=$1",[schema])).rows.map(r=>{
    if(!['int8','text','numeric','float8','bytea'].includes(r.udt_name))throw Error('Unexpected data type');
    return [r.table_name+'.'+r.column_name,r.udt_name];
   }));
  }
  const {db,tables}=cache;
  if(rows.length!==tables.size||rows.some(r=>!tables.has(r.name)))throw Error('Incompatible Lumi schema');
  const changed=rows.filter(r=>tables.get(r.name).rev!==String(r.rev));
  if(!changed.length)return;
  db.exec('PRAGMA foreign_keys=OFF;BEGIN;UPDATE _guard SET depth=1,loading=1');
  // For small relations use one network round trip per group. Retain cursors for large tables.
  const prefetched=new Map();
  if(pg.connection){
   const {rows:small}=await pg.query('SELECT relname FROM pg_class WHERE relnamespace=$1::regnamespace AND relname=ANY($2::text[]) AND pg_total_relation_size(oid)<1048576',[schema,changed.map(r=>r.name)]);
   const names=small.map(r=>r.relname);
   for(let i=0;i<names.length;i+=12){
    const group=names.slice(i,i+12);
    const data=await pg.query(group.map(t=>'SELECT '+tables.get(t).names.map(q).join(',')+' FROM '+target(t)).join(';'));
    for(const [j,t] of group.entries())prefetched.set(t,(Array.isArray(data)?data[j]:data).rows);
   }
  }
  for(const {name,rev} of changed){
   const table=tables.get(name);
   db.exec('DELETE FROM '+q(name));
   const put=row=>table.insert.run(...table.names.map(k=>scalar(row[k])));
   if(prefetched.has(name))prefetched.get(name).forEach(put);
   else{
    await pg.query('DECLARE lumi_rows CURSOR FOR SELECT '+table.names.map(q).join(',')+' FROM '+target(name));
    for(;;){
     const batch=await pg.query('FETCH 100 FROM lumi_rows');
     batch.rows.forEach(put);
     if(batch.rows.length<100)break;
    }
    await pg.query('CLOSE lumi_rows');
   }
   if(table.auto){
    const {rows:[{mark}]}=await pg.query(`SELECT greatest(s.seqstart-1,coalesce(pg_sequence_last_value(s.seqrelid),0))::text AS mark
     FROM pg_sequence s WHERE s.seqrelid=pg_get_serial_sequence($1,$2)::regclass`,[target(name),table.keys[0]]);
    db.prepare('UPDATE sqlite_sequence SET seq=max(seq,?) WHERE name=?').run(scalar(BigInt(mark)),name);
    db.prepare('INSERT INTO sqlite_sequence(name,seq) SELECT ?,? WHERE NOT EXISTS(SELECT 1 FROM sqlite_sequence WHERE name=?)').run(name,scalar(BigInt(mark)),name);
   }
   table.rev=String(rev);
  }
  db.exec('UPDATE _guard SET depth=0,loading=0;COMMIT;PRAGMA foreign_keys=ON;PRAGMA recursive_triggers=ON');
  if(db.prepare('PRAGMA foreign_key_check').get())throw Error('Invalid staging references');
 }
 async function flush(){
  const {db,tables,ids}=cache;
  const added=new Map(),writes=new Map();
  const batch=[];
  for(const {t,op,prior,data} of db.prepare('SELECT * FROM _ops ORDER BY rowid').iterate()){
   const {keys,names}=tables.get(t);
   const args=data?decode(data):[];
   const params=args.map((_,i)=>'$'+(i+1));
   const before=prior?decode(prior):[];
   const where=keys.map((k,i)=>q(k)+'=$'+(args.length+i+1)).join(' AND ');
   const sql=op==='INSERT'?'INSERT INTO '+target(t)+' ('+names.map(q).join(',')+') VALUES ('+params.join(',')+')':
    op==='UPDATE'?'UPDATE '+target(t)+' SET '+names.map((k,i)=>q(k)+'='+params[i]).join(',')+' WHERE '+where:
    'DELETE FROM '+target(t)+' WHERE '+where;
   if(pg.connection){
    // The command text is generated solely from the validated schema. All
    // values (including JSON, quotes and exact integers) stay in parameters.
    const order=(data?names:[]).concat(prior?keys:[]);
    batch.push({sql:sql.replace(/\$(\d+)/g,(_,i)=>'($1->>'+(i-1)+')::'+cache.types.get(t+'.'+order[i-1])),args:args.concat(before)});
   }else{
    const result=await pg.query(sql,args.concat(before));
    if(result.rowCount!==1&&result.affectedRows!==1)throw Error('Postgres write mismatch: '+t);
   }
   writes.set(t,(writes.get(t)??0)+1);
   if(op==='INSERT'&&ids.has(t)){
    const id=BigInt(args[names.indexOf(ids.get(t))]);
    if(id>(added.get(t)??0n))added.set(t,id);
   }
  }
  if(batch.length){
   if(!cache.batchReady){
    await pg.query(`CREATE OR REPLACE FUNCTION pg_temp.lumi_batch(ops jsonb) RETURNS void
     LANGUAGE plpgsql SECURITY INVOKER AS $$
     DECLARE op jsonb; stmt text; n bigint;
     BEGIN
      FOR op IN SELECT value FROM jsonb_array_elements(ops) LOOP
       stmt:=op->>'sql';
       EXECUTE stmt USING op->'args';
       GET DIAGNOSTICS n=ROW_COUNT;
       IF n<>1 THEN RAISE EXCEPTION 'Lumi write mismatch'; END IF;
      END LOOP;
     END; $$`);
    cache.batchReady=true;
   }
   await pg.query('SELECT pg_temp.lumi_batch($1::jsonb)',[JSON.stringify(batch)]);
  }
  if(pg.connection&&added.size){
   await pg.query(`WITH seqs AS (SELECT pg_get_serial_sequence(tbl,col)::regclass AS seq,val
    FROM unnest($1::text[],$2::text[],$3::bigint[]) AS a(tbl,col,val))
    SELECT setval(seq,val,true) FROM seqs WHERE val>coalesce(pg_sequence_last_value(seq),0)`,
    [[...added.keys()].map(target),[...added.keys()].map(t=>ids.get(t)),[...added.values()].map(String)]);
  }else for(const [t,id] of added){
   // Preserve higher sequence watermarks even when the last row was removed.
   const {rows}=await pg.query('SELECT pg_get_serial_sequence($1,$2) AS seq',[target(t),ids.get(t)]);
   const seq=rows[0].seq;
   const next=await pg.query('SELECT pg_sequence_last_value($1::regclass)::text AS last',[seq]);
   if(BigInt(next.rows[0].last??0)<id)await pg.query('SELECT setval($1::regclass,$2::bigint,true)',[seq,String(id)]);
  }
  // Reuse directly updated rows. Tables touched by native triggers have
  // extra revisions and will be refreshed on the next request.
  for(const [name,n] of writes){
   const table=tables.get(name);
   table.rev=String(BigInt(table.rev)+BigInt(n));
  }
  db.exec('DELETE FROM _ops');
 }
 async function execute(action){
  await pg.query('BEGIN');
  if(cache&&cache.generation!==pg.generation)reset();
  let writing=false;
  try{
   await pg.query("SET LOCAL lock_timeout='5s'");
   await refresh();
   cache.generation=pg.generation;
   const value=await action(cache.db);
   if(cache.db.isTransaction)throw Error('Unclosed request transaction');
   writing=true;
   await flush();
   writing=false;
   await pg.query('COMMIT');
   return value;
  }catch(e){
   reset();
   await pg.query('ROLLBACK');
   // Never replay after connection loss or an ambiguous COMMIT.
   if(writing&&/^23[0-9A-Z]{3}$/.test(e.code))e.constraintRolledBack=true;
   throw e;
  }
 }
 return {
  run(action){
   if(closed)throw Error('Closed backend');
   const task=tail.then(()=>execute(action));
   tail=task.catch(()=>{});
   return task;
  },
  async close(){closed=true;await tail;reset()}
 };
}
