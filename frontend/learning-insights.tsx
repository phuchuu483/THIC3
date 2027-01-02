import {useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {icon} from './shared';
import {skillNames} from './exam-source';
import type {LearningInsights} from './types';
import type {Api} from './studio-model';

const percent=(value:number)=>Math.floor(value*10)/10+'%';
export function InsightReport({data:d}:{data:LearningInsights}){
 const count=d.testing+d.mock;
 if(!count)return <p>Em chưa có kết quả môn này. Hãy hoàn thành một bài Testing hoặc Thi thử để xem phần cần ôn.</p>;
 const weak=(t:LearningInsights['topics'][number])=>t.total>=3&&100*t.correct/t.total<d.threshold;
 const first=d.topics.find(weak);
 const name=(t:LearningInsights['topics'][number])=>t.skill?skillNames[t.skill]:t.lesson?'Bài '+t.lesson:'Chưa phân loại';
 return <>
  <p>{d.testing} lượt Testing · {d.mock} lượt Thi thử · {d.total} câu</p>
  <section className="li-estimate">
   <h3>Khả năng đạt mốc {d.threshold}%</h3>
   {d.estimate===null?<p>Cần ít nhất 3 lượt đã nộp với tổng cộng 30 câu, trong đó có ít nhất 1 lượt Thi thử để dự đoán.</p>:<>
    <strong>{d.estimate>=d.threshold?'Có khả năng đạt':'Cần luyện thêm'}</strong>
    <p>Điểm dự kiến <b>{percent(d.estimate)}</b> · Đạt mốc ở {d.passed}/{count} lượt</p>
    <small>Ước tính theo điểm trung bình các lượt gần đây. Kết quả thi thực tế có thể khác.</small>
   </>}
  </section>
  <h3>Chủ đề cần ôn</h3>
  <p>{first?'Em nên ôn '+name(first)+' trước.':d.topics.some(t=>t.total>=3)?'Em đã đạt mốc ở các chủ đề có đủ dữ liệu.':'Chưa đủ câu để xác định chủ đề cần ôn.'}</p>
  <ul>{d.topics.map(t=>{
   const rate=100*t.correct/t.total;
   return <li key={t.skill+':'+t.lesson} data-weak={weak(t)}>
    <div><b>{name(t)}</b><b>{percent(rate)}</b></div>
    <div className="li-track" aria-hidden="true"><span style={{width:rate+'%'}}/></div>
    <small>Đúng {t.correct}/{t.total}{t.blank?' · Bỏ trống '+t.blank:''} · {t.total<3?'Chưa đủ 3 câu':weak(t)?'Cần ôn':'Đạt mốc'}</small>
   </li>;
  })}</ul>
  <small>Tính tối đa 5 lượt Testing và 5 lượt Thi thử mới nhất của môn này. Câu chưa có chủ đề được nhóm theo bài.</small>
 </>;
}

export function Insights({course,api}:{course:{id:number;name:string};api:Api}){
 const dialog=useRef<HTMLDialogElement>(null);
 const [data,set]=useState<LearningInsights|null|undefined>();
 const serial=useRef(0);
 function open(){
  const request=++serial.current;
  set(undefined);
  dialog.current?.showModal();
  api<LearningInsights>('/courses/'+course.id+'/insights').then(result=>{
   if(request===serial.current)set(result);
  }).catch(()=>{if(request===serial.current)set(null)});
 }
 return <>
  <button type="button" className="li-open" onClick={open} aria-haspopup="dialog" title="Phân tích học tập" aria-label="Phân tích học tập">{icon('chart')}<span>Phân tích học tập</span></button>
  {createPortal(<dialog className="li-dialog" ref={dialog} aria-labelledby="li-heading">
   <header><div><h2 id="li-heading">Phân tích học tập</h2><b>{course.name}</b></div>
    <button type="button" aria-label="Đóng" onClick={()=>dialog.current?.close()}>×</button>
   </header>
   <div className="li-body" aria-live="polite">
    {data===undefined?'Đang tổng hợp kết quả…':data===null?<p>Chưa tải được kết quả. <button type="button" onClick={open}>Thử lại</button></p>:<InsightReport data={data}/>}
   </div>
  </dialog>,document.body)}
 </>;
}
