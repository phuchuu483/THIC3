import { DatabaseSync } from 'node:sqlite';
import { writeFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
const dbPath=resolve(process.env.STUDY_DB || 'data/study.sqlite');
if(!existsSync(dbPath)) throw new Error('Local database not found: '+dbPath);
const db=new DatabaseSync(dbPath,{readOnly:true});
const names=['IC3 Spark Level 1','IC3 Spark Level 2','IC3 Spark Level 3'];
const cols=['slot','body','options','answer','explanation','source','active'];
const q=v=>{if(v===null)return 'NULL';if(typeof v==='number' && Number.isSafeInteger(v))return String(v);if(typeof v==='string'&&!v.includes('\0'))return "'"+v.replaceAll("'","''")+"'";throw new Error('Unsupported SQL value');};
const sql=['-- Generated from local SQLite; IC3 only. Existing identical data is preserved.','CREATE TABLE learning_ic3_guard_20261208 (ok INTEGER NOT NULL CHECK(ok=1));'];
const guard=expr=>sql.push(`INSERT INTO learning_ic3_guard_20261208 SELECT CASE WHEN (${expr}) THEN 1 ELSE 0 END;`);
const courseId=name=>`(SELECT id FROM courses WHERE name=${q(name)})`;
const majorId=name=>`(SELECT id FROM majors WHERE name=${q(name)} COLLATE NOCASE)`;
let total=0;
try {
 db.exec('BEGIN');
 for(let i=0;i<names.length;i++){
  const name=names[i];
  const rows=db.prepare('SELECT c.*,m.name AS major_name FROM courses c LEFT JOIN majors m ON m.id=c.major WHERE c.name=?').all(name);
  if(rows.length!==1 || !rows[0].major_name)throw new Error('Missing or ambiguous course/major: '+name);
  const c=rows[0], questions=db.prepare('SELECT slot,body,options,answer,explanation,source,active FROM questions WHERE course=? ORDER BY slot').all(c.id);
  const timing=db.prepare('SELECT mock_minutes,testing_minutes FROM course_timing WHERE course=?').get(c.id);
  if(c.size!==[20,20,42][i]||questions.length!==[0,0,159][i]||questions.some((r,j)=>r.slot!==j+1))throw new Error('Unexpected size/count/slots: '+name);
  for(const r of questions){const o=JSON.parse(r.options);const opts=Array.isArray(o)?o:o.options;if(!Array.isArray(opts)||!Number.isInteger(r.answer)||r.answer<0||r.answer>=opts.length)throw new Error('Invalid answer/options: '+name+' '+r.slot);}
  const id=courseId(name), mid=majorId(c.major_name);
  guard(`(SELECT COUNT(*) FROM courses WHERE name=${q(name)})<=1`);
  sql.push(`INSERT INTO majors(name) SELECT ${q(c.major_name)} WHERE NOT EXISTS(SELECT 1 FROM majors WHERE name=${q(c.major_name)} COLLATE NOCASE);`);
  guard(`(SELECT COUNT(*) FROM majors WHERE name=${q(c.major_name)} COLLATE NOCASE)=1`);
  sql.push(`INSERT INTO courses(id,name,size,active,major) SELECT MAX(COALESCE((SELECT MAX(id) FROM courses),0),COALESCE((SELECT MAX(highest_deleted) FROM course_id_watermark),0))+1,${q(name)},${q(c.size)},${q(c.active)},${mid} WHERE NOT EXISTS(SELECT 1 FROM courses WHERE name=${q(name)});`);
  guard(`EXISTS(SELECT 1 FROM courses WHERE id=${id} AND size IS ${q(c.size)} AND active IS ${q(c.active)} AND major IS ${mid})`);
  if(timing){sql.push(`INSERT INTO course_timing(course,mock_minutes,testing_minutes) SELECT ${id},${q(timing.mock_minutes)},${q(timing.testing_minutes)} WHERE NOT EXISTS(SELECT 1 FROM course_timing WHERE course=${id});`);guard(`EXISTS(SELECT 1 FROM course_timing WHERE course=${id} AND mock_minutes IS ${q(timing.mock_minutes)} AND testing_minutes IS ${q(timing.testing_minutes)})`);}
  guard(`NOT EXISTS(SELECT 1 FROM questions WHERE course=${id} AND (slot<1 OR slot>${questions.length}))`);
  for(const r of questions){
   const match=cols.map(k=>`${k} IS ${q(r[k])}`).join(' AND ');
   guard(`NOT EXISTS(SELECT 1 FROM questions WHERE course=${id} AND slot=${r.slot} AND NOT (${match}))`);
   sql.push(`INSERT INTO questions(id,course,${cols.join(',')}) SELECT MAX(COALESCE((SELECT MAX(id) FROM questions),0),COALESCE((SELECT MAX(highest_deleted) FROM question_id_watermark),0))+1,${id},${cols.map(k=>q(r[k])).join(',')} WHERE NOT EXISTS(SELECT 1 FROM questions WHERE course=${id} AND slot=${r.slot});`);
  }
  guard(`(SELECT COUNT(*) FROM questions WHERE course=${id})=${questions.length}`);
  total+=questions.length;console.log(`${name}: ${questions.length} questions, major=${c.major_name}, size=${c.size}`);
 }
 db.exec('COMMIT');
}finally{db.close();}
sql.push('DROP TABLE learning_ic3_guard_20261208;');
for(const stmt of sql)if(Buffer.byteLength(stmt,'utf8')>100000)throw new Error('SQL statement exceeds D1 limit');
const out=resolve('data/deploy-ic3.sql');writeFileSync(out,sql.join('\n')+'\n','utf8');console.log(`Created ${out}; ${total} questions. No remote writes.`);
