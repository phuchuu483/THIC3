import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {learningInsights} from './learning-insights.mjs';

function setup(t){
 const db=new DatabaseSync(':memory:');
 t.after(()=>db.close());
 db.exec('CREATE TABLE attempts(id INTEGER PRIMARY KEY,user,course,mode,ended,percent,questions,answers)');
 const questions=Array.from({length:10},(_,i)=>({id:i,answer:i%2,lesson:2,
  source:i<5?'GS6_SPARK_LV1_TRAINING_01_(2526OT) · Câu '+(i+1):'other'}));
 function add(mode,score,ended=1,user=1,course=1){
  const answers=questions.map((q,i)=>i<score/10?q.answer:i===9?null:1-q.answer);
  db.prepare('INSERT INTO attempts VALUES(NULL,?,?,?,?,?,?,?)').run(user,course,mode,ended,score,JSON.stringify(questions),JSON.stringify(answers));
 }
 return {add,read:skills=>learningInsights((sql,...args)=>db.prepare(sql).all(...args),1,1,skills)};
}

test('Chỉ xét bài đã nộp đúng môn và người học, phân loại theo nguồn, bài và kỹ năng đã gán',t=>{
 const {add,read}=setup(t);
 add('training',100);add('testing',100,null);add('mock',100,2,2);add('testing',100,3,1,2);
 assert.equal(read().total,0);
 add('testing',80);
 assert.deepEqual(read().topics,[
  {skill:0,lesson:2,total:5,correct:3,blank:1},
  {skill:1,lesson:0,total:5,correct:5,blank:0}
 ]);
 assert.equal(read(new Map([[9,7]])).topics[0].skill,7);
});

test('Chỉ dự đoán từ 3 lượt Testing, 30 câu, lấy 5 lượt mới nhất theo thời gian và ID',t=>{
 const {add,read}=setup(t);
 add('mock',100,6);
 add('testing',0,1);add('testing',100,5);
 assert.equal(read().estimate,null);
 add('testing',80,5);
 assert.equal(read().estimate,60);
 for(let i=0;i<4;i++)add('testing',100,5);
 const result=read();
 assert.equal(result.total,50);
 assert.equal(result.estimate,96);
 assert.equal(result.passed,4);
});
