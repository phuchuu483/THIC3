import {softIcon} from './admin-icons';
import {useLayoutEffect,useRef,useState} from 'react';
import {state,icon,actionIcon,button} from './shared';
import {choices} from './student';
import {questionType,questionTypeLabel,questionTypes} from './question-editor';
import type {AdminQuestion} from './types';

export function QuestionPreview({questions,initial,ascending}:{
  questions:AdminQuestion[];initial:number;ascending:boolean
}){
  const [index,move]=useState(initial);
  const [answer,pick]=useState<number|null>(null);
  const [show,reveal]=useState(false);
  const body=useRef<HTMLDivElement>(null);
  const q=questions[index];
  const number=ascending?index+1:questions.length-index;
  const instruction=!q.interaction?'Chọn một đáp án':
    q.interaction.kind==='multi'?'Chọn '+q.interaction.limit+' đáp án':
    questionType(q)==='matching'?'Ghép mỗi nội dung với một thẻ đáp án.':
    q.interaction.kind==='select'?'Chọn một đáp án trong mỗi danh sách':'Chọn một đáp án cho mỗi dòng';
  function navigate(delta:number){
    const next=index+delta;
    if(!questions[next])return;
    pick(null);reveal(false);move(next);
    body.current?.parentElement?.scrollTo(0,0);
  }
  return <section className="bank-preview">
    <header>
      <h2 id="dialog-title">{icon('eye')} Xem trước câu hỏi <small aria-live="polite">Câu {number}</small></h2>
      <div className="preview-meta">
        <span>{icon('monitor')}{q.courseName}</span><span>{icon('book')} Bài {q.lesson}</span>
        <span>{icon('list')}{questionTypeLabel(q)}</span>
      </div>
      {actionIcon('Đóng','cross','close-modal')}
    </header>
    <div className="preview-body" ref={body} key={q.id}>
      <h3>{q.body}</h3>
      <p className="muted">{instruction}</p>
      {choices(q,answer,show?{answer:q.answer}:null,'',false,pick)}
      {show&&<div className="preview-explanation" role="status">
        <strong>{answer===null?'Giải thích':answer===q.answer?'Chính xác!':'Chưa chính xác'}</strong>
        <p>{q.explanation}</p>
      </div>}
    </div>
    <footer>
      <button className="button" data-step="-1" disabled={!index} onClick={()=>navigate(-1)}>{icon('left')} Câu trước</button>
      <button className="button" data-step="1" disabled={index===questions.length-1} onClick={()=>navigate(1)}>Câu sau {icon('right')}</button>
      <button className="button primary" aria-expanded={show} onClick={()=>reveal(!show)}>
        {icon('bulb')}{show?'Ẩn đáp án':'Xem đáp án'}
      </button>
    </footer>
  </section>;
}

const fold=(text:string)=>text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replaceAll('đ','d');
export function filterBank(scoped:AdminQuestion[]){
  const query=fold(state.search.trim());
  const id=/^(?:id\s*:?\s*|#)?(\d+)$/.exec(query);
  const matches=scoped.filter(q=>(!state.questionLesson||q.lesson===state.questionLesson)&&
    (!state.questionType||questionType(q)===state.questionType)&&
    (!state.questionStatus||q.active===Number(state.questionStatus))&&
    (!query||(id?q.id===Number(id[1]):fold(q.body).includes(query))));
  // Use the same within-course position as lessons, independent of import order.
  matches.sort((a,b)=>a.course-b.course||a.slot-b.slot);
  return state.questionAscending?matches:matches.reverse();
}

export function shortQuestion(body:string){
  const text=body.trim().replace(/\s+/gu,' ');
  const chars=Array.from(text);
  if(chars.length<=50)return text;
  const prefix=chars.slice(0,47).join('');
  const end=chars[47]===' '?prefix:prefix.replace(/ [^ ]*$/u,'');
  return end.replace(/[.,…]+$/u,'')+'...';
}

function BankRows({rows,start,total}:{rows:AdminQuestion[];start:number;total:number}){
  const ordinal=(index:number)=>state.questionAscending?start+index+1:total-start-index;
  const [ids,setIds]=useState<number[]>([]);
  useLayoutEffect(()=>setIds([]),[state.adminData]);
  const course=!state.questionCourse;
  const sort=<button className="question-sort" data-action="question-sort">STT {state.questionAscending?'↑':'↓'}</button>;
  const all=<input type="checkbox" aria-label="Chọn tất cả câu trên trang" checked={ids.length===rows.length}
    ref={el=>{if(el)el.indeterminate=ids.length>0&&ids.length<rows.length}}
    onChange={e=>setIds(e.target.checked?rows.map(q=>q.id):[])}/>;
  return <>
    <div className="bank-mobile">{all} Chọn trang {sort}</div>
    {!!ids.length&&<div className="bank-batch">
      <b>Đã chọn {ids.length} câu</b>
      {['open','lock','delete'].map((op,i)=><button key={op} className={'button '+(i===2?'danger':'quiet')}
        data-action="question-batch" data-operation={op} data-numbers={rows.flatMap((q,i)=>ids.includes(q.id)?[ordinal(i)]:[]).join(', ')} data-ids={ids.join(',')}>{['Mở','Khóa','Xóa'][i]}</button>)}
      <button className="button" onClick={()=>setIds([])}>Bỏ chọn</button>
    </div>}
    <div className="bank-scroll"><table aria-label="Danh sách câu hỏi"><thead><tr>
      <th>{all}</th><th aria-sort={state.questionAscending?'ascending':'descending'}>{sort}</th>
      <th>Nội dung câu hỏi</th><th className="bank-major" scope="col">Ngành học</th>{course&&<th>Môn học</th>}
      <th>Kiểu câu hỏi</th><th>Bài</th><th>Trạng thái</th><th>Thao tác</th>
    </tr></thead>
    <tbody>{rows.map((q,i)=>{
      const attrs={'data-id':q.id};
      const selected=ids.includes(q.id);
      return <tr key={q.id} data-selected={selected}>
        <td><input aria-label={'Chọn câu '+ordinal(i)} type="checkbox" checked={selected}
          onChange={e=>setIds(e.target.checked?[...ids,q.id]:ids.filter(n=>n!==q.id))}/></td>
        <td>{ordinal(i)}</td>
        <td className="bank-text"><button title={q.body} data-action="preview-question" {...attrs}>{shortQuestion(q.body)}</button></td>
        <td className="bank-meta bank-major"><span>{q.majorName}</span></td>{course&&<td className="bank-meta">{q.courseName}</td>}
        <td><span className="bank-kind" data-kind={questionType(q)}>{questionTypeLabel(q)}</span></td>
        <td>Bài {q.lesson}</td>
        <td><button className="cd-status" data-open={!!q.active} data-action="toggle-status" {...attrs}
          title={q.active?'Bấm để khóa':'Bấm để mở'}>{q.active?'Mở':'Khóa'}</button></td>
        <td><div className="cd-actions">
          {actionIcon('Xem trước','eye','preview-question',attrs)}
          {actionIcon('Chỉnh sửa','edit','edit-item',attrs)}
          {actionIcon('Sao chép','duplicate','copy-question',attrs)}
          {actionIcon('Xóa','trash','delete-item',attrs)}
        </div></td>
      </tr>;
    })}</tbody></table></div>
  </>;
}

export function QuestionBank({scoped}:{scoped:AdminQuestion[]}){
  const data=state.adminData!;
  const opened=scoped.filter(q=>q.active).length;
  const lessons=[...new Set(scoped.map(q=>q.lesson))].sort((a,b)=>a-b);
  const lessonCount=new Set(scoped.map(q=>q.course+'-'+q.lesson)).size;
  const list=filterBank(scoped);
  const pages=Math.max(1,Math.ceil(list.length/state.limit));
  const page=Math.max(0,Math.min(state.tablePage,pages-1));
  useLayoutEffect(()=>{state.tablePage=page});
  const start=page*state.limit;
  const rows=list.slice(start,start+state.limit);
  const pageLinks=[...new Set([0,page-1,page,page+1,pages-1])].filter(n=>n>=0&&n<pages);
  const selectionKey=JSON.stringify([state.questionMajor,state.questionCourse,state.questionLesson,state.questionType,
    state.questionStatus,state.search,state.questionAscending,state.limit,page,rows.map(q=>q.id)]);
  return <div className="course-directory">
    <div className="cd-stats bank-stats">
      {([['question','Tổng số câu hỏi',scoped.length,''],['check','Đang mở',opened,'1'],['locked','Khóa',scoped.length-opened,'0']] as const)
        .map(([symbol,label,count,status])=><button key={label} data-action="question-status" data-status={status}
          aria-pressed={state.questionStatus===status}><i>{softIcon(symbol)}</i><span>{label}<b>{count}</b></span></button>)}
      <button onClick={()=>{
        const field=document.getElementById(state.questionCourse?'question-lesson':'question-course') as HTMLSelectElement;
        field.focus();try{field.showPicker?.()}catch{/* Keyboard selection is available. */}
      }}><i>{softIcon('book')}</i><span>Số bài học<b>{lessonCount}</b></span></button>
    </div>
    <section className="tile bank-panel" id="table-data">
      <header><h2>{softIcon('question')}Danh sách câu hỏi</h2>
        {button('Thêm hàng loạt','bulk-add',{symbol:'upload',attrs:{disabled:!data.courses.length}})}
        {button('Thêm câu hỏi','add-item',{symbol:'plus',kind:'primary'})}
      </header>
      <div className="question-filters bank-tools">
        <label className="directory-search">{icon('search')}<input id="table-search" type="search" aria-label="Tìm nội dung hoặc ID" defaultValue={state.search} placeholder="Tìm nội dung hoặc ID…"/></label>
        <select aria-label="Ngành học" id="question-major" value={state.questionMajor} onChange={()=>{}}>
          <option value={0}>Tất cả ngành</option>{data.majors.filter(m=>m.active).map(m=><option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
        <select aria-label="Môn học" id="question-course" value={state.questionCourse} onChange={()=>{}}>
          <option value={0}>Tất cả môn</option>{data.courses.filter(c=>!state.questionMajor||c.major===state.questionMajor).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select aria-label="Bài" id="question-lesson" value={state.questionLesson} onChange={()=>{}} disabled={!state.questionCourse||!lessons.length}>
          <option value={0}>Tất cả bài</option>{lessons.map(n=><option key={n} value={n}>Bài {n}</option>)}
        </select>
        <select aria-label="Kiểu câu hỏi" id="question-type" value={state.questionType} onChange={()=>{}}>
          <option value="">Kiểu câu hỏi</option>{Object.entries(questionTypes).map(([key,name])=><option key={key} value={key}>{name}</option>)}
        </select>
        {actionIcon('Xóa bộ lọc','resetFilter','clear-question-filters')}
      </div>
      {rows.length?<BankRows start={start} total={list.length} rows={rows} key={selectionKey}/>:<p className="empty">Không tìm thấy câu hỏi. {button('Xóa bộ lọc','clear-question-filters')}</p>}
      <footer><span>Hiển thị {rows.length?start+1:0}–{start+rows.length} trong {list.length} câu hỏi</span>
        <select id="table-limit" defaultValue={state.limit} aria-label="Số câu mỗi trang">{[5,10,20,50].map(n=><option key={n} value={n}>{n} / trang</option>)}</select>
        {actionIcon('Trang trước','left','table-page',{'data-delta':-1,disabled:!page})}
        {pageLinks.map((n,i)=><div key={n}>{n-pageLinks[i-1]>1?' … ':''}<button className="button" data-action="question-page" data-page={n} aria-current={page===n?'page':undefined}>{n+1}</button></div>)}
        {actionIcon('Trang sau','right','table-page',{'data-delta':1,disabled:page>=pages-1})}
      </footer>
    </section>
  </div>;
}
