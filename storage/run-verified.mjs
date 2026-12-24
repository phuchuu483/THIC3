import {resolve} from 'node:path';
import {openSource} from './postgres.mjs';
import {reconciliation,compareAccounts} from './reconciliation.mjs';
import {rehearse,inMemory} from './verified-trial.mjs';

export function syntheticTrial(){
 const local=Array.from({length:60},(_,i)=>({uid:i+1,username:'sample'+i,created:100,role:'user',coins:100,points:20,xp:11,days:1,rewards:2,
  aid:i+1,course:1,subject:'Class',lesson:1,mode:'testing',started:1000,ended:1300,correct:7,total:20}));
 const remote=local.map(r=>({...r,coins:11,correct:9}));
 const rows=compareAccounts(remote,local);
 for(const [i,row] of rows.entries()){
  row.history=[{seq:i+1,plan:i%2?'local':'d1',version:row.version,kind:'real',note:'demo'}];
 }
 return rows;
}

async function neon(){
 const input=process.stdin;
 if(!input.isTTY)throw Error('Interactive terminal required');
 let url;
 input.setRawMode(true);
 try{
  console.log('Ready for private input');
  let value='';
  for await(const chunk of input){
   value+=chunk.toString();
   if(value.includes('\x03')||value.length>4096)throw Error('Cancelled');
   if(/[\r\n]/.test(value)){url=new URL(value.trim());break}
  }
 }finally{input.setRawMode(false);input.pause()}
 if(url?.protocol!=='postgresql:'||!url.hostname.endsWith('.neon.tech'))throw Error('Invalid staging URL');
 url.hostname=url.hostname.replace('-pooler.','.');
 url.search='';
 const {Client}=await import('pg');
 const db=new Client({connectionString:url.href,ssl:{rejectUnauthorized:true},connectionTimeoutMillis:10000});
 await db.connect();
 return db;
}
if(import.meta.main){
 let db;
 try{
  const args=process.argv.slice(2);
  const connect=args.includes('--neon')?neon:inMemory;
  if(args.includes('--demo')){
   console.log('Synthetic only',await rehearse(syntheticTrial(),connect));
  }else{
   const file=resolve('data/study.sqlite');
   db=openSource(file);
   const manage=reconciliation({db,file},{readOnly:true,connect});
   const {plan}=await manage({action:'review'},null,()=>true);
   console.log('Review',plan.ready,plan.blocked);
   const {trial}=await manage({action:'trial',token:plan.token},null,()=>true);
   console.log('Verified only',trial);
  }
 }catch(e){console.error('Trial stopped',e.publicMessage||e.code||e.name);process.exitCode=1}
 finally{db?.close()}
}
