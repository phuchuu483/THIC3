import {petSeed} from '../pixel-pets.mjs';
import {profileTables,profileSchema,rewardPeriodIndex} from '../profiles.mjs';
import initSQLite from 'sql.js/dist/sql-wasm-browser.js';
import wasm from 'sql.js/dist/sql-wasm-browser.wasm';

const tables = ['users',...Object.keys(profileTables).filter(t=>!t.startsWith('club_')||t==='club_rooms'||t==='club_people'),'admin_devices','admin_exam_alerts','exam_mail','point_balance','coin_balance','rank_points','rank_coins','Streak','streak_adjustments','shop_products','achievements','achievement_bonuses','student_rewards','reward_actions','user_notices','notice_history','majors','major_banners','courses','course_logos','course_timing','questions','sessions','grants','attempts','training_bookmarks','training_notes','mistakes','calendar_notes',
 'ui_templates','ui_theme_packs','ui_assets','theme_art','theme_choices','theme_revision','major_ui_configs','major_ui_config_versions','subject_ui_configs','subject_ui_config_versions','chat_messages','chat_unread','gift_codes','gift_options','gift_claims','gift_tickets','course_id_watermark','question_id_watermark','user_id_watermark'];
const revisionSQL = 'SELECT revision FROM app_revision WHERE id=1';
let sqlite;
let idle;

let schemaReady=false;
export async function ensureProfiles(remote) {
 if(!schemaReady){
  const setup=[...profileSchema,rewardPeriodIndex,petSeed];
  for(const table of Object.keys(profileTables))for(const op of ['INSERT','UPDATE','DELETE']){
   setup.push('CREATE TRIGGER IF NOT EXISTS revision_'+table+'_'+op+' AFTER '+op+' ON '+table+
    ' BEGIN UPDATE app_revision SET revision=revision+1 WHERE id=1; END');
  }
  await remote.batch(setup.map(sql=>remote.prepare(sql)));
  schemaReady=true;
 }
}
async function loadDatabase(remote) {
 await ensureProfiles(remote);
 // Emscripten reads self.location.href to resolve assets in a browser worker.
 // Pages supplies the compiled WASM directly and has no WorkerLocation.
 globalThis.location ??= new URL('https://localhost/');
 const SQL = await (sqlite ??= initSQLite({
  instantiateWasm(imports, ready) { const instance = new WebAssembly.Instance(wasm, imports); ready(instance); return instance.exports; }
 }));
 const local = new SQL.Database();
 try {
  const names = tables.map(()=>'?').join(',');
  const snapshot = await remote.batch([
   remote.prepare(revisionSQL),
   remote.prepare('SELECT sql FROM sqlite_schema WHERE type IN (\'table\',\'index\') AND tbl_name IN ('+names+') AND sql IS NOT NULL ORDER BY type DESC').bind(...tables),
   ...tables.map(table=>remote.prepare('SELECT * FROM '+table)),
   remote.prepare("SELECT sql FROM sqlite_schema WHERE (type='view' AND name='attempt_points') OR (type='trigger' AND name IN ('wallet_new_user','wallet_exam_points','wallet_streak','wallet_transaction')) ORDER BY type DESC")
  ]);
  // Import the in-memory copy as one transaction instead of committing each row.
  local.run('BEGIN');
  for (const row of snapshot[1].results) local.run(row.sql);
  tables.forEach((table,i)=>{
   const rows = snapshot[2+i].results;
   if (!rows.length) return;
   const keys = Object.keys(rows[0]);
   const insert = local.prepare('INSERT INTO '+table+' ('+keys.join(',')+') VALUES ('+keys.map(()=>'?').join(',')+')');
   try { for (const row of rows) insert.run(keys.map(key=>row[key])); }
   finally { insert.free(); }
  });
  for (const row of snapshot.at(-1).results) local.run(row.sql);
  local.run('COMMIT');
  local.run('PRAGMA foreign_keys=ON');
  return {local, revision:snapshot[0].results[0].revision};
 } catch (error) { local.close(); throw error; }
}

// Each request exclusively borrows one SQLite snapshot. The guard and all mutations
// commit together on D1, so concurrent requests cannot overwrite newer changes.
export async function withDatabase(remote, action, {expectWrite=false}={}) {
 for (let attempt=0; attempt<4; attempt++) {
  let entry=idle;
  idle=null;
  try {
   // A new attempt normally writes. Its atomic commit already checks the revision.
   const checkOnReturn=Boolean(entry && expectWrite);
   if (entry && !checkOnReturn && entry.revision !== (await remote.prepare(revisionSQL).first()).revision) {
    entry.local.close();
    entry=null;
   }
   entry ??= await loadDatabase(remote);
   const {local}=entry;
   const writes=[];
   function query(sql,...args) {
    const stmt=local.prepare(sql);
    try {
     stmt.bind(args);
     const rows=[];
     while(stmt.step()) rows.push(stmt.getAsObject());
     return rows;
    } finally { stmt.free(); }
   }
   function run(sql,...args) {
    local.run(sql,args);
    writes.push(remote.prepare(sql).bind(...args));
    return query('SELECT changes() AS changes,last_insert_rowid() AS lastInsertRowid')[0];
   }
   let result;
   // Sync receipts live only in D1. Commit them atomically with the guarded wallet writes.
   const remoteWrite=(sql,...args)=>writes.push(remote.prepare(sql).bind(...args));
   try { result=await action({query, get:(sql,...args)=>query(sql,...args)[0], run, remoteWrite, transact:callback=>callback()}); }
   catch (error) {
    if (checkOnReturn && attempt<3 && entry.revision!==(await remote.prepare(revisionSQL).first()).revision) continue;
    throw error;
   }
   if (writes.length) {
    const guard=remote.prepare('UPDATE app_revision SET revision=CASE WHEN revision=? THEN revision ELSE -1 END WHERE id=1').bind(entry.revision);
    let committed;
    try { committed=await remote.batch([guard,...writes,remote.prepare(revisionSQL)]); }
    catch (error) {
     if (String(error).includes('revision_conflict') && attempt<3) continue;
     throw error;
    }
    entry.revision=committed.at(-1).results[0].revision;
   } else if (checkOnReturn && entry.revision!==(await remote.prepare(revisionSQL).first()).revision) continue;
   idle?.local.close();
   idle=entry;
   entry=null;
   return result;
  } finally { entry?.local.close(); }
 }
 throw new Error('Database changed during all retries');
}
