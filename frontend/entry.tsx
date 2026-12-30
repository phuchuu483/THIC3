import {entryStyle,loadStyle,onLanding} from './screen';
import {Login,appRoot} from './login';
import {requestJSON} from './api-response';
import {monthKey,state} from './shared';
import {startUpdates} from './updates';
import type {Session} from './types';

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
    location.replace(session.user.role==='admin'?'/admin':'/study');
    return;
  }
  appRoot.render(<Login api={api} boot={workspace}/>);
}
if('serviceWorker' in navigator && window.isSecureContext)
  void navigator.serviceWorker.register('/sw.js').catch(error=>console.warn('Lumi service worker:',error));
void launch().then(()=>startUpdates(
  ()=>!starting && (policy?.[0]()??onLanding),
  ()=>policy?.[1]()??false,
  message=>policy?.[2](message)
)).catch(error=>appRoot.render(<main className="loading"><p role="alert">{String(error)}</p>
  <button className="button primary" onClick={()=>location.reload()}>Thử lại</button></main>));
