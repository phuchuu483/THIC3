import {useEffect,useState,useRef} from 'react';
import {createPortal} from 'react-dom';
import type {Api} from './studio-model';
import {icon} from './shared';

type Exam={id:number;student:string;username:string;course:string;lesson:number|null;mode:string;correct:number;total:number;ended:number;seen:number};
type Feed={items:Exam[];unread:number;publicKey:string|null;mail:boolean;pending:number};
const mode=(a:Exam)=>a.mode==='mock'?'Thi thử':'Testing · Bài '+a.lesson;
const changed='submissions-refresh';

export function useExamAlerts(api:Api,open:boolean){
 const [feed,setFeed]=useState<Feed>();
 const [error,setError]=useState('');
 const [toast,setToast]=useState('');
 const previous=useRef<number|undefined>(undefined);
 useEffect(()=>{
  let version=0;
  async function refresh(){
   const token=++version;
   try{
    const data=await api<Feed>('/admin/alerts');
    if(token!==version)return;
    setFeed(data);setError('');
    const item=data.items.find(a=>!a.seen);
    if(item&&previous.current!==undefined&&data.unread>previous.current){
     setToast(item.student+' vừa nộp '+mode(item)+' · '+item.correct+'/'+item.total+' câu đúng');
    }
    previous.current=data.unread;
   }catch{if(token===version)setError('Chưa tải được kết quả mới.');}
  }
  const visible=()=>{if(!document.hidden)void refresh();};
  visible();
  const timer=setInterval(visible,60000);
  document.addEventListener('visibilitychange',visible);
  window.addEventListener(changed,visible);
  return ()=>{version++;clearInterval(timer);document.removeEventListener('visibilitychange',visible);window.removeEventListener(changed,visible);};
 },[api,open]);
 useEffect(()=>{if(toast){const timer=setTimeout(()=>setToast(''),5500);return()=>clearTimeout(timer);}},[toast]);
 async function read(id:number){
  try{await api('/admin/alerts/read','POST',{id});window.dispatchEvent(new Event(changed));}
  catch{setError('Chưa cập nhật trạng thái đã đọc.');}
 }
 return {feed,error,toast,read};
}

export function ExamAlerts({api,alerts}:{api:Api;alerts:ReturnType<typeof useExamAlerts>}){
 const {feed,error,read}=alerts;
 return <div className="exam-alerts">
  <DeviceButton api={api} publicKey={feed?.publicKey}/>
  <strong>Kết quả mới {feed?.unread?'('+feed.unread+')':''}</strong>
  {error&&<small role="alert">{error}</small>}
  {feed&&!feed.mail&&<span className="mail-status">Email chưa cấu hình · {feed.pending} thư chờ gửi</span>}
  {feed?.mail&&feed.pending===0&&<span className="mail-status">Đã cấu hình email nhận kết quả.</span>}
  {feed?.mail&&feed.pending>0&&<span className="mail-status">{feed.pending} email chờ gửi</span>}
  {feed&&!feed.items.length&&<small>Chưa có bài Testing hoặc Thi thử mới.</small>}
  <div className="exam-alert-list">
   {feed?.items.map(a=><article key={a.id} data-new={!a.seen}>
    <strong>{a.student} · {a.username}</strong>
    <span>{a.course} · {mode(a)}</span>
    <b>{a.correct}/{a.total} câu đúng · {Math.round(a.correct*100/a.total)}%</b>
    <time>{new Date(a.ended).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})}</time>
    {!a.seen&&<button type="button" onClick={()=>void read(a.id)}>Đánh dấu đã đọc</button>}
   </article>)}
  </div>
 </div>;
}

export function syncChatBadge(count:number){
 if(!count&&'serviceWorker' in navigator){
  void navigator.serviceWorker.getRegistration().then(async reg=>{
   if(!reg?.getNotifications)return;
   const notices=await reg.getNotifications({tag:'student-chat'});
   for(const notice of notices)notice.close();
  }).catch(()=>{});
 }
 if(!('setAppBadge' in navigator))return;
 void (count?navigator.setAppBadge(count):navigator.clearAppBadge()).catch(()=>{});
}
function DeviceButton({api,publicKey}:{api:Api;publicKey?:string|null}){
 const [enabled,setEnabled]=useState(false);
 const [dismissed,dismiss]=useState(false);
 const [checked,check]=useState(false);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');
 const supported=window.isSecureContext&&'serviceWorker' in navigator&&'Notification' in window&&'PushManager' in window;
 const standalone=matchMedia('(display-mode: standalone)').matches||(navigator as Navigator&{standalone?:boolean}).standalone;
 const apple=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 const install=apple&&!standalone;
 const denied=supported&&Notification.permission==='denied';
 const hint=install?'Trong Safari, chọn Chia sẻ → Thêm vào Màn hình chính. Mở Lumi từ biểu tượng vừa thêm và đăng nhập admin.':
  !supported?'Cần HTTPS và trình duyệt hỗ trợ Web Push.':
  denied?'Hãy cho phép thông báo trong cài đặt thiết bị rồi mở lại Lumi.':
  publicKey===null?'Máy chủ chưa có khóa Web Push.':message;
 useEffect(()=>{
  if(!supported||!publicKey||Notification.permission!=='granted'){check(true);return}
  let live=true;
  async function sync(){
   if(document.hidden)return;
   try{
    const reg=await navigator.serviceWorker.ready;
    const sub=await reg.pushManager.getSubscription();
    if(!live)return;
    if(sub)await api('/admin/devices','POST',sub.toJSON());
    if(live)setEnabled(!!sub);
   }catch{if(live){setEnabled(false);setMessage('Không thể đồng bộ thiết bị. Hãy bật lại thông báo.')}}
   finally{if(live)check(true)}
  }
  void sync();
  document.addEventListener('visibilitychange',sync);
  return()=>{live=false;document.removeEventListener('visibilitychange',sync)};
 },[api,publicKey,supported]);
 async function test(){
  setBusy(true);setMessage('Đang gửi thông báo thử…');
  try{
   const reg=await navigator.serviceWorker.ready;
   const sub=await reg.pushManager.getSubscription();
   if(!sub){setEnabled(false);throw Error('Hãy bật lại thông báo trên thiết bị này.')}
   await api('/admin/devices/test','POST',{endpoint:sub.endpoint});
   setMessage('Dịch vụ đã nhận thông báo thử. Nếu chưa thấy, hãy kiểm tra biểu ngữ và chế độ Tập trung trên điện thoại.');
  }catch(e){setMessage((e as Error).message)}finally{setBusy(false)}
 }
 async function toggle(){
  if(!publicKey||busy)return;
  setBusy(true);
  try{
   if(!enabled&&Notification.permission!=='granted'&&await Notification.requestPermission()!=='granted'){
    setMessage('Hãy cho phép thông báo trong cài đặt của thiết bị.');return;
   }
   const reg=await navigator.serviceWorker.ready;
   const old=await reg.pushManager.getSubscription();
   if(enabled){
    if(old){await api('/admin/devices','DELETE',{endpoint:old.endpoint});await old.unsubscribe();}
    setEnabled(false);dismiss(true);setMessage('Đã tắt trên thiết bị này.');
   }else{
    const sub=old??await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:publicKey});
    await api('/admin/devices','POST',sub.toJSON());
    setEnabled(true);setMessage('Đã bật thông báo bài nộp, tin nhắn và yêu cầu cấp lại mật khẩu.');
    window.dispatchEvent(new Event('chat-unread-refresh'));
   }
  }catch(err){setMessage(err instanceof Error?err.message:'Không thể bật thông báo.');}
  finally{setBusy(false);}
 }
 const canEnable=supported&&!install&&!denied&&!!publicKey;
 return <div className="device-alert">
  {checked&&!dismissed&&!enabled&&publicKey&&(standalone||apple||/Android/.test(navigator.userAgent))&&createPortal(
   <aside className="admin-push-prompt" aria-label="Thông báo trên điện thoại">
    <strong>Nhận yêu cầu cấp lại mật khẩu</strong>
    <p role="status">{hint||'Bật thông báo để duyệt yêu cầu ngay cả khi Lumi đang đóng.'}</p>
    {canEnable&&<button type="button" disabled={busy} onClick={toggle}>Bật thông báo</button>}
    <button type="button" onClick={()=>dismiss(true)}>Để sau</button>
   </aside>,document.body)}
  <button type="button" disabled={!canEnable||busy} onClick={toggle}>{icon('chat')} {enabled?'Tắt':'Bật'} thông báo bài nộp, tin nhắn và cấp lại mật khẩu</button>
  {enabled&&<button type="button" disabled={busy} onClick={test}>Gửi thông báo thử</button>}
  <span role="status">{hint}</span>
 </div>;
}
