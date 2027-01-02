import {useEffect,useRef,useState} from 'react';
import {fmtPercent,icon,state} from './shared';
import {skillNames} from './exam-source';
import type {HomeData,LearningInsights,Question} from './types';
import type {Api} from './studio-model';

export type ReviewTopic=(home:HomeData,items:Question[],filter:string)=>void;
type Topic=LearningInsights['topics'][number];
const name=(t:Topic)=>t.skill?skillNames[t.skill]:t.lesson?'Bài '+t.lesson:'Chưa phân loại';
const rate=(t:Topic)=>100*t.correct/t.total;
const symbols=['book','monitor','globe','search','edit','chat','group','shield'];

export function Insights({api,course,revision,onReview}:{api:Api;course:number;revision:string;onReview:ReviewTopic}){
 const [data,set]=useState<LearningInsights|null>();
 const [retry,reload]=useState(0);
 const [all,expand]=useState(false);
 const [busy,wait]=useState(false);
 const [message,notify]=useState('');
 const ticket=useRef(0);
 useEffect(()=>{
  const id=++ticket.current;
  wait(false);notify('');set(undefined);
  api<LearningInsights>('/courses/'+course+'/insights').then(result=>{
   if(id===ticket.current)set(result);
  }).catch(()=>{if(id===ticket.current)set(null)});
  return ()=>{ticket.current++};
 },[course,api,revision,retry]);
 async function review(topic:Topic){
  if(busy)return;
  if(state.attempt&&!state.attempt.ended||state.review?.saving.size){
   notify('Em hãy hoàn tất bài đang làm trước khi ôn.');return;
  }
  const id=ticket.current;
  const filter='?skill='+topic.skill+(topic.lesson?'&lesson='+topic.lesson:'');
  wait(true);notify('');
  try{
   const path='/courses/'+course;
   const home=await api<HomeData>(path);
   if(id!==ticket.current)return;
   if(home.ui?.flags.review===false){notify('Môn này chưa mở phần ôn câu sai.');return}
   const items=await api<Question[]>(path+'/review'+filter);
   if(id!==ticket.current)return;
   if(!items.length){notify('Em không còn câu sai cần ôn trong chủ đề này.');return}
   onReview(home,items,filter);
  }catch{if(id===ticket.current)notify('Chưa mở được bài ôn. Em thử lại nhé.')}
  finally{if(id===ticket.current)wait(false)}
 }
 const d=data;
 const first=d?.topics.find(t=>t.total>=3&&rate(t)<d.threshold);
 return <section className="pg-panel pg-analysis" aria-label="Phân tích học tập">
  <div className="pg-flex pg-between"><h2>{icon('chart')}Phân tích học tập</h2>
   {d&&<small>{d.testing} lượt Testing · {d.total} câu</small>}
  </div>
  {d===undefined?<p role="status">Đang tổng hợp kết quả…</p>:d===null?
   <p role="alert">Chưa tải được phân tích. <button onClick={()=>reload(n=>n+1)}>Thử lại</button></p>:
   !d.testing?<p>Em hãy nộp bài Testing đầu tiên để xem chủ đề cần ôn.</p>:<>
   <div className="pg-advice">
    <span aria-hidden="true">🎯</span>
    <div><small>Mục tiêu {d.threshold}%{d.estimate!==null&&(d.estimate>=d.threshold?' · Có khả năng đạt':' · Cần luyện thêm')}</small>
     <b>{first?'Em nên ôn '+name(first)+' trước.':d.topics.some(t=>t.total>=3)?'Em đã đạt mốc ở các chủ đề đủ dữ liệu.':'Chưa đủ câu để xác định chủ đề cần ôn.'}</b>
    </div>
    {first&&<button disabled={busy} onClick={()=>review(first)}>{busy?'Đang mở…':'Ôn ngay'} {icon('right')}</button>}
   </div>
   {message&&<p role="status">{message}</p>}
   <div className="pg-flex pg-between"><strong>Kết quả theo chủ đề</strong><small>Tỷ lệ đúng ↑</small></div>
   <ul>{d.topics.slice(0,all?undefined:3).map(t=><li key={t.skill+':'+t.lesson}>
<<<<<<< HEAD
    <div className="pg-topic"><span>{t.skill===2?<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></svg>:icon(symbols[t.skill])}</span>
     <b>{name(t)}</b><i aria-hidden="true"><i style={{width:rate(t)+'%',background:rate(t)>=d.threshold?'var(--mint)':undefined}}/></i><b>{fmtPercent(rate(t))}</b>
=======
    <div className="pg-topic"><span data-skill={t.skill}>{t.skill===2?<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></svg>:icon(symbols[t.skill])}</span>
     <b>{name(t)}</b><i aria-hidden="true"><i style={{width:rate(t)+'%',background:rate(t)>=d.threshold?'var(--mint)':undefined}}/></i><b>{percent(rate(t))}</b>
>>>>>>> 451b06f8cc8206b391c1fc5e39404f98a3a37900
    </div>
    {all&&<small>Đúng {t.correct}/{t.total} · Bỏ trống {t.blank} · {t.total<3?'Chưa đủ 3 câu':rate(t)<d.threshold?'Cần ôn':'Đạt mốc'}</small>}
   </li>)}</ul>
   <button aria-expanded={all} onClick={()=>expand(!all)}>{all?'Thu gọn':d.topics.length>3?'Xem tất cả chủ đề':'Xem chi tiết'} {icon(all?'chevron':'right')}</button>
   {d.estimate===null?<small className="pg-estimate">Cần ít nhất 3 lượt Testing và 30 câu để dự đoán.</small>:all&&
    <small className="pg-estimate">Điểm dự kiến {fmtPercent(d.estimate)} · Đạt mốc ở {d.passed}/{d.testing} lượt. Ước tính từ tối đa 5 lượt Testing gần nhất, kết quả thực tế có thể khác.</small>}
  </>}
 </section>
}
