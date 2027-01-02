import {createHash,timingSafeEqual} from 'node:crypto';
import {choiceCount,reviewKey} from '../answer-code.mjs';

const hash=s=>createHash('sha256').update(s).digest('hex');
const max=900_000;
function check(ok){
 if(!ok)throw Object.assign(Error('Invalid sync packet'),{status:400});
}
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const idOK=s=>typeof s==='string'&&/^[a-f0-9]{32}$/.test(s);
export function authorize(header,key){
 if(!/^[a-f0-9]{64}$/.test(key||''))return false;
 return timingSafeEqual(Buffer.from(hash(header||'')),Buffer.from(hash('Bearer '+key)));
}
export function packet(row){
 const {seq,event,...a}=row;
 const payload=JSON.stringify(a);
 return {seq,event,payload,digest:hash(payload)};
}
export const outgoing=`SELECT o.seq,o.event,a.user,s.username,s.created,a.course,s.courseName,
 a.lesson,a.signature,a.mode,a.questions,a.answers,a.marks,a.position,a.started,a.deadline,a.ended,a.correct
 FROM lumi_outbox o JOIN attempts a ON a.id=o.attempt JOIN users u ON u.id=a.user JOIN lumi_origin s ON s.seq=o.seq
 WHERE u.role='user' AND a.mode IN ('training','testing') AND a.ended IS NOT NULL AND `;
function validate(p){
 check(idOK(p?.event)&&integer(p.seq)&&p.seq>0&&typeof p.payload==='string'&&hash(p.payload)===p.digest);
 const a=JSON.parse(p.payload),questions=JSON.parse(a.questions),answers=JSON.parse(a.answers);
 check(integer(a.user)&&integer(a.created)&&integer(a.course)&&typeof a.username==='string'&&typeof a.courseName==='string');
 check(['training','testing'].includes(a.mode)&&integer(a.started)&&integer(a.ended)&&a.ended>=a.started);
 check(Array.isArray(questions)&&questions.length>0&&Array.isArray(answers)&&answers.length===questions.length);
 check(questions.every((q,i)=>integer(q.id)&&integer(q.answer)&&q.answer<choiceCount(q)&&
  (answers[i]===null||(integer(answers[i])&&answers[i]<choiceCount(q)))));
 check(a.correct===questions.filter((q,i)=>answers[i]===q.answer).length);
}
export function batch(rows){
 const result=[];
 let size=0;
 for(const row of rows){
  const p=packet(row);
  size+=Buffer.byteLength(JSON.stringify(p))+1;
  if(size>max&&result.length)break;
  if(size>max)throw Error('Attempt exceeds sync size limit');
  validate(p);result.push(p);
 }
 return result;
}
export const receiveSQL='INSERT INTO lumi_inbox(event,digest,payload,received) VALUES(?,?,?,?) ON CONFLICT(event) DO UPDATE SET digest=CASE WHEN digest=excluded.digest THEN digest ELSE NULL END';
export function receiveArgs(p){
 validate(p);return [p.event,p.digest,p.payload,Date.now()];
}
// A new history entry is already closed. Never replay the settlement, mail or outbox triggers.
export function classify(a,account,rows){
 if(!['training','testing'].includes(a.mode))return 'questions';
 if(!account||account.username!==a.username||account.created!==a.created||account.name!==a.courseName)return 'identity';
 const questions=JSON.parse(a.questions);
 const selected=new Set(questions.map(q=>q.id));
 if(selected.size!==questions.length||rows.length!==questions.length)return 'questions';
 if(!integer(a.lesson)||!a.lesson||hash(JSON.stringify(rows.map(r=>r.id)))!==a.signature)return 'questions';
 const byId=new Map(rows.map(r=>[r.id,r]));
 for(const q of questions){
  const r=byId.get(q.id);
  if(!r)return 'questions';
  const stored=JSON.parse(r.options);
  const authored={body:r.body,answer:r.answer,...(Array.isArray(stored)?{options:stored}:stored)};
  if(reviewKey(authored)!==reviewKey(q))return 'questions';
 }
 return account.existing?'collision':'accepted';
}
const personSQL=`SELECT u.username,u.created,c.name,c.size,
 EXISTS(SELECT 1 FROM attempts a WHERE a.user=u.id AND a.course=c.id AND a.mode=? AND a.started=?) existing
 FROM users u JOIN grants g ON g.user=u.id JOIN courses c ON g.course=c.id
 WHERE u.active=1 AND u.role='user' AND c.active=1 AND NOT EXISTS (SELECT 1 FROM majors WHERE id=c.major AND active=0) AND u.id=? AND c.id=?`;
export function checks(a){
 const sql='SELECT q.id,q.body,q.options,q.answer FROM questions q JOIN courses c ON c.id=q.course WHERE q.active=1 AND q.course=? AND ';
 return [[personSQL,a.mode,a.started,a.user,a.course],
  [sql+'q.slot BETWEEN (? - 1)*c.size+1 AND ?*c.size ORDER BY q.slot',a.course,a.lesson,a.lesson]];
}
const pending="SELECT event,payload FROM lumi_inbox WHERE state='pending' ORDER BY received LIMIT 10";
const decide="UPDATE lumi_inbox SET state=? WHERE event=? AND state='pending'";
export function reconcileLocal(db){
 const jobs=db.prepare(pending).all();
 for(const job of jobs){
  const a=JSON.parse(job.payload);
  if(!['training','testing'].includes(a.mode)){db.prepare(decide).run('questions',job.event);continue;}
  const [[user,...params],[sql,...args]]=checks(a);
  db.exec('BEGIN IMMEDIATE');
  try{
   const account=db.prepare(user).get(...params);
   const rows=db.prepare(sql).all(...args);
   let state=classify(a,account,rows);
   if(state==='collision'&&db.prepare('SELECT 1 FROM lumi_mirrors WHERE owner=?').get(a.user)){
    const existing=db.prepare('SELECT * FROM attempts WHERE user=? AND course=? AND mode=? AND started=?').get(a.user,a.course,a.mode,a.started);
    if(existing.questions===a.questions&&existing.deadline===a.deadline&&existing.lesson===a.lesson&&existing.signature===a.signature){
     if(existing.ended===null){
      // Close the shared draft at the same ID, without firing UPDATE settlement triggers.
      db.prepare(`INSERT OR REPLACE INTO attempts(id,user,course,mode,lesson,signature,questions,answers,marks,position,started,deadline,ended,correct,percent)
       VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(existing.id,a.user,a.course,a.mode,a.lesson,a.signature,a.questions,a.answers,a.marks,a.position,a.started,a.deadline,a.ended,a.correct,100*a.correct/JSON.parse(a.questions).length);
      state='resumed';
     }else if(existing.answers===a.answers&&existing.correct===a.correct){
      db.prepare('UPDATE lumi_outbox SET delivered=? WHERE attempt=? AND delivered IS NULL').run(Date.now(),existing.id);
      state='resumed';
     }
    }
   }
   if(state==='resumed'){
    db.prepare("UPDATE lumi_inbox SET state='resumed',payload='' WHERE event=?").run(job.event);
    db.prepare("UPDATE lumi_inbox SET state='accepted' WHERE event=?").run(job.event);
   }else
   db.prepare(decide).run(state,job.event);
   db.exec('COMMIT');
  }catch(e){db.exec('ROLLBACK');throw e}
 }
 return jobs.length;
}
export async function reconcileCloud(db){
 const {results:jobs}=await db.prepare(pending).all();
 if(!jobs.length)return;
 const queries=jobs.flatMap(job=>checks(JSON.parse(job.payload)).map(([sql,...args])=>db.prepare(sql).bind(...args)));
 const revision='SELECT revision FROM app_revision WHERE id=1';
 const [stamp,...rows]=await db.batch([db.prepare(revision),...queries]);
 // Retry on the next round if another writer changed the course during verification.
 const states=jobs.map((job,i)=>classify(JSON.parse(job.payload),rows[i*2].results[0],rows[i*2+1].results));
 await db.batch([db.prepare('UPDATE app_revision SET revision=CASE WHEN revision=? THEN revision ELSE -1 END WHERE id=1').bind(stamp.results[0].revision),
  ...jobs.map((job,i)=>db.prepare(decide).bind(states[i],job.event))]);
}
export async function exchange(db,data){
 check(data.version===1&&integer(data.after)&&Array.isArray(data.push)&&data.push.length<=10);
 const writes=data.push.map(p=>db.prepare(receiveSQL).bind(...receiveArgs(p)));
 if(writes.length)await db.batch(writes);
 const {results}=await db.prepare(outgoing+'o.seq>? ORDER BY o.seq LIMIT 10').bind(data.after).all();
 const pull=batch(results);
 return {version:1,ack:data.push.map(p=>p.event),pull};
}
export function localCommit(db,request,response){
 check(response.version===1&&Array.isArray(response.pull)&&response.pull.length<=10&&
  JSON.stringify(response.ack)===JSON.stringify(request.push.map(x=>x.event)));
 db.exec('BEGIN IMMEDIATE');
 try{
  let cursor=request.after;
  for(const p of response.pull){
   check(p.seq>cursor);db.prepare(receiveSQL).run(...receiveArgs(p));cursor=p.seq;
  }
  db.prepare('UPDATE lumi_cursor SET last_seq=max(last_seq,?) WHERE id=1').run(cursor);
  const mark=db.prepare('UPDATE lumi_outbox SET delivered=? WHERE event=? AND delivered IS NULL');
  for(const id of response.ack)mark.run(Date.now(),id);
  db.exec('COMMIT');
 }catch(e){db.exec('ROLLBACK');throw e}
}
export async function round(db,send){
 const push=batch(db.prepare(outgoing+'o.delivered IS NULL AND NOT EXISTS(SELECT 1 FROM lumi_mirrors WHERE owner=a.user) ORDER BY o.seq LIMIT 10').all());
 const after=db.prepare('SELECT last_seq FROM lumi_cursor WHERE id=1').get().last_seq;
 const request={version:1,after,push};
 const response=await send(request);
 localCommit(db,request,response);
 return {sent:push.length,received:response.pull.length};
}
