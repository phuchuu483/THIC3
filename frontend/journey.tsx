import {useEffect,useId,useRef,useState} from 'react';
import type {FinishedAttempt} from './types';
import type {Learning} from './rewards';

import {levelTitles} from '../level-titles.mjs';
import {state} from './shared';
import {Companion} from './companion';

const thresholds=Object.keys(levelTitles).map(Number);
const names=Object.values(levelTitles);
const hues=['#526176','#207342','#175ab3','#087468','#6742b5','#aa500c','#aa2544','#946100','#6431a8','#9b4600'];
const band=(level:number)=>Math.max(0,thresholds.filter(n=>level>=n).length-1);
export function RankTag({level}:{level?:number}){
 if(!level)return null;
 const i=band(level);
 return <span className="journey-rank" data-rare={i>=5} style={{color:hues[i]}}>✦ {names[i]}</span>;
}
type Makeup={previous:number;target:number;done:number;restored?:number};
export type Receipt={from:number;to:{level:number;progress:number};base:number;study:number;awards:{title:string;xp:number}[];prizes:{entry:string;title:string;amount:number}[];recovery?:Makeup|null};
export type Extra={
 honorsEnabled?:boolean;
 makeup?:Makeup|null;
 costs:number[];road:{level:number;product:string;coins:number}[];levelCoins:number;
 marks:{days:number;coins:number;xp:number;product?:string}[];wrong:{lesson:number;n:number}[];
 rest:{prices:Record<string,number>;allowed:Record<string,boolean>;shield:boolean;planned:boolean;day:number};
 event:{pet?:string;name:string;end:number;xp:number;coins:number;xpCap:number;coinCap:number}|null
};
function chime(){
 try{
  const ctx=new AudioContext();
  [523,659,784,1046].forEach((hz,i)=>{
   const t=ctx.currentTime+i*.1,o=ctx.createOscillator(),g=ctx.createGain();
   o.frequency.value=hz;g.gain.setValueAtTime(.055,t);g.gain.exponentialRampToValueAtTime(.0001,t+.4);
   o.connect(g);g.connect(ctx.destination);o.start(t);o.stop(t+.42);
  });
  setTimeout(()=>void ctx.close(),950);
 }catch{/* Optional audio. */}
}
function Celebration({r}:{r:Receipt}){
 const ref=useRef<HTMLDialogElement>(null);
 const [sound,toggle]=useState(()=>{try{return localStorage.getItem('lumi-level-sound')==='on'}catch{return false}});
 useEffect(()=>{
  const el=ref.current!;
  const id=requestAnimationFrame(()=>{if(el.isConnected){el.showModal();if(sound)chime()}});
  return ()=>{cancelAnimationFrame(id);el.close()};
 },[]);
 const gifts=r.prizes.filter(p=>p.entry.startsWith('level:')||p.entry.startsWith('shop:'));
 return <dialog ref={ref} className="journey-up" aria-label="Chúc mừng thăng cấp">
  <div className="journey-stars" aria-hidden>{Array.from({length:16},(_,i)=><i key={i} style={{left:(i*37%100)+'%',animationDelay:(i%6)*.1+'s'}}/>)}</div>
  <div className="lv-bursts" aria-hidden>{[0,1,2].map(i=><i key={i}/>)}</div>
  <Medal level={r.to.level} hero/><h2>Chúc mừng thăng cấp!</h2>
  <strong>Cấp {r.from} → {r.to.level}</strong><RankTag level={r.to.level}/>
  <p>{gifts.length?gifts.map(g=>g.amount?'+'+g.amount+' xu':g.title).join(' · '):'Bạn vừa tiến thêm một bước trên hành trình học tập.'}</p>
  <button type="button" className="button primary" onClick={()=>ref.current?.close()}>Xem kết quả</button>
  <button type="button" className="journey-sound" aria-pressed={sound} onClick={()=>{
   toggle(!sound);if(!sound)chime();try{localStorage.setItem('lumi-level-sound',sound?'off':'on')}catch{}
  }}>Âm thanh {sound?'bật':'tắt'}</button>
 </dialog>
}
export function MakeupCard({progress:m,course}:{progress?:Makeup|null;course?:number}){
 if(!m)return null;
 return <div className="streak-makeup" role="status">
  <div><strong>🔥 {m.restored?'Đã nối lại chuỗi · '+m.restored+' ngày':'Làm bù để lấy lại chuỗi '+m.previous+' ngày'}</strong>
   {!m.restored&&<p>Em đã nghỉ {m.target} ngày. Mỗi lượt Training trả lời đủ câu và nộp bài sẽ bù 1 ngày. Hãy học liên tiếp đến khi đủ bài.</p>}
   <div><progress aria-label="Tiến độ làm bù" max={m.target} value={m.done}/><b>{m.done}/{m.target} bài</b></div>
  </div>
  {course&&!m.restored&&<button className="button primary" data-action="course" data-mode="training" data-id={course}>Chọn bài Training →</button>}
 </div>
}
export function RewardSummary({attempt:a}:{attempt:FinishedAttempt}){
 if(a.rewardPending)return <p role="status">Đã lưu bài. Đang chờ máy chủ xác nhận phần thưởng. Em có thể xem lại trong Lịch sử.</p>;
 const r=a.receipt;
 if(!r)return null;
 const coins=r.prizes.reduce((sum,p)=>sum+p.amount,0);
 return <section className="journey-receipt">
  {r.to.level>r.from&&<Celebration r={r}/>}
  <MakeupCard progress={r.recovery}/>
  <div className="journey-totals"><b>+{a.points} điểm</b><b>+{a.xp} EXP</b><b>+{coins} xu</b></div>
  <div className="journey-bar"><b>Cấp {r.to.level}</b><progress max="100" value={r.to.progress}/>{r.to.level===100?'MAX':r.to.progress+'%'}</div>
  {(a.rate??100)<100&&<p>Thưởng làm lại còn {a.rate}%. Tỷ lệ trở về 100% lúc 0 giờ Việt Nam.</p>}
  <details><summary>Chi tiết phần thưởng</summary>
   {a.mode!=='training'&&<p>{r.base} điểm cơ bản {a.correct===a.size?'× 2 ':''}× {a.rate}% = {a.points} điểm (làm tròn xuống)</p>}
   <div>Làm bài <b>+{r.study} EXP</b></div>
   {r.awards.filter(t=>t.xp).map((t,i)=><div key={i}>{t.title}<b>+{t.xp} EXP</b></div>)}
   {r.prizes.map(p=><div key={p.entry}>{p.title}<b>{p.amount?'+'+p.amount+' xu':'Đã nhận'}</b></div>)}
  </details>
 </section>
}
export function EventStrip({event:e}:{event:Extra['event']}){
 const [now,tick]=useState(Date.now);
 useEffect(()=>{if(!e)return;const timer=setInterval(()=>tick(Date.now()),1000);return ()=>clearInterval(timer)},[e]);
 if(!e||now>=e.end)return null;
 const seconds=Math.floor((e.end-now)/1000);
 return <div className="journey-event"><b>✦ {e.name} · EXP ×{e.xp} · Xu ×{e.coins}</b>
  <span>Còn {[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(x=>String(x).padStart(2,'0')).join(':')}</span>
  {e.pet&&<small>Hoàn thành đủ câu một bài Training hoặc Testing trong sự kiện để nhận {e.pet} khi còn quà.</small>}
  <small>Mỗi ngày thêm tối đa {e.xpCap} EXP làm bài và {e.coinCap} xu thưởng bài.</small></div>
}
const choices:Record<string,string>={free:'Nghỉ hôm nay',freeze:'Đóng băng hôm nay',shield:'Mua lá chắn',restore:'Khôi phục hôm qua'};
function Rest({rest,refresh}:{rest:Extra['rest'];refresh:()=>void}){
 const [busy,lock]=useState(false),[notice,say]=useState('');
 async function use(kind:string){
  const price=rest.prices[kind];
  if(busy||!confirm(choices[kind]+' · '+price+' xu?'))return;
  lock(true);
  try{
   const res=await fetch('/api/student-rewards',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action:'rest',kind,price,day:rest.day})});
   if(!res.ok)throw Error((await res.json()).error);
   say('Đã cập nhật bảo vệ chuỗi.');refresh();
  }catch(e){say(e instanceof Error?e.message:'Hãy thử lại.')}finally{lock(false)}
 }
 return <details><summary>Bảo vệ chuỗi {rest.shield?'· Có lá chắn':''}</summary>
  <p>Nghỉ miễn phí 1 ngày mỗi 30 ngày. Đóng băng tối đa 1 lần/7 ngày. Lá chắn tự bảo vệ một ngày nghỉ khi bạn học lại hôm sau. Khôi phục chỉ áp dụng cho hôm qua, 1 lần/30 ngày.</p>
  <p>Ngày nghỉ giữ chuỗi, không tính là ngày học. Hãy hoàn thành bài trước khi hết ngày kế tiếp.</p>
  {Object.keys(choices).map(k=><button type="button" key={k} className="button" disabled={busy||!rest.allowed[k]} onClick={()=>void use(k)}>{choices[k]} · {rest.prices[k]} xu</button>)}
  <p role="status">{notice}</p></details>
}
const gems=['#1787ff','#00b7b1','#13bc77','#923bf7','#216af3','#00bcf0','#ba53ff','#00a68f','#ee4bb8','#ff9b09'];
function Medal({level,hero=false}:{level:number;hero?:boolean}){
 const id=useId(),step=(level-1)%10;
 const metal=hero||step>=3?'#ef8b03':'#6589c6',gem=hero?'#ac42ea':gems[step];
 const star='60,15 73,42 104,46 81,68 87,99 60,84 33,99 39,68 16,46 47,42';
 return <svg className="lv-medal" viewBox="0 0 120 110" aria-hidden>
  <defs>
   <linearGradient id={id+'m'} x2="0" y2="1">
    {['#fffddf',metal,'white',metal,'#fff6be',metal].map((c,i)=><stop key={i} offset={i/5} stopColor={c}/>)}
   </linearGradient>
   <radialGradient id={id+'g'} cx=".4" cy=".27" r=".8">
    <stop stopColor="white"/><stop offset=".44" stopColor={gem}/><stop offset="1" stopColor="#30165d"/>
   </radialGradient>
  </defs>
  <g fill={'url(#'+id+'m)'} stroke={metal} strokeWidth="1.4" strokeLinejoin="round">
   {[false,true].map(flip=><g key={String(flip)} transform={flip?'translate(120) scale(-1 1)':undefined}>
    <path d="M43 86Q19 86 12 69L23 70Q7 66 5 49L18 56Q2 44 3 26Q21 41 39 39Z"/>
   </g>)}
   {(hero||step>=5)&&<path d="M39 30L32 7L49 18L60 2L71 18L88 7L81 30Z"/>}
   <circle cx="60" cy="59" r="39"/>
   <circle cx="60" cy="59" r="32" fill={gem}/>
   <polygon points={star}/>
   <polygon points={star} transform="translate(12 12) scale(.8)" fill={'url(#'+id+'g)'}/>
   <path d="M60 27L60 58L31 50L51 47Z M60 58L75 86L60 77Z" stroke="none" fill="#fff8"/>
  </g>
  {hero&&<text x="60" y="71" textAnchor="middle" fontSize="29" fontWeight="1000" stroke="#832e00" strokeWidth="4" paintOrder="stroke" fill="#fff68c">{level}</text>}
 </svg>
}
function Recovery({m,close}:{m:Makeup;close:()=>void}){
 const home=state.home;
 return <div className="lv-recovery">
  <span aria-hidden>🔥</span>
  {m.restored?<b>Đã nối lại chuỗi {m.restored} ngày</b>:<>
   <div><b>Khôi phục chuỗi {m.previous} ngày</b>
    <p>Hoàn thành và nộp {m.target} bài Training để bù {m.target} ngày đã nghỉ.</p>
    <div className="lv-meter">
     {m.target<=14?<div aria-hidden>{Array.from({length:m.target},(_,i)=><i key={i} data-done={i<m.done}/>)}</div>
      :<progress aria-label="Bài đã bù" value={m.done} max={m.target}/>}
     <strong>{m.done}/{m.target} bài</strong>
    </div>
   </div>
   {home&&home.ui?.flags.training!==false&&<button type="button" data-action="course" data-mode="training" data-id={home.course.id} onClick={close}>Làm Training →</button>}
  </>}
 </div>
}
export function LevelTrail({level,remaining,open}:{level:number;remaining:number;open:()=>void}){
 // Keep the current level in the middle until the first or last two levels.
 const first=Math.max(1,Math.min(96,level-2));
 return <section className="lv-trail" aria-label="Hành trình thăng cấp">
  <Medal level={level} hero/>
  <div className="lv-caption">
   <h3>Hành trình thăng cấp</h3>
   <div><RankTag level={level}/><span>{level===100?'Đã đạt cấp tối đa ✓':'Còn '+remaining.toLocaleString('vi-VN')+' EXP đến cấp '+(level+1)}</span></div>
  </div>
  <ol className="lv-path" aria-label="Các cấp gần đây">
   {Array.from({length:5},(_,i)=>{
    const n=first+i,locked=n>level;
    return <li key={n} aria-current={n===level?'step':undefined} data-locked={locked}>
     <div><Medal level={n}/><span aria-hidden>{locked?'🔒':'✓'}</span></div>
     <b>Cấp {n}</b><span className="lv-status">{locked?'Chưa mở':'Đã đạt'}</span>
    </li>
   })}
  </ol>
  <button type="button" aria-haspopup="dialog" onClick={open}>Xem chi tiết <span aria-hidden>→</span></button>
 </section>
}

export function Journey({level,learning:r,frames,refresh,streak}:{level:number;learning:Learning;frames:{name:string;level:number}[];refresh:()=>void;streak:number}){
 const ref=useRef<HTMLDialogElement>(null);
 const [start,range]=useState(1),[selected,select]=useState(0),[chain,showChain]=useState(false);
 if(!r.road)return null;
 function page(n:number){range(n);select(0)}
 function open(){page(Math.floor((level-1)/10)*10+1);showChain(false);ref.current?.showModal()}
 const close=()=>ref.current?.close();
 const gift=r.road.find(g=>g.level===selected);
 const coins=selected>1?(gift?.coins||0)+r.levelCoins:0;
 const need=r.needed-r.current+Array.from({length:Math.max(0,selected-level-1)},(_,j)=>r.costs[band(level+1+j)]).reduce((a,b)=>a+b,0);
 const prizes=[coins?coins+' xu':'',gift?.product,levelTitles[selected]&&'Danh hiệu '+levelTitles[selected],...frames.filter(f=>f.level===selected).map(f=>'Khung '+f.name)].filter(Boolean);
 return <div className="journey-entry">
 <LevelTrail level={level} remaining={r.needed-r.current} open={open}/>
 <dialog className="journey-map lv-map" ref={ref} aria-label="Hành trình thăng cấp">
  <div className="lv-sky">
   <div><h2>Hành trình thăng cấp</h2>
    <div className="lv-level">Cấp {level} <RankTag level={level}/></div>
    <div className="lv-meter"><progress aria-label="Tiến độ cấp độ" value={r.current} max={r.needed}/><b>{level<100?r.current+'/'+r.needed+' EXP':'MAX'}</b></div>
   </div>
   <Medal level={level} hero/><Companion/>
   <button type="button" aria-label="Đóng" onClick={close}>×</button>
  </div>
  <div className="lv-content">
   <EventStrip event={r.event}/>
   {r.makeup&&<Recovery m={r.makeup} close={close}/>}
   <div className="lv-tools"><h3>{chain?'Chuỗi học · '+streak+' ngày':'Các mốc cấp độ'}</h3>
    <button type="button" onClick={()=>showChain(!chain)}>{chain?'‹ Cấp độ':'🔥 Chuỗi học'}</button>
    {!chain&&<select aria-label="Xem các mốc" value={start} onChange={e=>page(+e.target.value)}>{Array.from({length:10},(_,i)=><option key={i} value={i*10+1}>Cấp {10*i+1} – {10*i+10}</option>)}</select>}
   </div>
   {chain?<div className="lv-chain">
    {r.marks.map(m=><article key={m.days}><b>{m.days} ngày</b><span>{m.days===7?'Xu ở Cộng đồng':m.coins+' xu'} · {m.xp} EXP{m.product?' · '+m.product:''}</span></article>)}
    <p>Mỗi mốc chỉ thưởng một lần. Nhận xu thử thách tuần riêng tại Cộng đồng.</p>
    <Rest rest={r.rest} refresh={refresh}/>
   </div>:<>
    <div className="lv-grid">{Array.from({length:10},(_,i)=>{
     const n=i+start;
     return <button type="button" key={n} aria-current={n===level?'step':undefined} aria-pressed={n===selected} data-locked={n>level} onClick={()=>select(n===selected?0:n)}>
      <Medal level={n}/><b>Cấp {n}</b><span aria-label={n>level?'Chưa mở':'Đã đạt'}>{n>level?'🔒':'✓'}</span>
     </button>
    })}</div>
    <div className="lv-info" aria-live="polite">{selected?<><b>Cấp {selected} · {selected===level?'Bạn ở đây':selected<level?'Đã đạt':'Còn '+need+' EXP'}</b>
     <div>{prizes.join(' · ')||'Mốc tiến độ'}</div>
     {gift?.product&&<small>Quà theo cấu hình hiện tại. Vật phẩm cần còn hàng và chưa sở hữu.</small>}</>:'Chọn một mốc để xem phần thưởng.'}</div>
   </>}
  </div>
 </dialog></div>
}
