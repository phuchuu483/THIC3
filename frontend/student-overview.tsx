import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {MemberAvatar} from './frames';
import {state,titleName} from './shared';
import {Companion} from './companion';
import {Scene} from './theme-art';
import {skin} from './festival';
import {RankTag} from './journey';

type Row={id:number;name:string;position:number;previousPosition?:number;avatar?:string;coins:number;level:number};
type Summary={
 greetings?:string[];name:string;title?:string;room?:string;level:number;xp:number;progress:number;
 streak:{current:number;best:number};coins:number;balance?:number;subject:string;
 weekly:{position:number;previousPosition?:number;avatar?:string;coins:number}|null;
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

export function StudentOverview({id,board,course=state.course?.id}:{id:number;course?:number;board?:string}){
 const {data:d,status}=useRead<Summary>('/api/community?student='+id+'&course='+course+(board?'&board='+board:''));
 if(!d)return status;
 return <section className="member-summary">
  <div className="member-intro"><MemberAvatar owner={id}/><div>
   <strong>{d.name}</strong>{d.room&&<small>Lớp {d.room}</small>}
   <div>Cấp {d.level} · {fmt(d.xp)} EXP <RankTag level={d.level}/></div>
   {d.title&&<small>{d.title}</small>}
  </div></div>
  {board&&d.greetings?.length?<BoardInvite target={id} greetings={d.greetings}/>:null}
  <div className="member-numbers">
   <div>🔥 Chuỗi học<b>{d.streak.current} ngày</b><small>Kỷ lục {d.streak.best} ngày</small></div>
   <div>🪙 Xu tích lũy<b>{fmt(d.coins)} xu</b><small>Tất cả các môn</small></div>
   {d.balance!=null&&<div>Ví hiện tại<b>{fmt(d.balance)} xu</b></div>}
  </div>
  {d.stats&&<>
   <strong>{d.subject}</strong>
   <div className="member-week"><b>🏆 {d.weekly?'Hạng '+d.weekly.position:'Chưa xếp hạng'}</b><span>{fmt(d.weekly?.coins??0)} xu tuần này</span></div>
   <p>Đã hoàn thành <b>{d.stats.training}</b> bài Training · Đạt <b>{d.stats.testing}</b> bài Testing</p>
   <strong>Huy hiệu đã đạt ({d.stats.badges.length})</strong>
   {d.stats.badges.length?<div className="member-badges">{d.stats.badges.map((b,i)=><div key={i}><img loading="lazy" src={b.src} alt=""/>{b.title}</div>)}</div>:<p>Chưa có huy hiệu trong khóa học này.</p>}
  </>}
 </section>
}

function BoardInvite({target,greetings}:{target:number;greetings:string[]}){
 const [hello,greet]=useState(greetings[0]),[agree,check]=useState(false);
 const [busy,wait]=useState(false),[sent,done]=useState(false),[error,warn]=useState('');
 async function invite(){
  if(!agree||busy)return;
  wait(true);warn('');
  try{
   const res=await fetch('/api/community',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'invite',target,hello,agree})});
   const body=await res.json();
   if(!res.ok||body.error)throw Error(body.error||'Không thể gửi lời mời.');
   done(true);
  }catch(e){warn(e instanceof Error?e.message:'Không thể gửi lời mời.')}finally{wait(false)}
 }
 return sent?<strong role="status">✓ Đã gửi lời mời kết bạn</strong>:<details className="rb-invite">
  <summary>＋ Kết bạn</summary>
  <select aria-label="Lời chào" value={hello} onChange={e=>greet(e.target.value)}>{greetings.map(g=><option key={g}>{g}</option>)}</select>
  <label><input type="checkbox" checked={agree} onChange={e=>check(e.target.checked)}/> Mình cam kết nói lời tử tế, giúp bạn học và giữ kín thông tin riêng tư.</label>
  {error&&<p role="alert">{error}</p>}
  <button disabled={!agree||busy} onClick={invite}>{busy?'Đang gửi…':'Gửi lời mời'}</button>
 </details>;
}
function Shift({row}:{row:Row}){
 if(!row.previousPosition||row.previousPosition===row.position)return null;
 const diff=row.previousPosition-row.position;
 return <small className="rb-shift" data-up={diff>0} title={'Kỳ trước hạng '+row.previousPosition}>{diff>0?'▲':'▼'}{Math.abs(diff)}</small>
}
const fold=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').trim();
export function BoardDialog({initial,close,level}:{initial:string;close:()=>void;level?:number}){
 const ref=useRef<HTMLDialogElement>(null);
 const [metric,change]=useState(initial==='points'?'points':'coins');
 const [time,when]=useState(initial==='week'?'week':'total');
 const [picked,choose]=useState(initial==='week'?state.course!.id:0);
 const [selected,view]=useState<number>(),[term,search]=useState('');
 const majors=new Map(state.courses.map(c=>[c.major,c]));
 const scope=(picked<0?majors.has(-picked):state.courses.some(c=>c.id===picked))?picked:0;
 const course=(scope<0?majors.get(-scope)?.id:scope)||state.course!.id;
 const period=[time,metric,scope<0?'major':scope?'course':'global'].join('-');
 const {data,status}=useRead<Row[]>('/api/ranking?levels=1&all=1&course='+course+'&period='+period);
 const mine=state.user!.id,me=data?.find(p=>p.id===mine);
 const unit=metric==='points'?'điểm':'xu',q=fold(term);
 const visible=q?data?.filter(p=>fold(p.name).includes(q)):data;
 const last=useRef<HTMLButtonElement|null>(null);
 const open=(button:HTMLButtonElement,id:number)=>{last.current=button;view(id)};
 const back=()=>{view(undefined);requestAnimationFrame(()=>last.current?.focus({preventScroll:true}))};
 useEffect(()=>{const el=ref.current!;el.showModal();return ()=>el.close()},[]);
 const theme=state.home?.ui?.theme;
 const themeName=skin(theme?.scene);
 return createPortal(<dialog className="member-board rb" ref={ref} data-kit={themeName} data-festival={themeName} aria-label="Bảng xếp hạng chi tiết"
  onCancel={e=>{e.preventDefault();selected?back():close()}} onClick={e=>{if(e.target===ref.current)close()}}>
  <div className="rb-inner">
   <div className="rb-cover">
    {theme&&<Scene scene={theme.scene} className="tp-view"/>}
    {selected?<button className="rb-back" onClick={back}>← Bảng xếp hạng</button>:<h2><span aria-hidden>🏆</span> Bảng xếp hạng</h2>}
    <Companion theme={theme}/>
    <button className="rb-close" aria-label="Đóng" onClick={close}>×</button>
   </div>
   {selected&&<div className="rb-profile"><StudentOverview id={selected} board={period} course={course}/></div>}
   <div hidden={!!selected} className="rb-main">
    <div className="rb-tools">
     <select aria-label="Loại xếp hạng" value={metric} onChange={e=>change(e.target.value)}>
      <option value="points">🏅 Điểm tích lũy</option><option value="coins">🪙 Xu tích lũy</option>
     </select>
     <select aria-label="Ngành hoặc môn học" value={scope} onChange={e=>choose(Number(e.target.value))}>
      <option value={0}>Tất cả các môn</option>
      <optgroup label="Ngành học">{[...majors].map(([id,c])=><option key={id} value={-id}>Ngành · {c.majorName}</option>)}</optgroup>
      <optgroup label="Môn học">{state.courses.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>
     </select>
     <select aria-label="Thời gian" value={time} onChange={e=>when(e.target.value)}>
      <option value="week">Tuần này</option><option value="month">Tháng này</option><option value="total">Toàn thời gian</option>
     </select>
     <input type="search" aria-label="Tìm học sinh" placeholder="Tìm học sinh…" value={term} onChange={e=>search(e.target.value)}/>
    </div>
    {data?.length&&!q?<div className="rb-stage" aria-label="Bục vinh danh">
     {[2,1,3].map(rank=>{
      const p=data[rank-1];
      return <button key={rank} disabled={!p} data-place={rank} onClick={e=>p&&open(e.currentTarget,p.id)}>
       {p?<><span className="rb-portrait">{rank===1&&<i aria-hidden>👑</i>}<MemberAvatar owner={p.id} src={p.avatar}/></span>
        <b title={p.name}>{p.name}</b><strong>{fmt(p.coins)} {unit}</strong></>:
        <><span className="rb-blank" aria-hidden>♙</span><b>Chưa có hạng {rank}</b><strong>—</strong></>}
       <span className="rb-step">{rank}</span>
      </button>
     })}
    </div>:null}
    <div className="rb-list" key={period+':'+course+':'+term}>
     <div className="rb-line rb-label"><span>Hạng</span><span>Học sinh</span><span>Cấp độ</span><span>{metric==='points'?'Điểm':'Xu'} tích lũy</span></div>
     {!data?status:!visible?.length?<p>{q?'Không tìm thấy học sinh.':'Chưa có học sinh được xếp hạng.'}</p>:visible.map(p=>
      <button className="rb-line" key={p.id} onClick={e=>open(e.currentTarget,p.id)}>
       <span>{['','🥇','🥈','🥉'][p.position]||p.position}<Shift row={p}/></span>
       <span><MemberAvatar owner={p.id} src={p.avatar}/><b>{p.name}<small className="rb-mobile-level">Cấp {p.level||1}</small></b></span>
       <span>Cấp {p.level||1}</span><strong>{fmt(p.coins)}</strong><span>›</span>
      </button>)}
    </div>
    <button className="rb-line rb-self" onClick={e=>open(e.currentTarget,mine)}>
     <span>{me?'#'+me.position:'—'}</span><span><MemberAvatar owner={mine}/><b>{titleName()}</b><small>Bạn</small></span>
     <span>{(level||me?.level)?'Cấp '+(level||me?.level):''}</span>
     <strong>{!data?'—':me?fmt(me.coins)+' '+unit:'Chưa xếp hạng'}</strong><span>›</span>
    </button>
   </div>
  </div>
 </dialog>,document.body);
}
