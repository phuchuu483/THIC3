import {reviewKey,decodeChoice} from './answer-code.mjs';
import {skillFor} from './spark-skills.mjs';

export function setupGradebook(db){
 db.exec(`CREATE TABLE IF NOT EXISTS testing_reviews(
  id INTEGER PRIMARY KEY, student INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  teacher INTEGER REFERENCES users(id) ON DELETE SET NULL,
  stamp INTEGER NOT NULL, average REAL, grade TEXT CHECK(grade IN ('A','B','C','D')), comment TEXT NOT NULL);
  CREATE INDEX IF NOT EXISTS testing_reviews_owner ON testing_reviews(course,student,id);`);
 // Keep the old A–D column for existing reviews. Read legacy default ratings as automatic without rewriting history.
 const columns=db.prepare('PRAGMA table_info(testing_reviews)').all().map(c=>c.name);
 if(!columns.includes('rating')){
  db.exec("ALTER TABLE testing_reviews ADD COLUMN rating TEXT CHECK(rating IN ('default','S','A','B','C','D'))");
 }
 // Compatibility with earlier databases. Never write new E ratings.
 if(!columns.includes('manual_e')){
  db.exec("ALTER TABLE testing_reviews ADD COLUMN manual_e TEXT CHECK(manual_e='E' AND rating IS NULL AND grade IS NULL OR manual_e IS NULL)");
 }
 if(!columns.includes('scale_version')){
  db.exec("ALTER TABLE testing_reviews ADD COLUMN scale_version INTEGER NOT NULL DEFAULT 1");
 }
}
// The old manual D meant below 60%, not inclusion. Keep historical rows unchanged.
const reviewGrade=`CASE
 WHEN r.manual_e='E' THEN 'D'
 WHEN r.scale_version=1 AND coalesce(r.rating,r.grade)='D' THEN 'C'
 ELSE nullif(coalesce(r.rating,r.grade),'default') END`;
function ratingFor(selection,auto){
 return selection==null?{mode:'auto',effective:auto??'B'}:{mode:'manual',effective:selection};
}
const topics=['','Kiến thức công nghệ','Công dân số','Quản lý thông tin','Sáng tạo nội dung','Giao tiếp','Cộng tác','An toàn và bảo mật'];
const finished="course=? AND mode='testing' AND ended IS NOT NULL AND lesson>0";
const eligible=`FROM users u JOIN grants g ON g.user=u.id LEFT JOIN lookup_classes l ON l.owner=u.id
 WHERE g.course=? AND u.role='user' AND u.active=1`;
function choice(q,v){
 const s=q.interaction;
 if(!s)return q.options[v];
 const labels=decodeChoice(q,v).map((n,i)=>s.kind==='multi'?s.labels[n]:s.rows[i]+' → '+s.labels[n]);
 return labels.sort().join('; ');
}
function mistakes(query,course,student,size){
 const meta=new Map(query(`SELECT q.id,q.slot,s.skill FROM questions q LEFT JOIN exam_question_skills s ON s.question=q.id WHERE q.course=?`,course).map(q=>[q.id,q]));
 const groups=new Map();
 for(const a of query('SELECT lesson,questions,answers FROM attempts WHERE '+finished+' AND user=? ORDER BY ended DESC,id DESC',course,student)){
  const answers=JSON.parse(a.answers);
  JSON.parse(a.questions).forEach((q,i)=>{
   const key=[a.lesson,q.id,reviewKey(q)].join(':');
   const m=meta.get(q.id),n=m?.slot-(a.lesson-1)*size;
   const row=groups.get(key)??{lesson:a.lesson,number:n>0&&n<=size?n:null,body:q.body,image:q.image,
    topic:topics[skillFor({...q,skill:q.skill??m?.skill})]||'Kiến thức tổng hợp',correct:choice(q,q.answer),
    explanation:q.explanation,wrong:0,blank:0,total:0,choices:new Map()};
   groups.set(key,row);row.total++;
   const v=answers[i];
   if(v==null){row.blank++;return}
   if(v===q.answer)return;
   row.wrong++;
   const name=choice(q,v);
   row.choices.set(name,(row.choices.get(name)||0)+1);
  });
 }
 return [...groups.values()].filter(r=>r.wrong||r.blank)
  .sort((a,b)=>b.wrong-a.wrong||b.wrong/b.total-a.wrong/a.total||b.blank-a.blank||a.lesson-b.lesson)
  .map(({choices,...r})=>({...r,common:[...choices].sort((a,b)=>b[1]-a[1])[0]?.[0]}));
}
function latestScores(query,course,student,room){
 const scope=room?'AND user IN (SELECT u.id '+eligible+' AND l.room=?)':student==null?'':'AND user=?';
 const params=room?[course,room]:student==null?[]:[student];
 return query(`WITH latest AS (
   SELECT id,row_number() OVER(PARTITION BY user,lesson ORDER BY ended DESC,id DESC) pos
   FROM attempts WHERE ${finished} AND correct IS NOT NULL ${scope})
   SELECT user,lesson,correct,json_array_length(questions) total,ended,id FROM latest JOIN attempts USING(id)
   WHERE pos=1 AND json_array_length(questions)>0 ORDER BY lesson`,course,...params);
}
function groupScores(latest){
 const scores=new Map();
 for(const {user,...row} of latest){
  if(!scores.has(user))scores.set(user,[]);
  scores.get(user).push(row);
 }
 return scores;
}
function classRanks(people){
 const rooms=new Map(),ranks=new Map();
 for(const p of people){
  if(!p.room||p.average==null)continue;
  if(!rooms.has(p.room))rooms.set(p.room,[]);
  rooms.get(p.room).push(p);
 }
 for(const group of rooms.values()){
  group.sort((a,b)=>b.average-a.average);
  let position=1;
  group.forEach((p,i)=>{
   if(i&&Math.abs(p.average-group[i-1].average)>1e-10)position=i+1;
   ranks.set(p.id,{position,total:group.length});
  });
 }
 return ranks;
}
function lessonPlan(query,course,size){
 return query('SELECT CAST((slot-1)/? AS INTEGER)+1 lesson,count(*) total FROM questions WHERE course=? AND active=1 GROUP BY lesson ORDER BY lesson',size,course);
}
const meanScore=scores=>scores.length?scores.reduce((s,r)=>s+r.correct*100/r.total,0)/scores.length:null;
function assess(scores,plan){
 const average=meanScore(scores);
 const perfect=plan.length>0&&plan.every(p=>scores.some(s=>s.lesson===p.lesson&&s.total===p.total&&s.correct===s.total));
 const auto=average===null?null:perfect?'S':average>=80?'A':average>=60?'B':'C';
 return {average,auto};
}
export function pupilGrades({query,get,transact},student,role='user'){
 // Admins can study without a course grant. Scores and reviews still use the session owner.
 return transact(()=>(role==='admin'
  ?query('SELECT c.id,c.name,c.size,NULL room FROM courses c JOIN majors m ON m.id=c.major WHERE c.active=1 AND m.active=1 ORDER BY c.name')
  :query(`SELECT c.id,c.name,c.size,l.room FROM grants g JOIN courses c ON c.id=g.course JOIN majors m ON m.id=c.major AND m.active=1
  LEFT JOIN lookup_classes l ON l.owner=g.user WHERE g.user=? ORDER BY c.name`,student))
  .filter(c=>/IC3.*Spark.*Level\s*[123]\b/i.test(c.name)).map(({id,name,size,room})=>{
   const plan=lessonPlan(query,id,size);
   const grouped=groupScores(latestScores(query,id,student,room));
   const rank=room?classRanks(Array.from(grouped,([id,rows])=>({id,room,average:meanScore(rows)}))).get(student)??null:null;
   const scores=(grouped.get(student)??[]).map(({lesson,correct,total,ended,id:attempt})=>{
    const {blank}=get("SELECT count(*) blank FROM attempts a,json_each(a.answers) j WHERE a.id=? AND a.user=? AND j.type='null'",attempt,student);
    return {lesson,correct,total,ended,blank};
   });
   const review=get(`SELECT ${reviewGrade} grade,r.comment,r.stamp,trim(u.last||' '||u.first) author
    FROM testing_reviews r LEFT JOIN users u ON u.id=r.teacher WHERE r.student=? AND r.course=? ORDER BY r.id DESC LIMIT 1`,student,id);
   const assessment=assess(scores,plan);
   const hidden=role!=='admin'&&review?.grade==='D';
   const rating=hidden?{mode:null,effective:null}:ratingFor(review?.grade,assessment.auto);
   return {id,name,room,rank,lessons:plan.map(p=>p.lesson),scores,...assessment,...rating,
    review:hidden?{...review,grade:null}:review??null};
  }));
}
export function gradebook({get,query,run,transact,fail,now},teacher,data){
 const {course,student,action}=data;
 const c=Number.isSafeInteger(course)&&get('SELECT c.name,c.size FROM courses c JOIN majors m ON m.id=c.major AND m.active=1 WHERE c.id=?',course);
 if(!c||!/IC3.*Spark.*Level\s*[123]\b/i.test(c.name))fail(400,'Môn học không hợp lệ.');
 if(action!=='list'&&(!Number.isSafeInteger(student)||!get('SELECT u.id '+eligible+' AND u.id=?',course,student)))
  fail(404,'Học sinh không còn trong danh sách môn học.');
 if(action==='detail')return {
  mistakes:mistakes(query,course,student,c.size),
  history:query(`SELECT r.id,r.stamp,r.comment,r.average,${reviewGrade} grade,trim(u.last||' '||u.first) author
   FROM testing_reviews r LEFT JOIN users u ON r.teacher=u.id WHERE r.course=? AND r.student=? ORDER BY r.id DESC`,course,student)
 };
 if(!['list','save'].includes(action))fail(400,'Thao tác không hợp lệ.');
 return transact(()=>{
  const plan=lessonPlan(query,course,c.size);
  const scores=groupScores(latestScores(query,course));
  const people=query(`SELECT u.id,u.username,trim(u.last||' '||u.first) name,l.room,
    (SELECT max(id) FROM testing_reviews WHERE course=g.course AND student=u.id) revision ${eligible}`,course);
  const reviews=new Map(query(`SELECT id,${reviewGrade} grade FROM testing_reviews r WHERE id IN
   (SELECT max(id) FROM testing_reviews WHERE course=? GROUP BY student)`,course).map(r=>[r.id,r.grade]));
  for(const p of people){
   p.scores=scores.get(p.id)??[];
   Object.assign(p,assess(p.scores,plan));
   const selection=reviews.get(p.revision);
   Object.assign(p,ratingFor(selection,p.auto));
   p.grade=p.mode==='manual'?selection:null;
  }
  if(action==='save'){
   const p=people.find(r=>r.id===student);
   if(!p||p.revision!==data.revision||JSON.stringify(p.scores.map(r=>r.id))!==JSON.stringify(data.attempts))
    fail(409,'Điểm hoặc nhận xét đã thay đổi. Hãy tải lại bảng điểm.');
   if(typeof data.comment!=='string'||data.comment.length>500||
      (data.grade!==null&&!['S','A','B','C','D'].includes(data.grade)))fail(400,'Kiểm tra lại xếp loại và nhận xét.');
   run('INSERT INTO testing_reviews(student,course,teacher,stamp,average,rating,scale_version,comment) VALUES(?,?,?,?,?,?,2,?)',
    student,course,teacher.id,now(),p.average,data.grade,data.comment.trim());
   return {ok:true};
  }
  const lessons=plan.map(p=>p.lesson);
  const ranks=classRanks(people);
  for(const p of people)p.rank=ranks.get(p.id)??null;
  return {people,lessons};
 });
}
