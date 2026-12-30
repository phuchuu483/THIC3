import {useState,useEffect,useRef,type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {useWallet} from './rewards';

export type PlayApi=<T>(path:string,method?:string,body?:unknown)=>Promise<T>;
export type Game={id:string;title:string;room:string;kind:string;active:boolean;cover?:string;html?:string;url?:string};
export const modes={all:'Tất cả loại bài',training:'Training',testing:'Testing',mock:'Thi thử'};
type Info={time:number;reason:string;session:null|{id:string;expires:number;game:string};games:Game[];prices:number[];balance:number;credit:number;left:number;remaining:number;
 passed:number;spent:number;required:number[];discount:number;score:number;mode:keyof typeof modes;progressive:boolean;until?:number;
 perks:{source:string;kind:string;value:number;expires:number}[]};
type Config={games:Game[];prices:number[];limit:number;count:number;cooldown:number;lessons:number;score:number;enabled:boolean;locked:string[];
 progressive:boolean;mode:keyof typeof modes;discount:number;threshold:number;perfect:number;validDays:number;refund:boolean;milestones:number[];
 windows:{room:string;owner:number;weekday:number;start:number;end:number;free:boolean}[]};
export type Panel={time:number;cfg:Config;rooms:string[];people:{id:number;name:string;room:string;seen:number;game:string;started:number;expires:number;testing:number}[];history:{id:string;owner:number;refund:number;reason:string;kind:string;name:string;room:string;started:number;expires:number;stopped:number;title:string;price:number;minutes:number}[];
 usage:{owner:number;title:string;hour:number;n:number}[];stats:{id:number;done:number;score:number|null;minutes:number;cost:number;refunded:number;plays:number}[]};
export const clock=(ms:number)=>Math.floor(Math.max(0,ms)/60000)+':'+new Date(Math.max(0,ms)).toISOString().slice(17,19);
export const art=(g:Game)=>g.cover?<img className="lplay-cover" src={g.cover} alt=""/>:g.id==='pairs'?'🧩':g.id==='focus'?'🎯':g.kind==='html'?'🕹️':'🌐';
export const mins=[5,10,15];
const tab=sessionStorage.getItem('lumi-play-tab')||Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16)).join('');
sessionStorage.setItem('lumi-play-tab',tab);
export function Overlay({children,close,full=false}:{children:ReactNode;close:()=>void;full?:boolean}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const d=ref.current!;d.showModal();return ()=>d.close()},[]);
 return createPortal(<dialog aria-label="Lumi Play" className={'lplay lplay-modal'+(full?' lplay-full':'')} ref={ref} onCancel={e=>{e.preventDefault();close()}}>{children}</dialog>,document.body);
}
function deck(){
 const a=Array.from('🍇🍊🥝🍉🍒🍍🍇🍊🥝🍉🍒🍍');
 for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
 return a;
}
export function Arena({game}:{game:Game}){
 const [cards,deal]=useState(deck),[opened,show]=useState<number[]>([]),[hits,score]=useState(0);
 const [target,move]=useState(5);
 const pairs=game.id==='pairs';
 useEffect(()=>{
  if(!pairs){const t=setInterval(()=>move(i=>(i+1+Math.floor(Math.random()*11))%12),950);return ()=>clearInterval(t)}
  if(opened.length&&opened.length%2===0&&cards[opened.at(-1)!]!==cards[opened.at(-2)!]){
   const t=setTimeout(()=>show(opened.slice(0,-2)),650);return ()=>clearTimeout(t)
  }
 },[opened,cards,pairs]);
 if(game.kind==='desktop')return <div className="lplay-pad"><h2>{game.title}</h2><p>Trò chơi mở trong cửa sổ Lumi Agent. Thời gian vẫn chạy khi bạn quay lại đây.</p></div>;
 if(game.kind!=='native')return <iframe title={game.title} src="/arcade/play.html" onLoad={e=>e.currentTarget.contentWindow?.postMessage({html:game.html,url:game.url},location.origin)}/>;
 const wait=pairs&&opened.length>0&&opened.length%2===0&&cards[opened.at(-1)!]!==cards[opened.at(-2)!];
 return <div className="lplay-arena">
  <h2>{pairs?opened.length===12?'🎉 Ghép đủ 6 cặp!':'Tìm các cặp giống nhau':'Chạm vào ngôi sao'}</h2>
  <div className="lplay-board">{cards.map((c,i)=><button key={i} disabled={pairs?(wait||opened.includes(i)):i!==target} onClick={()=>{
   if(pairs){show([...opened,i]);score(hits+1)}else{score(hits+1);move((i+1+Math.floor(Math.random()*11))%12)}
  }}>{pairs?opened.includes(i)?c:'?':target===i?'⭐':''}</button>)}</div>
  <div className="lplay-row"><b>{pairs?hits+' lượt · ':''}{pairs?Math.floor(opened.length/2):hits} {pairs?'cặp':'điểm'}</b>
  <button onClick={()=>{show([]);deal(deck());score(0)}}>Chơi lại</button></div>
 </div>
}
export function Play({api,onFinish}:{api:PlayApi;onFinish:()=>void}){
 const wallet=useWallet();
 const [info,set]=useState<Info>(),[open,toggle]=useState(false),[choice,select]=useState(''),[busy,wait]=useState(false),[msg,note]=useState(''),[tick,update]=useState(0);
 const [locked,setLocked]=useState(false);
 const snapshot=useRef<Info|undefined>(undefined);
 const stamp=useRef(0),seq=useRef(0),previous=useRef('');
 const path='/play?tab='+tab;
 async function load(poll=false){
  const n=++seq.current,start=performance.now();
  try{
   const last=snapshot.current;
   const ping=poll&&last?.session;
   const response=await api<Info&{alive?:boolean}>(ping?path+'&heartbeat='+ping.id+'&game='+ping.game:path);
   const d=ping&&response.alive?{...last!,time:response.time}:response;
   if(n!==seq.current)return;
   if(previous.current&&!d.session){toggle(false);wallet?.refresh();if(!locked)onFinish()}
   previous.current=d.session?.id||'';
   snapshot.current=d;stamp.current=start;update(performance.now());set(d);
  }catch(e){if(n===seq.current){set(undefined);note((e as Error).message)}}
 }
 useEffect(()=>{
  if(!locked&&(open||!snapshot.current))void load();
  const t=window.setInterval(()=>{if(!locked&&!document.hidden&&(open||previous.current))void load(!open)},5000);
  const refresh=()=>{if(!document.hidden)void load()};
  const offline=()=>{seq.current++;set(undefined);note('Mất kết nối. Đang chờ xác thực lại phiên chơi…')};
  window.addEventListener('offline',offline);
  window.addEventListener('online',refresh);document.addEventListener('visibilitychange',refresh);
  return ()=>{seq.current++;clearInterval(t);window.removeEventListener('offline',offline);window.removeEventListener('online',refresh);document.removeEventListener('visibilitychange',refresh)}
 },[open,locked]);
 const session=info?.session;
 const left=session?session.expires-info.time-(tick-stamp.current):0;
 useEffect(()=>{
  if(!session)return;
  const t=setInterval(()=>update(performance.now()),250);
  return ()=>clearInterval(t);
 },[session?.id]);
 useEffect(()=>{
  if(session&&left<=0&&!locked){previous.current='';toggle(false);set(undefined);onFinish()}
 },[session?.id,left<=0]);
 async function send(data:{action:string;[key:string]:unknown}){
  if(busy)return;
  wait(true);note('');
  try{await api(path,'POST',data);if(data.action==='buy')wallet?.refresh();await load();toggle(false)}
  catch(e){note((e as Error).message);await load()}finally{wait(false)}
 }
 const games=info?.games??[];
 const picked=games.find(g=>g.id===choice)??games[0];
 const active=games.find(g=>g.id===session?.game);
 useEffect(()=>{
  if(!session||active?.kind!=='desktop'||locked)return;
  const bridge=(window as Window & {chrome?:{webview?:{postMessage:(message:string)=>void}}}).chrome?.webview;
  bridge?.postMessage('play:'+session.id+':'+active.id);
 },[session?.id,active?.kind,active?.id,locked]);
 const playing=!!session&&left>0&&tick-stamp.current<12000;
 useEffect(()=>{
  if(!session||!navigator.locks)return;
  let release=()=>{},closed=false;
  void navigator.locks.request('play-'+session.id,{ifAvailable:true},async lease=>{
   if(closed)return;
   if(!lease){previous.current='';setLocked(true);note('Phiên đang mở ở tab khác.');return}
   await new Promise<void>(r=>{release=r});
  });
  return ()=>{closed=true;release();setLocked(false)}
 },[session?.id]);
 function end(){if(confirm('Kết thúc giờ chơi ngay? Thời gian còn lại sẽ không được hoàn lại.'))void send({action:'end',id:session?.id})}
 const need=info?.required[0]??0
 const passed=info?.passed??0
 const eligible=info&&!info.reason&&info.games.length>0&&passed>=need
 const affordable=info&&(mins.some((minutes,i)=>minutes<=info.left&&passed>=info.required[i]&&info.balance>=info.prices[i])||info.credit>=5||info.perks.some(p=>p.kind==='minutes'&&p.value<=info.left&&passed>=info.required[mins.indexOf(p.value)]))
 const ready=eligible&&affordable
 const status=session?'Đang chơi':!info?'':ready?'Sẵn sàng chơi':eligible?'Chưa đủ xu':'Chưa mở khóa'
 return <section className="lplay lplay-banner" data-ready={!!ready}>
  <i className="week-art week-pad" aria-hidden="true"/>
  <div><strong>Lumi Play · Giờ giải lao</strong>{status&&<span className="play-status">{ready?'✓ ':''}{status}</span>}
   <small>{msg||info?.reason||(eligible&&!affordable?'Em cần thêm xu để đổi vé chơi.':'Dùng xu đổi 5, 10 hoặc 15 phút chơi')}</small>
  </div>
  {need>0&&!session&&<span className="play-meter">{Math.min(passed,need)}/{need} bài
   <progress aria-label="Tiến độ mở vé 5 phút" max={need} value={Math.min(passed,need)}/>
  </span>}
  <button className="lplay-go" onClick={()=>{note('');toggle(true)}}>Mở Lumi Play →</button>
  {msg&&!session&&<button data-action="student-home">Về học tập</button>}
  {playing&&!locked?<Overlay full close={()=>toggle(!open)}>
   <header className="lplay-row"><strong>🎮 {active?.title||'Lumi Play'}</strong>
    <b className="lplay-time" data-warn={left<=120000}>{left<=30000?'Sắp hết giờ! ':left<=120000?'Còn dưới 2 phút ':''}{clock(left+999)}</b>
    <button onClick={()=>toggle(!open)}>{open?'Quay lại':'Đổi trò'}</button><button data-lumi-end disabled={busy} onClick={end}>Kết thúc</button></header>
   {msg&&<small role="alert">{msg}</small>}
   {open||!active?<div className="lplay-pad"><h2>Chọn trò chơi</h2><div className="lplay-grid">{games.map(g=><button key={g.id} disabled={busy} onClick={()=>send({action:'switch',id:session.id,game:g.id})}>{art(g)} {g.title}</button>)}</div></div>:<Arena key={active.id} game={active}/>}
  </Overlay>:open&&<Overlay close={()=>toggle(false)}>
   <div className="lplay-row"><h2>🎮 Lumi Play</h2><button aria-label="Đóng" onClick={()=>toggle(false)}>✕</button></div>
   {info&&!session?<><p>🪙 {info.balance.toLocaleString('vi')} xu · Còn {info.remaining} lượt · Tối đa {info.left} phút {info.until?'trước '+new Date(info.until).toLocaleTimeString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit'}):'hôm nay'}</p>
   {info.required[2]>0&&<section className="lplay-progress">
    <strong>Tiến độ mở vé · {info.passed} bài khả dụng</strong>
    <progress aria-label="Tiến độ mở vé 15 phút" max={info.required[2]} value={Math.min(info.passed,info.required[2])}/>
    <small>{modes[info.mode]} từ {info.score}%{info.progressive?' · Mỗi bài chỉ tính một lần trong ngày · Đã dùng '+info.spent+' bài':''}</small>
   </section>}
   {info.discount>0&&<p>🎉 Giá đã giảm {info.discount}% cho lượt này.</p>}
   <h3>Chọn trò chơi</h3><div className="lplay-grid">{games.map(g=><button key={g.id} aria-pressed={picked===g} onClick={()=>select(g.id)}>{art(g)} {g.title}</button>)}</div>
   <h3>Chọn vé giải lao</h3>
   <small>Thời gian chạy liên tục ngay khi mua, kể cả khi đóng trang. Bạn có thể đổi trò trong phiên.</small>
   <div className="lplay-grid">{mins.map((m,i)=><button className="lplay-go" key={m} disabled={busy||!!info.reason||m>info.left||info.balance<info.prices[i]||info.passed<info.required[i]} onClick={()=>{
    if(confirm('Dùng '+info.prices[i]+' xu chơi '+m+' phút?'))void send({action:'buy',game:picked.id,minutes:m,price:info.prices[i]})
   }}>{m} phút · {info.prices[i]} xu
    {info.passed<info.required[i]?<small>🔒 Cần thêm {info.required[i]-info.passed} bài</small>:m>info.left?<small>Không đủ thời gian</small>:info.balance<info.prices[i]?<small>Thiếu {info.prices[i]-info.balance} xu</small>:null}
   </button>)}</div>
   {info.perks.map(p=><div className="lplay-row lplay-box" key={p.source}>
    <b>🎁 {p.source.startsWith('perfect:')?'Điểm tuyệt đối':'Chuỗi '+p.source.split(':')[1]+' ngày'} · {p.value}{p.kind==='minutes'?' phút':'% giảm giá'}
     <small>Hết hạn {new Date(p.expires).toLocaleString('vi-VN')}</small></b>
    {p.kind==='minutes'?<button disabled={busy||!!info.reason||p.value>info.left||info.passed<info.required[mins.indexOf(p.value)]}
     onClick={()=>send({action:'buy',game:picked.id,minutes:p.value,perk:p.source,price:0})}>Dùng vé</button>:<small>Tự áp dụng nếu ưu đãi hơn</small>}
   </div>)}
   {info.credit>=5&&<button disabled={busy||!!info.reason} onClick={()=>send({action:'buy',game:picked.id,minutes:5,gift:true,price:0})}>🎁 Dùng 5 phút được tặng (còn {info.credit} phút)</button>}
   <p role="status">{msg||info.reason||(info.balance<Math.min(...info.prices)?'Bạn chưa đủ xu.':'')}</p></>:<p>{msg||'Đang xác thực phiên chơi…'}</p>}
  </Overlay>}
 </section>
}
