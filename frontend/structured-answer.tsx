import {decodeChoice,encodeChoice,fixedColumns} from '../answer-code.mjs';
import {icon,state} from './shared';
import {useEffect,useId,useRef,useState} from 'react';
import type {Question} from './types';
import {hasPeripheralChoices,PeripheralChoices,QuestionImage} from './device-choices';
import {isDevicePuzzle,MatchingPuzzle} from './matching-puzzle';

export function answerText(q:Question,index:number | null | undefined){
 if(index==null) return 'Chưa trả lời';
 const spec=q.interaction;
 if(!spec)return q.options[index]??'—';
 return decodeChoice(q,index).map((v,i)=>spec.kind==='multi'?spec.labels[Number(v)]:spec.rows[i]+' — '+spec.labels[Number(v)]).join('; ');
}

const drafts = new WeakMap<object, Map<number, number[]>>();
export function answerIssue(q:Question, values:number[] | undefined) {
 const spec=q.interaction;
 if (!spec || !values) return "";
 const filled=values.filter(v=>v>=0);
 if(spec.distinct && new Set(filled).size<filled.length) return "Em đã chọn trùng đáp án. Hãy chọn mỗi phương án một lần.";
 if(spec.kind==="multi" && filled.length!==spec.limit) return "Em hãy chọn đủ "+spec.limit+" đáp án.";
 if(spec.kind!=="multi" && filled.length!==spec.rows.length) return "Em còn "+(spec.rows.length-filled.length)+" dòng chưa trả lời.";
 return "";
}
export function draftIssue(owner:object,q:Question){return answerIssue(q,drafts.get(owner)?.get(q.id));}

function AnswerPicker({row,labels,value,onChange}:{
 row:string; labels:string[]; value:number|undefined; onChange:(value:number)=>void
}){
 const id=useId();
 const trigger=useRef<HTMLButtonElement>(null);
 const panel=useRef<HTMLDivElement>(null);
 const [open,setOpen]=useState(false);

 function position(){
  if(!trigger.current || !panel.current) return;
  const box=trigger.current.getBoundingClientRect(), menu=panel.current;
  const margin=8, gap=5;
  const below=window.innerHeight-box.bottom-gap-margin, above=box.top-gap-margin;
  menu.style.width=Math.min(box.width,document.documentElement.clientWidth-2*margin)+'px';
  const up=below<Math.min(menu.scrollHeight+2,300) && above>below;
  menu.dataset.side=up?'above':'below';
  menu.style.maxHeight=Math.max(0,Math.min(300,up?above:below))+'px';
  menu.style.left=Math.max(margin,Math.min(box.left,document.documentElement.clientWidth-menu.offsetWidth-margin))+'px';
  menu.style.top=(up?box.top-gap-menu.offsetHeight:box.bottom+gap)+'px';
 }
 useEffect(()=>{
  if(!open) return;
  window.addEventListener('resize',position);
  window.addEventListener('scroll',position,true);
  return ()=>{window.removeEventListener('resize',position);window.removeEventListener('scroll',position,true);};
 },[open]);
 const text=labels[value??-1]??'Chọn đáp án';
 return <div className="answer-picker" data-filled={value!=null && value>=0}>
  <button className="answer-trigger" type="button" ref={trigger} popoverTarget={id} aria-expanded={open} aria-label={row+' — '+text}>
   <span>{text}</span>{icon('chevron')}
  </button>
  <div id={id} ref={panel} popover="auto" className="answer-options" onToggle={e=>{
   const visible=e.currentTarget.matches(':popover-open');if(visible) position();setOpen(visible);
  }}>
   {labels.map((label,j)=><button key={j} type="button" aria-pressed={value===j} onClick={()=>{
    panel.current?.hidePopover();trigger.current?.focus({preventScroll:true});onChange(j);
   }}><span>{label}</span>{value===j && icon('check')}</button>)}
  </div>
 </div>;
}

export function binarySummary(q:Question,selected:number|null|undefined,correct:number|undefined){
 const spec=q.interaction;
 if(correct==null||!spec||!fixedColumns(spec))return null;
 const expected=decodeChoice(q,correct);
 const values=selected==null?[]:decodeChoice(q,selected);
 const total=spec.rows.length;
 if(!total||expected.length!==total)return null;
 const count=expected.filter((v,i)=>values[i]===v).length;
 const status=selected==null?'blank':count===total?'right':count?'partial':'wrong';
 return <span className={'binary-summary '+status}>{selected==null?'Chưa trả lời':'Đúng '+count+'/'+total+' ý'}</span>;
}

function BinaryMark({label,picked,right}:{label:string;picked:boolean;right:boolean}){
 const mark=right?(picked?'hit':'answer'):picked?'miss':'unused';
 const description={hit:'Em chọn đúng',answer:'Đáp án đúng',miss:'Em chọn sai',unused:'Không chọn'}[mark];
 return <div className="br-option" role="img" aria-label={label+' · '+description}>
  <svg aria-hidden="true" className={'br-symbol br-'+mark} width="22" height="22" viewBox="0 0 24 24">
   <circle cx="12" cy="12" r="10.5" fill={picked?'currentColor':'none'} stroke="currentColor" strokeWidth="1.8"/>
   {mark!=='unused'&&<path d={right?'M6.8 12.1 10.4 15.7 17.4 8.5':'M8.3 8.3 15.7 15.7 M15.7 8.3 8.3 15.7'}
    fill="none" stroke={picked?'white':'currentColor'} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>}
  </svg>
  <span className="br-label">{label}</span>
 </div>;
}

function BinaryMatrix({spec,columns,values,expected,locked,change}:{
 spec:NonNullable<Question['interaction']>;columns:number[];values:number[];expected:number[];
 locked?:boolean;change:(row:number,value:number)=>void
}){
 const review=locked&&expected.length===spec.rows.length;
 return <div className="br-wrap">
  <table className={review?'br-table binary-review':'br-table'}>
   <thead><tr><th scope="col">Nội dung</th>{columns.map(j=><th key={j} scope="col">{spec.labels[j]}</th>)}</tr></thead>
   <tbody>{spec.rows.map((row,i)=>{
    const picked=values[i],answer=expected[i];
    const blank=picked==null||picked<0,ok=picked===answer;
    return <tr key={i} className={review?'br-row '+(blank?'br-blank':ok?'br-right':'br-wrong'):'br-row'}>
     <th scope="row"><div className="br-content">
      <div>{row}</div>
      {review&&!ok&&<div className="br-fix">{blank?'Em chưa chọn':<>Em chọn <b>{spec.labels[picked]}</b></>} → Đáp án đúng là <strong>{spec.labels[answer]}</strong></div>}
     </div></th>
     {columns.map(j=><td key={j}>{review?
      <BinaryMark label={spec.labels[j]} right={j===answer} picked={j===picked}/>:
      <button type="button" className="matrix-radio" role="radio" aria-label={row+' — '+spec.labels[j]} aria-checked={picked===j} disabled={locked} onClick={()=>change(i,j)}>
       <span/><b className="br-label">{spec.labels[j]}</b>
      </button>}</td>)}
    </tr>;
   })}</tbody>
  </table>
 </div>;
}

function AnswerMark({right,label,chosen}:{right:boolean;label:string;chosen:boolean}){
 const description=right?'Đúng':'Sai';
 return <span className={'answer-mark '+(right?'is-right':'is-wrong')} title={description}>
  <b aria-hidden="true">{right?'✓':'✗'}</b><span><strong>{chosen ? (right ? 'Em chọn đúng' : 'Em chọn sai') : 'Đáp án đúng'}: </strong>{label}</span>
 </span>;
}

export function StructuredAnswer({q,selected,correct,locked,owner,onAnswer,editing=false,preview=false}:{
 q:Question; selected?:number|null; correct?:number; locked?:boolean; owner?:object; onAnswer?:(index:number|null)=>void; editing?:boolean; preview?:boolean
}){
 const spec=q.interaction!;
 const multi=spec.kind==='multi';

 const decode=(i:number|null|undefined)=>i==null?[]:decodeChoice(q,i);
 const [draft,setDraft]=useState<number[]>(()=> (owner && drafts.get(owner)?.get(q.id)) ?? (selected==null && !multi?spec.rows.map(()=>-1):decode(selected)));

 const values=locked&&!preview?decode(selected):draft;
 const expected=decode(correct);
 const index=editing?encodeChoice(q,values):-1;
 const binary=fixedColumns(spec);
 const columns=binary??spec.labels.map((_,i)=>i);
 const wide=spec.kind==='matrix'&&columns.length>2;
 function change(row:number,value:number){
  const next=multi?(draft.includes(value)?draft.filter(v=>v!==value):[...draft,value].sort((a,b)=>a-b)):
   spec.rows.map((_,i)=>i===row?value:draft[i]??-1);
  save(next);
 }
 function save(next:number[]){
  setDraft(next);
  if(owner){const saved=drafts.get(owner)??new Map<number,number[]>(); saved.set(q.id,next); drafts.set(owner,saved);}
  const choice=encodeChoice(q,next);
  if(!editing && (choice>=0 || selected!=null)) onAnswer?.(choice>=0?choice:null);
 }
 const sparkAdvanced=/^IC3 Spark Level [23]$/i.test(state.course?.name??'')||/^GS6_SPARK_LV[23]_/i.test(q.source??'');
 const ad=q.image==='/assets/spark-level1-206.png';
 if(!editing&&sparkAdvanced&&!binary&&!q.image&&spec.labels.length===2&&spec.kind==='matrix')return <div className="lv-scene structured-answer">
   <div className="lv-window lv-popup">
     <div className="lv-tabs">Chọn một đáp án cho mỗi dòng<span className="lv-flex"/><small>{values.filter(v=>v>=0).length}/{spec.rows.length}</small></div>
     {spec.rows.map((row,i)=><div className="lv-decision" key={row} role="group" aria-label={row}>
       <span>{row}</span>
       {columns.map(j=>{
         const picked=values[i]===j;
         const status=expected[i]==null?(picked?'picked':''):expected[i]===j?'correct':picked?'incorrect':'';
         return <button key={j} type="button" className={'lv-target '+status} disabled={locked}
           aria-pressed={picked} onClick={()=>change(i,j)}>{spec.labels[j]}{status==='correct'?' ✓':status==='incorrect'?' ×':''}</button>;
       })}
     </div>)}
   </div>
 </div>;
 const cardMatch=(spec.puzzle??sparkAdvanced)&&spec.kind==='select'&&spec.distinct&&spec.labels.length===spec.rows.length;
 if(!editing&&(cardMatch||(spec.puzzle!==false&&isDevicePuzzle(q))))return <div className="structured-answer">
   <MatchingPuzzle level3={cardMatch&&!isDevicePuzzle(q)} rows={spec.rows} labels={spec.labels} values={values} expected={expected} locked={locked} save={save}/>
 </div>;
 if(!editing&&hasPeripheralChoices(q))return <div className="structured-answer">
   {!locked&&<small className="muted" aria-live="polite">Chọn 2 hình · {values.length}/2</small>}
   <PeripheralChoices labels={spec.labels} values={values} expected={expected} locked={locked} toggle={i=>change(0,i)}/>
 </div>;
 return <div className={'structured-answer'+(spec.kind==='select'?' matching-answer':binary?' matrix-answer binary-answer':wide?' matrix-answer matrix-wide':spec.kind==='matrix'?' matrix-answer':'')}>
 {!editing&&(ad?<div className="lv-scene"><div className="lv-window lv-popup"><div className="lv-tabs">🎮　Get your Free Game!<span className="lv-flex"/>×</div>
     <div className="lv-ad" aria-hidden="true"><span>Your email address</span><span>Create a password</span><u>Get More Free Games!!!</u></div></div></div>:<QuestionImage q={q}/>)}
 {multi&&!locked&&<small className="muted" aria-live="polite">Chọn {spec.limit} đáp án · Đã chọn {values.length}/{spec.limit}</small>}
 {binary&&!editing&&!preview?
 <BinaryMatrix spec={spec} columns={binary} values={values} expected={expected} locked={locked} change={change}/>:
 multi ? spec.labels.map((label,i)=><label className="multi-option" key={i}><input type="checkbox" aria-label={label} checked={values.includes(i)}
 disabled={locked || (!values.includes(i)&&values.length===spec.limit)} onChange={()=>change(0,i)}/>
 {expected.length>0 && (expected.includes(i) || values.includes(i)) ? <AnswerMark right={expected.includes(i)} chosen={values.includes(i)} label={label}/> : <span>{label}</span>}</label>):
 <table style={wide?{minWidth:(13+columns.length*6.2)+"rem"}:undefined}><thead><tr><th scope="col" style={wide?{width:"13rem"}:undefined}>Nội dung</th>{spec.kind==='matrix'?columns.map(j=><th key={j} scope="col">{spec.labels[j]}</th>):<th scope="col">Lựa chọn</th>}</tr></thead>
 <tbody>{spec.rows.map((row,i)=><tr key={i}><th scope="row">{row}</th>{spec.kind==='matrix'?columns.map(j=><td key={j}>
 {expected[i]!==undefined && (j===expected[i] || j===values[i])?
 <AnswerMark right={j===expected[i]} chosen={j===values[i]} label={spec.labels[j]}/>:
 <button type="button" className="matrix-radio" role="radio" aria-label={row+' — '+spec.labels[j]} aria-checked={values[i]===j} disabled={locked} onClick={()=>change(i,j)}><span/></button>}</td>):
 <td>{editing?<select aria-label={row} disabled={locked} value={values[i]??-1} onChange={e=>change(i,Number(e.target.value))}><option value={-1}>Chọn đáp án</option>
 {spec.labels.map((label,j)=><option key={j} value={j}>{label}</option>)}</select>:locked && expected[i]!==undefined?<div className="matching-marks">
 {(values[i]??-1)<0 && <span>Chưa chọn</span>}
 {(values[i]??-1)>=0 && values[i]!==expected[i] && <AnswerMark right={false} chosen label={spec.labels[values[i]]}/>}
 <AnswerMark right chosen={values[i]===expected[i]} label={spec.labels[expected[i]]}/>
 </div>:locked?<span>{spec.labels[values[i]]??'Chưa chọn'}</span>:
 <AnswerPicker row={row} labels={spec.labels} value={values[i]} onChange={value=>change(i,value)}/>}</td>}</tr>)}</tbody></table>}
 {spec.distinct && !locked && <small>Mỗi phương án dùng một lần.</small>}
 {!locked && spec.distinct && values.filter(v=>v>=0).length!==new Set(values.filter(v=>v>=0)).size && <small role="alert">{answerIssue(q,values)}</small>}
 {editing && <input type="hidden" name="correct" value={index}/>}

 </div>;
}

