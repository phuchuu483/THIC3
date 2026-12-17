import {usePageState} from './reload-position';
import {createContext,useContext,useEffect,useRef,useState,type ReactNode} from 'react';
import {Ic3Art} from './ic3-art';
import {arcadeCover,arcadeId,gameCatalog,browseGames,type GameOrder,gameGenres,gameAction,gameLauncher,type GameFilter} from './game-catalog';
import {state,icon,titleName} from './shared';

import {ProductPrice, type Product as CatalogProduct} from './shop-manager';
type Product=CatalogProduct & {owned:boolean;equipped:boolean};
type Member={id:number;name:string;coins:number;avatar:string|null};
export type RewardBadge={bonus?:string|null;image:string;src:string;description:string;youtube:string;manual:boolean;canGrant:boolean;title:string;goal:number;current:number;rule:string;earned:boolean;mode:'grant'|'deny'|'auto';version:number};
type BadgeProgress={course:number;items:RewardBadge[];training:number;testing:number;coins:number;streak:number};
type Mission={id:string;title:string;target:number;unit:string;reward:number;current:number};
type Wallet={
 recent?:{mode:string;lesson:number|null;created:number;amount:number|null}[];
 ongoing?:{lesson:number;mode:'training'|'testing';total:number;answered:number}[];points:number;streak:{current:number;best:number};rankings:(Member & {points:number})[];missions:{endsAt:number;minutes?:number;items:Mission[]};badges:BadgeProgress|null;balance:number;products:Product[];board:Member[];log:{title:string;amount:number;created:number}[]};
type Offer={code:string;id:number;version:number;kind:'discount'|'coins'|'product';coins:number;percent:number;title:string;request:string};
type Store={claim:(offer:Offer,item?:Product)=>Promise<void>;exchange:(points:number,requestId:string)=>Promise<void>;data:Wallet|null;error:string;refresh:()=>void;redeem:(id:string,wear:boolean,price:number)=>Promise<void>};
const Context=createContext<Store|null>(null);
export const useWallet=()=>useContext(Context);
const art=(name:string)=>'/assets/hv-'+name;
const format=(n:number)=>n.toLocaleString('vi-VN');
export function RewardProvider({children,course,page}:{children:ReactNode;course?:number;page:string}) {
  const [data,setData]=useState<Wallet|null>(null),[error,setError]=useState(''),[revision,setRevision]=useState(0);
  const url='/api/student-rewards'+(course?'?course='+course:'');
  useEffect(()=>{
    const abort=new AbortController();
    fetch(url,{signal:abort.signal}).then(async r=>{if(!r.ok)throw Error('Không tải được ví xu.');return await r.json() as Wallet;})
    .then(d=>{if(!abort.signal.aborted){setData(d);setError('');}}).catch(e=>{if(!abort.signal.aborted){setData(null);setError(e.message);}});
    return ()=>abort.abort();
  },[url,page,revision]);
  const resetAt=data?.missions?.endsAt;
  useEffect(()=>{
    if(!resetAt)return;
    const refresh=()=>setRevision(v=>v+1);
    const visible=()=>{if(!document.hidden)refresh();};
    const timer=window.setTimeout(refresh,Math.min(86400000,Math.max(1000,resetAt-Date.now()+100)));
    document.addEventListener('visibilitychange',visible);
    return ()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',visible);};
  },[resetAt,page]);
  async function updateWallet(body:object) {
    const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    const result=await r.json();if(!r.ok)throw Error(result.error||'Chưa đổi được vật phẩm.');
    setData(result);setRevision(v=>v+1);
  }
  const claim=(g:Offer,item?:Product)=>updateWallet({action:'gift',gift:g.id,version:g.version,kind:g.kind,code:g.code,request:g.request,id:item?.id,price:item?.price});
  const redeem=(id:string,wear:boolean,price:number)=>updateWallet({id,wear,price});
  const exchange=(points:number,requestId:string)=>updateWallet({action:"exchange",points,requestId});
  return <Context.Provider value={{data,error,refresh:()=>setRevision(v=>v+1),redeem,exchange,claim}}>{children}</Context.Provider>;
}
function Load(){const w=useContext(Context);return <p role="status">{w?.error||'Đang tải…'} {w?.error&&<button className="button" onClick={w.refresh}>Thử lại</button>}</p>;}
export function StudentAvatar(){const w=useContext(Context);const p=w?.data?.products.find(p=>p.equipped);return <img className="student-avatar" src={p?.image??art('avatar.png')} width="42" height="42" alt=""/>;}
export function Ic3RewardBlock({part}:{part:'balance'|'exchange'|'activity'|'shop'}){
 const wallet=useContext(Context)?.data;
 if(part==='balance')return <button className="tile stat stat--coins" data-action="rewards-shop"><img src={art('coins.png')} alt=""/><div><small>Số xu hiện có</small><strong>{wallet?format(wallet.balance):'…'} xu</strong></div></button>;
 if(part==='exchange')return <section className="tile card"><header className="card-head"><img alt="" src={art('ic3-conversion.png')}/><h2>Điểm → Xu</h2></header>
 <div className="exchange-rule"><b>Training</b><span>→</span><strong>3 xu</strong></div><div className="exchange-rule"><b>Testing đạt 90%</b><span>→</span><strong>10 xu</strong></div><small>Thưởng lần đầu cho mỗi bài và chế độ.</small></section>;
 if(part==='activity')return <section className="tile card"><header className="card-head"><img alt="" src={art('clock.png')}/><h2>Hoạt động gần đây</h2></header>
 {wallet?<ul className="activity">{wallet.log.slice(0,5).map((r,i)=><li key={i}><div><strong>{r.title}</strong><small>{new Date(r.created).toLocaleDateString('vi-VN')}</small></div><b>{r.amount>0?'+':''}{format(r.amount)} xu</b></li>)}</ul>:<Load/>}</section>;
 return <section className="tile card shop"><header className="card-head shop-head"><h2>Cửa hàng đổi thưởng</h2><button className="button soft" data-action="rewards-shop">Vào Cửa hàng ngay →</button></header>
 <div className="shop-row"><div className="shop-mascot"><img alt="" src={art('ic3-puzzle.png')}/></div><div className="games">{wallet?wallet.products.filter(p=>p.active&&!p.archived).slice(0,3).map(p=><button key={p.id} className="ic3-game" data-action="rewards-shop"><img alt="" src={p.image}/><b>{p.title}</b><span>{p.owned?'Đã sở hữu':!p.stock?'Hết hàng':format(p.price)+' xu'}</span></button>):<Load/>}</div></div></section>;
}
export function WalletButton(){const w=useContext(Context);return <button className="hv-wallet" data-action="rewards-shop"><img src={art('coins.png')} alt=""/><b>{w?.data?format(w.data.balance):'…'} xu</b><span aria-hidden>→</span></button>;}
export function Ranking({weekly=false,ic3=false}={}){const w=useContext(Context);const [all,setAll]=usePageState('rewards.all',false);
 if(!w)return null;
 const [period,setPeriod]=usePageState('rewards.period','week');
 const d=w.data;
 const metric=period==='points'?'points':'coins';
 const unit=metric==='coins'?'xu':'điểm';
 const board=period==='week'?d?.board??[]:(d?.rankings??[])
   .filter(m=>m[metric]>0).sort((a,b)=>b[metric]-a[metric])
   .map(m=>({...m,coins:m[metric]}));
 const me=board.findIndex(m=>m.id===state.user?.id);
 return <div className="hv-board">
   <header><h2>🏆 Bảng xếp hạng{weekly&&period==='week'?' tuần':''}</h2>
    {(weekly||!!board.length)&&<button onClick={()=>setAll(v=>!v)} aria-expanded={all}>{all?'Thu gọn':weekly?'Chi tiết':'Xem chi tiết'}</button>}
   </header>
   {(!weekly||all)&&<select aria-label="Loại xếp hạng" value={period} onChange={e=>{setPeriod(e.target.value);setAll(false);}}>
    <option value="week">Xu tuần này · {state.course?.name}</option>
    <option value="points">Điểm tích lũy · Tất cả các môn</option>
    <option value="coins">Xu tích lũy · Tất cả các môn</option>
   </select>}
   {!d?<Load/>:!board.length&&!weekly?<p>Chưa có học viên được xếp hạng.</p>:<>
    <ol className="hv-podium">{(weekly?[board[0],board[1],board[2]]:board.slice(0,3)).map((m,i)=><li key={m?.id??'slot-'+i} data-rank={i+1}>
     <span>{weekly?i+1:(i===0?'♛ ':'')+'#'+(i+1)}</span>
     {ic3&&!m?.avatar?<Ic3Art name={i===0?'champion':i===1?'silver':'bronze'}/>:<img alt="" src={m?.avatar??art('rank-'+(i+1)+'.png')}/>}
     <b>{m?.name??'Trống'}</b><strong>{m?format(m.coins)+' '+unit:'—'}</strong>
    </li>)}</ol>
    {all&&<ol className="hv-rank-list">{board.map(m=><li key={m.id}>{m.name} <b>{format(m.coins)} {unit}</b></li>)}</ol>}
   </>}
   {d&&<div className="hv-my-rank">{weekly?<><b>{me>=0?'Hạng '+(me+1):'Chưa xếp hạng'}</b><StudentAvatar/><b>{titleName()}</b></>:<>Hạng của bạn <b>{me>=0?'#'+(me+1):'Chưa xếp hạng'}</b></>}
    {me>=0&&<strong>{format(board[me].coins)} {unit}</strong>}</div>}
 </div>;
}
export function DailyMissions({compact=false}={}){
 const w=useContext(Context);
 const tasks=w?.data?.missions?.items;
 return <section className="tile hv-board hv-missions"><header><h2><img alt="" src={art('mission.png')}/> Nhiệm vụ ngày</h2></header>
 {w?.data&&<p className="study-streak">🔥 Chuỗi học {w.data.streak.current} ngày · Kỷ lục {w.data.streak.best} ngày</p>}
 {tasks?<><ul>{(compact?[...tasks].sort((a,b)=>Number(b.id==='minutes')-Number(a.id==='minutes')):tasks).map(m=><li key={m.id} title={m.current+'/'+m.target+' '+m.unit}>
  <span className="hv-task-check" aria-label={m.current>=m.target?'Đã hoàn thành':'Chưa hoàn thành'}>{m.current>=m.target?'☑':'☐'}</span>
  <div><b>{compact?({minutes:'Học 30 phút',training:'Làm 1 bài tập',testing:'Làm 1 bài kiểm tra'} as Record<string,string>)[m.id]??m.title:m.title}</b><progress value={m.current} max={m.target} aria-label={m.title}/><small>{m.current}/{m.target} {m.unit}</small></div>
  <strong>+{m.reward} xu</strong></li>)}</ul><small>Tính chung các môn trong ngày. Thời gian học tính từ các lượt làm bài đã kết thúc.</small></>:<Load/>}</section>;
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
       ?<Ic3Art name={image}/>:<img src={src} alt=""/>}
     <span>{title}</span><span className="sr-only">{earned?'Đã đạt':'Chưa đạt'}</span>
   </li>)}</ul>:<Load/>}
   <dialog className="hv-badge-dialog" ref={dialog} aria-label="Tất cả huy hiệu" onClick={e=>{if(e.target===dialog.current)dialog.current?.close();}}>
    <div><header><h2>Thành tích &amp; Huy hiệu</h2><button className="button" type="button" onClick={()=>dialog.current?.close()}>Đóng</button></header>
    <p>{course?.name}</p><ul>{ready&&badges.map(({image,src,title,earned,current,goal,rule,bonus,mode,description,youtube,manual})=><li key={image} data-badge={src===art("badge-"+image+".png")?image:undefined} data-earned={earned}><img alt="" src={src}/><div><b>{title}</b><p>{rule}</p>{bonus&&<p>🎁 {bonus}</p>}{description&&<p>{description}</p>}{youtube&&<a href={youtube} target="_blank" rel="noopener noreferrer">Xem trên YouTube ↗</a>}<small>{earned?'✓ Đã đạt':mode==='deny'?'Đã thu hồi':manual?'Chưa được trao':'Chưa đạt · '+current+'/'+goal}</small></div></li>)}</ul></div>
   </dialog></div></section>;
}
const faces=['📚','🧮','💻','🎧','🎓','📦'];
function shuffle(){const cards=[...faces,...faces];for(let i=cards.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[cards[i],cards[j]]=[cards[j],cards[i]];}return cards;}
function Memory(){const [cards,setCards]=useState(shuffle),[open,setOpen]=useState<number[]>([]),[matched,setMatched]=useState<number[]>([]);
 useEffect(()=>{if(open.length!==2)return;const t=setTimeout(()=>{if(cards[open[0]]===cards[open[1]])setMatched(m=>[...m,...open]);setOpen([]);},700);return ()=>clearTimeout(t);},[open,cards]);
 return <section className="tile hv-board"><h2>Game trí nhớ</h2><p role="status">{matched.length===12?'Bạn đã tìm đủ 6 cặp!':'Lật hai thẻ để tìm một cặp giống nhau.'}</p>
 <div className="hv-memory">{cards.map((face,i)=>{const visible=open.includes(i)||matched.includes(i);return <button key={i} className="button" aria-label={'Thẻ '+(i+1)+(visible?' '+face:'')} disabled={visible||open.length===2} onClick={()=>setOpen(prev=>[...prev,i])}>{visible?face:'?'}</button>;})}</div>
 <button className="button" onClick={()=>{setOpen([]);setMatched([]);setCards(shuffle());}}>Chơi lại</button></section>;}
function PurchaseDialog({item,balance,busy,message,onClose,onConfirm}:{item:Product;balance:number;busy:boolean;message:string;onClose:()=>void;onConfirm:()=>void}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const dialog=ref.current;dialog?.showModal();return ()=>dialog?.close();},[]);
 return <dialog className="purchase-dialog" ref={ref} aria-labelledby="purchase-title" onCancel={e=>{e.preventDefault();if(!busy)onClose();}}>
  <img alt="" src={item.image}/><h2 id="purchase-title">{item.title}</h2>
  <dl>{[['Giá',item.price],['Số dư hiện tại',balance],['Số dư sau khi đổi',balance-item.price]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{format(Number(value))} xu</dd></div>)}</dl>
  {message&&<p role="status">{message}</p>}<footer><button className="button" disabled={busy} onClick={onClose}>Hủy</button><button className="button primary" disabled={busy||balance<item.price} onClick={onConfirm}>Xác nhận đổi xu</button></footer>
 </dialog>;
}
// The Game Center uses the same authoritative wallet and purchase dialog as the shop.
function MemoryDialog({onClose}:{onClose:()=>void}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const node=ref.current;node?.showModal();return ()=>node?.close()},[]);
 return <dialog ref={ref} className="lumi-game-dialog" aria-label="Game trí nhớ" onCancel={e=>{e.preventDefault();onClose()}}>
  <header><strong>Game trí nhớ</strong><button type="button" className="button" onClick={onClose}>Đóng</button></header><Memory/>
 </dialog>;
}
function ArcadeDialog({game,onClose}:{game:Product;onClose:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null);
 const frame=useRef<HTMLIFrameElement>(null);
 const [round,restart]=useState(0);
 useEffect(()=>{
  const el=dialog.current!;
  el.showModal();
  return ()=>el.close();
 },[]);
 async function fullscreen(){
  const el=dialog.current!;
  try{
   if(document.fullscreenElement)await document.exitFullscreen();
   else await el.querySelector('section')!.requestFullscreen();
   frame.current?.focus();
  }catch{el.classList.toggle('expanded')}
 }
 return <dialog ref={dialog} className="lumi-arcade" aria-label={game.title} onCancel={onClose}>
  <section><header><strong>{game.title}</strong>
   <button onClick={()=>restart(n=>n+1)}>Chơi lại</button>
   <button onClick={fullscreen}>Toàn màn hình</button>
   <button onClick={onClose}>Thoát</button>
  </header>
  <iframe ref={frame} key={round} title={game.title} onLoad={()=>frame.current?.focus()} src={'/arcade/player.html?game='+encodeURIComponent(game.id)}/>
  </section>
 </dialog>;
}
function OwnedArcade({products,id,close}:{products:Product[];id:string;close:()=>void}){
 const game=products.find(p=>p.kind==='game'&&p.owned&&p.id===id&&arcadeId(id));
 return game?<ArcadeDialog game={game} onClose={close}/>:null;
}
export function GameCenter(){
 const w=useContext(Context)!;
 const [filter,setFilter]=usePageState<GameFilter>('game-center.genre','all');
 const [query,setQuery]=usePageState('game-center.query','');
 const [pending,setPending]=useState<Product|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[play,setPlay]=useState(false),[arcade,setArcade]=useState('');
 const d=w.data;
 const entries=gameCatalog(d?.products??[]);
 const [mine,setMine]=usePageState('game-center.mine',false);
 const [order,setOrder]=usePageState<GameOrder>('game-center.order','recommended');
 const [page,setPage]=usePageState('game-center.page',1);
 const heading=useRef<HTMLHeadingElement>(null);
 const {rows,current,pages,total,start}=browseGames(entries,filter,query,mine,order,page);
 function goTo(next:number){
  setPage(next);
  heading.current?.focus({preventScroll:true});
  heading.current?.scrollIntoView({block:'start'});
 }
 function clearFilters(){setQuery('');setFilter('all');setMine(false);setPage(1)}
 const owned=entries.filter(e=>e.product?.owned).length;
 const memoryOwned=entries.some(e=>gameLauncher(e)==='memory'&&e.product?.owned);
 async function purchase(){
  if(!pending||busy||!d)return;
  setBusy(true);setMessage('');
  try{
   await w.redeem(pending.id,false,pending.price);
   setMessage('Đã mở khóa '+pending.title+'.');setPending(null);
  }catch(e){w.refresh();setMessage(e instanceof Error?e.message:'Chưa mở khóa được trò chơi.');setPending(null)}
  finally{setBusy(false)}
 }
 return <div className="hv-course-page lumi-game-center">
  <header className="lumi-game-hero">
   <div className="lumi-game-intro"><h1>Thế giới trò chơi</h1>
    <label className="lumi-game-search">{icon('search')}<input type="search" aria-label="Tìm trò chơi" placeholder="Tìm theo tên hoặc thể loại" value={query} onChange={e=>{setQuery(e.target.value);setPage(1)}}/></label>
   </div>
   <div className="lumi-game-hero-art" aria-hidden="true"><i data-cover="2"/><i data-cover="0"/><i data-cover="3"/></div>
  </header>
  {!d?<Load/>:<>
   <div className="lumi-game-heading">
    <div className="lumi-game-filters" role="group" aria-label="Kho trò chơi">
     <button type="button" aria-pressed={!mine} onClick={()=>{setMine(false);setPage(1)}}>{icon('grid')} Tất cả ({entries.length})</button>
     <button type="button" aria-pressed={mine} onClick={()=>{setMine(true);setPage(1)}}>{icon('check')} Đã sở hữu ({owned})</button>
    </div>
    <button type="button" className="lumi-game-wallet" data-action="rewards-shop" title="Mở cửa hàng đổi xu"><img src={art('coins.png')} alt=""/><b>{format(d.balance)} xu</b>{icon('right')}</button>
   </div>
   <div className="lumi-game-toolbar">
    <h2 ref={heading} tabIndex={-1} aria-live="polite">{pages>1?(start+1)+'–'+(start+rows.length)+' / ':''}{total} trò chơi</h2>
    <div className="lumi-game-options">
     <select aria-label="Thể loại" value={filter} onChange={e=>{setFilter(e.target.value as GameFilter);setPage(1)}}>
      <option value="all">Mọi thể loại</option>
      {Object.entries(gameGenres).filter(([key])=>key===filter||entries.some(e=>e.genre===key)).map(([key,label])=><option key={key} value={key}>{label}</option>)}
     </select>
     <select aria-label="Sắp xếp" value={order} onChange={e=>{setOrder(e.target.value as GameOrder);setPage(1)}}>
      <option value="recommended">Đề xuất</option><option value="az">Tên A – Z</option><option value="za">Tên Z – A</option>
     </select>
    </div>
   </div>
   <section className="lumi-game-grid" aria-label="Danh sách trò chơi">
    {rows.map(entry=>{const p=entry.product,action=gameAction(entry,d.balance);return <article className="lumi-game-card" key={entry.key}>
     <div className="lumi-game-cover" data-cover={entry.cover}>
      {entry.cover===undefined&&p&&<img src={p.image} alt="" loading="lazy"/>}
      <span className="lumi-game-status" data-state={p?.owned?'owned':p?'locked':'soon'}>{icon(p?.owned?'check':p?'locked':'clock')}{p?.owned?'Đã sở hữu':p?'Chưa mở khóa':'Sắp ra mắt'}</span>
     </div>
     <div className="lumi-game-info"><h3>{entry.title}</h3><p>{entry.subtitle}</p>
      {p&&!p.owned&&<ProductPrice {...p}/>}
      {p?<button type="button" className={'lumi-game-action'+(action.action==='purchase'?' unlock':'')} disabled={!action.enabled||busy} aria-label={action.label+' '+entry.title} onClick={()=>{
       if(!p)return;
       if(action.action==='play'){if(p.id==='memory')setPlay(true);else setArcade(p.id)}
       if(action.action==='purchase'){setMessage('');setPending(p)}
      }}>{icon(action.action==='play'?'game':action.action==='purchase'?'locked':'clock')}{action.label}</button>:null}
     </div>
    </article>})}
    {rows.length===0&&<div className="lumi-game-empty"><p>{mine&&!owned?'Bạn chưa sở hữu trò chơi nào.':'Không tìm thấy trò chơi phù hợp.'}</p><button type="button" onClick={clearFilters}>Xem tất cả trò chơi</button></div>}
   </section>
   {pages>1&&<nav className="lumi-game-pages" aria-label="Chuyển trang trò chơi">
    <button type="button" disabled={current===1} onClick={()=>goTo(current-1)}>Trước</button>
    <select aria-label="Chọn trang" value={current} onChange={e=>goTo(Number(e.target.value))}>
     {Array.from({length:pages},(_,i)=><option key={i} value={i+1}>Trang {i+1} / {pages}</option>)}
    </select>
    <button type="button" disabled={current===pages} onClick={()=>goTo(current+1)}>Sau</button>
   </nav>}
   {message&&<p role="status" className="lumi-game-message">{message}</p>}
   {pending&&<PurchaseDialog item={pending} balance={d.balance} busy={busy} message={message} onClose={()=>setPending(null)} onConfirm={()=>void purchase()}/>}
   {arcade&&<OwnedArcade products={d.products} id={arcade} close={()=>setArcade('')}/> }
   {play&&memoryOwned&&<MemoryDialog onClose={()=>setPlay(false)}/>}
  </>}
 </div>;
}
function Exchange({wallet,store}:{wallet:Wallet;store:Store}){
 const [amount,setAmount]=useState('10');
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState('');
 const retry=useRef<{points:number;id:string}|null>(null);
 const points=Number(amount);
 const valid=Number.isSafeInteger(points)&&points>=10&&points%10===0&&points<=wallet.points;
 async function convert(){
  if(busy||!valid)return;
  setBusy(true);
  try{
   if(retry.current?.points!==points)retry.current={points,id:Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')};
   await store.exchange(points,retry.current.id);
   retry.current=null;
   setNotice('Đã đổi '+format(points)+' điểm thành '+format(points/10)+' xu.');
   setAmount('10');
  }catch(error){
   setNotice(error instanceof Error?error.message:'Chưa đổi được điểm.');
  }finally{setBusy(false);}
 }
 return <section className="tile point-exchange">
  <div><h2>{format(wallet.points)} điểm khả dụng</h2><small>Testing và Thi thử · 10 điểm mỗi câu đúng, nhân đôi khi đúng toàn bộ.<br/>10 điểm = 1 xu</small></div>
  <label>Điểm muốn đổi<input type="number" min={10} step={10} max={wallet.points} value={amount}
   disabled={busy||wallet.points<10} onChange={e=>{setAmount(e.target.value);setNotice('');}}/></label>
  <button type="button" className="button primary" disabled={busy||!valid} onClick={convert}>
   {busy?'Đang đổi…':valid?'Đổi lấy '+format(points/10)+' xu':'Đổi điểm'}
  </button>
  <small role="status">{notice|| (wallet.points<10?'Cần thêm '+(10-wallet.points)+' điểm để đổi 1 xu.':!valid?'Chọn bội số của 10 trong số điểm khả dụng.':'Đổi điểm và mua hàng vẫn giữ nguyên thành tích xếp hạng.')}</small>
 </section>;
}
export function Shop({games=false}:{games?:boolean}){const w=useContext(Context)!;const [tab,setTab]=usePageState<string>('rewards.tab',games?'game':'all'),[pending,setPending]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[play,setPlay]=useState(false),[arcade,setArcade]=useState('');
 const [code,input]=useState(''),[offer,setOffer]=useState<Offer>(),[notice,notify]=useState('');
 const discount=offer?.kind==='discount'?offer:undefined;
 function reset(){input('');setOffer(undefined)}
 async function inspect(){
  if(!code.trim()||busy)return;
  setBusy(true);notify('');
  try{
   const res=await fetch('/api/gift-preview',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code})});
   const data=await res.json();
   if(!res.ok)throw Error(data.error);
   setOffer({...data,request:Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')});
   if(data.kind==='discount')setTab('all');
  }catch(e){notify(e instanceof Error?e.message:'Không kiểm tra được mã.')}
  finally{setBusy(false)}
 }
 async function receive(){
  if(!offer||busy||discount)return;
  setBusy(true);
  try{
   await w.claim(offer);
   notify('Đã nhận '+(offer.kind==='coins'?format(offer.coins)+' xu':offer.title)+'!');
   if(offer.kind==='product')setTab('owned');
   reset();
  }catch(e){notify(e instanceof Error?e.message:'Chưa đổi được mã.')}
  finally{setBusy(false)}
 }
 const payable=(p:Product)=>discount&&!p.owned?{...p,price:Math.round(p.price*(100-discount.percent)/100)}:p;
 async function act(p:Product){
  setBusy(true);
  try{
   if(discount&&!p.owned){await w.claim(discount,p);reset();notify('Đã dùng mã '+discount.code+' cho '+p.title+'.')}
   else await w.redeem(p.id,p.owned,p.price);
   setPending('');setMessage(p.owned?'Đã dùng avatar '+p.title:'Đã mở khóa '+p.title);
  }catch(e){w.refresh();setPending('');setMessage(e instanceof Error?e.message:'Chưa đổi được vật phẩm.');}
  finally{setBusy(false)}
 }
 const d=w.data;
 const catalog=d?.products.filter(p=>p.active&&!p.archived)??[];
 const categories=Array.from(new Set(catalog.map(p=>p.category).filter(Boolean)));
 const visibleProducts=tab==='owned'?d?.products.filter(p=>p.owned)??[]:
   catalog.filter(p=>tab==='all'||(p.category?'category:'+p.category:p.kind)===tab);
 return <div className="hv-course-page reward-store">
 <header className="shop-hero shop-hero--art">
  <div className="shop-hero-art" aria-hidden><img src={art('shop.webp')} alt=""/></div>
  <div className="shop-hero-text"><span className="shop-hero-icon" aria-hidden>{icon('ticket')}</span><div>
  <h1>Cửa hàng đổi xu</h1><p>Dùng xu để mở khóa trò chơi và vật phẩm của bạn.</p></div></div>
 </header>
 {!d?<Load/>:<>
 <section className="shop-wallet" aria-label="Ví xu của bạn">
  <div className="shop-balance"><img className="shop-balance-ic" alt="" src={art('coins.png')}/><div><span>Số dư của bạn</span><strong aria-live="polite">{format(d.balance)} xu</strong></div></div>
  <div className="shop-wallet-mascot" aria-hidden><img alt="" src={art('shop-cat.png')}/></div>
  <p className="shop-bubble">Hoàn thành nhiệm vụ ngày để nhận thêm xu.</p>
  <div className="shop-wallet-gifts" aria-hidden><img alt="" src={art('shop-gifts.webp')}/></div>
 </section>
 <section className="tile gc-redeem">
  <h2>{icon('gift')} Gift code</h2>
  <form onSubmit={e=>{e.preventDefault();if(!offer)void inspect();else if(!discount)void receive()}}>
   <input aria-label="Gift code" placeholder="Nhập mã quà tặng" maxLength={64} disabled={busy||!!offer} value={code} onChange={e=>{input(e.target.value);notify('')}}/>
   {!discount&&<button className="button primary" disabled={busy||!code.trim()}>{offer?'Nhận quà':'Kiểm tra mã'}</button>}
   {offer&&<button type="button" className="button" disabled={busy} onClick={()=>{reset();notify('')}}>Bỏ mã</button>}
  </form>
  <p role="status">{notice||(offer?(discount?'Giảm '+discount.percent+'% cho một vật phẩm. Chọn món bên dưới để dùng mã.':'Quà tặng · '+(offer.kind==='coins'?format(offer.coins)+' xu':offer.title)):'')}</p>
 </section>
 <Exchange wallet={d} store={w}/><nav className="shop-tabs" aria-label="Danh mục cửa hàng">{[['all','Tất cả'],['game','Trò chơi'],['avatar','Avatar'],['item','Vật phẩm'],...categories.map(name=>['category:'+name,name]),['owned','Đã sở hữu']].map(([k,label])=><button key={k} className="shop-tab" aria-pressed={tab===k} onClick={()=>{setTab(k);setPending('');}}>{icon(k==='all'?'layers':k==='avatar'?'user':k==='owned'?'check':'ticket')}{label}</button>)}</nav>
 <section aria-label="Vật phẩm">
  <div className="shop-grid hv-goods">
   {visibleProducts.map(payable).map(p=>
    <article className="product" key={p.id}>
      <div className="reward-thumb">{p.image==='/assets/lumi-game-covers.webp'&&arcadeId(p.id)?
       <div className="lumi-game-cover" data-cover={arcadeCover(p.id)}/>:<img alt="" src={p.image}/>}</div>
      <h3>{p.title}</h3>
      {p.description&&<p>{p.description}</p>}
      {p.youtube&&<a href={p.youtube} target="_blank" rel="noopener noreferrer">Xem trên YouTube ↗</a>}
      {p.owned?<b>Đã sở hữu</b>:<>
        {discount?<div className="product-price"><del>{format(p.sale??p.original)} xu</del><span>−{discount.percent}%</span><strong>{format(p.price)} xu</strong></div>:<ProductPrice {...p}/>}
        <small>{p.stock?'Còn '+p.stock+' sản phẩm':'Hết hàng'}</small>
      </>}
      {p.owned ? p.kind==='game'&&arcadeId(p.id)?
        <button className="button primary" onClick={()=>setArcade(p.id)}>Chơi ngay</button>:
        p.kind==='game'&&p.id==='memory'?
        <button className="button primary" onClick={()=>setPlay(v=>!v)}>{play?'Đóng trò chơi':'Chơi ngay'}</button>:
        p.kind==='avatar'&&<button className="button primary" disabled={busy||p.equipped} onClick={()=>void act(p)}>
          {p.equipped?'Đang dùng':'Dùng avatar'}
        </button> :
        <button className="button primary" disabled={busy||!p.stock||d.balance<p.price}
          onClick={()=>{setMessage('');setPending(p.id);}}>
          {!p.stock?'Hết hàng':d.balance<p.price?'Chưa đủ xu':'Đổi xu'}
        </button>}
    </article>)}
  </div>
 {visibleProducts.length===0&&<p>{tab==='owned'?'Bạn chưa đổi vật phẩm nào.':'Chưa có sản phẩm trong danh mục này.'}</p>}<p role="status">{message}</p></section>{d.products.filter(p=>p.id===pending).map(payable).map(p=><PurchaseDialog key={p.id} item={p} balance={d.balance} busy={busy} message={message} onClose={()=>setPending('')} onConfirm={()=>act(p)}/>)}{arcade&&<OwnedArcade products={d.products} id={arcade} close={()=>setArcade('')}/>}{play&&d.products.some(p=>p.kind==='game'&&p.id==='memory'&&p.owned)&&<Memory/>}<section className="tile hv-board"><h2>Giao dịch gần đây</h2><ul className="hv-ledger">{d.log.map((t,i)=><li key={i}><div>{t.title}<small>{new Date(t.created).toLocaleDateString('vi-VN')}</small></div><b>{t.amount>0?'+':''}{format(t.amount)} xu</b></li>)}</ul></section></>}</div>;
}
