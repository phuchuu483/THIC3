// Release e1aec55 only. Run with Node 24.2+ and Git on a trusted machine.
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdtempSync,mkdirSync,statSync,rmSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {homedir,tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {setTimeout as delay} from 'node:timers/promises';

const commit='e1aec555166b349b69630d59f53370158dcf2553';
const dbId='e5c136a9-48db-4073-8aca-6882ecbf8031';
const site='https://learning-6os.pages.dev';
const read=f=>readFileSync(f,'utf8');
const tables=()=>JSON.parse(read('cloud/database.mjs').match(/const tables = (\[[^;]+\]);/)[1].replaceAll("'",'"'));
const test=(ok,msg)=>{if(!ok)throw Error(msg)};
export function plan(objects,cols){
 const has=name=>objects.includes(name), col=(t,c)=>cols.includes(t+'.'+c);
 const sql=name=>read('cloud/'+name+'.sql').trim();
 const out=[];
 const add=(...names)=>out.push(...names.map(sql));
 if(!has('student_rewards'))add('student-rewards');
 if(!has('wallet_exam_points'))add('student-wallet');
 if(!col('users','opening_coins'))add('account-opening');
 if(!has('shop_products'))add('shop-products');
 if(!col('shop_products','active'))add('shop-settings');
 add('arcade','gift-codes','training-notes','live-attempt-tabs');
 if(!col('user_notices','training_note'))add('training-note-links');
 add('achievements','reward-actions','streak-adjustments');
 if(!col('users','email'))add('admin-alerts');
 if(!col('majors','active'))add('major-status');
 add('major-ui');
 const ui=sql('subject-ui');
 const start=ui.indexOf('CREATE TABLE IF NOT EXISTS course_logos');
 test(start>0,'Không tìm được cấu trúc logo');
 out.push(ui.slice(start));
 add('revision',...['majors','subject-ui','theme-studio','gift-codes','user-notices','chat-unread',
  'student-rewards','shop-products','achievements','reward-actions','training-notes','admin-alerts'].map(x=>x+'-revision'));
 out.push('UPDATE app_revision SET revision=revision+1 WHERE id=1;');
 return out.join('\n')+'\n';
}
function checkSchema(names,cols){
 const missing=[...tables(),'live_study_tabs','wallet_new_user','wallet_streak','wallet_exam_points','wallet_transaction','attempt_points','app_revision'].filter(t=>!names.includes(t));
 test(!missing.length,'Thiếu cấu trúc D1: '+missing.join(', '));
 for(const c of ['users.email','users.opening_coins','shop_products.category','shop_products.active','user_notices.training_note'])
  test(cols.includes(c),'Thiếu cột '+c);
}
const objectsSQL="SELECT name FROM sqlite_schema WHERE type IN ('table','trigger','view')";
const colsSQL="SELECT m.name||'.'||p.name AS name FROM sqlite_schema m JOIN pragma_table_info(m.name) p WHERE m.type='table' AND m.name IN ('users','shop_products','user_notices')";
function validateBackup(file){
 const db=new DatabaseSync(':memory:',{enableForeignKeyConstraints:false});
 try{
  db.exec(read(file));
  const names=q=>db.prepare(q).all().map(r=>r.name);
  const before=names(objectsSQL);
  test(['app_revision','sessions','users','attempts','courses','user_notices','questions'].every(t=>before.includes(t)),'Sai cơ sở dữ liệu');
  const migration=plan(before,names(colsSQL));
  db.exec('PRAGMA foreign_keys=ON;');
  db.exec(migration);
  checkSchema(names(objectsSQL),names(colsSQL));
  test(!db.prepare('PRAGMA foreign_key_check').get(),'Có liên kết dữ liệu không hợp lệ');
  return migration;
 }finally{db.close()}
}
async function deploy(){
 const original=process.cwd();
 const work=mkdtempSync(join(tmpdir(),'lumi-deploy-'));
 const app=join(work,'app');
 const run=(bin,args,cwd=app,capture=false)=>execFileSync(bin,args,{cwd,stdio:capture?['inherit','pipe','inherit']:'inherit',encoding:'utf8'});
 const npm=(cwd,...args)=>process.platform==='win32'?run('cmd.exe',['/d','/c','npm',...args],cwd):run('npm',args,cwd);
 try{
  run('git',['-c','core.autocrlf=false','clone','--depth','1','--branch','main','https://github.com/phuchuu483/THIC3.git',app],work);
  test(run('git',['rev-parse','HEAD'],app,true).trim()===commit,'main đã thay đổi. Cần kiểm tra bản mới trước khi phát hành.');
  process.chdir(app);
  test(read('wrangler.toml').includes(dbId),'Sai cấu hình Production');
  // Pages Functions depend on node:crypto. Only adjust the temporary release checkout.
  writeFileSync('wrangler.toml','compatibility_flags = ["nodejs_compat"]\n'+read('wrangler.toml'));
  npm(app,'ci','--include=dev');
  npm(app,'run','check');
  run(process.execPath,['--test','release.test.mjs']);
  const version=JSON.parse(read('public/version.json')).version;
  const tools=join(work,'tools');mkdirSync(tools);
  npm(tools,'install','--no-save','wrangler@4');
  const wr=join(tools,'node_modules','wrangler','bin','wrangler.js');
  const cf=(args,cwd=app,capture=false)=>run(process.execPath,[wr,...args],cwd,capture);
  // Keep credentials in Wrangler's own login flow. Never copy them into this repository.
  if(!process.env.CLOUDFLARE_API_TOKEN)cf(['login'],tools);
  const list=JSON.parse(cf(['pages','project','list','--json'],app,true));
  test(JSON.stringify(list).includes('learning-6os.pages.dev'),'Không thấy dự án learning trong tài khoản này.');
  cf(['pages','functions','build','functions','--compatibility-date=2026-12-01','--compatibility-flags=nodejs_compat','--outdir='+join(work,'functions-build')]);
  writeFileSync(join(tools,'wrangler.json'),JSON.stringify({name:'lumi-d1-check',compatibility_date:'2026-12-01',d1_databases:[{binding:'DB',database_name:'im-db',database_id:dbId}]}));
  const d1=(cmd,args,capture=false)=>cf(['d1',cmd,'im-db','--remote',...args],tools,capture);
  const query=q=>JSON.parse(d1('execute',['--command',q,'--json'],true))[0].results;
  const backupDir=join(homedir(),'Lumi-backups');mkdirSync(backupDir,{recursive:true,mode:0o700});
  const backup=join(backupDir,'im-db-'+Date.now()+'.sql');
  d1('export',['--output',backup]);
  test(statSync(backup).size>0,'Sao lưu thất bại');
  console.log('Bản sao lưu riêng tư:',backup);
  const sql=validateBackup(backup);
  const file=join(tools,'upgrade.sql');writeFileSync(file,sql);
  const counts=()=>query('SELECT (SELECT count(*) FROM users) AS users,(SELECT count(*) FROM attempts) AS attempts,(SELECT count(*) FROM questions) AS questions')[0];
  const before=counts();
  d1('execute',['--file',file,'--yes']);
  checkSchema(query(objectsSQL).map(r=>r.name),query(colsSQL).map(r=>r.name));
  const after=counts();
  test(Object.keys(before).every(k=>after[k]>=before[k]),'Cần kiểm tra số lượng bản ghi sau cập nhật');
  cf(['pages','deploy','public','--project-name=learning','--branch=main','--commit-dirty=true','--commit-hash='+commit]);
  for(let n=0;n<20;n++){
   try{
    const get=path=>fetch(site+path,{signal:AbortSignal.timeout(10000),cache:'no-store'});
    const manifest=await get('/version.json?t='+Date.now());
    if(manifest.ok && (await manifest.json()).version===version){
     const api=await get('/api/session');
     if(api.ok && Object.hasOwn(await api.json(),'user')){
      console.log('Đã xác minh Lumi và API:',site,version);return;
     }
    }
   }catch{}
   await delay(3000);
  }
  throw Error('Đã gửi bản deploy, chưa xác minh được giao diện và API. Kiểm tra Cloudflare Pages.');
 }finally{process.chdir(original);rmSync(work,{recursive:true,force:true,maxRetries:3})}
}
if(resolve(process.argv[1])===fileURLToPath(import.meta.url))await deploy();
