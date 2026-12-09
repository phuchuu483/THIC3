import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
const data=resolve('data');
const backup=process.argv[2] ? resolve(process.argv[2]) : readdirSync(data).filter(n=>/^im-db-before-full-deploy-.*\.sql$/i.test(n)).map(n=>resolve(data,n)).sort((a,b)=>statSync(b).mtimeMs-statSync(a).mtimeMs)[0];
if(!backup) {console.error('No Production backup found. Pass the exact backup path as argument.');process.exit(1);}
const read=p=>readFileSync(p,'utf8').replace(/^\uFEFF/,'');
const sql=read(resolve(data,'deploy-ic3.sql'));
const source=read(backup);
const db=new DatabaseSync(':memory:');
let phase='load backup', failed=false;
const names=['IC3 Spark Level 1','IC3 Spark Level 2','IC3 Spark Level 3'];
function describe(expr){
 const course=names.find(n=>expr.includes("'"+n+"'"));
 if(expr.includes('FROM courses WHERE name=')&&expr.includes('COUNT(*)')&&!expr.includes('FROM questions'))return `${course}: duplicate course name`;
 if(expr.includes('FROM majors WHERE name=')&&expr.includes('COUNT(*)')&&!expr.includes('FROM courses'))return 'Major missing or ambiguous';
 if(expr.includes('AND size IS'))return `${course}: course size, active status or major differs`;
 if(expr.includes('FROM course_timing'))return `${course}: exam timing differs`;
 if(expr.includes('slot<1 OR slot>'))return `${course}: existing question outside expected slot range`;
 if(expr.includes('FROM questions')&&expr.includes('AND NOT ('))return `${course}: existing question differs at slot ${expr.match(/AND slot=(\d+)/)?.[1]||'?'}`;
 if(expr.includes('FROM questions')&&expr.includes('COUNT(*)'))return `${course}: question count differs`;
 return 'Other guard';
}
function show(db,label){
 console.log(label);
 console.table(db.prepare(`SELECT c.id,c.name,m.name AS major,c.size,c.active,t.mock_minutes,t.testing_minutes,(SELECT COUNT(*) FROM questions q WHERE q.course=c.id) AS total FROM courses c LEFT JOIN majors m ON m.id=c.major LEFT JOIN course_timing t ON t.course=c.id WHERE c.name IN ('IC3 Spark Level 1','IC3 Spark Level 2','IC3 Spark Level 3') ORDER BY c.name`).all());
}
try{
 console.log('Backup: '+backup+' (local copy only)');
 db.exec('PRAGMA foreign_keys=OFF;');
 db.exec(source);
 db.exec('PRAGMA foreign_keys=ON;');
 show(db,'PRODUCTION BACKUP:');
 const local=new DatabaseSync(resolve(process.env.STUDY_DB||'data/study.sqlite'),{readOnly:true});try{show(local,'LOCAL CURRENT:');}finally{local.close();}
 phase='simulate import';
 let count=0; const guards=[];
 const instrumented=sql.replace(/^INSERT INTO learning_ic3_guard_20261208 SELECT CASE WHEN \(([\s\S]*?)\) THEN 1 ELSE 0 END;(?=\r?$)/gm,(full,expr)=>{guards.push(describe(expr));return `INSERT INTO learning_ic3_guard_20261208 SELECT diag_guard(CASE WHEN (${expr}) THEN 1 ELSE 0 END, ${++count});`;});
 if(!count||count!==(sql.match(/^INSERT INTO learning_ic3_guard_20261208 SELECT CASE WHEN /gm)||[]).length)throw new Error('Unexpected SQL guard format; no simulation performed.');
 db.function('diag_guard',(ok,index)=>{if(ok!==1){failed=true;console.error(`FAILED GUARD #${index}: ${guards[index-1]}`);}return ok;});
 db.exec(instrumented);
 console.log(`SIMULATION PASSED: ${count} guards. No remote writes. Backup may differ from current D1.`);
}catch(e){ console.error(`STOP: ${phase}. ${e.message}`); if(!failed)console.error('No specific guard identified. Do not retry Production import until diagnosed.');process.exitCode=1; }
finally{db.close();}
