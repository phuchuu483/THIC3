import {existsSync,readFileSync,statSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {parseEnv} from 'node:util';
import {resolve} from 'node:path';
import {transport} from './transport.mjs';

export function startupFile(env){
 const hybrid=env.LUMI_SYNC_HYBRID==='1';
 if(env.LUMI_SYNC_AUTOSTART!=='1'||(!hybrid&&env.LUMI_SYNC_WALLET!=='1')||env.LUMI_SYNC_IMPORT!=='1')return null;
 if(hybrid){
  transport(env.LUMI_SYNC_ORIGIN,env.LUMI_HYBRID_KEY);
  if(env.LUMI_SYNC_KEY===env.LUMI_HYBRID_KEY)throw Error('Hybrid requires separate keys');
 }
 transport(env.LUMI_SYNC_ORIGIN,env.LUMI_SYNC_KEY);
 if(!env.STUDY_DB||!statSync(env.STUDY_DB).isFile()||!statSync(env.STUDY_DB).size)throw Error('Missing study database');
 return resolve(env.STUDY_DB);
}
export function configuredDatabase(hybridOnly=false){
 let env;
 try{env=parseEnv(readFileSync(new URL('../.env.sync',import.meta.url),'utf8'))}
 catch(e){if(e.code!=='ENOENT')throw e}
 if(hybridOnly&&env?.LUMI_SYNC_HYBRID!=='1')return null;
 return startupFile(env||{});
}
if(import.meta.main){
 // Match chay-local.cmd when Windows starts the classroom service first.
 const roster=fileURLToPath(new URL('../data/lumi-school-local.sqlite',import.meta.url));
 const file=existsSync(roster)?roster:configuredDatabase();
 if(file){
  process.env.STUDY_DB=file;
  process.env.HOST='127.0.0.1';
  process.env.PORT='3000';
  await import('../check-local-port.mjs');
  if(!process.exitCode)await import('../local-server.mjs');
  else if(process.exitCode===10)process.exitCode=0;
 }
}
