import {skillFor,examReport} from './spark-skills.mjs';
import {splitEvenly} from './exam-allocation.mjs';
// Local classroom exams use frozen questions and a separate grade book.
export function setupRooms(db){
 db.exec(`
 CREATE TABLE IF NOT EXISTS exam_question_skills(
 question INTEGER PRIMARY KEY REFERENCES questions(id) ON DELETE CASCADE,skill INTEGER NOT NULL CHECK(skill BETWEEN 0 AND 7));
 CREATE TABLE IF NOT EXISTS exam_rooms(
 id INTEGER PRIMARY KEY AUTOINCREMENT,title TEXT NOT NULL,course INTEGER NOT NULL,subject TEXT NOT NULL,
 lesson INTEGER NOT NULL,opens INTEGER NOT NULL,starts INTEGER NOT NULL,ends INTEGER NOT NULL,
 total INTEGER NOT NULL,released INTEGER DEFAULT 0,cancelled INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS exam_plans(
 room INTEGER PRIMARY KEY REFERENCES exam_rooms(id) ON DELETE CASCADE, plan TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS exam_seats(
 room INTEGER NOT NULL REFERENCES exam_rooms(id),student INTEGER NOT NULL,name TEXT NOT NULL,
 questions TEXT NOT NULL,answers TEXT NOT NULL,seen INTEGER,joined INTEGER,submitted INTEGER,correct INTEGER,
 version INTEGER DEFAULT 0,PRIMARY KEY(room,student));
 CREATE INDEX IF NOT EXISTS exam_students ON exam_seats(student,room);
 CREATE INDEX IF NOT EXISTS exam_deadlines ON exam_seats(room) WHERE submitted IS NULL;
 CREATE TABLE IF NOT EXISTS exam_screen_exits(
 room INTEGER NOT NULL,student INTEGER NOT NULL,exits INTEGER NOT NULL,lastExit INTEGER NOT NULL,
 PRIMARY KEY(room,student), FOREIGN KEY(room,student) REFERENCES exam_seats(room,student) ON DELETE CASCADE);
 CREATE TABLE IF NOT EXISTS exam_page_hides(
 room INTEGER NOT NULL,student INTEGER NOT NULL,hides INTEGER NOT NULL,lastHide INTEGER NOT NULL,
 PRIMARY KEY(room,student), FOREIGN KEY(room,student) REFERENCES exam_seats(room,student) ON DELETE CASCADE);
 `);
 if(!db.prepare('PRAGMA table_info(exam_rooms)').all().some(c=>c.name==='passScore'))
  db.exec('ALTER TABLE exam_rooms ADD COLUMN passScore INTEGER NOT NULL DEFAULT 700 CHECK(passScore BETWEEN 1 AND 1000)');
 const missing=db.prepare(`SELECT q.id,q.source FROM questions q LEFT JOIN exam_question_skills k ON k.question=q.id
  WHERE k.question IS NULL AND q.source LIKE 'GS6_SPARK_LV%'`).all();
 if(missing.length){
  const save=db.prepare('INSERT OR IGNORE INTO exam_question_skills(question,skill) VALUES(?,?)');
  db.exec('SAVEPOINT skill_import');
  try{for(const q of missing){const skill=skillFor(q);if(skill)save.run(q.id,skill)}}
  catch(e){db.exec('ROLLBACK TO skill_import');throw e}
  finally{db.exec('RELEASE skill_import')}
 }
}

// Sample independently, then walk combinations on collision. Only visit as many
// combinations as we need for this roster, even for a large question bank.
function paperPicker(groups,total,allocation,custom,shuffle,shuffleOptions){
 const pool=[],sets=new Set(),orders=new Map(),previous=new Map();
 const ranges=(allocation==='random'?[groups.flat()]:groups).map(group=>{
  const offset=pool.length;
  const indices=shuffle([...group]).map(q=>pool.push(q)-1);
  return {offset,indices};
 });
 // Advance within one group at a time, carrying over only after all its
 // combinations have been visited. Never exchange questions across quotas.
 function nextSet(indices,limits){
  let end=total;
  for(let g=ranges.length-1;g>=0;g--){
   const start=end-limits[g],{offset,indices:group}=ranges[g];
   for(let i=end-1;i>=start;i--){
    if(indices[i]===offset+group.length-end+i)continue;
    indices[i]++;
    for(let j=i+1;j<end;j++)indices[j]=indices[j-1]+1;
    return true;
   }
   for(let j=start;j<end;j++)indices[j]=offset+j-start;
   end=start;
  }
  return false;
 }
 function nextOrder(indices){
  let i=indices.length-2;
  while(i>=0&&indices[i]>=indices[i+1])i--;
  if(i<0){indices.reverse();return}
  let j=indices.length-1;
  while(indices[j]<=indices[i])j--;
  [indices[i],indices[j]]=[indices[j],indices[i]];
  for(let a=i+1,b=indices.length-1;a<b;a++,b--)[indices[a],indices[b]]=[indices[b],indices[a]];
 }
 // Once all combinations for a split are used, move the extra questions
 // between eligible groups before allowing any repeated question set.
 function advanceSet(indices,limits){
  if(nextSet(indices,limits)||allocation!=='even')return;
  const max=limits.reduce((a,b)=>Math.max(a,b),0);
  const eligible=ranges.flatMap((r,i)=>r.indices.length>=max?[i]:[]);
  const shares=eligible.map(i=>limits[i]);
  nextOrder(shares);
  eligible.forEach((g,i)=>limits[g]=shares[i]);
  let pos=0;
  for(let i=0;i<limits.length;i++){
   for(let j=0;j<limits[i];j++)indices[pos++]=ranges[i].offset+j;
  }
 }
 function unused(indices,used,next){
  const first=indices.join(',');
  let key=first;
  while(used.has(key)){
   next(indices);
   key=indices.join(',');
   if(key===first){used.clear();break}
  }
  used.add(key);
  return key;
 }
 return ()=>{
  const limits=allocation==='random'?[total]:allocation==='custom'?custom:splitEvenly(groups.map(g=>g.length),total,shuffle);
  const indices=ranges.flatMap((range,i)=>shuffle([...range.indices]).slice(0,limits[i]).sort((a,b)=>a-b));
  const key=unused(indices,sets,items=>advanceSet(items,limits));
  if(!orders.has(key))orders.set(key,new Set());
  unused(shuffle(indices),orders.get(key),nextOrder);
  return indices.map(index=>{
   const q=pool[index];
   const item=shuffleOptions(q,previous.get(q.id));
   previous.set(q.id,item);
   return item;
  });
 };
}

export function examRooms({get,query,run,transact,fail,now,access,studio,required,count,snapshot,shuffle,shuffleOptions,visibleQuestion,choiceCount}){
 // The latest exam position only. Never persist a navigation history.
 const positions=new Map();
 const phase=(r,t)=>r.cancelled?'cancelled':t>=r.ends?'end':t>=r.starts?'live':t>=r.opens?'wait':'scheduled';
 const candidates=course=>query("SELECT id,first,last,username FROM users JOIN grants ON grants.user=users.id WHERE course=? AND active=1 AND role='user' ORDER BY first,last",course);
 function grade(seat,t){
  positions.delete(seat.student);
  const answers=JSON.parse(seat.answers);
  const correct=JSON.parse(seat.questions).filter((q,i)=>answers[i]===q.answer).length;
  run('UPDATE exam_seats SET submitted=?,correct=? WHERE room=? AND student=? AND submitted IS NULL',t,correct,seat.room,seat.student);
 }
 function sweep(){
  const t=now();
  if(!get('SELECT 1 FROM exam_rooms WHERE ends<=? AND cancelled=0 AND released=0 LIMIT 1',t))return;
  transact(()=>{
   for(const s of query('SELECT s.*,r.ends FROM exam_rooms r JOIN exam_seats s ON r.id=s.room WHERE r.ends<=? AND r.cancelled=0 AND s.submitted IS NULL',t))grade(s,s.ends);
   run('UPDATE exam_rooms SET released=1 WHERE ends<=? AND cancelled=0 AND released=0',t);
  });
 }
 function checkOverlap(students,opens,ends,except=0){
  if(get(`SELECT 1 FROM exam_rooms r JOIN exam_seats s ON r.id=s.room
    WHERE r.cancelled=0 AND r.id<>? AND r.opens<? AND r.ends>? AND s.student IN (SELECT value FROM json_each(?)) LIMIT 1`,
    except,ends,opens,JSON.stringify(students)))fail(409,'Có học sinh đã được xếp vào ca khác trong khung giờ này.');
 }
 function create(user,d,t){
  const course=access(user,count(d.course,1,1e9,'Môn học'));
  studio.requireFeature(course.id,'testing');
  // Zero denotes the whole course. Positive lesson numbers keep legacy rooms intact.
  const legacy=count(d.lesson??0,0,100000,'Bài');
  const {source=legacy?'lesson':'course',groups:chosen=legacy?[legacy]:[],allocation='random',quotas=[]}=d;
  if(!['lesson','skill','course'].includes(source)||!['random','even','custom'].includes(allocation)||
    !Array.isArray(chosen)||chosen.some(n=>!Number.isSafeInteger(n)||n<(source==='skill'?0:1))||
    new Set(chosen).size!==chosen.length||(source==='course'?(chosen.length||allocation!=='random'):!chosen.length)||
    !Array.isArray(quotas)||(allocation!=='custom'&&quotas.length))fail(400,'Kiểm tra lại nguồn câu hỏi và cách phân bổ.');
  const lesson=source==='lesson'&&chosen.length===1?chosen[0]:0;
  const starts=count(d.starts,t-59999,t+366*86400000,'Giờ bắt đầu');
  const opens=starts-300000,ends=starts+count(d.minutes,1,180,'Thời lượng')*60000;
  const roster=candidates(course.id).filter(u=>Array.isArray(d.students)&&d.students.includes(u.id));
  if(!roster.length||roster.length!==d.students.length)fail(400,'Chọn học sinh đang được cấp quyền học môn này.');
  checkOverlap(d.students,Math.max(t,opens),ends);
  const passScore=count(d.passScore??700,1,1000,'Điểm đạt');
  const buckets=new Map((source==='course'?[0]:chosen).map(n=>[n,[]]));
  for(const row of query('SELECT q.*,k.skill FROM questions q LEFT JOIN exam_question_skills k ON k.question=q.id WHERE q.course=? AND q.active=1 ORDER BY q.slot',course.id)){
   const skill=skillFor(row);
   const key=source==='course'?0:source==='skill'?skill:Math.ceil(row.slot/course.size);
   buckets.get(key)?.push({...snapshot(row,course.size),skill});
  }
  const groups=[...buckets.values()];
  if(groups.some(g=>!g.length))fail(400,'Nguồn đã chọn không còn câu hỏi đang mở. Hãy kiểm tra lại.');
  const available=groups.reduce((sum,g)=>sum+g.length,0);
  const total=count(d.total===undefined&&legacy?available:d.total,1,available,'Số câu thi');
  if(allocation==='custom'&&(quotas.length!==groups.length||
    quotas.some((n,i)=>!Number.isSafeInteger(n)||n<0||n>groups[i].length)||
    quotas.reduce((a,b)=>a+b,0)!==total))fail(400,'Số câu từng nhóm phải trong giới hạn và cộng đủ số câu thi.');
  const pick=paperPicker(groups,total,allocation,quotas,shuffle,shuffleOptions);
  const id=Number(run('INSERT INTO exam_rooms(title,course,subject,lesson,opens,starts,ends,total,passScore) VALUES(?,?,?,?,?,?,?,?,?)',
    required(d.title,'Tên ca thi',120),course.id,course.name,lesson,opens,starts,ends,total,passScore).lastInsertRowid);
  run('INSERT INTO exam_plans(room,plan) VALUES(?,?)',id,JSON.stringify({source,groups:chosen,allocation,quotas}));
  for(const u of roster){
   const questions=pick();
   run('INSERT INTO exam_seats(room,student,name,questions,answers) VALUES(?,?,?,?,?)',id,u.id,(u.last+' '+u.first).trim(),JSON.stringify(questions),JSON.stringify(questions.map(()=>null)));
  }
  return {id};
 }
 function admin(user,method,url,d,t){
  if(method==='GET'){
   const course=Number(url.searchParams.get('course'));
   if(course){
    const c=access(user,course);
    const skills=new Map();
    for(const q of query('SELECT q.source,k.skill FROM questions q LEFT JOIN exam_question_skills k ON k.question=q.id WHERE q.course=? AND q.active=1',course)){
     const n=skillFor(q);
     skills.set(n,(skills.get(n)??0)+1);
    }
    return {students:candidates(course),skills:[...skills].sort(([a],[b])=>a-b).map(([number,total])=>({number,total})),
     lessons:query('SELECT CAST((slot-1)/? AS INTEGER)+1 number,count(*) total FROM questions WHERE course=? AND active=1 GROUP BY 1 ORDER BY 1',c.size,c.id)};
   }
   const rooms=query('SELECT r.*,p.plan FROM exam_rooms r LEFT JOIN exam_plans p ON p.room=r.id ORDER BY r.id DESC').map(r=>({...r,plan:JSON.parse(r.plan),phase:phase(r,t)}));
   const id=Number(url.searchParams.get('id'))||rooms.find(r=>phase(r,t)==='live')?.id||rooms[0]?.id;
   const live=rooms.some(r=>r.id===id&&r.phase==='live');
   const seats=id?query(`SELECT student,name,answers,seen,joined,submitted,correct,coalesce(exits,0) exits,lastExit,coalesce(hides,0) hides,lastHide
     FROM exam_seats LEFT JOIN exam_screen_exits USING(room,student)
     LEFT JOIN exam_page_hides USING(room,student) WHERE room=? ORDER BY name`,id).map(({answers,...s})=>{
    const position=positions.get(s.student);
    const current=live&&!s.submitted&&position?.room===id&&t-position.time<=16000?position.current:null;
    const filled=JSON.parse(answers).map(x=>x!==null);
    return {...s,answered:filled.filter(Boolean).length,current,filled:live&&s.joined?filled:undefined};
   }):[];
   return {rooms,seats,id,now:t};
  }
  if(method!=='POST')fail(405,'Thao tác không hợp lệ.');
  if(d.action==='create')return create(user,d,t);
  const r=get('SELECT * FROM exam_rooms WHERE id=?',d.id??0);
  if(!r)fail(404,'Không tìm thấy ca thi.');
  const status=phase(r,t);
  if(d.action==='cancel'&&['scheduled','wait'].includes(status))run('UPDATE exam_rooms SET cancelled=1 WHERE id=?',r.id);
  else if(d.action==='collect'&&status==='live'){
   for(const s of query('SELECT * FROM exam_seats WHERE room=? AND submitted IS NULL',r.id))grade(s,t);
   run('UPDATE exam_rooms SET ends=?,released=1 WHERE id=?',t,r.id);
  }else if((d.action==='start'&&['scheduled','wait'].includes(status))||(d.action==='extend'&&status==='live')){
   const start=d.action==='start'?t:r.starts;
   const end=d.action==='start'?t+r.ends-r.starts:r.ends+300000;
   checkOverlap(query('SELECT student FROM exam_seats WHERE room=?',r.id).map(s=>s.student),t,end,r.id);
   run('UPDATE exam_rooms SET opens=min(opens,?),starts=?,ends=? WHERE id=?',t,start,end,r.id);
  }else fail(409,'Trạng thái ca thi đã thay đổi.');
  return {id:r.id};
 }
 function student(user,method,url,d,t){
  if(method==='GET'&&url.searchParams.has('review')){
   const seat=get(`SELECT s.questions,s.answers,s.name,s.correct,r.total,r.passScore FROM exam_seats s JOIN exam_rooms r ON r.id=s.room
    JOIN grants g ON g.user=s.student AND g.course=r.course JOIN courses c ON c.id=r.course AND c.active=1 AND NOT EXISTS (SELECT 1 FROM majors WHERE id=c.major AND active=0)
    WHERE s.student=? AND r.id=? AND r.cancelled=0 AND r.released=1 AND r.ends<=?
    AND s.joined IS NOT NULL AND s.submitted IS NOT NULL`,user.id,Number(url.searchParams.get('review')),t);
   if(!seat)fail(403,'Chưa thể xem kết quả ca thi này.');
   return {report:examReport(seat,seat),questions:JSON.parse(seat.questions).map(q=>visibleQuestion(q,'testing',true)),answers:JSON.parse(seat.answers)};
  }
  if(method==='GET'&&url.searchParams.has('list')){
   return query(`SELECT r.*,(SELECT plan FROM exam_plans WHERE room=r.id) plan,s.joined,s.submitted,
    CASE WHEN r.released=1 AND s.joined IS NOT NULL THEN s.correct END correct
    FROM exam_rooms r JOIN exam_seats s ON s.room=r.id JOIN grants g ON g.user=s.student AND g.course=r.course
    JOIN courses c ON c.id=r.course AND c.active=1 AND NOT EXISTS (SELECT 1 FROM majors WHERE id=c.major AND active=0) WHERE s.student=? ORDER BY r.starts DESC`,user.id)
    .map(r=>({...r,plan:JSON.parse(r.plan),phase:phase(r,t)}));
  }
  const r=get(`SELECT r.*,(SELECT plan FROM exam_plans WHERE room=r.id) plan FROM exam_rooms r JOIN exam_seats s ON s.room=r.id
    JOIN grants g ON g.user=s.student AND g.course=r.course JOIN courses c ON c.id=r.course AND c.active=1 AND NOT EXISTS (SELECT 1 FROM majors WHERE id=c.major AND active=0)
    WHERE s.student=? AND r.cancelled=0 AND r.ends>?
    ORDER BY (r.ends>?) DESC,CASE WHEN r.ends>? THEN r.starts END ASC,r.ends DESC LIMIT 1`,user.id,t-86400000,t,t);
  if(!r){if(method!=='GET')fail(409,'Ca thi không còn mở.');return {room:null,now:t};}
  r.plan=JSON.parse(r.plan);
  const status=phase(r,t);
  const seat=get('SELECT * FROM exam_seats WHERE room=? AND student=?',r.id,user.id);
  if(method==='POST'){
   if(d.id!==r.id||status!=='live'||seat.submitted)fail(409,'Ca thi đã đóng hoặc bài đã nộp.');
   if(d.action==='pageHidden'&&seat.joined){
    run(`INSERT INTO exam_page_hides(room,student,hides,lastHide) VALUES(?,?,1,?)
     ON CONFLICT(room,student) DO UPDATE SET hides=hides+1,lastHide=excluded.lastHide`,r.id,user.id,t);
    return {ok:true};
   }
   if(d.action==='fullscreenExit'&&seat.joined){
    run(`INSERT INTO exam_screen_exits(room,student,exits,lastExit) VALUES(?,?,1,?)
     ON CONFLICT(room,student) DO UPDATE SET exits=exits+1,lastExit=excluded.lastExit`,r.id,user.id,t);
    return {ok:true};
   }
   if(d.version!==seat.version)fail(409,'Bài đã thay đổi ở cửa sổ khác. Hãy tải lại trang.');
   if(d.action==='submit'){
    if(JSON.parse(seat.answers).includes(null))fail(409,'Em hãy trả lời đủ các câu trước khi nộp bài.');
    grade(seat,t);
   }
   else if(d.action==='answer'){
    const i=count(d.index,0,r.total-1,'Câu hỏi');
    const answers=JSON.parse(seat.answers);
    answers[i]=d.choice===null?null:count(d.choice,0,choiceCount(JSON.parse(seat.questions)[i])-1,'Đáp án');
    run('UPDATE exam_seats SET answers=?,version=version+1,seen=?,joined=coalesce(joined,?) WHERE room=? AND student=?',JSON.stringify(answers),t,t,r.id,user.id);
   }else fail(400,'Thao tác không hợp lệ.');
   return {version:seat.version+1};
  }
  if(method!=='GET')fail(405,'Thao tác không hợp lệ.');
  if(status!=='end'&&!seat.submitted)run('UPDATE exam_seats SET seen=?,joined=coalesce(joined,?) WHERE room=? AND student=?',t,status==='live'?t:null,r.id,user.id);
  const result={now:t,room:{...r,phase:status},absent:status==='end'&&!seat.joined,submitted:seat.submitted,version:seat.version,answered:JSON.parse(seat.answers).filter(x=>x!==null).length};
  if(r.released&&status==='end'&&seat.joined&&seat.submitted){
   result.correct=seat.correct;
   result.report=examReport(seat,r);
  }
  if(status==='live'&&!seat.submitted){
   if(Number(url.searchParams.get('loaded'))===r.id){
    const value=url.searchParams.get('current');
    const n=Number(value);
    if(value==='review'||(Number.isInteger(n)&&n>0&&n<=r.total)){
     positions.set(user.id,{room:r.id,time:t,current:value==='review'?value:n});
    }else positions.delete(user.id);
   }
   result.answers=JSON.parse(seat.answers);
   if(Number(url.searchParams.get('loaded'))!==r.id)result.questions=JSON.parse(seat.questions).map(q=>visibleQuestion(q,'testing',false));
  }
  return result;
 }
 return {sweep,
  skills:()=>new Map(query('SELECT question,skill FROM exam_question_skills').map(q=>[q.question,q.skill])),
  setSkill(id,skill){
   run('INSERT INTO exam_question_skills(question,skill) VALUES(?,?) ON CONFLICT(question) DO UPDATE SET skill=excluded.skill',id,count(skill,0,7,'Nhóm kỹ năng'));
  },
  handle(user,method,url,d){
  sweep();
  const route=url.pathname==='/api/exam-rooms/admin';
  if(route?user.role!=='admin':user.role!=='user')fail(403,'Không có quyền truy cập phòng thi.');
  const action=()=> (route?admin:student)(user,method,url,d,now());
  return method==='POST'?transact(action):action();
 }};
}
