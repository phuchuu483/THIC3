import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {isDevicePuzzle} from './matching-puzzle';
import {state,icon} from './shared';
import type {Question,User} from './types';
import type {Api} from './studio-model';
import {choices} from './student';

const path='/exam-rooms',admin=path+'/admin';
const phases={scheduled:'Đã lên lịch',wait:'Phòng chờ',live:'Đang thi',end:'Đã kết thúc',cancelled:'Đã hủy'};
type Room={id:number;title:string;subject:string;lesson:number;starts:number;ends:number;total:number;phase:keyof typeof phases;released:number};
type Seat={student:number;name:string;answered:number;seen:number;joined:number;submitted:number;correct:number;exits:number;lastExit:number|null;hides:number;lastHide:number|null};
type Monitor={rooms:Room[];seats:Seat[];id:number;now:number};
type Roster={students:User[];lessons:{number:number;total:number}[]};
type Paper={room:Room|null;questions?:Question[];answers?:(number|null)[];version:number;submitted:number;answered:number;now:number;correct?:number;absent?:boolean};
type MyRoom=Room&{joined:number;submitted:number;correct:number|null};
type Review={questions:(Question&{answer:number})[];answers:(number|null)[]};
function GradeRow({api,room:x}:{api:Api;room:MyRoom}){
 const [review,setReview]=useState<Review>(),[index,jump]=useState(0);
 const [busy,mark]=useState(false),[error,warn]=useState('');
 async function open(){
  if(review){setReview(undefined);return}
  mark(true);warn('');
  try{setReview(await api<Review>(path+'?review='+x.id))}
  catch{warn('Không tải được bài thi. Em hãy thử lại.')}
  finally{mark(false)}
 }
 const q=review?.questions[index];
 const grade=(i:number)=>review?.answers[i]===null?'Bỏ trống':review?.answers[i]===review?.questions[i].answer?'Đúng':'Sai';
 const blank=review?.answers.filter(v=>v===null).length??0;
 return <section className="er-panel">
  <div className="er-bar">
   <div><h2>{x.title}</h2>{x.subject} · Testing · Bài {x.lesson} · {x.total} câu<p>{date(x.starts)} – {date(x.ends)}</p></div>
   <b>{!x.joined?'Vắng':x.correct!=null?x.correct+'/'+x.total+' câu đúng · '+Math.round(x.correct*100/x.total)+'%':'Chờ công bố điểm'}</b>
   {x.correct!=null&&<button className="er-primary" disabled={busy} aria-expanded={!!review} onClick={open}>{busy?'Đang tải…':review?'Thu gọn':'Xem từng câu'}</button>}
  </div>
  {error&&<p role="alert">{error}</p>}
  {review&&q&&<div className="er-review" data-study-track="ic3">
   <p>Đúng {x.correct} · Sai {x.total-(x.correct??0)-blank} · Bỏ trống {blank}</p>
   <div className="er-numbers">{review.questions.map((_,i)=><button key={i} data-grade={grade(i)} aria-label={'Câu '+(i+1)+' · '+grade(i)} aria-current={i===index?'step':undefined} onClick={()=>jump(i)}>{i+1} {grade(i)==='Đúng'?'✓':grade(i)==='Sai'?'×':'–'}</button>)}</div>
   <section className="exercise" key={index}>
    <b aria-live="polite">Câu {index+1} / {x.total} · {grade(index)}</b>
    <h2>{q.body}</h2>
    {choices(q,review.answers[index],{answer:q.answer,showLabels:true},'read-only',true)}
    {q.explanation&&<p>{q.explanation}</p>}
   </section>
  </div>}
 </section>
}
export function GradebookLink(){
 if(!state.user?.examRooms||state.user.role!=='user')return null;
 return <button onClick={()=>window.dispatchEvent(new Event('lumi-exams'))}>{icon('clipboard')} Bảng điểm</button>
}
const date=(n:number)=>new Date(n).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit',year:'numeric'});
const initialTime=()=>new Date(Date.now()+7*3600000+6*60000).toISOString().slice(0,16);
export function ExamStudent({api,user}:{api:Api;user:User}){
 const [paper,set]=useState<Paper>(),[index,jump]=useState(0),[error,warn]=useState(''),[saving,mark]=useState(false);
 const [resultRoom,showResult]=useState<number>();
 const [list,browse]=useState<MyRoom[]>();
 const modal=useRef<HTMLDialogElement>(null);
 const confirmSubmit=useRef<HTMLDialogElement>(null);
 const current=useRef<Paper|undefined>(undefined),offset=useRef(0),owner=useRef({}),pending=useRef(false),generation=useRef(0);
 const r=paper?.room;
 const playing=r?.phase==='live'&&!paper?.submitted;
 const waiting=r?.phase==='scheduled'||r?.phase==='wait';
 const holding=r?.phase==='live'&&!!paper?.submitted;
 const mandatory=waiting||playing||holding;
 const visible=!!list||!!r&&(mandatory||resultRoom===r.id);
 async function poll(){
  if(pending.current)return;
  const seq=++generation.current;
  const prev=current.current;
  try{
   const next=await api<Paper>(path+'?loaded='+(prev?.questions?prev.room?.id:0));
   if(seq!==generation.current)return;
   if(next.room&&next.room.phase!=='end')browse(undefined);
   if(next.room?.id!==prev?.room?.id){jump(0);owner.current={};showResult(undefined)}
   else if(prev?.room?.phase==='live'&&next.room?.phase==='end')showResult(prev.room.id);
   else if(next.room?.phase==='live'&&!next.submitted)next.questions=prev?.questions??next.questions;
   if(prev?.version!==next.version)owner.current={};
   offset.current=next.now-Date.now();current.current=next;set(next);
   warn(old=>old.startsWith('Mất kết nối')?'':old);
  }catch{if(seq===generation.current)warn('Mất kết nối. Đang kết nối lại…')}
 }
 useEffect(()=>{
  if(!user.examRooms||user.role!=='user')return;
  let stopped=false,timer:number;
  async function loop(){
   await poll();
   if(stopped)return;
   const room=current.current?.room;
   const deadline=room?.phase==='wait'||room?.phase==='scheduled'?room.starts:room?.phase==='live'?room.ends:0;
   timer=window.setTimeout(loop,deadline?Math.max(250,Math.min(2000,deadline-Date.now()-offset.current)):2000);
  }
  const open=async()=>{
   try{const items=await api<MyRoom[]>(path+'?list=1');if(!stopped)browse(items.filter(x=>x.phase==='end'))}
   catch(e){window.alert(String(e))}
  };
  window.addEventListener('lumi-exams',open);
  loop();
  return()=>{stopped=true;generation.current++;clearTimeout(timer);window.removeEventListener('lumi-exams',open)};
 },[]);
 useLayoutEffect(()=>{
  const el=modal.current;
  if(!visible||!el)return;
  el.showModal();
  let active=document.fullscreenElement===document.documentElement;
  const sync=()=>{
   const wasFull=active;
   active=document.fullscreenElement===document.documentElement;
   const p=current.current;
   if(wasFull&&!active&&p?.room?.phase==='live'&&!p.submitted){
    void api(path,'POST',{id:p.room.id,action:'fullscreenExit'}).catch(()=>warn('Không gửi được thông báo thoát toàn màn hình. Hãy báo giáo viên.'));
   }
  };
  document.addEventListener('fullscreenchange',sync);
  return()=>{document.removeEventListener('fullscreenchange',sync);el.close();if(document.fullscreenElement===document.documentElement)void document.exitFullscreen().catch(()=>{})};
 },[visible]);
 useLayoutEffect(()=>{
  const el=modal.current;
  if(!mandatory||!el||!document.fullscreenEnabled||document.fullscreenElement===document.documentElement)return;
  // Retry on entry to Testing, including when a background tab becomes visible.
  let requesting=false;
  function cleanup(){
   document.removeEventListener('visibilitychange',enter);
   el?.removeEventListener('pointerup',touch,true);
   el?.removeEventListener('pointerdown',pointer,true);
   el?.removeEventListener('click',enter,true);
   el?.removeEventListener('keydown',keyEnter,true);
  }
  function pointer(e:PointerEvent){if(e.pointerType==='mouse')enter()}
  function touch(e:PointerEvent){if(e.pointerType!=='mouse')enter()}
  function keyEnter(e:KeyboardEvent){
   if(e.key!=='Escape'&&!e.repeat)enter();
  }
  function enter(){
   if(document.hidden||requesting)return;
   if(document.fullscreenElement===document.documentElement){cleanup();return}
   requesting=true;
   void document.documentElement.requestFullscreen({navigationUI:'hide'}).then(cleanup,()=>{requesting=false});
  }
  document.addEventListener('visibilitychange',enter);
  el.addEventListener('pointerup',touch,true);
  el.addEventListener('pointerdown',pointer,true);
  el.addEventListener('click',enter,true);
  el.addEventListener('keydown',keyEnter,true);
  enter();
  return cleanup;
 },[mandatory,r?.id,playing,holding]);
 useLayoutEffect(()=>{
  if(!visible)return;
  modal.current?.scrollTo(0,0);
  if(playing)modal.current?.querySelector<HTMLElement>('.exercise h2')?.focus({preventScroll:true});
 },[visible,playing,holding,index,r?.id]);
 useEffect(()=>{
  if(!playing||!r)return;
  const total=r.total;
  function arrows(e:KeyboardEvent){
   if(e.altKey||e.ctrlKey||e.metaKey||e.isComposing||!modal.current?.open||confirmSubmit.current?.open)return;
   if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return;
   if(e.target instanceof Element&&e.target.closest('textarea,select,input:not([type=checkbox]),[contenteditable=true]'))return;
   e.preventDefault();e.stopPropagation();
   const step=e.key==='ArrowRight'?1:-1;
   if(!e.repeat)jump(i=>Math.max(0,Math.min(total-1,i+step)));
  }
  window.addEventListener('keydown',arrows,true);
  return()=>window.removeEventListener('keydown',arrows,true);
 },[playing,r?.id]);
 useEffect(()=>{
  if(!playing||!r)return;
  const id=r.id;
  function visibility(){
   if(!document.hidden||current.current?.room?.id!==id||current.current.submitted)return;
   void api(path,'POST',{id,action:'pageHidden'}).catch(()=>warn('Không gửi được thông báo ẩn trang thi. Hãy báo giáo viên.'));
  }
  document.addEventListener('visibilitychange',visibility);
  return()=>document.removeEventListener('visibilitychange',visibility);
 },[playing,r?.id]);
 if(list&&!mandatory)return <dialog className="er er-student" ref={modal} onCancel={e=>{e.preventDefault();browse(undefined)}}>
  <div className="er-bar"><h2>Bảng điểm</h2>
   <button onClick={()=>browse(undefined)}>Đóng</button></div>
  {!list.length&&<p>Chưa có ca thi nào kết thúc.</p>}
  {list.map(x=><GradeRow key={x.id} api={api} room={x}/>)}
 </dialog>;
 if(!r||!visible||!paper)return null;
 const answers=paper.answers??[],q=paper.questions?.[index];
 async function write(action:'answer'|'submit',choice?:number|null){
  if(pending.current||!paper||!r)return;
  pending.current=true;generation.current++;mark(true);
  try{
   const result=await api<{version:number}>(path,'POST',{id:r.id,version:paper.version,index,action,choice});
   if(action==='answer'){
    const updated=answers.slice();updated[index]=choice??null;
    const next={...paper,answers:updated,answered:updated.filter(v=>v!==null).length,version:result.version};
    current.current=next;set(next);
   }
   warn('');
  }catch(e){warn('Chưa xác nhận lưu. Kiểm tra lại đáp án. '+String(e));owner.current={}}
  finally{pending.current=false;mark(false);await poll()}
 }
 return <dialog ref={modal} className="er er-student" data-exam={playing?'testing':mandatory?'waiting':'result'} onCancel={e=>e.preventDefault()} onKeyDown={e=>{
  e.stopPropagation();
  if(!playing||saving||!q||confirmSubmit.current?.open)return;
  if(!q.interaction&&!e.ctrlKey&&!e.altKey&&/^[a-z]$/i.test(e.key)){
   const n=e.key.toUpperCase().charCodeAt(0)-65;if(n<q.options.length)write('answer',n);
  }
 }}>
  {!playing&&<div className="er-bar"><b>✦ Lumi　/　Phòng thi</b><span>{user.last} {user.first}</span></div>}
  {waiting&&<p role="status">Khi làm bài, nếu em chuyển tab, thu nhỏ trình duyệt hoặc thoát toàn màn hình, giáo viên sẽ nhận được thông báo.</p>}
  {error&&<p role="alert">{error}</p>}
  {playing&&q?<div key={r.id}>
   <div className="er-test-head er-bar"><h2>{r.subject} · Bài {r.lesson}</h2>
    <Clock until={r.ends} offset={offset.current}/>
    <div className="er-meter"><progress aria-label="Tiến độ" max={r.total} value={paper.answered}/><b>{paper.answered}/{r.total} câu đã làm</b></div>
   </div>
   <div className="er-grid" data-study-track="ic3">
    <section className="er-panel exercise" key={q.id}>
     <header className="er-bar"><b>Câu {index+1} / {r.total}</b></header>
     <h2 tabIndex={-1}>{isDevicePuzzle(q)?'Kéo thẻ định nghĩa vào ô phù hợp hoặc chạm vào thẻ rồi chọn ô để ghép.':q.body}</h2>
     {choices(q,answers[index],null,'',saving,v=>write('answer',v),owner.current)}
     <div className="er-bar er-footer"><button disabled={!index} onClick={()=>jump(index-1)}>← Câu trước</button>
      <button className="er-primary" disabled={index===r.total-1} onClick={()=>jump(index+1)}>Câu tiếp →</button></div>
    </section>
    <aside className="er-panel"><h2>Danh sách câu hỏi</h2>
     <details><summary>Phím tắt</summary>← để về câu trước. → để sang câu tiếp.</details>
     <div className="er-numbers">{answers.map((v,i)=><button key={i} aria-label={'Câu '+(i+1)} data-filled={v!==null} aria-current={i===index?'step':undefined} onClick={()=>jump(i)}>{i+1}</button>)}</div>
     <div className="er-bar er-submit"><button className="er-primary" disabled={saving} onClick={()=>{
      if(paper.answered<r.total)confirmSubmit.current?.showModal();
      else void write('submit');
     }}>Nộp bài</button></div>
    </aside>
   </div>
   <dialog className="er-confirm" ref={confirmSubmit} aria-labelledby="er-confirm-title" onCancel={e=>e.stopPropagation()}>
    <h2 id="er-confirm-title">Em chưa làm hết bài</h2>
    <p>Em còn <b>{r.total-paper.answered} câu</b> chưa làm. Nếu nộp ngay, các câu bỏ trống sẽ được tính sai.</p>
    <div className="er-bar">
     <button onClick={()=>confirmSubmit.current?.close()}>Quay lại làm bài</button>
     <button className="er-primary" onClick={()=>{confirmSubmit.current?.close();void write('submit')}}>Tiếp tục nộp</button>
    </div>
   </dialog>
  </div>:<section className="er-hero er-wait">
   <img src="/assets/opt-hv-ic3-headphones-web-eb7c8bce8404.webp" alt=""/>
   <div><h2>{r.title}</h2><p>{r.subject} · Testing · Bài {r.lesson} · {r.total} câu</p>
    {waiting?<><b>Phòng thi bắt buộc · Bắt đầu sau</b><Clock until={r.starts} offset={offset.current}/><p>{date(r.starts)} · {(r.ends-r.starts)/60000} phút</p><p>Em đã vào phòng. Đề sẽ tự mở khi đến giờ.</p></>:
     holding?<div role="status"><h2>Đã nộp bài</h2><p>{paper.answered}/{r.total} câu đã trả lời</p><b>Em hãy chờ giáo viên thu bài.</b><p>Phòng thi sẽ tự mở khóa khi hết giờ.</p><Clock until={r.ends} offset={offset.current}/></div>:
     <><h2>{paper.absent?'Vắng mặt':paper.correct!=null?paper.correct+'/'+r.total+' câu đúng · '+Math.round(paper.correct*100/r.total)+'%':paper.submitted?'Đã thu bài':'Ca thi đã kết thúc'}</h2>
     <p>{paper.answered}/{r.total} câu đã trả lời</p></>}
    {!mandatory&&<><p>Xem lại điểm trong <b>Menu tài khoản → Bảng điểm</b>.</p><button onClick={()=>showResult(undefined)}>Đóng</button></>}
   </div>
  </section>}
 </dialog>
}
function Clock({until,offset}:{until:number;offset:number}){
 const [tick,set]=useState(Date.now());
 useEffect(()=>{const h=setInterval(()=>set(Date.now()),500);return()=>clearInterval(h)},[]);
 const sec=Math.max(0,Math.ceil((until-tick-offset)/1000));
 return <strong className="er-clock">{Math.floor(sec/60)}:{String(sec%60).padStart(2,'0')}</strong>;
}
function Schedule({api,close}:{api:Api;close:(id?:number)=>void}){
 const courses=state.adminData?.courses.filter(c=>c.active&&c.total)??[];
 const [course,choose]=useState(courses[0]?.id);
 const [roster,set]=useState<Roster>();
 const [selected,pick]=useState<number[]>([]);
 const [busy,lock]=useState(false),[error,warn]=useState('');
 useEffect(()=>{
  let ignore=false;
  set(undefined);pick([]);warn('');
  if(course)api<Roster>(admin+'?course='+course).then(r=>{if(!ignore)set(r)}).catch(e=>{if(!ignore)warn(e.message)});
  return()=>{ignore=true};
 },[course]);
 return <form className="er-panel er-fields" onSubmit={async e=>{
  e.preventDefault();e.stopPropagation();
  if(busy)return;
  const data=new FormData(e.currentTarget);
  lock(true);
  try{const result=await api<{id:number}>(admin,'POST',{action:'create',course,lesson:Number(data.get('lesson')),title:data.get('title'),
   students:selected,starts:Date.parse(data.get('starts')+':00+07:00'),minutes:Number(data.get('minutes'))});
   close(result.id);
  }catch(e){warn(String(e));lock(false)}
 }}>
  <h2>Tạo ca Testing</h2>
  <div className="er-form">
   <label>Tên ca thi<input name="title" required maxLength={120} placeholder="Ví dụ: Testing tuần 12 · Lớp 4A"/></label>
   <label>Môn học<select value={course} onChange={e=>choose(+e.target.value)}>{courses.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
   <label>Bài<select key={course} name="lesson" required>{roster?.lessons.map(l=><option key={l.number} value={l.number}>Bài {l.number} · {l.total} câu</option>)}</select></label>
   <label>Bắt đầu (giờ Việt Nam)<input type="datetime-local" required name="starts" defaultValue={initialTime()}/></label>
   <label>Thời lượng (phút)<input type="number" name="minutes" min={1} max={180} defaultValue={45} required/></label>
  </div>
  <p>Học sinh vào phòng chờ ngay khi lưu lịch. Khi giáo viên thu bài hoặc hết giờ, hệ thống mở khóa phòng và tự công bố điểm.</p>
  <div className="er-bar"><b>Học sinh được cấp môn · Đã chọn {selected.length}/{roster?.students.length??0}</b>
   <button type="button" onClick={()=>pick(selected.length===roster?.students.length?[]:roster?.students.map(s=>s.id)??[])}>{selected.length===roster?.students.length?'Bỏ chọn':'Chọn tất cả'}</button></div>
  <div className="er-roster">{roster?.students.map(u=><label key={u.id}><input type="checkbox" checked={selected.includes(u.id)} onChange={e=>pick(e.target.checked?[...selected,u.id]:selected.filter(id=>id!==u.id))}/>{u.last} {u.first} · {u.username}</label>)}</div>
  {roster&&!roster.students.length&&<p>Chưa có học sinh được cấp môn này.</p>}
  {error&&<p role="alert">{error}</p>}
  <div className="er-bar"><button type="button" disabled={busy} onClick={()=>close()}>Quay lại</button><button className="er-primary" type="submit" disabled={!selected.length||busy}>Lưu lịch thi</button></div>
 </form>
}

export function ExamAdmin({api}:{api:Api}){
 const [data,set]=useState<Monitor>(),[id,choose]=useState(0),[creating,create]=useState(false);
 const [filter,select]=useState(''),[status,show]=useState(''),[error,warn]=useState(''),[busy,lock]=useState(false);
 const [rev,refresh]=useState(0);
 useEffect(()=>{
  if(creating)return;
  let stop=false,timer:number;
  async function poll(){
   try{const next=await api<Monitor>(admin+'?id='+id);if(!stop){set(next);warn('')}}catch(e){if(!stop)warn(String(e))}
   if(!stop)timer=window.setTimeout(poll,3000);
  }
  poll();return()=>{stop=true;clearTimeout(timer)};
 },[id,creating,rev]);
 const rooms=data?.rooms.filter(r=>!filter||r.phase===filter)??[];
 const r=rooms.find(x=>x.id===data?.id)??rooms[0];
 useEffect(()=>{if(r&&r.id!==data?.id)choose(r.id)},[r?.id,data?.id]);
 const phase=r?.phase,end=phase==='end',live=phase==='live';
 const seats=r&&r.id===data?.id?data?.seats??[]:[];
 function label(s:Seat){
  if(phase==='cancelled')return 'Đã hủy';
  if(end&&!s.joined)return 'Vắng';
  if(s.submitted)return 'Đã nộp';
  if(!s.seen)return 'Chưa vào';
  if((data?.now??0)-s.seen>16000)return 'Mất kết nối';
  return s.joined?'Đang làm':'Sẵn sàng';
 }
 const incidents=seats.filter(s=>s.exits>0).sort((a,b)=>(b.lastExit??0)-(a.lastExit??0));
 const hidden=seats.filter(s=>s.hides>0).sort((a,b)=>(b.lastHide??0)-(a.lastHide??0));
 const rows=seats.filter(s=>!status||label(s)===status);
 async function action(action:string,confirmText?:string){
  if(!r||busy||(confirmText&&!window.confirm(confirmText)))return;
  lock(true);
  try{await api(admin,'POST',{id:r.id,action});select('');choose(r.id);show('');refresh(n=>n+1)}
  catch(e){window.alert(String(e))}finally{lock(false)}
 }
 const count=(text:string)=>seats.filter(s=>label(s)===text).length;
 const stats=end?['Đã nộp','Vắng']:live?['Đang làm','Đã nộp','Mất kết nối','Chưa vào']:['Sẵn sàng','Chưa vào'];
 return <section className="er">
  {creating?<Schedule api={api} close={next=>{create(false);if(next){choose(next);select('');show('')}}}/>:<>
  <div className="er-bar">
   <select aria-label="Trạng thái ca thi" value={filter} onChange={e=>{select(e.target.value);show('')}}><option value="">Tất cả trạng thái ca</option>{Object.entries(phases).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>
   <select aria-label="Ca thi" value={r?.id??''} onChange={e=>{choose(+e.target.value);show('')}}>{rooms.map(x=><option key={x.id} value={x.id}>{x.title} · {date(x.starts)}</option>)}</select>
   <button className="er-primary" onClick={()=>create(true)}>＋ Tạo ca thi</button>
  </div>
  {error&&<p role="alert">{error}</p>}
  {!r?<div className="er-panel">{data?'Chưa có ca thi phù hợp.':'Đang tải phòng thi…'}</div>:<>
   <div className="er-bar er-hero"><div><span className="er-chip">{phases[r.phase]}</span><h2>{r.title}</h2>
    <b>{r.subject} · Testing · Bài {r.lesson} · {r.total} câu</b><p>{date(r.starts)} – {date(r.ends)}</p></div>
    {!end&&phase!=='cancelled'&&<div><small>{live?'Còn lại':'Bắt đầu sau'}</small><Clock until={live?r.ends:r.starts} offset={(data?.now??Date.now())-Date.now()}/></div>}
    <div className="er-bar">{live?<><button disabled={busy} onClick={()=>action('extend')}>+ 5 phút</button><button className="er-primary" disabled={busy} onClick={()=>action('collect','Thu bài cả lớp và kết thúc ca thi ngay?')}>Thu bài</button></>:end?
     <span className="er-chip">Đã công bố điểm</span>:phase!=='cancelled'&&<>
      <button disabled={busy} onClick={()=>action('cancel','Hủy ca thi này?')}>Hủy ca</button><button disabled={busy} className="er-primary" onClick={()=>action('start','Bắt đầu ngay cho cả lớp?')}>Bắt đầu ngay</button></>}</div>
   </div>
   {hidden.length>0&&<div role="alert" className="er-warning">
    <b>⚠ Trang thi bị ẩn (chuyển tab hoặc thu nhỏ trình duyệt) · {hidden.length} học sinh</b>
    {hidden.map(s=><div key={s.student}>{s.name} (#{s.student}) · {s.hides} lần · Gần nhất lúc {new Date(s.lastHide!).toLocaleTimeString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})}</div>)}
   </div>}
   {incidents.length>0&&<div role="alert" className="er-warning">
    <b>⚠ Thoát toàn màn hình · {incidents.length} học sinh</b>
    {incidents.map(s=><div key={s.student}>{s.name} (#{s.student}) · {s.exits} lần · Gần nhất lúc {new Date(s.lastExit!).toLocaleTimeString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})}</div>)}
   </div>}
   {phase!=='cancelled'&&<div className="er-stats">{['Sĩ số',...stats].map(k=><div key={k}><strong>{k==='Sĩ số'?seats.length:count(k)}</strong>{k}</div>)}</div>}
   <div className="er-panel">
    <div className="er-bar"><h2>{end?'Bảng điểm':'Giám sát phòng thi'}</h2>
     <select aria-label="Trạng thái học sinh" value={status} onChange={e=>show(e.target.value)}><option value="">Tất cả học sinh</option>{['Chưa vào','Sẵn sàng','Đang làm','Mất kết nối','Đã nộp','Vắng','Đã hủy'].map(k=><option key={k}>{k}</option>)}</select>
    </div>
    <div className="er-row"><b>Học sinh</b><b>{end?'Điểm Testing':'Tiến độ'}</b><b>Trạng thái</b></div>
    {rows.map(s=><div className="er-row" key={s.student}><b>{s.name} <small>#{s.student}</small></b>
     {end?<span>{s.joined?s.correct+'/'+r.total+' · '+Math.round(100*s.correct/r.total)+'%':'—'}</span>:<span><progress max={r.total} value={s.answered}/> {s.answered}/{r.total}</span>}
     <span className="er-chip" data-status={label(s)}>{label(s)}</span></div>)}
    {!rows.length&&<p>Không có học sinh phù hợp.</p>}
   </div>
  </>}
  </>}
 </section>
}
