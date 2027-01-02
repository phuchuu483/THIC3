import {checks,classify} from './exchange.mjs';
import {ensure,digest} from './wallet-sync.mjs';
import {choiceCount} from '../answer-code.mjs';

const columns='user,course,mode,started,lesson,signature,deadline,questions,answers,marks,position';
const header=columns.replace('questions,','');
const key=a=>[a.user,a.course,a.mode,a.started];
const progress=a=>[a.answers,a.marks,a.position];
const where='user=? AND course=? AND mode=? AND started=?';
const live=` FROM attempts a JOIN users u ON a.user=u.id JOIN courses c ON a.course=c.id
 JOIN grants g ON g.user=u.id AND g.course=c.id
 WHERE a.mode IN ('training','testing') AND a.ended IS NULL AND u.active=1 AND u.role='user' AND c.active=1 AND NOT EXISTS (SELECT 1 FROM majors WHERE id=c.major AND active=0) AND (a.deadline IS NULL OR a.deadline>?)`;
const selectHeader='SELECT '+header.split(',').map(n=>'a.'+n).join(',')+',u.username,u.created,c.name courseName';
const lookup='SELECT '+columns+',ended,id FROM attempts WHERE '+where;
const insert='INSERT INTO attempts('+columns+') VALUES('+columns.split(',').map(()=>'?').join(',')+')';
const update='UPDATE attempts SET answers=?,marks=?,position=? WHERE id=? AND ended IS NULL';
const values=a=>columns.split(',').map(n=>a[n]);
const same=(a,b)=>a.signature===b.signature&&a.lesson===b.lesson&&a.deadline===b.deadline&&a.questions===b.questions;

function verify(db,a){
 ensure(['training','testing'].includes(a.mode)&&Number.isSafeInteger(a.started)&&a.started<=Date.now()+300000);
 ensure(a.mode==='training'?a.deadline===null:Number.isSafeInteger(a.deadline)&&a.deadline>Date.now());
 const qs=JSON.parse(a.questions),answers=JSON.parse(a.answers),marks=JSON.parse(a.marks);
 const index=i=>Number.isSafeInteger(i)&&i>=0&&i<qs.length;
 ensure(Array.isArray(qs)&&qs.length&&index(a.position)&&Array.isArray(marks)&&marks.every(index));
 ensure(Array.isArray(answers)&&answers.length===qs.length&&answers.every((v,i)=>v===null||Number.isSafeInteger(v)&&v>=0&&v<choiceCount(qs[i])));
 const [person,questions]=checks(a);
 const account=db.get(...person);
 ensure(account&&classify(a,{...account,existing:0},db.query(...questions))==='accepted');
}
export async function draftsCloud(remote,data,withDatabase){
 if(data.action==='list'){
  const rows=await remote.prepare(selectHeader+live+' ORDER BY a.id').bind(Date.now()).all();
  return {rows:rows.results};
 }
 ensure(data.action==='save'||data.action==='read');
 const a=data.row;
 return withDatabase(remote,db=>{
  const row=db.get(lookup,...key(a));
  if(row?.ended!=null)return {closed:true};
  if(data.action==='read'){
   if(!row)return {closed:true};
   verify(db,{...a,...row});
   return {row};
  }
  verify(db,a);
  if(row){
   ensure(same(a,row));
   if(digest(progress(row))!==data.previous)return {changed:true};
   db.run(update,...progress(a),row.id);
  }else{
   ensure(!data.previous&&!db.get('SELECT 1 FROM attempts WHERE user=? AND course=? AND mode=? AND lesson IS ? AND ended IS NULL',a.user,a.course,a.mode,a.lesson));
   db.run(insert,...values(a));
  }
  return {ok:true};
 });
}

// Merge only changes made since the last shared snapshot. Never replace a newer
// answer from the other device with a stale copy of the entire question list.
function merge(base,school,home){
 const [answers,marks,position]=base;
 const old=JSON.parse(answers),left=JSON.parse(school.answers),right=JSON.parse(home.answers);
 ensure(old.length===left.length&&old.length===right.length);
 const combined=old.map((v,i)=>{
  if(left[i]===v)return right[i];
  if(right[i]===v||left[i]===right[i])return left[i];
  // Two different edits to the same answer require reconciliation.
  ensure(false);
 });
 const flags=[marks,school.marks,home.marks].map(s=>new Set(JSON.parse(s)));
 const marked=old.map((_,i)=>i).filter(i=>flags[0].has(i)===flags[1].has(i)?flags[2].has(i):flags[1].has(i));
 return [JSON.stringify(combined),JSON.stringify(marked),school.position===position?home.position:school.position];
}

function ensureDrafts(db){
 db.exec(`CREATE TABLE IF NOT EXISTS lumi_drafts(attempt INTEGER PRIMARY KEY REFERENCES attempts(id) ON DELETE CASCADE,
  baseline TEXT NOT NULL, conflict INTEGER NOT NULL DEFAULT 0)`);
}

// Seed from the trusted teacher database, never from a student-provided exam.
export async function prepareDraft(db,send,owner,id){
 ensureDrafts(db);
 const row=db.prepare('SELECT '+columns.split(',').map(n=>'a.'+n).join(',')+',u.username,u.created,c.name courseName'+live+
  ' AND a.id=? AND a.user=? AND EXISTS(SELECT 1 FROM lumi_mirrors WHERE owner=a.user)').get(Date.now(),id,owner);
 ensure(row);
 const read=()=>send({action:'read',row});
 let remote=await read();
 if(!remote.row){
  ensure(!db.prepare('SELECT 1 FROM lumi_drafts WHERE attempt=?').get(id));
  ensure((await send({action:'save',row,previous:null})).ok);
  remote=await read();
 }
 const other=remote.row;
 ensure(other&&same(row,other)&&Number.isSafeInteger(other.id));
 if(digest(progress(row))===digest(progress(other)))
  db.prepare('INSERT OR IGNORE INTO lumi_drafts(attempt,baseline) VALUES(?,?)').run(id,JSON.stringify(progress(row)));
 else ensure(db.prepare('SELECT 1 FROM lumi_drafts WHERE attempt=? AND conflict=0').get(id));
 return {remote:other.id,started:row.started};
}

export async function syncDrafts(db,send){
 ensureDrafts(db);
 db.exec('DELETE FROM lumi_drafts WHERE attempt IN(SELECT id FROM attempts WHERE ended IS NOT NULL)');
 const {rows}=await send({action:'list'});
 ensure(Array.isArray(rows));
 const read={get:(sql,...args)=>db.prepare(sql).get(...args),query:(sql,...args)=>db.prepare(sql).all(...args)};
 const remote=new Map(rows.map(a=>[JSON.stringify(key(a)),a]));
 const local=read.query(selectHeader+live+' AND EXISTS(SELECT 1 FROM lumi_mirrors WHERE owner=a.user)',Date.now());
 const record=db.prepare('INSERT OR REPLACE INTO lumi_drafts(attempt,baseline,conflict) VALUES(?,?,?)');
 let changes=0,conflicts=0;
 for(const a of [...local,...rows.filter(r=>!read.get(lookup,...key(r)))]){
  const home=remote.get(JSON.stringify(key(a)));
  const here=read.get(lookup,...key(a));
  if(here?.ended!=null||!read.get('SELECT 1 FROM lumi_mirrors WHERE owner=?',a.user))continue;
  const saved=here&&read.get('SELECT baseline,conflict FROM lumi_drafts WHERE attempt=?',here.id);
  try{
   if(!here){
    const result=await send({action:'read',row:a});
    if(result.closed)continue;
    const next={...a,...result.row};
    ensure(digest(key(next))===digest(key(a)));
    verify(read,next);
    if(read.get('SELECT 1 FROM attempts WHERE user=? AND course=? AND mode=? AND (started=? OR (ended IS NULL AND lesson IS ?))',a.user,a.course,a.mode,a.started,a.lesson))continue;
    const id=db.prepare(insert).run(...values(next)).lastInsertRowid;
    record.run(id,JSON.stringify(progress(next)),0);changes++;continue;
   }
   if(home)ensure(home.username===a.username&&home.created===a.created&&home.signature===a.signature&&home.deadline===a.deadline);
   const school={...a,...here};
   if(!home&&saved)continue; // May have been submitted remotely. Never reopen.
   if(home&&!saved){
    const result=await send({action:'read',row:a});
    ensure(result.row&&same(here,result.row)&&digest(progress(here))===digest(progress(result.row)));
   }
   const merged=home&&saved?merge(JSON.parse(saved.baseline),school,home):progress(school);
   const baseline=JSON.stringify(merged);
   if(!home||baseline!==JSON.stringify(progress(home))){
    const [answers,marks,position]=merged;
    const result=await send({action:'save',row:{...school,answers,marks,position},previous:home?digest(progress(home)):null});
    if(!result.ok)continue;
    changes++;
   }
   const current=read.get(lookup,...key(a));
   if(!current||current.ended!==null||!same(current,here))continue;
   if(baseline!==JSON.stringify(progress(here))){
    if(digest(progress(current))!==digest(progress(here)))continue;
    verify(read,{...school,answers:merged[0],marks:merged[1],position:merged[2]});
    db.prepare(update).run(...merged,here.id);changes++;
   }
   if(saved?.baseline!==baseline||saved?.conflict)record.run(here.id,baseline,0);
  }catch(e){
   if(e.status!==409)throw e;
   if(saved)record.run(here.id,saved.baseline,1);
   conflicts++;
  }
 }
 return {changes,conflicts};
}
