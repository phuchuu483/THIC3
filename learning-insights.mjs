import {skillFor} from './spark-skills.mjs';

// Use the saved answer key, including shuffled options. Only aggregates leave the server.
export function learningInsights(query,owner,course,skills){
 const rows=query(`WITH recent AS (
   SELECT * FROM (SELECT id,mode,percent,questions,answers FROM attempts
     WHERE user=? AND course=? AND mode='testing' AND ended IS NOT NULL
     ORDER BY ended DESC,id DESC LIMIT 5)
   UNION ALL
   SELECT * FROM (SELECT id,mode,percent,questions,answers FROM attempts
     WHERE user=? AND course=? AND mode='mock' AND ended IS NOT NULL
     ORDER BY ended DESC,id DESC LIMIT 5)
 )
 SELECT a.id,a.mode,a.percent,q.value->>'$.id' question,q.value->>'$.source' source,
   q.value->>'$.lesson' lesson,q.value->>'$.skill' skill,
   json_extract(a.answers,'$['||q.key||']')=json_extract(q.value,'$.answer') hit
 FROM recent a JOIN json_each(a.questions) q`,owner,course,owner,course);
 const attempts=new Map(),topics=new Map();
 for(const row of rows){
  attempts.set(row.id,{mode:row.mode,score:row.percent});
  const skill=skillFor({source:row.source,skill:row.skill??skills?.get(row.question)});
  const lesson=skill?0:row.lesson||0;
  const key=skill+':'+lesson;
  const topic=topics.get(key)??{skill,lesson,total:0,correct:0,blank:0};
  topic.total++;
  if(row.hit===1)topic.correct++;
  if(row.hit==null)topic.blank++;
  topics.set(key,topic);
 }
 const threshold=90;
 const recent=[...attempts.values()];
 const passed=recent.filter(a=>a.score>=threshold).length;
 const mock=recent.filter(a=>a.mode==='mock').length;
 const ready=recent.length>=3&&rows.length>=30&&mock>0;
 return {threshold,testing:recent.length-mock,mock,passed,total:rows.length,
  estimate:ready?recent.reduce((sum,a)=>sum+a.score,0)/recent.length:null,
  topics:[...topics.values()].sort((a,b)=>a.correct/a.total-b.correct/b.total||b.total-a.total)};
}
