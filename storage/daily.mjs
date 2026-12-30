import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomBytes} from 'node:crypto';
import {appendFile,writeFile} from 'node:fs/promises';
import {backupDatabase,restoreDatabase} from './database.mjs';
import {mirror,notify} from './mirror.mjs';
import {backupPostgres} from './pg-backup.mjs';
import {configuredDatabase} from './startup.mjs';

const env=process.env;
const home=join(env.LOCALAPPDATA,'LumiBackup');
const folder=env.LUMI_DRIVE_DIR;
const dbPath=env.STUDY_DB||(process.argv[2]==='daily'&&env.LUMI_DB_BACKUP==='1'&&configuredDatabase(true))||fileURLToPath(new URL('../data/study.sqlite',import.meta.url));
const [mode,file,target]=process.argv.slice(2);
if(mode==='init'){
 await writeFile(join(home,'recovery.key'),randomBytes(32),{flag:'wx',mode:0o600});
}else if(mode==='restore'||mode==='verify'){
 if(!file||mode==='restore'&&!target)throw Error('Missing input or destination');
 await restoreDatabase({home,file:resolve(file),target:mode==='restore'?resolve(target):undefined});
 console.log('SQLite integrity OK');
}else if(mode==='daily'){
 const log={started:new Date().toISOString(),database:'off',media:'pending',telegram:'off'};
 if(env.LUMI_DB_BACKUP==='1'){
  try{
   const result=await backupDatabase({home,folder,dbPath,limit:Number(env.LUMI_DB_LIMIT_BYTES||1000000000)});
   log.database='verified';log.archive=result;
  }catch(e){log.database='failed';console.error('Database:',e.message);process.exitCode=1}
 }
 if(env.LUMI_PG_BACKUP==='1'){
  try{
   log.pgArchive=await backupPostgres({home,folder,limit:Number(env.LUMI_PG_LIMIT_BYTES||1000000000)});
   log.postgres='verified';
  }catch(e){
   log.postgres='failed';console.error('PostgreSQL:',e.message);process.exitCode=1;
  }
 }
 let media;
 try{
  media=await mirror({folder,apply:true,limit:Number(env.LUMI_MEDIA_LIMIT_BYTES||1000000000)});
  log.media='verified';log.snapshot=media.snapshot;log.copied=media.copied;
 }catch(e){log.media='failed';console.error('Media:',e.message);process.exitCode=1}
 try{
  if(await notify(env,media,fetch,log))log.telegram='sent';
 }catch{log.telegram='failed';process.exitCode=1}
 log.finished=new Date().toISOString();
 await appendFile(join(home,'history.jsonl'),JSON.stringify(log)+'\n');
 console.log(log);
}else throw Error('Unknown command');
