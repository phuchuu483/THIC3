import {entryStyle,loadStyle,onLanding} from './screen';
import {Login,appRoot,adminDestination} from './login';
import {requestJSON} from './api-response';
import {monthKey,state} from './shared';
import {startUpdates} from './updates';
import type {Session} from './types';
import {mapping,needsMapping,usingCloud} from './agent-draft';

async function api<T>(path:string,method='GET',body?:unknown):Promise<T>{
  const {response,data}=await requestJSON('/api'+path,{
    method,credentials:'same-origin',...(body===undefined?{}:{
      headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
    })
  });
  if(!response.ok)throw new Error(data && typeof data==='object' && 'error' in data ? String(data.error) : 'Không thể kết nối.');
  return data as T;
}

let policy:Parameters<typeof startUpdates>|undefined;
let starting=false;
// Only the installed Agent calls these hooks. Browser tabs retain normal navigation.
const bridge=(window as Window & {chrome?:{webview?:{postMessage:(value:string)=>void}}}).chrome?.webview;
if(bridge){
 let badge:HTMLElement|undefined,preparing=false;
 function safe(){
  return !starting&&!state.busy&&!state.admin&&!state.attempt&&!state.review&&!document.hidden&&
   !document.querySelector('[data-exam],dialog[open],[aria-modal="true"],input:focus,textarea:focus,[contenteditable=true]:focus')&&
   (policy?.[0]()??(onLanding&&!Array.from(document.querySelectorAll<HTMLInputElement>('input:not([type=hidden]):not([type=checkbox])')).some(input=>input.value)));
 }
 Object.assign(window,{
  lumiLink:(status:string)=>{
   if(usingCloud())status='Đang làm bài trên Production';
   if(!badge){
    badge=document.createElement('div');
    badge.setAttribute('role','status');
    badge.style.cssText='position:fixed;bottom:4px;left:8px;z-index:10000;border-radius:20px;padding:3px 10px;color:white;font:600 12px/18px system-ui;pointer-events:none';
    document.body.append(badge);
   }
   if(badge.textContent!==status)badge.textContent=status;
   badge.style.background=status==='Học trực tuyến'?'#0757c1':status==='Đã kết nối phòng máy'?'#12634a':status==='Mất kết nối'?'#a1212b':'#87500d';
   return {owner:state.user?.id??0,safe:safe()};
  },
  lumiCanMove:(id:number)=>id===(state.user?.id??0)&&safe(),
  lumiPrepare:async()=>{
   const id=state.user?.id;
   if(!id||state.admin||preparing)return;
   preparing=true;
   try{
    const a=state.attempt;
    const r=await fetch('/api/agent-pass',{method:'POST',cache:'no-store',signal:AbortSignal.timeout(12000),
     headers:a&&needsMapping(a)&&location.hostname==='127.0.0.1'?{'X-Lumi-Attempt':String(a.id)}:{}});
    if(!r.ok)return;
    const grant=await r.json();
    if(grant.id===id&&state.user?.id===id){
     bridge.postMessage('switch:'+id+':'+grant.code);
     if(a&&grant.started===a.started)mapping(a,grant.remote);
    }
   }catch{}finally{preparing=false}
  }
 });
}
async function workspace(){
  if(starting)return;
  starting=true;
  const study=/^\/study\/?$/.test(location.pathname);
  const saved=study && history.state?.study;
  const params=new URLSearchParams({study:'1',notesMonth:monthKey(state.month)});
  if(saved?.course && saved.user){
    params.set('course',saved.course);
    params.set('owner',saved.user);
  }
  try{
    const [runtime,session]=await Promise.all([
      import('./app'),api<Session>('/session'+(study?'?'+params:'')),
      loadStyle(study?'study':'admin')
    ]);
    policy=await runtime.startWorkspace(session);
  }catch(error){
    appRoot.render(<main className="loading"><p role="alert">{error instanceof Error?error.message:'Không thể tải trang.'}</p>
      <button className="button primary" onClick={()=>location.reload()}>Thử lại</button></main>);
  }finally{starting=false}
}
async function launch(){
  if(!onLanding)return workspace();
  document.body.className='study-theme';
  const hint=document.createElement('link');
  hint.rel='preload';hint.as='image';hint.href='/assets/lumi-login-sky.webp';
  document.head.append(hint);
  const [session]=await Promise.all([api<Session>('/session'),entryStyle]);
  if(session.user){
    location.replace(session.user.role==='admin'?adminDestination():'/study');
    return;
  }
  appRoot.render(<Login api={api} boot={workspace}/>);
}
if('serviceWorker' in navigator && window.isSecureContext)
  void navigator.serviceWorker.register('/sw.js').catch(error=>console.warn('Lumi service worker:',error));
void launch().then(()=>startUpdates(
  ()=>!starting && (policy?.[0]()??onLanding),
  ()=>policy?.[1]()??(onLanding&&location.hostname==='127.0.0.1'&&!!document.querySelector('.sky-login:not(:has(.lookup-card))')),
  message=>policy?.[2](message)
)).catch(error=>appRoot.render(<main className="loading"><p role="alert">{String(error)}</p>
  <button className="button primary" onClick={()=>location.reload()}>Thử lại</button></main>));
