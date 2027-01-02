import {Certificate} from './exam-certificate';
import type {ReviewTopic} from './learning-insights';
import {PupilGrades} from './pupil-grades';
import {Companion} from './companion';
import {ExamReport,type Report} from './exam-report';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {isDevicePuzzle} from './matching-puzzle';
import {state,icon} from './shared';
import type {Question,User} from './types';
import type {Api} from './studio-model';
import {choices} from './student';
import {binarySummary} from './structured-answer';
import {hasDeviceChoices} from './device-choices';

const path='/exam-rooms',admin=path+'/admin';
import {useExamPlan,type Bank} from './exam-planner';
import {sourceName} from './exam-source';
const phases={scheduled:'Đã lên lịch',wait:'Phòng chờ',live:'Đang thi',end:'Đã kết thúc',cancelled:'Đã hủy'};
type Room={id:number;title:string;subject:string;lesson:number;plan?:import("./types").ExamPlan|null;starts:number;ends:number;total:number;phase:keyof typeof phases;released:number;passScore:number};
type Seat={student:number;name:string;answered:number;seen:number;joined:number;submitted:number;correct:number;exits:number;lastExit:number|null;hides:number;lastHide:number|null;current:number|'review'|null;filled?:boolean[]};
type Monitor={rooms:Room[];seats:Seat[];id:number;now:number};
type Roster=Bank&{students:User[]};
type Paper={room:Room|null;questions?:Question[];answers?:(number|null)[];version:number;submitted:number;answered:number;now:number;correct?:number;absent?:boolean;report?:Report};
type MyRoom=Room&{joined:number;submitted:number;correct:number|null};
type Review={questions:(Question&{answer:number})[];answers:(number|null)[];report:Report};
const percent=(value:number,total:number)=>Math.ceil(value*100/total);
const published=(x:MyRoom)=>!!(x.released&&x.joined&&x.submitted&&x.correct!=null);
const resultText=(x:MyRoom)=>!x.joined?'Vắng':published(x)?x.correct+'/'+x.total+' câu đúng':'Chờ công bố điểm';
const grades=['Đúng','Sai','Bỏ trống'] as const;
function GradeReview({api,room,nav}:{api:Api;room:MyRoom;nav:React.ReactNode}){
 const certificate=useRef<HTMLDialogElement>(null);
 const subject=room.subject.replace(/^IC3 Spark Level/i,'IC3 Spark GS6 · Level');
 const score=published(room)?percent(room.correct!,room.total):null;
 const [review,setReview]=useState<Review>(),[index,jump]=useState(0);
 const [filter,select]=useState(''),[error,warn]=useState(false),[retry,reload]=useState(0);
 useEffect(()=>{
  if(!published(room))return;
  let active=true;
  api<Review>(path+'?review='+room.id).then(data=>{if(active){
   const wrong=data.questions.findIndex((q,i)=>data.answers[i]!=null&&data.answers[i]!==q.answer);
   jump(Math.max(0,wrong));setReview(data);
  }})
   .catch(()=>{if(active)warn(true)});
  return ()=>{active=false};
 },[api,room.id,room.released,room.submitted,room.joined,room.correct,retry]);
 const report=review?.report;
 const source=sourceName(room);
 const passed=report?.passed??(room.correct!=null&&Math.round(room.correct*1000/room.total)>=room.passScore);
 const ring=passed?'#16a368':'#e53945';
 const banner=<div className="grade-banner grade-summary">
  <div className="grade-meta">
   {nav}
   <h2>{subject.replace('GS6 · Level','GS6 Level')}</h2>
   {source!=='Toàn bộ môn học'&&<div>{source}</div>}
   <small>{date(room.starts)} – {date(room.ends)}</small>
  </div>
  <div className="grade-result" aria-live="polite">
   {score!==null&&<div className="grade-score"><div style={{background:`conic-gradient(${ring} ${score}%,${passed?'#cdeee0':'#ffd4d8'} 0)`}}><b>{score}%</b></div></div>}
   {report?<div>
    <div><strong>{report.points.toLocaleString('vi-VN')}</strong> / 1.000</div>
    <b data-pass={report.passed}>{report.passed?'✓ Đạt':'Chưa đạt'}</b>
    <small>Mức đạt {room.passScore} điểm</small>
   </div>:<b>{resultText(room)}</b>}
  </div>
  <div className="grade-award">
   {report?.passed&&<button aria-haspopup="dialog" onClick={()=>certificate.current?.showModal()}>
    <span aria-hidden="true"><img src="/assets/lumi-192.png" alt=""/>CHỨNG CHỈ<small>{report.name}</small></span>
    <b>Xem chứng chỉ</b>
   </button>}
   {!!state.home?.ui?.theme?.mascot&&<Companion/>}
  </div>
 </div>;
 if(score===null)return banner;
 if(error)return <>{banner}<p role="alert">Không tải được bài thi. <button onClick={()=>{warn(false);reload(v=>v+1)}}>Thử lại</button></p></>;
 if(!review)return <>{banner}<p role="status">Đang tải bài thi…</p></>;
 const marks=review.questions.map((q,i)=>review.answers[i]==null?'Bỏ trống':review.answers[i]===q.answer?'Đúng':'Sai');
 const visible=marks.map((_,i)=>i).filter(i=>!filter||filter===marks[i]);
 const at=visible.indexOf(index),q=review.questions[index];

 return <>
  {banner}
  {report?.passed&&<dialog className="grade-certificate" ref={certificate} aria-label="Chứng chỉ" onCancel={e=>e.stopPropagation()}>
   <div className="lr-panel"><Certificate room={room} name={report.name} points={report.points} correct={room.correct!}
    subject={subject} back={()=>certificate.current?.close()}/></div>
  </dialog>}
  <ExamReport compact room={room} report={review.report}/>
  {!q?<p>Chưa có câu hỏi để xem lại.</p>:
  <div className="er-review" data-study-track="ic3">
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
   <label className="grade-only">Chỉ xem câu sai
    <input type="checkbox" role="switch" checked={filter==='Sai'} disabled={!marks.includes('Sai')}
     onChange={e=>{select(e.target.checked?'Sai':'');if(e.target.checked&&marks[index]!=='Sai')jump(marks.indexOf('Sai'))}}/>
   </label>
  </section>
  <section className="er-panel exercise">
   <div className="er-bar">
    <h2 aria-live="polite">Câu {index+1} / {room.total} {binarySummary(q,review.answers[index],q.answer)??<span data-grade={marks[index]}>{marks[index]}</span>}</h2>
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
 </div>}</>
}

const examTime=new Intl.DateTimeFormat('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit'});
const examDay=new Intl.DateTimeFormat('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',day:'2-digit',month:'2-digit',year:'numeric'});

function Gradebook({api,rooms,close,onReview}:{onReview:ReviewTopic;api:Api;rooms:MyRoom[];close:()=>void}){
 const [testing,toggle]=useState(!!state.user?.pupilGrades);
 const [selected,pick]=useState(()=>rooms.find(published)?.id??rooms[0]?.id);
 const [subject,filter]=useState(''),[scope,apply]=useState('');
 const picker=useRef<HTMLDialogElement>(null);
 const showFilter=state.courses.length>1;
 const list=showFilter&&subject?rooms.filter(x=>x.subject===subject):rooms;
 const room=rooms.find(x=>x.id===selected)??rooms[0];
 const papers=rooms.filter(x=>published(x)&&(!showFilter||!scope||x.subject===scope));
 const at=papers.findIndex(x=>x.id===room?.id);
 const previous=at<0?papers[0]:papers[at+1],next=at>0?papers[at-1]:undefined;

 return <>
  <header className="er-bar er-panel grade-head">
   <h2><img src="/assets/lumi-192.png" alt="Lumi"/>Bảng điểm của em</h2>
   {state.user?.pupilGrades&&<nav aria-label="Loại kết quả" className="pupil-tabs">
    <button aria-pressed={testing} onClick={()=>toggle(true)}>Testing</button>
    <button aria-pressed={!testing} onClick={()=>toggle(false)}>Phòng thi</button>
   </nav>}
   {!testing&&room&&<button className="er-primary" aria-haspopup="dialog" onClick={()=>{filter(scope);picker.current?.showModal()}}>{icon('calendar')} Xem bài thi khác {icon('chevron')}</button>}
   <button onClick={close}>Đóng {icon('cross')}</button>
  </header>
  <dialog ref={picker} className="grade-picker" aria-label="Xem bài thi khác" onCancel={e=>e.stopPropagation()}>
   <div className="paper-head">
    <img src="/assets/exam-picker.webp" alt=""/>
    <div><h2>Xem bài thi khác</h2><p>Chọn một bài thi để xem kết quả.</p></div>
    <button type="button" aria-label="Đóng danh sách" onClick={()=>picker.current?.close()}>{icon('cross')}</button>
   </div>
   {showFilter&&<label className="paper-filter"><span>
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
     <path d="M3 7h9m6 0h3M3 17h3m6 0h9"/><circle cx="15" cy="7" r="3"/><circle cx="9" cy="17" r="3"/>
    </svg>Lọc theo môn học</span>
    <select value={subject} onChange={e=>filter(e.target.value)}>
     <option value="">Tất cả môn học</option>
     {[...new Set(rooms.map(x=>x.subject))].map(s=><option key={s}>{s}</option>)}
    </select>
   </label>}
   <div className="paper-labels" aria-hidden="true"><span>Bài thi</span><span>Thời gian thi</span><span>Kết quả</span></div>
   {list.map(x=>{
    const current=room?.id===x.id;
    const visible=published(x);
    const passed=visible&&Math.round(x.correct!*1000/x.total)>=x.passScore;
    return <button type="button" className="paper-item" key={x.id} aria-current={current} onClick={()=>{apply(subject);pick(x.id);picker.current?.close()}}>
     <span className="paper-name">{icon('clipboard')}<span>
      <b>{x.title}</b>{current&&<span className="paper-current">{icon('check')} Đang xem</span>}
      <small>{x.subject}</small><small>{sourceName(x)}</small>
     </span></span>
     <span className="paper-time">{icon('clock')}<span><b>{examTime.format(x.starts)}</b><small>{examDay.format(x.starts)}</small></span></span>
     <span className="paper-score">
      {visible&&<strong data-passed={passed}>{percent(x.correct!,x.total)}%</strong>}
      <small>{resultText(x)}</small>
     </span>
     {icon('right')}
    </button>
   })}
  </dialog>
  {testing?<PupilGrades onReview={(...args)=>{close();onReview(...args)}} api={api} first={state.user?.first||""} initial={state.course?.id}/>:!room?<p>Chưa có ca thi nào kết thúc.</p>:
   <GradeReview key={room.id} api={api} room={room} nav={<div className="grade-arrows">
    <button aria-label="Bài thi trước" disabled={!previous} onClick={()=>pick(previous.id)}>{icon('left')}</button>
    <strong>{room.title}</strong>
    <button aria-label="Bài thi tiếp" disabled={!next} onClick={()=>next&&pick(next.id)}>{icon('right')}</button>
   </div>}/>}
 </>
}
export function GradebookLink(){
 if(!state.user?.examRooms||state.user.role!=='user')return null;
 return <button onClick={()=>window.dispatchEvent(new Event('lumi-exams'))}>{icon('clipboard')} Bảng điểm</button>
}
const date=(n:number)=>new Date(n).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit',year:'numeric'});
const initialTime=()=>new Date(Date.now()+7*3600000+6*60000).toISOString().slice(0,16);
export function ExamStudent({api,user,onReview}:{api:Api;user:User;onReview:ReviewTopic}){
 const [paper,set]=useState<Paper>(),[index,jump]=useState(0),[error,warn]=useState(''),[saving,mark]=useState(false);
 const [resultRoom,showResult]=useState<number>();
 const [list,browse]=useState<MyRoom[]>();
 const modal=useRef<HTMLDialogElement>(null);
 const [stage,changeStage]=useState<'work'|'review'|'revise'>('work');
 const position=useRef<number|'review'>(1);
 useLayoutEffect(()=>{position.current=stage==='review'?'review':index+1},[index,stage]);
 const current=useRef<Paper|undefined>(undefined),offset=useRef(0),owner=useRef({}),pending=useRef(false),generation=useRef(0);
 const r=paper?.room;
 const live=r?.phase==='live';
 const playing=live&&!paper?.submitted;
 const waiting=r?.phase==='scheduled'||r?.phase==='wait';
 const holding=live&&!!paper?.submitted;
 const mandatory=waiting||live;
 const visible=!!list||!!r&&(mandatory||resultRoom===r.id);
 // Send only the server's remaining time. Early submission still belongs to the live room.
 useLayoutEffect(()=>{
  if(!paper)return;
  const bridge=(window as Window & {chrome?:{webview?:{postMessage:(message:string)=>void}}}).chrome?.webview;
  bridge?.postMessage('exam:'+(live&&r?Math.max(0,r.ends-paper.now):0));
 },[paper?.now,live,r]);
 async function poll(){
  if(pending.current)return;
  const seq=++generation.current;
  const prev=current.current;
  try{
   const next=await api<Paper>(path+'?loaded='+(prev?.questions?prev.room?.id:0)+(prev?.questions&&!prev.submitted?'&current='+position.current:''));
   if(seq!==generation.current)return;
   if(next.room&&next.room.phase!=='end')browse(undefined);
   if(next.room?.id!==prev?.room?.id){jump(0);changeStage('work');owner.current={};showResult(undefined)}
   else if(prev?.room?.phase==='live'&&next.room?.phase==='end')showResult(prev.room.id);
   else if(next.room?.phase==='live'&&!next.submitted)next.questions=prev?.questions??next.questions;
   if(prev?.version!==next.version)owner.current={};
   offset.current=next.now-Date.now();current.current=next;set(next);
   warn(old=>old.startsWith('Mất kết nối')?'':old);
  }catch{if(seq===generation.current)warn('Mất kết nối. Đang kết nối lại…')}
 }
 useEffect(()=>{
  if(!user.examRooms||user.role!=='user')return;
  let stopped=false,timer:number,running=false;
  const idle=()=>!current.current?.room || current.current.room.phase==='end';
  async function loop(){
   if(stopped||running||(document.hidden&&idle()))return;
   running=true;
   try{await poll()}finally{running=false}
   if(stopped)return;
   const room=current.current?.room;
   const deadline=room?.phase==='wait'||room?.phase==='scheduled'?room.starts:room?.phase==='live'?room.ends:0;
   timer=window.setTimeout(loop,deadline?Math.max(250,Math.min(2000,deadline-Date.now()-offset.current)):idle()&&current.current?15000:2000);
  }
  const open=async()=>{
   try{const items=await api<MyRoom[]>(path+'?list=1');if(!stopped)browse(items.filter(x=>x.phase==='end'))}
   catch(e){window.alert(String(e))}
  };
  function visibility(){
   if(document.hidden&&!idle())return;
   clearTimeout(timer);
   if(!document.hidden)void loop();
  }
  document.addEventListener('visibilitychange',visibility);
  window.addEventListener('lumi-exams',open);
  loop();
  return()=>{stopped=true;generation.current++;clearTimeout(timer);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('lumi-exams',open)};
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
  if(!mandatory||!el||!document.fullscreenEnabled)return;
  // Keep gesture retries available through the wait for collection.
  let requesting=false;
  function cleanup(){
   document.removeEventListener('visibilitychange',enter);
   el?.removeEventListener('pointerup',touch,true);
   el?.removeEventListener('pointerdown',pointer,true);
   el?.removeEventListener('click',enter,true);
  }
  function pointer(e:PointerEvent){if(e.pointerType==='mouse')enter()}
  function touch(e:PointerEvent){if(e.pointerType!=='mouse')enter()}
  function enter(){
   if(document.hidden||requesting||document.fullscreenElement===document.documentElement)return;
   requesting=true;
   void document.documentElement.requestFullscreen({navigationUI:'hide'}).catch(()=>{}).finally(()=>{requesting=false});
  }
  document.addEventListener('visibilitychange',enter);
  el.addEventListener('pointerup',touch,true);
  el.addEventListener('pointerdown',pointer,true);
  el.addEventListener('click',enter,true);
  enter();
  return cleanup;
 },[mandatory,r?.id,playing,holding]);
 useLayoutEffect(()=>{
  if(!visible)return;
  modal.current?.scrollTo(0,0);
  if(playing)modal.current?.querySelector<HTMLElement>('.exercise h2')?.focus({preventScroll:true});
 },[visible,playing,holding,index,r?.id,stage]);
 useLayoutEffect(()=>{
  if(!live||!r)return;
  const dialog=modal.current;
  if(!dialog)return;
  const events=['keydown','keypress','keyup','beforeinput','copy','cut','paste'] as const;
  function blockExamKey(e:Event){
   if(!dialog?.open)return;
   e.preventDefault();
   e.stopImmediatePropagation();
   if(e.type!=='keydown'||!(e instanceof KeyboardEvent)||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.repeat)return;
   if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    // Follow the same bounds and missing-question order as the visible controls.
    dialog.querySelector<HTMLButtonElement>(`.er-paper button[data-nav="${e.key}"]:enabled`)?.click();
   }
  }
  for(const name of events)window.addEventListener(name,blockExamKey,true);
  // Keyboard Lock requires fullscreen and browser permission. Keep the event
  // handlers active even when the browser declines or lacks this API.
  const keyboard=(navigator as Navigator & {keyboard?:{lock():Promise<void>;unlock():void}}).keyboard;
  function syncKeyboard(){
   if(!keyboard?.lock)return;
   if(dialog?.open&&document.fullscreenElement===document.documentElement){
    void keyboard.lock().catch(()=>{});
   }else keyboard.unlock();
  }
  document.addEventListener('fullscreenchange',syncKeyboard);
  syncKeyboard();
  return()=>{
   document.removeEventListener('fullscreenchange',syncKeyboard);
   keyboard?.unlock?.();
   for(const name of events)window.removeEventListener(name,blockExamKey,true);
  };
 },[live,r?.id]);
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
  <Gradebook onReview={onReview} api={api} rooms={list} close={()=>browse(undefined)}/>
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
 const missing=answers.flatMap((v,i)=>v===null?[i]:[]);
 const nextMissing=missing.find(i=>i>index)??missing[0];
 const revisit=stage==='revise'&&missing.some(i=>i!==index);
 const last=index===r.total-1;
 function revise(i:number){jump(i);changeStage('revise')}
 const status=!playing&&(mandatory||!paper.report);
 return <dialog ref={modal} className="er er-student" data-exam={playing?'testing':mandatory?'waiting':'result'} data-status-screen={status||undefined} onCancel={e=>e.preventDefault()} onKeyDown={e=>e.stopPropagation()}>
  {status&&<div className="exam-status-bar">
   <img src="/assets/lumi-192.png" alt=""/><b>Lumi</b><span>Phòng thi</span>
   <strong><img src="/assets/opt-hv-avatar-original-f6db7f5876d2.webp" alt=""/>{user.last} {user.first}</strong>
  </div>}
  {error&&<p role="alert">{error}</p>}
  {playing&&q?<div key={r.id}>
   <div className="er-test-head er-bar">
    <h2>{r.subject}</h2>
    <small>Giáo viên có thể xem tiến độ làm bài</small>
    <div className="er-time">{icon('clock')}<span>Thời gian còn lại</span><Clock until={r.ends} offset={offset.current}/></div>
   </div>
   {stage==='review'?<section className="er-check">
    <div className="er-notice" data-complete={!missing.length} role="status">
     <h2>{missing.length?'Em còn '+missing.length+' câu chưa làm':'Em đã trả lời đủ '+r.total+' câu'}</h2>
     <p>{missing.length?'Chọn ô màu cam để làm tiếp. Bài của em vẫn chưa được nộp.':'Chọn từng câu để xem lại. Sau khi nộp, em sẽ không sửa được đáp án.'}</p>
    </div>
    <div className="er-bar"><h2>Kiểm tra trước khi nộp</h2><b>{paper.answered} đã làm · {missing.length} còn trống</b></div>
    <div className="er-summary">{answers.map((v,i)=>{
     const item=paper.questions![i];
     const label=v===null?'Chưa làm':item.interaction||hasDeviceChoices(item)?'✓ Đã làm':'✓ Chọn '+String.fromCharCode(65+v);
     return <button key={i} data-filled={v!==null} onClick={()=>revise(i)}><b>Câu {i+1}</b><small>{label}</small></button>
    })}</div>
    <footer className="er-bar er-footer">
     <button onClick={()=>revise(index)}>← Trở lại bài thi</button>
     {missing.length?<button className="er-primary" onClick={()=>revise(missing[0])}>Làm tiếp câu {missing[0]+1} →</button>:
      <button className="er-primary" disabled={saving} onClick={()=>write('submit')}>Kết thúc bài thi</button>}
    </footer>
   </section>:<>
    <nav className="er-nav" aria-label="Danh sách câu hỏi">
     <div className="er-bar"><h2>Danh sách câu hỏi</h2>
      <div className="er-legend"><span>Đã làm</span><span>Chưa làm</span><span>Đang xem</span></div>
     </div>
     <div className="er-numbers">{answers.map((v,i)=><button key={i} aria-label={'Câu '+(i+1)+(v===null?' chưa làm':' đã làm')} data-filled={v!==null} aria-current={i===index?'step':undefined} onClick={()=>jump(i)}>{i+1}</button>)}</div>
    </nav>
    <div className="er-paper" data-study-track="ic3">
     <section className="er-panel exercise" key={q.id}>
      <header><b>Câu {index+1} / {r.total}</b></header>
      <h2 tabIndex={-1}>{isDevicePuzzle(q)?'Kéo thẻ định nghĩa vào ô phù hợp hoặc chạm vào thẻ rồi chọn ô để ghép.':q.body}</h2>
      {choices(q,answers[index],null,'',saving,v=>write('answer',v),owner.current)}
      <footer className="er-bar er-footer">
       <div><button data-nav="ArrowLeft" disabled={!index} onClick={()=>jump(index-1)}>← Câu trước</button>
        {(!last||revisit)&&<button data-nav="ArrowRight" onClick={()=>jump(revisit?nextMissing:index+1)}>{revisit?'Câu còn thiếu':'Câu tiếp'} →</button>}</div>
       {(last||stage==='revise')&&<button className="er-primary" disabled={saving} onClick={()=>changeStage('review')}>{icon('clipboard')}{last?'Nộp bài':'Kiểm tra lại'}</button>}
      </footer>
     </section>
    </div>
   </>}
  </div>:!mandatory&&paper.report?<ExamReport key={r.id} room={r} report={paper.report} close={()=>showResult(undefined)}/>:playing?
   <p role="status">Đang tải đề thi…</p>:
   <ExamStatus room={r} paper={paper} offset={offset.current} close={()=>showResult(undefined)}/>}
 </dialog>
}
function ExamStatus({room:r,paper,offset,close}:{room:Room;paper:Paper;offset:number;close:()=>void}){
 const waiting=r.phase==='scheduled'||r.phase==='wait';
 const submitted=r.phase==='live'&&!!paper.submitted;
 const ended=r.phase==='end';
 const title=waiting?'Đang chờ vào thi':submitted?'Đã nộp bài thành công!':
   paper.absent?'Vắng mặt':'Ca thi đã kết thúc';
 const result=paper.correct!=null&&r.released?paper.correct+'/'+r.total+' câu đúng · '+percent(paper.correct,r.total)+'%':null;
 return <section className="exam-status" data-stage={waiting?'before':submitted?'sent':'ended'}>
  <div className="exam-status-main">
   <img alt="" src="/assets/exam-ready.webp"/>
   <div className="exam-status-info">
    <div>Ca thi · <b>{r.title}</b><small>{r.subject} · Testing · {sourceName(r)}{waiting&&' · '+r.total+' câu'}</small></div>
    <h2 role="status"><span>{icon(waiting?'clock':submitted?'check':'flag')}</span>{title}</h2>
    {!waiting&&!paper.absent&&<div className="exam-status-count">
     <strong>{icon('clipboard')} Đã trả lời {paper.answered}/{r.total} câu</strong>
     <progress aria-label="Số câu đã trả lời" value={paper.answered} max={r.total}/>
    </div>}
    {waiting&&<strong>{date(r.starts)} · {(r.ends-r.starts)/60000} phút</strong>}
    {(waiting||submitted)&&<div className="exam-status-time">
     {icon('clock')}<b>{waiting?'Ca thi bắt đầu sau':'Thời gian còn lại của ca thi'}</b>
     <Clock until={waiting?r.starts:r.ends} offset={offset}/>
    </div>}
    {waiting&&<strong>Em đã vào phòng. Đề sẽ tự mở khi đến giờ.</strong>}
    {submitted&&<strong>Em hãy chờ giáo viên thu bài nhé!</strong>}
    {ended&&!paper.absent&&<strong>{result??'Chờ công bố điểm'}</strong>}
   </div>
  </div>
  <footer>
   {icon(submitted?'locked':waiting?'monitor':'clipboard')}
   {submitted?<div><b>Bàn phím đang khóa.</b> Em hãy giữ chế độ toàn màn hình đến khi giáo viên thu bài hoặc hết giờ.</div>:
    waiting?<div><b>Phòng thi bắt buộc · Dùng chuột hoặc màn hình cảm ứng để làm bài.</b> Giáo viên thấy tiến độ, số câu em đang xem và nhận thông báo nếu em chuyển tab, thu nhỏ trình duyệt hoặc thoát toàn màn hình.</div>:
    <><div>Xem lại điểm trong <strong>Menu tài khoản → Bảng điểm</strong>.</div><button className="er-primary" onClick={close}>Đóng</button></>}
  </footer>
 </section>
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
 const courses=state.adminData?.courses.filter(c=>c.active&&c.total&&state.adminData?.majors.some(m=>m.id===c.major&&m.active))??[];
 const [course,choose]=useState(courses[0]?.id);
 const [roster,set]=useState<Roster>();
 const [selected,pick]=useState<number[]>([]);
 const [busy,lock]=useState(false),[error,warn]=useState('');
 const [step,move]=useState(0),[page,go]=useState(0),[term,search]=useState('');
 const [title,setTitle]=useState('');
 const {reset,total,available,validTotal,plan,controls,preview,mode}=useExamPlan(roster);
 const [start,changeStart]=useState(initialTime),[minutes,duration]=useState('45');
 const [threshold,setThreshold]=useState('700');
 const [retry,reload]=useState(0);
 const heading=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{
  let ignore=false;
  set(undefined);pick([]);warn('');reset();search('');go(0);
  if(course)api<Roster>(admin+'?course='+course).then(r=>{
   if(!ignore){set(r);reset(r.lessons[0]?.total)}
  }).catch(e=>{if(!ignore)warn(String(e))});
  return()=>{ignore=true};
 },[course,retry]);
 useEffect(()=>{heading.current?.focus({preventScroll:true})},[step]);
 const subject=courses.find(c=>c.id===course);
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
  ['grid','Đề thi',available?sourceName({lesson:0,plan})+' · '+mode+' · '+(validTotal?total+' / '+available+' câu':'Chọn số câu'):''],
  ['calendar','Ngày thi',shortDay(start)],
  ['clock','Giờ thi',end&&start.slice(11)+' – '+end.slice(11)+(end.slice(0,10)!==start.slice(0,10)?' (hôm sau)':'')],
  ['history','Thời lượng',minutes&&minutes+' phút'],
  ['check','Điểm đạt',threshold&&threshold+' / 1.000']
 ];
 function navigate(next:number){
  warn('');go(0);move(next);
 }
 async function advance(){
  if(busy||!subject||!validTotal||!title.trim()||!validTime)return;
  if(starts<Date.now()-59999||starts>Date.now()+366*86400000){
   navigate(0);warn('Chọn giờ bắt đầu từ hiện tại đến 366 ngày tới theo giờ Việt Nam.');return;
  }
  if(step===0){navigate(1);return}
  if(!selected.length)return;
  if(step===1){navigate(2);return}
  lock(true);warn('');
  try{
   const result=await api<{id:number}>(admin,'POST',{action:'create',course,...plan,total,title:title.trim(),students:selected,starts,minutes:Number(minutes),passScore:Number(threshold)});
   close(result.id);
  }catch(e){warn(String(e));lock(false)}
 }
 return <form className="exam-wizard" aria-label="Tạo ca Testing" onSubmit={e=>{e.preventDefault();e.stopPropagation();void advance()}}>
  <ol className="ew-steps">{scheduleSteps.map((label,i)=>
   <li key={label} data-past={step>i} aria-current={step===i?'step':undefined}><span>{step>i?icon('check'):i+1}</span>{label}</li>
  )}</ol>
  <div className="ew-body" data-planning={step===0}>
   <div className="ew-left">
    <h2 ref={heading} tabIndex={-1}>{step===2?'Xác nhận lịch thi':scheduleSteps[step]}</h2>
    {step===0?<div className="ew-fields">
     <label>Tên ca thi<input required name="title" maxLength={120} value={title} onChange={e=>setTitle(e.target.value)} placeholder="Ví dụ: Testing tuần 12 · Lớp 4A"/></label>
     <label>Môn học<select value={course} onChange={e=>choose(+e.target.value)}>{courses.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
     {roster&&controls}
     <div className="ep-schedule">
     <label>Bắt đầu (giờ Việt Nam)<input type="datetime-local" required value={start} onChange={e=>changeStart(e.target.value)}/></label>
     <label>Thời lượng (phút)<input type="number" min="1" max="180" required value={minutes} onChange={e=>duration(e.target.value)}/></label>
     <label>Điểm đạt (thang 1.000)<input type="number" name="passScore" min="1" max="1000" required value={threshold} onChange={e=>setThreshold(e.target.value)}/></label>
     </div>
     {!courses.length?<p>Chưa có môn học đang mở có câu hỏi.</p>:!roster?error?<button type="button" onClick={()=>reload(n=>n+1)}>Tải lại</button>:<p>Đang tải dữ liệu…</p>:null}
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
    {step===0?preview:<dl>{summary.map(([symbol,label,value])=><div key={label}><dt>{icon(symbol!)}{label}</dt><dd>{value||'—'}</dd></div>)}</dl>}
   </section>
  </div>
  {error&&<p role="alert">{error}</p>}
  <footer><button type="button" disabled={busy} onClick={()=>step?navigate(step-1):close()}>{icon('left')} Quay lại</button>
   <button type="submit" disabled={!subject||!validTotal||!title.trim()||!validTime||(step>0&&!selected.length)||busy}>{busy?'Đang lưu…':step===2?'Lưu lịch thi':'Tiếp tục'}{icon(step===2?'calendar':'right')}</button></footer>
 </form>
}

export function ExamAdmin({api,initialCreate=false}:{api:Api;initialCreate?:boolean}){
 const [data,set]=useState<Monitor>(),[id,choose]=useState(0),[creating,create]=useState(initialCreate);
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
    <p>Điểm đạt {r.passScore}/1.000</p>
    <b>{r.subject} · Testing · {sourceName(r)} · {r.total} câu</b><p>{date(r.starts)} – {date(r.ends)}</p></div>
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
      {end?<><span>{scored?<>{Math.round(s.correct*1000/r.total)}/1.000<br/><small>{s.correct}/{r.total} câu · {Math.round(s.correct*1000/r.total)>=r.passScore?'Đạt':'Chưa đạt'}</small></>:'—'}</span>
       <span>{scored?<><progress aria-label="Tỷ lệ đúng" max={r.total} value={s.correct}/> {percent(s.correct,r.total)}%</>:'—'}</span></>:
       <span><progress aria-label="Tiến độ" max={r.total} value={s.answered}/> {s.answered}/{r.total}
        {live&&s.filled&&<details className="er-seat-progress">
         <summary>{s.current==='review'?'Đang rà soát':s.current?'Đang xem câu '+s.current:'Chi tiết tiến độ'}</summary>
         <small>{r.total-s.answered} câu chưa làm</small>
         <span>{s.filled.map((done,i)=><span key={i} data-filled={done} aria-current={s.current===i+1?'step':undefined}
          aria-label={'Câu '+(i+1)+(done?' đã làm':' chưa làm')}>{i+1}</span>)}</span>
        </details>}
       </span>}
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
