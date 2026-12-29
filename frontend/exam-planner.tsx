import {useState} from 'react';
import {splitEvenly} from '../exam-allocation.mjs';
import {skillNames} from './exam-source';
import type {ExamPlan} from './types';

type Group={number:number;total:number};
export type Bank={lessons:Group[];skills:Group[]};
const sources={course:'Toàn bộ môn học',lesson:'Theo bài học',skill:'Theo nhóm kỹ năng'};
const modes={random:'Ngẫu nhiên',even:'Chia đều',custom:'Tùy chỉnh'};
function options<T extends string>(label:string,items:Record<T,string>,value:T,select:(v:T)=>void){
 return <div role="group" aria-label={label} className="ep-options">
  {(Object.keys(items) as T[]).map(k=><button type="button" key={k} aria-pressed={value===k} onClick={()=>select(k)}>{items[k]}</button>)}
 </div>;
}
export function useExamPlan(bank?:Bank){
 const [source,setSource]=useState<ExamPlan['source']>('course');
 const [allocation,setMode]=useState<ExamPlan['allocation']>('random');
 const [ids,select]=useState<number[]>([]);
 const [quantity,setQuantity]=useState('');
 const [values,edit]=useState<Record<number,string>>({});
 function switchSource(next:ExamPlan['source']){
  setSource(next);select([]);edit({});setMode(next==='course'?'random':'even');
 }
 function reset(n?:number){switchSource('course');setQuantity(n?String(n):'')}
 const course=source==='course',unit=source==='lesson'?'bài':'nhóm';
 const name=(n:number)=>source==='lesson'?'Bài '+n:skillNames[n];
 const list=(source==='skill'?bank?.skills:bank?.lessons)??[];
 const selected=list.filter(g=>course||ids.includes(g.number));
 const groups=course?[]:selected.map(g=>g.number);
 const capacities=selected.map(g=>g.total);
 const available=capacities.reduce((a,b)=>a+b,0),total=Number(quantity);
 const valid=Number.isInteger(total)&&total>0&&total<=available;
 const even=splitEvenly(capacities,valid?total:0);
 const custom=allocation==='custom',random=allocation==='random';
 const quotas=custom?groups.map(n=>Number(values[n]??0)):[];
 const sum=quotas.reduce((a,b)=>a+b,0);
 const problem=!available?(course?'Môn này chưa có câu hỏi đang mở.':'Chọn ít nhất một '+unit+'.'):
  !valid?'Nhập số câu từ 1 đến '+available+'.':
  custom&&quotas.some((q,i)=>values[groups[i]]===''||!Number.isInteger(q)||q<0||q>capacities[i])?'Nhập số nguyên từ 0 đến số câu có sẵn của từng '+unit+'.':
  custom&&sum!==total?'Đã phân bổ '+sum+'/'+total+' câu. '+(sum<total?'Cần thêm ':'Cần bớt ')+Math.abs(total-sum)+' câu.':'';
 const plan={source,groups,allocation,quotas};
 const counts=random?capacities:custom?quotas:even;
 const alternate=allocation==='even'&&valid?splitEvenly(capacities,total,a=>a.reverse()):even;
 const hasRemainder=even.some((q,i)=>q!==alternate[i]);
 const varied=hasRemainder||(random?total<available:counts.some((q,i)=>q>0&&q<capacities[i]));
 const controls=<div className="ep-controls">
  <strong>Nguồn câu hỏi</strong>
  {options('Nguồn câu hỏi',sources,source,next=>{if(next!==source)switchSource(next)})}
  {!course&&<>
   <div className="ep-caption"><span>Đã chọn {groups.length} {unit} · {available} câu khả dụng</span>
    <button type="button" onClick={()=>select(groups.length===list.length?[]:list.map(g=>g.number))}>{groups.length===list.length?'Bỏ chọn tất cả':'Chọn tất cả'}</button>
   </div>
   <div className="ep-list">{list.map(({number:n,total:max})=>{
    const checked=ids.includes(n);
    return <div className="ep-item" key={n} data-active={checked}>
     <label><input type="checkbox" checked={checked} onChange={()=>select(checked?ids.filter(id=>id!==n):[...ids,n])}/>
      <span>{name(n)} <small>({max} câu)</small></span></label>
     {custom&&checked&&<input type="number" aria-label={'Số câu '+name(n)} min={0} max={max} required value={values[n]??'0'}
      onChange={e=>edit({...values,[n]:e.target.value})}/>}
    </div>;
   })}</div>
  </>}
  <div className="ep-row"><div><label htmlFor="ep-total">Số câu thi</label>
   <div className="ep-step">
    <button type="button" aria-label="Giảm số câu" disabled={!available||total<=1} onClick={()=>setQuantity(String(Math.min(available,total-1)))}>−</button>
    <input id="ep-total" name="total" type="number" required min="1" max={available} value={quantity} disabled={!available} onChange={e=>setQuantity(e.target.value)}/>
    <button type="button" aria-label="Tăng số câu" disabled={total>=available} onClick={()=>setQuantity(String(Math.max(1,total+1)))}>+</button>
   </div></div>
   {!course&&<div>Phân bổ câu hỏi
    {options('Phân bổ câu hỏi',modes,allocation,next=>{
     if(next==='custom'&&!custom)edit(Object.fromEntries(groups.map((n,i)=>[n,String(even[i])])));
     setMode(next);
    })}
   </div>}
  </div>
  <div role="status" className="ep-note" data-error={!!problem}>{problem||(custom?'Đã phân bổ đủ '+sum+' câu.':random?
   'Rút ngẫu nhiên từ '+available+' câu, không cố định số câu mỗi '+unit+'.':'Nếu một '+unit+' thiếu câu, phần còn lại sẽ được chia cho các '+unit+' khác.')}</div>
 </div>;
 const base=random?available:total;
 const preview=<div className="ep-preview">
  <div><strong>{valid?total:'—'}</strong> câu / {available} câu khả dụng</div>
  {!problem&&<>
   <div className="ep-card">
    <b>{random?'Ngân hàng câu hỏi':custom?'Phân bổ đã chọn':'Ví dụ chia đều'}</b>
    <div className="ep-bar" aria-hidden="true">{counts.map((q,i)=><i key={i} data-tone={i%6} style={{width:q/base*100+'%'}}/>)}</div>
    <div className="ep-legend">{selected.map((g,i)=><div key={g.number}><i data-tone={i%6}/><span>{course?'Bài '+g.number:name(g.number)}</span>
     <b>{counts[i]} câu</b><span>{Math.round(counts[i]/base*100)}%</span></div>)}</div>
    {hasRemainder&&<small>{source==='lesson'?'Bài':'Nhóm'} nhận câu lẻ được chọn ngẫu nhiên cho từng học sinh.</small>}
   </div>
   <div>✓ {varied?'Ưu tiên bộ câu khác nhau cho từng học sinh':'Các đề dùng cùng bộ câu hỏi'}</div>
   <div>✓ Trộn thứ tự câu hỏi</div><div>✓ Trộn thứ tự đáp án</div>
  </>}
 </div>;
 return {reset,plan,total,available,validTotal:!problem,mode:modes[allocation],controls,preview};
}
