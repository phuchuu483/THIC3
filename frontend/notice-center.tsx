import {Companion} from './companion';
import {useEffect,useRef,useState,Fragment} from 'react';
import {createPortal} from 'react-dom';
import {BellIcon} from './admin-header-tools';
import {NoteBody,type TrainingReply} from './training-notes';
import type {Ticket} from './gift-codes';
import type {Api} from './studio-model';
import {icon,fmtDate} from './shared';

const states={used:'✓ Đã sử dụng',expired:'Hết hạn',locked:'Đang khóa',pending:'Chưa mở',empty:'Hết lượt',active:'Còn hiệu lực'};
type Voucher=Ticket & {status?:keyof typeof states};
type Item={id:number;body:string;sent:number;seen:number;ticket?:Voucher;trainingNote?:number;frame?:string;sender?:number;kind?:'friend'|'frame'|'coins'|'award'|'lesson';course?:number};
type Feed={items:Item[];unread:number;through:number|null;more:boolean};
type Props={api:Api;canNavigate:boolean};
const tabs={all:'Tất cả',unread:'Chưa đọc',gift:'Quà tặng'};
const kinds={
 friend:['👥','Lời mời kết bạn'],
 frame:['🎁','Khung avatar được tặng'],gift:['🎁','Quà tặng từ thầy cô'],admin:['📣','Thông báo từ quản trị viên'],
 training:['💬','Phản hồi ghi chú'],coins:['🪙','Hoàn thành nhiệm vụ'],
 award:['🏆','Thành tích mới'],lesson:['📚','Bài học mới']
};
const kind=(item:Item)=>item.ticket?'gift':item.trainingNote?'training':item.kind??'admin';
const day=(ms:number)=>Math.floor((ms+7*3600000)/86400000);
function relative(time:number,now:number){
 const minutes=Math.floor((now-time)/60000);
 if(minutes<1)return 'Vừa xong';
 if(minutes<60)return minutes+' phút trước';
 if(day(now)===day(time))return Math.floor(minutes/60)+' giờ trước';
 return fmtDate(time);
}
function VoucherView({ticket:t,now,celebrate}:{ticket:Voucher;now:number;celebrate:boolean}){
 const [result,setResult]=useState('');
 const code=useRef<HTMLElement>(null);
 const remaining=t.expires?Date.parse(t.expires+'T00:00:00+07:00')+86400000-now:Infinity;
 const status=t.status==='used'?'used':remaining<=0?'expired':t.status??(t.available?'active':'locked');
 const active=status==='active',soon=active&&remaining<=72*3600000;
 const minutes=Math.max(1,Math.ceil(remaining/60000));
 async function copy(){
  try{await navigator.clipboard.writeText(t.code);setResult('Đã sao chép mã')}
  catch{
   if(code.current){
    code.current.focus();
    window.getSelection()?.selectAllChildren(code.current);
   }
   setResult('Hãy sao chép mã đã chọn trên vé.');
  }
 }
 return <div className="nc-voucher" data-state={status}>
  <h3>{active?'Bạn có quà mới!':'Quà tặng của bạn'}</h3>
  <div className="nc-pass">
   <div><strong>{t.reward}</strong><code ref={code} tabIndex={0}>{t.code}</code><b>Tặng {t.name}</b></div>
   <Companion><img alt="" src="/assets/notice-sailor.webp"/></Companion>
  </div>
  <div className="nc-valid"><b data-soon={soon}>{status==='used'?'Đã nhận ưu đãi':soon?'Sắp hết hạn · '+Math.floor(minutes/60)+' giờ '+minutes%60+' phút':states[status]}</b>
   <span>{icon('calendar')}{t.expires?'Hạn dùng '+t.expires.split('-').reverse().join('/'):'Không giới hạn'}</span></div>
  <button className="nc-action" disabled={!active} onClick={copy}>
   {active?<>{icon('duplicate')} Sao chép mã</>:states[status]}
  </button>
  <span role="status">{result}</span>
  {celebrate&&active&&<div className="nc-party" aria-hidden>{Array.from({length:22},(_,i)=><i key={i} style={{left:(i*37%98)+'%',animationDelay:(i%6)*.08+'s',backgroundColor:['#ffbe13','#1872ff','#f1447d','#34cb95'][i%4]}}/>)}</div>}
 </div>;
}
function Reply({api,id}:{api:Api;id:number}){
 const [note,setNote]=useState<TrainingReply|null|false>(null);
 useEffect(()=>{
  let live=true;
  api<TrainingReply>('/training-notes/'+id).then(n=>{if(live)setNote(n)},()=>{if(live)setNote(false)});
  return ()=>{live=false};
 },[id,api]);
 return note?<div className="training-notes tn-modal"><b>{note.courseName} · Bài {note.lesson}</b><NoteBody note={note}/></div>:
 <p>{note===null?'Đang tải…':'Không tải được phản hồi.'}</p>;
}
export function NoticeCenter({api,canNavigate}:Props){
 const dialog=useRef<HTMLDialogElement>(null);
 const [open,toggle]=useState(false);
 const [tab,filter]=useState<keyof typeof tabs>('all');
 const [feed,setFeed]=useState<Feed|null>(null);
 const [selected,select]=useState<Item|null>(null);
 const [error,report]=useState('');
 const [busy,setBusy]=useState(false);
 const [now,tick]=useState(Date.now);
 const [burst,celebrate]=useState(false);
 const serial=useRef(0);
 const first=useRef(true);
 const opened=useRef(new Set<number>());
 const count=feed?.unread??0;
 const items=feed?.items??[];
 const detail=items.find(i=>i.id===selected?.id)??(tab==='unread'?selected:null);
 function close(){dialog.current?.close();toggle(false)}
 function switchTab(key:keyof typeof tabs){
  first.current=true;select(null);filter(key);report('');
  setFeed(f=>f&&{...f,items:[],more:false});
 }
 function view(item:Item){
  select(item);celebrate(!!item.ticket&&!item.seen&&!opened.current.has(item.id));
  opened.current.add(item.id);
  if(!item.seen)void read(item.id);
 }
 async function read(id?:number){
  try{
   if(!id&&tab==='unread')select(null);
   await api('/notices/read','POST',id?{id}:{all:true,through:feed?.through});
   window.dispatchEvent(new Event('user-notices-refresh'));
  }catch{report('Chưa đánh dấu đã đọc được.')}
 }
 async function load(before?:number){
  const current=++serial.current;
  setBusy(true);
  try{
   const path=open?'/notices?list=1&center=1&filter='+tab+(before?'&before='+before:''):'/notices';
   const data=await api<Feed>(path);
   if(current!==serial.current)return;
   report('');
   setFeed(old=>{
    if(!open||!old?.items.length)return data;
    if(before)return {...data,items:[...old.items,...data.items]};
    // Keep already loaded older pages when a read receipt refreshes the first page.
    if(!data.more)return data;
    const last=data.items.at(-1)!.id;
    const older=old.items.filter(i=>i.id<last);
    return {...data,items:[...data.items,...older],more:older.length?old.more:data.more};
   });
   if(open&&first.current){
    first.current=false;
    if(tab!=='unread'&&data.items.length&&matchMedia('(min-width: 761px)').matches)view(data.items[0]);
   }
  }catch{if(current===serial.current)report('Không tải được thông báo.')}
  finally{if(current===serial.current)setBusy(false)}
 }
 useEffect(()=>{
  const refresh=()=>void load();
  refresh();
  window.addEventListener('user-notices-refresh',refresh);
  if(open){dialog.current?.showModal();tick(Date.now())}
  const timer=open?setInterval(()=>{tick(Date.now());refresh()},60000):undefined;
  return ()=>{serial.current++;clearInterval(timer);window.removeEventListener('user-notices-refresh',refresh)};
 },[open,tab]);
 const [responding,setResponding]=useState(false);
 async function respond(item:Item,action:'accept'|'reject'){
  if(responding||!canNavigate||!item.sender)return;
  setResponding(true);
  try{
   await api('/community','POST',{action,target:item.sender,invitedAt:item.sent});
   select(null);
   window.dispatchEvent(new Event('user-notices-refresh'));
   window.dispatchEvent(new Event('lumi-friends-refresh'));
  }catch(e){report((e as Error).message)}
  finally{setResponding(false)}
 }
 const name=detail?kinds[kind(detail)]:null;
 return <div className="admin-header-tools user-notices">
  <button type="button" className={'admin-bell'+(count?' has-notices':'')} aria-label={'Thông báo · '+count+' chưa đọc'} aria-haspopup="dialog"
   aria-expanded={open} aria-controls="user-notices-list" onClick={()=>{if(open)close();else{switchTab('all');toggle(true)}}}>
   <BellIcon/>{count>0&&<span key={count} className="bell-count">{count>99?'99+':count}</span>}
  </button>
  {open&&createPortal(<dialog className="nc" ref={dialog} id="user-notices-list"
   aria-labelledby="nc-title" onCancel={close} onClick={e=>{if(e.target===e.currentTarget)close()}}>
   <div className="nc-wrap" data-detail={!!detail}>
    <div className="nc-head"><h2 id="nc-title"><span className="nc-art" aria-hidden/>Thông báo</h2>{!!count&&<b>{count} mới</b>}<button aria-label="Đóng" onClick={close}>×</button></div>
    {error&&<div role="alert">{error} <button onClick={()=>void load()}>Tải lại</button></div>}
    <div className="nc-main">
     <div className="nc-inbox">
      <div className="nc-tabs">{(Object.keys(tabs) as (keyof typeof tabs)[]).map(k=><button key={k} aria-pressed={k===tab}
       onClick={()=>{if(k!==tab)switchTab(k)}}>{k==='gift'&&<span aria-hidden className="nc-art nc-gift"/>}{tabs[k]}</button>)}</div>
      <div className="nc-list" key={tab}>
       {!!count&&<button className="nc-all" onClick={()=>void read()}>✓ Đọc tất cả</button>}
       {items.map((item,i)=>{
        const [art,title]=kinds[kind(item)];
        const group=Math.min(2,day(now)-day(item.sent));
        return <Fragment key={item.id}>
         {(!i||Math.min(2,day(now)-day(items[i-1].sent))!==group)&&<h4>{group<=0?'Hôm nay':group===1?'Hôm qua':'Trước đó'}</h4>}
         <article><button className="nc-row" aria-pressed={detail?.id===item.id} onClick={()=>view(item)}>
          <span aria-hidden className={'nc-art nc-'+kind(item)}>{art}</span><span><strong>{title}</strong>{!item.ticket&&<small>{item.body}</small>}<time>{relative(item.sent,now)}</time></span>
          {!item.seen&&<i aria-label="Chưa đọc" role="img"/>}
         </button></article>
        </Fragment>;
       })}
       {!items.length&&<p>{busy?'Đang tải…':tab==='unread'?'Bạn đã đọc hết thông báo.':tab==='gift'?'Chưa có quà tặng.':'Chưa có thông báo.'}</p>}
       {feed?.more&&<button disabled={busy} onClick={()=>void load(items.at(-1)?.id)}>Xem thêm</button>}
      </div>
     </div>
     <div className="nc-detail" key={detail?.id}>
      <button className="nc-back" onClick={()=>select(null)}>← Danh sách</button>
      {detail&&name?detail.ticket?<VoucherView ticket={detail.ticket} now={now} celebrate={burst}/>:
       <div className="nc-text"><h3>{name.join(' ')}</h3><time>{fmtDate(detail.sent)}</time>
        {detail.trainingNote?<Reply api={api} id={detail.trainingNote}/>:<p>{detail.body}</p>}
        {detail.kind==='friend'&&(canNavigate?<div className="nc-friend-actions">
         <button className="nc-action" disabled={responding} onClick={()=>respond(detail,'accept')}>Đồng ý</button>
         <button className="nc-action" disabled={responding} onClick={()=>respond(detail,'reject')}>Từ chối</button>
        </div>:<small>Hãy hoàn thành bài làm trước khi trả lời lời mời.</small>)}
        {detail.frame&&canNavigate&&<button className="nc-action" data-action="personal-profile" data-frame={detail.frame} onClick={close}>Xem khung →</button>}
        {detail.course&&canNavigate&&<button className="nc-action" data-action="course" data-id={detail.course} data-mode="training" onClick={close}>Đến bài học →</button>}
       </div>:<p>{items.length?'Chọn thông báo để xem chi tiết.':'📬'}</p>}
     </div>
    </div>
   </div>
  </dialog>,document.body)}
 </div>;
}
