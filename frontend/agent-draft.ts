import {state,pendingChoices,pendingMarks} from './shared';
import type {AttemptDataUnion as Attempt,CompactProgress} from './types';

type Result=Attempt|CompactProgress;
type Reply={draftReply:number,status:number,data:unknown};
type Native={postMessage:(m:object)=>void,addEventListener:(event:string,cb:(e:{data:Reply})=>void)=>void};
const host=window as Window & {chrome?:{webview?:Native},lumiDrafts?:boolean,lumiPrepare?:()=>Promise<void>,lumiOutage?:()=>void};
const bridge=host.chrome?.webview;
const requests=new Map<number,(reply:Reply)=>void>();
let sequence=0;
bridge?.addEventListener('message',({data})=>requests.get(data?.draftReply)?.(data));
function rpc<T>(action:string,fields:object){
 return new Promise<T>((resolve,reject)=>{
  const draft=++sequence;
  const timeout=setTimeout(()=>{requests.delete(draft);reject(new TypeError('Agent đang kết nối lại.'))},23000);
  requests.set(draft,({status,data})=>{
   clearTimeout(timeout);requests.delete(draft);
   if(status===200)resolve(data as T);
   else reject(Object.assign(new Error('Chưa thể xác nhận bài trên Production.'),{status}));
  });
  bridge!.postMessage({draft,action,...fields});
 });
}
type Snapshot={answers:Attempt['answers'],marks:number[],position:number};
const snapshot=(a:Attempt):Snapshot=>({answers:a.answers.slice(),marks:a.marks.slice(),position:a.position});
const order=(a:Attempt)=>JSON.stringify(a.questions.map(q=>[q.id,q.options,q.interaction]));
let current:ReturnType<typeof session>|undefined;
export function mapping(a:Attempt,remote:number){
 if(current?.a===a&&Number.isSafeInteger(remote)&&remote>0)current.remote=remote;
}
export function needsMapping(a:Attempt){return current?.a===a&&!current.remote&&!current.cloud}
export function usingCloud(){return !!current?.cloud&&state.attempt===current.a}
function session(a:Attempt,owner:number){
 const key=JSON.stringify([owner,state.user?.username,a.course,a.mode,a.lesson,a.started,a.deadline,a.version]);
 return {a,owner,key,remote:0,cloud:false,seen:a.answers.map(value=>new Set([value])),ready:false,edits:[] as object[],saved:snapshot(a)};
}
export function checkpoint(a:Attempt,notify:(s:string)=>void){
 const s=current;
 if(!s||s.a!==a||!s.ready)return;
 const desired=snapshot(a);
 for(const [i,v] of pendingChoices)desired.answers[i]=v;
 const marked=new Set(a.marks);
 for(const [i,v] of pendingMarks)v?marked.add(i):marked.delete(i);
 desired.marks=[...marked];
 const value=JSON.stringify({base:s.saved,desired});
 void rpc('save',{key:s.key,value}).catch(()=>notify('Chưa lưu được bản tạm trên máy. Hãy giữ Lumi mở.'));
}
export async function recover(a:Attempt,notify:(s:string)=>void,trigger:()=>void){
 current=undefined;
 if(!bridge||!host.lumiDrafts||!state.user||state.admin||a.ended)return;
 const s=session(a,state.user.id);current=s;
 host.lumiOutage=()=>{
  if(current===s&&a===state.attempt&&!s.cloud&&s.ready&&s.remote)trigger();
 };
 if(location.hostname==='127.0.0.1'){
  let delay=3000;
  const prepare=async()=>{
   if(current!==s||a!==state.attempt||s.remote||s.cloud)return;
   await host.lumiPrepare?.();
   delay=Math.min(40000,delay*2);
   if(!s.remote)setTimeout(prepare,delay+Math.random()*1000);
  };
  void prepare();
 }
 try{
  const value=await rpc<string>('load',{key:s.key,value:''});
  if(!value||current!==s||a!==state.attempt)return;
  const {base,desired}=JSON.parse(value) as {base:Snapshot,desired:Snapshot};
  if(desired.answers.length!==a.size||base.answers.length!==a.size||desired.position<0||desired.position>=a.size)return;
  let conflict=false;
  desired.answers.forEach((choice,i)=>{
   if(choice===base.answers[i]||choice===a.answers[i])return;
   if(a.answers[i]!==base.answers[i]){conflict=true;return}
   pendingChoices.set(i,choice);
  });
  for(let i=0;i<a.size;i++){
   const mark=desired.marks.includes(i);
   if(mark!==base.marks.includes(i)&&mark!==a.marks.includes(i))pendingMarks.set(i,mark);
  }
  if(pendingChoices.size||pendingMarks.size||a.position===base.position)a.position=desired.position;
  if(conflict)notify('Có đáp án đã thay đổi trên máy khác. Em hãy kiểm tra lại.');
  else if(pendingChoices.size||pendingMarks.size)notify('Đã khôi phục bài làm tạm trên máy này.');
 }catch{notify('Không đọc được bản lưu tạm. Lumi đang dùng bài trên máy chủ.')}
 finally{ s.ready=true }
}
export function acknowledge(a:Attempt,result:Result){
 const s=current;
 if(s?.a!==a)return;
 result.answers.forEach((value,i)=>s.seen[i].add(value));
 s.saved={answers:result.answers.slice(),marks:result.marks.slice(),position:result.position};
}
export function finishDraft(a:Attempt){
 const s=current;
 if(s?.a!==a)return;
 current=undefined;
 host.lumiOutage=undefined;
 void rpc('clear',{key:s.key,value:''}).catch(()=>{});
}
export function temporary(error:unknown){
 const status=(error as {status?:number})?.status;
 return typeof status==='number'?status>=500:error instanceof TypeError;
}

// The native bridge is restricted to the fixed Production origin. No cookies
// or question keys are passed from one web origin to the other.
export async function attemptWrite(a:Attempt,body:object,submit:boolean,local:()=>Promise<Result>,force=false):Promise<Result>{
 const s=current;
 if(!s||s.a!==a||(!s.cloud&&!s.remote))return local();
 const request=<T>(action:string,body?:object)=>rpc<T>(action,{owner:s.owner,id:s.remote,body});
 if(!s.cloud){
  if(submit&&!force){
   // Probe with a read before a non-idempotent submission.
   try{
    const check=await fetch('/api/session/active',{cache:'no-store',signal:AbortSignal.timeout(3500)});
    force=check.status>=500;
   }catch{force=true}
  }
  if(!force)try{return await local()}catch(e){
   // A lost submission acknowledgment cannot safely be replayed on a second server.
   if(submit||!temporary(e))throw e;
  }
  try{
   const other=await request<Attempt>('read');
   if(a!==state.attempt||current!==s||other.started!==a.started||other.course!==a.course||
      other.mode!==a.mode||other.lesson!==a.lesson||other.version!==a.version||
      other.deadline!==a.deadline||order(other)!==order(a))throw Error();
   if(other.ended)return other;
   // Reconcile LAN saves which the teacher's periodic sync has not sent yet.
   const edits:object[]=[];
   for(let i=0;i<a.size;i++){
    const choice=a.answers[i],mark=a.marks.includes(i);
    const changed=choice!==other.answers[i];
    if(changed&&!s.seen[i].has(other.answers[i])&&other.answers[i]!==pendingChoices.get(i)&&other.answers[i]!==null)throw Error();
    const write=changed&&other.answers[i]!==pendingChoices.get(i);
    if(write||mark!==other.marks.includes(i))edits.push({index:i,choice:write?choice:undefined,mark,compact:true,started:a.started,version:a.version});
   }
   s.edits=edits;
   s.cloud=true;
  }catch{throw new TypeError('Chờ khôi phục kết nối để đồng bộ bài làm.')}
 }
 while(s.edits.length){
  const result=await request<Result>('patch',s.edits[0]);
  if(!result.compact&&(result.ended||result.updated))return result;
  s.edits.shift();
 }
 return request<Result>(submit?'submit':'patch',body);
}
