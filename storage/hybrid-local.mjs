import {catalog,limit} from './hybrid-cloud.mjs';

function check(ok){
 if(!ok)throw Error('Hybrid snapshot mismatch');
}
function install(db){
 db.exec(`CREATE TABLE IF NOT EXISTS lumi_hybrid(
  id INTEGER PRIMARY KEY CHECK(id=1),origin TEXT NOT NULL,token TEXT NOT NULL,since INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS lumi_managed(
  kind TEXT NOT NULL,item INTEGER NOT NULL,PRIMARY KEY(kind,item));
 CREATE TABLE IF NOT EXISTS lumi_room_delivery(
  room INTEGER,student INTEGER,event TEXT UNIQUE NOT NULL,delivered INTEGER,PRIMARY KEY(room,student));`);
}
function apply(db,origin,token,snapshot){
 db.exec('BEGIN IMMEDIATE');
 try{
  const state=db.prepare('SELECT origin FROM lumi_hybrid').get();
  check(!state||state.origin===origin);
  const ids=kind=>JSON.stringify(snapshot[kind].map(row=>row.id));
  const users=ids('users'),courses=ids('courses');
  const owned=db.prepare('INSERT OR IGNORE INTO lumi_managed VALUES(?,?)');
  const managed=db.prepare('SELECT 1 FROM lumi_managed WHERE kind=? AND item=?');
  const revoke=db.prepare('DELETE FROM sessions WHERE user=?');
  // Only retire records previously supplied by this production database.
  for(const kind of ['users','courses','questions']){
   const missing="id IN (SELECT item FROM lumi_managed WHERE kind=?) AND id NOT IN (SELECT value FROM json_each(?))";
   if(kind==='users')db.prepare("DELETE FROM sessions WHERE user IN (SELECT id FROM users WHERE role='user' AND "+missing+")").run(kind,users);
   db.prepare('UPDATE '+kind+' SET active=0 WHERE active=1 AND '+missing+(kind==='users'?" AND role='user'":'')).run(kind,ids(kind));
  }
  for(const [kind,columns,key] of catalog){
   if(kind==='questions'){
    // Vacate old slots before a move, swap or replacement. Keep retired snapshots and IDs.
    db.prepare(`UPDATE questions SET slot=-id WHERE slot>0 AND id IN
     (SELECT item FROM lumi_managed WHERE kind='questions') AND id NOT IN
     (SELECT q.id FROM questions q JOIN json_each(?) p ON q.id=p.value->>'$.id'
       AND q.course=p.value->>'$.course' AND q.slot=p.value->>'$.slot')`)
     .run(JSON.stringify(snapshot.questions.map(({id,course,slot})=>({id,course,slot}))));
   }
   if(kind==='grants'){
    db.prepare(`DELETE FROM grants WHERE user IN (SELECT value FROM json_each(?)) AND course IN (SELECT value FROM json_each(?))
     AND (user,course) NOT IN (SELECT value->>'$.user',value->>'$.course' FROM json_each(?))`)
     .run(users,courses,JSON.stringify(snapshot.grants));
   }
   if(kind==='course_timing')db.prepare('DELETE FROM course_timing WHERE course IN (SELECT value FROM json_each(?)) AND course NOT IN (SELECT value FROM json_each(?))')
     .run(courses,JSON.stringify(snapshot.course_timing.map(row=>row.course)));
   const fields=columns.split(',');
   if(kind==='users')fields.push('role');
   const change=fields.filter(k=>!key.split(',').includes(k));
   const conflict=change.length?'UPDATE SET '+change.map(k=>k+'=excluded.'+k).join(',')+
     ' WHERE '+change.map(k=>k+' IS NOT excluded.'+k).join(' OR '):'NOTHING';
   const save=db.prepare('INSERT INTO '+kind+'('+fields.join(',')+') VALUES('+fields.map(()=>'?').join(',')+') ON CONFLICT('+key+') DO '+conflict);
   const previous=key==='id'&&db.prepare('SELECT * FROM '+kind+' WHERE id=?');
   for(const row of snapshot[kind]){
    const old=previous&&previous.get(row.id);
    if(kind==='users'&&old){
     check(old.role==='user'&&old.created===row.created&&(old.username===row.username||managed.get(kind,row.id)));
     if(old.password!==row.password||old.username!==row.username||!row.active)revoke.run(row.id);
    }
    if(old&&(kind==='courses'||kind==='majors')&&old.name!==row.name)
     check(managed.get(kind,row.id));
    if(old&&kind==='questions')check(old.course===row.course||managed.get(kind,row.id));
    save.run(...fields.map(k=>k==='role'?'user':row[k]));
    if(previous)owned.run(kind,row.id);
   }
  }
  db.prepare('INSERT INTO lumi_hybrid VALUES(1,?,?,?) ON CONFLICT(id) DO UPDATE SET token=excluded.token').run(origin,token,Date.now());
  db.exec('COMMIT');
 }catch(e){db.exec('ROLLBACK');throw e}
}

export async function pullCatalog(db,origin,send,safe){
 const installed=db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='lumi_hybrid'").get();
 const state=installed&&db.prepare('SELECT * FROM lumi_hybrid').get();
 check(!state||state.origin===origin);
 const {token}=await send({action:'version'});
 check(typeof token==='string'&&/^[a-f0-9]{32}$/.test(token));
 if(state?.token===token)return false;
 const snapshot={};
 for(const [table,columns] of catalog){
  const rows=snapshot[table]=[];
  const fields=columns.split(',');
  for(;;){
   const page=await send({action:'page',table,offset:rows.length});
   check(page.token===token&&Array.isArray(page.rows)&&page.rows.length<=limit&&
    page.rows.every(row=>fields.every(k=>Object.hasOwn(row,k))));
   rows.push(...page.rows);
   if(page.rows.length<limit)break;
  }
 }
 if(!state)await safe.backup();
 check((await send({action:'version'})).token===token);
 if(!installed)install(db);
 apply(db,origin,token,snapshot);
 return true;
}

export async function pushRooms(db,send){
 // Only published, attended exams since pairing. No screen events, live answers or device identifiers.
 db.prepare(`INSERT OR IGNORE INTO lumi_room_delivery(room,student,event)
  SELECT s.room,s.student,lower(hex(randomblob(16))) FROM exam_seats s JOIN exam_rooms r ON r.id=s.room
  JOIN lumi_hybrid h ON s.submitted>=h.since
  WHERE r.released=1 AND r.cancelled=0 AND r.ends<=? AND s.joined IS NOT NULL AND s.correct IS NOT NULL
   AND NOT EXISTS(SELECT 1 FROM lumi_room_delivery d WHERE d.room=s.room AND d.student=s.student)`).run(Date.now());
 const rows=db.prepare(`SELECT d.event,s.student,u.username,u.created,r.course,r.title,r.lesson,r.starts started,
   s.submitted,s.correct,r.total,r.passScore FROM lumi_room_delivery d
   JOIN exam_seats s USING(room,student) JOIN exam_rooms r ON r.id=s.room JOIN users u ON u.id=s.student
   WHERE d.delivered IS NULL AND r.released=1 AND r.cancelled=0 AND u.role='user'
   ORDER BY d.room,d.student LIMIT 20`).all();
 if(!rows.length)return 0;
 const {ack}=await send({action:'scores',rows});
 check(JSON.stringify(ack)===JSON.stringify(rows.map(row=>row.event)));
 db.prepare('UPDATE lumi_room_delivery SET delivered=? WHERE event IN (SELECT value FROM json_each(?))').run(Date.now(),JSON.stringify(ack));
 return rows.length;
}
