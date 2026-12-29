import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {onLocalApiReady} from './api.mjs';
import {skillFor,examReport} from './spark-skills.mjs';
test('Spark skills follow original source positions and a frozen skill wins',()=>{
 for(const [level,size,total] of [[1,30,98],[2,36,160],[3,42,159]]){
  const found=new Set();
  for(let n=1;n<=total;n++){
   if(level===2&&n===159)continue;
   const source='GS6_SPARK_LV'+level+'_TRAINING_0'+Math.ceil(n/size)+'_(2526OT) · Câu '+((n-1)%size+1);
   const code=skillFor({source});
   assert.ok(code>=1&&code<=7,source);
   found.add(code);
   assert.equal(skillFor({source,skill:0}),0);
  }
  assert.equal(found.size,7);
 }
 const seat={name:'A',correct:7,answers:JSON.stringify([1,1,1,1,1,1,1,0,0,null]),
  questions:JSON.stringify(Array.from({length:10},(_,i)=>({answer:1,skill:i<5?1:4})))};
 const result=examReport(seat,{total:10,passScore:700});
 assert.equal(result.passed,true);
 assert.equal(result.points,700);
 assert.equal(result.blank,1);
 assert.deepEqual(result.skills[4],{total:5,correct:2});
 assert.equal(examReport(seat,{total:10,passScore:701}).passed,false);
});
test('Local Testing rooms isolate grades, enforce time and recover saved answers',async t=>{
 process.env.STUDY_DB=':memory:';
 process.env.HOST='127.0.0.1';
 delete process.env.STUDY_ADMIN_PASSWORD;
 let runtime;
 onLocalApiReady(r=>runtime=r);
 const {handleRequest,localStorageContext}=await import('./server.mjs');
 const {db}=localStorageContext();
 const server=createServer(handleRequest);
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(()=>server.close());
 const origin='http://127.0.0.1:'+server.address().port+'/api/';
 const login=async(username,password)=>{
  const res=await fetch(origin+'login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,password})});
  assert.equal(res.status,200);
  assert.equal((await res.json()).examRooms,true);
  const cookie=res.headers.get('set-cookie').split(';')[0];
  return async(path,data,status=200)=>{
   const response=await fetch(origin+'exam-rooms'+path,{headers:{cookie,'Content-Type':'application/json'},method:data?'POST':'GET',body:JSON.stringify(data)});
   const value=await response.json();
   assert.equal(response.status,status,value.error);
   return value;
  };
 };
 const admin=await login('admin','1'),student=await login('user','UserLocal2026!');
 await student('/admin',undefined,403);
 await admin('',undefined,403);
 const {students,lessons}=await admin('/admin?course=1');
 assert.ok(lessons.every(l=>Number.isInteger(l.number)));
 assert.equal(lessons[0].total,20);
 const spec={action:'create',course:1,title:'Ca mẫu',lesson:lessons[0].number,students:[students[0].id],minutes:10,starts:Date.now()+120000};
 await admin('/admin',{...spec,students:[1]},400);
 for(const passScore of [0,1001,1.5])await admin('/admin',{...spec,passScore},400);
 const {id}=await admin('/admin',{...spec,passScore:50});
 await admin('/admin',spec,409);
 const wait=await student('');
 assert.equal(wait.room.phase,'wait');
 assert.equal(wait.room.passScore,50);
 assert.equal(wait.questions,undefined);
 await student('',{id,action:'submit',version:0},409);
 await student('',{id,action:'fullscreenExit'},409);
 await student('',{id,action:'pageHidden'},409);
 await admin('/admin',{id,action:'start'});
 const paper=await student('');
 assert.equal(paper.questions.length,lessons[0].total);
 assert.equal(paper.room.phase,'live');
 assert.equal(paper.report,undefined);
 const position=await student('?loaded='+id+'&current=1');
 assert.equal(position.current,undefined);
 assert.equal((await admin('/admin')).seats[0].current,1);
 await student('?loaded='+id+'&current=999999');
 assert.equal((await admin('/admin')).seats[0].current,null);
 await student('?loaded='+id+'&current=review');
 assert.equal((await admin('/admin')).seats[0].current,'review');
 await student('',{id,action:'fullscreenExit'});
 await student('',{id,action:'fullscreenExit'});
 await student('',{id,action:'pageHidden'});
 await student('',{id,action:'pageHidden'});
 await student('?review='+id,undefined,403);
 const incident=(await admin('/admin')).seats[0];
 assert.equal(incident.hides,2);
 assert.ok(incident.lastHide>0);
 assert.equal(incident.exits,2);
 assert.ok(incident.lastExit>0);
 assert.ok(paper.questions.every(q=>!('answer' in q)&&!('explanation' in q)));
 await admin('/admin',{id,action:'extend'});
 assert.equal((await student('')).room.ends,paper.room.ends+300000);
 const correct=JSON.parse(db.prepare('select questions from exam_seats where room=?').get(id).questions)[0].answer;
 const save={id,action:'answer',index:0,choice:correct,version:0};
 await student('',save);
 await student('',save,409);
 const restored=await student('');
 assert.deepEqual(restored.questions,paper.questions);
 assert.equal(restored.answers[0],correct);
 assert.equal((await admin('/admin')).seats[0].answered,1);
 const progress=(await admin('/admin')).seats[0];
 assert.equal(progress.filled[0],true);
 assert.ok(progress.filled.every(x=>typeof x==='boolean'));
 assert.equal(progress.answers,undefined);
 await admin('/admin',{action:'release',id},409);
 db.prepare('update exam_rooms set ends=? where id=?').run(Date.now()-1,id);
 runtime.expireAll();
 await student('',{...save,version:1},409);
 assert.equal((await admin('/admin')).seats[0].correct,1);
 assert.equal((await admin('/admin')).seats[0].current,null);
 assert.equal((await admin('/admin')).seats[0].filled,undefined);
 assert.equal((await admin('/admin')).rooms[0].released,1);
 assert.equal((await student('')).correct,1);
 assert.equal((await student('?list=1'))[0].correct,1);
 const review=await student('?review='+id);
 assert.equal(review.report.passed,true);
 assert.equal(review.report.points,50);
 assert.deepEqual(review.report,(await student('')).report);
 assert.deepEqual(review.answers,restored.answers);
 assert.equal(review.questions[0].answer,correct);
 assert.deepEqual(review.questions.map(q=>q.id),paper.questions.map(q=>q.id));
 await student('?review=99999',undefined,403);
 const next=await admin('/admin',spec);
 await admin('/admin',{id:next.id,action:'start'});
 await student('');
 await student('',{action:'submit',id:next.id,version:0},409);
 const items=JSON.parse(db.prepare('select questions from exam_seats where room=?').get(next.id).questions);
 for(const [index,item] of items.entries()){
  await student('',{action:'answer',id:next.id,version:index,index,choice:(item.answer+1)%item.options.length});
 }
 await student('',{action:'submit',id:next.id,version:items.length});
 await student('',{action:'fullscreenExit',id:next.id},409);
 await student('',{action:'pageHidden',id:next.id},409);
 await student('',{action:'submit',id:next.id,version:0},409);
 assert.equal((await student('')).correct,undefined);
 assert.equal((await student('')).report,undefined);
 await student('?review='+next.id,undefined,403);
 await admin('/admin',{id:next.id,action:'collect'});
 assert.equal((await student('')).correct,0);
 assert.equal((await student('')).report.passed,false);
 assert.equal((await student('')).room.passScore,700);
 assert.equal((await student('?review='+next.id)).answers.length,lessons[0].total);
 assert.equal((await admin('/admin')).seats[0].correct,0);
 const last=await admin('/admin',{...spec,starts:Date.now()+3600000});
 const scheduled=await student('');
 assert.equal(scheduled.room.id,last.id);
 assert.equal(scheduled.room.phase,'scheduled');
 assert.equal(scheduled.questions,undefined);
 await student('',{id:last.id,action:'answer',index:0,choice:0,version:0},409);
 await admin('/admin',{id:last.id,action:'cancel'});
 assert.notEqual((await student('')).room?.id,last.id);
 assert.equal((await student('?list=1'))[0].phase,'cancelled');
 // Keep three active questions spread over three lessons. Six students exhaust
 // all three pairs and both orders for each pair.
 db.exec('UPDATE questions SET active=0 WHERE course=1');
 for(const slot of [1,21,41]){
  db.prepare(`INSERT INTO questions(course,slot,body,options,answer,explanation,active)
   VALUES(1,?,?,'["A","B","C","D"]',2,'Test',1) ON CONFLICT(course,slot)
   DO UPDATE SET active=1,options=excluded.options,answer=2`).run(slot,'Q'+slot);
 }
 const ids=[students[0].id];
 for(let i=1;i<6;i++){
  const uid=Number(db.prepare("INSERT INTO users(username,first,last,password,role,created) VALUES(?,?,'Test','','user',0)").run('exam'+i,String(i)).lastInsertRowid);
  db.prepare('INSERT INTO grants VALUES(?,1)').run(uid);
  ids.push(uid);
 }
 const mixed={...spec,lesson:0,students:ids,starts:Date.now()+120000,total:2};
 for(const total of [0,4,-1,1.5,null,'2'])await admin('/admin',{...mixed,total},400);
 await admin('/admin',{...mixed,lesson:1},400);
 const papers=id=>db.prepare('SELECT questions,answers FROM exam_seats WHERE room=? ORDER BY rowid').all(id)
  .map(row=>{
   const questions=JSON.parse(row.questions);
   assert.deepEqual(JSON.parse(row.answers),questions.map(()=>null));
   for(const q of questions)assert.equal(q.options[q.answer],'C');
   return questions;
  });
 const full=await admin('/admin',{...mixed,total:3});
 const all=papers(full.id);
 assert.equal(new Set(all.map(q=>q.map(x=>x.id).join())).size,6);
 for(const paper of all)assert.deepEqual(paper.map(q=>q.lesson).sort(),[1,2,3]);
 for(const q of all[0])assert.notDeepEqual(q.options,all[1].find(v=>v.id===q.id).options);
 await admin('/admin',{action:'cancel',id:full.id});
 const tiny=await admin('/admin',{...mixed,source:'lesson',groups:[1,2,3],allocation:'even'});
 const tinyPapers=papers(tiny.id);
 assert.equal(new Set(tinyPapers.slice(0,3).map(q=>q.map(x=>x.id).sort().join())).size,3);
 assert.equal(new Set(tinyPapers.map(q=>q.map(x=>x.id).join())).size,6);
 await admin('/admin',{action:'cancel',id:tiny.id});
 const partial=await admin('/admin',mixed);
 const variants=papers(partial.id);
 assert.equal(variants.length,6);
 assert.equal(new Set(variants.map(q=>q.map(x=>x.id).join())).size,6);
 assert.equal(new Set(variants.slice(0,3).map(q=>q.map(x=>x.id).sort().join())).size,3);
 await admin('/admin',{action:'start',id:partial.id});
 const live=await student('');
 assert.equal(live.room.total,2);
 assert.equal(live.questions.length,2);
 assert.ok(live.questions.every(q=>!('answer' in q)));
 assert.deepEqual((await student('')).questions,live.questions);
 for(const [index,q] of live.questions.entries()){
  await student('',{action:'answer',id:partial.id,index,choice:q.options.indexOf('C'),version:index});
 }
 await student('',{action:'submit',id:partial.id,version:2});
 await admin('/admin',{action:'collect',id:partial.id});
 assert.equal((await student('')).report.points,1000);

 // Two full lessons and one short lesson. All changes are in memory.
 db.exec("UPDATE courses SET size=30 WHERE id=1");
 for(let slot=1;slot<=68;slot++){
  db.prepare(`INSERT INTO questions(course,slot,body,options,answer,explanation,active)
   VALUES(1,?,?,'["A","B","C","D"]',2,'Test',1) ON CONFLICT(course,slot)
   DO UPDATE SET active=1,options=excluded.options,answer=2`).run(slot,'Q'+slot);
 }
 db.exec('INSERT OR REPLACE INTO exam_question_skills SELECT id,1+(slot%3) FROM questions WHERE course=1');
 const bank=await admin('/admin?course=1');
 assert.deepEqual(bank.lessons.map(g=>g.total),[30,30,8]);
 assert.deepEqual(bank.skills.map(g=>g.total),[22,23,23]);
 const plan={...mixed,starts:Date.now()+3600000,lesson:undefined,source:'lesson',groups:[1,2],allocation:'even',total:45};
 for(const change of [{groups:[]},{groups:[1,1]},{groups:[1,4]},{total:61},{source:'other'},{allocation:'other'},{quotas:[23,22]}])
  await admin('/admin',{...plan,...change},400);
 for(const quotas of [[20,20],[31,14],[45],[-1,46],[22.5,22.5],['23',22]])
  await admin('/admin',{...plan,allocation:'custom',quotas},400);
 for(const change of [{},{allocation:'random'},{groups:[1,2,3]},{allocation:'custom',quotas:[25,20]},
    {source:'skill',groups:[2,3],allocation:'custom',quotas:[22,23]}]){
  const config={...plan,...change};
  const {id}=await admin('/admin',config);
  const room=(await admin('/admin')).rooms.find(r=>r.id===id);
  assert.deepEqual(room.plan,{source:config.source,groups:config.groups,allocation:config.allocation,quotas:config.quotas??[]});
  const sets=papers(id);
  for(const paper of sets){
   assert.equal(paper.length,45);
   assert.equal(new Set(paper.map(q=>q.id)).size,45);
   const counts=config.groups.map(n=>paper.filter(q=>q[config.source]===n).length);
   assert.equal(counts.reduce((a,b)=>a+b),45);
   if(config.quotas)assert.deepEqual(counts,config.quotas);
   if(config.allocation==='even')assert.deepEqual(counts.sort((a,b)=>a-b),counts.length===2?[22,23]:[8,18,19]);
  }
  assert.equal(new Set(sets.map(p=>p.map(q=>q.id).sort().join())).size,6);
  await admin('/admin',{action:'cancel',id});
 }
 assert.equal(db.prepare('select count(*) n from attempts').get().n,0);
});
