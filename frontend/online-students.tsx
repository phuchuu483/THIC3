import {MemberAvatar} from './frames';
import {softIcon} from './admin-icons';
import {fullName,icon} from './shared';
import {usePageState} from './reload-position';
import {useEffect,useState,useRef} from 'react';
import type {AdminCourse,Mode} from './types';

const lastActivity=new Intl.DateTimeFormat('vi-VN',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23',timeZone:'Asia/Ho_Chi_Minh'});
function activityTime(seen:number){
 if(!seen)return 'Chưa hoạt động';
 const p=Object.fromEntries(lastActivity.formatToParts(seen).map(part=>[part.type,part.value]));
 return p.day+'/'+p.month+'/'+p.year+' '+p.hour+':'+p.minute+':'+p.second;
}

type Student={avatar:string|null; interrupted:number; started:number;deadline:number|null;position:number;size:number;answered:number;id:number; username:string; first:string; last:string; seen:number; online:number; attempt:number|null; courseId:number|null; course:string|null; mode:Mode|null; lesson:number|null};
const modes={training:'Training',testing:'Testing'};
const defaults={search:'',course:'',mode:'',status:'',connection:''};
const normalize=(text:string)=>text.toLocaleLowerCase('vi').normalize('NFD').replace(/\p{M}/gu,'').replace(/đ/g,'d').trim();

const clock=new Intl.DateTimeFormat('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
function relative(seen:number,now:number){
 if(!seen)return 'Chưa hoạt động';
 const minutes=Math.floor((now-seen)/60000);
 if(minutes<1)return 'Vừa xong';
 if(minutes<60)return minutes+' phút trước';
 const day=(ms:number)=>Math.floor((ms+7*3600000)/86400000);
 const days=day(now)-day(seen);
 return days===0?Math.floor(minutes/60)+' giờ trước':days===1?'Hôm qua':days+' ngày trước';
}
function duration(ms:number){
 const seconds=Math.max(0,Math.floor(ms/1000));
 return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,'0')).join(':');
}
function description(s:Student){
 return s.mode?modes[s.mode]+(s.lesson?' · Bài '+String(s.lesson).padStart(2,'0'):''):'';
}
function Person({s}:{s:Student}){
 return <div className="live-person"><MemberAvatar owner={s.id} src={s.avatar||undefined}/>
  <div><strong>{fullName(s)||s.username}</strong><small>{s.username}</small></div></div>;
}
function Progress({s}:{s:Student}){
 return <div className="live-progress" data-mode={s.mode}>
  <progress aria-label={'Số câu đã trả lời · '+s.course} value={s.answered} max={s.size}/>
  <span>{s.answered}/{s.size}</span>
 </div>;
}
function Details({group,now,close}:{group:Student[];now:number;close:()=>void}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{ref.current?.showModal();},[]);
 const s=group[0];
 return <dialog ref={ref} className="live-detail" aria-label="Chi tiết hoạt động" onClose={close}>
  <div className="dialog-head"><Person s={s}/><button className="icon-button" aria-label="Đóng" onClick={()=>ref.current?.close()}>{icon('cross')}</button></div>
  <div className="live-body">
   <strong>{s.online?'Online':'Offline'} · {activityTime(s.seen)}</strong>
   {s.attempt===null?<p>{s.interrupted?'Mất tín hiệu khi đang làm bài. Chưa nhận được kết nối mới.':'Hiện không có bài đang mở.'}</p>:
    group.map(a=><section key={a.attempt}>
     <strong>{a.course}</strong><small>{description(a)}</small>
     <Progress s={a}/>
     <dl>
      <dt>Câu hiện tại</dt><dd>{a.position+1}/{a.size}</dd>
      <dt>Bắt đầu</dt><dd>{activityTime(a.started)}</dd>
      <dt>Thời gian đã trôi qua</dt><dd>{duration(now-a.started)}</dd>
      <dt>Thời gian còn lại</dt><dd>{a.deadline?duration(a.deadline-now):'Không giới hạn'}</dd>
     </dl>
    </section>)}
  </div>
 </dialog>;
}

export function OnlineStudents({api,courses,onSync}:{onSync:(text:string)=>void;api:<T>(path:string)=>Promise<T>;courses:AdminCourse[]}){
 const [rows,setRows]=useState<Student[]|null>(null);
 const [selected,setSelected]=useState<number|null>(null);
 const [now,setNow]=useState(Date.now);
 const [error,setError]=useState('');
 const [refresh,setRefresh]=useState(0);
 const [filters,setFilters]=usePageState('online-students.filters.'+courses.map(c=>c.id).join('-'),defaults);
 const [page,setPage]=usePageState('online-students.page',0);
 const [limit,setLimit]=usePageState('online-students.limit',10);
 useEffect(()=>{
  let live=true,busy=false,again=false;
  async function sync(){
   if(!live||document.hidden||navigator.onLine===false)return;
   if(busy){again=true;return;}
   busy=true;
   try{const result=await api<Student[]>('/admin/online-students');if(live){const stamp=Date.now();setRows(result);setNow(stamp);setError('');onSync('Cập nhật lúc '+clock.format(stamp));}}
   catch(e){if(live){setError(e instanceof Error?e.message:'Chưa tải được danh sách.');onSync('Không thể cập nhật');}}
   finally{busy=false;if(again){again=false;void sync();}}
  }
  onSync('Đang cập nhật…');
  let queued:number|undefined;
  function schedule(){
   if(queued!==undefined||document.hidden)return;
   queued=window.setTimeout(()=>{queued=undefined;void sync()},300);
  }
  void sync();const timer=setInterval(sync,10000);
  document.addEventListener('visibilitychange',sync);
  window.addEventListener('presence-refresh',schedule);
  return ()=>{live=false;clearInterval(timer);clearTimeout(queued);window.removeEventListener('presence-refresh',schedule);document.removeEventListener('visibilitychange',sync);};
 },[api,refresh,onSync]);

 function filter(key:keyof typeof defaults,value:string){
  setFilters(previous=>({...previous,[key]:value}));
  setPage(0);
 }
 const groups=new Map<number,Student[]>();
 const search=normalize(filters.search);
 for(const student of rows??[]){
  if(search&&!normalize([student.last,student.first,student.username].join(' ')).includes(search))continue;
  if(filters.course&&String(student.courseId)!==filters.course)continue;
  if(filters.mode&&student.mode!==filters.mode)continue;
  const status=student.interrupted?'interrupted':student.attempt===null?'idle':'active';
  if(filters.status&&filters.status!==status)continue;
  if(filters.connection&&filters.connection!==(student.online?'online':'offline'))continue;
  const group=groups.get(student.id);
  if(group)group.push(student);else groups.set(student.id,[student]);
 }
 const students=Array.from(groups.values());
 const pages=Math.max(1,Math.ceil(students.length/limit));
 const current=Math.min(page,pages-1);
 const total=new Set(rows?.map(s=>s.id)).size;
 const online=new Set(rows?.filter(s=>s.online).map(s=>s.id)).size;
 const active=new Set(rows?.filter(s=>s.attempt!==null).map(s=>s.id)).size;
 const interrupted=new Set(rows?.filter(s=>s.interrupted).map(s=>s.id)).size;
 const cards=[
  ['Online',online,'connection','online','signal'],
  ['Offline',total-online,'connection','offline','signalOff'],
  ['Đang làm bài',active,'status','active','edit'],
  ['Chưa mở bài',total-active-interrupted,'status','idle','book']
 ] as const;
 const detail=rows?.filter(s=>s.id===selected);
 return <section className="online-students" aria-label="Theo dõi học sinh">
  <div className="online-summary">{cards.map(([label,count,key,value,symbol])=>
   <button key={value} aria-pressed={filters[key]===value} onClick={()=>{setFilters(filters[key]===value?defaults:{...defaults,[key]:value});setPage(0);}}>
    <span className="live-icon">{softIcon(symbol)}</span><span>{label}<strong>{rows?count:'—'}</strong></span>
   </button>)}</div>
  <div className="tile online-panel">
   <div className="live-head">
    <h2>{softIcon('group')}Danh sách học sinh <span>{students.length}</span></h2>
    <button className="button quiet" onClick={()=>setRefresh(n=>n+1)}>{icon('history')} Làm mới</button>
   </div>
   <div className="online-filters">
    <label>{icon('search')}<input type="search" aria-label="Tìm học sinh" placeholder="Tìm tên hoặc tài khoản…" value={filters.search} onChange={e=>filter('search',e.target.value)}/></label>
    <select aria-label="Môn học" value={filters.course} onChange={e=>filter('course',e.target.value)}><option value="">Môn học</option>{courses.map(c=><option key={c.id} value={c.id}>{c.majorName} · {c.name}</option>)}</select>
    <select aria-label="Chế độ" value={filters.mode} onChange={e=>filter('mode',e.target.value)}><option value="">Chế độ</option>{Object.entries(modes).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>
    <select aria-label="Trạng thái" value={filters.connection??''} onChange={e=>filter('connection',e.target.value)}><option value="">Trạng thái</option><option value="online">Online</option><option value="offline">Offline</option></select>
    <select aria-label="Tình trạng bài" value={filters.status} onChange={e=>filter('status',e.target.value)}><option value="">Tình trạng bài</option><option value="active">Đang làm bài</option><option value="idle">Chưa mở bài</option><option value="interrupted">Mất tín hiệu</option></select>
    <button className="icon-button" title="Xóa bộ lọc" aria-label="Xóa bộ lọc" onClick={()=>{setFilters(defaults);setPage(0);}}>{icon('resetFilter')}</button>
   </div>
   {error?<p role="alert">{error} {rows&&'Đang hiển thị dữ liệu lần cập nhật trước.'}</p>:interrupted>0&&
     <div role="status" className="live-warning">{icon('alert')} {interrupted} học sinh mất tín hiệu khi đang làm bài.
      <button onClick={()=>{setFilters({...defaults,status:'interrupted'});setPage(0);}}>Xem danh sách</button>
     </div>}
   {rows===null?<p>{error?'Chưa có dữ liệu.':'Đang tải…'}</p>:students.length===0?<p className="online-empty">{total?'Không có học sinh phù hợp với bộ lọc.':'Chưa có tài khoản học sinh.'}</p>:<>
    <table><thead><tr>{['Học sinh','Trạng thái','Bài đang làm','Tiến độ','Hoạt động gần nhất','Thao tác'].map(label=><th key={label} scope="col">{label}</th>)}</tr></thead>
     <tbody>{students.slice(current*limit,(current+1)*limit).map(group=>{
      const s=group[0], name=fullName(s)||s.username;
      return <tr key={s.id}>
       <td><Person s={s}/></td>
       <td><span className="connection-state" data-online={!!s.online}>{s.online?'Online':'Offline'}</span></td>
       <td>{s.mode?<><strong>{s.course}</strong><small>{description(s)}</small>
        {group.length>1&&<button className="live-more" onClick={()=>setSelected(s.id)}>+{group.length-1} bài khác</button>}</>:
        <span className="online-status" data-warning={!!s.interrupted}>{s.interrupted?'Mất tín hiệu':'Chưa mở bài'}</span>}</td>
       <td>{s.mode?<Progress s={s}/>:'—'}</td>
       <td><strong>{relative(s.seen,now)}</strong>{!!s.seen&&<small>{activityTime(s.seen)}</small>}</td>
       <td><div className="live-actions">
        <button className="icon-button" aria-label={'Nhắn tin với '+name} title="Nhắn tin" data-action="chat-thread" data-id={s.id} data-name={name}>{icon('chat')}</button>
        <button className="icon-button" aria-label={'Xem chi tiết '+name} title="Xem chi tiết" onClick={()=>setSelected(s.id)}>{icon('eye')}</button>
       </div></td>
      </tr>;
     })}</tbody>
    </table>
    <div className="online-pager">
     <small>Hiển thị {current*limit+1}–{Math.min((current+1)*limit,students.length)} trong {students.length} học sinh</small>
     <select aria-label="Số mục mỗi trang" value={limit} onChange={e=>{setLimit(Number(e.target.value));setPage(0);}}>{[10,20,50].map(n=><option value={n} key={n}>{n} / trang</option>)}</select>
     <button className="icon-button" aria-label="Trang trước" disabled={!current} onClick={()=>setPage(current-1)}>{icon('left')}</button>
     <b>{current+1}{pages>1&&' / '+pages}</b>
     <button className="icon-button" aria-label="Trang sau" disabled={current+1>=pages} onClick={()=>setPage(current+1)}>{icon('right')}</button>
    </div>
   </>}
  </div>
  {!!detail?.length&&<Details group={detail} now={now} close={()=>setSelected(null)}/>}
 </section>;
}
