import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const bank=JSON.parse(readFileSync(new URL('./data/ic3-spark-level-3.json',import.meta.url)));
assert.deepEqual(bank.map(set=>set.length),[42,42,42,33]);

// An attempt records one option index per question. Encode each permitted complete response
// as a tuple so saves, shuffling, scoring and historical attempts use the existing contract.
function encode(q) {
 const {kind, rows=[], labels, limit, image, solution}=q;
 if (!kind) return {options:image?{options:labels,image}:labels,answer:solution[0],explanation:labels[solution[0]]};
 const distinct=kind==='select' && new Set(solution).size===rows.length && rows.length===labels.length;
 const options=[];
 function visit(tuple) {
  if(tuple.length===(limit??rows.length)){ options.push(tuple.join(',')); return; }
  for(let i=0;i<labels.length;i++){
   if(kind==='multi' && tuple.length && i<=tuple.at(-1)) continue;
   if(distinct && tuple.includes(i)) continue;
   visit([...tuple,i]);
  }
 }
 visit([]);
 const answer=options.indexOf(solution.join(','));
 assert(answer>=0);
 return {options:{options,interaction:{kind,rows,labels,limit,distinct}},answer,
  explanation:solution.map((v,i)=>kind==='multi'?labels[v]:rows[i]+' — '+labels[v]).join('\n')};
}

const db=new DatabaseSync(process.env.STUDY_DB || new URL('./data/study.sqlite',import.meta.url),{readOnly:false});
try {
 db.exec('PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON; BEGIN IMMEDIATE');
 const course=db.prepare('SELECT id,size FROM courses WHERE name=?').all('IC3 Spark Level 3');
 assert.equal(course.length,1,'Cần đúng một môn IC3 Spark Level 3.');
 const id=course[0].id;
 const existing=db.prepare('SELECT slot,source,body,options,answer,explanation FROM questions WHERE course=? ORDER BY slot').all(id);
 const insert=db.prepare('INSERT INTO questions (id,course,slot,body,options,answer,explanation,source,active) VALUES(?,?,?,?,?,?,?,?,1)');
 let next=db.prepare('SELECT max(coalesce((SELECT max(id) FROM questions),0),coalesce((SELECT max(highest_deleted) FROM question_id_watermark),0))+1 AS id').get().id;
 const update=db.prepare('UPDATE questions SET explanation=? WHERE course=? AND slot=?');
 let added=0, updated=0, slot=0;
 assert(!existing.length || course[0].size===42,'Môn đã có bài với cách chia khác.');
 for(const [s,set] of bank.entries()) for(const [i,q] of set.entries()){
  slot++;
  const source='GS6_SPARK_LV3_TRAINING_0'+(s+1)+'_(2526OT) · Câu '+(i+1);
  const prior=existing.find(x=>x.slot===slot);
  const {options,answer,explanation:oldKey}=encode(q);
  const explanation=q.explanation;
  assert(explanation?.trim(),source);
  if(prior){
   assert.equal(prior.source,source,'Vị trí đã có câu hỏi khác: '+slot);
   if(prior.body===q.body && prior.answer===answer && prior.options===JSON.stringify(options) && prior.explanation===oldKey){
    update.run(explanation,id,slot);
    updated++;
   }
   continue;
  }
  insert.run(next++,id,slot,q.body,JSON.stringify(options),answer,explanation,source);
  added++;
 }
 db.prepare('UPDATE courses SET size=42 WHERE id=?').run(id);
 db.exec('COMMIT');
 console.log('IC3 Spark Level 3: thêm '+added+' câu; bổ sung '+updated+' diễn giải; đã kiểm tra '+slot+' vị trí.');
} finally {db.close();}

