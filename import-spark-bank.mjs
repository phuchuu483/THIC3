import assert from 'node:assert/strict';
import {DatabaseSync,backup} from 'node:sqlite';
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';

// Lumi stores the index of a whole response, including multi-select and matching.
function encode({labels,solution,kind,rows=[],image}){
 assert(labels.every(v=>v.trim()) && new Set(labels).size===labels.length);
 assert(solution.length && solution.every(i=>Number.isInteger(i)&&i>=0&&i<labels.length));
 const media=image?{image}:{};
 if(image)assert(/^\/assets\/spark-level1-\d+\.(jpg|png)$/.test(image)&&existsSync(new URL('./public'+image,import.meta.url)));
 if(!kind){
  assert.equal(solution.length,1);
  return [image?{options:labels,image}:labels,solution[0]];
 }
 const multi=kind==='multi',distinct=kind==='select';
 assert(multi||distinct||kind==='matrix');
 assert(multi||rows.length===solution.length);
 const interaction={kind,labels,rows,distinct};
 if(multi)interaction.limit=solution.length;
 const options=[];
 function visit(values){
  if(values.length===solution.length){options.push(values.join(','));return;}
  for(let i=multi&&values.length?values.at(-1)+1:0;i<labels.length;i++){
   if(!distinct||!values.includes(i))visit([...values,i]);
  }
 }
 visit([]);
 const answer=options.indexOf(solution.join(','));
 assert(answer>=0);
 return [{options,interaction,...media},answer];
}

export async function importSpark(bank,level,counts){
 assert([1,2].includes(level));
 assert.deepEqual(bank.map(set=>set.length),counts);
 const name="IC3 Spark Level "+level;
 const records=bank.flatMap((set,s)=>set.map((q,i)=>{
  const [options,answer]=encode(q);
  assert(q.body.trim()&&q.explanation.trim());
  return [q.body,JSON.stringify(options),answer,q.explanation,
   'GS6_SPARK_LV'+level+'_TRAINING_0'+(s+1)+'_(2526OT) · Câu '+(q.sourceNumber??i+1)];
 }));
 const file=resolve(process.env.STUDY_DB||'data/study.sqlite');
 assert(existsSync(file),'Database does not exist');
 const apply=process.argv.includes('--apply');
 const db=new DatabaseSync(file,{readOnly:!apply});
 try{
  db.exec('PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON');
  const courses=db.prepare("SELECT id,size FROM courses WHERE name=? AND (?=1 OR major IN (SELECT id FROM majors WHERE name='Tin Học Quốc Tế'))").all(name,level);
  assert.equal(courses.length,1);
  const [{id,size}]=courses;
  const read=db.prepare('SELECT slot,body,options,answer,explanation,source,active FROM questions WHERE course=? ORDER BY slot');
  const verify=()=>assert.deepEqual(read.all(id).map(r=>Object.values(r)),records.map((r,i)=>[i+1,...r,1]));
  if(read.get(id)){
   if(level===2)assert.equal(size,30);
   verify();
   console.log(records.length+' matching questions already present, unchanged.');
  }else if(!apply)console.log('Validated '+records.length+' questions. Use --apply to import.');
  else{
   const copy=file+'.before-lv'+level+'-'+Date.now()+'.sqlite';
   await backup(db,copy);
   const snapshot=new DatabaseSync(copy,{readOnly:true});
   try{
    assert.equal(snapshot.prepare('PRAGMA quick_check').get().quick_check,'ok');
    assert.equal(snapshot.prepare('SELECT size FROM courses WHERE id=?').get(id).size,size);
   }finally{snapshot.close();}
   console.log('Backup:',copy);
   db.exec('BEGIN IMMEDIATE');
   assert(!read.get(id));
   assert.equal(db.prepare('UPDATE courses SET size=30 WHERE id=? AND name=? AND size=?').run(id,name,size).changes,1);
   let next=db.prepare('SELECT max(coalesce((SELECT max(id) FROM questions),0),coalesce((SELECT max(highest_deleted) FROM question_id_watermark),0))+1 AS id').get().id;
   const insert=db.prepare('INSERT INTO questions(id,course,slot,body,options,answer,explanation,source,active) VALUES(?,?,?,?,?,?,?,?,1)');
   records.forEach((r,i)=>insert.run(next++,id,i+1,...r));
   verify();
   db.exec('COMMIT');
   console.log('Imported '+records.length+' questions into '+name+'.');
  }
 }finally{db.close();}
}
