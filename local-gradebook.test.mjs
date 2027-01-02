import test from 'node:test';
import assert from 'node:assert/strict';
import {preview} from './preview-account-lookup.mjs';

test('Local admin Testing grades, shuffled choices, overrides and history',async t=>{
 const {server,db,demo}=await preview();
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(()=>server.close());
 async function post(path,data,cookie='',status=200){
  const r=await fetch('http://127.0.0.1:'+server.address().port+'/api/'+path,{
   method:'POST',headers:{cookie,'content-type':'application/json'},body:JSON.stringify(data)
  });
  const body=await r.json();
  assert.equal(r.status,status,body.error);
  return {body,cookie:r.headers.get('set-cookie')?.split(';')[0]};
 }
 const login=username=>post('login',{username,password:demo[username]});
 const teacher=await login('admin'),kid=await login('minhan.demo');
 assert.equal(teacher.body.localGrades,true);
 const student=kid.body.id;
 const course=db.prepare("INSERT INTO courses(name,size) VALUES('IC3 Spark Level 1',4)").run().lastInsertRowid;
 db.prepare('INSERT INTO grants(user,course) VALUES(?,?)').run(student,course);
 assert.equal(kid.body.pupilGrades,true);
 async function mine(cookie=kid.cookie,status=200){
  const r=await fetch('http://127.0.0.1:'+server.address().port+'/api/my-testing-grades?student=999',{headers:{cookie}});
  const body=await r.json();
  assert.equal(r.status,status,body.error);
  return body.courses?.find(c=>c.id===course);
 }
 await mine(teacher.cookie,403);
 for(let i=1;i<=6;i++)db.prepare("INSERT INTO questions(course,slot,body,options,answer,explanation) VALUES(?,?,'Q','[]',0,'')").run(course,i);
 assert.equal((await mine()).auto,null);
 const path='admin/testing-grades';
 const call=async(action,args={},status=200)=>(await post(path,{action,course,student,...args},teacher.cookie,status)).body;
 await post(path,{course,action:'list'},kid.cookie,403);
 const list=async()=>(await call('list')).people[0];
 assert.equal((await list()).auto,null);
 assert.equal((await list()).effective,'B');
 assert.equal((await mine()).effective,'B');
 await call('save',{revision:null,attempts:[],grade:'X',comment:''},400);
 assert.equal((await list()).mode,'auto');
 const attempt=(mode,lesson,answers,swap=false)=>{
  const qs=answers.map((_,i)=>({id:i+1,lesson,body:'Q'+i,options:swap?['B','A']:['A','B'],answer:swap?1:0}));
  return db.prepare(`INSERT INTO attempts(user,course,lesson,signature,mode,questions,answers,marks,position,started,ended,correct,percent)
   VALUES(?,?,?,'test',?,?,?,'[]',0,1,2,?,0)`).run(student,course,lesson,mode,JSON.stringify(qs),JSON.stringify(answers),answers.filter(v=>v===qs[0].answer).length).lastInsertRowid;
 };
 const initial=attempt('testing',1,[1,1,1,null]);
 assert.equal((await mine()).effective,'D');
 assert.equal((await list()).effective,'D');
 await call('save',{revision:null,attempts:[initial],grade:'S',comment:'Test'});
 const revision=(await list()).revision;
 const first=attempt('testing',1,[0,1,1,1],true);
 attempt('training',1,[1,1,1,1]);
 assert.equal((await list()).average,75);
 assert.equal((await mine()).effective,'S');
 assert.equal((await list()).mode,'manual');
 const d=await call('detail');
 assert.equal(d.mistakes[0].wrong,2);
 assert.equal(d.mistakes[0].common,'B');
 assert.equal(d.mistakes[0].correct,'A');
 assert.equal(d.mistakes.at(-1).blank,1);
 const second=attempt('testing',2,[0,0]);
 assert.equal((await list()).average,87.5);
 const note={revision,attempts:[first,second],grade:'A',comment:'Tiến bộ'};
 await call('save',note);
 await call('save',note,409);
 const row=await list();
 const report=await mine();
 assert.equal(report.review.comment,note.comment);
 assert.equal(report.review.grade,'A');
 assert.equal(report.average,row.average);
 assert.equal(report.auto,row.auto);
 assert.equal(report.scores[0].correct,3);
 assert.equal(row.auto,'B');assert.equal(row.grade,'A');
 await call('save',{...note,revision:row.revision,grade:null});
 assert.equal((await list()).grade,null);
 assert.equal((await call('detail')).history.length,3);
 assert.equal((await mine()).review.grade,null);
 attempt('testing',1,[0,0,0,0]);
 assert.equal((await mine()).auto,'S');
 assert.equal((await list()).auto,'S');
 assert.equal((await mine()).effective,'S');
 db.prepare("UPDATE testing_reviews SET rating='default' WHERE id=?").run((await list()).revision);
 assert.equal((await mine()).effective,'S');
 assert.equal((await list()).effective,'S');
 assert.equal((await list()).mode,'auto');
 assert.equal((await call('detail')).history[0].grade,null);
 assert.equal((await mine()).review.comment,note.comment);
 attempt('testing',2,[0,null]);
 assert.equal((await mine()).scores[1].blank,1);
 assert.equal((await mine()).auto,'B');
 db.prepare("DELETE FROM attempts WHERE course=? AND lesson=2").run(course);
 assert.equal((await mine()).auto,'A');
 db.prepare("DELETE FROM grants WHERE user=? AND course=?").run(student,course);
 assert.equal(await mine(),undefined);
});
