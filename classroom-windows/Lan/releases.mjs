import {execFile} from 'node:child_process';
import {readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../../',import.meta.url));
const version=value=>typeof value==='string'&&/^\d{10}$/.test(value)?value:null;
function current(){
 try{
  const envelope=JSON.parse(readFileSync(join(process.env.LOCALAPPDATA,'LumiLanPilot','updates','latest.json'),'utf8'));
  return version(JSON.parse(Buffer.from(envelope.data,'base64').toString()).release);
 }catch{return null}
}
export function buildShell(){
 const standard=join(process.env.ProgramFiles,'PowerShell','7','pwsh.exe');
 if(existsSync(standard))return standard;
 const saved=join(root,'classroom-windows/bin/release-shell.txt');
 const shell=existsSync(saved)?readFileSync(saved,'utf8').trim():'';
 const apps=join(process.env.ProgramFiles,'WindowsApps')+'\\';
 if(shell.startsWith(apps)&&/^OpenAI\.CodexPrimaryRuntime[\w.-]+\\dependencies\\native\\powershell\\pwsh\.exe$/i.test(shell.slice(apps.length))&&existsSync(shell))return shell;
 const windows=join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe');
 if(existsSync(windows))return windows;
 throw Error('No verified build shell');
}
function publish(){
 return new Promise((resolve,reject)=>{
  const exe=buildShell();
  const script=join(root,'classroom-setup','Build-Student.ps1');
  const policy=exe.toLowerCase().endsWith('\\powershell.exe')?['-ExecutionPolicy','RemoteSigned']:[];
  execFile(exe,['-NoProfile','-NonInteractive',...policy,'-File',script,'-FeedOnly','-PublishUpdate'],
   {cwd:root,windowsHide:true,timeout:600000,maxBuffer:1024*1024},(err,out,stderr)=>{
    const result=/Published LAN release (\d{10})\s*$/.exec(out)?.[1];
    if(err||!result||current()!==result){
     console.error('Lumi Agent publish failed',err?.code,stderr.slice(-600));
     reject(new Error('Publication failed'));
    }else resolve(result);
   });
 });
}
export function releaseManager({run=publish,latest=current(),readLatest=run===publish?current:null,enabled=!!process.env.LOCALAPPDATA&&process.platform==='win32'&&
 existsSync(join(process.env.LOCALAPPDATA,'LumiLanPilot','room.json'))}={}){
 let state={latest,phase:'idle'};
 let nextCheck=0;
 function refresh(){
  if(enabled&&readLatest&&state.phase!=='building'&&Date.now()>=nextCheck){
   nextCheck=Date.now()+5000;
   const id=version(readLatest());
   if(id&&(!state.latest||id>state.latest))state={phase:'published',latest:id};
  }
  return state;
 }
 const reports=new Map();
 const requests=new Map();
 function pending(id,instance){
  const request=requests.get(id);
  if(request&&request.instance===instance&&request.until>Date.now())return request.until;
  requests.delete(id);
  return 0;
 }
 function restart(req,admin,id,instance,cancel=false){
  if(!local(req)||req.method!=='POST'||admin?.role!=='admin'||req.headers.origin!=='http://'+req.headers.host||
   req.headers['sec-fetch-site']==='cross-site'||!/^application\/json(;|$)/i.test(req.headers['content-type']||''))return false;
  const r=reports.get(id);
  if(!r?.restartSupported||!instance||r.instance!==instance||r.seen<=Date.now()-20000)return false;
  if(cancel)requests.delete(id);
  else if(!pending(id,instance))requests.set(id,{instance,until:Date.now()+120000});
  return true;
 }
 const local=req=>enabled&&!req.lumiStudentLan&&['127.0.0.1','::1'].includes(req.socket.remoteAddress)&&
  /^(localhost|127\.0\.0\.1):3000$/.test(req.headers.host||'');
 function start(req,admin){
  if(!local(req)||admin?.role!=='admin'||req.method!=='POST'||req.headers.origin!=='http://'+req.headers.host||
    req.headers['content-type']!=='application/json'||req.headers['sec-fetch-site']==='cross-site')
   return {status:403,body:{error:'Chỉ admin trên máy giáo viên được phát hành Lumi Agent.'}};
  if(state.phase!=='building'){
   state={latest:state.latest,phase:'building'};
   Promise.resolve().then(run).then(id=>{
    if(!version(id))throw Error('Invalid release');
    state={phase:'published',latest:id};
   }).catch(()=>{state={phase:'failed',latest:state.latest}});
  }
  return {status:202,body:state};
 }
 function report(id,instance,headers){
  const running=version(headers['x-lumi-running']);
  const staged=version(headers['x-lumi-staged']);
  const reason=headers['x-lumi-restart-state'];
  const restartSupported=typeof reason==='string'&&/^[a-z-]{1,32}$/.test(reason);
  if(running)reports.set(id,{instance,running,staged,seen:Date.now(),restartSupported,reason:restartSupported?reason:null,
   autoRestart:headers['x-lumi-auto-restart']==='1',failed:headers['x-lumi-update-error']==='1'});
  else reports.delete(id);
  if(!running||!restartSupported)requests.delete(id);
  pending(id,instance);
  return refresh().latest;
 }
 function status(row){
  const entry=reports.get(row.id);
  if(!row.instance||!entry||row.instance!==entry.instance)return null;
  return {...entry,restartUntil:pending(row.id,row.instance)};
 }
 return {start,local,report,status,info:refresh,restart,pending};
}
