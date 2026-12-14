import {useEffect,useRef,useState} from 'react';
import {icon} from './shared';
import type {AdminUser} from './types';
import type {RewardBadge} from './rewards';

export type RewardApi=<T>(path:string,method?:string,body?:unknown)=>Promise<T>;
type Item={id:string;title:string;kind:'game'|'item'|'avatar';category:string;image:string;version:number;stock:number;created:number|null;paid:number|null;equipped:number};
const actions={gift:'Tặng vật phẩm',take:'Thu hồi vật phẩm',wear:'Dùng làm ảnh đại diện',default:'Dùng ảnh mặc định',grant:'Trao huy hiệu',deny:'Thu hồi huy hiệu',auto:'Khôi phục tự động'};
type Action=keyof typeof actions;
type Entry={username:string;created:number;action:Action;title:string;refund:number;subject:string|null};
type View={points:number;coins:number;streak:number;courses:{id:number;name:string;majorName:string}[];course:number;badges:RewardBadge[];products:Item[];history:Entry[]};
type Pending={action:Action;target:string;version:number;title:string;created?:number|null;paid?:number|null;equipped?:number};
const number=(n:number)=>n.toLocaleString('vi-VN');
const date=(n:number)=>new Date(n).toLocaleDateString('en-GB')+' '+new Date(n).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
const category=(p:Item)=>p.category||({game:'Trò chơi',avatar:'Avatar',item:'Vật phẩm'})[p.kind];
const art=(name:string)=>'/assets/hv-'+name;
function Popup({label,close,children,busy=false,tools}:{label:string;tools?:React.ReactNode;close:()=>void;children:React.ReactNode;busy?:boolean}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const el=ref.current!;el.showModal();return ()=>el.close();},[]);
 return <dialog ref={ref} className="reward-popup" aria-label={label}
  onCancel={e=>{e.preventDefault();if(!busy)close();}} onClick={e=>{e.stopPropagation();if(e.target===ref.current&&!busy)close();}}>
  <div><header className="dialog-head"><h2>{label}</h2>{tools}
   <button type="button" aria-label="Đóng" disabled={busy} className="icon-button" onClick={close}>{icon('cross')}</button></header>
   <div className="reward-body">{children}</div></div>
 </dialog>;
}

export function UserRewards({user,api,close}:{user:AdminUser;api:RewardApi;close:()=>void}){
 const [view,setView]=useState<View|null>(null);
 const [course,setCourse]=useState(0);
 const [tab,setTab]=useState('items');
 const [panel,setPanel]=useState<'gift'|'award'|'history'|Item|RewardBadge|null>(null);
 const [pending,setPending]=useState<Pending|null>(null);
 const [search,setSearch]=useState(''),[kind,setKind]=useState('');
 const [giftSearch,setGiftSearch]=useState('');
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [loading,setLoading]=useState(true),[retry,setRetry]=useState(0);
 const path='/admin/users/'+user.id+'/rewards?course=';
 useEffect(()=>{
  let live=true;
  setLoading(true);setError('');
  api<View>(path+course).then(data=>{if(live)setView(data);}).catch(e=>{if(live)setError(e.message);})
   .finally(()=>{if(live)setLoading(false);});
  return ()=>{live=false;};
 },[api,path,course,retry]);
 const owned=view?.products.filter(p=>p.created!==null)??[];
 const avatar=owned.find(p=>p.equipped)?.image??art('avatar.png');
 const choices=view?.products.filter(p=>p.created===null&&p.title.toLowerCase().includes(giftSearch.trim().toLowerCase()))??[];
 const available=view?.badges.filter(b=>!b.earned&&b.canGrant)??[];
 const badgeChoices=available.filter(b=>b.title.toLowerCase().includes(giftSearch.trim().toLowerCase()));
 const visible=owned.filter(p=>(!kind||category(p)===kind)&&p.title.toLowerCase().includes(search.trim().toLowerCase()));
 const subject=view?.courses.find(c=>c.id===view.course);
 function propose(action:Action,item:Item|RewardBadge){
  setNotice('');setError('');setPanel(null);
  setPending('id' in item?
    {action,target:item.id,title:item.title,version:item.version,created:item.created,paid:item.paid,equipped:item.equipped}:
    {action,target:item.image,title:item.title,version:item.version});
 }
 async function save(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();e.stopPropagation();
  if(busy||!pending||!view)return;
  const form=new FormData(e.currentTarget);
  (e.currentTarget.elements.namedItem("password") as HTMLInputElement).value="";
  setBusy(true);setError('');
  try{
   const data=await api<View>(path+view.course,'POST',{...pending,adminPassword:form.get('password'),refund:form.has('refund')});
   setView(data);user.coins=data.coins;
   user.avatar=data.products.find(p=>p.equipped)?.image??null;
   setNotice(actions[pending.action]+' thành công · '+pending.title);
   setPending(null);setSearch('');setKind('');
  }catch(e){setError(e instanceof Error?e.message:'Chưa lưu được thay đổi.');}
  finally{setBusy(false);}
 }
 const reload=()=>{setPending(null);setPanel(null);setCourse(0);setRetry(n=>n+1);};
 const historyButton=<button className="button" onClick={()=>setPanel('history')}>{icon('history')} Lịch sử thay đổi</button>;
 return <Popup label="Vật phẩm & thành tích" close={close} busy={busy} tools={view&&historyButton}>
  <div className="reward-profile">
   <img src={avatar} alt=""/><div><strong>{user.last} {user.first}</strong><small>@{user.username}</small></div>
   {view&&<div className="reward-stats"><b>⭐ {number(view.points)} điểm</b><b>🪙 {number(view.coins)} xu</b><b>🔥 {view.streak} ngày</b></div>}
  </div>
  {loading&&<p role="status">Đang tải…</p>}
  {!pending&&error&&<p role="alert" className="wrong">{error} <button className="button" onClick={reload}>Tải lại</button></p>}
  {notice&&<p className="ok" role="status">{notice}</p>}
  {view&&!loading&&<>
   <nav className="reward-tabs">{[['items','Vật phẩm'],['badges','Thành tích']].map(([key,label])=>
    <button key={key} className={'button '+(tab===key?'primary':'')} aria-pressed={tab===key} onClick={()=>setTab(key)}>{label}</button>)}</nav>
   <div className="reward-columns" data-tab={tab}>
    <section className="reward-items">
     <header><h3>{icon('bag')} Vật phẩm sở hữu</h3><button className="button primary" onClick={()=>{setGiftSearch('');setPanel('gift');}}>+ Tặng đồ</button></header>
     <div className="reward-search"><input aria-label="Tìm vật phẩm" type="search" placeholder="Tìm vật phẩm" value={search} onChange={e=>setSearch(e.target.value)}/>
      <select aria-label="Loại vật phẩm" value={kind} onChange={e=>setKind(e.target.value)}><option value="">Tất cả loại</option>
       {[...new Set(owned.map(category))].map(k=><option key={k}>{k}</option>)}</select></div>
     {visible.map(p=><article key={p.id}>
      <img alt="" src={p.image}/><div><strong>{p.title}</strong>{!!p.equipped&&<small className="ok">✓ Đang dùng</small>}<small>{date(p.created!)}</small></div>
      <b className="reward-price">{p.paid?number(p.paid)+' xu':'Quà tặng'}</b>
      <button className="icon-button" aria-label={'Quản lý '+p.title} onClick={()=>setPanel(p)}>⋮</button>
     </article>)}
     <small>{visible.length?visible.length+' vật phẩm':owned.length?'Không tìm thấy vật phẩm.':'Chưa sở hữu vật phẩm nào.'}</small>
    </section>
    <section className="reward-badges">
     <header><h3>🏆 Thành tích & Huy hiệu</h3>
      <button className="button primary" disabled={!subject} onClick={()=>{setGiftSearch('');setPanel('award');}}>+ Trao huy hiệu</button>
     </header>
     {view.courses.length?<select aria-label="Môn học" value={view.course} onChange={e=>{setCourse(Number(e.target.value));setNotice('');}}>
      {view.courses.map(c=><option value={c.id} key={c.id}>{c.majorName} · {c.name}</option>)}</select>:<p>Tài khoản chưa được cấp môn học.</p>}
     {view.badges.map(b=><article key={b.image}>
      <img alt="" src={b.src} className={b.earned?'':'unearned'}/>
      <div><strong>{b.title}</strong><small>{b.rule}</small>{!b.canGrant&&!b.earned&&<small>Đã hết lượt trao</small>}
       {!b.manual&&b.mode==='auto'&&!b.earned&&<small><progress value={Math.min(b.current,b.goal)} max={b.goal}/> {b.current}/{b.goal}</small>}</div>
      <b className={'pill '+(b.earned?'green':'')}>{b.mode==='grant'?'Đã trao':b.mode==='deny'?'Đã thu hồi':b.earned?'✓ Đã đạt':'Chưa đạt'}</b>
      <button className="icon-button" aria-label={'Quản lý '+b.title} onClick={()=>setPanel(b)}>⋮</button>
     </article>)}
    </section>
   </div>
   <footer><small>{icon('shield')} Mọi thay đổi đều được ghi lại.</small>
    {historyButton}</footer>
  </>}
  {panel&&<Popup close={()=>setPanel(null)} label={panel==='award'?actions.grant:panel==='gift'?'Tặng vật phẩm':panel==='history'?'Lịch sử thay đổi':panel.title}>
   {panel==='history'?<>
    {view?.history.map((h,i)=><article key={i}><div><strong>{actions[h.action]} · {h.title}</strong>
     <small>{h.subject}{h.action==='take'?(h.refund?'Hoàn '+number(h.refund)+' xu':'Không hoàn xu'):''}</small>
     <small>@{h.username} · {date(h.created)}</small></div></article>)}
    {!view?.history.length&&<p>Chưa có thay đổi từ quản trị viên.</p>}
   </>:panel==='award'?<>
    <div><strong>{user.last} {user.first} · @{user.username}</strong><small>{subject?.name}</small></div>
    {available.length>0&&<input type="search" value={giftSearch} aria-label="Tìm huy hiệu" placeholder="Tìm huy hiệu" onChange={e=>setGiftSearch(e.target.value)}/>}
    {badgeChoices.map(b=><article key={b.image}>
     <img alt="" src={b.src}/>
     <div><strong>{b.title}</strong><small>{b.rule}</small>
      <small>{b.mode==='deny'?'Đã thu hồi':b.manual?'Chưa được trao':'Tiến độ '+b.current+'/'+b.goal}</small></div>
     <button className="button primary" onClick={()=>propose('grant',b)}>{b.mode==='deny'?'Trao lại':'Trao'}</button>
    </article>)}
    {!badgeChoices.length&&<p>{available.length?'Không tìm thấy huy hiệu phù hợp.':'Không còn huy hiệu có thể trao cho môn này.'}</p>}
   </>:panel==='gift'?<>
    <input type="search" value={giftSearch} aria-label="Tìm quà" placeholder="Tìm quà" onChange={e=>setGiftSearch(e.target.value)}/>
    {choices.map(p=><article key={p.id}><img src={p.image} alt=""/><div><strong>{p.title}</strong><small>{category(p)} · Còn {p.stock}</small></div>
     <button className="button" onClick={()=>propose('gift',p)}>Tặng</button></article>)}
    {!choices.length&&<p>Không có vật phẩm phù hợp để tặng.</p>}
   </>:'id' in panel?<>
    {panel.kind==='avatar'&&<button className="button" onClick={()=>propose(panel.equipped?'default':'wear',panel)}>{panel.equipped?actions.default:actions.wear}</button>}
    <button className="button" onClick={()=>propose('take',panel)}>{icon('trash')} Thu hồi vật phẩm</button>
   </>:<>
    <p>{panel.rule}{!panel.manual&&' · '+panel.current+'/'+panel.goal}</p>
    <button className="button" disabled={!panel.earned&&!panel.canGrant} onClick={()=>propose(panel.earned?'deny':'grant',panel)}>{panel.earned?actions.deny:actions.grant}</button>
    {panel.mode!=='auto'&&<button className="button" onClick={()=>propose('auto',panel)}>Khôi phục tự động</button>}
   </>}
  </Popup>}
  {pending&&<Popup label={actions[pending.action]} busy={busy} close={()=>{setPending(null);setError('');}}>
   <form onSubmit={save}>
    <strong>{pending.title} · @{user.username}</strong>
    {pending.action==='take'?<>
     <p>Vật phẩm sẽ được trả về kho.{pending.equipped?' Học viên sẽ dùng ảnh mặc định.':''}</p>
     {pending.paid?<label className="refund"><input type="checkbox" name="refund"/> Hoàn {number(pending.paid)} xu đã mua vào ví</label>:<p>Quà tặng không được hoàn xu.</p>}
    </>:pending.action==='gift'?<p>Trừ 1 vật phẩm trong kho. Học viên không mất xu.</p>:
     pending.action==='wear'||pending.action==='default'?<p>Thay đổi ảnh đại diện của tài khoản này.</p>:
     <p>{subject?.name} · {pending.action==='auto'?'Xét lại theo tiến độ học thật.':'Giữ trạng thái thủ công cho đến khi khôi phục tự động.'}</p>}
    <label>Mật khẩu quản trị viên<input type="password" name="password" required autoComplete="current-password"/></label>
    {error&&<p role="alert" className="wrong">{error} <button type="button" disabled={busy} className="button" onClick={reload}>Tải lại</button></p>}
    <button className="button primary" disabled={busy}>{busy?'Đang lưu…':'Xác nhận'}</button>
   </form>
  </Popup>}
 </Popup>;
}
