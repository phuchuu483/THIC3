export {Play} from './play';
import {ShopHistory} from './shop-history';
import type {ReactNode} from 'react';
import {CharacterShop, characterOwner} from './character-shop';
import {thumbnail,listThumbnail} from './thumbnails';
import {usePageState} from './reload-position';
import {useContext,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {icon,state} from './shared';
import {useRoster} from './pet-roster';
import {cardDescription} from './pet-skills';
import {fighters,skins,petCardName} from '../pixel-pets.mjs';
import {Conditions,channels} from './reward-conditions';
import {ProductPrice} from './product-price';
import {Context,Load,art,format,SavingsGoal,type Product,type Wallet,type Store,type Offer} from './rewards';
import {discountLabel,matchesTarget} from '../gift-target.mjs';
import {arcadeCover,arcadeId,gameCatalog,browseGames,type GameOrder,gameGenres,gameAction,gameLauncher,type GameFilter} from './game-catalog';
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
  <img alt="" src={thumbnail(item.image)}/><h2 id="purchase-title">{item.title}</h2>
  {item.promo&&<p className="store-deal">{item.promo} · Tiết kiệm {format((item.basePrice??item.original)-item.price)} xu</p>}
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
export function GameCenter({play:breaks}:{play:ReactNode}){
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
   <SavingsGoal/>
   {breaks}
   <div className="lumi-game-heading">
    <div className="lumi-game-filters" role="group" aria-label="Kho trò chơi">
     <button type="button" aria-pressed={!mine} onClick={()=>{setMine(false);setPage(1)}}>{icon('grid')} Tất cả ({entries.length})</button>
     <button type="button" aria-pressed={mine} onClick={()=>{setMine(true);setPage(1)}}>{icon('check')} Đã sở hữu ({owned})</button>
    </div>
    <button type="button" className="lumi-game-wallet" data-action="rewards-shop" title="Mở cửa hàng đổi xu"><img src={thumbnail(art('coins.png'))} alt=""/><b>{format(d.balance)} xu</b>{icon('right')}</button>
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
      {entry.cover===undefined&&p&&<img src={thumbnail(p.image)} alt="" loading="lazy"/>}
      <span className="lumi-game-status" data-state={p?.owned?'owned':p?'locked':'soon'}>{icon(p?.owned?'check':p?'locked':'clock')}{p?.owned?'Đã sở hữu':p?'Chưa mở khóa':'Sắp ra mắt'}</span>
     </div>
     <div className="lumi-game-info"><h3>{entry.title}</h3><p>{entry.subtitle}</p>
      {p&&!p.owned&&<>{p.promo&&<small className="store-deal">{p.promo}</small>}<ProductPrice {...p}/></>}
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
  <div><h2>{format(wallet.points)} điểm khả dụng</h2><small>Testing {wallet.learning?.testing??10} điểm/câu · Thi thử {wallet.learning?.mock??10} điểm/câu. Đúng toàn bộ ×2, giảm thưởng khi làm lại trong ngày.<br/>10 điểm = 1 xu</small></div>
  <label>Điểm muốn đổi<input type="number" min={10} step={10} max={wallet.points} value={amount}
   disabled={busy||wallet.points<10} onChange={e=>{setAmount(e.target.value);setNotice('');}}/></label>
  <button type="button" className="button primary" disabled={busy||!valid} onClick={convert}>
   {busy?'Đang đổi…':valid?'Đổi lấy '+format(points/10)+' xu':'Đổi điểm'}
  </button>
  <small role="status">{notice|| (wallet.points<10?'Cần thêm '+(10-wallet.points)+' điểm để đổi 1 xu.':!valid?'Chọn bội số của 10 trong số điểm khả dụng.':'Đổi điểm và mua hàng vẫn giữ nguyên thành tích xếp hạng.')}</small>
 </section>;
}
// Navigation only, in memory and scoped to the current student and course.
let lastStore:{key:string;tab:string;search:string;top:number;pane:number;tabs:number;owned:boolean;pet:string}|undefined;
const searchKey=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replaceAll('đ','d').trim();
export function Shop({play:breaks,games=false,spark=false}:{play:ReactNode;games?:boolean;spark?:boolean}){const roster=useRoster(state.user!.id);const w=useContext(Context)!;const key=[state.user!.id,state.course?.id,games].join(':');
 const previous=lastStore?.key===key?lastStore:undefined;
 const [tab,setTab]=usePageState<string>('rewards.tab',previous?.tab??(games?'game':'all')),[pending,setPending]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[play,setPlay]=useState(false),[arcade,setArcade]=useState('');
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
   if(data.kind==='discount'){setSearch('');setTab('all')}
  }catch(e){notify(e instanceof Error?e.message:'Không kiểm tra được mã.')}
  finally{setBusy(false)}
 }
 async function receive(){
  if(!offer||busy||discount)return;
  setBusy(true);
  try{
   await w.claim(offer);
   notify('Đã nhận '+(offer.kind==='coins'?format(offer.coins)+' xu':offer.title)+'!');
   if(offer.kind==='product'){setSearch('');setTab('owned')}
   reset();
  }catch(e){notify(e instanceof Error?e.message:'Chưa đổi được mã.')}
  finally{setBusy(false)}
 }
 const payable=(p:Product)=>discount&&!p.owned?{...p,promo:undefined,sale:p.basePrice??p.sale,price:Math.round((p.basePrice??p.price)*(100-discount.percent)/100)}:p;
 async function receiveItem(p:Product){
  setBusy(true)
  try{
   await w.receive(p)
   setMessage(p.access?.channel==='review'?'Đã gửi yêu cầu cho admin.':'Đã nhận '+p.title)
  }catch(e){w.refresh();setMessage(e instanceof Error?e.message:'Chưa thể nhận thưởng.')}
  finally{setBusy(false)}
 }
 async function act(p:Product){
  setBusy(true);
  try{
   if(discount&&!p.owned){await w.claim(discount,p);openPanel('gift');reset();notify('Đã dùng mã '+discount.code+' cho '+p.title+'.')}
   else await w.redeem(p.id,p.owned,p.price);
   setPending('');setMessage(p.owned?'Đã dùng avatar '+p.title:'Đã mở khóa '+p.title);
  }catch(e){w.refresh();setPending('');setMessage(e instanceof Error?e.message:'Chưa đổi được vật phẩm.');}
  finally{setBusy(false)}
 }
 const d=w.data;
 const catalog=d?.products.filter(p=>p.active&&!p.archived&&(!discount||!p.access||p.access.channel==='buy')&&matchesTarget(discount?.product??null,p))??[];
 const [panel,openPanel]=useState(''),[ownedOnly,filterOwned]=useState(previous?.owned??false);
 const [focusPet,focus]=useState(previous?.pet??'');
 const [search,setSearch]=useState(previous?.search??'');
 const root=useRef<HTMLDivElement>(null);

 useLayoutEffect(()=>{
   const node=root.current;
   const header=node?.closest('.layout')?.querySelector<HTMLElement>('.topbar,.ph-head');
   if(!node||!header)return;
   function offset(){
     if(!node||!header)return;
     const fixed=['sticky','fixed'].includes(getComputedStyle(header).position);
     node.style.setProperty('--store-offset',(fixed?header.offsetHeight:0)+'px');
   }
   const observer=new ResizeObserver(offset);
   offset();observer.observe(header);
   return ()=>observer.disconnect();
 },[]);
 const view=useRef({tab,search,owned:ownedOnly,pet:focusPet});
 view.current={tab,search,owned:ownedOnly,pet:focusPet};
 useLayoutEffect(()=>{
   if(!d||!root.current)return;
   const pane=root.current.closest<HTMLElement>('.content');
   const tabs=root.current.querySelector<HTMLElement>('.shop-tabs');
   // Capture during scrolling. React can remove the header before unmount cleanup.
   let top=0,paneTop=0;
   const track=()=>{top=window.scrollY;paneTop=pane?.scrollTop??0};
   window.addEventListener('scroll',track,{passive:true});
   pane?.addEventListener('scroll',track,{passive:true});
   const frame=requestAnimationFrame(()=>{
     if(!previous)return;
     window.scrollTo({top:previous.top,behavior:'instant'});
     if(pane)pane.scrollTop=previous.pane;
     if(tabs)tabs.scrollLeft=previous.tabs;
   });
   return ()=>{
     cancelAnimationFrame(frame);
     window.removeEventListener('scroll',track);
     pane?.removeEventListener('scroll',track);
     lastStore={key,...view.current,top,pane:paneTop,tabs:tabs?.scrollLeft??0};
   };
 },[!!d,key]);
 const term=discount?'':searchKey(search);
 const characterTab=['characters','category:Nhân vật','category:Skin nhân vật'].includes(tab);
 const grouped=characterTab&&!discount?.product;
 const categories=Array.from(new Set(catalog.filter(p=>!characterOwner(p.id)).map(p=>p.category).filter(Boolean)));
 const source=tab==='owned'?d?.products.filter(p=>p.owned)??[]:catalog;
 const pets=source.filter(p=>characterOwner(p.id));
 const gallery=discount?pets:[...pets,...(d?.products??[]).filter(p=>p.owned&&characterOwner(p.id)&&!pets.includes(p))];
 const visibleProducts=source.filter(p=>(tab==='owned'||tab==='all'||(p.category?'category:'+p.category:p.kind)===tab)
   &&(!term||searchKey(p.title+' '+(fighters.find(f=>f.id===characterOwner(p.id))?.name??'')).includes(term)));
 const regular=visibleProducts.filter(p=>discount?.product||!characterOwner(p.id));
 const owners=[...new Set(visibleProducts.map(p=>characterOwner(p.id)).filter((id):id is string=>!!id))];
 function controls(p:Product,infoOnly=false){
    if(!d)return null;
    const skin=skins.find(s=>s.id===p.id),missing=roster.missing(p.id)
    const description=cardDescription(p)
    const spirit=skin&&fighters.some(f=>f.id===skin.owner&&f.spirit)
    const wearing=skin&&roster.equipped(skin.owner)?.id===p.id
    return <>
      {p.tier!==undefined&&<small className="store-tier" data-tier={p.tier}>{['Thường','Không phổ biến','Hiếm','Sử thi','Huyền thoại','Thần thoại'][p.tier]}</small>}
      {p.promo&&<small className="store-deal">{p.promo}</small>}
      {discount&&!p.owned&&<small>Mã thay thế ưu đãi tự động. Hủy mã để xem giá ưu đãi.</small>}
      {description&&<p>{description}</p>}
      {p.youtube&&<a href={p.youtube} target="_blank" rel="noopener noreferrer">Xem trên YouTube ↗</a>}
      {p.access&&<Conditions rule={p.access}/>}
      {p.owned?<b>Đã sở hữu</b>:p.access&&p.access.channel!=='buy'?null:<>
        {discount?<div className="product-price"><del>{format(p.sale??p.original)} xu</del><span>−{discount.percent}%</span><strong>{format(p.price)} xu</strong></div>:<ProductPrice {...p}/>}
        <small>{p.stock?'Còn '+p.stock+' sản phẩm':'Hết hàng'}</small>
      </>}
      {infoOnly?null:missing?<button className="button" disabled>Cần có {missing}</button>:
       p.owned && skin?<button className="button primary" disabled={!!spirit&&!!wearing} aria-pressed={!!wearing}
        onClick={()=>roster.equip(skin.owner,wearing?'':skin.id)}>
        {wearing?(spirit?'Đang dùng':'Về mặc định'):'Dùng skin'}
       </button>:
       p.owned ? fighters.some(f=>p.id===f.id)?
        <button className="button primary" aria-pressed={roster.active.some(f=>f.id===p.id)}
          disabled={roster.active.length===2&&!roster.active.some(f=>f.id===p.id)}
          onClick={()=>roster.toggle(p.id)}>
          {roster.active.some(f=>f.id===p.id)?'Tắt trên Trang chủ':roster.active.length===2?'Đã bật 2 nhân vật':'Bật trên Trang chủ'}
        </button>:
        p.kind==='game'&&arcadeId(p.id)?
        <button className="button primary" onClick={()=>setArcade(p.id)}>Chơi ngay</button>:
        p.kind==='game'&&p.id==='memory'?
        <button className="button primary" onClick={()=>setPlay(v=>!v)}>{play?'Đóng trò chơi':'Chơi ngay'}</button>:
        p.kind==='avatar'&&<button className="button primary" disabled={busy||p.equipped} onClick={()=>void act(p)}>
          {p.equipped?'Đang dùng':'Dùng avatar'}
        </button> :
        p.access&&p.access.channel!=='buy'?
        <button className="button primary" disabled={busy||!p.stock||!!p.access.reason||p.access.pending||!['review','claim'].includes(p.access.channel)} onClick={()=>void receiveItem(p)}>
         {!p.stock?'Hết hàng':p.access.pending?'Chờ duyệt':channels[p.access.channel]}
        </button>:
        <button className="button primary" disabled={busy||!p.stock||!!p.access?.reason||d.balance<p.price}
          onClick={()=>{setMessage('');setPending(p.id);}}>
          {!p.stock?'Hết hàng':d.balance<p.price?'Chưa đủ xu':'Đổi xu'}
        </button>}
    </>
 }
 const balance=d&&<div className="shop-balance"><img className="shop-balance-ic" alt="" src={thumbnail(art('coins.png'))}/><div><span>Số dư của bạn</span><strong aria-live="polite">{format(d.balance)} xu</strong></div></div>;
 return <div ref={root} className={'hv-course-page reward-store'+(spark?' spark-store':'')}>
 <header className="market-head">
  <h1>{icon('ticket')} Cửa hàng</h1>{balance}
  <button className="button" aria-expanded={panel==='gift'||!!offer} disabled={!!offer} onClick={()=>openPanel(panel==='gift'?'':'gift')}>{icon('gift')} Nhập mã quà</button>
  <button className="button primary" aria-expanded={panel==='coins'} onClick={()=>openPanel(panel==='coins'?'':'coins')}>Đổi xu</button>
 </header>
 {!d?<Load/>:<>
 <SavingsGoal/>
 <div className="market-break">{breaks}</div>
 <div hidden={panel!=='gift'&&!offer}><section className="tile gc-redeem">
  <h2>{icon('gift')} {spark?'Mã quà tặng':'Gift code'}</h2>
  <form onSubmit={e=>{e.preventDefault();if(!offer)void inspect();else if(!discount)void receive()}}>
   <input aria-label={spark?"Mã quà tặng":"Gift code"} placeholder={spark?"Nhập mã":"Nhập mã quà tặng"} maxLength={64} disabled={busy||!!offer} value={code} onChange={e=>{input(e.target.value);notify('')}}/>
   {!discount&&<button className="button primary" disabled={busy||!code.trim()}>{offer?'Nhận quà':'Kiểm tra mã'}</button>}
   {offer&&<button type="button" className="button" disabled={busy} onClick={()=>{reset();notify('')}}>Bỏ mã</button>}
  </form>
  <p role="status">{notice||(offer?(discount?(discount.product?discountLabel(discount)+'. Chỉ hiển thị sản phẩm áp dụng mã.':'Giảm '+discount.percent+'% cho một vật phẩm. Chọn món bên dưới để dùng mã.'):'Quà tặng · '+(offer.kind==='coins'?format(offer.coins)+' xu':offer.title)):'')}</p>
 </section>
 </div>
 <div hidden={panel!=='coins'}><Exchange wallet={d} store={w}/></div>
 {!discount?.product&&<div className="store-tools">
 <div className="store-find" hidden={grouped||!!discount}>
 <button type="button" aria-label="Về trang chủ" className="store-home button" data-action="student-home">{icon('left')}</button>
 {!grouped&&!discount&&<input type="search" className="store-search" placeholder="Tìm vật phẩm, skin…" aria-label="Tìm trong cửa hàng" value={search} onChange={event=>setSearch(event.target.value)}/>}
 </div>
 <nav className="shop-tabs" aria-label="Danh mục cửa hàng">
  {[['all','Tất cả'],['game','Trò chơi'],['avatar','Avatar'],['item','Vật phẩm'],...categories.map(name=>['category:'+name,name]),['characters','Nhân vật']].map(([k,label])=>
   <button key={k} className="shop-tab" aria-pressed={k==='characters'?grouped:tab===k} onClick={()=>{setSearch('');setTab(k);setPending('');setMessage('');focus('');filterOwned(false)}}>{icon(k==='all'?'layers':k==='avatar'||k==='characters'?'user':'ticket')}{label}</button>)}
  <button className="shop-tab" aria-pressed={grouped?ownedOnly:tab==='owned'} onClick={()=>{if(grouped)filterOwned(!ownedOnly);else setTab(tab==='owned'?'all':'owned');setPending('')}}>{icon('check')} Đã sở hữu</button>
 </nav></div>}
 <section aria-label="Vật phẩm">
 {grouped?<CharacterShop products={gallery.map(payable)} roster={roster} controls={controls} initial={focusPet} ownedOnly={ownedOnly}/>:<>
  <div className="shop-grid hv-goods">
   {regular.map(payable).map(p=>{
    const skin=skins.find(s=>s.id===p.id)
    return (
    <article className="product" key={p.id}>
      <div className="reward-thumb">{p.image==='/assets/lumi-game-covers.webp'&&arcadeId(p.id)?
       <div className="lumi-game-cover" data-cover={arcadeCover(p.id)}/>:<img loading="lazy" decoding="async" alt="" src={thumbnail(p.image)}/>}</div>
      <h3>{skin&&p.title===skin.title?petCardName(p.id):p.title}</h3>
      {controls(p)}
    </article>)})}
   {!discount?.product&&owners.map(id=>{
    const pet=fighters.find(f=>f.id===id)!
    const entries=gallery.filter(p=>characterOwner(p.id)===id)
    const base=entries.find(p=>p.id===id)
    return <article className="product" key={id}>
     <div className="reward-thumb"><img loading="lazy" alt="" src={listThumbnail((base??entries[0]).image)}/></div>
     <h3>{pet.name}</h3>
     <small>{base?.owned?'Đã sở hữu':base?base.access&&base.access.channel!=='buy'?channels[base.access.channel]:!base.stock?'Hết hàng':format(payable(base).price)+' xu':'Skin'} · {entries.length} dạng</small>
     <button className="button primary" onClick={()=>{focus(id);filterOwned(false);setSearch('');setTab('characters');document.querySelector('.reward-store .shop-tabs')?.scrollIntoView({block:'nearest'})}}>Xem nhân vật</button>
    </article>
   })}
  </div>
 {visibleProducts.length===0&&<p role="status">{term?'Không tìm thấy sản phẩm phù hợp.':tab==='owned'?'Bạn chưa đổi vật phẩm nào.':'Chưa có sản phẩm trong danh mục này.'}</p>}</>}<p role="status">{message}</p></section>{d.products.filter(p=>p.id===pending).map(payable).map(p=><PurchaseDialog key={p.id} item={p} balance={d.balance} busy={busy} message={message} onClose={()=>setPending('')} onConfirm={()=>act(p)}/>)}{arcade&&<OwnedArcade products={d.products} id={arcade} close={()=>setArcade('')}/>}{play&&d.products.some(p=>p.kind==='game'&&p.id==='memory'&&p.owned)&&<Memory/>}
 <ShopHistory log={d.log} products={d.products}/></>}</div>;
}
