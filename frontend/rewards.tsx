import {Companion} from './companion';
import {createPortal} from 'react-dom';
import {MemberAvatar} from './frames';
import {BoardDialog} from './student-overview';
import {thumbnail} from './thumbnails';
import {usePageState} from './reload-position';
import {createContext,useContext,useEffect,useRef,useState,type ReactNode} from 'react';
import {Ic3Art} from './ic3-art';
import {icon,state,titleName} from './shared';

import type {Product as CatalogProduct} from './shop-manager';
export type Product=CatalogProduct & {owned:boolean;equipped:boolean;goal?:boolean};
type Member={level?:number;id:number;name:string;coins:number;avatar:string|null};
export type RewardBadge={bonus?:string|null;image:string;src:string;description:string;youtube:string;manual:boolean;canGrant:boolean;title:string;goal:number;current:number;rule:string;earned:boolean;mode:'grant'|'deny'|'auto';version:number};
type BadgeProgress={course:number;items:RewardBadge[];training:number;testing:number;coins:number;streak:number};
import {EventStrip,type Extra} from './journey';
export type Learning=Extra & {needed:number;current:number;testing:number;mock:number;testingXP:number;mockXP:number;trainingXP:number;trainingCorrect:number;rates:number[];history:{stamp:number;title:string;points:number;xp:number;rate:number;details:string}[]};
type Mission={period:string;xp:number;id:string;title:string;target:number;unit:string;reward:number;current:number;paid?:boolean};
export type Wallet={
 refreshAt?:number;
 learning:Learning;experience:{xp:number;level:number;progress:number};
 recent?:{mode:string;lesson:number|null;created:number;amount:number|null}[];
 ongoing?:{lesson:number;mode:'training'|'testing';total:number;answered:number}[];points:number;streak:{current:number;best:number};rankings:(Member & {points:number})[];missions:{endsAt:number;minutes?:number;items:Mission[];extra:Mission[]};badges:BadgeProgress|null;balance:number;products:Product[];board:Member[];log:{title:string;amount:number;created:number}[]};
export type Offer={code:string;id:number;version:number;kind:'discount'|'coins'|'product';coins:number;percent:number;title:string|null;product:string|null;request:string};
export type Store={receive:(item:Product)=>Promise<void>;claim:(offer:Offer,item?:Product)=>Promise<void>;exchange:(points:number,requestId:string)=>Promise<void>;data:Wallet|null;error:string;refresh:()=>void;redeem:(id:string,wear:boolean,price:number)=>Promise<void>};
export const Context=createContext<(Store&{pin:(id:string|null)=>Promise<void>})|null>(null);
export const useWallet=()=>useContext(Context);
export const art=(name:string)=>'/assets/hv-'+name;
export const format=(n:number)=>n.toLocaleString('vi-VN');
export function RewardProvider({children,course,page}:{children:ReactNode;course?:number;page:string}) {
  const [data,setData]=useState<Wallet|null>(null),[error,setError]=useState(''),[revision,setRevision]=useState(0);
  const url='/api/student-rewards?rankings=skip'+(course?'&course='+course:'');
  const generation=useRef(0);
  const channel=useRef<BroadcastChannel|null>(null);
  const account=state.user?.id;
  useEffect(()=>{
    if(!account||typeof BroadcastChannel==='undefined')return;
    const bus=new BroadcastChannel('lumi-wallet-'+account);
    channel.current=bus;
    bus.onmessage=()=>{if(!document.hidden)setRevision(v=>v+1)};
    return ()=>{channel.current=null;bus.close()};
  },[account]);
  const refreshWallet=()=>{
    setRevision(v=>v+1);
    channel.current?.postMessage('refresh');
  };
  // The dashboard and roadmap use the same wallet. Keep a pending request alive.
  const walletPage=page==='lessons'?'home':page;
  useEffect(()=>{
    const version=++generation.current;
    const abort=new AbortController();
    fetch(url,{signal:abort.signal}).then(async r=>{if(!r.ok)throw Error('Không tải được ví xu.');return await r.json() as Wallet;})
    .then(d=>{if(version===generation.current&&!abort.signal.aborted){setData(d);setError('');}}).catch(e=>{if(version===generation.current&&!abort.signal.aborted){setData(null);setError(e.message);}});
    return ()=>abort.abort();
  },[url,walletPage,revision]);
  useEffect(()=>{
    const refresh=()=>setRevision(v=>v+1);
    window.addEventListener('lumi-profile',refresh);
    return ()=>window.removeEventListener('lumi-profile',refresh);
  },[]);
  const resetAt=data?.refreshAt??data?.missions?.endsAt;
  useEffect(()=>{
    if(!resetAt)return;
    const refresh=()=>setRevision(v=>v+1);
    const visible=()=>{if(!document.hidden)refresh();};
    const timer=window.setTimeout(refresh,Math.min(86400000,Math.max(1000,resetAt-Date.now()+100)));
    document.addEventListener('visibilitychange',visible);
    return ()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',visible);};
  },[resetAt,page]);
  async function updateWallet(body:object) {
    const version=generation.current;
    const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    const result=await r.json();if(!r.ok)throw Error(result.error||'Chưa đổi được vật phẩm.');
    channel.current?.postMessage('refresh');
    if(version!==generation.current){setRevision(v=>v+1);return}
    generation.current++;setData(result);setError('');
  }
  const claim=(g:Offer,item?:Product)=>updateWallet({action:'gift',gift:g.id,version:g.version,kind:g.kind,code:g.code,request:g.request,id:item?.id,price:item?.price});
  const redeem=(id:string,wear:boolean,price:number)=>updateWallet({id,wear,price});
  const exchange=(points:number,requestId:string)=>updateWallet({action:"exchange",points,requestId});
  const receive=(item:Product)=>updateWallet({id:item.id,version:item.version,action:item.access?.channel==='review'?'request-item':'claim-item'});
  return <Context.Provider value={{receive,data,error,refresh:refreshWallet,redeem,exchange,claim,pin:id=>updateWallet({action:'goal',id})}}>{children}</Context.Provider>;
}
export function GoalButton({product:p}:{product:Product}){
 const w=useWallet(),[busy,wait]=useState(false),[error,note]=useState('');
 if(!w||p.owned||(!p.stock&&!p.goal))return null;
 return <><button type="button" className="goal-pin" disabled={busy} aria-pressed={!!p.goal} onClick={async()=>{
  wait(true);note('');
  try{await w.pin(p.goal?null:p.id)}catch(e){note((e as Error).message)}finally{wait(false)}
 }}>{p.goal?'★ Bỏ mục tiêu':'☆ Đặt mục tiêu'}</button>{error&&<small role="alert">{error}</small>}</>;
}
function WeeklyTrail({trail,choose,endsAt}:{trail:Mission[];choose:ReactNode;endsAt:number}){
 const last=trail[trail.length-1]
 const count=Math.max(...trail.map(t=>t.current))
 const earned=trail.filter(t=>t.paid).length
 // The store is usually unmounted while a lesson earns its reward.
 const day=Math.floor((endsAt-1+7*3600000)/86400000)
 const week=day-(day+3)%7
 const key='lumi.weekly.'+state.user?.id
 const previous=useRef(0)
 const [celebration,celebrate]=useState(0)
 useEffect(()=>{
  let seen=previous.current
  try{
   const saved=JSON.parse(sessionStorage.getItem(key)??'null')
   seen=saved?.week===week?saved.earned:0
   sessionStorage.setItem(key,JSON.stringify({week,earned}))
  }catch{/* Storage disabled: only celebrate changes while mounted. */}
  if(earned>seen)celebrate(n=>n+1)
  previous.current=earned
 },[earned,key,week])
 // Interpolate between equally spaced chests even when their targets differ.
 const next=trail.findIndex(t=>count<t.target)
 const from=trail[next-1]?.target??0
 const fraction=next<0?1:(next+(count-from)/(trail[next].target-from))/trail.length
 const runner=count===0?0:next<0?trail.length-.5:next+.5
 return <div className="week-trail">
  <div className="week-head">
   <i className="week-art week-cup" aria-hidden="true"/>
   <div><h2>Thử thách tuần <span>{count}/{last.target} bài</span></h2>
    <small>Trả lời đủ câu và đạt từ 80% ở các bài khác nhau. Training và Testing cùng bài chỉ tính một lần.</small>
   </div>{choose}
  </div>
  <div className="week-path">
   <div className="week-track" role="progressbar" aria-label="Số bài đạt yêu cầu" aria-valuenow={count} aria-valuemin={0} aria-valuemax={last.target}>
    <div style={{width:fraction*100+'%'}}/>
    <span className="week-runner" style={{left:runner/trail.length*100+'%'}}>
     <i key={celebration} className="week-art week-cat" data-jump={celebration>0} aria-hidden="true"/>
    </span>
   </div>
   {trail.map((t,i)=><div className="week-stop" key={t.id} style={{left:100*(i+1)/trail.length+'%'}} data-paid={!!t.paid} data-reached={t.current>=t.target}>
    <i className="week-art" aria-hidden="true" style={{backgroundPosition:(i*50)+'% '+(t.paid?50:0)+'%'}}/>
    <strong>{t.target} bài</strong>
    <small>{t.paid?'✓ Đã nhận':t.current>=t.target?'Đã đạt':null}</small>
    <div><span>🪙 +{t.reward} xu</span>{t.xp>0&&<span> <em>★</em> +{t.xp} EXP</span>}</div>
   </div>)}
  </div>
 </div>
}

export function SavingsGoal({home=false}:{home?:boolean}){
 const d=useWallet()?.data;
 if(!d)return null;
 const goal=d.products.find(p=>p.goal&&!p.owned);
 const trail=d.missions.extra.filter(t=>t.id.startsWith('trail')).sort((a,b)=>a.target-b.target);
 if(!goal&&(home||!trail.length))return null;
 const gap=goal?Math.max(0,goal.price-d.balance):0;
 const next=trail.find(t=>!t.paid);
 const easy=d.missions.items.filter(t=>!t.paid&&t.current<t.target&&t.reward>0&&['training','fix','correct','improve'].includes(t.id))
  .sort((a,b)=>b.current/b.target-a.current/a.target)[0];
 const ready=goal&&gap===0&&goal.stock>0;
 const weekly=!home&&trail.length>0
 const choose=state.course&&<button type="button" className="button primary" data-action="course" data-id={state.course.id} data-mode={easy?.id==='improve'?'testing':'training'}>Chọn bài →</button>
 const exchange=goal&&gap>0&&Math.floor(d.points/10)>=gap
 return <section className="savings-goal" data-weekly={weekly} aria-label="Mục tiêu học tập">
  {goal&&<div className="goal-head">
   <div><small>★ Mục tiêu của mình</small><strong>{goal.title}</strong></div>
   <b>{!goal.stock?'Tạm hết hàng':ready?'Đủ xu mở khóa':`Còn thiếu ${format(gap)} xu`}</b>
   {home&&<button className="button" data-action="rewards-shop">Cửa hàng →</button>}
  </div>}
  {goal&&<div className="goal-meter"><progress aria-label="Xu đã tích lũy" value={Math.min(goal.price,d.balance)} max={goal.price}/><b>{format(d.balance)} / {format(goal.price)} xu</b></div>}
  {weekly&&<WeeklyTrail endsAt={d.missions.endsAt} trail={trail} choose={!ready&&choose}/>}
  {!ready&&(weekly&&easy&&!exchange?<div className="week-task">
   <span aria-hidden="true">🎯</span><strong>{easy.title}</strong><b>{easy.current}/{easy.target}</b>
   <progress value={easy.current} max={easy.target} aria-label={easy.title}/>
   <strong>🪙 +{easy.reward} xu</strong>
  </div>:<div className="goal-head">
   <span>{exchange?'Bạn có thể đổi '+format(gap*10)+' điểm để đủ xu.':
    easy?easy.title+' · '+easy.current+'/'+easy.target+' · +'+easy.reward+' xu':
    next?'Mốc tuần tiếp theo · '+next.current+'/'+next.target+' bài · +'+next.reward+' xu':'Đã hoàn thành các mốc tuần. Bạn có thể nghỉ ngơi!'}</span>
   {!weekly&&choose}
  </div>)}
 </section>;
}
export function Load(){const w=useContext(Context);return <p role="status">{w?.error||'Đang tải…'} {w?.error&&<button className="button" onClick={w.refresh}>Thử lại</button>}</p>;}
export function StudentAvatar(){const w=useContext(Context);const p=w?.data?.products.find(p=>p.equipped);return <MemberAvatar owner={state.user?.id} className="student-avatar" src={thumbnail(p?.image??art('avatar.png'))}/>;}
export function Ic3RewardBlock({part}:{part:'balance'|'exchange'|'activity'|'shop'}){
 const wallet=useContext(Context)?.data;
 if(part==='balance')return <button className="tile stat stat--coins" data-action="rewards-shop"><img src={thumbnail(art('coins.png'))} alt=""/><div><small>Số xu hiện có</small><strong>{wallet?format(wallet.balance):'…'} xu</strong></div></button>;
 if(part==='exchange')return <section className="tile card"><header className="card-head"><img loading="lazy" decoding="async" alt="" src={thumbnail(art('ic3-conversion.png'))}/><h2>Điểm → Xu</h2></header>
 <div className="exchange-rule"><b>Training</b><span>→</span><strong>3 xu</strong></div><div className="exchange-rule"><b>Testing đạt 90%</b><span>→</span><strong>10 xu</strong></div><small>Thưởng lần đầu cho mỗi bài và chế độ.</small></section>;
 if(part==='activity')return <section className="tile card"><header className="card-head"><img alt="" src={thumbnail(art('clock.png'))}/><h2>Hoạt động gần đây</h2></header>
 {wallet?<ul className="activity">{wallet.log.slice(0,5).map((r,i)=><li key={i}><div><strong>{r.title}</strong><small>{new Date(r.created).toLocaleDateString('vi-VN')}</small></div><b>{r.amount>0?'+':''}{format(r.amount)} xu</b></li>)}</ul>:<Load/>}</section>;
 return <section className="tile card shop"><header className="card-head shop-head"><h2>Cửa hàng đổi thưởng</h2><button className="button soft" data-action="rewards-shop">Vào Cửa hàng ngay →</button></header>
 <div className="shop-row"><div className="shop-mascot"><Companion><img loading="lazy" decoding="async" alt="" src={thumbnail(art('ic3-puzzle.png'))}/></Companion></div><div className="games">{wallet?wallet.products.filter(p=>p.active&&!p.archived).slice(0,3).map(p=><button key={p.id} className="ic3-game" data-action="rewards-shop"><img loading="lazy" decoding="async" alt="" src={thumbnail(p.image)}/><b>{p.title}</b><span>{p.owned?'Đã sở hữu':!p.stock?'Hết hàng':p.access&&p.access.channel!=='buy'?p.access.event||'Có điều kiện':format(p.price)+' xu'}</span></button>):<Load/>}</div></div></section>;
}
export function WalletButton(){const w=useContext(Context);return <button className="hv-wallet" data-action="rewards-shop"><img src={thumbnail(art('coins.png'))} alt=""/><b>{w?.data?format(w.data.balance):'…'} xu</b><span aria-hidden>→</span></button>;}
export function Ranking({weekly=false,ic3=false,compact=false}={}){const w=useContext(Context);const [all,setAll]=useState(false);
 const [saved,setPeriod]=usePageState('rewards.period','week');
 const period=weekly?'week':saved;
 const unit=period==='points'?'điểm':'xu';
 const course=state.course?.id;
 const url='/api/ranking?levels=1&course='+course+'&period='+encodeURIComponent(period);
 type Row=Member & {position:number};
 const [result,show]=useState<{url:string;rows:Row[];error?:boolean}>();
 const [retry,again]=useState(0);
 const wallet=w?.data;
 useEffect(()=>{
   if(!course||!wallet)return;
   const controller=new AbortController();
   fetch(url,{signal:controller.signal}).then(async res=>{
     if(!res.ok)throw Error();
     const rows=await res.json() as Row[];
     if(!controller.signal.aborted)show({url,rows});
   }).catch(()=>{if(!controller.signal.aborted)show({url,rows:[],error:true})});
   return ()=>controller.abort();
 },[url,course,wallet,retry]);
 if(!w)return null;
 const d=result?.url===url?result:null;
 const board=d?.rows??[];
 const me=board.findIndex(m=>m.id===state.user?.id);
 const details=all&&<BoardDialog level={wallet?.experience.level} initial={period} close={()=>setAll(false)}/>;
 if(compact)return <>{details}<button className="ph-rank" aria-haspopup="dialog" onClick={()=>setAll(true)}>
   🏆 {me>=0&&period==='week'?'Hạng '+board[me].position+' tuần này':'Bảng xếp hạng tuần'} {icon('right')}
 </button></>;
 return <div className="hv-board">
   {details}
   <header><h2>🏆 Bảng xếp hạng{weekly&&period==='week'?' tuần':''}</h2>
    <button onClick={()=>setAll(true)} aria-haspopup="dialog">{weekly?'Chi tiết':'Xem chi tiết'}</button>
   </header>
   {!weekly&&<select aria-label="Loại xếp hạng" value={period} onChange={e=>setPeriod(e.target.value)}>
    <option value="week">Xu tuần này · {state.course?.name}</option>
    <option value="points">Điểm tích lũy · Tất cả các môn</option>
    <option value="coins">Xu tích lũy · Tất cả các môn</option>
   </select>}
   {d?.error?<p role="alert">Không tải được xếp hạng. <button onClick={()=>again(n=>n+1)}>Thử lại</button></p>:!d?<Load/>:!board.length&&!weekly?<p>Chưa có học viên được xếp hạng.</p>:<>
    <ol className="hv-podium">{(weekly?[board[0],board[1],board[2]]:board.slice(0,3)).map((m,i)=><li key={m?.id??'slot-'+i} data-rank={i+1}>
     <span>{weekly?i+1:(i===0?'♛ ':'')+'#'+(i+1)}</span>
     {m?<MemberAvatar owner={m.id} src={m.avatar||undefined}>{ic3&&!m.avatar?<Ic3Art name={i===0?'champion':i===1?'silver':'bronze'}/>:null}</MemberAvatar>:<Companion>{ic3?<Ic3Art name={i===0?'champion':i===1?'silver':'bronze'}/>:<img loading="lazy" decoding="async" alt="" src={thumbnail(art('rank-'+(i+1)+'.png'))}/>}</Companion>}
     <b>{m?.name??'Trống'}</b><strong>{m?format(m.coins)+' '+unit:'—'}</strong>
    </li>)}</ol>
   </>}
   {d&&!d.error&&<div className="hv-my-rank">{weekly?<><b>{me>=0?'Hạng '+board[me].position:'Chưa xếp hạng'}</b><StudentAvatar/><b>{titleName()}</b></>:<>Hạng của bạn <b>{me>=0?'#'+board[me].position:'Chưa xếp hạng'}</b></>}
    {me>=0&&<strong>{format(board[me].coins)} {unit}</strong>}</div>}
 </div>;
}
const missionIcons:Record<string,number>={
 training:0,testing:1,minutes:2,correct:3,perfect:4,fix:5,practice:0,passed:1,
 fixWeek:5,improve:7,aces:4,dayAll:4,weekAll:4,days:6,courses:0
};
function QuestIcon({index}:{index:number}){
 return <i aria-hidden="true" style={{backgroundPosition:index*100/9+'% center'}}/>;
}
function QuestRow({mission:m}:{mission:Mission}){
 const goal=m.target+' '+m.unit;
 const base=m.title.split(' · ')[0];
 const title=m.id==='fix'?'Sửa '+m.target+' câu từng làm sai':
  ['minutes','correct'].includes(m.id)?base+' '+goal:m.target===1?base:m.title;
 return <article data-complete={m.current>=m.target}>
  <QuestIcon index={missionIcons[m.id]??0}/>
  <div><strong>{title}</strong><div className="quest-meter">
   <progress aria-label={m.title} max={m.target} value={m.current}/>
   <b>{m.current>=m.target?'✓ ':''}{m.current}/{m.target}</b>
  </div></div>
  <span><QuestIcon index={8}/>+{m.reward} xu</span>
  <span><QuestIcon index={9}/>+{m.xp} EXP</span>
 </article>;
}
const questPeriods=['day','week','month'];
export function MissionList(){
 const d=useContext(Context)?.data;
 const ref=useRef<HTMLDialogElement>(null);
 const [period,select]=useState('day');
 if(!d?.learning)return null;
 const r=d.learning,m=r.makeup,wrong=r.wrong?.[0];
 const course=state.course?.id??state.home?.course.id;
 const close=()=>ref.current?.close();
 const missions=[...d.missions.items,...d.missions.extra];
 const rows=missions.filter(item=>item.period===period);
 const max=d.experience.level===100;
 return <><button type="button" className="xp-open" aria-haspopup="dialog" onClick={()=>{
  select('day');
  ref.current?.showModal();
  ref.current?.scrollTo(0,0);
 }}>{r.event?'✦ Sự kiện':'Xem tất cả'}</button>
 {createPortal(<dialog className="xp-list" ref={ref} aria-label="Nhiệm vụ và EXP">
  <header>
   <b>Nhiệm vụ &amp; EXP</b>
   <div><span>Cấp {d.experience.level}</span>
    <progress aria-label="Tiến độ thăng cấp" max={max?1:r.needed||1} value={max?1:r.current}/>
    <span>{max?'MAX':r.current+'/'+r.needed+' EXP'}</span>
   </div>
   <button type="button" aria-label="Đóng" onClick={close}>×</button>
  </header>
  <EventStrip event={r.event}/>
  <div className="quest-actions">
   {m&&<section>
    <QuestIcon index={6}/>
    <div><strong>{m.restored?'Đã nối lại chuỗi '+m.restored+' ngày':'Khôi phục chuỗi '+m.previous+' ngày'}</strong>
     {!m.restored&&<>Hoàn thành {m.target} bài Training để bù {m.target} ngày đã nghỉ.</>}
     <div className="quest-meter"><progress aria-label="Tiến độ làm bù" max={m.target} value={m.done}/><b>{m.done}/{m.target} bài</b></div>
    </div>
    {course&&!m.restored&&<button type="button" data-action="course" data-mode="training" data-id={course} onClick={close}>Làm Training →</button>}
   </section>}
   {wrong&&state.home?.ui?.flags?.review!==false&&<section className="quest-review">
    <QuestIcon index={7}/>
    <div><strong>Ôn lại câu sai</strong><b>Bài {wrong.lesson} · Còn {wrong.n} câu</b>
     Mỗi câu sửa đúng chỉ tính một lần mỗi ngày.</div>
    <button type="button" data-action="review-lesson" data-lesson={wrong.lesson} onClick={close}>Training ngay →</button>
   </section>}
  </div>
  <nav aria-label="Kỳ nhiệm vụ">
   {questPeriods.map((key,i)=><button type="button" key={key} aria-pressed={period===key} onClick={()=>select(key)}>
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6m10-6v6M3 10h18m-13 5 3 3 5-5"/></svg>
    {['Hôm nay','Tuần này','Tháng này'][i]}
   </button>)}
   <b aria-live="polite">✓ {rows.filter(item=>item.current>=item.target).length}/{rows.length} nhiệm vụ</b>
  </nav>
  {questPeriods.map(key=><div className="quest-grid" key={key} hidden={key!==period}>
   {missions.filter(item=>item.period===key).map(item=><QuestRow key={item.id} mission={item}/>)}
  </div>)}
  {!rows.length&&<p>Chưa có nhiệm vụ trong kỳ này.</p>}
  <details><summary>EXP làm bài và cách nhận thưởng</summary>
  <p>Mỗi nhiệm vụ nhận thưởng tự động một lần mỗi kỳ khi kết thúc bài. Tuần bắt đầu vào thứ Hai, theo giờ Việt Nam.</p>
  <p>Hoàn thành Training nhận {r.trainingXP} EXP và {r.trainingCorrect} EXP mỗi câu đúng. Testing nhận {r.testingXP}, thi thử nhận {r.mockXP} EXP mỗi câu đúng.</p>
  <p>Testing và thi thử đúng toàn bộ nhân đôi điểm và EXP. Tỷ lệ thưởng làm lại trong ngày là {r.rates.join('% → ')}%. Lượt tuyệt đối tính riêng.</p>
  </details>
 </dialog>,document.body)}</>;
}
export function DailyMissions({compact=false,christmas=false}={}){
 const w=useContext(Context);
 const tasks=w?.data?.missions?.items;
 const visible=tasks&&(compact?[...tasks].sort((a,b)=>Number(b.id==='minutes')-Number(a.id==='minutes')).slice(0,3):tasks);
 return <section className="tile hv-board hv-missions"><header><h2><img alt="" src={thumbnail(art('mission.png'))}/> {christmas?'Nhiệm vụ hôm nay':'Nhiệm vụ ngày'}</h2>
 {christmas&&visible&&<b className="noel-count">{visible.filter(m=>m.current>=m.target).length}/{visible.length}</b>}
 <MissionList/></header>
 {w?.data&&<p className="study-streak">🔥 Chuỗi học {w.data.streak.current} ngày · Kỷ lục {w.data.streak.best} ngày</p>}
 {visible?<><ul>{visible.map(m=><li key={m.id} title={m.current+'/'+m.target+' '+m.unit}>
  <span className="hv-task-check" aria-label={m.current>=m.target?'Đã hoàn thành':'Chưa hoàn thành'}>{m.current>=m.target?'☑':'☐'}</span>
  <div><b>{m.title}</b><progress value={m.current} max={m.target} aria-label={m.title}/><small>{m.current}/{m.target} {m.unit}</small></div>
  <strong>+{m.reward} xu{m.xp>0&&<small> · {m.xp} EXP</small>}</strong></li>)}</ul><small>Tính chung các môn trong ngày. Thời gian học tính từ các lượt làm bài đã kết thúc.</small></>:<Load/>}</section>;
}
export function AwardsPanel({badgesOnly=false,ic3=false}={}){
 const w=useContext(Context);
 const dialog=useRef<HTMLDialogElement>(null);
 const course=state.courses.find(c=>c.id===state.course?.id);
 const stats=w?.data?.badges;
 const badges=stats?.items??[];
 const ready=stats&&stats.course===course?.id;
 return <section className="tile hv-awards" aria-label={badgesOnly?"Huy hiệu":"Xếp hạng và thành tích"}>{!badgesOnly&&<Ranking/>}
   <div className="hv-board hv-badges"><header><h2><span aria-hidden="true">🏅</span> {badgesOnly?"Huy hiệu":"Thành tích & Huy hiệu"}</h2>
   <button type="button" onClick={()=>dialog.current?.showModal()} disabled={!ready}>Xem tất cả</button></header>
   {ready&&!badges.length?<p>Chưa có huy hiệu cho môn này.</p>:ready?<ul className="hv-badge-grid">{(badgesOnly?badges.slice(0,3):badges).map(({image,src,title,earned})=><li key={image} data-badge={src===art("badge-"+image+".png")?image:undefined} className={earned?'earned':''}>
     {ic3&&(image==='streak'||image==='effort'||image==='excellent')&&src===art('badge-'+image+'.png')
       ?<Ic3Art name={image}/>:<img loading="lazy" decoding="async" src={thumbnail(src)} alt=""/>}
     <span>{title}</span><span className="sr-only">{earned?'Đã đạt':'Chưa đạt'}</span>
   </li>)}</ul>:<Load/>}
   <dialog className="hv-badge-dialog" ref={dialog} aria-label="Tất cả huy hiệu" onClick={e=>{if(e.target===dialog.current)dialog.current?.close();}}>
    <div><header><h2>Thành tích &amp; Huy hiệu</h2><button className="button" type="button" onClick={()=>dialog.current?.close()}>Đóng</button></header>
    <p>{course?.name}</p><ul>{ready&&badges.map(({image,src,title,earned,current,goal,rule,bonus,mode,description,youtube,manual})=><li key={image} data-badge={src===art("badge-"+image+".png")?image:undefined} data-earned={earned}><img loading="lazy" decoding="async" alt="" src={thumbnail(src)}/><div><b>{title}</b><p>{rule}</p>{bonus&&<p>🎁 {bonus}</p>}{description&&<p>{description}</p>}{youtube&&<a href={youtube} target="_blank" rel="noopener noreferrer">Xem trên YouTube ↗</a>}<small>{earned?'✓ Đã đạt':mode==='deny'?'Đã thu hồi':manual?'Chưa được trao':'Chưa đạt · '+current+'/'+goal}</small></div></li>)}</ul></div>
   </dialog></div></section>;
}
