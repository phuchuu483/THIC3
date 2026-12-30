const id = s => '"' + s.replaceAll('"','""') + '"';
const schemaSQL = `SELECT type,name,sql FROM sqlite_schema WHERE sql IS NOT NULL
 AND tbl_name NOT GLOB '_cf_*' AND (name NOT GLOB 'sqlite_*' OR name='sqlite_sequence')
 ORDER BY rowid`;

export async function snapshot(db) {
 const {results:schema} = await db.prepare(schemaSQL).all();
 const tables = schema.filter(o=>o.type==='table').map(o=>o.name);
 if(!tables.length || schema.some(o=>/CREATE\s+VIRTUAL/i.test(o.sql))) throw Error('schema');
 const [check,...data] = await db.batch([db.prepare(schemaSQL), ...tables.map(t=>db.prepare('SELECT * FROM '+id(t)))]);
 if(JSON.stringify(check.results)!==JSON.stringify(schema) || data.length!==tables.length ||
    data.some(d=>!d.success || !Array.isArray(d.results))) throw Error('snapshot');
 const rows=data.map(d=>d.results);
 for(const table of rows) for(const row of table) for(const v of Object.values(row))
  if(typeof v==='number' && (!Number.isFinite(v) || (Number.isInteger(v)&&!Number.isSafeInteger(v)))) throw Error('precision');
 return {schema,rows};
}

// Only restore in a fresh isolated database. Create triggers after loading all rows.
export function restore(SQL,{schema,rows}) {
 const local=new SQL.Database();
 try {
  local.run('PRAGMA foreign_keys=OFF; BEGIN');
  const tables=schema.filter(s=>s.type==='table');
  if(rows.length!==tables.length) throw Error('tables');
  for(const t of tables) if(t.name!=='sqlite_sequence') local.run(t.sql);
  tables.forEach(({name},i)=>{
   if(name==='sqlite_sequence') return;
   const fields=local.exec('PRAGMA table_info('+id(name)+')')[0].values.map(c=>c[1]);
   const stmt=local.prepare('INSERT INTO '+id(name)+' ('+fields.map(id)+') VALUES ('+fields.map(()=>'?')+')');
   try {
    for(const row of rows[i]) stmt.run(fields.map(f=>Array.isArray(row[f])?new Uint8Array(row[f]):row[f]));
   } finally {stmt.free()}
   if(local.exec('SELECT count(*) FROM '+id(name))[0].values[0][0]!==rows[i].length) throw Error('rows');
  });
  const seq=tables.findIndex(t=>t.name==='sqlite_sequence');
  if(seq>=0){
   local.run('DELETE FROM sqlite_sequence');
   for(const r of rows[seq]) local.run('INSERT INTO sqlite_sequence VALUES(?,?)',[r.name,r.seq]);
  }
  for(const t of schema) if(t.type!=='table') local.run(t.sql);
  local.run('COMMIT');
  if(local.exec('PRAGMA integrity_check')[0].values[0][0]!=='ok'||local.exec('PRAGMA foreign_key_check').length) throw Error('integrity');
  return local.export();
 } finally {local.close()}
}

const header=new TextEncoder().encode('LUMID101');
async function cipher(key,iv){
 return {key:await crypto.subtle.importKey('raw',key,'AES-GCM',false,['encrypt','decrypt']),
  params:{name:'AES-GCM',iv,additionalData:header}};
}
export async function seal(key,data){
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const c=await cipher(key,iv);
 const input=new Blob([JSON.stringify(data)]).stream().pipeThrough(new CompressionStream('gzip'));
 const body=await crypto.subtle.encrypt(c.params,c.key,await new Response(input).arrayBuffer());
 return new Blob([header,iv,body]).arrayBuffer();
}
export async function unseal(key,file){
 const b=new Uint8Array(file);
 if(header.some((v,i)=>v!==b[i])) throw Error('format');
 const c=await cipher(key,b.slice(8,20));
 const plain=await crypto.subtle.decrypt(c.params,c.key,b.slice(20));
 return new Response(new Blob([plain]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
}
export function policy(time,manual=false){
 const d=new Date(time+7*3600000);
 const daily=d.getUTCHours()===17;
 const month=daily && new Date(+d+86400000).getUTCDate()===1;
 const kind=manual?'manual':month?'month':daily?'day':'6h';
 const expires=new Date(time);
 if(kind==='month') expires.setUTCMonth(expires.getUTCMonth()+12);
 else expires.setUTCDate(expires.getUTCDate()+(kind==='6h'?7:30));
 return {kind,expires:+expires,verify:manual || (daily && d.getUTCDay()===0)};
}
