import {decodeChoice} from '../answer-code.mjs';
import {useState} from 'react';
import type {AdminQuestion} from './types';
import {icon} from './shared';

const formats={choice:'Trắc nghiệm · Một hoặc nhiều đáp án',truth:'Đúng / Sai',yes:'Có / Không',select:'Danh sách thả xuống (Dropdown)',matrix:'Bảng lựa chọn tùy chỉnh'};
type Format=keyof typeof formats;
type Model={format:Format;labels:string[];columns:string[];correct:number[];rows:string[];answers:number[];distinct:boolean};

export function questionFormat(item:AdminQuestion):Format{
 const spec=item.interaction;
 if(!spec||spec.kind==='multi')return 'choice';
 if(spec.kind==='select')return 'select';
 if(spec.custom)return 'matrix';
 return spec.labels.join('/')==='Đúng/Sai'?'truth':spec.labels.join('/')==='Có/Không'?'yes':'matrix';
}
export const questionTypes={
 choice:'Trắc nghiệm một đáp án',multi:'Trắc nghiệm nhiều đáp án',
 truth:formats.truth,yes:formats.yes,select:'Dropdown',matrix:formats.matrix
};
export function questionType(item:AdminQuestion){
 return item.interaction?.kind==='multi'?'multi':questionFormat(item);
}
export function questionTypeLabel(item:AdminQuestion){
 const format=questionFormat(item);
 return format==='choice'?(item.interaction?'Chọn '+item.interaction.limit+' đáp án':'Trắc nghiệm'):format==='select'?'Dropdown':formats[format];
}
function initial(item?:AdminQuestion):Model{
 const spec=item?.interaction;
 const format=item?questionFormat(item):'choice';
 const solution=item?(spec?decodeChoice(item,item.answer):[item.answer]):[];
 const rows=spec?.rows.length?spec.rows:[''];
 return {format,labels:spec?.kind==='matrix'?['','']:spec?.labels??item?.options??['','','',''],
  columns:spec?.kind==='matrix'?spec.labels:['',''],correct:format==='choice'?solution:[],
  rows,answers:format==='choice'?[-1]:solution,distinct:spec?.distinct??false};
}

export function questionPayload(raw:string){
 const {format,labels,columns,correct,rows,answers,distinct}=JSON.parse(raw) as Model;
 const choice=format==='choice';
 if(choice&&!correct.length)throw Error('Tích ít nhất một đáp án đúng.');
 if(!choice&&answers.some(a=>a<0))throw Error('Chọn đáp án đúng cho từng dòng.');
 if(format==='select'&&distinct&&new Set(answers).size!==answers.length)throw Error('Đáp án đang trùng. Hãy chọn lại hoặc bỏ yêu cầu mỗi phương án chỉ dùng một lần.');
 return {kind:choice?'choice':format==='select'?'select':'matrix',
  labels:format==='truth'?['Đúng','Sai']:format==='yes'?['Có','Không']:format==='matrix'?columns:labels,
  rows:choice?[]:rows.length===1&&!rows[0].trim()?['Câu trả lời']:rows,
  solution:choice?correct:answers,custom:format==='matrix',distinct:format==='select'&&distinct};
}
const replaceAt=<T,>(values:T[],i:number,value:T)=>values.map((x,j)=>i===j?value:x);
const letter=(i:number)=>String.fromCharCode(65+i);

export function QuestionEditor({item,draft}:{item?:AdminQuestion;draft?:FormData}){
 const [model,setModel]=useState<Model>(()=>draft?.has('answerDraft')?JSON.parse(String(draft.get('answerDraft'))):initial(item));
 const {format,labels,columns,correct,rows,answers,distinct}=model;
 const choice=format==='choice',dropdown=format==='select';
 const options=dropdown?labels:format==='truth'?['Đúng','Sai']:format==='yes'?['Có','Không']:columns;
 function update(patch:Partial<Model>){setModel({...model,...patch});}
 function remove(i:number){
  const shift=(n:number)=>n===i?-1:n>i?n-1:n;
  if(format==='matrix'){
   update({columns:columns.filter((_,j)=>i!==j),answers:answers.map(shift)});
   return;
  }
  update({labels:labels.filter((_,j)=>i!==j),correct:correct.map(shift).filter(n=>n>=0),answers:dropdown?answers.map(shift):answers});
 }
 const duplicate=dropdown&&distinct&&answers.some((a,i)=>a>=0&&answers.indexOf(a)!==i);
 return <fieldset className="question-builder">
  <legend>Câu trả lời</legend>
  <input type="hidden" name="answerDraft" value={JSON.stringify(model)}/>
  <label>Kiểu câu hỏi
   <select aria-label="Kiểu câu hỏi" value={format} onChange={e=>{
    const next=e.target.value as Format;
    if(next!==format)update({format:next,answers:rows.map(()=>-1),
     labels:next==='select'&&labels.every(l=>!l)?['','']:labels});
   }}>{Object.entries(formats).map(([key,name])=><option key={key} value={key}>{name}</option>)}</select>
  </label>
  {(choice||dropdown)&&<div id="option-list">
   <div className="qb-caption">{choice?'Tích tất cả đáp án đúng':'Các phương án trong danh sách'}
    {choice&&<strong>{correct.length} đáp án đúng</strong>}</div>
   {labels.map((label,i)=><div key={i} className={'option-row'+(dropdown?' qb-label':'')} data-picked={choice&&correct.includes(i)}>
    {choice&&<input type="checkbox" aria-label={'Chọn '+letter(i)+' làm đáp án đúng'} checked={correct.includes(i)}
     onChange={e=>update({correct:e.target.checked?[...correct,i]:correct.filter(n=>n!==i)})}/>}
    <b>{letter(i)}</b>
    <input required maxLength={1500} placeholder="Nhập phương án…" aria-label={'Lựa chọn '+letter(i)} value={label}
     onChange={e=>update({labels:replaceAt(labels,i,e.target.value)})}/>
    <button type="button" className="icon-button" aria-label={'Xóa lựa chọn '+letter(i)} disabled={labels.length<=2} onClick={()=>remove(i)}>{icon('trash')}</button>
   </div>)}
   <button type="button" className="button quiet" disabled={labels.length>=26} onClick={()=>update({labels:[...labels,'']})}>{icon('plus')} Thêm lựa chọn</button>
  </div>}
  {format==='matrix'&&<div className="qb-custom">
   <div className="qb-caption">Tên cột lựa chọn<strong>{columns.length} cột</strong></div>
   <div className="qb-columns">{columns.map((column,i)=><div key={i} className="qb-column">
    <b>{letter(i)}</b>
    <input required aria-label={'Tên cột '+letter(i)} placeholder="Nhập tên cột…" maxLength={1500} value={column} onChange={e=>update({columns:replaceAt(columns,i,e.target.value)})}/>
    <button type="button" className="icon-button" aria-label={'Xóa cột '+letter(i)} disabled={columns.length<=2} onClick={()=>remove(i)}>{icon('trash')}</button>
   </div>)}</div>
   <button type="button" className="button quiet" disabled={columns.length>=26} onClick={()=>update({columns:[...columns,'']})}>{icon('plus')} Thêm cột</button>
  </div>}
  {dropdown&&<label className="check"><input type="checkbox" checked={distinct} onChange={e=>update({distinct:e.target.checked})}/>Mỗi phương án chỉ dùng một lần</label>}
  {!choice&&<>
   <small className="muted">Chọn đáp án đúng cho từng dòng. Nếu chỉ có một dòng, có thể dùng ngay nội dung câu hỏi ở trên.</small>
   {rows.map((row,i)=><div className="qb-line" key={i}>
    <textarea rows={2} maxLength={4000} required={rows.length>1} aria-label={'Nội dung dòng '+(i+1)} placeholder={rows.length===1?'Nội dung dòng (tùy chọn)':'Nội dung dòng '+(i+1)}
     value={row} onChange={e=>update({rows:replaceAt(rows,i,e.target.value)})}/>
    {dropdown||format==='matrix'?<select required aria-label={'Đáp án dòng '+(i+1)} value={answers[i]<0?'':answers[i]}
     onChange={e=>update({answers:replaceAt(answers,i,e.target.value===''?-1:Number(e.target.value))})}>
     <option value="">Chọn đáp án đúng</option>
     {options.map((text,j)=><option key={j} value={j}>{letter(j)}. {text}</option>)}
    </select>:<div className="qb-columns" role="group" aria-label={'Đáp án dòng '+(i+1)}>
     {options.map((text,j)=><button type="button" key={j} className="button" aria-pressed={answers[i]===j}
      onClick={()=>update({answers:replaceAt(answers,i,j)})}>{answers[i]===j&&icon('check')}{text||'Cột '+(j+1)}</button>)}</div>}
    <button type="button" className="icon-button" aria-label={'Xóa dòng '+(i+1)} disabled={rows.length===1}
     onClick={()=>update({rows:rows.filter((_,j)=>i!==j),answers:answers.filter((_,j)=>i!==j)})}>{icon('trash')}</button>
   </div>)}
   {duplicate&&<small role="alert" className="wrong">Đáp án bị trùng. Mỗi phương án chỉ dùng một lần.</small>}
   <button type="button" className="button quiet" disabled={rows.length>=26} onClick={()=>update({rows:[...rows,''],answers:[...answers,-1]})}>{icon('plus')} Thêm dòng</button>
  </>}
 </fieldset>;
}
