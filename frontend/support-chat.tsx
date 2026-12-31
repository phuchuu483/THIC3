import {icon} from './shared';
import {useEffect,useRef,useState,useSyncExternalStore} from 'react';

type Item={id:string;name:string;className:string;topic:string;expires:number;unread:number};
type Room=Item&{messages:{staff:boolean;text:string;at:number}[]};
const staffPath='/api/admin/support';
async function request<T>(path:string,body?:object):Promise<T>{
 const r=await fetch(path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'});
 const data=await r.json();
 if(!r.ok)throw Object.assign(Error(data.error||'Không thể kết nối.'),{status:r.status});
 return data;
}
let items:Item[]=[],pending='',issue='',version=0,timer:number|undefined;
const listeners=new Set<()=>void>();
export async function refreshSupport(){
 if(!listeners.size||document.hidden)return;
 const current=++version;
 try{
  const data=await request<{rooms:Item[]}>(staffPath);
  if(current!==version)return;
  items=data.rooms;issue='';
 }catch{
  if(current!==version)return;
  items=[];issue='Chưa kết nối được với hộp thư khách.';
 }
 listeners.forEach(fn=>fn());
}
function subscribe(fn:()=>void){
 listeners.add(fn);
 if(listeners.size===1){
  void refreshSupport();
  timer=window.setInterval(refreshSupport,15000);
  document.addEventListener('visibilitychange',refreshSupport);
 }
 return ()=>{
  listeners.delete(fn);
  if(!listeners.size){
   version++;items=[];issue='';pending='';clearInterval(timer);
   document.removeEventListener('visibilitychange',refreshSupport);
  }
 };
}
const inactive=()=>()=>{};
const empty:Item[]=[];
export function useSupport(enabled=true){
 const rooms=useSyncExternalStore(enabled?subscribe:inactive,()=>enabled?items:empty);
 return {rooms,issue,count:rooms.reduce((n,r)=>n+r.unread,0)};
}
export function targetSupport(id:string){
 pending=id;window.dispatchEvent(new CustomEvent('support-target',{detail:id}));
}
export const supportTarget=()=>pending;
export function GuestInbox(){
 const {rooms,issue}=useSupport();
 const [id,select]=useState(pending);
 const [search,filter]=useState('');
 useEffect(()=>{
  const open=()=>select(pending);
  window.addEventListener('support-target',open);
  void refreshSupport();
  return ()=>{window.removeEventListener('support-target',open)};
 },[]);
 if(id)return <SupportChat key={id} id={id} back={()=>{pending='';select('');void refreshSupport()}}/>;
 return <div className="guest-list">
  <input type="search" placeholder="Tìm theo tên, lớp hoặc chủ đề" aria-label="Tìm khách" value={search} onChange={e=>filter(e.target.value)}/>
  <small>Khách chưa xác minh · Hãy kiểm tra danh tính trước khi hỗ trợ tài khoản.</small>
  {issue||(!rooms.length&&'Chưa có hội thoại khách.')}
  {rooms.filter(r=>[r.name,r.className,r.topic].join(' ').toLowerCase().includes(search.trim().toLowerCase())).map(r=>
   <button key={r.id} type="button" onClick={()=>select(r.id)}>
    <strong>{r.name} · {r.className}</strong>{r.unread>0&&<b>Khẩn cấp · {r.unread} chưa đọc</b>}
    <span>{r.topic}</span>
   </button>)}
 </div>;
}
export function SupportChat({id,back}:{id?:string;back?:()=>void}){
 const [room,setRoom]=useState<Room|null>(),[msg,note]=useState(''),[busy,lock]=useState(false);
 const [text,write]=useState('');
 const log=useRef<HTMLDivElement>(null),seq=useRef(0);
 const staff=!!id,path=staff?staffPath:'/api/support';
 const done=useRef(false);
 async function sync(body?:object){
  const current=++seq.current;
  try{
   const data=await request<{room:Room|null}>(path,body);
   if(current!==seq.current)return;
   setRoom(data.room);note('');
   if(body&&'action' in body&&body.action!=='read')write('');
   if(staff&&(!data.room||items.some(r=>r.id===id&&r.unread)))void refreshSupport();
   if(!data.room&&(body||room)){done.current=true;write('');back?.();note('Hội thoại đã kết thúc.');}
  }catch(e){
   if(current!==seq.current)return;
   if([401,403,410].includes((e as {status?:number}).status??0)){setRoom(null);done.current=true;write('');void refreshSupport()}
   note((e as Error).message);
  }
 }
 useEffect(()=>{
  if(busy||room===null)return;
  let loading=false;
  function poll(){
   if(document.hidden||done.current||loading)return;
   loading=true;
   void sync(staff?{action:'read',id}:undefined).finally(()=>{loading=false});
  }
  document.addEventListener('visibilitychange',poll);
  if(room===undefined)poll();
  if(!room)return ()=>document.removeEventListener('visibilitychange',poll);
  const timer=setInterval(poll,4500);
  return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',poll)};
 },[busy,room===null,room?.expires,id]);
 useEffect(()=>{
  if(!room)return;
  const expiry=setTimeout(()=>{seq.current++;done.current=true;setRoom(null);write('');note('Hội thoại đã hết hạn.');void refreshSupport()},Math.max(0,room.expires-Date.now()));
  return ()=>clearTimeout(expiry);
 },[room?.expires]);
 useEffect(()=>{const el=log.current;if(el)el.scrollTop=el.scrollHeight},[room?.messages.length]);
 async function submit(body:object){
  if(busy)return;
  done.current=false;lock(true);
  try{await sync(body)}finally{lock(false)}
 }
 const clock=(at:number)=>new Date(at).toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit'});
 return <div className="guest-chat">
  {staff&&<button type="button" className="guest-back" onClick={back}>← Danh sách khách</button>}
  {room&&<>
   <div className="guest-title"><strong>{staff?room.name+' · '+room.className:'Giáo viên Lumi'} · {room.topic}</strong>
    <small>{staff?'Khách chưa xác minh · ':''}Tự xóa lúc {clock(room.expires)} ngày {new Date(room.expires).toLocaleDateString('vi-VN')}</small>
   </div>
   <div className="guest-log" role="log" ref={log}>
    {room.messages.map((m,i)=><div key={i} className={m.staff===staff?'mine':''}>{m.text}<small>{m.staff?'Giáo viên':'Khách'} · {clock(m.at)}</small></div>)}
   </div>
  </>}
  {msg&&<div role="status">{msg}</div>}
  {room===undefined&&!msg&&<p>Đang kết nối…</p>}
  {room===undefined&&msg&&<button type="button" onClick={()=>void sync(staff?{action:'read',id}:undefined)}>Thử lại</button>}
  {(room||(!staff&&room===null))&&<form onSubmit={e=>{
   e.preventDefault();const fields=Object.fromEntries(new FormData(e.currentTarget));
   void submit({...fields,text,id,action:room?'send':'start'});
  }}>
   {staff?<>
    <small>Xác minh danh tính trước khi hỗ trợ. Không yêu cầu mật khẩu hoặc PIN.</small>
    <div className="guest-send"><input required value={text} onChange={e=>write(e.target.value)} disabled={busy} maxLength={500} autoComplete="off" aria-label="Tin nhắn" placeholder="Nhập tin nhắn…"/>
     <button className="button primary" disabled={busy||!text.trim()}>Gửi</button></div>
   </>:<>
    {!room&&<>
     <div className="support-fields">
      <label>Họ và tên<span>{icon('user')}<input name="name" placeholder="Nhập họ và tên" autoComplete="off" required maxLength={80}/></span></label>
      <label>Lớp<span>{icon('book')}<input name="group" placeholder="Ví dụ: 4A" autoComplete="off" required maxLength={30}/></span></label>
     </div>
     <label>Em cần hỗ trợ gì?<span>{icon('locked')}<select name="topic">{['Đăng nhập','Quên mật khẩu','Quên mã PIN','Bài học','Báo lỗi','Vấn đề khác'].map(t=><option key={t}>{t}</option>)}</select>{icon('chevron')}</span></label>
    </>}
    <label>Tin nhắn<textarea rows={room?2:4} required value={text} onChange={e=>write(e.target.value)} disabled={busy} maxLength={500}
      onKeyDown={e=>{
       if(e.key!=='Enter'||e.shiftKey||e.nativeEvent.isComposing)return;
       e.preventDefault();
       if(text.trim()&&!busy)e.currentTarget.form?.requestSubmit();
      }} placeholder={room?'Nhập tin nhắn…':'Viết điều em cần thầy cô hỗ trợ…'}/></label>
    <div className="support-safe">{icon('shield')}<div><strong>Không gửi mật khẩu hoặc mã PIN.</strong> Nếu dùng máy chung, hãy kết thúc chat trước khi rời máy.</div></div>
    <div className="support-footer">
     {!room&&<small>{icon('clock')} Hội thoại tự xóa sau 24 giờ.</small>}
     <button type="submit" disabled={busy||!text.trim()}>{icon('send')} {busy?'Đang gửi…':'Gửi tin nhắn'}</button>
    </div>
   </>}
  </form>}
  {room&&<button type="button" className="guest-back" disabled={busy} onClick={()=>{if(confirm('Kết thúc và xóa ngay toàn bộ hội thoại này?'))void submit({action:staff?'resolve':'end',id})}}>Kết thúc và xóa hội thoại</button>}
 </div>;
}
