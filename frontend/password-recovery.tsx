import {useEffect,useRef,useState,type ReactNode,type FormEvent} from 'react';
import type {Api} from './studio-model';
import type {RecoveryStatus as Result,RecoveryRequest as RequestRow} from './types';

const path='/password-recovery',adminPath='/admin'+path,storage='lumi.recovery.ticket';
const message=(e:unknown)=>e instanceof Error?e.message:'Không thể kết nối. Hãy thử lại.';
export function savedRecovery(){
 try{return sessionStorage.getItem(storage)||localStorage.getItem(storage)}catch{return null}
}
function remember(ticket:string,persist=false){
 try{
  sessionStorage.removeItem(storage);localStorage.removeItem(storage);
  if(ticket)(persist?localStorage:sessionStorage).setItem(storage,ticket);
 }catch{/* Keep the active dialog usable when browser storage is disabled. */}
}
function Popup({title,children,close}:{title:string;children:ReactNode;close:()=>void}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{
  const el=ref.current!;
  el.showModal();
  return ()=>el.close();
 },[]);
 return <dialog className="recovery-dialog" aria-label={title} ref={ref}
  onCancel={e=>{e.preventDefault();close()}}>
  <h2>{title}</h2>{children}
 </dialog>;
}

function useRefresh(enabled:boolean,kind:string,load:()=>Promise<void>){
 const latest=useRef(load);
 latest.current=load;
 useEffect(()=>{
  if(!enabled)return;
  let running=false;
  async function refresh(){
   if(running||document.hidden)return;
   running=true;
   try{await latest.current()}finally{running=false}
  }
  function push(e:MessageEvent){if(e.data?.kind===kind)void refresh()}
  void refresh();
  const timer=window.setInterval(refresh,kind==='recovery-request'?10000:4000);
  document.addEventListener('visibilitychange',refresh);
  navigator.serviceWorker?.addEventListener('message',push);
  return ()=>{
   window.clearInterval(timer);
   document.removeEventListener('visibilitychange',refresh);
   navigator.serviceWorker?.removeEventListener('message',push);
  };
 },[enabled,kind]);
}

export function RecoveryAdmin({api}:{api:Api}){
 const [items,setItems]=useState<RequestRow[]>([]);
 const [later,defer]=useState(''),[busy,lock]=useState(false),[error,warn]=useState('');
 const item=items[0];
 const generation=useRef(0);
 useRefresh(!busy,'recovery-request',async()=>{
  const version=generation.current;
  try{
   const rows=await api<RequestRow[]>(adminPath);
   if(version===generation.current){setItems(rows);if(item?.id!==rows[0]?.id)warn('')}
  }catch{if(item)warn('Chưa cập nhật được danh sách. Hệ thống sẽ tự thử lại.')}
 });
 useEffect(()=>{
  const show=(e:MessageEvent)=>{if(e.data?.kind==='recovery-request')defer('')};
  navigator.serviceWorker?.addEventListener('message',show);
  return ()=>navigator.serviceWorker?.removeEventListener('message',show);
 },[]);
 if(!item)return null;
 async function review(approve:boolean){
  if(busy)return;
  generation.current++;lock(true);warn('');
  try{
   await api(adminPath,'POST',{id:item.id,approve});
   setItems(rows=>rows.filter(r=>r.id!==item.id));
  }catch(e){warn(message(e))}finally{lock(false)}
 }
 if(later===item.id)return <button className="recovery-reminder" onClick={()=>defer('')}>Cấp lại mật khẩu ({items.length})</button>;
 const postpone=()=>{if(!busy)defer(item.id)};
 return <Popup key={item.id} title="Yêu cầu cấp lại mật khẩu" close={postpone}>
  <p><strong>{item.last} {item.first}</strong> · {item.username}</p>
  <p className="recovery-code">Mã đối chiếu <strong>{item.id.slice(0,6).toUpperCase()}</strong></p>
  <p>Hãy xác minh danh tính học sinh và đối chiếu mã trực tiếp trước khi đồng ý. PIN cũ và các phiên đăng nhập sẽ bị thu hồi.</p>
  {error&&<p role="alert">{error}</p>}
  <button disabled={busy} onClick={postpone}>Để sau</button>
  <div className="recovery-actions">
   <button disabled={busy} onClick={()=>void review(false)}>Từ chối</button>
   <button className="recovery-primary" disabled={busy} onClick={()=>void review(true)}>Đồng ý</button>
  </div>
 </Popup>;
}

export function RecoveryStudent({api,username,close}:{api:Api;username:string;close:(name?:string)=>void}){
 const [ticket,setTicket]=useState(savedRecovery),[result,setResult]=useState<Result>();
 const [key,setKey]=useState<string|null>(),[busy,lock]=useState(false),[error,warn]=useState('');
 const [note,tell]=useState(''),[hidden,hide]=useState(false);
 useEffect(()=>{
  const show=()=>hide(false);
  window.addEventListener('show-recovery',show);
  return ()=>window.removeEventListener('show-recovery',show);
 },[]);
 const supported=window.isSecureContext&&'serviceWorker' in navigator&&'Notification' in window&&'PushManager' in window;
 useEffect(()=>{
  if(!ticket&&supported)void api<{publicKey:string|null}>(path).then(r=>setKey(r.publicKey)).catch(()=>setKey(null));
 },[ticket,supported,api]);
 useRefresh(!!ticket&&(!result||result.state==='pending'),'recovery-result',async()=>{
  try{
   const r=await api<Result>(path,'POST',{action:'status',ticket});
   setResult(r);warn('');
   if(r.state!=='pending')hide(false);
  }catch(e){warn(message(e))}
 });
 useEffect(()=>{
  if(result?.state!=='approved')return;
  const timer=window.setTimeout(()=>setResult({...result,state:'expired'}),Math.max(0,result.expires-Date.now()));
  return ()=>window.clearTimeout(timer);
 },[result]);
 async function submit(e:FormEvent<HTMLFormElement>){
  e.stopPropagation();e.preventDefault();
  if(busy)return;
  const data=new FormData(e.currentTarget);
  lock(true);warn('');
  try{
   if(ticket){
    if(result?.state!=='approved')return;
    const r=await api<Result>(path,'POST',{action:'finish',ticket,temporary:result.temporary,password:data.get('newPassword'),confirm:data.get('confirm')});
    remember('');
    if(r.state==='done')close(r.username);
    else setResult(r);
   }else{
    let subscription;
    if(key&&data.has('push')){
     try{
      if(await Notification.requestPermission()!=='granted')throw Error();
      const reg=await navigator.serviceWorker.getRegistration();
      if(!reg?.active)throw Error();
      subscription=(await reg.pushManager.getSubscription()??await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key})).toJSON();
     }catch{tell('Không bật được thông báo. Em hãy giữ trang này mở để nhận phản hồi.')}
    }
    const r=await api<{ticket:string}>(path,'POST',{action:'request',username:data.get('username'),subscription});
    remember(r.ticket,!!subscription);setTicket(r.ticket);
   }
  }catch(e){warn(message(e))}finally{lock(false)}
 }
 const pending=ticket&&(!result||result.state==='pending');
 function dismiss(){
  if(busy)return;
  if(pending){hide(true);return}
  if(result?.state!=='approved')remember('');
  close();
 }
 if(hidden)return <button className="recovery-reminder" onClick={()=>hide(false)}>Đang chờ cấp lại mật khẩu</button>;
 const title=!ticket?'Quên mật khẩu?':pending?'Đang chờ quản trị viên':result?.state==='approved'?'Đã cấp lại mật khẩu':result?.state==='denied'?'Yêu cầu bị từ chối':'Yêu cầu đã hết hạn';
 return <Popup title={title} close={dismiss}>
  <form onSubmit={submit}>
   {!ticket&&<>
    <p>Nhập tài khoản học sinh để gửi yêu cầu đến quản trị viên.</p>
    <label>Tên tài khoản<input name="username" defaultValue={username} required maxLength={48} autoCapitalize="none" autoComplete="username"/></label>
    {key&&supported?<label className="recovery-opt"><input type="checkbox" name="push"/> Nhận thông báo trên thiết bị cá nhân này</label>
     :<small>{!supported?'Để nhận thông báo, dùng HTTPS. Trên iPhone, mở Lumi từ màn hình chính.':'Em sẽ nhận phản hồi ngay tại trang này.'}</small>}
    <button className="recovery-primary" disabled={busy}>Gửi yêu cầu</button>
   </>}
   {pending&&<>
    {result?.state==='pending'&&<p className="recovery-code">Mã đối chiếu <strong>{result.code}</strong></p>}
    <p>Đọc mã này cho thầy cô để xác minh. Yêu cầu có hiệu lực 15 phút. Em hãy giữ trang này trên cùng thiết bị.</p>
    {note&&<small>{note}</small>}
   </>}
   {result?.state==='approved'&&<>
    <p className="recovery-code">Tài khoản <strong>{result.username}</strong><br/>Mật khẩu tạm <strong>{result.temporary}</strong></p>
    <p>Mật khẩu tạm chỉ dùng tại đây đến {new Date(result.expires).toLocaleTimeString('vi-VN')}. Hãy đặt mật khẩu riêng để đăng nhập.</p>
    <label>Mật khẩu mới<input name="newPassword" type="password" autoComplete="new-password" required minLength={8} maxLength={128} placeholder="Ít nhất 8 ký tự"/></label>
    <label>Nhập lại mật khẩu mới<input name="confirm" type="password" autoComplete="new-password" required minLength={8} maxLength={128}/></label>
    <button className="recovery-primary" disabled={busy}>Lưu mật khẩu mới</button>
   </>}
   {result?.state==='denied'&&<p>Quản trị viên đã từ chối yêu cầu của em. Mật khẩu và mã PIN vẫn giữ nguyên. Hãy liên hệ thầy cô nếu cần hỗ trợ.</p>}
   {result?.state==='expired'&&<p>Hãy gửi lại yêu cầu nếu em vẫn cần cấp lại mật khẩu.</p>}
   {error&&<p role="alert">{error}</p>}
   <button type="button" disabled={busy} onClick={dismiss}>{pending?'Thu gọn':'Quay lại đăng nhập'}</button>
  </form>
 </Popup>;
}
