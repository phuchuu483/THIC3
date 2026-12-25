import {execFile} from 'node:child_process';
import {join,resolve} from 'node:path';
import {readFile,writeFile} from 'node:fs/promises';

export function parseTarget(value){
 const u=new URL(value);
 u.hostname=u.hostname.replace('-pooler.','.');
 if(u.protocol!=='postgresql:'||!u.hostname.endsWith('.neon.tech')||!u.username||!u.password||
    (u.port&&u.port!=='5432')||!/^\/[\w-]+$/.test(u.pathname))throw Error('Invalid Neon target');
 return {host:u.hostname,user:decodeURIComponent(u.username),password:decodeURIComponent(u.password),database:u.pathname.slice(1)};
}

// Store the connection only under the current Windows account, outside the repo and Drive.
async function protect(value,save){
 const script="[void][Reflection.Assembly]::LoadWithPartialName('System.Security');$v=[Console]::ReadLine();"+(save?
  "[Console]::Write([Convert]::ToBase64String([Security.Cryptography.ProtectedData]::Protect([Text.Encoding]::UTF8.GetBytes($v),$null,'CurrentUser')))":
  "[Console]::Write([Text.Encoding]::UTF8.GetString([Security.Cryptography.ProtectedData]::Unprotect([Convert]::FromBase64String($v),$null,'CurrentUser')))");
 return new Promise((ok,fail)=>{
  const proc=execFile('powershell.exe',['-NoProfile','-NonInteractive','-Command',"$ErrorActionPreference='Stop';"+script],
   {windowsHide:true,timeout:20000},(err,out)=>{
    if(err||!out)fail(Error('Windows credential unavailable'));else ok(out.trim());
   });
  proc.stdin.on('error',()=>{});
  proc.stdin.end(value+'\n');
 });
}
export async function credentials(home){
 return parseTarget(await protect(await readFile(join(home,'pg-neon.dpapi'),'utf8'),false));
}
export async function stagingConfig(home){
 const cfg=await credentials(home);
 if(cfg.host!=='ep-calm-night-bi7u7as3.c-5.ap-southeast-1.aws.neon.tech'||cfg.database!=='neondb')
  throw Error('Unexpected staging endpoint');
 return {...cfg,ssl:{rejectUnauthorized:true},connectionTimeoutMillis:15000};
}
if(import.meta.main&&process.argv.includes('--check')){
 const sample='sample';
 console.log('Windows round trip',await protect(await protect(sample,true),false)===sample);
}else if(import.meta.main){
 let phase='input';
 try{
  const home=resolve(process.env.LOCALAPPDATA,'LumiBackup');
  const input=process.stdin;
  if(!input.isTTY)throw Error();
  let secret='';
  input.setRawMode(true);
  try{
   console.log('Ready for private input');
   for await(const chunk of input){
    secret+=chunk.toString();
    if(secret.length>4096||secret.includes('\x03'))throw Error();
    if(/[\n\r]/.test(secret))break;
   }
  }finally{input.setRawMode(false);input.pause()}
  phase='target';
  const config=parseTarget(secret.trim());
  phase='protect';
  const encrypted=await protect(secret.trim(),true);
  phase='readback';
  if((await protect(encrypted,false))!==secret.trim())throw Error();
  phase='write';
  await writeFile(join(home,'pg-neon.dpapi'),encrypted,{flag:'wx',mode:0o600});
  console.log('Protected connection saved',config.database);
 }catch(e){console.error('Configuration failed',phase,e.code||e.name);process.exitCode=1}
}
