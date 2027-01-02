import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import type {Api} from './studio-model';
import {Insights,type ReviewTopic} from './learning-insights';
import {fmtPercent,icon,state} from './shared';

type Score={lesson:number;correct:number;total:number;blank:number;ended:number};
type Course={effective:string|null;mode:'auto'|'manual'|null;id:number;name:string;room:string|null;lessons:number[];scores:Score[];average:number|null;auto:string|null;
 review:{grade:string|null;comment:string;stamp:number;author:string|null}|null};
const percent=(s:Score)=>100*s.correct/s.total;
const date=(stamp:number)=>new Date(stamp).toLocaleDateString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'});

function Medal({grade}:{grade:string|null}){
 return <div className="pg-award" data-grade={grade??undefined} aria-hidden="true">
 <svg width="100%" viewBox="0 0 112 123"><defs><linearGradient id="lp-medal" x2=".4" y2="1"><stop stopColor="#fff"/><stop offset=".57" stopColor="var(--grade-bg)"/><stop offset="1" stopColor="var(--grade-rim)"/></linearGradient></defs>
<path d="M29 65 12 118l21-7 13 12 13-47m24-11 17 53-21-7-13 12-13-47" fill="#1859ce"/><path d="M34 75 23 111l10-4 12-30m33-2 11 36-10-4-12-30" fill="#479bff"/>
<circle cx="56" cy="49" r="47" fill="url(#lp-medal)" stroke="var(--grade-rim)" strokeWidth="2"/><circle cx="56" cy="48" r="39" fill="var(--grade-bg)" stroke="#fff" strokeWidth="4"/><circle cx="56" cy="48" r="36" fill="url(#lp-medal)" stroke="var(--grade-rim)" strokeWidth="2"/>
<path fill="#fff" d="m19 6 3 10 10 3-10 3-3 10-3-10-10-3 10-3zm75 48 2 6 7 2-7 2-2 7-2-7-7-2 7-2z"/></svg>
 {grade&&<b>{grade}</b>}</div>
}
function Mascot(){
 return <svg className="pg-mascot" viewBox="0 0 300 178" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">
<defs><linearGradient id="lp-orange" x2="0" y2="1"><stop stopColor="#ffd378"/><stop offset="1" stopColor="#fa9134"/></linearGradient><linearGradient id="lp-blue" x2=".3" y2="1"><stop stopColor="#4ebcff"/><stop offset="1" stopColor="#1760dd"/></linearGradient></defs>
<path d="M0 178q18-44 57-28 2-36 42-30 13-45 76-17 63-36 79-9 21-27 46-27v111" fill="#fff" opacity=".55"/>
<path d="m61 27 5 13 13 4-13 4-5 14-4-14-13-4 13-4m203-20 3 8 8 3-8 3-3 9-3-9-9-3 9-3" fill="#ffba24"/>
<g transform="translate(9 1) rotate(-5 164 96)" strokeLinejoin="round">
<path d="M113 176q-3-56 48-62 57 0 59 62" fill="#3688ea" stroke="#1553b5" strokeWidth="3"/>
<path d="M102 79Q89 13 159 13t65 68" stroke="#15418c" strokeWidth="15" fill="none"/><path d="M102 79Q89 9 159 9t65 68" stroke="#459dfc" strokeWidth="7" fill="none"/>
<path fill="url(#lp-orange)" stroke="#cb671c" strokeWidth="2.6" d="M104 62q-4-29 2-43 23 3 37 18 15-4 32 0 13-14 38-18 5 21 0 44 16 14 10 41-8 33-63 34-56 0-65-32-6-26 9-44z"/>
<path d="m112 31 21 11-20 13zm93 0-21 11 20 13z" fill="#f78e7a"/>
<path stroke="#d97324" strokeLinecap="round" strokeWidth="7" d="m143 40 4 9m13-10v12m16-11-4 9"/>
<path fill="#fff4dd" d="M100 97q19 6 38-7l22-22 23 22q17 13 36 7-4 39-59 39-57-1-60-39"/>
<g stroke="#1455b0" strokeWidth="3" fill="url(#lp-blue)"><rect x="84" y="68" width="21" height="42" rx="10"/><rect x="215" y="68" width="21" height="42" rx="10"/></g>
<g stroke="#133e7b" strokeWidth="4" fill="#fff" fillOpacity=".25"><circle cx="132" cy="81" r="22"/><circle cx="188" cy="81" r="22"/><path d="M154 80q6-5 12 0" fill="none"/></g>
<g fill="#382744"><ellipse cx="135" cy="82" rx="7" ry="10"/><ellipse cx="185" cy="82" rx="7" ry="10"/></g><g fill="white"><circle cx="137" cy="78" r="3"/><circle cx="187" cy="78" r="3"/></g>
<path d="M154 95q6-3 12 0l-6 6z" fill="#a35547"/><path d="M149 104q11 7 22 0-10 22-22 0" fill="#ef785e" stroke="#733e37" strokeWidth="2"/>
<path fill="#fff2c9" stroke="#d9a25c" strokeWidth="2" d="M94 124q33-7 65 10 35-16 66-10l-4 34-61 15-63-15z"/>
<path d="M87 129q42-4 72 10 36-14 73-9l-5 45-66 6-69-8z" fill="url(#lp-blue)" stroke="#1c59c7" strokeWidth="3"/><path d="m160 140 1 39" stroke="#b3e1ff" strokeWidth="3"/>
<path d="m197 143 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" fill="#ffdb5c"/>
<g fill="#ffe3b2" stroke="#d48134" strokeWidth="2"><ellipse cx="95" cy="152" rx="14" ry="11"/><ellipse cx="227" cy="152" rx="14" ry="11"/></g></g>
<g strokeWidth="5" fill="#fff7dd"><rect x="235" y="159" width="64" height="15" rx="5" stroke="#7451dc"/><rect x="229" y="144" width="63" height="13" rx="5" stroke="#f5a924"/><rect x="240" y="128" width="56" height="14" rx="5" stroke="#2196e7"/></g></svg>
}
function Lesson({lesson,s}:{lesson:number;s?:Score}){
 const title=<><span className="pg-idx">{lesson}</span><span className="pg-result">Bài {lesson}<small>{!s&&icon('clock')}{s?s.correct+'/'+s.total+' câu đúng':'Chưa nộp'}</small></span></>;
 if(!s)return <div className="pg-row pg-lesson">{title}<em/><strong>—</strong></div>;
 const n=percent(s);
 return <details className="pg-lesson">
  <summary className={n>=90?'pg-row pass':'pg-row'}>{title}<em><i style={{width:n+'%'}}/></em><strong>{fmtPercent(n)}</strong><span className="arr">⌄</span></summary>
  <div className="pg-detail"><b>Nộp ngày {date(s.ended)}</b><br/>Đúng {s.correct} câu · Sai {s.total-s.correct-s.blank} câu · Bỏ trống {s.blank} câu</div>
 </details>
}
function Report({c,first,api,onReview,picker}:{c:Course;first:string;api:Api;onReview?:ReviewTopic;picker:React.ReactNode}){
 const {review,scores,average}=c;
 const admin=state.user?.role==='admin';
 const grade=!admin&&c.effective==='D'?null:c.effective;
 const best=scores.reduce<Score|undefined>((a,b)=>!a||percent(b)>percent(a)?b:a,undefined);
 const lessons=[...new Set([...c.lessons,...scores.map(s=>s.lesson)])].sort((a,b)=>a-b);
 return <>
  {!onReview&&picker}
  <div className="pg-hero">
<<<<<<< HEAD
   <Medal grade={grade}/>
   <div>{onReview&&picker}<h2>{first||'Em'}{grade&&' · Xếp loại '+grade}</h2>
=======
   {grade&&<Medal grade={grade}/>}
   <div className="pg-overview"><div className="pg-identity">{onReview&&picker}<h2>{first||'Em'} · Xếp loại {grade}</h2></div>
>>>>>>> 451b06f8cc8206b391c1fc5e39404f98a3a37900
    {!onReview&&<p>Em đã nộp {scores.length} trong {lessons.length} bài Testing.</p>}
    <div className="pg-numbers">
     {onReview&&<div>{icon('clipboard')}<b>{scores.length}/{lessons.length}</b><small>Bài Testing đã nộp</small>
      <progress aria-label="Số bài Testing đã nộp" value={scores.length} max={lessons.length||1}/></div>}
<<<<<<< HEAD
     <div><b>{average===null?'—':fmtPercent(average)}</b><small>Điểm trung bình</small></div>
     <div><b>{best?fmtPercent(percent(best)):'—'}</b><small>Bài tốt nhất {best&&'· Bài '+best.lesson}</small></div>
=======
     <div>{onReview&&icon('chart')}<b>{average===null?'—':pct(Math.ceil(average))}</b><small>Điểm trung bình</small></div>
     <div>{onReview&&icon('trophy')}<b>{best?pct(percent(best)):'—'}</b><small>Bài tốt nhất {best&&'· Bài '+best.lesson}</small></div>
>>>>>>> 451b06f8cc8206b391c1fc5e39404f98a3a37900
    </div>
   </div>{onReview?<img className="pg-reader" src="/assets/grades-reader.webp" alt=""/>:<Mascot/>}
  </div>
  <div className="pg-panels">
   <section className="pg-panel">
    <div className="pg-flex pg-between"><h2>{icon('clipboard')}Điểm từng bài</h2><small>Lần nộp gần nhất</small></div>
    {lessons.map(n=><Lesson key={n} lesson={n} s={scores.find(s=>s.lesson===n)}/>)}
    <div className="pg-foot">{onReview&&<span aria-hidden="true">i</span>}Điểm trung bình chỉ tính các bài Testing em đã nộp.</div>
   </section>
   <div className="pg-side">
   {onReview&&<Insights api={api} course={c.id} revision={scores.map(s=>s.ended).join(',')} onReview={onReview}/>}
   <aside className="pg-panel"><h2>{onReview&&icon('chat')}Giáo viên nhận xét</h2>
    {review?.comment?<><div className="pg-teacher"><span className="pg-avatar">✎</span><div><b>{review.author||'Giáo viên'}</b><small>Ngày {date(review.stamp)}</small></div></div>
     <div className="pg-letter">{review.comment}</div></>:<p className="pg-teacher">Thầy cô chưa có nhận xét.</p>}
    <div className={onReview?'pg-comment-meta':undefined}>{grade&&<p>{c.mode==='manual'?'Giáo viên xếp loại '+grade+'.':!c.auto?'Em được xếp loại B cho đến khi nộp bài Testing đầu tiên.':'Xếp loại tự động theo điểm Testing.'}</p>}
    <details className="pg-scale"><summary>Thang xếp loại<span className="arr">⌄</span></summary>
     <p><b data-grade="S">S</b>Đúng mọi câu ở tất cả các bài Testing</p>
     <p><b data-grade="A">A</b>Từ 80% khi chưa đạt S</p><p><b data-grade="B">B</b>Từ 60% đến dưới 80%</p><p><b data-grade="C">C</b>Dưới 60%</p>{admin&&<p><b data-grade="D">D</b>Do giáo viên chọn thủ công</p>}
     <small>Hệ thống dùng lần nộp gần nhất của từng bài, trước khi làm tròn. Giáo viên có thể điều chỉnh xếp loại.</small>
    </details></div>
   </aside>
   </div>
  </div>
 </>
}

export function PersonalGrades({api,first,initial,close}:{api:Api;first:string;initial?:number;close:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null);
 useLayoutEffect(()=>{
  const el=dialog.current!;
  el.showModal();
  return ()=>el.close();
 },[]);
 return <dialog className="er er-student er-grades" ref={dialog} aria-label="Bảng điểm cá nhân"
   onCancel={e=>{e.preventDefault();close()}}>
  <header className="er-bar er-panel grade-head">
   <h2><img src="/assets/lumi-192.png" alt="Lumi"/>Bảng điểm cá nhân</h2>
   <button onClick={close}>Đóng {icon('cross')}</button>
  </header>
  <PupilGrades api={api} first={first} initial={initial}/>
 </dialog>
}

export function PupilGrades({api,first,initial,onReview}:{api:Api;first:string;initial?:number;onReview?:ReviewTopic}){
 const [courses,set]=useState<Course[]>(),[selected,choose]=useState(initial),[problem,warn]=useState(false);
 useEffect(()=>{
  let active=true,loading=false;
  async function refresh(){
   if(loading||document.hidden)return;
   loading=true;
   try{
    const res=await api<{courses:Course[]}>('/my-testing-grades');
    if(active){set(res.courses);warn(false)}
   }catch{if(active)warn(true)}finally{loading=false}
  }
  void refresh();
  const timer=window.setInterval(refresh,20000);
  document.addEventListener('visibilitychange',refresh);
  return ()=>{active=false;clearInterval(timer);document.removeEventListener('visibilitychange',refresh)};
 },[api]);
 const c=courses?.find(x=>x.id===selected)??courses?.[0];
 return <div id="lumi-pupil" className={onReview?'pg-student':undefined}>
  {problem&&<p role="alert">Chưa cập nhật được điểm. Lumi sẽ tự thử lại.</p>}
  {!c?<p role="status">{courses?'Em chưa được cấp môn IC3 Spark.':!problem&&'Đang tải bảng điểm…'}</p>:<>
   <Report key={c.id} api={api} onReview={onReview} c={c} first={first} picker={<div className="pg-course">{courses&&courses.length>1?<select aria-label="Môn học" value={c.id} onChange={e=>choose(Number(e.target.value))}>
    {courses.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select>:c.name}{c.room&&' · Lớp '+c.room}</div>}/>
  </>}
 </div>
}
