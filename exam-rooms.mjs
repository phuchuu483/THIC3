import {skillFor,examReport} from './spark-skills.mjs';
// Local classroom exams use frozen questions and a separate grade book.
export function setupRooms(db){
 db.exec(`
 CREATE TABLE IF NOT EXISTS exam_question_skills(
 question INTEGER PRIMARY KEY REFERENCES questions(id) ON DELETE CASCADE,skill INTEGER NOT NULL CHECK(skill BETWEEN 0 AND 7));
 CREATE TABLE IF NOT EXISTS exam_rooms(
 id INTEGER PRIMARY KEY AUTOINCREMENT,title TEXT NOT NULL,course INTEGER NOT NULL,subject TEXT NOT NULL,
 lesson INTEGER NOT NULL,opens INTEGER NOT NULL,starts INTEGER NOT NULL,ends INTEGER NOT NULL,
 total INTEGER NOT NULL,released INTEGER DEFAULT 0,cancelled INTEGER DEFAULT 0);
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
  const lesson=count(d.lesson,1,100000,'Bài');
  const starts=count(d.starts,t-59999,t+366*86400000,'Giờ bắt đầu');
  const opens=starts-300000,ends=starts+count(d.minutes,1,180,'Thời lượng')*60000;
  const roster=candidates(course.id).filter(u=>Array.isArray(d.students)&&d.students.includes(u.id));
  if(!roster.length||roster.length!==d.students.length)fail(400,'Chọn học sinh đang được cấp quyền học môn này.');
  checkOverlap(d.students,Math.max(t,opens),ends);
  const passScore=count(d.passScore??700,1,1000,'Điểm đạt');
  const bank=query('SELECT q.*,k.skill FROM questions q LEFT JOIN exam_question_skills k ON k.question=q.id WHERE q.course=? AND q.active=1 AND q.slot BETWEEN ? AND ? ORDER BY q.slot',course.id,(lesson-1)*course.size+1,lesson*course.size).map(q=>({...snapshot(q,course.size),skill:skillFor(q)}));
  if(!bank.length)fail(400,'Bài này chưa có câu hỏi đang mở.');
  const id=Number(run('INSERT INTO exam_rooms(title,course,subject,lesson,opens,starts,ends,total,passScore) VALUES(?,?,?,?,?,?,?,?,?)',
    required(d.title,'Tên ca thi',120),course.id,course.name,lesson,opens,starts,ends,bank.length,passScore).lastInsertRowid);
  for(const u of roster){
   const questions=shuffle(bank.map(q=>shuffleOptions(q)));
   run('INSERT INTO exam_seats(room,student,name,questions,answers) VALUES(?,?,?,?,?)',id,u.id,(u.last+' '+u.first).trim(),JSON.stringify(questions),JSON.stringify(bank.map(()=>null)));
  }
  return {id};
 }
 function admin(user,method,url,d,t){
  if(method==='GET'){
   const course=Number(url.searchParams.get('course'));
   if(course){
    const c=access(user,course);
    return {students:candidates(course),lessons:query('SELECT CAST((slot-1)/? AS INTEGER)+1 number,count(*) total FROM questions WHERE course=? AND active=1 GROUP BY 1 ORDER BY 1',c.size,c.id)};
   }
   const rooms=query('SELECT * FROM exam_rooms ORDER BY id DESC').map(r=>({...r,phase:phase(r,t)}));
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
    JOIN grants g ON g.user=s.student AND g.course=r.course JOIN courses c ON c.id=r.course AND c.active=1
    WHERE s.student=? AND r.id=? AND r.cancelled=0 AND r.released=1 AND r.ends<=?
    AND s.joined IS NOT NULL AND s.submitted IS NOT NULL`,user.id,Number(url.searchParams.get('review')),t);
   if(!seat)fail(403,'Chưa thể xem kết quả ca thi này.');
   return {report:examReport(seat,seat),questions:JSON.parse(seat.questions).map(q=>visibleQuestion(q,'testing',true)),answers:JSON.parse(seat.answers)};
  }
  if(method==='GET'&&url.searchParams.has('list')){
   return query(`SELECT r.*,s.joined,s.submitted,
    CASE WHEN r.released=1 AND s.joined IS NOT NULL THEN s.correct END correct
    FROM exam_rooms r JOIN exam_seats s ON s.room=r.id JOIN grants g ON g.user=s.student AND g.course=r.course
    JOIN courses c ON c.id=r.course AND c.active=1 WHERE s.student=? ORDER BY r.starts DESC`,user.id)
    .map(r=>({...r,phase:phase(r,t)}));
  }
  const r=get(`SELECT r.* FROM exam_rooms r JOIN exam_seats s ON s.room=r.id
    JOIN grants g ON g.user=s.student AND g.course=r.course JOIN courses c ON c.id=r.course AND c.active=1
    WHERE s.student=? AND r.cancelled=0 AND r.ends>?
    ORDER BY (r.ends>?) DESC,CASE WHEN r.ends>? THEN r.starts END ASC,r.ends DESC LIMIT 1`,user.id,t-86400000,t,t);
  if(!r){if(method!=='GET')fail(409,'Ca thi không còn mở.');return {room:null,now:t};}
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
