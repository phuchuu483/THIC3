import {thumbnail} from './thumbnails';
import {useEffect,useRef,useState,type ReactNode} from 'react';
import {icon,fmtDate} from './shared';
import {Ic3Art} from './ic3-art';
import {summaries,sparkTopics} from './ic3-roadmap';
import {topics as warehouseTopics} from './voyage';
import {useCourseNotes} from './training-notes';
import type {Api} from './studio-model';
import type {CourseDetails} from './types';

export const catSticker='😸👍';
export function SparkMessage({body,courseName}:{body:string;courseName?:string}){
 const context=body.match(/^\[([^\n]+?) · (Bài \d+[^\n]*?) · Ghi chú #\d+\]\n/i);
 const text=body.slice(context?.[0].length??0).replace(catSticker,'').trim();
 return <>
  {context&&<small className="spark-ref">{icon('book')} {context[1]===courseName?context[2]:context[1]+' · '+context[2]}</small>}
  <p>{text}</p>
  {body.includes(catSticker)&&<span className="spark-cat" role="img" aria-label="Mèo khen giỏi"/>}
 </>;
}
const normalize=(text:string)=>text.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d').trim();
function label(note:{lesson:number;body:string}){
 const numbers=Array.from(note.body.matchAll(/^Câu (\d+):/gm),m=>m[1]);
 return 'Bài '+note.lesson+(numbers.length?' · Câu '+numbers.join(', '):'');
}

export function SparkChat({api,course,initial,port=false,children}:{api:Api;course:CourseDetails;initial?:number;port?:boolean;children:(clip:ReactNode)=>ReactNode}){
 const {data,error,refresh}=useCourseNotes(api,course.id);
 const [selected,select]=useState(initial);
 const [query,search]=useState('');
 const [showList,setList]=useState(false);
 const [filter,setFilter]=useState<string>();
 const [matches,count]=useState(0);
 const pane=useRef<HTMLElement>(null);
 const reader=useRef<HTMLDialogElement>(null);
 const note=data?.find(n=>n.id===selected);
 const visible=data?.filter(n=>normalize([label(n),n.body,n.reply].join(' ')).includes(normalize(query)));
 const summary=note&&!port&&course.size===42?summaries[note.lesson-1]:undefined;
 const topic=note&&port&&/quản trị kho hàng/i.test(course.name)?warehouseTopics[note.lesson-1]:note&&summary?sparkTopics[note.lesson-1]:undefined;
 function choose(id?:number){
  select(id);
  setList(false);
  setFilter(undefined);
  if(!id)search('');
  pane.current?.querySelector('textarea')?.focus();
 }
 useEffect(()=>{
  const log=pane.current!.querySelector<HTMLElement>('.chat-log')!;
  function apply(){
   let total=0;
   log.querySelectorAll<HTMLElement>('.support-entry').forEach(entry=>{
    entry.hidden=!!filter&&!normalize(entry.textContent||'').includes(normalize(filter));
    if(!entry.hidden)total++;
   });
   count(total);
  }
  apply();
  const observer=new MutationObserver(apply);
  observer.observe(log,{childList:true,subtree:true});
  return ()=>observer.disconnect();
 },[filter]);
 return <div className="spark-desk" data-port={port||undefined} data-list={showList} data-note={note?.id}
   data-context={note?'['+course.name+' · '+label(note)+' · Ghi chú #'+note.id+']':undefined}>
  <aside>
   <div className="spark-cover"><strong>Ghi chú<br/>của em</strong><span>{data?.length??0} ghi chú</span></div>
   <button className="spark-back" onClick={()=>setList(false)}>{icon('left')} Trở lại trò chuyện</button>
   <label>{icon('search')}<input type="search" placeholder="Tìm ghi chú…" aria-label="Tìm ghi chú" value={query} onChange={e=>search(e.target.value)}/></label>
   <div className="spark-list">
    {error?<button onClick={refresh}>Không tải được ghi chú. Thử lại</button>:!data?<p>Đang tải…</p>:!visible?.length?
     <p>{query?'Không tìm thấy ghi chú.':'Ghi chú em gửi trong phần Bài tập sẽ xuất hiện ở đây.'}</p>:visible.map(n=>
     <button key={n.id} aria-pressed={note===n} onClick={()=>choose(n.id)} title={fmtDate(n.sent)}>
      {port?<span className="port-note-art" aria-hidden="true" data-art={(n.lesson-1)%5}/>:<Ic3Art name={/thư mục|tệp/i.test(n.body)?'folder':/bảo mật|mật khẩu/i.test(n.body)?'security':'computer'}/>}
      <span><small>{label(n)}</small><strong>{n.body.replace(/^Câu \d+:\s*/,'')}</strong>
       <small className={n.reply?'answered':'waiting'}>{n.reply?'Đã trả lời':'Chờ trả lời'}</small></span>
     </button>)}
   </div>
   <button className="spark-new" onClick={()=>choose()}>{icon('plus')} Hỏi câu khác</button>
  </aside>
  <section ref={pane}>
   <div className="spark-person">
    <button className="spark-mobile" onClick={()=>setList(true)} aria-label="Ghi chú của em">{icon('book')}</button>
    <img src={thumbnail('/assets/admin-profile-avatar.png')} alt=""/>
    <strong>Quản trị viên<small data-presence="">Đang kết nối…</small></strong>
    <button onClick={()=>setFilter(filter===undefined?'':undefined)} aria-label="Tìm tin nhắn">{icon(filter===undefined?'search':'cross')}</button>
   </div>
   {filter!==undefined&&<label><input type="search" autoFocus placeholder="Tìm tin nhắn…" value={filter} onChange={e=>setFilter(e.target.value)}/><span>{matches}</span></label>}
   {note&&<div className="spark-pin">
    <div>{icon('book')}<strong>{label(note)}</strong>
     <button onClick={()=>reader.current?.showModal()}>Xem bài ↗</button>
     <button aria-label="Bỏ ghim" onClick={()=>choose()}>{icon('cross')}</button>
    </div>
    <p>{note.body}</p>
    {note.reply&&<p><b>Quản trị viên · </b>{note.reply}</p>}
    <dialog className="settings-dialog road-reader" ref={reader} aria-label={label(note)}>
     <div><header><h2>Bài {note.lesson} {topic??course.name}</h2>
      <button aria-label="Đóng bài học" onClick={()=>reader.current?.close()}>{icon('cross')}</button></header>
      <section>{summary?.map(line=><p key={line}>{line}</p>)}<h3>{label(note)}</h3><p>{note.body}</p>{note.reply&&<p><b>Quản trị viên · </b>{note.reply}</p>}</section>
     </div>
    </dialog>
   </div>}
   {children(<button type="button" className="spark-clip" title="Đính kèm ghi chú" aria-label="Đính kèm ghi chú"
    onClick={()=>{setList(true);search('');pane.current?.previousElementSibling?.querySelector('input')?.focus();}}>{icon('clip')}</button>)}
  </section>
 </div>;
}
