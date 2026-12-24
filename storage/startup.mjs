import {readFileSync,statSync} from 'node:fs';
import {parseEnv} from 'node:util';
import {resolve} from 'node:path';
import {transport} from './transport.mjs';

export function startupFile(env){
 if(env.LUMI_SYNC_AUTOSTART!=='1'||env.LUMI_SYNC_WALLET!=='1'||env.LUMI_SYNC_IMPORT!=='1')return null;
 transport(env.LUMI_SYNC_ORIGIN,env.LUMI_SYNC_KEY);
 if(!env.STUDY_DB||!statSync(env.STUDY_DB).isFile()||!statSync(env.STUDY_DB).size)throw Error('Missing study database');
 return resolve(env.STUDY_DB);
}
if(import.meta.main){
 let env;
 try{env=parseEnv(readFileSync(new URL('../.env.sync',import.meta.url),'utf8'))}
 catch(e){if(e.code!=='ENOENT')throw e}
 const file=startupFile(env||{});
 if(file){
  process.env.STUDY_DB=file;
  process.env.HOST='127.0.0.1';
  process.env.PORT='3000';
  await import('../check-local-port.mjs');
  if(!process.exitCode)await import('../local-server.mjs');
  else if(process.exitCode===10)process.exitCode=0;
 }
}
