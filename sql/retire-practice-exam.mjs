// One-time, offline SQLite migration. Call inside a transaction on a verified backup first.
// The caller owns the transaction and must roll it back on any failure.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

function preserved(db){
 const digest=createHash('sha256');
 for(const source of [
  'point_balance','rank_points','coin_balance','rank_coins','learner_xp','student_rewards','reward_actions',
  'exam_rooms','exam_seats','exam_plans','exam_question_skills','exam_screen_exits','exam_page_hides',
  'courses','grants','questions',"attempts WHERE mode<>'mock'"
 ]){
  digest.update(source);
  for(const row of db.prepare('SELECT * FROM '+source+' ORDER BY rowid').iterate())digest.update(JSON.stringify(row));
 }
 for(const sql of [
  'SELECT course,testing_minutes FROM course_timing ORDER BY course',
  'SELECT id,owner,stamp,points,xp,rate,details FROM learning_log ORDER BY id'
 ])for(const row of db.prepare(sql).iterate())digest.update(JSON.stringify(row));
 return digest.digest('hex');
}

export function retirePracticeExam(db){
 if(!db.isTransaction||!db.prepare('PRAGMA foreign_keys').get().foreign_keys)throw Error('Transaction and foreign keys required');
 const one=sql=>db.prepare(sql).get();
 const exists=name=>db.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name=?").get(name);
 const check=()=>{
  if(one('PRAGMA integrity_check').integrity_check!=='ok'||one('PRAGMA foreign_key_check'))throw Error('Database integrity check failed');
 };
 check();
 if(one("SELECT 1 FROM attempts WHERE mode='mock' AND ended IS NULL"))throw Error('Unfinished attempts need review');
 if(one("SELECT 1 FROM lumi_outbox o JOIN attempts a ON a.id=o.attempt WHERE o.delivered IS NULL AND a.mode='mock'"))throw Error('Pending sync needs review');
 const before=preserved(db);
 const old=one('SELECT count(*) n FROM mistakes').n;
 // Only touch pending mistakes also missed on a retired attempt. A later review
 // may already have cleared a question, so never recreate non-pending entries.
 db.exec(`
 CREATE TEMP TABLE retired_wrong AS
 SELECT DISTINCT m.user,m.course,m.question
 FROM attempts a JOIN json_each(a.questions) q JOIN json_each(a.answers) ans ON ans.key=q.key
 JOIN mistakes m ON m.user=a.user AND m.course=a.course AND m.question=q.value->>'$.id'
 WHERE a.mode='mock' AND ans.value IS NOT (q.value->>'$.answer');
 CREATE UNIQUE INDEX temp.retired_key ON retired_wrong(user,course,question);
 DELETE FROM mistakes WHERE (user,course,question) IN (SELECT * FROM retired_wrong);
 INSERT INTO mistakes(user,course,question,lesson,snapshot,choice)
 SELECT user,course,question,lesson,snapshot,choice FROM (
  SELECT r.*,COALESCE((q.slot+c.size-1)/c.size,j.value->>'$.lesson') lesson,j.value snapshot,ans.value choice,
   ROW_NUMBER() OVER(PARTITION BY r.user,r.course,r.question ORDER BY a.ended DESC,a.id DESC) AS priority
  FROM attempts a JOIN courses c ON c.id=a.course JOIN json_each(a.questions) j
  JOIN json_each(a.answers) ans ON ans.key=j.key
  JOIN retired_wrong r ON r.user=a.user AND r.course=a.course AND r.question=j.value->>'$.id'
  LEFT JOIN questions q ON q.id=r.question AND q.course=r.course
  WHERE a.mode='testing' AND a.ended IS NOT NULL AND ans.value IS NOT (j.value->>'$.answer')
 ) WHERE priority=1;
 DROP TABLE temp.retired_wrong;
 UPDATE learning_log SET title='Thành tích đã ghi nhận' WHERE attempt IN (SELECT id FROM attempts WHERE mode='mock');
 DELETE FROM lumi_inbox WHERE json_extract(NULLIF(payload,''),'$.mode')='mock';
 UPDATE learning_policy SET body=json_remove(body,'$.mock','$.mockXP')
 WHERE json_type(body,'$.mock') IS NOT NULL OR json_type(body,'$.mockXP') IS NOT NULL;
 UPDATE play_config SET body=json_set(body,'$.mode','testing') WHERE json_extract(body,'$.mode')='mock';
 `);
 const removed=db.prepare("DELETE FROM attempts WHERE mode='mock'").run().changes;
 for(const [table,fields] of [
  ['ui_templates',['layout_config']],['subject_ui_configs',['draft','published']],['major_ui_configs',['draft','published']],
  ['major_ui_config_versions',['snapshot']],['subject_ui_config_versions',['snapshot']],['ui_theme_packs',['config']]
 ])if(exists(table))for(const field of fields)db.exec(`UPDATE ${table} SET ${field}=json_remove(${field},'$.flags.mock')
  WHERE json_type(${field},'$.flags.mock') IS NOT NULL`);
 if(one("SELECT 1 FROM pragma_table_info('course_timing') WHERE name='mock_minutes'"))db.exec('ALTER TABLE course_timing DROP COLUMN mock_minutes');
 // Recreate only the scoring objects, never replay wallet initialization.
 const schema=readFileSync(new URL('../cloud/student-wallet.sql',import.meta.url),'utf8');
 const view=schema.match(/CREATE VIEW IF NOT EXISTS attempt_points AS[^;]+;/)[0];
 const trigger=schema.match(/CREATE TRIGGER IF NOT EXISTS wallet_exam_points[^]*?END;/)[0];
 db.exec('DROP TRIGGER IF EXISTS wallet_exam_points; DROP VIEW IF EXISTS attempt_points;'+view+trigger);
 if(exists('lumi_outbox25')){
  const events=readFileSync(new URL('./events25.sql',import.meta.url),'utf8');
  db.exec('DROP TRIGGER IF EXISTS lumi27_exam;'+events.match(/CREATE TRIGGER IF NOT EXISTS lumi27_exam[^]*?END;/)[0]);
 }
 check();
 if(preserved(db)!==before)throw Error('Protected data changed');
 return {removed,mistakesRemoved:old-one('SELECT count(*) n FROM mistakes').n};
}
