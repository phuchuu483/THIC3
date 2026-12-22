import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {MemberAvatar} from './frames';
import {state} from './shared';

export type HonorConfig={enabled:boolean;period:'week'|'month';metric:'best'|'total';seconds:number;limit:number;days:number;interval:number};
type Result=Pick<HonorConfig,'period'|'metric'|'seconds'>&{
 start?:number;end?:number;winners:{id:number;name:string;points:number}[];
};
const date=new Intl.DateTimeFormat('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',day:'2-digit',month:'2-digit',year:'numeric'});

export function HonorPopup({result:r,course,close}:{result:Result;course:string;close:()=>void}){
 const ref=useRef<HTMLDialogElement>(null);
 const [seconds,set]=useState(r.seconds);
 useEffect(()=>{
  const el=ref.current!;
  el.showModal();
  const timer=setInterval(()=>{if(!document.hidden)set(n=>Math.max(0,n-1))},1000);
  return ()=>{clearInterval(timer);el.close()};
 },[]);
 useEffect(()=>{if(!seconds)close()},[seconds,close]);
 return createPortal(<dialog ref={ref} className="honor-popup" aria-labelledby="honor-title"
  onCancel={close} onClick={e=>{if(e.target===ref.current)close()}}>
  <div className="honor-stage">
   <button type="button" className="honor-close" aria-label="Đóng vinh danh" onClick={close}>✕</button>
   <span aria-hidden="true">✦ 🏆 ✦</span>
   <h2 id="honor-title">Vinh danh {r.period==='week'?'tuần':'tháng'}</h2>
   <b>{course}</b>
   <small>{r.start&&r.end?date.format(r.start)+' – '+date.format(r.end-1):'Bản xem trước · Dữ liệu mẫu'}</small>
  </div>
  <div className="honor-body">
   <strong>{r.metric==='best'?'Bài làm cao điểm nhất':'Tổng điểm cao nhất'} · {r.winners[0].points.toLocaleString('vi-VN')} điểm</strong>
   <div className="honor-names">{r.winners.map(w=><div key={w.id}>
    <MemberAvatar owner={w.id}/><b>{w.name}{w.id===state.user?.id?' (Bạn)':''}</b><span aria-label="Hạng nhất">🥇</span>
   </div>)}</div>
   <button type="button" onClick={close}>Tiếp tục học</button>
   <small>Tự đóng sau {seconds} giây</small>
  </div>
 </dialog>,document.body);
}

export function CourseHonor({id,name}:{id:number;name:string}){
 const [result,show]=useState<Result>();
 useEffect(()=>{
  let disposed=false,requested=false;
  const controller=new AbortController();
  const check=async()=>{
   if(disposed||requested||document.hidden||state.page!=='home'||state.course?.id!==id||document.querySelector('dialog[open]'))return;
   requested=true;
   try{
    const response=await fetch('/api/honors',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({course:id}),signal:controller.signal});
    if(!response.ok)return;
    const {honor}=await response.json();
    if(honor?.winners?.length&&!disposed&&state.page==='home'&&state.course?.id===id&&!document.querySelector('dialog[open]'))show(honor);
   }catch{/* A celebration must never interrupt the course. */}
  };
  const timer=setTimeout(check,600);
  document.addEventListener('visibilitychange',check);
  document.addEventListener('close',check,true);
  return ()=>{disposed=true;controller.abort();clearTimeout(timer);document.removeEventListener('visibilitychange',check);document.removeEventListener('close',check,true)};
 },[id]);
 return result?<HonorPopup result={result} course={name} close={()=>show(undefined)}/>:null;
}
