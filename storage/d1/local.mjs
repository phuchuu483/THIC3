import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {hkdfSync} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {parseEnv} from 'node:util';
import initSQLite from 'sql.js';
import {restore,unseal} from './archive.mjs';

const home=join(process.env.LOCALAPPDATA,'LumiBackup');
const root=readFileSync(join(home,'recovery.key'));
if(root.length!==32) throw Error('Invalid recovery key');
const derive=purpose=>Buffer.from(hkdfSync('sha256',root,'LumiD1-v1',purpose,32));
const [action,arg,dest]=process.argv.slice(2);
const key=derive('archive');
const pull=derive('drive-v2').toString('hex');
if(action==='secrets'){
 const config=parseEnv(readFileSync('.env.storage','utf8'));
 const BOT=config.LUMI_TELEGRAM_TOKEN, CHAT=config.LUMI_TELEGRAM_CHAT_ID;
 if(!BOT||!CHAT||config.LUMI_TELEGRAM_ENABLED!=='1') throw Error('Telegram disabled');
 const input=JSON.stringify({BOT,CHAT,ARCHIVE:key.toString('base64'),ADMIN:derive('admin').toString('hex'),PULL:pull});
 const result=spawnSync(process.execPath,[arg,'secret','bulk','--config','wrangler.backup.toml'],{input,stdio:['pipe','pipe','pipe']});
 if(result.status!==0) throw Error('Failed to upload secrets');
 console.log('Worker secrets installed');
} else if(action==='rotate-pull'){
 const result=spawnSync(process.execPath,[arg,'secret','bulk','--config','wrangler.backup.toml'],{input:JSON.stringify({PULL:pull}),stdio:'pipe'});
 if(result.status!==0) throw Error('Failed to update pull key');
 console.log('Pull key updated');
} else if(action==='restore'){
 const bytes=restore(await initSQLite(),await unseal(key,readFileSync(arg)));
 writeFileSync(dest,bytes,{flag:'wx',mode:0o600});
 console.log('Verified SQLite copy');
} else {
 const origin=readFileSync(join(home,'d1-origin.txt'),'utf8').trim();
 if(!/^https:\/\/lumi-d1-v1-backup\.[a-z0-9-]+\.workers\.dev$/.test(origin)) throw Error('Worker URL');
 const call=async(path,method='GET')=>fetch(origin+path,{method,redirect:'error',headers:{Authorization:'Bearer '+derive('admin').toString('hex')}});
 if(action==='run'){
  const res=await call('/run','POST');
  console.log(res.status,(await res.text()).slice(0,180));
  if(!res.ok) process.exitCode=1;
 } else if(action==='verify'||action==='seed'){
  const list=await (await call('/pending')).json();
  if(!list.length) throw Error('No pending files');
  const {name,sha}=list.at(-1);
  if(!/^im-db-\d{8}T\d{9}Z-(6h|day|month|manual)\.lumi$/.test(name)) throw Error('Archive name');
  const res=await call('/file/'+name);
  const file=Buffer.from(await res.arrayBuffer());
  if(Buffer.from(await crypto.subtle.digest('SHA-256',file)).toString('hex')!==sha) throw Error('Digest');
  const bytes=restore(await initSQLite(),await unseal(key,file));
  console.log('Restored from KV in memory',bytes.length,'bytes');
  if(action==='seed'){
   const dir=join(parseEnv(readFileSync('.env.storage','utf8')).LUMI_DRIVE_DIR,'LumiD1-v1');
   mkdirSync(dir,{recursive:true});
   const path=join(dir,name);
   writeFileSync(path,file,{flag:'wx'});
   if(!readFileSync(path).equals(file)) throw Error('Drive readback');
   console.log('Local Drive copy verified, awaiting cloud acknowledgment');
  }
 } else if(action==='setup'){
  const folder=readFileSync(parseEnv(readFileSync('.env.storage','utf8')).LUMI_DRIVE_DIR+':user.drive.id','utf8').trim();
  if(!/^[0-9A-Za-z_-]{15,100}$/.test(folder)) throw Error('Drive folder ID');
  const script=readFileSync('storage/d1/Drive.gs','utf8').replace('__ORIGIN__',origin).replace('__PULL__',pull).replace('__FOLDER__',folder);
  writeFileSync(join(home,'Install-LumiD1.gs'),script,{mode:0o600});
 } else throw Error('Unknown command');
}
