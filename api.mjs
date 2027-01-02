import {manageShop} from './shop-policy.mjs';
import {skillFor} from './spark-skills.mjs';
import {learningInsights} from './learning-insights.mjs';
import {passwordRecovery,defaultPassword} from './password-recovery.mjs';
import {checkChat} from './guardian-chat.mjs';
import {community} from './community.mjs';
import {profiles} from './profiles.mjs';
import {lumiPlay,stationPeople} from './lumi-play.mjs';
import {stationAdmin,stationRead,enroll,candidates,pilotProof} from './classroom.mjs';
import {classroomViews} from './classroom-views.mjs';
import {rankingQuery,readPlan,localRead,visibleNotice,eventPrefix,onlineSql,equippedAvatar} from './cloud/reads.mjs';
import {giftService} from './gift-codes.mjs';
import {logos,suggestedLogo} from './course-logos.mjs';
import {pushReady,mailReady,validDevice,sendDevicePush} from './admin-delivery.mjs';
import {choiceCount,decodeChoice,encodeChoice,fixedColumns,reviewKey} from './answer-code.mjs';
import {rewards} from './student-rewards.mjs';
import {interactionReport,liveReport,onlineStudentsQuery} from './cloud/live-presence.mjs';
import { createHmac, createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
class HttpError extends Error { constructor(status,message) { super(message); this.status = status; } }
const fail = (code, message) => { throw new HttpError(code, message); };
const json = JSON.stringify;
const parse = JSON.parse;

const derive = promisify(scrypt);
const digest = value => createHash('sha256').update(value).digest('hex');

async function hash(value) {
 const salt = randomBytes(16).toString('hex');
 return salt + ':' + Buffer.from(await derive(value, salt, 64)).toString('hex');
}
async function matches(value, stored) {
 if(stored.startsWith('temporary:'))return false;
 const [salt, key] = stored.split(':');
 return timingSafeEqual(Buffer.from(key, 'hex'), Buffer.from(await derive(value, salt, 64)));
}
const searchText=value=>value.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replaceAll('đ','d');
import { subjectStudio } from './subject-ui.mjs';
const failures = new Map();
const dummyPassword = '00000000000000000000000000000000:' + '00'.repeat(64);
// Only used by the staging request queue. Never reuse a result across requests
// or after a password change. Authorization and throttling stay in the login route.
const pendingChecks=new WeakMap();
export function prepareLogin(req,data,db){
 if(data.action==='pin-status'||data.action==='pin')return;
 const limit=failures.get(req.socket.remoteAddress);
 if(limit?.until>Date.now()&&limit.count>=10)return;
 const name=typeof data.username==='string'?data.username.trim():'';
 if(!name||name.length>48)return;
 const raw=typeof data.password==='string'&&data.password.length<=128?data.password:'';
 const stored=db.prepare('SELECT password FROM users WHERE username=?').get(name)?.password||dummyPassword;
 const check=matches(raw,stored);
 check.catch(()=>{});
 pendingChecks.set(req,{raw,stored,check});
}
// Optional, one-shot registration for the local launcher. Pages uses its own lifecycle.
let localReady;
export function onLocalApiReady(callback){localReady=callback}
export function createApi({roomFactory,lookupFactory,now=Date.now,query,get,run,transact,notifyChat,secureCookie,env={},guardianPending=()=>false,queuePush=()=>{},mirrored=()=>false}) {
const gifts=giftService({query,get,run,transact,fail});
const views=roomFactory&&classroomViews({get,fail,now,digest});
// Temporary, single-use continuation of an existing HttpOnly student session.
const handoffs=new Map();
function handoffStation(req){
 const id=req.headers['x-lumi-station'],instance=req.headers['x-lumi-instance'],time=now();
 if(!req.lumiStudentLan||!views||!id||!instance)return;
 const row=get('SELECT m.secret FROM play_stations m JOIN station_agent a ON m.id=a.id WHERE m.id=? AND a.instance=? AND a.stamp>?',id,instance,time-20000);
 if(row&&[time,time-15000].some(t=>pilotProof(row.secret,t)===req.headers['x-lumi-pilot']))
  return {id,instance,secret:row.secret};
}
// System entries share the delivery/read lifecycle, but never interpret admin text as actions.
function rewardNotice(owner,kind,body,course){
 run('INSERT INTO user_notices(recipient,body,sent) VALUES(?,?,?)',owner,eventPrefix+json({kind,body,course}),now());
 notifyChat(owner,'notice');
}
const wallet=rewards({clock:now,query,get,run,transact,fail,rewardNotice});
const personal=profiles({clock:now,get,query,run,transact,fail,rewardNotice,wallet,digest,notifyChat,eventPrefix});
const studio = subjectStudio({query,get,run,transact,fail,kv:!!env.MEDIA});
const rooms=roomFactory?.({get,query,run,transact,fail,now,access,studio,required,count,snapshot,shuffle,shuffleOptions,visibleQuestion,choiceCount});
function required(value, label, max = 200) {
 const result = typeof value === 'string' ? value.trim() : '';
 if (!result || result.length > max) fail(400, label + ' bắt buộc, tối đa ' + max + ' ký tự.');
 return result;
}
function count(value, min, max, label) {
 if (!Number.isSafeInteger(value) || value < min || value > max) fail(400, label + ' phải từ ' + min + ' đến ' + max + '.');
 return value;
}
function password(value,minLength=8) {
 if (typeof value !== 'string' || value.length < minLength || value.length > 128) fail(400,'Mật khẩu cần '+minLength+'–128 ký tự.');
 return value;
}
function flag(value) { return value === false || value === 0 ? 0 : 1; }
function userOf(req) {
 const token = /(?:^|;\s*)study_session=([0-9a-f]{64})(?:;|$)/.exec(req.headers.cookie || '')?.[1];
 if (!token) return null;
 const sessionKey = digest(token);
 const user = get('SELECT u.* FROM sessions s JOIN users u ON s.user=u.id WHERE s.key=? AND s.expires>? AND u.active=1',sessionKey,now());
 if (!user) return null;
 if (now() - user.seen > 20_000) run('UPDATE users SET seen=? WHERE id=?',now(),user.id);
 return { ...user, sessionKey };
}
const cleanUser = user => ({ ...(lookupFactory&&user.role==="admin"?{localGrades:true}:{}), ...(lookupFactory&&user.role==="user"?{pupilGrades:true}:{}), ...(rooms?{examRooms:true}:{}),id:user.id, first:user.first, last:user.last, username:user.username, email:user.email, role:user.role });
const publicCookie = (value, seconds) => 'study_session=' + value + '; Path=/; HttpOnly; SameSite=Lax' + (seconds === null ? '' : '; Max-Age=' + seconds) + (secureCookie ? '; Secure' : '');
const courseFields='c.*,(SELECT logo FROM course_logos WHERE course=c.id) AS logo,t.testing_minutes,CAST(ROUND(t.testing_minutes*60) AS INTEGER) AS testing_seconds';
const courseFrom=' FROM courses c LEFT JOIN course_timing t ON t.course=c.id';
function access(user,id){
 const admin=user.role==='admin';
 const course=get('SELECT '+courseFields+courseFrom+' WHERE c.id=? AND c.active=1 AND NOT EXISTS (SELECT 1 FROM majors WHERE id=c.major AND active=0)'+
   (admin?'':' AND EXISTS (SELECT 1 FROM grants g WHERE g.course=c.id AND g.user=?)'),id,...(admin?[]:[user.id]));
 if(!course)fail(404,'Không tìm thấy môn học được cấp quyền.');
 return course;
}
function presence() {
 const time=now();
 const row = get('SELECT COUNT(*) AS total, COUNT(CASE WHEN '+onlineSql+' THEN 1 END) AS online FROM users WHERE active=1',time-90_000,time);
 return { online:row.online, offline:row.total-row.online };
}
function nextSlot(course) {
 return get('SELECT COALESCE(MAX(slot),0)+1 AS slot FROM questions WHERE course=?',course).slot;
}
function unpackOptions(raw) {
 const stored=parse(raw);
 return Array.isArray(stored)?{options:stored}:stored;
}
function snapshot(row, size) {
 return { id:row.id, body:row.body, ...unpackOptions(row.options), answer:row.answer, explanation:row.explanation, source:row.source, lesson:Math.ceil(row.slot/size) };
}
const signatureFor = items => digest(json(items.map(q=>q.id)));
const usesSparkPractice = course => /^IC3 Spark Level [123]$/i.test(course.name);
function shuffle(items) {
 for (let i=items.length-1;i>0;i--) {
  const j=randomInt(i+1);
  [items[i],items[j]]=[items[j],items[i]];
 }
 return items;
}
// Use the last displayed order as the reference, or the authored order on first use.
function freshOrder(values,previous){
 const order=shuffle(values.map((_,i)=>i));
 if(order.length<2)return order;
 const reference=previous??values;
 const fixed=order.map((i,pos)=>values[i]===reference[pos]?pos:-1).filter(pos=>pos>=0);
 if(fixed.length===1){
  const at=fixed[0],other=(at+1+randomInt(order.length-1))%order.length;
  [order[at],order[other]]=[order[other],order[at]];
 }else if(fixed.length>1){
  shuffle(fixed);
  const first=order[fixed[0]];
  for(let i=1;i<fixed.length;i++)order[fixed[i-1]]=order[fixed[i]];
  order[fixed.at(-1)]=first;
 }
 return order;
}
function shuffleOptions(q,previous){
 const spec=q.interaction;
 const labels=spec?.labels??q.options;
 const order=(spec&&fixedColumns(spec))||freshOrder(labels,previous?.interaction?.labels??previous?.options);
 const shuffled=order.map(i=>labels[i]);
 if(!spec)return {...q,options:shuffled,answer:order.indexOf(q.answer)};
 const rowOrder=freshOrder(spec.rows,previous?.interaction?.rows);
 const mapped=decodeChoice(q,q.answer).map(i=>order.indexOf(i));
 const solution=spec.kind==='multi'?mapped.sort((a,b)=>a-b):rowOrder.map(i=>mapped[i]);
 const answer=encodeChoice(q,solution);
 if(answer<0)return q;
 return {...q,interaction:{...spec,labels:shuffled,rows:rowOrder.map(i=>spec.rows[i])},answer};
}
function pruneDeletedQuestions() {
 run('DELETE FROM mistakes WHERE NOT EXISTS (SELECT 1 FROM questions q WHERE q.id=mistakes.question)');
 const active=query(`SELECT * FROM attempts a WHERE ended IS NULL AND EXISTS (
  SELECT 1 FROM json_each(a.questions) item WHERE NOT EXISTS
  (SELECT 1 FROM questions q WHERE q.id=json_extract(item.value,'$.id')))`);
 for (const a of active) {
  const questions=parse(a.questions), answers=parse(a.answers), marks=new Set(parse(a.marks));
  const keep=query(`SELECT CAST(item.key AS INTEGER) AS i FROM json_each(?) item
   JOIN questions q ON q.id=json_extract(item.value,'$.id') ORDER BY i`,a.questions).map(row=>row.i);
  if (!keep.length) { run('DELETE FROM attempts WHERE id=? AND ended IS NULL',a.id); continue; }
  const remaining=keep.map(i=>questions[i]);
  const next=keep.findIndex(i=>i>=a.position);
  run('UPDATE attempts SET questions=?,answers=?,marks=?,position=?,signature=? WHERE id=?',
   json(remaining),json(keep.map(i=>answers[i])),json(keep.flatMap((i,n)=>marks.has(i)?[n]:[])),
   next<0?keep.length-1:next,signatureFor(query('SELECT id FROM questions WHERE id IN (SELECT value FROM json_each(?)) ORDER BY slot',json(remaining.map(q=>q.id)))),a.id);
 }
}
function groupsFor(items) {
 const groups = new Map();
 for (const q of items) {
  if (!groups.has(q.lesson)) groups.set(q.lesson,[]);
  groups.get(q.lesson).push(q);
 }
 return groups;
}
const dateOf = value => new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(value);
function mistakeList(user, course,lesson) {
 const currentLesson='COALESCE((q.slot+c.size-1)/c.size,m.lesson)';
 return query(`SELECT m.snapshot,m.choice,${currentLesson} AS lesson FROM mistakes m JOIN courses c ON c.id=m.course
  LEFT JOIN questions q ON q.id=m.question AND q.course=m.course WHERE m.user=? AND m.course=?`+
  (lesson?' AND '+currentLesson+'=?':'')+' ORDER BY m.lesson,m.question',user.id,course.id,...(lesson?[lesson]:[]))
  .map(row=>({ ...parse(row.snapshot), lesson:row.lesson, previous:row.choice }));
}
function summary(a,size) {
 return { id:a.id, course:a.course, lesson:a.lesson, mode:a.mode, size, started:a.started, ended:a.ended, correct:a.correct,
  wrong:a.ended ? size-a.correct : null, percent:a.percent, duration:a.ended ? Math.round((a.ended-a.started)/1000) : null };
}
function attemptOf(user,id) {
 const row = get('SELECT * FROM attempts WHERE id=? AND user=?',id,user.id);
 if (!row || !['training','testing'].includes(row.mode)) fail(404,'Không tìm thấy lượt làm.');
 access(user,row.course);
 return row;
}
function finish(candidate, time = now()) {
 let changed=false;
 const result=transact(()=>{
  const a = get('SELECT * FROM attempts WHERE id=?',candidate.id);
  if (a.ended) return a;
  const questions = parse(a.questions);
  const answers = parse(a.answers);
  const deferred=mirrored(a.user);
  if(deferred)run('UPDATE lumi_mirrors SET writing=1 WHERE owner=?',a.user);
  const baseline=deferred?{}:wallet.learning.freeze(a.user);
  baseline.newDay=!get('SELECT 1 FROM Streak WHERE owner=? AND day=?',a.user,Math.floor((Math.min(time,a.deadline??time)+25200000)/86400000));
  changed=true;
  const correct = questions.filter((q,i)=>answers[i] === q.answer).length;
  run('UPDATE attempts SET ended=?,correct=?,percent=? WHERE id=?',Math.min(time,a.deadline ?? time),correct,100*correct/questions.length,a.id);
  if (a.mode === 'testing') {
   const student=get("SELECT trim(last||' '||first) AS name,username FROM users WHERE id=? AND role='user'",a.user);
   if(student){
    run("INSERT INTO admin_exam_alerts(viewer,attempt) SELECT id,? FROM users WHERE role='admin' AND active=1",a.id);
    const course=get('SELECT name FROM courses WHERE id=?',a.course).name;
    const mode='Testing · Bài '+a.lesson;
    const ended=Math.min(time,a.deadline??time);
    const summary=[student.name+' ('+student.username+')',course+' · '+mode,'Đúng '+correct+'/'+questions.length+' câu ('+Math.round(100*correct/questions.length)+'%)',
      'Nộp lúc '+new Date(ended).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})+' · Mã bài làm #'+a.id].join('\n');
    run('INSERT INTO exam_mail(id,attempt,summary,due) VALUES(?,?,?,?)',randomBytes(16).toString('hex'),a.id,summary,now());
   }
   run(`INSERT INTO mistakes(user,course,question,lesson,snapshot,choice)
    SELECT a.user,a.course,item.value->>'$.id',COALESCE((q.slot+c.size-1)/c.size,item.value->>'$.lesson'),
     item.value,ans.value FROM attempts a JOIN courses c ON c.id=a.course
     JOIN json_each(a.questions) item JOIN json_each(a.answers) ans ON ans.key=item.key
     LEFT JOIN questions q ON q.id=item.value->>'$.id' AND q.course=a.course
     WHERE a.id=? AND ans.value IS NOT (item.value->>'$.answer')
     ON CONFLICT(user,course,question) DO UPDATE SET lesson=excluded.lesson,snapshot=excluded.snapshot,choice=excluded.choice`,a.id);
  }
  if(deferred){
   // Revert only the two legacy triggers inside this same submission transaction.
   const legacy=get('SELECT points FROM attempt_points WHERE id=?',a.id)?.points;
   if(legacy)for(const table of ['point_balance','rank_points'])
    run('UPDATE '+table+' SET amount=amount-? WHERE owner=?',legacy,a.user);
   if(baseline.newDay)run('DELETE FROM Streak WHERE owner=? AND day=?',a.user,Math.floor((Math.min(time,a.deadline??time)+25200000)/86400000));
   run('UPDATE lumi_mirrors SET writing=0 WHERE owner=?',a.user);
   return get('SELECT * FROM attempts WHERE id=?',a.id);
  }
  const captureRewards=wallet.learning.settle(a,correct,questions.length,answers.every(v=>v!==null),Math.min(time,a.deadline??time),baseline);
  wallet.awardBonuses(a.user,a.course);
  captureRewards();
  return get('SELECT * FROM attempts WHERE id=?',a.id);
 });
 if(changed) notifyChat(null,'submission');
 return result;
}
function expire(a) { return !a.ended && a.deadline && a.deadline <= now() ? finish(a) : a; }
function expireDue(user, course) {
 for (const a of query('SELECT * FROM attempts WHERE user=? AND course=? AND mode=\'testing\' AND ended IS NULL AND deadline<=?',user.id,course.id,now())) finish(a);
}
function visibleQuestion(q, mode, graded) {
 const { answer, explanation, source, previous, ...visible } = q;
 if (graded) return { ...visible, answer, explanation, source };
 // Training checks the first choice locally while the server persists it.
 return mode === 'training' ? { ...visible, answer } : visible;
}
function visibleAttempt(a) {
 const answers = parse(a.answers);
 const questions = parse(a.questions).map((q,i) =>
  visibleQuestion(q,a.mode,a.ended || (a.mode === 'training' && answers[i] !== null))
 );
 const earned=a.ended?get('SELECT points,xp,rate FROM learning_log WHERE attempt=?',a.id):null;
 const points=a.ended ? earned?.points??get('SELECT points FROM attempt_points WHERE id=?',a.id)?.points??0 : null;
 const rewardPending=a.ended&&!earned&&mirrored(a.user)&&get('SELECT 1 FROM lumi_outbox WHERE attempt=? AND delivered IS NULL',a.id);
 return { ...summary(a,questions.length), ...(rewardPending?{rewardPending:true}:{}),points:rewardPending?0:points,receipt:earned?JSON.parse(get('SELECT body FROM learning_receipts WHERE attempt=?',a.id)?.body??'null'):null,xp:earned?.xp,rate:earned?.rate, version:a.signature, deadline:a.deadline, serverTime:now(), answers, marks:parse(a.marks), position:a.position, questions };
}
function start(user,data) {
 const course = access(user,data.course);
 studio.requireFeature(course.id,data.mode);
 if (!['training','testing'].includes(data.mode)) fail(400,'Chế độ làm bài không hợp lệ.');
 const lesson = count(data.lesson,1,100000,'Số bài');
 if(lesson>1 && user.role!=='admin' && usesSparkPractice(course)){
  const target=skillHome(user,course).lessons.find(l=>l.number===lesson);
  if(target?.lockedBy)fail(403,'Cần đạt trên 70% Testing ở Bài '+target.lockedBy+' để học tiếp.');
 }
 const scopedPractice=data.mode==='training' && usesSparkPractice(course);
 const resume=(signature=null)=>get(`SELECT * FROM attempts WHERE user=? AND course=? AND mode=? AND lesson IS ?
  AND ended IS NULL AND (? IS NULL OR signature=?) ORDER BY id DESC LIMIT 1`,user.id,course.id,data.mode,lesson,signature,signature);
 if(!scopedPractice){
  const previous=resume();
  if(previous)return visibleAttempt(expire(previous));
 }
 let chosen=query('SELECT * FROM questions WHERE course=? AND active=1 AND slot BETWEEN ? AND ? ORDER BY slot',course.id,(lesson-1)*course.size+1,lesson*course.size).map(q=>snapshot(q,course.size));
 if (!chosen.length) fail(400,'Bài này chưa có câu hỏi đang mở.');
 const signature=signatureFor(chosen);
 if(scopedPractice){
  const previous=resume(signature);
  if(previous)return visibleAttempt(previous);
 }
 {
  const last=get(`SELECT questions FROM attempts WHERE user=? AND course=? AND mode=? AND lesson=? AND ended IS NOT NULL
   ORDER BY started DESC,id DESC LIMIT 1`,user.id,course.id,data.mode,lesson);
  const prior=last?parse(last.questions):undefined;
  const byId=new Map(prior?.map(q=>[q.id,q]));
  if(data.mode==='testing'){
   const order=freshOrder(chosen.map(q=>q.id),prior?.map(q=>q.id));
   chosen=order.map(i=>chosen[i]);
  }
  chosen=chosen.map(q=>shuffleOptions(q,byId.get(q.id)));
 }
 let marks=[];
 if (data.mode==='training') {
  const saved=new Set(query('SELECT question FROM training_bookmarks WHERE user=? AND question IN (SELECT value FROM json_each(?))',user.id,json(chosen.map(q=>q.id))).map(b=>b.question));
  marks=chosen.flatMap((q,i)=>saved.has(q.id)?[i]:[]);
 }
 const started = now();
 const duration = data.mode === 'testing' ? chosen.length*(course.testing_seconds??90) : null;
 const id = Number(run('INSERT INTO attempts(user,course,lesson,signature,mode,questions,answers,marks,position,started,deadline) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
  user.id,course.id,lesson,signature,data.mode,json(chosen),json(chosen.map(()=>null)),json(marks),0,started,duration ? started+duration*1000 : null).lastInsertRowid);
 notifyChat(null,'submission');
 const questions=chosen.map(q=>visibleQuestion(q,data.mode,false));
 return {...summary({id,course:course.id,mode:data.mode,lesson,started,ended:null,correct:null,percent:null},questions.length),
  version:signature,deadline:duration?started+duration*1000:null,serverTime:now(),answers:questions.map(()=>null),marks,position:0,questions};
}
function skillHome(user, course) {
 expireDue(user,course);
 const items=query('SELECT id,slot,CAST((slot+?-1)/? AS INTEGER) AS lesson FROM questions WHERE course=? AND active=1 ORDER BY slot',course.size,course.size,course.id);
 // Count each practiced question once, even after retries or changes to lesson size.
 const practiced=usesSparkPractice(course)?new Set(query(`
  SELECT DISTINCT item.value->>'$.id' AS id FROM attempts a JOIN json_each(a.questions) item
  WHERE a.user=? AND a.course=? AND a.mode='training'
  AND json_extract(a.answers,'$['||item.key||']') IS NOT NULL
 `,user.id,course.id).map(row=>row.id)):null;
 const sessions = query('SELECT mode,lesson,started,ended,percent,signature FROM attempts WHERE user=? AND course=? AND mode IN (\'training\',\'testing\') ORDER BY id DESC',user.id,course.id);
 const tests = sessions.filter(a=>a.ended && a.mode === 'testing');
 const lessons = Array.from(groupsFor(items),([number,questions])=>{
  const signature=signatureFor(questions);
  const own = tests.filter(a=>a.signature===signature);
  const best = Math.max(0,...own.map(a=>a.percent));
  const practice=sessions.find(a=>a.mode==='training' && a.ended && a.signature===signature);
  return { number, count:questions.length, best, completed:best>=90, tested:own.length>0,
   ...(practiced?{practiceAnswered:questions.filter(q=>practiced.has(q.id)).length,
    firstSlot:questions[0].slot,lastSlot:questions.at(-1).slot}:{}),
   ...(practice?{practiceScore:practice.percent}:{}),
   pending:sessions.filter(a=>a.lesson===number && !a.ended &&
    (!practiced || a.mode!=='training' || a.signature===signature)).map(a=>a.mode) };
 });
 const wrong=query(`SELECT COALESCE(CAST((q.slot+?-1)/? AS INTEGER),m.lesson) AS lesson,COUNT(*) AS total FROM mistakes m
  LEFT JOIN questions q ON q.id=m.question AND q.course=m.course WHERE m.user=? AND m.course=? GROUP BY 1 ORDER BY 1`,course.size,course.size,user.id,course.id);
 const allDays = new Map();
 const calendar = {};
 for (const a of sessions.filter(a=>a.ended)) {
  const day = dateOf(a.ended);
  const key = day + ':' + a.lesson;
  const number = (allDays.get(key)||0)+1;
  allDays.set(key,number);
  calendar[day]=Math.max(calendar[day]||0, Math.min(2,number));
 }
 const ui=studio.published(course.id);
 if(practiced && user.role!=='admin' && ui?.flags?.testing!==false){
  let prerequisite;
  for(const lesson of lessons){
   if(prerequisite)lesson.lockedBy=prerequisite;
   else if(lesson.best<=70)prerequisite=lesson.number;
  }
 }
 const ranking=ui?.flags?.ranking && ui.widgets.includes('ranking') ? query(
  "SELECT u.first AS name,ROUND(AVG(a.percent),1) AS score FROM attempts a JOIN users u ON u.id=a.user WHERE a.course=? AND a.ended IS NOT NULL AND a.mode='testing' AND u.active=1 GROUP BY u.id ORDER BY score DESC,COUNT(*) DESC,u.id LIMIT 10",course.id) : [];
 return { ui, ranking, course, lessons, wrong, calendar, bank:items.length,
  stats:{ count:tests.length, attempts:sessions.filter(a=>a.ended).length, best:tests.reduce((best,a)=>Math.max(best,a.percent),0), reviewCount:wrong.reduce((sum,item)=>sum+item.total,0),
   completionPercent:lessons.length?100*lessons.filter(l=>l.completed).length/lessons.length:0,
   studyHours:sessions.reduce((ms,a)=>ms+(a.ended?Math.max(0,a.ended-a.started):0),0)/3_600_000 } };
}
function attemptsHistory(user,course,url) {
 expireDue(user,course);
 const lesson = Number(url.searchParams.get('lesson'));
 return query('SELECT id,course,lesson,mode,started,ended,correct,percent,json_array_length(marks) AS bookmarkCount,json_array_length(answers) AS size FROM attempts WHERE user=? AND course=? AND mode=? AND lesson IS ? AND ended IS NOT NULL ORDER BY ended DESC,id DESC',user.id,course.id,'testing',lesson).map(a=>({...summary(a,a.size),bookmarkCount:a.bookmarkCount}));
}
function reviewItems(user,course,url) {
 const attempt = url.searchParams.get('attempt');
 if (attempt) {
  const a = attemptOf(user,Number(attempt));
  if (a.course !== course.id || !a.ended || a.mode==='training') fail(404,'Không tìm thấy lượt cần ôn.');
  const answers = parse(a.answers);
  const available=new Set(query('SELECT id FROM questions').map(row=>row.id));
  return parse(a.questions).flatMap((q,i)=>available.has(q.id)&&q.answer!==answers[i]?[{...q, previous:answers[i]}]:[]);
 }
 const lesson = Number(url.searchParams.get('lesson'));
 const items=mistakeList(user,course,lesson);
 if(!url.searchParams.has('skill'))return items;
 const skill=count(Number(url.searchParams.get('skill')),0,7,'Chủ đề');
 const skills=rooms?.skills();
 return items.filter(q=>skillFor({source:q.source,skill:q.skill??skills?.get(q.id)})===skill);
}
function adminQuestions() {
 const skills=rooms?.skills();
 return query('SELECT q.*,c.name AS courseName,m.name AS majorName,c.size FROM questions q JOIN courses c ON c.id=q.course JOIN majors m ON m.id=c.major WHERE m.active=1 ORDER BY q.id').map(q=>({...q,...unpackOptions(q.options),skill:skills?.get(q.id),lesson:Math.ceil(q.slot/q.size)}));
}
function adminData(summary=false) {
 const grants=new Map();
 for(const row of query('SELECT g.user,g.course FROM grants g JOIN courses c ON c.id=g.course JOIN majors m ON m.id=c.major WHERE m.active=1 ORDER BY g.user,g.course')){
  if(!grants.has(row.user))grants.set(row.user,[]);
  grants.get(row.user).push(row.course);
 }
 return {
  giftcodes:gifts.list(),
  majors:query('SELECT m.id,m.name,m.active,(SELECT banner FROM major_banners WHERE major=m.id) AS banner,COUNT(c.id) AS total FROM majors m LEFT JOIN courses c ON c.major=m.id GROUP BY m.id ORDER BY m.name'),
  courses:query('SELECT c.*,(SELECT logo FROM course_logos WHERE course=c.id) AS logo,m.name AS majorName,t.testing_minutes,CAST(ROUND(t.testing_minutes*60) AS INTEGER) AS testing_seconds, COUNT(CASE WHEN q.active=1 THEN 1 END) AS total, COALESCE(MAX(q.slot),0) AS extent FROM courses c JOIN majors m ON m.id=c.major LEFT JOIN course_timing t ON t.course=c.id LEFT JOIN questions q ON c.id=q.course WHERE m.active=1 GROUP BY c.id ORDER BY c.id'),
  ...(summary?{questions:[],questionCount:get('SELECT COUNT(*) AS n FROM questions q JOIN courses c ON c.id=q.course JOIN majors m ON m.id=c.major WHERE m.active=1')?.n??0}:{questions:adminQuestions()}),
  users:wallet.withStreaks(query('SELECT id,username,first,last,email,role,created,active,seen,('+onlineSql+') AS online, (SELECT amount FROM point_balance WHERE owner=users.id) AS points, (SELECT amount FROM coin_balance WHERE owner=users.id) AS coins, '+equippedAvatar+' FROM users ORDER BY id',now()-90_000,now())).map(u=>({...u, grants:grants.get(u.id)??[]}))
 };
}
function courseWrite(data,id) {
 const name = required(data.name,'Tên môn học');
 const size = count(data.size,20,50,'Số câu mỗi bài');
 const timing=data.testingMinutes!==undefined || data.testingSeconds!==undefined;
 // Keep existing minute-based records readable and accept older clients.
 let testing=null;
 if (data.testingSeconds!=null) testing=count(data.testingSeconds,1,86400,'Thời gian Testing (giây/câu)')/60;
 else if (data.testingSeconds===undefined && data.testingMinutes!=null) testing=count(data.testingMinutes,1,1440,'Thời gian Testing (phút)');
 return transact(()=>{
 const available=data.major===undefined && !id?query('SELECT id FROM majors LIMIT 2'):[];
 const major=data.major??(id?get('SELECT major FROM courses WHERE id=?',id)?.major:available.length===1?available[0].id:null);
 if (!Number.isSafeInteger(major) || !get('SELECT id FROM majors WHERE id=?',major)) fail(400,'Chọn ngành của môn học.');
 const active = flag(data.active);
 const previous=id?get('SELECT name FROM courses WHERE id=?',id):null;
 let logo=data.logo;
 if(logo!==undefined){
  const upload=typeof logo==='string'&&/^\/api\/ui-image\/([1-9]\d*)$/.exec(logo);
  if(!logos.some(([key])=>logo===key)&&!(upload&&get("SELECT id FROM ui_assets WHERE id=? AND (url LIKE 'data:image/png;base64,%' OR url LIKE 'kv:%')",Number(upload[1]))))
   fail(400,'Biểu tượng môn học không hợp lệ.');
 }
 if (id) run('UPDATE courses SET name=?,size=?,major=?,active=COALESCE(?,active) WHERE id=?',name,size,major,data.active===undefined?null:active,id);
 else id = Number(run(`INSERT INTO courses(id,name,size,active,major)
  SELECT MAX(COALESCE((SELECT MAX(id) FROM courses),0),COALESCE((SELECT highest_deleted FROM course_id_watermark),0))+1,?,?,?,?`,name,size,active,major).lastInsertRowid);
 if (!get('SELECT id FROM courses WHERE id=?',id)) fail(404,'Không tìm thấy môn học.');
 if(logo===undefined)run('INSERT OR IGNORE INTO course_logos(course,logo) VALUES(?,?)',id,suggestedLogo(previous?.name??name));
 else run('INSERT INTO course_logos(course,logo) VALUES(?,?) ON CONFLICT(course) DO UPDATE SET logo=excluded.logo',id,logo);
 if (timing) run('INSERT INTO course_timing(course,testing_minutes) VALUES (?,?) ON CONFLICT(course) DO UPDATE SET testing_minutes=excluded.testing_minutes',id,testing);
 return { id };
 });
}
// Keep the single numeric choice used by attempts, grading and review snapshots.
function encodeAnswer(spec,image){
 if(!spec||!['choice','select','matrix'].includes(spec.kind))fail(400,'Kiểu câu hỏi không hợp lệ.');
 const {kind}=spec;
 if(!Array.isArray(spec.labels)||spec.labels.length<2||spec.labels.length>26)fail(400,'Nhập 2–26 lựa chọn.');
 const labels=spec.labels.map(label=>required(label,'Lựa chọn',1500));
 if(new Set(labels).size!==labels.length)fail(400,'Các lựa chọn không được trùng nhau.');
 if(!Array.isArray(spec.solution)||!spec.solution.length||spec.solution.length>26)fail(400,'Hãy chọn đáp án đúng.');
 const solution=spec.solution.map((v,i)=>count(v,0,labels.length-1,'Đáp án '+(i+1)));
 const multi=kind==='choice';
 const distinct=kind==='select'&&spec.distinct===true;
 if((multi||distinct)&&new Set(solution).size!==solution.length)fail(400,'Mỗi phương án chỉ được chọn một lần.');
 if(multi&&solution.length===1)return {options:image?{options:labels,image}:labels,answer:solution[0]};
 if(!multi&&(!Array.isArray(spec.rows)||spec.rows.length!==solution.length))fail(400,'Chọn đáp án đúng cho từng dòng.');
 const rows=multi?[]:spec.rows.map(r=>required(r,'Nội dung dòng',4000));
 const interaction={kind:multi?'multi':kind,rows,labels,distinct};
 if(kind==='select'&&typeof spec.puzzle==='boolean'){
  if(spec.puzzle){
   if(!distinct||rows.length!==labels.length||rows.length>7)fail(400,'Câu ghép nối cần 2–7 cặp, mỗi thẻ dùng một lần.');
   if(new Set(rows).size!==rows.length)fail(400,'Nội dung bên trái không được trùng nhau.');
  }
  interaction.puzzle=spec.puzzle;
 }
 if(kind==='matrix'&&spec.custom===true)interaction.custom=true;
 if(kind==='matrix'&&labels.length**rows.length>16384){
  if(!Number.isSafeInteger(labels.length**rows.length))fail(400,'Bảng quá lớn. Hãy giảm số dòng hoặc tách thành hai câu.');
  interaction.compact=true;
  const options={options:[],interaction,...(image?{image}:{})};
  return {options,answer:encodeChoice(options,solution)};
 }
 if(multi)solution.sort((a,b)=>a-b);
 const options=[];
 const tuple=[];
 function visit(){
  if(tuple.length===solution.length){
   if(options.length>=16384)fail(400,'Quá nhiều tổ hợp đáp án. Hãy giảm số dòng, số lựa chọn hoặc tách câu hỏi.');
   options.push(tuple.join(','));
   return;
  }
  const first=multi&&tuple.length?tuple.at(-1)+1:0;
  const end=multi?labels.length-(solution.length-tuple.length)+1:labels.length;
  for(let i=first;i<end;i++){
   if(distinct&&tuple.includes(i))continue;
   tuple.push(i);
   visit();
   tuple.pop();
  }
 }
 visit();
 const answer=options.indexOf(solution.join(','));
 if(answer<0)fail(400,'Đáp án không hợp lệ.');
 if(multi)interaction.limit=solution.length;
 return {options:{options,interaction,...(image?{image}:{})},answer};
}
function questionFields(data, stored) {
 if (!data || typeof data!=='object') fail(400,'Nội dung câu hỏi không hợp lệ.');
 const body = required(data.body,'Câu hỏi',4000);
 if(data.answerSpec!==undefined){
  return {body,...encodeAnswer(data.answerSpec,stored?.image),
   explanation:required(data.explanation,'Diễn giải đáp án',6000),
   source:typeof data.source==='string'?data.source.trim().slice(0,250):''};
 }
 if (!stored?.interaction && (!Array.isArray(data.options) || data.options.length < 2 || data.options.length > 26)) fail(400,'Nhập 2–26 lựa chọn.');
 const options = stored?.interaction ? stored.options : data.options.map(o=>required(o,'Lựa chọn',1500));
 const answer = count(data.answer,0,(stored?.interaction?choiceCount(stored):options.length)-1,'Đáp án');
 const explanation = required(data.explanation,'Diễn giải đáp án',6000);
 const source = typeof data.source==='string' ? data.source.trim().slice(0,250) : '';
 return {body,options,answer,explanation,source};
}
function questionCourse(data) {
 count(data.course,1,Number.MAX_SAFE_INTEGER,'Môn học');
 const course=get('SELECT * FROM courses WHERE id=?',data.course);
 if (!course) fail(400,'Chọn môn học hợp lệ.');
 return course;
}
// One delivery per import, even if a batch opens several lessons.
function announceLessons(course,slot,length){
 if(!course.active||get('SELECT 1 FROM majors WHERE id=? AND active=0',course.major))return;
 const first=Math.ceil((slot-1)/course.size)+1,last=Math.ceil((slot+length-1)/course.size);
 if(first>last)return;
 const body=(first===last?'Bài '+first:'Bài '+first+' – '+last)+' đã mở · '+course.name;
 const info=eventPrefix+json({kind:'lesson',body,course:course.id});
 const result=run(`INSERT INTO user_notices(recipient,body,sent)
  SELECT u.id,?,? FROM users u JOIN grants g ON g.user=u.id
  WHERE g.course=? AND u.role='user' AND u.active=1`,info,now(),course.id);
 if(result.changes)notifyChat(new Set(query('SELECT user FROM grants WHERE course=?',course.id).map(g=>g.user)),'notice');
}
function addQuestions(data) {
 const course=questionCourse(data);
 if (!Array.isArray(data.questions) || !data.questions.length) fail(400,'Nhập ít nhất một câu hỏi.');
 const rows=data.questions.map((item,index)=>{
  try { return questionFields(item); }
  catch(error) { if (error.status===400) fail(400,'Câu '+(index+1)+': '+error.message); throw error; }
 });
 return transact(()=>{
  const first=get('SELECT MAX(COALESCE((SELECT MAX(id) FROM questions),0),COALESCE((SELECT highest_deleted FROM question_id_watermark),0))+1 AS id').id;
  const slot=nextSlot(course.id);
  run(`INSERT INTO questions(id,course,slot,body,options,answer,explanation,source,active)
   SELECT ?+item.key,?,?+item.key,item.value->>'$.body',item.value->'$.options',
   item.value->>'$.answer',item.value->>'$.explanation',item.value->>'$.source',1 FROM json_each(?) item`,
   first,course.id,slot,json(rows));
  announceLessons(course,slot,rows.length);
  return {added:rows.length};
 });
}
function questionWrite(data,id) {
 const course=questionCourse(data);
 return transact(()=>{
  const origin=id||Number(data.copyFrom);
  const saved=origin && get('SELECT options,source FROM questions WHERE id=?',origin);
  if (!id && data.copyFrom!==undefined && (!saved || !data.answerSpec)) fail(400,'Không thể sao chép câu hỏi này.');
  const stored=saved && unpackOptions(saved.options);
  const fields=questionFields(data,stored);
  let {options}=fields;
  const {body,answer,explanation}=fields;
  const source=data.source===undefined && saved?saved.source:fields.source;
  if(data.answerSpec===undefined){
   if(stored?.interaction) options=stored;
   else if(stored?.image) options={options,image:stored.image};
  }
  if (id) {
   const old = get('SELECT * FROM questions WHERE id=?',id);
   if (!old) fail(404,'Không tìm thấy câu hỏi.');
   const slot = old.course===course.id ? old.slot : nextSlot(course.id);
   run('UPDATE questions SET course=?,slot=?,body=?,options=?,answer=?,explanation=?,source=?,active=COALESCE(?,active) WHERE id=?',course.id,slot,body,json(options),answer,explanation,source,data.active===undefined?null:flag(data.active),id);
  } else {
   // Historical attempts and review snapshots still refer to deleted question IDs.
   const nextId=get('SELECT MAX(COALESCE((SELECT MAX(id) FROM questions),0),COALESCE((SELECT highest_deleted FROM question_id_watermark),0))+1 AS id').id;
   const slot=nextSlot(course.id);
   id = Number(run('INSERT INTO questions(id,course,slot,body,options,answer,explanation,source,active) VALUES (?,?,?,?,?,?,?,?,?)',nextId,course.id,slot,body,json(options),answer,explanation,source,flag(data.active)).lastInsertRowid);
   if(flag(data.active))announceLessons(course,slot,1);
  }
  if(data.skill!==undefined)rooms?.setSkill(id,data.skill);
  return { id };
 });
}
function accountName(value) {
 const username = required(value,'Tài khoản',48);
 if (!/^[a-zA-Z0-9_.-]{3,48}$/.test(username)) fail(400,'Tài khoản cần 3–48 ký tự và chỉ dùng chữ Latin, số, dấu chấm, gạch dưới hoặc gạch ngang.');
 return username;
}
function adjustmentSignature(actor,id,expires,before){
 return createHmac('sha256',actor.password).update(json([actor.sessionKey,id,expires,before])).digest('hex');
}
async function verifyAdminPassword(actor,data){
 const key='balance:'+actor.id;
 const limit=failures.get(key);
 if(limit?.until>now() && limit.count>=10)fail(429,'Vui lòng thử lại sau một phút.');
 if(data.enabled!==true || !await matches(password(data.adminPassword,1),actor.password)){
  if(!limit || limit.until<=now())failures.set(key,{until:now()+60000,count:1});
  else limit.count++;
  fail(403,'Mật khẩu quản trị viên chưa đúng.');
 }
 failures.delete(key);
}
async function unlockBalances(actor,id,data){
 await verifyAdminPassword(actor,data);
 const before=wallet.balances(id);
 const expires=now()+300000;
 return {before,expires,signature:adjustmentSignature(actor,id,expires,before)};
}
function optionalEmail(value){
 if(value==null||value==='')return null;
 if(typeof value!=='string')fail(400,'Email không hợp lệ.');
 const email=value.trim();
 if(!email)return null;
 if(email.length>254||!/^\S+@[^\s@]+\.[^\s@.]+$/.test(email)||email.split('@').length!==2)fail(400,'Email không hợp lệ.');
 return email;
}
function accountNames(data) {
 if(data.fullName===undefined)return {first:required(data.first,'Tên',70),last:required(data.last,'Họ',70)};
 const name=required(data.fullName,'Họ và tên',141).replace(/\s+/g,' ');
 const space=name.indexOf(' ');
 return space<0?{last:'',first:name}:{last:name.slice(0,space),first:name.slice(space+1)};
}
async function userWrite(actor,data,id) {
 const room=data.lookupRoom??'';
 if(room!==''&&(id||!lookupAccounts||data.role!=='user'||typeof room!=='string'||!/^([1-9])\/[1-9]$/.test(room)))
  fail(400,'Chỉ nhập lớp theo mẫu 3/1 khi tạo học sinh trên máy giáo viên.');
 const {first,last}=accountNames(data);
 const email=optionalEmail(data.email);
 const points=id?0:count(data.points??0,0,2147483647,'Điểm ban đầu');
 const coins=id?0:count(data.coins??0,0,2147483647,'Xu ban đầu');
 const username = accountName(data.username);
 if (!['admin','user'].includes(data.role)) fail(400,'Role không hợp lệ.');
 if (id===actor.id && (data.role!=='admin'||!flag(data.active))) fail(400,'Không thể tự gỡ quyền admin hoặc tự tắt tài khoản.');
 if (!Array.isArray(data.grants) || !data.grants.every(x=>Number.isSafeInteger(x)&&get('SELECT c.id FROM courses c JOIN majors m ON m.id=c.major WHERE m.active=1 AND c.id=?',x))) fail(400,'Quyền môn học không hợp lệ.');
 const reset=data.resetPassword;
 if(reset!==undefined&&(!id||!['default','one'].includes(reset)||data.password||data.confirm))
  fail(400,'Lựa chọn cấp lại mật khẩu không hợp lệ.');
 if(data.resetPin!==undefined&&(!id||typeof data.resetPin!=='boolean'||(data.resetPin&&data.role!=='user')))
  fail(400,'Chỉ có thể reset mã PIN của học sinh.');
 const raw=reset==='default'?defaultPassword:reset==='one'?'1':data.password;
 const changed = !id || Boolean(raw);
 if (!reset && changed && raw!==data.confirm) fail(400,'Hai mật khẩu chưa khớp.');
 const encoded = changed ? await hash(password(raw,data.role==='user'||raw==='1'?1:8)) : null;
 return transact(()=>{
  if((encoded||data.resetPin)&&!get(`SELECT 1 AS ok FROM users u JOIN sessions s ON s.user=u.id
    WHERE u.id=? AND u.role='admin' AND u.active=1 AND u.password=? AND s.key=? AND s.expires>?`,
    actor.id,actor.password,actor.sessionKey,now()))fail(403,'Phiên quản trị đã thay đổi. Hãy đăng nhập lại.');
  if(data.adjustment!==undefined){
   const {enabled,expires,before,signature,values}=data.adjustment??{};
   const authorized=get("SELECT 1 FROM users u JOIN sessions s ON s.user=u.id WHERE u.id=? AND u.role='admin' AND u.active=1 AND u.password=? AND s.key=? AND s.expires>?",actor.id,actor.password,actor.sessionKey,now());
   if(!id || !authorized || enabled!==true || !Number.isSafeInteger(expires) || expires<=now() ||
      signature!==adjustmentSignature(actor,id,expires,before))fail(403,'Hãy xác thực lại mật khẩu quản trị viên.');
   wallet.adjust(id,before,values);
  }
  if (get('SELECT id FROM users WHERE username=? AND id<>?',username,id||0)) fail(409,'Tên tài khoản đã tồn tại.');
  if (id) {
   if (!get('SELECT id FROM users WHERE id=?',id)) fail(404,'Không tìm thấy tài khoản.');
   run('UPDATE users SET email=CASE WHEN ? THEN ? ELSE email END,first=?,last=?,username=?,role=?,active=COALESCE(?,active),password=COALESCE(?,password) WHERE id=?',Number(data.email!==undefined),email,first,last,username,data.role,data.active===undefined?null:flag(data.active),encoded,id);
   if (encoded || data.resetPin)run('DELETE FROM student_pins WHERE owner=?',id);
   if (encoded)run('DELETE FROM password_requests WHERE owner=?',id);
   if (encoded || !flag(data.active)){
    if(id===actor.id)run('DELETE FROM sessions WHERE user=? AND key<>?',id,actor.sessionKey);
    else run('DELETE FROM sessions WHERE user=?',id);
   }
   run('DELETE FROM grants WHERE user=? AND course IN (SELECT c.id FROM courses c JOIN majors m ON m.id=c.major WHERE m.active=1)',id);
  } else {
   id=get('SELECT MAX(COALESCE((SELECT MAX(id) FROM users),0),COALESCE((SELECT highest_deleted FROM user_id_watermark),0))+1 AS id').id;
   run('INSERT INTO users(id,username,first,last,password,role,created,opening_coins,email) VALUES (?,?,?,?,?,?,?,?,?)',id,username,first,last,encoded,data.role,now(),coins,email);
   if(room)run('INSERT INTO lookup_classes(owner,room) VALUES(?,?)',id,room);
   if(points)run('UPDATE point_balance SET amount=? WHERE owner=?',points,id);
  }
  for (const course of new Set(data.grants)) run('INSERT INTO grants VALUES (?,?)',id,course);
  return { id };
 });
}
function setAdminStatus(actor, table, id, open) {
 if (!open && table==='users' && id===actor.id) fail(400,'Không thể khóa tài khoản đang đăng nhập.');
 const sql={
  majors:'UPDATE majors SET active=? WHERE id=?',
  courses:'UPDATE courses SET active=? WHERE id=?',
  questions:'UPDATE questions SET active=? WHERE id=?',
  users:'UPDATE users SET active=? WHERE id=?'
 };
 const active=Number(open);
 return transact(()=>{
  const result=run(sql[table],active,id);
  if (!result.changes) fail(404,'Không tìm thấy mục này.');
  if (!open && table==='users') run('DELETE FROM sessions WHERE user=?',id);
  return {id,active};
 });
}
function deleteSubmission(attempt){
 deleteSubmissions([attempt]);
}
function deleteSubmissions(attempts){
 const groups=new Map();
 for(const attempt of attempts){
  if(attempt.ended===null || attempt.mode==='training')continue;
  const key=attempt.user+':'+attempt.course;
  if(!groups.has(key))groups.set(key,{owner:attempt.user,course:attempt.course,wrong:new Set()});
  const answers=parse(attempt.answers);
  const {wrong}=groups.get(key);
  parse(attempt.questions).forEach((q,i)=>{if(q.answer!==answers[i])wrong.add(q.id);});
 }
 run('DELETE FROM attempts WHERE id IN (SELECT value FROM json_each(?))',json(attempts.map(a=>a.id)));
 for(const {owner,course,wrong} of groups.values())if(wrong.size)restoreMistakes(owner,course,[...wrong]);
}
function restoreMistakes(owner,course,wrong){
  const affected=query('SELECT question FROM mistakes WHERE user=? AND course=? AND question IN (SELECT value FROM json_each(?))',owner,course,json(wrong));
  if (!affected.length) return {};
  const ids=json(affected.map(row=>row.question));
  run('DELETE FROM mistakes WHERE user=? AND course=? AND question IN (SELECT value FROM json_each(?))',owner,course,ids);
  // Restore only still-pending questions from their latest remaining wrong attempt.
  run(`INSERT INTO mistakes(user,course,question,lesson,snapshot,choice)
   SELECT ?,?,qid,lesson,snapshot,choice FROM (
    SELECT item.value->>'$.id' AS qid,COALESCE((q.slot+c.size-1)/c.size,item.value->>'$.lesson') AS lesson,
     item.value AS snapshot,ans.value AS choice,
     ROW_NUMBER() OVER (PARTITION BY item.value->>'$.id' ORDER BY a.ended DESC,a.id DESC) AS rank
    FROM attempts a JOIN courses c ON c.id=a.course JOIN json_each(a.questions) item
    JOIN json_each(a.answers) ans ON ans.key=item.key LEFT JOIN questions q ON q.id=item.value->>'$.id'
    WHERE a.user=? AND a.course=? AND a.ended IS NOT NULL AND a.mode='testing'
     AND item.value->>'$.id' IN (SELECT value FROM json_each(?)) AND ans.value IS NOT (item.value->>'$.answer')
   ) WHERE rank=1`,owner,course,owner,course,ids);

}
function pinBinding(account){
 return digest(json([account.id,account.username,account.password]));
}
function writePin(account,encoded){
 run(`INSERT INTO student_pins(owner,binding,pin_hash,misses) VALUES(?,?,?,0)
  ON CONFLICT(owner) DO UPDATE SET binding=excluded.binding,pin_hash=excluded.pin_hash,misses=0`,account.id,pinBinding(account),encoded);
}
const lookupAccounts=lookupFactory?.({query,get,run,transact,fail,hash,matches,digest,pinBinding,writePin,now});
let centralPurchase;
async function api(req,res,url,user,data) {
 const path=url.pathname;
 const method=req.method;
 const ticket=req.headers['x-lumi-handoff'];
 if(path==='/api/station/prepare-restart'&&method==='POST'){
  const station=handoffStation(req);
  if(!station||!/^([a-f0-9]{64})$/.test(ticket??'')||(user&&user.role!=='user'))fail(403,'Không thể chuyển phiên.');
  const old=handoffs.get(station.id);
  clearTimeout(old?.timer);
  handoffs.delete(station.id);
  if(!user)return {ok:true};
  const cookie=/(?:^|;\s*)study_session=([0-9a-f]{64})(?:;|$)/.exec(req.headers.cookie||'')?.[1];
  if(!cookie||digest(cookie)!==user.sessionKey)fail(403,'Phiên không hợp lệ.');
  const entry={...station,cookie,key:digest(ticket),expires:now()+90000};
  entry.timer=setTimeout(()=>handoffs.delete(station.id),90000);
  entry.timer.unref?.();
  handoffs.set(station.id,entry);
  return {ok:true};
 }
 if(path==='/api/session'&&method==='GET'&&ticket&&!user){
  const station=handoffStation(req);
  const entry=station&&handoffs.get(station.id);
  if(entry&&entry.key===digest(ticket)&&entry.secret===station.secret&&entry.instance!==station.instance){
   clearTimeout(entry.timer);
   handoffs.delete(station.id);
   const active=entry.expires>now()&&userOf({headers:{cookie:'study_session='+entry.cookie}});
   if(active?.role==='user'){
    user=active;
    res.setHeader('Set-Cookie',publicCookie(entry.cookie,null));
   }
  }
 }
 if(path==='/api/account-lookup'||path==='/api/admin/account-lookup'){
  res.setHeader('Cache-Control','no-store');
  if(!lookupAccounts){
   if(method==='GET'&&path==='/api/account-lookup')return {enabled:false};
   fail(404,'Chưa bật tra cứu tài khoản.');
  }
  return lookupAccounts.handle(req,user,data,path.startsWith('/api/admin/'));
 }
 if(path==='/api/password-recovery'||path==='/api/admin/password-recovery'){
  return passwordRecovery({get,query,run,transact,now,digest,hash,matches,password,fail,required,queuePush,env},
   {admin:path.startsWith('/api/admin/'),method,user,data,lan:req.lumiStudentLan,address:req.socket.remoteAddress,requestId:url.searchParams.get('request')});
 }
 if(views&&path==='/api/play'&&method==='GET'&&url.searchParams.has('presentation'))
  return views.receive(req.headers['x-lumi-station'],req.headers['x-lumi-pilot'],url.searchParams.get('last'),url.searchParams.get('presentation')==='vp8'?res:null);
 if(views&&path==='/api/station/departure'&&method==='POST'){
  const token=/^LumiDesktop ([a-f0-9]{64})$/.exec(req.headers.authorization||'')?.[1];
  const instance=req.headers['x-lumi-instance'],time=now();
  const station=token&&typeof instance==='string'&&get(`SELECT m.id FROM play_stations m
   JOIN station_agent a ON a.id=m.id WHERE m.secret=? AND a.instance=? AND a.stamp>?`,digest(token),instance,time-20000);
  if(!station)fail(403,'Phiên Agent không hợp lệ.');
  if(typeof data.eventId!=='string'||!/^[a-f0-9]{32}$/.test(data.eventId)||
    !Number.isSafeInteger(data.ageMs)||data.ageMs<0||data.ageMs>86400000)fail(400,'Sự kiện không hợp lệ.');
  return transact(()=>{
   run('DELETE FROM station_departures WHERE stamp<?',time-30*86400000);
   run('INSERT OR IGNORE INTO station_departures(station,event,stamp,received) VALUES(?,?,?,?)',station.id,data.eventId,time-data.ageMs,time);
   return {ok:true};
  });
 }
 if(path==='/api/station/policy'&&method==='GET'){
  const instance=req.headers['x-lumi-instance'];
  const policy=await stationRead({rows:query,write:run,fail},now(),req.headers.authorization,false,instance);
  if(views&&policy.stationId&&instance){
   policy.viewRequest=views.request(policy.stationId,instance);
   policy.instruction=views.instruction(policy.stationId,instance);
   policy.screen=views.screen(policy.stationId,instance);
   if(req.agentReleases){
    policy.agentRelease=req.agentReleases.report(policy.stationId,instance,req.headers);
    policy.restartAgent=!!req.agentReleases.pending(policy.stationId,instance);
   }
  }
  return policy;
 }
 if(views&&path==='/api/station/view'&&method==='POST')
  return views.device(req.headers.authorization,req.headers['x-lumi-instance'],data);
 if(path==='/api/station/enroll'&&method==='POST'&&req.lumiStudentLan)
  return transact(()=>enroll({get,run,fail},req.headers.authorization,data.name,req.socket.remoteAddress,now(),data));
 if (path==='/api/login' && method==='POST') {
  if(req.lumiStudentLan&&['pin-status','set-pin','pin','lookup-login'].includes(data.action))
   lookupAccounts?.clientScope(req);
  const address=req.socket.remoteAddress;
  const limit=failures.get(address);
  if (limit?.until>now() && limit.count>=10) fail(429,'Bạn đã thử đăng nhập quá nhiều lần. Vui lòng thử lại sau.');
  const name=required(data.username,'Tên đăng nhập',48);
  const account=await get('SELECT * FROM users WHERE username=?',name);
  const student=account?.role==='user'&&account.active;
  // Replacing a password or renaming an account invalidates its previous PIN.
  const binding=student?pinBinding(account):null;
  const pinRecord=()=>get('SELECT misses FROM student_pins WHERE owner=? AND binding=?',account.id,binding);
  const fallback=async locked=>locked&&student&&lookupAccounts?.inRoster(account.id)&&await matches(defaultPassword,account.password)
   ?{step:'password',teacherRequired:true}:locked&&req.lumiStudentLan?{step:'password',remaining:0}:{step:'password'};
  if(data.action==='pin-status'){
   const record=student&&await pinRecord();
   return record&&record.misses<5?{step:'pin'}:fallback(record?.misses>=5);
  }
  if(req.lumiStudentLan&&account?.role==='admin')fail(403,'Kênh LAN chỉ dành cho học sinh.');
  const byPin=data.action==='pin';
  const setting=data.action==='set-pin';
  if((byPin||setting)&&(typeof data.pin!=='string'||!/^\d{4}$/.test(data.pin)))
   fail(400,'Mã PIN phải gồm đúng 4 chữ số.');
  let reservation;
  if(byPin){
   // Reserve a try before hashing, including concurrent requests on different devices.
   reservation=student&&await get(`UPDATE student_pins SET misses=misses+1
    WHERE owner=? AND binding=? AND misses<5 RETURNING pin_hash,misses`,account.id,binding);
   if(!reservation)return fallback(student&&(await pinRecord())?.misses>=5);
  }
  const raw=byPin?data.pin:typeof data.password==='string' && data.password.length<=128 ? data.password : '';
  const ready=pendingChecks.get(req);
  pendingChecks.delete(req);
  const stored=byPin?reservation.pin_hash:account?.password||dummyPassword;
  const temporary=data.action==='lookup-login';
  const verified=temporary
   ?student&&lookupAccounts?.consume(req,account,data.ticket,raw)
   :ready&&ready.stored===stored&&ready.raw===raw?ready.check:matches(raw,stored);
  if (!await verified||!account) {
   if(byPin)return reservation.misses===5?{...await fallback(true),remaining:0}:{step:'pin',remaining:5-reservation.misses};
   if (!limit || limit.until<=now()) failures.set(address,{until:now()+60_000,count:1});
   else limit.count++;
   fail(401,'Tên đăng nhập hoặc mật khẩu chưa đúng.');
  }
  if(setting&&(!student||data.confirm!==data.pin))fail(400,'Không thể tạo PIN. Hãy kiểm tra lại mã xác nhận.');
  const encoded=setting?await hash(data.pin):null;
  if (!(await get('SELECT active FROM users WHERE id=? AND password=? AND username=? AND role=?',account.id,account.password,account.username,account.role))?.active) {
   fail(403,'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ admin.');
  }
  failures.delete(address);
  if(student){
   // The shared classroom password is only for initial enrollment.
   if(!byPin&&!temporary&&raw===defaultPassword&&lookupAccounts?.inRoster(account.id)){
    const record=pinRecord();
    if(record){
     if(record.misses>=5)fail(429,'PIN đã bị khóa. Em nhờ thầy cô cấp lại PIN nhé.');
     return {step:'pin'};
    }
    if(!setting)return {step:'setup'};
   }
   if(data.action==='password'&&(!await pinRecord()||data.resetPin===true))return {step:'setup'};
   if(setting){
    writePin(account,encoded);
   }else if(byPin){
    if(!await get('SELECT 1 AS valid FROM student_pins WHERE owner=? AND pin_hash=?',account.id,stored))
     return {step:'password'};
    run('UPDATE student_pins SET misses=0 WHERE owner=? AND pin_hash=?',account.id,stored);
   }else{
    run('UPDATE student_pins SET misses=0 WHERE owner=? AND binding=? AND misses>0',account.id,binding);
   }
  }
  if (user) run('DELETE FROM sessions WHERE key=?',user.sessionKey);
  const token=randomBytes(32).toString('hex');
  const remember=data.remember&&!temporary;
  const lifetime=remember ? 30*86400 : 12*3600;
  run('INSERT INTO sessions VALUES (?,?,?)',digest(token),account.id,now()+1000*lifetime);
  personal.login(account.id,digest(token),req.headers['user-agent']);
  run('UPDATE users SET seen=? WHERE id=?',now(),account.id);
  res.setHeader('Set-Cookie',publicCookie(token,remember?lifetime:null));
  return cleanUser(account);
 }
 if (!user) {
  if (path==='/api/session'&&method==='GET') return { user:null };
  fail(401,'Bạn cần đăng nhập.');
 }
 if(rooms&&(path==='/api/exam-rooms'||path==='/api/exam-rooms/admin'))return rooms.handle(user,method,url,data);
 if(method==='GET'){
  const plan=readPlan(url,user,fail,!!lookupAccounts);
  if(plan)return localRead(plan,query);
 }
 if(path==='/api/play' && ['GET','POST'].includes(method)){
  const handle=()=>lumiPlay({get,query,run,fail,digest,proof:req.headers['x-lumi-pilot'],stationId:req.headers['x-lumi-station']},user,now(),method==='GET'?null:data,url.searchParams);
  return method==='GET'?handle():transact(handle);
 }
 if(path==='/api/honors'&&method==='POST'){
  if(user.role!=='user')fail(403,'Chỉ dành cho học sinh.');
  const course=access(user,data.course);
  return {honor:wallet.learning.honor(user.id,course.id)};
 }
 if(path==='/api/community'){
  if(method==='GET')return community({get,query,run,fail,now,access,wallet},user,url,null);
  if(method==='POST'){
   const submit=guard=>community({get,query,run,fail,now,notifyChat,guard},user,url,data);
   if(data?.action!=='chat'||url.searchParams.has('admin')||!env.GUARDIAN_MODE||env.GUARDIAN_MODE==='off')return transact(()=>submit());
   // Do not hold a SQLite transaction while waiting on the network.
   const input=submit({prepare:true});
   if(guardianPending())return {};
   if(input.skip)return transact(()=>submit());
   const decision=await checkChat(req,env,input,fail);
   // In observation mode, recheck Lumi permissions without rejecting a
   // concurrent reply just because the conversation has grown.
   if(env.GUARDIAN_MODE==='shadow')return transact(()=>submit({observedId:decision.id}));
   return transact(()=>submit({input,decision}));
  }
  fail(405,'Phương thức không hỗ trợ.');
 }
 if(path==='/api/frame-map'&&method==='GET')return personal.directory();
 if(path==='/api/profile/pin'&&method==='POST'){
  if(user.role!=='user')fail(403,'Chỉ học sinh được đổi mã PIN.');
  if(typeof data.pin!=='string'||!/^\d{4}$/.test(data.pin))fail(400,'Mã PIN phải gồm đúng 4 chữ số.');
  if(data.pin!==data.confirm)fail(400,'Hai mã PIN chưa khớp.');
  const key='profile-pin:'+user.id;
  const limit=failures.get(key);
  if(limit?.until>now()&&limit.count>=5)fail(429,'Em đã thử quá nhiều lần. Hãy thử lại sau một phút.');
  if(!limit||limit.until<=now())failures.set(key,{until:now()+60000,count:1});
  else limit.count++;
  if(typeof data.password!=='string'||data.password.length>128||!await matches(data.password,user.password))
   fail(400,'Mật khẩu hiện tại chưa đúng.');
  const encoded=await hash(data.pin);
  transact(()=>{
   if(!get(`SELECT 1 AS ok FROM sessions s JOIN users u ON u.id=s.user
    WHERE s.key=? AND s.expires>? AND u.id=? AND u.active=1 AND u.role='user' AND u.password=? AND u.username=?`,
    user.sessionKey,now(),user.id,user.password,user.username))fail(403,'Tài khoản đã thay đổi. Hãy đăng nhập lại.');
   writePin(user,encoded);
  });
  failures.delete(key);
  return {ok:true};
 }
 if(path==='/api/profile/logout-others'&&method==='POST'){
  run('DELETE FROM sessions WHERE user=? AND key<>?',user.id,user.sessionKey);
  return {ok:true};
 }
 if(path==='/api/profile'&&method==='GET'){
  const course=Number(url.searchParams.get('course'))||0;
  const lessons=course?skillHome(user,access(user,course)).lessons:[];
  const profile=personal.read(user,course,lessons.length>0&&lessons.every(l=>l.best===100));
  if(!url.searchParams.has('overview'))return profile;
  // Match skillHome's current lesson signatures, without loading every course dashboard.
  const courses=listCourses(user);
  const groups=new Map(courses.map(c=>[c.id,[]]));
  const allowed=json(courses.map(c=>c.id));
  for(const row of query(`SELECT q.course,q.id,(q.slot+c.size-1)/c.size lesson FROM questions q
   JOIN courses c ON c.id=q.course WHERE q.active=1 AND q.course IN (SELECT value FROM json_each(?))
   ORDER BY q.course,q.slot`,allowed))groups.get(row.course).push(row);
  const passed=new Set(query(`SELECT DISTINCT course,signature FROM attempts WHERE user=? AND ended IS NOT NULL
   AND mode='testing' AND percent>=90 AND course IN (SELECT value FROM json_each(?))`,user.id,allowed)
   .map(a=>a.course+':'+a.signature));
  const progress=courses.map(({id,name,logo})=>{
   const units=groupsFor(groups.get(id));
   const done=[...units.values()].filter(items=>passed.has(id+':'+signatureFor(items))).length;
   return {id,name,logo,done,total:units.size};
  });
  const rank=course?query(...rankingQuery(course,'week',user.id,false,now())).find(r=>r.id===user.id)?.position:null;
  return {...profile,progress,rank:rank??null};
 }
 if(path==='/api/gift-preview'&&method==='POST')return gifts.preview(user.id,data.code);
 if(path==='/api/student-rewards' && (method==='GET'||method==='POST')){
  const course=Number(url.searchParams.get('course'))||0;
  if(course)access(user,course);
  if(method==='POST'&&centralPurchase&&mirrored(user.id)&&(!data.action||data.action==='exchange')){
   try{await centralPurchase(user.id,data)}
   catch(e){fail(e.status||503,e.publicMessage||'Chưa thể cập nhật ví.')}
  }
  else if(method==='POST'&&data.action==='goal'){
   transact(()=>{
    if(data.id===null)run('DELETE FROM store_goal WHERE owner=?',user.id);
    else{
     if(typeof data.id!=='string'||!get("SELECT 1 FROM shop_products WHERE id=? AND active=1 AND archived=0 AND stock>0 AND NOT EXISTS(SELECT 1 FROM student_rewards WHERE owner=? AND entry=?)",data.id,user.id,'shop:'+data.id))fail(409,'Vật phẩm không còn khả dụng hoặc đã sở hữu.');
     run('INSERT INTO store_goal(owner,product) VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET product=excluded.product',user.id,data.id);
    }
   });
  }
  else if(method==='POST'&&['claim-item','request-item'].includes(data.action)){
   if(typeof data.id!=='string')fail(400,'Vật phẩm không hợp lệ.');
   wallet.access.claim(user.id,data.id,data.version,data.action==='request-item');
  }
  else if(method==='POST'&&data.action==='rest')wallet.learning.rest(user.id,data);
  else if(method==='POST'&&data.action==='gift')gifts.claim(user.id,data);
  else if(method==='POST' && data.action==='exchange')wallet.exchange(user,data.points,data.requestId);
  else if(method==='POST')wallet.purchase(user,data.id,data.wear===true,data.price);
  return wallet.summary(user,course,url.searchParams.get('rankings')!=='skip');
 }
 if(path==='/api/session/activity' && method==='POST'){
  const statement=liveReport(user.sessionKey,data,now());
  if(!statement) fail(400,'Trạng thái không hợp lệ.');
  const changed=run(...statement).changes;
  const activity=interactionReport(user.sessionKey,data,now());
  if(changed&&activity)run(...activity);
  if(changed&&(data.closed||data.changed))notifyChat(null,'presence');
  return {};
 }
 if (path==='/api/session/active'&&method==='GET') return {active:true};
 if (path==='/api/admin/notices' && method==='GET') {
  if (user.role!=='admin') fail(403,'Trang này dành cho Admin.');
  return query('SELECT id,body,sent,audience,delivered FROM notice_history ORDER BY sent DESC,id DESC');
 }
 if (path==='/api/admin/notices' && method==='POST') {
  if (user.role!=='admin') fail(403,'Trang này dành cho Admin.');
  const body=required(data.body,'Thông báo',2000);
  const scope=data.scope===undefined?'user':data.scope;
  if (!['all','major','course','user'].includes(scope)) fail(400,'Phạm vi gửi không hợp lệ.');
  const args=scope==='all'?[]:[count(data.recipient,1,Number.MAX_SAFE_INTEGER,'Đối tượng nhận')];
  let recipients="FROM users u WHERE u.role='user'";
  if (scope==='user') recipients+=' AND u.id=?';
  if (scope==='course') recipients+=' AND EXISTS (SELECT 1 FROM grants g WHERE g.user=u.id AND g.course=?)';
  if (scope==='major') recipients+=' AND EXISTS (SELECT 1 FROM grants g JOIN courses c ON c.id=g.course WHERE g.user=u.id AND c.major=?)';
  const {viewers,result}=transact(()=>{
   const viewers=query('SELECT u.id '+recipients,...args).map(row=>row.id);
   if (!viewers.length) fail(scope==='user'?404:400,'Không có người dùng trong phạm vi đã chọn.');
   const sent=now();
   let audience='Tất cả người dùng';
   if (scope==='major') audience='Ngành · '+get('SELECT name FROM majors WHERE id=?',...args).name;
   if (scope==='course') audience='Môn · '+get('SELECT name FROM courses WHERE id=?',...args).name;
   if (scope==='user') audience=get("SELECT last || ' ' || first || ' (' || username || ')' AS name FROM users WHERE id=?",...args).name;
   const history=run('INSERT INTO notice_history(body,sent,audience,delivered) VALUES (?,?,?,?)',body,sent,audience,viewers.length);
   const result=run('INSERT INTO user_notices(recipient,body,sent,history_id) SELECT u.id,?,?,? '+recipients,body,sent,Number(history.lastInsertRowid),...args);
   return {viewers,result};
  });
  notifyChat(new Set(viewers),'notice');
  return {id:Number(result.lastInsertRowid),delivered:viewers.length};
 }
 const noticeRoute=/^\/api\/admin\/notices\/(\d+)$/.exec(path);
 if (noticeRoute && (method==='PATCH' || method==='DELETE')) {
  if (user.role!=='admin') fail(403,'Trang này dành cho Admin.');
  const id=Number(noticeRoute[1]);
  const viewers=transact(()=>{
   const row=get('SELECT sent,body FROM notice_history WHERE id=?',id);
   if (!row) fail(404,'Thông báo đã bị xóa.');
   if (row.sent!==data.sent || row.body!==data.previous) fail(409,'Thông báo đã thay đổi. Hãy mở lại lịch sử.');
   if (get('SELECT 1 FROM user_notices WHERE history_id IS NULL AND sent=? AND body=? LIMIT 1',row.sent,row.body))
    fail(409,'Không xác định được người nhận của các lần gửi cũ trùng nhau.');
   const recipients=query('SELECT recipient FROM user_notices WHERE history_id=?',id);
   if (method==='DELETE') run('DELETE FROM notice_history WHERE id=?',id);
   else {
    const body=required(data.body,'Thông báo',2000);
    run('UPDATE user_notices SET body=?,revision=revision+1 WHERE history_id=?',body,id);
    run('UPDATE notice_history SET body=? WHERE id=?',body,id);
   }
   return recipients.map(r=>r.recipient);
  });
  notifyChat(new Set(viewers),'notice');
  return {};
 }
 if (path==='/api/notices/read' && method==='POST') {
  const result=data.all===true
   ?run(`UPDATE user_notices AS n SET seen=1 WHERE recipient=? AND seen=0 AND id<=? AND ${visibleNotice}`,user.id,count(data.through,1,Number.MAX_SAFE_INTEGER,'Thông báo'))
   :run(`UPDATE user_notices AS n SET seen=1 WHERE recipient=? AND id=? AND seen=0 AND ${visibleNotice}`,user.id,count(data.id,1,Number.MAX_SAFE_INTEGER,'Thông báo'));
  if(result.changes)notifyChat(user.id,'notice');
  return {};
 }
 function monthNotes(month) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) fail(400,'Tháng không hợp lệ.');
  return Object.fromEntries(query('SELECT day,body FROM calendar_notes WHERE user=? AND day BETWEEN ? AND ?',user.id,month+'-01',month+'-31').map(row=>[row.day,row.body]));
 }
 if (path==='/api/session'&&method==='GET') {
  const month=url.searchParams.get('notesMonth');
  // Start all independent reads before presence() consumes the first D1 batch.
  const study=url.searchParams.get('study')==='1';
  const available=study?listCourses(user,true):[];
  const notes=month?monthNotes(month):undefined;
  const result={user:cleanUser(user),presence:presence(),...(month?{notes}:{})};
  if(study){
   result.courses=available.map(({id,name,major,logo,majorName})=>({id,name,major,logo,majorName}));
   const preferred=Number(url.searchParams.get('owner'))===user.id && available.find(c=>c.id===Number(url.searchParams.get('course')));
   const selected=preferred||available[0];
   const course=selected&&{...selected};
   if(course)delete course.majorName;
   result.home=course?skillHome(user,course):null;
  }
  return result;
 }
 if(path==='/api/training-notes' && method==='GET'){
  const course=access(user,Number(url.searchParams.get('course')));
  return query('SELECT id,lesson,body,sent,reply,replied FROM training_notes WHERE owner=? AND course=? ORDER BY id DESC',user.id,course.id);
 }
 const trainingReply=/^\/api\/training-notes\/(\d+)$/.exec(path);
 if(trainingReply && method==='GET'){
  const note=get(`SELECT id,course,lesson,body,sent,reply,replied FROM training_notes
   WHERE id=? AND owner=? AND reply IS NOT NULL`,Number(trainingReply[1]),user.id);
  if(!note)fail(404,'Không tìm thấy phản hồi cho ghi chú này.');
  return {...note,courseName:access(user,note.course).name};
 }
 const trainingNotes=/^\/api\/training-notes\/(\d+)\/(\d+)$/.exec(path);
 if(trainingNotes && (method==='GET'||method==='POST')){
  const course=access(user,Number(trainingNotes[1]));
  const lesson=count(Number(trainingNotes[2]),1,100000,'Bài Training');
  const scope=[user.id,course.id,lesson];
  if(method==='POST'){
   if(!get("SELECT 1 FROM attempts WHERE user=? AND course=? AND lesson=? AND mode='training'",...scope))
    fail(400,'Hãy mở bài Training trước khi gửi ghi chú.');
   const body=required(data.body,'Ghi chú',5000);
   // One timestamp per submission, one independently answerable ticket per draft.
   // Older clients submit only the combined body.
   const parts=data.parts===undefined?[body]:data.parts;
   if(!Array.isArray(parts)||!parts.length||parts.length>100||
      parts.some(part=>typeof part!=='string'||!part.trim())||parts.join('\n')!==body)
    fail(400,'Danh sách ghi chú không hợp lệ.');
   transact(()=>{
    const last=get('SELECT sent FROM training_notes WHERE owner=? AND course=? AND lesson=? ORDER BY id DESC LIMIT 1',...scope);
    const sent=Math.max(now(),(last?.sent??0)+1);
    for(const part of parts)
     run('INSERT INTO training_notes(owner,course,lesson,body,sent) VALUES(?,?,?,?,?)',...scope,part,sent);
   });
   notifyChat(user.id,'training-notes');
  }
  return query('SELECT id,body,sent,reply,replied FROM training_notes WHERE owner=? AND course=? AND lesson=? ORDER BY id DESC',...scope);
 }
 if (path==='/api/calendar-notes' && method==='GET') return monthNotes(url.searchParams.get('month'));
 const noteDay=/^\/api\/calendar-notes\/(\d{4}-\d{2}-\d{2})$/.exec(path)?.[1];
 if (noteDay && method==='PUT') {
  const date=new Date(noteDay+'T00:00:00Z');
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0,10)!==noteDay) fail(400,'Ngày không hợp lệ.');
  if (typeof data.body!=='string' || data.body.length>2000) fail(400,'Ghi chú tối đa 2.000 ký tự.');
  const body=data.body.trim();
  return transact(()=>{
   const current=get('SELECT body FROM calendar_notes WHERE user=? AND day=?',user.id,noteDay)?.body||'';
   if (current!==data.previous && current!==body) fail(409,'Ghi chú đã thay đổi ở nơi khác. Hãy mở lại tháng để xem bản mới.');
   if (body) run('INSERT INTO calendar_notes VALUES (?,?,?) ON CONFLICT(user,day) DO UPDATE SET body=excluded.body',user.id,noteDay,body);
   else run('DELETE FROM calendar_notes WHERE user=? AND day=?',user.id,noteDay);
   return {body};
  });
 }
 const chatRoute=/^\/api\/admin\/chats\/(\d+)$/.exec(path);
 if (path==='/api/chat' || chatRoute) {
  if (chatRoute && user.role!=='admin') fail(403,'Cuộc trò chuyện này dành cho Admin.');
  const owner=chatRoute?Number(chatRoute[1]):user.id;
  const account=get('SELECT role,chat_allowed FROM users WHERE id=?',owner);
  if (!account) fail(404,'Không tìm thấy tài khoản.');
  const chatAllowed=account.role!=='user' || Boolean(account.chat_allowed);
  if (method==='POST' && url.searchParams.has('read')) {
   const through=count(data.through,1,Number.MAX_SAFE_INTEGER,'Mốc tin nhắn');
   const result=run('DELETE FROM chat_unread WHERE viewer=? AND message IN (SELECT id FROM chat_messages WHERE owner=? AND reply=? AND id<=?)',user.id,owner,Number(!chatRoute),through);
   if (result.changes) notifyChat(owner,'read');
   return {};
  }
  if (chatRoute && method==='PATCH') {
   if (account.role!=='user' || typeof data.chatAllowed!=='boolean') fail(400,'Quyền chat không hợp lệ.');
   run('UPDATE users SET chat_allowed=? WHERE id=?',Number(data.chatAllowed),owner);
   notifyChat(owner);
   return {chatAllowed:data.chatAllowed};
  }
  if (method==='DELETE' && chatRoute) {
   run('DELETE FROM chat_messages WHERE owner=?',owner);
   notifyChat(owner,'reset');
   return {};
  }
  if (method==='POST') {
   if (!chatRoute && !chatAllowed) fail(403,'Admin đã tắt quyền gửi tin nhắn của bạn.');
   const body=required(data.body,'Tin nhắn',2000);
   const sent=now(), reply=Number(Boolean(chatRoute));
   const inserted=transact(()=>{
    const message=run('INSERT INTO chat_messages(owner,sender,reply,body,sent) VALUES (?,?,?,?,?)',owner,user.id,reply,body,sent);
    const id=Number(message.lastInsertRowid);
    if (!reply) run("INSERT INTO chat_unread(viewer,message) SELECT id,? FROM users WHERE role='admin' AND active=1 AND id<>?",id,user.id);
    else if (owner!==user.id) run('INSERT INTO chat_unread(viewer,message) VALUES (?,?)',owner,id);
    return message;
   });
   notifyChat(owner);
   if(!reply&&user.role==='user')queuePush(Number(inserted.lastInsertRowid));
   return {id:Number(inserted.lastInsertRowid),reply,body,sent};
  }
 }
 if (path==='/api/logout'&&method==='POST') {
  run('DELETE FROM sessions WHERE key=?',user.sessionKey);
  run('UPDATE users SET seen=? WHERE id=?',now(),user.id);
  if(user.role==='user')notifyChat(null,'presence');
  res.setHeader('Set-Cookie',publicCookie('',0));
  return {};
 }
 if ((path==='/api/profile'||path==='/api/admin/profile')&&method==='POST') {
   if (path==='/api/admin/profile' && user.role!=='admin') fail(403,'Trang này dành cho Admin.');
   const email=data.email===undefined?user.email:optionalEmail(data.email);
   const username=data.username===undefined?user.username:accountName(data.username);
   if(user.role!=='admin'&&username!==user.username)fail(403,'Chỉ quản trị viên được đổi tên tài khoản.');
   const {first,last}=accountNames(data);
   if (data.change && data.password!==data.confirm) fail(400,'Hai mật khẩu chưa khớp.');
   const encoded=data.change ? await hash(password(data.password,user.role==='admin'&&data.password==='1'?1:8)) : null;
   transact(()=>{
    if (get('SELECT id FROM users WHERE username=? AND id<>?',username,user.id)) fail(409,'Tên tài khoản đã tồn tại.');
    if(data.custom){
     if(data.custom.course)access(user,data.custom.course);
     personal.save(user.id,data.custom);
    }
    if(user.role==='admin')
     run('UPDATE users SET email=?,first=?,last=?,username=?,password=COALESCE(?,password) WHERE id=?',email,first,last,username,encoded,user.id);
    else
     run('UPDATE users SET email=?,first=?,last=?,password=COALESCE(?,password) WHERE id=?',email,first,last,encoded,user.id);
    if (encoded) run('DELETE FROM sessions WHERE user=? AND key<>?',user.id,user.sessionKey);
   });
   return cleanUser({...user,first,last,username,email});
 }
 const imageMatch=/^\/api\/ui-image\/(\d+)$/.exec(path);
 if(imageMatch && method==='GET'){
  const row=get('SELECT url FROM ui_assets WHERE id=?',Number(imageMatch[1]));
  if(!row?.url.startsWith('data:image/png;base64,')) fail(404,'Không tìm thấy ảnh.');
  return {png:row.url.slice(22)};
 }
 if(path==='/api/my-testing-grades'&&method==='GET'){
  if(!lookupAccounts||!['user','admin'].includes(user.role))fail(403,'Bảng điểm cá nhân chỉ có trên hệ thống local.');
  return {courses:lookupAccounts.myGrades(user)};
 }
 if (path.startsWith('/api/admin/')) {
  if (user.role!=='admin') fail(403,'Trang này dành cho Admin.');
  if(path==='/api/admin/testing-grades'&&method==='POST'){
   if(!lookupAccounts||req.lumiStudentLan)fail(403,'Chỉ dành cho quản trị viên trên máy giáo viên.');
   return lookupAccounts.grades(user,data);
  }
  if(views&&path==='/api/admin/stations/view'&&method==='POST')return views.admin(user.sessionKey,data);
  if(views&&path==='/api/admin/stations/instruct'&&method==='POST')return views.instruct(data);
  if(views&&path==='/api/admin/stations/present'&&method==='POST')return views.present(user.sessionKey,data);
  if(views&&path==='/api/admin/stations/access'&&method==='POST')return transact(()=>{
   if(!['allowExit','denyExit'].includes(data.action))fail(400,'Quyền không hợp lệ.');
   views.checkTargets(data.targets);
   for(const {id,instance} of data.targets)stationAdmin({get,run,fail},{id,instance,action:data.action},now());
   return {ok:true};
  });
  if(path==='/api/admin/stations'){
   if(method==='POST'&&['restartAgent','cancelRestart'].includes(data.action)){
    if(!req.agentReleases||req.lumiStudentLan||user?.role!=='admin')fail(403,'Chỉ quản trị viên trên máy giáo viên được điều khiển Agent.');
    if(typeof data.id!=='string'||typeof data.instance!=='string'||!/^[a-f0-9]{32}$/.test(data.instance)||
      !get('SELECT 1 FROM station_agent WHERE id=? AND instance=? AND stamp>?',data.id,data.instance,now()-20000)||
      !req.agentReleases.restart(req,user,data.id,data.instance,data.action==='cancelRestart'))
     fail(409,'Máy đang ngoại tuyến, đã đổi phiên hoặc cần cập nhật Lumi Agent.');
    return {ok:true};
   }
   if(method==='GET'&&url.searchParams.has('room')){
    const time=now(),rows=await stationRead({rows:query,write:run,fail},time,null,true);
    if(views){
     const start=Math.floor((time+7*3600000)/86400000)*86400000-7*3600000;
     const today=new Map(query('SELECT station,count(*) AS total,max(stamp) AS latest FROM station_departures WHERE stamp>=? GROUP BY station',start).map(r=>[r.station,r]));
     for(const row of rows){
      row.departures=today.get(row.id)??null;
      row.screen=views.screen(row.id,row.instance);
      if(req.agentReleases)row.agentUpdate=req.agentReleases.status(row);
     }
    }
    return {rows,pending:candidates(time),canView:!!views,time,people:url.searchParams.get('roster')==='1'?stationPeople(query,time):undefined,release:req.agentReleases?.info()};
   }
   if(method==='GET')return stationRead({rows:query,write:run,fail},now(),null,true);
   if(method==='POST')return transact(()=>stationAdmin({get,run,fail},data,now()));
  }
  if(views&&method==='GET'&&path==='/api/admin/stations/departures'){
   const id=required(url.searchParams.get('id'),'Máy',64);
   const since=now()-30*86400000;
   const page=Math.max(0,Math.min(100000,parseInt(url.searchParams.get('page'),10)||0));
   return {total:get('SELECT count(*) AS n FROM station_departures WHERE station=? AND stamp>=?',id,since).n,
    rows:query('SELECT stamp FROM station_departures WHERE station=? AND stamp>=? ORDER BY stamp DESC,event LIMIT 20 OFFSET ?',id,since,page*20)};
  }
  if(path==='/api/admin/progression/report'&&method==='GET'){
   const days=Number(url.searchParams.get('days')??30);
   if(![7,30,90].includes(days))fail(400,'Khoảng thời gian không hợp lệ.');
   return wallet.learning.admin(days);
  }
  if(path==='/api/admin/progression'&&method==='GET')return wallet.learning.settings();
  if(path==='/api/admin/progression'&&method==='PUT'){
   if(!data||typeof data!=='object')fail(400,'Thiếu cấu hình.');
   return wallet.learning.settings(data,user.username);
  }
  if(path==='/api/admin/frames'&&['GET','POST'].includes(method))return personal.manage(method==='GET'?null:data);
  if(path==='/api/admin/alerts'&&method==='GET'){
   expireAll();
   const items=query(`SELECT a.id,a.ended,a.mode,a.lesson,a.correct,json_array_length(a.questions) AS total,
    c.name AS course,trim(u.last||' '||u.first) AS student,u.username,r.seen
    FROM admin_exam_alerts r JOIN attempts a ON a.id=r.attempt JOIN users u ON u.id=a.user
    JOIN courses c ON c.id=a.course WHERE r.viewer=? AND NOT EXISTS (SELECT 1 FROM majors m WHERE m.id=c.major AND m.active=0) ORDER BY r.seen,a.ended DESC,a.id DESC LIMIT 40`,user.id);
   return {items,unread:get('SELECT count(*) AS n FROM admin_exam_alerts WHERE viewer=? AND seen=0',user.id).n,
    publicKey:pushReady(env)?env.VAPID_PUBLIC_KEY:null,mail:mailReady(env),
    pending:get('SELECT count(*) AS n FROM exam_mail m JOIN attempts a ON a.id=m.attempt WHERE m.sent IS NULL AND a.ended>=?',Number(env.EXAM_MAIL_FROM_MS||0)).n};
  }
  if(path==='/api/admin/alerts/read'&&method==='POST'){
   run('UPDATE admin_exam_alerts SET seen=1 WHERE viewer=? AND attempt=?',user.id,count(data.id,1,Number.MAX_SAFE_INTEGER,'Bài làm'));
   return {};
  }
  if(path==='/api/admin/devices/test'&&method==='POST'){
   if(!pushReady(env))fail(503,'Máy chủ chưa cấu hình Web Push.');
   const row=get('SELECT subscription FROM admin_devices WHERE session_key=? AND endpoint=?',user.sessionKey,required(data.endpoint,'Thiết bị',4096));
   if(!row)fail(409,'Hãy bật lại thông báo trên thiết bị này.');
   const sub=parse(row.subscription);
   if(!validDevice(sub))fail(400,'Thiết bị không hợp lệ.');
   let response;
   try{response=await sendDevicePush(env,sub,{kind:'push-test'})}
   catch{fail(502,'Không gửi được thông báo thử. Hãy kiểm tra cấu hình Web Push.')}
   if(!response.ok)fail(502,'Dịch vụ thông báo trả về lỗi '+response.status+'. Hãy tắt rồi bật lại thông báo.');
   return {ok:true};
  }
  if(path==='/api/admin/devices'&&method==='POST'){
   if(!pushReady(env))fail(503,'Máy chủ chưa cấu hình Web Push.');
   if(!validDevice(data))fail(400,'Đăng ký thông báo không hợp lệ.');
   run(`INSERT INTO admin_devices(endpoint,session_key,subscription) VALUES(?,?,?)
    ON CONFLICT(endpoint) DO UPDATE SET session_key=excluded.session_key,subscription=excluded.subscription`,
    data.endpoint,user.sessionKey,json({endpoint:data.endpoint,keys:{p256dh:data.keys.p256dh,auth:data.keys.auth}}));
   return {ok:true};
  }
  if(path==='/api/admin/devices'&&method==='DELETE'){
   run('DELETE FROM admin_devices WHERE session_key=? AND endpoint=?',user.sessionKey,required(data.endpoint,'Thiết bị',4096));
   return {ok:true};
  }
  if(path==='/api/admin/training-notes'&&method==='GET'){
   return query(`SELECT n.id,n.body,n.sent,n.reply,n.replied,n.lesson,c.name AS course,u.username,
    u.last || ' ' || u.first AS student FROM training_notes n JOIN users u ON u.id=n.owner
    JOIN courses c ON c.id=n.course JOIN majors m ON m.id=c.major AND m.active=1 ORDER BY n.reply IS NULL DESC,n.id DESC`);
  }
  const replyNote=/^\/api\/admin\/training-notes\/(\d+)$/.exec(path);
  if((replyNote||path==='/api/admin/training-notes') && method==='DELETE'){
   const ids=replyNote?[Number(replyNote[1])]:data.ids;
   const status=replyNote?'all':data.status;
   if(!Array.isArray(ids)||!ids.length||ids.some(id=>!Number.isSafeInteger(id)||id<1)||
      new Set(ids).size!==ids.length||!['all','waiting','done'].includes(status))
    fail(400,'Danh sách ghi chú hoặc trạng thái không hợp lệ.');
   const selected=json(ids);
   const owners=transact(()=>{
    const notes=query('SELECT owner,reply IS NOT NULL AS answered FROM training_notes WHERE id IN (SELECT value FROM json_each(?))',selected);
    if(replyNote&&!notes.length)fail(404,'Ghi chú không còn tồn tại.');
    if(notes.length!==ids.length||notes.some(n=>status!=='all'&&!!n.answered!==(status==='done')))
     fail(409,'Danh sách đã thay đổi. Hãy tải lại và chọn lại ghi chú.');
    run('DELETE FROM user_notices WHERE training_note IN (SELECT value FROM json_each(?))',selected);
    run('DELETE FROM training_notes WHERE id IN (SELECT value FROM json_each(?))',selected);
    return new Set(notes.map(n=>n.owner));
   });
   notifyChat(null,'training-notes');
   notifyChat(owners,'training-notes');
   notifyChat(owners,'notice');
   return {ok:true,deleted:ids.length};
  }
  if(replyNote && method==='POST'){
   const reply=required(data.reply,'Phản hồi',5000);
   const owner=transact(()=>{
    const note=get('SELECT n.*,c.name FROM training_notes n JOIN courses c ON c.id=n.course WHERE n.id=?',Number(replyNote[1]));
    if(!note)fail(404,'Ghi chú không còn tồn tại.');
    if(note.reply)fail(409,'Ghi chú này đã được trả lời. Hãy tải lại danh sách.');
    const replied=now();
    run('UPDATE training_notes SET reply=?,replied=?,responder=? WHERE id=?',reply,replied,user.id,note.id);
    run('INSERT INTO user_notices(recipient,body,sent,training_note) VALUES(?,?,?,?)',note.owner,
     'Admin đã trả lời ghi chú Training · Bài '+note.lesson+' · '+note.name+'.',replied,note.id);
    return note.owner;
   });
   notifyChat(owner,'training-notes');
   notifyChat(new Set([owner]),'notice');
   return {ok:true};
  }
  if(path==='/api/admin/ui'||path.startsWith('/api/admin/ui/')) return studio.route(path,method,data,user);
  const rewardRoute=/^\/api\/admin\/users\/(\d+)\/rewards$/.exec(path);
  if(rewardRoute){
   const owner=Number(rewardRoute[1]);
   const course=count(Number(url.searchParams.get('course')||0),0,Number.MAX_SAFE_INTEGER,'Môn học');
   if(method==='GET')return wallet.adminRewards(owner,course);
   if(method!=='POST')fail(405,'Thao tác không hợp lệ.');
   await verifyAdminPassword(user,{adminPassword:data.adminPassword,enabled:true});
   if(!get("SELECT 1 FROM users u JOIN sessions s ON s.user=u.id WHERE u.id=? AND u.role='admin' AND u.active=1 AND u.password=? AND s.key=? AND s.expires>?",user.id,user.password,user.sessionKey,now()))fail(403,'Phiên quản trị đã thay đổi.');
   return wallet.changeRewards(user,owner,course,data);
  }
  if(path==='/api/admin/shop-policy'&&['GET','POST'].includes(method))
   return manageShop({get,query,run,fail,transact},now(),method==='POST'?data:null,url.searchParams.get('days')==='30'?30:7);
  const ruleRoute=/^\/api\/admin\/reward-access\/([a-z0-9-]+)$/.exec(path);
  if(ruleRoute&&method==='GET')return wallet.access.history(ruleRoute[1]);
  if(ruleRoute&&method==='POST')return wallet.access.reject(ruleRoute[1],data);
  if(ruleRoute&&method==='PUT')return wallet.access.save(ruleRoute[1],data);
  const achievementRoute=/^\/api\/admin\/achievements(?:\/([a-z0-9-]+))?$/.exec(path);
  if(achievementRoute)return wallet.manageProducts(method,achievementRoute[1],data,true);
  const productRoute=/^\/api\/admin\/shop-products(?:\/([a-z0-9-]+))?$/.exec(path);
  if(productRoute)return wallet.manageProducts(method,productRoute[1],data);
  const unlock=/^\/api\/admin\/users\/(\d+)\/unlock-balances$/.exec(path);
  if(unlock && method==='POST')return unlockBalances(user,Number(unlock[1]),data);
  if (path==='/api/admin/data'&&method==='GET') {
   const section=url.searchParams.get('section');
   if(section==='questions')return adminQuestions();
   return adminData(section==='summary');
  }
  const sendGift=/^\/api\/admin\/giftcodes\/(\d+)\/send$/.exec(path);
  if(sendGift&&method==='GET'){
   return query(`SELECT DISTINCT n.recipient FROM gift_tickets t
    JOIN user_notices n ON n.history_id=t.history
    JOIN gift_codes g ON g.id=t.gift AND g.code=t.code WHERE t.gift=?`,Number(sendGift[1])).map(row=>row.recipient);
  }
  if(sendGift&&method==='POST'){
   const {viewers,delivered}=gifts.send(Number(sendGift[1]),data);
   if(viewers.length)notifyChat(new Set(viewers),'notice');
   return {delivered};
  }
  const giftRoute=/^\/api\/admin\/giftcodes(?:\/(\d+))?$/.exec(path);
  if(giftRoute)return gifts.manage(method,giftRoute[1]===undefined?null:Number(giftRoute[1]),data);
  const resultRoute=/^\/api\/admin\/users\/(\d+)\/results(?:\/(\d+))?$/.exec(path);
  const submission=/^\/api\/admin\/submissions\/(\d+)$/.exec(path);
  if(path==='/api/admin/online-students' && method==='GET') return query(...onlineStudentsQuery(now()));
  if(method==='DELETE' && (submission || path==='/api/admin/submissions')){
   const result=transact(()=>{
    if(submission){
     const attempt=get('SELECT * FROM attempts WHERE id=? AND started=?',Number(submission[1]),count(data.started,1,Number.MAX_SAFE_INTEGER,'Thời điểm bắt đầu'));
     if(!attempt) fail(404,'Lượt làm này không còn tồn tại.');
     deleteSubmission(attempt);return {deleted:1};
    }
    if(data.confirm!=='all') fail(400,'Cần xác nhận xóa tất cả bài làm.');
    const deleted=run('DELETE FROM attempts').changes;
    run('DELETE FROM mistakes');return {deleted};
   });
   notifyChat(null,'submission');return result;
  }
  if (submission && method==='GET') {
   const row=get("SELECT * FROM attempts WHERE id=?",Number(submission[1]));
   if (!row) fail(404,'Không tìm thấy lượt làm.');
   return visibleAttempt(expire(row));
  }
  const selection=path==='/api/admin/submissions/selection' && (method==='GET'||method==='DELETE');
  const submissions=selection || (path==='/api/admin/submissions' && method==='GET');
  if (submissions) expireAll();
  if (submissions || resultRoute || path==='/api/admin/results') {
   const owner=resultRoute?Number(resultRoute[1]):count(Number(url.searchParams.get('owner')||0),0,Number.MAX_SAFE_INTEGER,'Người dùng');
   if (selection || (method==='GET' && !resultRoute?.[2])) {
    const page=count(Number(url.searchParams.get('page')||0),0,10000000,'Trang');
    const pageSize=Number(url.searchParams.get('limit')||20);
    if (![10,20,50].includes(pageSize) && !(submissions && pageSize===6)) fail(400,'Số mục mỗi trang không hợp lệ.');
    const where=['NOT EXISTS (SELECT 1 FROM majors m WHERE m.id=c.major AND m.active=0)',submissions?"1=1":'a.ended IS NOT NULL'], args=[];
    if (submissions) {
     // A single start-date range applies to counts, selection, export and deletion.
     const from=url.searchParams.get('from'),to=url.searchParams.get('to');
     if(from && to && from>to)fail(400,'Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.');
     for(const value of [from,to]){
      if(!value)continue;
      const stamp=Date.parse(value+'T00:00:00Z');
      if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(stamp)||new Date(stamp).toISOString().slice(0,10)!==value)
       fail(400,'Ngày không hợp lệ.');
     }
     if(from){where.push('a.started>=?');args.push(Date.parse(from+'T00:00:00+07:00'));}
     if(to){where.push('a.started<?');args.push(Date.parse(to+'T00:00:00+07:00')+86400000);}
     const course=url.searchParams.get('course');
     if(course){where.push('a.course=?');args.push(course);}
    }
    if (owner) { where.push('a.user=?'); args.push(owner); }
    const lessonKey=url.searchParams.get('lesson');
    if (lessonKey) {
     const pair=/^(\d+)-(\d+)$/.exec(lessonKey);
     if (!pair) fail(400,'Bài không hợp lệ.');
     where.push('a.course=? AND a.lesson IS ?');
     args.push(Number(pair[1]),Number(pair[2])||null);
    }
    const search=url.searchParams.get('search')?.trim();
    if (search) {
     const term=searchText(search);
     const candidates=query(`SELECT a.id,u.last||' '||u.first||' '||u.username||' '||c.name||' '||
      'Bài '||a.lesson||' '||a.mode AS label
      FROM attempts a JOIN courses c ON c.id=a.course JOIN users u ON u.id=a.user WHERE `+where.join(' AND '),...args);
     where.push('a.id IN (SELECT value FROM json_each(?))');
     args.push(json(candidates.filter(row=>searchText(row.label).includes(term)).map(row=>row.id)));
    }
    const status=submissions?url.searchParams.get('status'):'done';
    const withClasses=submissions&&!!lookupAccounts;
    const tables=' FROM attempts a JOIN courses c ON c.id=a.course JOIN users u ON u.id=a.user'+
     (withClasses?' LEFT JOIN lookup_classes lc ON lc.owner=a.user':'');
    const room=submissions?url.searchParams.get('room'):null;
    const mode=submissions?url.searchParams.get('mode'):null;
    const monitor=submissions&&!selection&&url.searchParams.get('monitor')==='1';
    const facets=monitor?query(`SELECT a.mode,${withClasses?'lc.room':'NULL'} AS room,COUNT(*) AS amount
     ${tables} WHERE ${where.join(' AND ')}
     ${status==='active'?'AND a.ended IS NULL':status==='done'?'AND a.ended IS NOT NULL':''}
     GROUP BY a.mode${withClasses?',lc.room':''}`,...args):[];
    if(mode){where.push('a.mode=?');args.push(mode);}
    if(room){
     if(!withClasses)fail(400,'Máy chủ chưa hỗ trợ lọc lớp.');
     if(room==='none')where.push('lc.room IS NULL');
     else {where.push('lc.room=?');args.push(room);}
    }
    let source=tables+' WHERE '+where.join(' AND ');
    const totals='SELECT COUNT(*) AS total,COUNT(a.ended) AS done'+source;
    if(submissions && status==='active')source+=' AND a.ended IS NULL';
    if(submissions && status==='done')source+=' AND a.ended IS NOT NULL';
    if(selection){
     if(status && !['active','done'].includes(status))fail(400,'Trạng thái không hợp lệ.');
     if(method==='GET')return query('SELECT a.id,a.started'+source,...args).map(a=>[a.id,a.started]);
     const items=data.items;
     if(!Array.isArray(items)||!items.length||items.some(pair=>!Array.isArray(pair)||pair.length!==2||pair.some(n=>!Number.isSafeInteger(n)||n<=0))){
      fail(400,'Danh sách bài làm không hợp lệ.');
     }
     const selected=new Map(items);
     const result=transact(()=>{
      const matches=query('SELECT a.*'+source+' AND a.id IN (SELECT value FROM json_each(?))',...args,json([...selected.keys()]));
      if(matches.length!==items.length||matches.some(a=>selected.get(a.id)!==a.started)){
       fail(409,'Danh sách đã thay đổi. Chưa xóa bài nào. Hãy chọn lại các bài làm.');
      }
      deleteSubmissions(matches);
      return {deleted:matches.length};
     });
     notifyChat(null,'submission');
     return result;
    }
    const counts=get(totals,...args);
    const total=status==='active'?counts.total-counts.done:status==='done'?counts.done:counts.total;
    const current=Math.min(page,Math.max(0,Math.ceil(total/pageSize)-1));
    const sort=submissions?url.searchParams.get('sort'):null;
    const direction=url.searchParams.get('direction')==='asc'?'ASC':'DESC';
    const progress='(SELECT COUNT(*) FROM json_each(a.answers) WHERE value IS NOT NULL)';
    const order=sort==='progress'?'1.0*answered/NULLIF(json_array_length(a.questions),0) '+direction:
     sort==='score'?'(a.correct IS NULL) ASC,a.correct '+direction:
     sort==='time'?'a.started '+direction:(status==='done'?'a.ended':'a.started')+' DESC';
    const sql=`SELECT a.id,a.user,u.first,u.last,u.username,u.role,c.name AS course,a.lesson,a.mode,a.started,a.ended,a.correct,a.percent,json_array_length(a.questions) AS size
      ${submissions?', '+progress+' AS answered':''}${withClasses?', lc.room AS room':''}
      ${source} ORDER BY ${order},a.id DESC`;
    if(submissions && url.searchParams.get('history')==='1'){
     if(!owner)fail(400,'Chọn học sinh để xem lịch sử.');
     // A learner can leave several attempts unfinished. Prefer an open study tab.
     return query(`SELECT a.id,a.user,a.course AS courseId,c.name AS course,a.lesson,a.mode,a.started,a.ended,
       json_array_length(a.questions) AS size,
       CASE WHEN a.ended IS NULL THEN ${progress} ELSE NULL END AS answered,
       ROW_NUMBER() OVER (PARTITION BY a.course,a.lesson,a.mode ORDER BY a.started,a.id) AS turn,
       t.reported
       FROM attempts a JOIN courses c ON c.id=a.course
       LEFT JOIN (SELECT t.attempt,MAX(t.reported) AS reported FROM live_study_tabs t
        JOIN sessions s ON s.key=t.session_key WHERE s.user=? AND s.expires>? AND t.closed=0 AND t.reported>?
        GROUP BY t.attempt) t ON t.attempt=a.id
       WHERE a.user=? AND NOT EXISTS (SELECT 1 FROM majors m WHERE m.id=c.major AND m.active=0) ORDER BY a.started DESC,a.id DESC`,owner,now(),now()-75000,owner);
    }
    if(submissions && url.searchParams.get('export')==='1')return query(sql,...args);
    const rows=query(sql+' LIMIT ? OFFSET ?',...args,pageSize,current*pageSize);
    if (submissions) {
     const lessons=query(`SELECT c.id,c.name AS course,a.lesson,
      MIN(json_array_length(a.questions)) AS minSize,MAX(json_array_length(a.questions)) AS maxSize
      FROM attempts a JOIN courses c ON c.id=a.course JOIN majors m ON m.id=c.major AND m.active=1 GROUP BY c.id,c.name,a.lesson ORDER BY c.name,c.id,a.lesson`);
     const changes=url.searchParams.get('monitor')==='1'?query(`
      SELECT a.id,a.user,u.first,u.last,u.username,u.role,c.name AS course,a.lesson,a.mode,a.started,a.ended,
       b.lesson AS previous,b.id AS previousId${withClasses?',lc.room AS room':''}
      ${tables} JOIN attempts b ON b.id=(
        SELECT p.id FROM attempts p WHERE p.user=a.user AND p.course=a.course AND p.id<a.id
        ORDER BY p.id DESC LIMIT 1) WHERE ${where.join(' AND ')}
      AND a.started>=? AND b.lesson IS NOT a.lesson
      ORDER BY a.started DESC,a.id DESC LIMIT 5`,...args,now()-3600000):[];
     return {rows,lessons,counts,changes,page:current,pageSize,total,...(monitor?{facets,withClasses}:{})};
    }
    const lessons=query(`SELECT DISTINCT c.id,c.name AS course,a.lesson FROM attempts a JOIN courses c ON c.id=a.course
      WHERE a.ended IS NOT NULL AND NOT EXISTS (SELECT 1 FROM majors m WHERE m.id=c.major AND m.active=0) ORDER BY c.name,c.id,a.lesson`);
    return {rows,lessons,page:current,pageSize,total};
   }
   if (method==='DELETE' && resultRoute?.[2]) {
    return transact(()=>{
     const attempt=get('SELECT * FROM attempts WHERE user=? AND id=? AND ended=?',owner,Number(resultRoute[2]),count(data.ended,1,Number.MAX_SAFE_INTEGER,'Thời điểm nộp'));
     if (!attempt) fail(404,'Lượt làm này không còn trong lịch sử.');
     deleteSubmission(attempt);
     return {};
    });
   }
   if (method==='DELETE' && resultRoute && owner>0) {
    const cleared=transact(()=>{
     const deleted=run('DELETE FROM attempts WHERE user=?',owner).changes;
     const mistakes=run('DELETE FROM mistakes WHERE user=?',owner).changes;
     return {deleted,mistakes};
    });
    notifyChat(null,'submission');
    return cleared;
   }
  }

  if (method==='POST' && path==='/api/admin/questions/batch') {
   const {ids,operation}=data;
   if (!Array.isArray(ids)||!ids.length||ids.length>50||new Set(ids).size!==ids.length||
       !ids.every(id=>Number.isSafeInteger(id)&&id>0)||!['open','lock','delete'].includes(operation))
    fail(400,'Chọn từ 1 đến 50 câu hỏi và thao tác hợp lệ.');
   return transact(()=>{
    for (const id of ids) {
     const result=operation==='delete'?run('DELETE FROM questions WHERE id=?',id)
      :run('UPDATE questions SET active=? WHERE id=?',Number(operation==='open'),id);
     if (!result.changes) fail(409,'Danh sách đã thay đổi. Hãy tải lại trước khi tiếp tục.');
    }
    if(operation==='delete'){
     run('INSERT INTO question_id_watermark VALUES (1,?) ON CONFLICT(singleton) DO UPDATE SET highest_deleted=MAX(highest_deleted,excluded.highest_deleted)',Math.max(...ids));
     pruneDeletedQuestions();
    }
    return {count:ids.length};
   });
  }
  if (method==='POST' && path==='/api/admin/questions/bulk') return addQuestions(data);
  const majorRoute=/^\/api\/admin\/majors(?:\/(\d+))?$/.exec(path);
  if (majorRoute) {
   const id=Number(majorRoute[1]);
   if(method==='PATCH'&&id){
    if(typeof data.active!=='boolean')fail(400,'Chọn trạng thái Mở hoặc Khóa.');
    return setAdminStatus(user,'majors',id,data.active);
   }
   if (id && !get('SELECT id FROM majors WHERE id=?',id)) fail(404,'Không tìm thấy ngành.');
   if (method==='DELETE' && id) {
    if (get('SELECT id FROM courses WHERE major=? LIMIT 1',id)) fail(409,'Hãy chuyển các môn sang ngành khác trước khi xóa ngành.');
    run('DELETE FROM majors WHERE id=?',id);
    return {id};
   }
   if ((method==='POST' && !id) || (method==='PUT' && id)) {
    const name=required(data.name,'Tên ngành');
    if (get('SELECT id FROM majors WHERE name=? AND id<>?',name,id||0)) fail(409,'Tên ngành đã tồn tại.');
    const {banner}=data;
    if (banner!==undefined && banner!=='') {
     const asset=typeof banner==='string' && /^\/api\/ui-image\/([1-9]\d*)$/.exec(banner);
     if (!asset || !get("SELECT id FROM ui_assets WHERE id=? AND (url LIKE 'data:image/png;base64,%' OR url LIKE 'kv:%')",Number(asset[1])))
      fail(400,'Ảnh bìa ngành không hợp lệ.');
    }
    if (id) run('UPDATE majors SET name=? WHERE id=?',name,id);
    const major=id||Number(run('INSERT INTO majors(name) VALUES (?)',name).lastInsertRowid);
    if (banner==='') run('DELETE FROM major_banners WHERE major=?',major);
    else if (banner) run('INSERT INTO major_banners(major,banner) VALUES(?,?) ON CONFLICT(major) DO UPDATE SET banner=excluded.banner',major,banner);
    return {id:major};
   }
  }
  const action=/^\/api\/admin\/(courses|questions|users)(?:\/(\d+))?$/.exec(path);
  if (action) {
   const [,table,key]=action;
   const id=key?Number(key):null;
   if (method==='POST'&&!id || method==='PUT'&&id) {
    if (table==='courses') return courseWrite(data,id);
    if (table==='questions') return questionWrite(data,id);
    return userWrite(user,data,id);
   }
   if (method==='PATCH'&&id) {
    if (typeof data.active!=='boolean') fail(400,'Chọn trạng thái Mở hoặc Khóa.');
    return setAdminStatus(user,table,id,data.active);
   }
   if (method==='DELETE'&&id) {
    if (table==='users') {
     if (id===user.id) fail(400,'Không thể xóa tài khoản đang đăng nhập.');
     transact(()=>{
      if (!get('SELECT id FROM users WHERE id=?',id)) fail(404,'Không tìm thấy tài khoản.');
      run('DELETE FROM chat_messages WHERE owner=? OR sender=?',id,id);
      run('DELETE FROM mistakes WHERE user=?',id);
      run('DELETE FROM attempts WHERE user=?',id);
      run('DELETE FROM grants WHERE user=?',id);
      run('DELETE FROM users WHERE id=?',id);
      run('INSERT INTO user_id_watermark VALUES (1,?) ON CONFLICT(singleton) DO UPDATE SET highest_deleted=MAX(highest_deleted,excluded.highest_deleted)',id);
     });
     notifyChat(id,'reset');
     return {id};
    }
    if (table==='questions') return transact(()=>{
     if (!run('DELETE FROM questions WHERE id=?',id).changes) fail(404,'Không tìm thấy câu hỏi.');
     run('INSERT INTO question_id_watermark VALUES (1,?) ON CONFLICT(singleton) DO UPDATE SET highest_deleted=MAX(highest_deleted,excluded.highest_deleted)',id);
     pruneDeletedQuestions();
     return {id};
    });
    if (table==='courses') return transact(()=>{
     if (!get('SELECT id FROM courses WHERE id=?',id)) fail(404,'Không tìm thấy môn học.');
     const last=get('SELECT MAX(id) AS id FROM questions WHERE course=?',id);
     if (last.id) run('INSERT INTO question_id_watermark VALUES (1,?) ON CONFLICT(singleton) DO UPDATE SET highest_deleted=MAX(highest_deleted,excluded.highest_deleted)',last.id);
     run('DELETE FROM mistakes WHERE course=?',id);
     run('DELETE FROM attempts WHERE course=?',id);
     run('DELETE FROM grants WHERE course=?',id);
     run('DELETE FROM questions WHERE course=?',id);
     run('DELETE FROM courses WHERE id=?',id);
     run('INSERT INTO course_id_watermark VALUES (1,?) ON CONFLICT(singleton) DO UPDATE SET highest_deleted=MAX(highest_deleted,excluded.highest_deleted)',id);
     if (last.id) pruneDeletedQuestions();
     return {id};
    });
   }
  }
 }
 function listCourses(user,details=false){
  const admin=user.role==='admin';
  const fields=details?courseFields:'c.id,c.name,c.major,(SELECT logo FROM course_logos WHERE course=c.id) AS logo';
  return query('SELECT '+fields+',m.name AS majorName'+(details?courseFrom:' FROM courses c')+
   ' JOIN majors m ON m.id=c.major'+(admin?'':' JOIN grants g ON g.course=c.id')+
   ' WHERE c.active=1 AND m.active=1'+(admin?'':' AND g.user=?')+' ORDER BY m.name,c.id',...(admin?[]:[user.id]));
 }
 if(path==='/api/student-catalog' && method==='GET'){
  const courses=listCourses(user);
  const selected=courses.find(c=>c.id===Number(url.searchParams.get('course')))??courses[0];
  const details=selected?courses.filter(c=>c.major===selected.major).map(c=>skillHome(user,access(user,c.id))):[];
  return {courses,selected:selected?.id??null,details};
 }
 if (path==='/api/courses'&&method==='GET') return listCourses(user);
 const courseMatch=/^\/api\/courses\/(\d+)(?:\/(history|review|ui|insights))?$/.exec(path);
 if (courseMatch) {
  const course=access(user,Number(courseMatch[1]));
  if(courseMatch[2]==='review') studio.requireFeature(course.id,'review');
  if (method==='GET') {
   if (courseMatch[2]==='ui') return {ui:studio.published(course.id)};
   if (courseMatch[2]==='insights') return learningInsights(query,user.id,course.id,rooms?.skills());
   if (courseMatch[2]==='history') return attemptsHistory(user,course,url);
   if (courseMatch[2]==='review') {
    const items=reviewItems(user,course,url);
    return items;
   }
   return skillHome(user,course);
  }
  if (method==='POST'&&courseMatch[2]==='review') {
   const q=reviewItems(user,course,url).find(q=>q.id===data.question);
   if (!q) fail(404,'Câu hỏi này không có trong lượt ôn.');
   const choice=count(data.choice,0,choiceCount(q)-1,'Lựa chọn');
   const correct=choice===q.answer;
   const queued=get('SELECT snapshot FROM mistakes WHERE user=? AND course=? AND question=?',user.id,course.id,q.id);
   let reward;
   if (correct && queued) {
    const original=parse(queued.snapshot);
    if (reviewKey(original)===reviewKey(q)) {
     reward=transact(()=>{
      if(run('DELETE FROM mistakes WHERE user=? AND course=? AND question=?',user.id,course.id,q.id).changes)
       return wallet.learning.fix(user.id,course.id,q.id);
     });
    }
   }
   return { correct,reward, answer:q.answer, explanation:q.explanation, source:q.source, previous:q.previous };
  }
 }
 if (path==='/api/attempts'&&method==='POST') return start(user,data);
 const attemptMatch=/^\/api\/attempts\/(\d+)(?:\/(submit))?$/.exec(path);
 if (attemptMatch) {
  const a=expire(attemptOf(user,Number(attemptMatch[1])));
  if (method==='GET') return visibleAttempt(a);
  if (data.started!==undefined && data.started!==a.started) fail(410,'Lượt làm này đã được đóng.');
  if (data.version!==undefined && data.version!==a.signature) return {...visibleAttempt(a),updated:true};
  if (method==='POST'&&attemptMatch[2]==='submit') {
   return visibleAttempt(finish(a));
  }
  if (method==='PATCH'&&!attemptMatch[2]) return transact(()=>{
   if (a.ended) return visibleAttempt(a);
   const questions=parse(a.questions), answers=parse(a.answers), marks=parse(a.marks);
   const position=data.position===undefined ? a.position : count(data.position,0,questions.length-1,'Vị trí');
   if (data.index!==undefined) {
    const i=count(data.index,0,questions.length-1,'Câu hỏi');
    if (data.choice===null && a.mode!=='training' && questions[i].interaction) answers[i]=null;
    else if (data.choice!==undefined && (a.mode!=='training'||answers[i]===null)) answers[i]=count(data.choice,0,choiceCount(questions[i])-1,'Lựa chọn');
    if (a.mode==='training' && typeof data.mark==='boolean') {
     if (data.mark) run('INSERT OR IGNORE INTO training_bookmarks(user,question) SELECT ?,id FROM questions WHERE id=?',user.id,questions[i].id);
     else run('DELETE FROM training_bookmarks WHERE user=? AND question=?',user.id,questions[i].id);
    }
    if (data.mark===true&&!marks.includes(i)) marks.push(i);
    if (data.mark===false&&marks.includes(i)) marks.splice(marks.indexOf(i),1);
   }
   run('UPDATE attempts SET answers=?,marks=?,position=? WHERE id=?',json(answers),json(marks),position,a.id);
   if(data.choice!==undefined&&json(answers)!==a.answers)notifyChat(null,'submission-progress');
   if(data.compact===true){
    const feedback=[];
    if(a.mode==='training') answers.forEach((choice,index)=>{
     if(choice===null)return;
     const {answer,explanation,source}=questions[index];
     feedback.push({index,answer,explanation,source});
    });
    return {compact:true,position,answers,marks,feedback};
   }
   return visibleAttempt(attemptOf(user,a.id));
  });
 }
 fail(404,'Không tìm thấy chức năng.');
}
function expireAll(){ rooms?.sweep(); for (const a of query('SELECT * FROM attempts WHERE mode=\'testing\' AND ended IS NULL AND deadline<=?',now())) finish(a); }
if(localReady){
 const runtime={get,run,query,transact,userOf,expireAll,queuePush};
 const ready=localReady;
 localReady=undefined;
 ready(runtime);
 centralPurchase=(id,data)=>runtime.purchase(id,data);
 queuePush=id=>runtime.queuePush(id);
}
return {api,userOf,expireAll,pruneDeletedQuestions};
}
export {fail};
