import {parseEnv} from 'node:util';
import {readFileSync} from 'node:fs';
import {readdir,lstat} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {join} from 'node:path';
import {backupDatabase,restoreDatabase} from './database.mjs';
import {telegram} from './mirror.mjs';

function environment(){
 try{return parseEnv(readFileSync(new URL('../.env.storage',import.meta.url),'utf8'))}
 catch{return {}}
}
export function alerts(env=environment(),send=fetch,clock=Date.now){
 let previous=-Infinity,sending=false,retry=false;
 return async(failure=true)=>{
  if((!failure&&!retry)||sending||clock()-previous<1800000)return false;
  sending=true;
  try{
   const sent=await telegram(env,failure?'Lumi · Đồng bộ chưa thành công. Kiểm tra kết nối và các ví cần đối chiếu trong trang Admin.':'Lumi · Đã đồng bộ lại sau một lần gián đoạn. Kiểm tra hàng đợi trong trang Admin.',send);
   retry=false;
   if(sent)previous=clock();
   return sent;
  }catch{retry=true;previous=clock()-1500000;return false}
  finally{sending=false}
 };
}
const valid=/^\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d\.\d{3}Z-[a-f0-9-]{36}\.lumi$/;
export function recovery(dbPath,home=process.env.LOCALAPPDATA&&join(process.env.LOCALAPPDATA,'LumiBackup'),env=environment()){
 const folder=source=>source==='local'?home:source==='drive'?env.LUMI_DRIVE_DIR:undefined;
 async function archives(){
  const files=[];
  for(const source of ['local','drive']){
   const root=folder(source);
   if(!root)continue;
   try{
    const rows=await readdir(join(root,'LumiDB-v1'),{withFileTypes:true});
    for(const row of rows)if(row.isFile()&&valid.test(row.name))files.push({source,name:row.name});
   }catch(e){if(e.code!=='ENOENT'&&source==='local')throw e}
  }
  return files.sort((a,b)=>b.name.localeCompare(a.name));
 }
 async function check({source,name},restore=false){
  const root=folder(source);
  if(!root||typeof name!=='string'||!valid.test(name))throw Error('Unknown archive');
  const file=join(root,'LumiDB-v1',name);
  if(!(await lstat(file)).isFile())throw Error('Unknown file');
  const target=restore?join(home,'restored-'+randomUUID()+'.sqlite'):undefined;
  await restoreDatabase({home,file,target});
  return {verified:true,target};
 }
 return {archives,check,backup:()=>backupDatabase({home,dbPath,folder:home,limit:Number(env.LUMI_PREPAIR_LIMIT_BYTES||1e9)})};
}
