import {Companion} from './companion';
import {useEffect,useRef,useState} from 'react';
import {icon,fmtDate,state} from './shared';
import type {Api} from './studio-model';

type Note={id:number; body:string; sent:number; reply:string|null; replied:number|null};
type Ticket=Note & {course:string;lesson:number;student:string;username:string};
const inbox='/admin/training-notes';
const eventName='training-notes-refresh';
const message=(error:unknown)=>error instanceof Error?error.message:'Không thể kết nối. Hãy thử lại.';

function useNotes<T>(api:Api,path:string,enabled=true){
 const [data,setData]=useState<T>();
 const [error,setError]=useState('');
 const [version,setVersion]=useState(0);
 useEffect(()=>{
  if(!enabled)return;
  let active=true;
  const refresh=()=>setVersion(n=>n+1);
  api<T>(path).then(result=>{if(active){setData(result);setError('');}})
    .catch(e=>{if(active)setError(message(e));});
  window.addEventListener(eventName,refresh);
  window.addEventListener('focus',refresh);
  return ()=>{active=false;window.removeEventListener(eventName,refresh);window.removeEventListener('focus',refresh);};
 },[api,path,version,enabled]);
 return {data,error,refresh:()=>setVersion(n=>n+1)};
}

export function usePendingNotes(api:Api,enabled=true){
 return useNotes<{pending:number}>(api,inbox+'?count=1',enabled).data?.pending;
}

export function useCourseNotes(api:Api,course:number){
 return useNotes<(Note & {lesson:number})[]>(api,'/training-notes?course='+course);
}

export type TrainingReply=Note & {lesson:number;courseName:string};
export function NoteBody({note}:{note:Note}){
 return <div className="tn-body">
  <small>{fmtDate(note.sent)} · {note.reply?'Đã trả lời':'Chờ trả lời'}</small>
  <p>{note.body}</p>
  {note.reply&&<div className="tn-reply"><strong>{icon('chat')} Admin</strong> <small>{fmtDate(note.replied!)}</small><p>{note.reply}</p></div>}
 </div>;
}

type Drafts=Record<string,string>;
function loadDrafts(key:string):Drafts{
 try{
  const stored=localStorage.getItem(key);
  if(!stored)return {};
  if(stored.startsWith('training-v2:')){
   const parsed=JSON.parse(stored.slice('training-v2:'.length));
   if(parsed&&typeof parsed==='object'&&Object.values(parsed).every(v=>typeof v==='string'))return parsed;
  }
  return {general:stored};
 }catch{return {};}
}

export function TrainingNotes({api,course,lesson,position,questionCount,portMobile=false}:{api:Api;course:number;lesson:number;position?:number;questionCount?:number;portMobile?:boolean}){
 const path='/training-notes/'+course+'/'+lesson;
 const key='study:notes:'+state.user!.id+path;
 const {data,error,refresh}=useNotes<Note[]>(api,path);
 const [drafts,setDrafts]=useState<Drafts>(()=>loadDrafts(key));
 const [busy,setBusy]=useState(false);
 const [status,setStatus]=useState('');
 const [saved,setSaved]=useState(()=>Object.keys(drafts).length>0);
 const inline=position!==undefined;
 const direct=inline&&questionCount!==undefined;
 const current=inline?String(position+1):'general';
 const linked=direct?Object.keys(drafts).filter(id=>Number(id)>0&&Number(id)<=questionCount&&drafts[id].trim()):[];
 const others=Object.keys(drafts).filter(id=>id!==current&&!linked.includes(id));
 const label=(id:string)=>id==='general'?'Ghi chú chung':'Câu '+id;
 const parts=Object.entries(drafts).filter(([,value])=>value.trim())
  .map(([id,value])=>id==='general'?value.trim():label(id)+': '+value.trim());
 const body=parts.join('\n');
 function save(next:Drafts){
  setDrafts(next);
  setSaved(false);
  try{
   if(Object.keys(next).length)localStorage.setItem(key,'training-v2:'+JSON.stringify(next));
   else localStorage.removeItem(key);
   setStatus('');
   setSaved(Object.keys(next).length>0);
  }catch{setStatus('Không lưu được bản nháp trên thiết bị này.');}
 }
 function field(id:string){
  return <textarea key={id} rows={id===current?4:2} maxLength={5000} aria-label={'Ghi chú · '+label(id)}
   value={drafts[id]??''} disabled={busy} placeholder={id==='general'?'Nhập ghi chú chung…':portMobile?'Viết ghi chú cho câu này…':label(id)+': Em chưa hiểu phần nào?'}
   onChange={e=>{
    const next={...drafts};
    if(e.target.value)next[id]=e.target.value;else delete next[id];
    save(next);
   }}/>;
 }
 async function send(){
  if(!body||body.length>5000||busy)return;
  setBusy(true);
  try{
   await api(path,'POST',{body,parts});
   save({});
   setStatus('Đã gửi ghi chú cho admin.');
   refresh();
  }catch(e){setStatus(message(e));}
  finally{setBusy(false);}
 }
 const history=data?.length?<div className="tn-history"><strong>Đã gửi ({data.length})</strong>
    {data.map(note=><NoteBody key={note.id} note={note}/>)}</div>:null;
 return <section className={'training-notes'+(inline?'':' tn-modal')} aria-label="Ghi chú Training"
    id={direct?'practice-notes':undefined}>
  {inline&&<div className="tn-heading">
   {direct?<div className="note-title">
     {icon('edit')}<strong>Ghi chú</strong><span className="tn-current" aria-live="polite">{label(current)}</span>
   </div>:<><strong>{icon('edit')} Ghi chú · Bài {lesson}</strong>
   <span className="tn-current" aria-live="polite">{label(current)}</span></>}</div>}
  <div id={direct?'note-content':undefined} className="tn-content">
  {(inline||Object.keys(drafts).length||data?.length)?<>
   {field(current)}
   {others.length>0&&<details className="tn-other" key={"other-"+current}>
    <summary>Ghi chú khác trong bài ({others.length})</summary>
    {others.map(id=><label key={id}>{label(id)}{field(id)}</label>)}
   </details>}
   {direct&&<small>Ghi chú tự chuyển theo từng câu.</small>}
   <small role="status">{body.length>5000?'Ghi chú vượt quá 5.000 ký tự. Em hãy rút gọn trước khi gửi.':
     status||(saved&&(!direct||drafts[current])?<>{direct&&icon('check')} Đã lưu nháp trên thiết bị này</>:
     direct?null:inline?'Ghi chú tự chuyển theo câu em đang xem.':'Em có thể gửi thêm thắc mắc về bài này.')}</small>
   {direct&&linked.length>0&&<div className="note-links">
     <strong>Câu có ghi chú</strong>
     <div>{linked.map(id=><button key={id} type="button" data-action="position" data-index={Number(id)-1}
       aria-label={'Đến câu '+id} aria-current={id===current?'step':undefined}>{id}</button>)}</div>
   </div>}
   <button className={direct?'button note-send':'button primary'} type="button" disabled={busy||!body||body.length>5000} onClick={send}>{icon('send')} {busy?'Đang gửi…':'Gửi tất cả cho admin'}</button>
  </>:null}
  {error&&<div role="alert">{error} <button className="button quiet" onClick={refresh}>Thử lại</button></div>}
  {!data&&!error&&<small>Đang tải ghi chú…</small>}
  {direct&&history?<details><summary>Ghi chú đã gửi ({data?.length})</summary>{history}</details>:history}
  {direct&&<div className="boo-writer" aria-hidden="true"><Companion/></div>}
  {!inline&&data&&!data.length&&<p>Chưa có ghi chú đã gửi. Mở Training để ghi lại thắc mắc của em.</p>}
  </div>
 </section>;
}

function Reply({api,note,drafts}:{api:Api;note:Ticket;drafts:Map<number,string>}){
 const [text,setText]=useState(()=>drafts.get(note.id)??'');
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 async function send(){
  if(!text.trim()||busy)return;
  setBusy(true);
  try{
   await api(inbox+'/'+note.id,'POST',{reply:text});
   drafts.delete(note.id);
   window.dispatchEvent(new Event(eventName));
  }catch(e){setBusy(false);setError(message(e));}
 }
 const [confirming,setConfirming]=useState(false);
 async function remove(){
  if(busy)return;
  setBusy(true);
  setError('');
  try{
   await api(inbox+'/'+note.id,'DELETE',{});
   drafts.delete(note.id);
   window.dispatchEvent(new Event(eventName));
  }catch(e){setBusy(false);setError(message(e));}
 }
 return <article className="tile tn-detail">
  <div className="tn-title">
  <h2>{note.student} <small>· {note.username}</small></h2>
   <button type="button" className="icon-button tn-delete" title="Xóa ghi chú" aria-label="Xóa ghi chú Training"
    aria-expanded={confirming} disabled={busy} onClick={()=>setConfirming(!confirming)}>{icon('trash')}</button>
  </div>
  <strong>{note.course} · Training · Bài {note.lesson}</strong>
  {confirming&&<div className="tn-confirm" role="group" aria-label="Xác nhận xóa ghi chú">
   <strong>Xóa ghi chú này?</strong>
   <span>Ghi chú{note.reply?' cùng phản hồi và thông báo liên quan':''} sẽ bị xóa vĩnh viễn ở cả phía admin và học sinh.</span>
   <div><button type="button" className="button quiet" disabled={busy} onClick={()=>setConfirming(false)}>Hủy</button>
    <button type="button" className="button tn-remove" disabled={busy} onClick={remove}>Xóa ghi chú</button></div>
  </div>}
  {error&&<span role="alert">{error}</span>}
  <NoteBody note={note}/>
  {!note.reply&&!confirming&&<>
   <label>Giải đáp cho học sinh<textarea rows={5} maxLength={5000} value={text} disabled={busy}
    onKeyDown={e=>{
     if(e.key!=='Enter'||e.shiftKey||e.ctrlKey||e.altKey||e.metaKey||e.nativeEvent.isComposing||e.nativeEvent.keyCode===229)return;
     e.preventDefault();
     if(!e.repeat)void send();
    }}
    onChange={e=>{setText(e.target.value);drafts.set(note.id,e.target.value);}}/></label>
   <button className="button primary" disabled={busy||!text.trim()} onClick={send}>{icon('send')} Gửi phản hồi</button>
  </>}
 </article>;
}

export function TrainingInbox({api}:{api:Api}){
 const {data,error,refresh}=useNotes<Ticket[]>(api,inbox);
 const [selected,select]=useState(0);
 const drafts=useRef(new Map<number,string>());
 const [search,filter]=useState('');
 const [status,setStatus]=useState('all');
 const rows=(data??[]).filter(n=>(status==='all'||(status==='done')===!!n.reply)&&
   [n.student,n.username,n.course,'Bài '+n.lesson,n.body].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
 const [checked,setChecked]=useState(new Set<number>());
 const [confirmation,confirmSelection]=useState('');
 const [deleting,setDeleting]=useState(false);
 const [feedback,setFeedback]=useState('');
 const ids=rows.filter(n=>checked.has(n.id)).map(n=>n.id);
 const all=rows.length>0&&ids.length===rows.length;
 const signature=ids.join(',');
 const confirming=!!signature&&confirmation===signature;
 function choose(next:Set<number>){
  setChecked(next);
  confirmSelection('');
  setFeedback('');
 }
 async function removeSelected(){
  if(!confirming||deleting)return;
  setDeleting(true);
  try{
   const result=await api<{deleted:number}>(inbox,'DELETE',{ids,status});
   for(const id of ids)drafts.current.delete(id);
   choose(new Set());
   setFeedback('Đã xóa '+result.deleted+' ghi chú.');
   window.dispatchEvent(new Event(eventName));
  }catch(e){
   setFeedback(message(e));
   confirmSelection('');
   refresh();
  }finally{setDeleting(false);}
 }
 const current=rows.find(n=>n.id===selected)??rows[0];
 useEffect(()=>{if(current)select(current.id);},[current?.id]);
 return <div className="tn-inbox">

  {error&&<div role="alert">{error}</div>}
  <div className="tn-panels">
   <section className="tile tn-list">
    <input type="search" aria-label="Tìm ghi chú" placeholder="Tìm học sinh, môn, bài, nội dung…" value={search} disabled={deleting} onChange={e=>{filter(e.target.value);choose(new Set());}}/>
    <div className="tn-tools"><select aria-label="Trạng thái phản hồi" value={status} disabled={deleting} onChange={e=>{setStatus(e.target.value);choose(new Set());}}>
     <option value="all">Tất cả ({data?.length??0})</option>
     <option value="waiting">Chờ trả lời ({data?.filter(n=>!n.reply).length??0})</option>
     <option value="done">Đã trả lời</option>
    </select><button className="button quiet" onClick={refresh}>Tải lại</button></div>
    <div className="tn-bulk">
     <label><input type="checkbox" checked={all} disabled={deleting||!rows.length}
      ref={el=>{if(el)el.indeterminate=!!ids.length&&!all;}}
      onChange={()=>choose(new Set(all?[]:rows.map(n=>n.id)))}/>
      Chọn tất cả theo bộ lọc ({rows.length})</label>
     {!!ids.length&&!confirming&&<button type="button" disabled={deleting} className="button tn-bulk-delete"
      onClick={()=>confirmSelection(signature)}>{icon('trash')} Xóa đã chọn ({ids.length})</button>}
    </div>
    {confirming&&<div className="tn-confirm" role="group" aria-label="Xác nhận xóa nhiều ghi chú">
     <strong>Xóa {ids.length} ghi chú đã chọn?</strong>
     <span>Ghi chú, phản hồi và thông báo liên quan sẽ bị xóa vĩnh viễn ở cả phía admin và học sinh.</span>
     <div><button type="button" className="button quiet" disabled={deleting} onClick={()=>confirmSelection('')}>Hủy</button>
      <button type="button" className="button tn-remove" disabled={deleting} onClick={removeSelected}>
       {deleting?'Đang xóa…':'Xóa '+ids.length+' ghi chú'}</button></div>
    </div>}
    {feedback&&<small role="status">{feedback}</small>}
    <div className="tn-items">{rows.map(n=><div className="tn-row" key={n.id}>
     <label><input type="checkbox" disabled={deleting} checked={checked.has(n.id)}
      aria-label={'Chọn ghi chú #'+n.id+' của '+n.student+' · Bài '+n.lesson}
      onChange={e=>{
       const next=new Set(checked);
       if(e.target.checked)next.add(n.id);else next.delete(n.id);
       choose(next);
      }}/></label>
     <button type="button" aria-pressed={current?.id===n.id} onClick={()=>select(n.id)}>
     <strong>{n.student} · {n.username}</strong><span>{n.course} · Bài {n.lesson}</span>
     <small>{fmtDate(n.sent)} · {n.reply?'Đã trả lời':'Chờ trả lời'}</small>
    </button></div>)}</div>
    {!rows.length&&!error&&<p>{data?'Không có ghi chú phù hợp.':'Đang tải…'}</p>}
   </section>
   {current&&<Reply key={current.id} api={api} note={current} drafts={drafts.current}/>}
  </div>
 </div>;
}

// The lesson popup only reads sent notes. Drafts belong to the Training screen.
export function TrainingHistory({api,course,lesson}:{api:Api;course:number;lesson:number}){
 const {data,error,refresh}=useNotes<Note[]>(api,'/training-notes/'+course+'/'+lesson);
 const [selected,select]=useState<number>();
 const groups=new Map<number,Note[]>();
 for(const note of data??[]){
  const rows=groups.get(note.sent);
  if(rows)rows.push(note);else groups.set(note.sent,[note]);
 }
 const times=[...groups.keys()];
 const index=selected===undefined?0:Math.max(0,times.indexOf(selected));
 const batch=groups.get(times[index]);
 return <section className="training-notes sent-notes" aria-label="Lịch sử ghi chú">
  {error&&<p role="alert">{error} <button type="button" onClick={refresh}>Thử lại</button></p>}
  {!error&&!data&&<p role="status">Đang tải ghi chú…</p>}
  {data&&!data.length&&<p>Chưa có ghi chú đã gửi. Em có thể gửi câu hỏi khi làm Training.</p>}
  {batch&&<Submission key={times[index]} notes={batch.slice().reverse()} index={index} total={times.length}
   change={i=>select(times[i])}/>}
 </section>;
}

function Submission({notes,index,total,change}:{notes:Note[];index:number;total:number;change:(i:number)=>void}){
 const [page,setPage]=useState(0);
 const [expanded,expand]=useState<number|null|undefined>();
 const pages=Math.ceil(notes.length/4);
 const current=Math.min(page,pages-1);
 const rows=notes.slice(current*4,current*4+4);
 const open=expanded===undefined?rows.find(n=>n.reply)?.id:expanded;
 const answered=notes.filter(n=>n.reply).length;
 const legacy=notes.length===1&&/^Câu \d+:/.test(notes[0].body)&&/\nCâu \d+:/.test(notes[0].body);
 const step=(delta:number)=>{
  setPage(current+delta);
  expand(undefined);
 };
 return <>
  <div className="sent-summary">
   <span>{icon('clock')}{fmtDate(notes[0].sent)}</span>
   <span className="sent-meter" aria-live="polite">
    {legacy?(answered?'Đã trả lời chung':'Chờ trả lời chung'):'Đã trả lời '+answered+'/'+notes.length+' câu'}
    {!legacy&&<progress aria-label="Số câu đã trả lời" value={answered} max={notes.length}/>}
   </span>
   <nav aria-label="Lượt gửi">
    <button type="button" aria-label="Lượt mới hơn" disabled={!index} onClick={()=>change(index-1)}>{icon('left')}</button>
    {index+1} / {total}
    <button type="button" aria-label="Lượt cũ hơn" disabled={index+1===total} onClick={()=>change(index+1)}>{icon('right')}</button>
   </nav>
  </div>
  <div className="sent-list">
   {rows.map(n=>{
    const match=legacy?null:/^(Câu \d+):\s*/.exec(n.body);
    const active=open===n.id;
    return <article key={n.id}>
     <button type="button" className="sent-question" aria-expanded={active}
      onClick={()=>expand(active?null:n.id)}>
      <strong>{match?.[1]??(legacy?'Nhiều câu':'Ghi chú')}</strong>
      <span>{n.body.slice(match?.[0].length??0)}</span>
      <b data-done={!!n.reply}>{icon(n.reply?'check':'clock')}{n.reply?'Đã trả lời':'Chờ trả lời'}</b>
      {icon('chevron')}
     </button>
     {active&&(n.reply?<div className="sent-answer">
      <strong>{icon('chat')} {legacy?'Admin · Phản hồi chung':'Admin'}</strong>
      {n.replied&&<small>{fmtDate(n.replied)}</small>}<p>{n.reply}</p>
     </div>:<p className="sent-wait">Admin chưa trả lời ghi chú này.</p>)}
    </article>;
   })}
  </div>
  {pages>1&&<nav aria-label="Trang câu hỏi">
   <button type="button" aria-label="Trang trước" disabled={!current} onClick={()=>step(-1)}>{icon('left')}</button>
   Trang {current+1} / {pages}
   <button type="button" aria-label="Trang sau" disabled={current+1===pages} onClick={()=>step(1)}>{icon('right')}</button>
  </nav>}
 </>;
}
