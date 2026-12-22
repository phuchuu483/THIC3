import {useEffect,useRef,useState} from 'react';
import type {FinishedAttempt} from './types';
import type {Learning} from './rewards';

const thresholds=[1,5,10,15,20,30,40,50,75,100];
const names=['Tân binh','Khám phá','Học giả','Tinh anh','Kim cương','Cao thủ','Thách đấu','Huyền thoại','Đại huyền thoại','Thần thoại'];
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
 makeup?:Makeup|null;
 costs:number[];road:{level:number;product:string;coins:number}[];levelCoins:number;
 marks:{days:number;coins:number;xp:number;product?:string}[];wrong:{lesson:number;n:number}[];
 rest:{prices:Record<string,number>;allowed:Record<string,boolean>;shield:boolean;planned:boolean;day:number};
 event:{name:string;end:number;xp:number;coins:number;xpCap:number;coinCap:number}|null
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
  <img alt="" src="/assets/hv-badge-effort.png"/><h2>Chúc mừng thăng cấp!</h2>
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
   {!m.restored&&<p>Em đã nghỉ {m.target} ngày. Mỗi lượt Bài tập trả lời đủ câu và nộp bài sẽ bù 1 ngày. Hãy học liên tiếp đến khi đủ bài.</p>}
   <div><progress aria-label="Tiến độ làm bù" max={m.target} value={m.done}/><b>{m.done}/{m.target} bài</b></div>
  </div>
  {course&&!m.restored&&<button className="button primary" data-action="course" data-mode="training" data-id={course}>Chọn bài tập →</button>}
 </div>
}
export function RewardSummary({attempt:a}:{attempt:FinishedAttempt}){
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
export function Journey({level,learning:r,frames,refresh,streak}:{level:number;learning:Learning;frames:{name:string;level:number}[];refresh:()=>void;streak:number}){
 const ref=useRef<HTMLDialogElement>(null);
 const [start,range]=useState(1);
 if(!r.road)return null;
 function open(){range(Math.floor((level-1)/10)*10+1);ref.current?.showModal()}
 return <div className="journey-entry"><RankTag level={level}/><button className="button" type="button" onClick={open}>Hành trình thăng cấp →</button>
 <dialog className="xp-list journey-map" ref={ref} aria-label="Hành trình thăng cấp">
  <header><b>Hành trình thăng cấp</b><button aria-label="Đóng" type="button" onClick={()=>ref.current?.close()}>×</button></header>
  <EventStrip event={r.event}/>
  <MakeupCard progress={r.makeup}/>
  <div className="journey-bar"><b>Cấp {level}</b><progress value={r.current} max={r.needed}/>{level<100?r.current+'/'+r.needed+' EXP':'MAX'}</div>
  <label>Xem các mốc <select value={start} onChange={e=>range(+e.target.value)}>{Array.from({length:10},(_,i)=><option key={i} value={i*10+1}>Cấp {10*i+1} – {10*i+10}</option>)}</select></label>
  <ol>{Array.from({length:10},(_,i)=>{
   const n=i+start,g=r.road.find(g=>g.level===n),coins=n===1?0:(g?.coins||0)+r.levelCoins;
   const need=r.needed-r.current+Array.from({length:Math.max(0,n-level-1)},(_,j)=>r.costs[band(level+1+j)]).reduce((a,b)=>a+b,0);
   const prizes=[coins?coins+' xu':'',g?.product,...frames.filter(f=>f.level===n).map(f=>'Khung '+f.name)].filter(Boolean);
   return <li key={n} aria-current={n===level?'step':undefined}><b>{n<level?'✓ ':''}Cấp {n}</b>
    <span>{thresholds.includes(n)&&<RankTag level={n}/>} {prizes.join(' · ')||'Mốc tiến độ'}</span>
    <small>{n===level?'Bạn ở đây':n<level?'Đã qua':'Còn '+need+' EXP'}</small></li>
  })}</ol>
  <p>Quà theo cấu hình hiện tại. Vật phẩm cần còn hàng và chưa sở hữu.</p>
  <h3>Chuỗi học · {streak} ngày</h3>
  {r.marks.map(m=><article key={m.days}><b>{m.days} ngày</b><span>{m.days===7?'Xu ở Cộng đồng':m.coins+' xu'} · {m.xp} EXP{m.product?' · '+m.product:''}</span></article>)}
  <p>Mỗi mốc chỉ thưởng một lần. Nhận xu thử thách tuần riêng tại Cộng đồng.</p>
  <Rest rest={r.rest} refresh={refresh}/>
 </dialog></div>
}
