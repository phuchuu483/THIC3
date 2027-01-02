import {GuestInbox,useSupport,supportTarget} from './support-chat';
import {thumbnail} from './thumbnails';
import {MemberAvatar} from './frames';
import {softIcon} from './admin-icons';
import {TrainingInbox,usePendingNotes} from './training-notes';
import type {Api} from './studio-model';
import { useState, useEffect, type ReactNode } from 'react';
import { icon, state, fmtDate } from './shared';
import type { Thread } from './types';

const folders = [
  ['chat','Tất cả thư'], ['clock','Chưa đọc'], ['check','Đã đọc'],
  ['send','Đã trả lời'], ['edit','Thư nháp'], ['bookmark','Thư gắn sao'], ['group','Danh bạ'],
];
const labels = ['Hỗ trợ người dùng','Công việc','Khác'];
type Notes = Record<number,{star?:boolean; label?:string; draft?:string}>;
const fullName = (u:Thread) => (u.last+' '+u.first).trim() || u.username;
function avatar(u:Thread) {
  return <MemberAvatar owner={u.id}><span className="mail-avatar" style={{background:['#dcefd5','#ffead5','#e1eafa','#f4e1ee'][u.id%4]}}>
    {fullName(u).split(/\s+/).slice(-2).map(x=>x[0]).join('').toUpperCase()}
  </span></MemberAvatar>;
}

export function AdminInbox({threads, panel, refresh, api,initialNotes=false}:{
  initialNotes?:boolean;
  api:Api;
  threads:Thread[] | null;
  panel:(owner:{id:number;name:string}, draft?:string)=>ReactNode;
  refresh:()=>void;
}) {
  const key = 'admin-inbox:'+state.user?.id;
  const [notes,setNotes] = useState<Notes>(() => {
    try {return JSON.parse(sessionStorage.getItem(key)||'{}') || {}} catch {return {}}
  });
  const [guest,showGuest]=useState(!!supportTarget());
  const support=useSupport();
  useEffect(()=>{
   const open=()=>{if(supportTarget()){showGuest(true);showTraining(false)}};
   window.addEventListener('support-target',open);
   return ()=>window.removeEventListener('support-target',open);
  },[]);
  const [training,showTraining]=useState(initialNotes);
  const [visited,setVisited]=useState(initialNotes);
  const pending=usePendingNotes(api);
  const [folder,setFolder] = useState(0);
  const [query,setQuery] = useState('');
  const [oldest,setOldest] = useState(false);
  const [page,setPage] = useState(0);
  const [selected,select] = useState<number>();
  const active = threads?.find(u=>u.id===selected);
  useEffect(()=>{if(active&&!training&&!guest) refresh()},[active?.id,training,guest]);
  useEffect(()=>{try {sessionStorage.setItem(key,JSON.stringify(notes))} catch {}},[key,notes]);
  function update(id:number, change:Notes[number]) {
    setNotes(prev=>({...prev,[id]:{...prev[id],...change}}));
  }
  function matches(u:Thread,i:number) {
    const n=notes[u.id];
    switch(i) {
      case 0:return u.body!=null;
      case 1:return u.unread>0;
      case 2:return !u.unread && u.body!=null;
      case 3:return !!u.reply;
      case 4:return !!n?.draft;
      case 5:return !!n?.star;
      case 6:return true;
      default:return n?.label===labels[i-7];
    }
  }
  const all=threads||[];
  const rows=all.filter(u=>matches(u,folder) && [fullName(u),u.username,u.body].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  if(oldest) rows.reverse();
  const last=Math.max(0,Math.ceil(rows.length/10)-1);
  const current=Math.min(page,last);
  function filter(title:string,i:number,symbol:string) {
    const count=all.filter(u=>matches(u,i)).length;
    return <button key={i} aria-pressed={folder===i} onClick={()=>{setFolder(i);setQuery('');setPage(0);select(undefined)}}>
      {icon(symbol)}{title}<b>{count}</b>
    </button>;
  }
  function star(id:number) {
    return <button className="mail-star" aria-label="Gắn sao" aria-pressed={!!notes[id]?.star}
      onClick={()=>update(id,{star:!notes[id]?.star})}>{notes[id]?.star?'★':'☆'}</button>;
  }
  const unread=all.reduce((sum,t)=>sum+t.unread,0);
  return <div className="mail-workspace" data-inbox="">
   <div className="mail-tabs" role="group" aria-label="Loại thư">
    <button type="button" aria-pressed={!training&&!guest} onClick={()=>{showGuest(false);showTraining(false)}}>
      {softIcon('mail')} Tin nhắn {unread>0&&<b>{unread}</b>}
    </button>
    <button type="button" aria-pressed={training} onClick={()=>{showGuest(false);setVisited(true);showTraining(true)}}>
      {softIcon('edit')} Ghi chú Training {pending? <b aria-label={pending+' ghi chú chờ trả lời'}>{pending}</b>:null}
    </button>
    <button type="button" aria-pressed={guest} onClick={()=>{showGuest(true);showTraining(false)}}>Khách {support.count>0&&<b>{support.count}</b>}</button>
   </div>
   {guest&&<GuestInbox/>}
   {visited&&<div className="mail-notes" hidden={!training}><TrainingInbox api={api}/></div>}
   {!training&&!guest&&<div className={'mail-grid'+(active?' reading':'')}>
    <nav aria-label="Thư mục">
      {folders.map(([symbol,title],i)=>filter(title,i,symbol))}
      <strong>Thẻ (Nhãn)</strong>
      {labels.map((title,i)=>filter(title,i+7,'layers'))}
    </nav>
    <section className="mail-list">
      <label>{icon('search')}<input type="search" placeholder="Tìm trong hộp thư…" aria-label="Tìm trong hộp thư"
        value={query} onChange={e=>{setQuery(e.target.value);setPage(0)}}/></label>
      <div className="mail-tools"><strong>{rows.length} người dùng</strong>
        <select aria-label="Sắp xếp" value={Number(oldest)} onChange={e=>{setOldest(e.target.value==='1');setPage(0)}}>
          <option value="0">Mới nhất</option><option value="1">Cũ nhất</option>
        </select>
      </div>
      <div className="mail-scroll" key={current+'-'+folder+query+oldest}>
        {rows.slice(current*10,current*10+10).map(u=><div key={u.id} className="mail-row" aria-current={u.id===selected}>
          {star(u.id)}
          <button onClick={()=>select(u.id)}>
            {avatar(u)}
            <span><strong>{fullName(u)} ({u.username})</strong>
              <small>{u.sent?fmtDate(u.sent):'Chưa có tin nhắn'}</small>
              <span>{notes[u.id]?.draft?'Nháp: '+notes[u.id].draft:(u.reply?'Bạn: ':'')+ (u.body??'Bắt đầu trò chuyện')}</span>
            </span>
            {!!u.unread && <b>{u.unread}</b>}
          </button>
        </div>)}
        {!rows.length && <p>{!threads?'Đang tải…':!folder&&!query?'Chưa có tin nhắn. Mở Danh bạ để bắt đầu trò chuyện.':'Không có kết quả.'}</p>}
      </div>
      <footer><button aria-label="Trang trước" disabled={!current} onClick={()=>setPage(current-1)}>{icon('left')}</button>
        Trang {current+1} / {last+1}
        <button aria-label="Trang sau" disabled={current===last} onClick={()=>setPage(current+1)}>{icon('right')}</button></footer>
    </section>
    <section className="mail-reader" key={active?.id} onInput={e=>{
      if(active && e.target instanceof HTMLTextAreaElement) update(active.id,{draft:e.target.value});
    }} onReset={()=>{if(active) update(active.id,{draft:''})}}>
      {active ? <>
        <div className="mail-who">
          <button className="mail-back" aria-label="Về danh sách" onClick={()=>select(undefined)}>{icon('left')}</button>
          {avatar(active)}<div><strong>{fullName(active)}</strong><small>@{active.username}</small></div>
          {star(active.id)}
          <select aria-label="Nhãn" value={notes[active.id]?.label||''} onChange={e=>update(active.id,{label:e.target.value})}>
            <option value="">Gắn nhãn</option>{labels.map(l=><option key={l}>{l}</option>)}
          </select>
        </div>
        <div className="mail-body">{panel({id:active.id,name:fullName(active)},notes[active.id]?.draft)}</div>
      </> : <div className="mail-empty"><img src={thumbnail('/assets/notice-postcat.png')} alt=""/>
        <strong>Chọn cuộc trò chuyện</strong><span>Mở một tin nhắn để đọc và trả lời.</span>
        <button onClick={()=>{setFolder(6);setQuery('');setPage(0)}}>{icon('group')} Mở danh bạ</button></div>}
    </section>
   </div>}
  </div>;
}
