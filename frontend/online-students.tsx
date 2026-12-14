import {usePageState} from './reload-position';
import {useEffect,useState} from 'react';
import type {AdminCourse,Mode} from './types';

const lastActivity=new Intl.DateTimeFormat('vi-VN',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Asia/Ho_Chi_Minh'});
function activityTime(seen:number){
 if(!seen)return 'Chưa hoạt động';
 const p=Object.fromEntries(lastActivity.formatToParts(seen).map(part=>[part.type,part.value]));
 return p.day+'/'+p.month+'/'+p.year+' '+p.hour+':'+p.minute;
}

type Student={id:number; username:string; first:string; last:string; seen:number; online:number; attempt:number|null; courseId:number|null; course:string|null; mode:Mode|null; lesson:number|null};
const modes={training:'Training',testing:'Testing',mock:'Thi thử'};
const defaults={search:'',course:'',mode:'',status:'',connection:''};
const normalize=(text:string)=>text.toLocaleLowerCase('vi').normalize('NFD').replace(/\p{M}/gu,'').replace(/đ/g,'d').trim();

export function OnlineStudents({api,courses}:{api:<T>(path:string)=>Promise<T>;courses:AdminCourse[]}){
 const [rows,setRows]=useState<Student[]|null>(null);
 const [error,setError]=useState('');
 const [refresh,setRefresh]=useState(0);
 const [filters,setFilters]=usePageState('online-students.filters',defaults);
 const [page,setPage]=usePageState('online-students.page',0);
 const [limit,setLimit]=usePageState('online-students.limit',10);
 useEffect(()=>{
  let live=true,busy=false,again=false;
  async function sync(){
   if(!live||document.hidden)return;
   if(busy){again=true;return;}
   busy=true;
   try{const result=await api<Student[]>('/admin/online-students');if(live){setRows(result);setError('');}}
   catch(e){if(live)setError(e instanceof Error?e.message:'Chưa tải được danh sách.');}
   finally{busy=false;if(again){again=false;void sync();}}
  }
  void sync();const timer=setInterval(sync,2000);
  document.addEventListener('visibilitychange',sync);
  window.addEventListener('presence-refresh',sync);
  return ()=>{live=false;clearInterval(timer);window.removeEventListener('presence-refresh',sync);document.removeEventListener('visibilitychange',sync);};
 },[api,refresh]);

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
  if(filters.status&&filters.status!==(student.attempt===null?'idle':'active'))continue;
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
 return <section className="online-students" aria-label="Theo dõi học sinh">
  <div className="online-summary">{[['Online',online],['Offline',total-online],['Đang làm bài',active],['Chưa mở bài',total-active]].map(([label,value])=><div key={label}><span>{label}</span><strong>{rows?value:'—'}</strong></div>)}</div>
  <div className="tile online-panel">
   <h2>Danh sách học sinh</h2>
   <div className="submission-filters online-filters">
    <label>Học sinh<input type="search" placeholder="Tìm tên hoặc tài khoản…" value={filters.search} onChange={e=>filter('search',e.target.value)}/></label>
    <label>Môn học<select value={filters.course} onChange={e=>filter('course',e.target.value)}><option value="">Tất cả môn học</option>{courses.map(c=><option key={c.id} value={c.id}>{c.majorName} · {c.name}</option>)}</select></label>
    <label>Chế độ<select value={filters.mode} onChange={e=>filter('mode',e.target.value)}><option value="">Tất cả chế độ</option>{Object.entries(modes).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
    <label>Tình trạng<select value={filters.status} onChange={e=>filter('status',e.target.value)}><option value="">Tất cả tình trạng</option><option value="active">Đang làm bài</option><option value="idle">Chưa mở bài</option></select></label>
    <label>Trạng thái<select value={filters.connection??''} onChange={e=>filter('connection',e.target.value)}><option value="">Tất cả trạng thái</option><option value="online">Online</option><option value="offline">Offline</option></select></label>
   </div>
   <div className="submission-tools"><label><select aria-label="Số mục mỗi trang" value={limit} onChange={e=>{setLimit(Number(e.target.value));setPage(0);}}>{[10,20,50].map(n=><option key={n}>{n}</option>)}</select> mục mỗi trang</label>
    {Object.values(filters).some(Boolean)&&<button className="button quiet" onClick={()=>{setFilters(defaults);setPage(0);}}>Xóa bộ lọc</button>}
    <button className="button quiet" onClick={()=>setRefresh(n=>n+1)}>Làm mới</button>
   </div>
   {error&&<p role="alert">{error}</p>}
   {rows===null?<p>{error?'Chưa có dữ liệu.':'Đang tải…'}</p>:students.length===0?<p className="online-empty">{total?'Không có học sinh phù hợp với bộ lọc.':'Chưa có tài khoản học sinh.'}</p>:<>
    <table><thead><tr><th>Học sinh</th><th>Tình trạng</th><th>Bài đang làm</th><th>Trạng thái</th><th>Hoạt động gần nhất</th></tr></thead><tbody>
     {students.slice(current*limit,(current+1)*limit).map(group=>{
      const s=group[0];
      return <tr key={s.id}><td><strong>{s.last} {s.first}</strong><small>{s.username}</small></td>
       <td><span className="online-status" data-active={!!s.mode}>{s.mode?'Đang làm bài':'Chưa mở bài'}</span></td>
       <td data-label="Bài đang làm">{s.mode?group.map(a=><div key={a.attempt}><b>{a.course}</b><small>{a.mode&&modes[a.mode]}{a.lesson?' · Bài '+a.lesson:''}</small></div>):'—'}</td>
       <td data-label="Trạng thái"><span className="connection-state" data-online={!!s.online}>{s.online?'Online':'Offline'}</span></td>
       <td data-label="Hoạt động gần nhất">{activityTime(s.seen)}</td></tr>;
     })}
    </tbody></table>
    <div className="online-pager"><small>Hiển thị {current*limit+1}–{Math.min((current+1)*limit,students.length)} trên {students.length} học sinh</small>
    {pages>1&&<div><button className="button" disabled={!current} onClick={()=>setPage(current-1)}>Trước</button> <button className="button" disabled={current+1>=pages} onClick={()=>setPage(current+1)}>Sau</button></div>}</div>
   </>}
  </div>
 </section>;
}
