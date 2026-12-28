import {Companion} from './companion';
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
const percent=(value:number,total:number)=>Math.round(value*100/total);
const published=(x:MyRoom)=>!!(x.released&&x.joined&&x.submitted&&x.correct!=null);
const resultText=(x:MyRoom)=>!x.joined?'Vắng':published(x)?x.correct+'/'+x.total+' câu đúng':'Chờ công bố điểm';
const grades=['Đúng','Sai','Bỏ trống'] as const;
function GradeReview({api,room}:{api:Api;room:MyRoom}){
 const [review,setReview]=useState<Review>(),[index,jump]=useState(0);
 const [filter,select]=useState(''),[error,warn]=useState(false),[retry,reload]=useState(0);
 useEffect(()=>{
  let active=true;
  api<Review>(path+'?review='+room.id).then(data=>{if(active)setReview(data)})
   .catch(()=>{if(active)warn(true)});
  return ()=>{active=false};
 },[api,room.id,retry]);
 if(error)return <p role="alert">Không tải được bài thi. <button onClick={()=>{warn(false);reload(v=>v+1)}}>Thử lại</button></p>;
 if(!review)return <p role="status">Đang tải bài thi…</p>;
 const marks=review.questions.map((q,i)=>review.answers[i]==null?'Bỏ trống':review.answers[i]===q.answer?'Đúng':'Sai');
 const visible=marks.map((_,i)=>i).filter(i=>!filter||filter===marks[i]);
 const at=visible.indexOf(index),q=review.questions[index];
 if(!q)return <p>Chưa có câu hỏi để xem lại.</p>;
 return <div className="er-review" data-study-track="ic3">
  <section className="er-panel grade-list">
   <div className="er-bar"><h2>{icon('clipboard')} Danh sách câu hỏi</h2>
    {filter&&<button onClick={()=>select('')}>Tất cả</button>}
   </div>
   <div className="grade-filters">{grades.map((g,k)=>{
    const count=marks.filter(v=>v===g).length;
    return <button key={g} data-grade={g} aria-pressed={filter===g} disabled={!count}
     onClick={()=>{select(filter===g?'':g);if(marks[index]!==g)jump(marks.indexOf(g))}}>
     {['✓','×','–'][k]} {g} {count}</button>
   })}</div>
   <div className="er-numbers">{visible.map(i=><button key={i} data-grade={marks[i]} aria-label={'Câu '+(i+1)+' · '+marks[i]}
    aria-current={i===index?'step':undefined} onClick={()=>jump(i)}>{i+1}</button>)}</div>
  </section>
  <section className="er-panel exercise">
   <div className="er-bar">
    <h2 aria-live="polite">Câu {index+1} / {room.total} <span data-grade={marks[index]}>{marks[index]}</span></h2>
    <div className="grade-arrows">
     <button aria-label="Câu trước" disabled={at<=0} onClick={()=>jump(visible[at-1])}>{icon('left')}</button>
     <button aria-label="Câu tiếp" disabled={at>=visible.length-1} onClick={()=>jump(visible[at+1])}>{icon('right')}</button>
    </div>
   </div>
   <div key={index}>
    <h3>{q.body}</h3>
    {choices(q,review.answers[index],{answer:q.answer,showLabels:true},'read-only',true)}
    {q.explanation&&<div className="grade-tip"><strong>💡 Giải thích</strong><p>{q.explanation}</p></div>}
   </div>
  </section>
 </div>
}

function Gradebook({api,rooms,close}:{api:Api;rooms:MyRoom[];close:()=>void}){
 const [selected,pick]=useState(()=>rooms.find(published)?.id??rooms[0]?.id);
 const [subject,filter]=useState(''),[scope,apply]=useState('');
 const picker=useRef<HTMLDialogElement>(null);
 const list=rooms.filter(x=>!subject||x.subject===subject);
 const room=rooms.find(x=>x.id===selected)??rooms[0];
 const papers=rooms.filter(x=>published(x)&&(!scope||x.subject===scope));
 const at=papers.findIndex(x=>x.id===room?.id);
 const previous=at<0?papers[0]:papers[at+1],next=at>0?papers[at-1]:undefined;
 const score=room&&published(room)?percent(room.correct!,room.total):null;
 return <>
  <header className="er-bar er-panel grade-head">
   <h2><img src="/assets/lumi-192.png" alt="Lumi"/>Bảng điểm của em</h2>
   {room&&<button className="er-primary" aria-haspopup="dialog" onClick={()=>{filter(scope);picker.current?.showModal()}}>{icon('calendar')} Xem bài thi khác {icon('chevron')}</button>}
   <button onClick={close}>Đóng {icon('cross')}</button>
  </header>
  <dialog ref={picker} className="grade-picker" aria-label="Xem bài thi khác" onCancel={e=>e.stopPropagation()}>
   <div className="er-bar"><h2>Xem bài thi khác</h2><button aria-label="Đóng danh sách" onClick={()=>picker.current?.close()}>{icon('cross')}</button></div>
   <label>Lọc theo môn học<select value={subject} onChange={e=>filter(e.target.value)}>
    <option value="">Tất cả môn học</option>
    {[...new Set(rooms.map(x=>x.subject))].map(s=><option key={s}>{s}</option>)}
   </select></label>
   {list.map(x=><button className="paper-item" key={x.id} aria-current={room?.id===x.id} onClick={()=>{apply(subject);pick(x.id);picker.current?.close()}}>
    <span><b>{x.title}</b><small>{x.subject} · Bài {x.lesson} · {date(x.starts)}</small></span>
    <strong>{resultText(x)}{published(x)&&' · '+percent(x.correct!,x.total)+'%'}</strong>
   </button>)}
  </dialog>
  {!room?<p>Chưa có ca thi nào kết thúc.</p>:<>
   <div className="grade-banner">
    <div><h2>{room.title}</h2><b>{room.subject} · Testing · Bài {room.lesson}</b>
     <p>{date(room.starts)} – {date(room.ends)}</p>
     <div className="grade-arrows">
      <button disabled={!previous} onClick={()=>pick(previous.id)}>{icon('left')} Bài thi trước</button>
      <button disabled={!next} onClick={()=>next&&pick(next.id)}>Bài thi tiếp {icon('right')}</button>
     </div>
    </div>
    <div className="grade-score" aria-live="polite">
     {score!==null&&<div style={{background:'conic-gradient(#0878fe '+score+'%,#ccdfef 0)'}}><b>{score}%</b></div>}
     <strong>{resultText(room)}</strong>
    </div>
    {!!state.home?.ui?.theme?.mascot&&<Companion/>}
   </div>
   {published(room)&&<GradeReview key={room.id} api={api} room={room}/>}
  </>}
 </>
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
 if(list&&!mandatory)return <dialog className="er er-student er-grades" aria-label="Bảng điểm của em" ref={modal} onCancel={e=>{e.preventDefault();browse(undefined)}}>
  <Gradebook api={api} rooms={list} close={()=>browse(undefined)}/>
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
const scheduleSteps=['Thông tin ca thi','Chọn học sinh','Xác nhận'];
const vnTime=(instant:number)=>new Date(instant+7*3600000).toISOString().slice(0,16);
const shortDay=(local:string)=>local.slice(0,10).split('-').reverse().join('/');
const searchKey=(v:string)=>v.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replaceAll('đ','d').trim();

function Schedule({api,close}:{api:Api;close:(id?:number)=>void}){
 const courses=state.adminData?.courses.filter(c=>c.active&&c.total)??[];
 const [course,choose]=useState(courses[0]?.id);
 const [roster,set]=useState<Roster>();
 const [selected,pick]=useState<number[]>([]);
 const [busy,lock]=useState(false),[error,warn]=useState('');
 const [step,move]=useState(0),[page,go]=useState(0),[term,search]=useState('');
 const [title,setTitle]=useState(''),[lesson,changeLesson]=useState(0);
 const [start,changeStart]=useState(initialTime),[minutes,duration]=useState('45');
 const [retry,reload]=useState(0);
 const heading=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{
  let ignore=false;
  set(undefined);pick([]);warn('');changeLesson(0);search('');go(0);
  if(course)api<Roster>(admin+'?course='+course).then(r=>{
   if(!ignore){set(r);changeLesson(r.lessons[0]?.number??0)}
  }).catch(e=>{if(!ignore)warn(String(e))});
  return()=>{ignore=true};
 },[course,retry]);
 useEffect(()=>{heading.current?.focus({preventScroll:true})},[step]);
 const subject=courses.find(c=>c.id===course);
 const unit=roster?.lessons.find(l=>l.number===lesson);
 const starts=Date.parse(start+':00+07:00');
 const validTime=Number.isFinite(starts)&&Number.isInteger(+minutes)&&+minutes>=1&&+minutes<=180;
 const end=validTime?vnTime(starts+Number(minutes)*60000):'';
 const students=roster?.students??[];
 const chosen=new Set(selected);
 const needle=searchKey(term);
 const matches=students.filter(u=>step===2?chosen.has(u.id):searchKey(u.last+' '+u.first+' '+u.username).includes(needle));
 const all=matches.length>0&&matches.every(u=>chosen.has(u.id));
 const size=3,pages=Math.max(1,Math.ceil(matches.length/size));
 const avatars=new Map(state.adminData?.users.map(u=>[u.id,u.avatar]));
 const summary=[
  ['clipboard','Tên ca thi',title.trim()],['book','Môn học',subject?.name],
  ['grid','Bài thi',unit&&'Bài '+unit.number+' · '+unit.total+' câu'],
  ['calendar','Ngày thi',shortDay(start)],
  ['clock','Giờ thi',end&&start.slice(11)+' – '+end.slice(11)+(end.slice(0,10)!==start.slice(0,10)?' (hôm sau)':'')],
  ['history','Thời lượng',minutes&&minutes+' phút']
 ];
 function navigate(next:number){
  warn('');go(0);move(next);
 }
 async function advance(){
  if(busy||!subject||!unit||!title.trim()||!validTime)return;
  if(starts<Date.now()-59999||starts>Date.now()+366*86400000){
   navigate(0);warn('Chọn giờ bắt đầu từ hiện tại đến 366 ngày tới theo giờ Việt Nam.');return;
  }
  if(step===0){navigate(1);return}
  if(!selected.length)return;
  if(step===1){navigate(2);return}
  lock(true);warn('');
  try{
   const result=await api<{id:number}>(admin,'POST',{action:'create',course,lesson,title:title.trim(),students:selected,starts,minutes:Number(minutes)});
   close(result.id);
  }catch(e){warn(String(e));lock(false)}
 }
 return <form className="exam-wizard" aria-label="Tạo ca Testing" onSubmit={e=>{e.preventDefault();e.stopPropagation();void advance()}}>
  <ol className="ew-steps">{scheduleSteps.map((label,i)=>
   <li key={label} data-past={step>i} aria-current={step===i?'step':undefined}><span>{step>i?icon('check'):i+1}</span>{label}</li>
  )}</ol>
  <div className="ew-body">
   <div className="ew-left">
    <h2 ref={heading} tabIndex={-1}>{step===2?'Xác nhận lịch thi':scheduleSteps[step]}</h2>
    {step===0?<div className="ew-fields">
     <label>Tên ca thi<input required name="title" maxLength={120} value={title} onChange={e=>setTitle(e.target.value)} placeholder="Ví dụ: Testing tuần 12 · Lớp 4A"/></label>
     <label>Môn học<select value={course} onChange={e=>choose(+e.target.value)}>{courses.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
     <label>Bài thi<select required value={lesson} onChange={e=>changeLesson(+e.target.value)}>{roster?.lessons.map(l=><option key={l.number} value={l.number}>Bài {l.number} · {l.total} câu</option>)}</select></label>
     <label>Thời lượng (phút)<input type="number" min="1" max="180" required value={minutes} onChange={e=>duration(e.target.value)}/></label>
     <label>Bắt đầu (giờ Việt Nam)<input type="datetime-local" required value={start} onChange={e=>changeStart(e.target.value)}/></label>
     {!courses.length?<p>Chưa có môn học đang mở có câu hỏi.</p>:!roster?error?<button type="button" onClick={()=>reload(n=>n+1)}>Tải lại</button>:<p>Đang tải dữ liệu…</p>:!unit&&<p>Môn này chưa có bài thi.</p>}
    </div>:<>
     <div className="ew-count"><strong aria-live="polite">Đã chọn {selected.length}/{students.length}</strong>
      {step===2&&<button type="button" disabled={busy} onClick={()=>navigate(1)}>Sửa danh sách</button>}
     </div>
     {step===1&&<>
      <label className="ew-search">{icon('search')}<input type="search" aria-label="Tìm tên hoặc tài khoản" placeholder="Tìm tên hoặc tài khoản" value={term}
       onKeyDown={e=>{if(e.key==='Enter')e.preventDefault()}} onChange={e=>{search(e.target.value);go(0)}}/></label>
      <label className="ew-all"><input type="checkbox" checked={all} disabled={!matches.length}
       ref={el=>{if(el)el.indeterminate=!all&&matches.some(u=>chosen.has(u.id))}}
       onChange={e=>{
        const next=new Set(selected);
        for(const u of matches)if(e.target.checked)next.add(u.id);else next.delete(u.id);
        pick([...next]);
       }}/>{term.trim()?'Chọn tất cả kết quả ('+matches.length+')':'Chọn tất cả'}</label>
     </>}
     {!matches.length&&<p>{students.length?'Không tìm thấy học sinh.':'Chưa có học sinh được cấp môn này.'}</p>}
     {matches.slice(page*size,(page+1)*size).map(u=><label className="ew-student" key={u.id}>
      {step===1&&<input type="checkbox" checked={chosen.has(u.id)} onChange={e=>pick(e.target.checked?[...selected,u.id]:selected.filter(id=>id!==u.id))}/>}
      <img src={avatars.get(u.id)||'/assets/hv-avatar.png'} alt=""/>
      <span>{u.last} {u.first}<small>{u.username}</small></span>
     </label>)}
     {pages>1&&<nav aria-label="Trang học sinh"><button type="button" aria-label="Trang trước" disabled={!page} onClick={()=>go(page-1)}>{icon('left')}</button>
      {page+1} / {pages}<button type="button" aria-label="Trang sau" disabled={page+1===pages} onClick={()=>go(page+1)}>{icon('right')}</button></nav>}
     {step===2&&<p>Phòng chờ mở trước giờ thi 5 phút. Điểm tự công bố khi thu bài hoặc hết giờ.</p>}
    </>}
   </div>
   <section className="ew-summary">
    <h2>Tóm tắt ca thi</h2>
    {step!==0&&<button type="button" disabled={busy} onClick={()=>navigate(0)}>{icon('edit')} Chỉnh sửa</button>}
    <dl>{summary.map(([symbol,label,value])=><div key={label}><dt>{icon(symbol!)}{label}</dt><dd>{value||'—'}</dd></div>)}</dl>
   </section>
  </div>
  {error&&<p role="alert">{error}</p>}
  <footer><button type="button" disabled={busy} onClick={()=>step?navigate(step-1):close()}>{icon('left')} Quay lại</button>
   <button type="submit" disabled={!subject||!unit||!title.trim()||!validTime||(step>0&&!selected.length)||busy}>{busy?'Đang lưu…':step===2?'Lưu lịch thi':'Tiếp tục'}{icon(step===2?'calendar':'right')}</button></footer>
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
 const [term,search]=useState(''),[page,go]=useState(0);
 useEffect(()=>{search('');go(0)},[r?.id]);
 useEffect(()=>{show('');go(0)},[phase]);
 const query=searchKey(term);
 const rows=seats.filter(s=>(!status||label(s)===status)&&searchKey(s.name+' #'+s.student).includes(query));
 const pageSize=window.innerHeight<820?3:window.innerHeight<970?5:7,pages=Math.max(1,Math.ceil(rows.length/pageSize)),current=Math.min(page,pages-1);
 async function action(action:string,confirmText?:string){
  if(!r||busy||(confirmText&&!window.confirm(confirmText)))return;
  lock(true);
  try{await api(admin,'POST',{id:r.id,action});select('');choose(r.id);show('');refresh(n=>n+1)}
  catch(e){window.alert(String(e))}finally{lock(false)}
 }
 const count=(text:string)=>seats.filter(s=>label(s)===text).length;
 const stats=end?['Đã nộp','Vắng']:live?['Đang làm','Đã nộp','Mất kết nối','Chưa vào']:['Sẵn sàng','Chưa vào'];
 return <section className={creating?'er':'er er-admin'}>
  {creating?<Schedule api={api} close={next=>{create(false);if(next){choose(next);select('');show('')}}}/>:<>
  <div className="er-bar er-panel exam-tools">
   <select aria-label="Trạng thái ca thi" value={filter} onChange={e=>{select(e.target.value);show('')}}><option value="">Tất cả trạng thái ca</option>{Object.entries(phases).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>
   <select aria-label="Ca thi" value={r?.id??''} onChange={e=>{choose(+e.target.value);show('')}}>{rooms.map(x=><option key={x.id} value={x.id}>{x.title} · {date(x.starts)}</option>)}</select>
   <button className="er-primary" onClick={()=>create(true)}>＋ Tạo ca thi</button>
  </div>
  {error&&<p role="alert">{error}</p>}
  {!r?<div className="er-panel">{data?'Chưa có ca thi phù hợp.':'Đang tải phòng thi…'}</div>:<>
   <div className="exam-overview" data-end={end}>
   <div className="er-bar er-hero"><div><span className="er-chip">{phases[r.phase]}</span>
    {end&&<span className="er-chip" data-status="Đã nộp">{r.released?'Đã công bố điểm':'Chờ công bố'}</span>}<h2>{r.title}</h2>
    <b>{r.subject} · Testing · Bài {r.lesson} · {r.total} câu</b><p>{date(r.starts)} – {date(r.ends)}</p></div>
    {!end&&phase!=='cancelled'&&<div><small>{live?'Còn lại':'Bắt đầu sau'}</small><Clock until={live?r.ends:r.starts} offset={(data?.now??Date.now())-Date.now()}/></div>}
    {!end&&phase!=='cancelled'&&<div className="er-bar">{live?<><button disabled={busy} onClick={()=>action('extend')}>+ 5 phút</button><button className="er-primary" disabled={busy} onClick={()=>action('collect','Thu bài cả lớp và kết thúc ca thi ngay?')}>Thu bài</button></>:<>
      <button disabled={busy} onClick={()=>action('cancel','Hủy ca thi này?')}>Hủy ca</button><button disabled={busy} className="er-primary" onClick={()=>action('start','Bắt đầu ngay cho cả lớp?')}>Bắt đầu ngay</button></>}</div>}
   </div>
   {phase!=='cancelled'&&<div className="er-stats">{['Sĩ số',...stats].map(k=><div key={k}>
    {end&&<i aria-hidden="true" data-stat={k}/>}<strong>{k==='Sĩ số'?seats.length:count(k)}</strong>{k}</div>)}</div>}
   </div>
   {[hidden,incidents].map((group,i)=>{
    if(!group.length)return null;
    const detail=(s:Seat)=>s.name+' #'+s.student+' · '+(i?s.exits:s.hides)+' lần · '+
     new Date((i?s.lastExit:s.lastHide)!).toLocaleTimeString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'});
    return <details className="er-warning" key={r.id+'-'+i}>
     <summary><b>⚠ {group.length} học sinh {i?'thoát toàn màn hình':'ẩn trang thi (chuyển tab hoặc thu nhỏ)'}</b>
      <span>{detail(group[0])}</span><strong>Xem chi tiết</strong></summary>
     {group.map(s=><div key={s.student}>{detail(s)}</div>)}
    </details>
   })}
   <div className="er-panel exam-table" data-end={end}>
    <div className="er-bar"><h2>{end?'Bảng điểm':'Giám sát phòng thi'}</h2>
     <input type="search" aria-label="Tìm học sinh" placeholder="Tìm học sinh hoặc mã số" value={term} onChange={e=>{search(e.target.value);go(0)}}/>
     <select aria-label="Trạng thái học sinh" value={status} onChange={e=>{show(e.target.value);go(0)}}><option value="">Tất cả học sinh</option>{['Chưa vào','Sẵn sàng','Đang làm','Mất kết nối','Đã nộp','Vắng','Đã hủy'].map(k=><option key={k}>{k}</option>)}</select>
    </div>
    <div className="er-row exam-labels"><b>Học sinh</b><b>{end?'Điểm Testing':'Tiến độ'}</b>{end&&<b>Tỷ lệ đúng</b>}<b>Trạng thái</b></div>
    {rows.slice(current*pageSize,(current+1)*pageSize).map(s=>{
     const avatar=state.adminData?.users.find(u=>u.id===s.student)?.avatar;
     const scored=s.joined&&s.correct!=null;
     return <div className="er-row" key={s.student}>
      <b><img src={avatar||'/assets/hv-avatar.png'} alt=""/><span>{s.name} <small>#{s.student}</small></span></b>
      {end?<><span>{scored?s.correct+'/'+r.total:'—'}</span>
       <span>{scored?<><progress aria-label="Tỷ lệ đúng" max={r.total} value={s.correct}/> {percent(s.correct,r.total)}%</>:'—'}</span></>:
       <span><progress aria-label="Tiến độ" max={r.total} value={s.answered}/> {s.answered}/{r.total}</span>}
      <span className="er-chip" data-status={label(s)}>{label(s)}</span>
     </div>
    })}
    {!rows.length&&<p>Không có học sinh phù hợp.</p>}
    <div className="er-bar exam-pages">
     <b>{rows.length} học sinh</b>
     <button aria-label="Trang trước" disabled={!current} onClick={()=>go(current-1)}>{icon('left')}</button>
     {current+1} / {pages}
     <button aria-label="Trang sau" disabled={current+1>=pages} onClick={()=>go(current+1)}>{icon('right')}</button>
    </div>
   </div>
  </>}
  </>}
 </section>
}
