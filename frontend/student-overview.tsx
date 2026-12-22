import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {MemberAvatar} from './frames';
import {state,titleName} from './shared';
import {RankTag} from './journey';

type Row={id:number;name:string;position:number;coins:number;level:number};
type Summary={
 name:string;title?:string;room?:string;level:number;xp:number;progress:number;
 streak:{current:number;best:number};coins:number;balance?:number;subject:string;
 weekly:{position:number;coins:number}|null;
 stats:{training:number;testing:number;badges:{title:string;src:string}[]}|null;
};
const fmt=(v:number)=>v.toLocaleString('vi-VN');
function useRead<T>(url:string){
 const [result,set]=useState<{url:string;value?:T;error?:string}>();
 const [version,retry]=useState(0);
 useEffect(()=>{
  const c=new AbortController();
  fetch(url,{signal:c.signal,cache:'no-store'}).then(async r=>{
   const body=await r.json();
   if(!r.ok||body.error||body.lock)throw Error(body.error||body.lock||'Không thể tải dữ liệu.');
   if(!c.signal.aborted)set({url,value:body});
  }).catch(e=>{if(!c.signal.aborted)set({url,error:e.message})});
  return ()=>c.abort();
 },[url,version]);
 const current=result?.url===url?result:null;
 return {data:current?.value,status:current?.error?<p role="alert">{current.error} <button onClick={()=>{set(undefined);retry(v=>v+1)}}>Thử lại</button></p>:<p role="status">Đang tải…</p>};
}

export function StudentOverview({id,board}:{id:number;board?:string}){
 const {data:d,status}=useRead<Summary>('/api/community?student='+id+'&course='+state.course?.id+(board?'&board='+board:''));
 if(!d)return status;
 return <section className="member-summary">
  <div className="member-intro"><MemberAvatar owner={id}/><div>
   <strong>{d.name}</strong>{d.room&&<small>Lớp {d.room}</small>}
   <div>Cấp {d.level} · {fmt(d.xp)} EXP <RankTag level={d.level}/></div>
   {d.title&&<small>{d.title}</small>}
  </div></div>
  <div className="member-numbers">
   <div>🔥 Chuỗi học<b>{d.streak.current} ngày</b><small>Kỷ lục {d.streak.best} ngày</small></div>
   <div>🪙 Xu tích lũy<b>{fmt(d.coins)} xu</b><small>Tất cả các môn</small></div>
   {d.balance!=null&&<div>Ví hiện tại<b>{fmt(d.balance)} xu</b></div>}
  </div>
  {d.stats&&<>
   <strong>{d.subject}</strong>
   <div className="member-week"><b>🏆 {d.weekly?'Hạng '+d.weekly.position:'Chưa xếp hạng'}</b><span>{fmt(d.weekly?.coins??0)} xu tuần này</span></div>
   <p>Đã hoàn thành <b>{d.stats.training}</b> bài tập · Đạt <b>{d.stats.testing}</b> bài kiểm tra</p>
   <strong>Huy hiệu đã đạt ({d.stats.badges.length})</strong>
   {d.stats.badges.length?<div className="member-badges">{d.stats.badges.map((b,i)=><div key={i}><img loading="lazy" src={b.src} alt=""/>{b.title}</div>)}</div>:<p>Chưa có huy hiệu trong khóa học này.</p>}
  </>}
 </section>
}

export function BoardDialog({initial,close}:{initial:string;close:()=>void}){
 const ref=useRef<HTMLDialogElement>(null);
 const [period,change]=useState(initial),[selected,view]=useState<number>();
 const [term,search]=useState('');
 const {data,status}=useRead<Row[]>('/api/ranking?levels=1&all=1&course='+state.course?.id+'&period='+period);
 const mine=state.user!.id,me=data?.find(p=>p.id===mine);
 const unit=period==='points'?'điểm':'xu';
 const visible=data?.filter(p=>p.name.toLocaleLowerCase('vi').includes(term.trim().toLocaleLowerCase('vi')));
 const last=useRef<HTMLButtonElement|null>(null);
 const back=()=>{view(undefined);requestAnimationFrame(()=>last.current?.focus({preventScroll:true}))};
 useEffect(()=>{const el=ref.current!;el.showModal();return ()=>el.close()},[]);
 return createPortal(<dialog className="member-board" ref={ref} aria-label="Bảng xếp hạng chi tiết"
  onCancel={e=>{e.preventDefault();selected?back():close()}} onClick={e=>{if(e.target===ref.current)close()}}>
  <div>
   <div className="member-head">{selected?<button onClick={back}>← Bảng xếp hạng</button>:<strong>🏆 Bảng xếp hạng</strong>}<button aria-label="Đóng" onClick={close}>✕</button></div>
   {selected&&<div className="member-scroll"><StudentOverview id={selected} board={period}/></div>}
   <div hidden={!!selected}>
    <div className="member-filter">
     <select aria-label="Loại xếp hạng" value={period} onChange={e=>{change(e.target.value);search('')}}>
      <option value="week">Xu tuần này · {state.course?.name}</option>
      <option value="points">Điểm tích lũy · Tất cả các môn</option>
      <option value="coins">Xu tích lũy · Tất cả các môn</option>
     </select>
     <input type="search" aria-label="Tìm học sinh" placeholder="Tìm học sinh…" value={term} onChange={e=>search(e.target.value)}/>
    </div>
    <button className="member-row own" onClick={e=>{last.current=e.currentTarget;view(mine)}}><MemberAvatar owner={mine}/><span>{titleName()} · Bạn<small>{!data?'Hồ sơ của tôi':me?'Hạng '+me.position:'Chưa xếp hạng'}</small></span>{me&&<b>{fmt(me.coins)} {unit}</b>} ›</button>
    <div className="member-scroll">
     {!data?status:!visible?.length?<p>{term?'Không tìm thấy học sinh.':'Chưa có học sinh được xếp hạng.'}</p>:visible.map(p=>
      <button className="member-row" key={p.id} onClick={e=>{last.current=e.currentTarget;view(p.id)}}>
       <b>{['','🥇','🥈','🥉'][p.position]||'#'+p.position}</b><MemberAvatar owner={p.id}/>
       <span>{p.name}<small>Cấp {p.level||1}</small></span><b>{fmt(p.coins)} {unit}</b> ›
      </button>)}
    </div>
   </div>
  </div>
 </dialog>,document.body);
}
