import {Companion} from './companion';
import {thumbnail} from './thumbnails';
import {discountLabel,groupName,productGroup} from '../gift-target.mjs';
import type {Product} from './shop-manager';
import {softIcon} from './admin-icons';
import {usePageState} from './reload-position';
import {keepDraft,readDraft,outsideDialog,discardDraft} from './admin-drafts';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {BellIcon} from './admin-header-tools';
import type {Gift,AdminUser} from './types';
import type {Api} from './studio-model';
import {icon} from './shared';

type Props={gifts:Gift[];users:AdminUser[];api:Api;refresh:()=>Promise<void>;flash:(message:string,error?:boolean)=>void};
type HistoryRow={name:string;username:string;created:number;reward:string;code:string};
type Editor={mode:'edit'|'delete'|'history';gift?:Gift};
const path='/admin/giftcodes';
const today=()=>new Date(Date.now()+25200000).toISOString().slice(0,10);
const date=(v:string)=>v?v.split('-').reverse().join('/'):'Không giới hạn';
const reward=(g:Gift)=>g.kind==='discount'?discountLabel(g):g.kind==='coins'?g.coins.toLocaleString('vi-VN')+' xu':g.title||'Vật phẩm';
const errorText=(e:unknown)=>e instanceof Error?e.message:'Vui lòng thử lại.';
const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(7)),b=>b.toString(16).padStart(2,'0')).join('').toUpperCase();
export function statusOf(g:Gift,day:string){
 if(!g.active)return 'Khóa';
 if(g.end&&g.end<day)return 'Hết hạn';
 if(g.used>=g.quantity)return 'Hết lượt';
 if(g.start>day)return 'Chưa mở';
 return 'Mở';
}
const soon=(g:Gift,day:string)=>statusOf(g,day)==='Mở'&&!!g.end&&Date.parse(g.end)-Date.parse(day)<=3*86400000;
const cards=[['Tổng số mã','ticket',''],['Đang mở','check','Mở'],['Sắp hết hạn','clock','Sắp hết hạn'],['Khóa','locked','Khóa']] as const;

export type Ticket={code:string;reward:string;name?:string;expires?:string;available?:boolean};
export function GiftTicket({ticket}:{ticket:Ticket}){
 return <div className="gc-ticket"><div><strong>{ticket.reward}</strong><b>{ticket.code}</b>
  {ticket.name&&<span className="gc-owner">{ticket.name}</span>}</div>
  <Companion><img src={thumbnail('/assets/hv-shop-cat.png')} alt=""/></Companion></div>;
}
const normalize=(s:string)=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d').trim();
function SendGift({gift,users,api,close,flash}:{gift:Gift;users:AdminUser[];api:Api;close:()=>void;flash:Props['flash']}){
 const ref=useRef<HTMLDialogElement>(null);
 const [search,find]=useState(''),[error,report]=useState('');
 const [stage,setStage]=useState<'pick'|'confirm'|'busy'|'sent'>('pick');
 const [selected,select]=useState<number[]>([]);
 const [sent,setSent]=useState<Set<number>>();
 const [reload,retry]=useState(0);
 const [request,newRequest]=useState(()=>random()+random());
 const students=users.filter(u=>u.role==='user');
 const count=selected.length,all=count>0&&count===students.length;
 const remaining=gift.quantity-gift.used;
 const duplicates=selected.filter(id=>sent?.has(id)).length;
 const busy=stage==='busy'||stage==='sent';
 const url=path+'/'+gift.id+'/send';
 const term=normalize(search).replace(/^@/,'');
 const visible=students.filter(u=>normalize(u.last+' '+u.first+' '+u.username).includes(term));
 useEffect(()=>{const node=ref.current!;node.showModal();return ()=>node.close()},[]);
 useEffect(()=>{
  let live=true;
  api<number[]>(url).then(ids=>{if(live)setSent(new Set(ids))},e=>{if(live)report(errorText(e))});
  return ()=>{live=false};
 },[url,reload,api]);
 function choose(ids:number[]){
  select(ids);newRequest(random()+random());if(sent)report('');
 }
 async function send(){
  if(busy||!count||!sent)return;
  if(stage==='pick'&&(all||duplicates||count>remaining)){setStage('confirm');return}
  setStage('busy');report('');
  try{
   const result=await api<{delivered:number}>(url,'POST',{
    request,code:gift.code,version:gift.version,scope:all?'all':'selected',recipients:selected
   });
   setStage('sent');
   setTimeout(()=>{close();flash('Đã gửi vé cho '+result.delivered+' học sinh.')},550);
  }catch(e){report(errorText(e));setStage('pick')}
 }
 return <dialog className="gc-send" aria-labelledby="gc-send-title" ref={ref}
  onCancel={e=>{e.preventDefault();if(!busy)close()}} onClick={e=>{if(!busy&&outsideDialog(e.nativeEvent,e.currentTarget))close()}}>
  <div className="gc-frame">
   <header><h2 id="gc-send-title"><i aria-hidden/>Tặng Gift code</h2><button disabled={busy} aria-label="Đóng" onClick={close}>×</button></header>
   <div className="gc-preview"><div><strong>{reward(gift)}</strong><code>{gift.code}</code>
    <span>{icon('ticket')} Còn {remaining} lượt dùng chung</span></div>
    <img src="/assets/gift-sender.webp" alt=""/></div>
   {stage==='pick'?<>
    <div className="gc-pick"><b>Chọn học sinh</b><span aria-live="polite">Đã chọn {count}/{students.length}</span></div>
    <div className="gc-find">{icon('search')}<input type="search" placeholder="Tìm tên hoặc tài khoản..." aria-label="Tìm học sinh" value={search} onChange={e=>find(e.target.value)}/></div>
    <label className="gc-every"><input type="checkbox" checked={all} disabled={!students.length}
      ref={node=>{if(node)node.indeterminate=!!count&&!all}}
      onChange={e=>choose(e.target.checked?students.map(u=>u.id):[])}/>Tất cả học sinh ({students.length})</label>
    <div className="gc-recipients">
     {visible.map(u=><label key={u.id}><input type="checkbox" checked={selected.includes(u.id)}
      onChange={e=>choose(e.target.checked?[...selected,u.id]:selected.filter(id=>id!==u.id))}/>
      <img alt="" loading="lazy" src={thumbnail(u.avatar||'/assets/hv-avatar.png')}/>
      <span>{[u.last,u.first].filter(Boolean).join(' ')||u.username}<small>@{u.username}</small></span>
      {sent?.has(u.id)&&<em>Đã tặng</em>}</label>)}
     {!visible.length&&<p>Không tìm thấy học sinh.</p>}
    </div>
   </>:<div className="gc-confirm" role="status">
    {stage==='sent'?'Đã gửi vé thành công!':stage==='busy'?'Đang gửi vé…':
     <>Gửi vé cho {all?'tất cả ':''}{count} học sinh?{!!duplicates&&<p>{duplicates} học sinh đã nhận mã này và sẽ nhận thêm thông báo. Lượt dùng không tăng.</p>}</>}
   </div>}
   {!busy&&count>remaining&&<div role="alert">Chỉ còn {remaining} lượt, không đủ cho {count} học sinh.</div>}
   {error&&<div role="alert">{error} {!sent&&<button className="button" onClick={()=>{report('');retry(reload+1)}}>Thử lại</button>}</div>}
   {!error&&count<=remaining&&stage==='pick'&&<small className="gc-hint"><BellIcon/> {sent?'Vé sẽ hiện trong thông báo của từng học sinh.':'Đang kiểm tra danh sách đã tặng…'}</small>}
   <footer>
    <button className="button" disabled={busy} onClick={()=>stage==='confirm'?setStage('pick'):close()}>{stage==='confirm'?'Quay lại':'Hủy'}</button>
    <button className="button primary" data-sent={stage==='sent'} disabled={!sent||!count||busy} onClick={send}>
     {icon('send')}{stage==='sent'?'Đã gửi':stage==='busy'?'Đang gửi…':stage==='confirm'?'Xác nhận gửi':'Gửi vé ('+count+')'}</button>
   </footer>
  </div>
 </dialog>;
}

function GiftDialog({editor,api,close,saved}:{editor:Editor;api:Api;close:()=>void;saved:(codes:string[])=>void}){
 const {gift:g,mode}=editor;
 const key='gift:'+(g?.id??'add');
 const draft=mode==='edit'?readDraft(key):undefined;
 const value=(name:string)=>draft?.get(name)?.toString();
 const [kind,choose]=useState(value('kind')??(g?.kind==='discount'&&g.product?'targeted':g?.kind??'discount'));
 const [batch,multiple]=useState(Number(value('batch')??1)>1);
 const [code,change]=useState(value('code')??g?.code??'');
 const [items,setItems]=useState<Product[]>([]);
 const groups=Array.from(new Set(items.map(productGroup)));
 const [history,setHistory]=useState<HistoryRow[]>();
 const [busy,lock]=useState(false),[error,report]=useState('');
 const ref=useRef<HTMLDialogElement>(null);
 const url=path+(g?'/'+g.id:'');
 useEffect(()=>{
  const node=ref.current!;node.showModal();
  if(mode==='history')api<HistoryRow[]>(url).then(setHistory).catch(e=>report(errorText(e)));
  if(mode==='edit')api<typeof items>('/admin/shop-products').then(setItems).catch(e=>report(errorText(e)));
  return ()=>node.close();
 },[]);
 function dismiss(keep=false){
  if(busy)return;
  if(mode==='edit'){
   if(keep)keepDraft(key,ref.current!.querySelector('form')!);
   else discardDraft(key);
  }
  close();
 }
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(busy||mode==='history')return;
  const fields=new FormData(e.currentTarget);
  const data={...Object.fromEntries(fields),version:g?.version,active:fields.has('active'),kind,code,
   batch:batch?Number(fields.get('batch')):1,percent:Number(fields.get('percent')),coins:Number(fields.get('coins')),
   quantity:Number(fields.get('quantity')),perUser:Number(fields.get('perUser'))};
  lock(true);report('');
  try{
   const result=await api<{codes?:string[]}>(url,mode==='delete'?'DELETE':g?'PUT':'POST',data);
   discardDraft(key);saved(result.codes??[]);
  }catch(e){report(errorText(e));lock(false)}
 }
 return <dialog className="goods-editor gc-dialog" ref={ref} onCancel={e=>{e.preventDefault();dismiss(true)}} onClick={e=>{if(outsideDialog(e.nativeEvent,e.currentTarget))dismiss(true)}}>
 <form onSubmit={submit}>
  <header className="dialog-head"><h2>{mode==='history'?'Lịch sử · '+g?.code:mode==='delete'?'Xóa mã':g?'Chỉnh sửa mã':'Tạo mã mới'}</h2>
   <button type="button" className="icon-button" aria-label="Đóng" onClick={()=>dismiss()}>×</button></header>
  {mode==='history'?<div>{history?.map((h,i)=><article key={i}><b>{h.name||h.username||'Tài khoản đã xóa'} {h.username&&'· '+h.username}</b>
    <p>{h.code} · {h.reward}</p><small>{new Date(h.created).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})}</small></article>)}
    {!history?.length&&!error&&(history?'Chưa có lượt sử dụng.':'Đang tải…')}</div>:
   mode==='delete'?<p>Xóa <b>{g?.code}</b> khỏi danh sách? {g?.used?'Mã đã sử dụng sẽ được lưu trữ và không thể tạo lại.':''}</p>:<>
    {!g&&<label className="gc-inline"><input type="checkbox" checked={batch} onChange={e=>multiple(e.target.checked)}/> Tạo hàng loạt</label>}
    {batch?<label>Số mã ngẫu nhiên<input required type="number" min={2} max={100} name="batch" defaultValue={value('batch')??10}/></label>:
     <label>Mã quà tặng<div className="gc-inline"><input name="code" required maxLength={64} pattern="[A-Za-z0-9_\-]+" value={code} onChange={e=>change(e.target.value.toUpperCase())}/>
      <button type="button" className="button" onClick={()=>change(random())}>Ngẫu nhiên</button></div></label>}
    <div className="goods-pair">
     <label>Loại quà<select name="kind" value={kind} onChange={e=>choose(e.target.value)}>
      <option value="discount">Giảm giá</option><option value="targeted">Giảm giá theo sản phẩm</option>
      <option value="coins">Tặng xu</option><option value="product">Tặng vật phẩm</option>
     </select></label>
     {kind==='product'?<label>Vật phẩm<select key={items.length} name="product" required defaultValue={value('product')??g?.product??''}><option value="">Chọn vật phẩm</option>
      {items.map(p=><option value={p.id} key={p.id}>{p.title} · {p.active?'Còn '+p.stock:'Khóa'}</option>)}</select></label>:
      kind==='coins'?<label key="coins">Số xu<input name="coins" required type="number" min={1} max={2147483647} defaultValue={value('coins')??(g?.coins||50)}/></label>:
      <label key="percent">Mức giảm (%)<input name="percent" required type="number" min="0.01" step="any" max={100} defaultValue={value('percent')??g?.percent??20}/></label>}
     {kind==='targeted'&&<label style={{gridColumn:'1 / -1'}}>Áp dụng cho
      <select name="product" required key={items.length} defaultValue={value('product')??g?.product??''}>
       <option value="">Chọn nhóm hoặc một sản phẩm</option>
       <optgroup label="Toàn bộ nhóm">{groups.map(key=>
        <option key={key} value={key}>Tất cả · {groupName(key)}</option>)}</optgroup>
       {groups.map(key=><optgroup key={key} label={groupName(key)+' · Chọn riêng'}>
        {items.filter(p=>productGroup(p)===key).map(p=><option key={p.id} value={p.id}>
         {p.title} · {p.price.toLocaleString('vi-VN')} xu{!p.active?' · Khóa':!p.stock?' · Hết hàng':''}
        </option>)}
       </optgroup>)}
      </select>
      <small>Mỗi lượt giảm giá cho một sản phẩm phù hợp, tính trên giá đang bán.</small>
     </label>}
     <label>Tổng lượt mỗi mã<input name="quantity" type="number" required min={g?.used??1} defaultValue={value('quantity')??g?.quantity??50}/></label>
     <label>Lượt mỗi tài khoản<input name="perUser" type="number" required min={1} defaultValue={value('perUser')??g?.perUser??1}/></label>
     <label>Ngày bắt đầu<input type="date" name="start" defaultValue={value('start')??g?.start}/></label>
     <label>Ngày hết hạn<input type="date" name="end" defaultValue={value('end')??g?.end}/></label>
    </div>
    <small>Bỏ trống để không giới hạn ngày. Mã dùng đến hết ngày theo giờ Việt Nam.</small>
    <label className="gc-inline"><input name="active" type="checkbox" defaultChecked={draft?draft.has('active'):!!(g?.active??1)}/> Mở mã</label>
   </>}
  {error&&<p role="alert">{error}</p>}
  {mode!=='history'&&<footer><button type="button" className="button" disabled={busy} onClick={()=>dismiss()}>Hủy</button>
   <button className={'button '+(mode==='delete'?'danger':'primary')} disabled={busy}>{mode==='delete'?'Xóa mã':batch?'Tạo hàng loạt':'Lưu mã'}</button></footer>}
 </form></dialog>
}

export function GiftCodes({gifts,users,api,refresh,flash}:Props){
 const [search,find]=usePageState('gift-codes.search','');
 const [limit,size]=usePageState('gift-codes.limit',10);
 const [page,go]=usePageState('gift-codes.page',0);
 const [filter,pick]=useState(''),[selected,select]=useState('');
 const [editor,open]=useState<Editor>(),[sending,send]=useState<Gift>();
 const [day,setDay]=useState(today);
 const [busy,lock]=useState(false);
 useEffect(()=>{const t=setInterval(()=>setDay(today()),30000);return ()=>clearInterval(t)},[]);
 const match=(g:Gift,f:string)=>!f||(f==='Sắp hết hạn'?soon(g,day):statusOf(g,day)===f);
 const rows=gifts.filter(g=>match(g,filter)&&[g.code,reward(g),g.quantity].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
 const last=Math.max(0,Math.ceil(rows.length/limit)-1),current=Math.min(page,last),start=current*limit;
 const shown=rows.slice(start,start+limit),g=shown.find(x=>x.code===selected)??shown[0];
 function reset(){find('');pick('');go(0);select('')}
 function copy(text:string){navigator.clipboard?.writeText(text).then(()=>flash('Đã sao chép.')).catch(()=>flash('Không thể sao chép.',true));if(!navigator.clipboard)flash('Trình duyệt không hỗ trợ sao chép.',true)}
 async function reload(){
  lock(true);
  try{await refresh()}catch(e){flash(errorText(e),true)}finally{lock(false)}
 }
 async function toggle(row:Gift){
  lock(true);
  try{await api(path+'/'+row.id,'PATCH',{active:!row.active,version:row.version});await refresh()}
  catch(e){flash(errorText(e),true)}finally{lock(false)}
 }
 function saved(codes:string[]){
  open(undefined);
  if(codes.length>1||!editor?.gift)reset();
  if(codes.length)select(codes.length>1?codes[codes.length-1]:codes[0]);
  void reload();flash(codes.length>1?'Đã tạo '+codes.length+' mã.':'Đã cập nhật Gift code.');
 }
 function pill(row:Gift){
  const s=statusOf(row,day),label=row.active?'Khóa':'Mở';
  return <button type="button" className="pill status-toggle" data-live={s==='Mở'} disabled={busy}
    title={'Bấm để '+label.toLowerCase()+' mã'} aria-label={label+' mã '+row.code}
    onClick={e=>{e.stopPropagation();select(row.code);void toggle(row)}}>{s==='Mở'?'● ':''}{s}</button>
 }
 return <div className="gc">
  <div className="gc-stats">{cards.map(([label,symbol,f])=><button className="tile" key={label} aria-pressed={filter===f} onClick={()=>{reset();pick(f)}}>
   {softIcon(symbol)}<span>{label}<b>{gifts.filter(r=>match(r,f)).length}</b></span></button>)}</div>
  <div className="gc-body">
   <section className="tile gc-list">
    <header><h2>{softIcon('ticket')}Danh sách mã</h2><button className="button primary" disabled={busy} onClick={()=>open({mode:'edit'})}>＋ Tạo mã mới</button></header>
    <div className="gc-tools">
     <label>{icon('search')}<input type="search" aria-label="Tìm mã" placeholder="Tìm mã quà tặng..." value={search} onChange={e=>{find(e.target.value);go(0)}}/></label>
     <select aria-label="Trạng thái" value={filter} onChange={e=>{pick(e.target.value);go(0)}}><option value="">Trạng thái</option>
      {['Mở','Khóa','Chưa mở','Sắp hết hạn','Hết hạn','Hết lượt'].map(f=><option key={f}>{f}</option>)}</select>
     <button className="icon-button" title="Xóa bộ lọc" onClick={reset}>{icon('resetFilter')}</button>
     <button className="button" disabled={busy} onClick={reload}>Làm mới</button>
    </div>
    <div className="scroll-table"><table><thead><tr>{['Mã quà tặng','Ưu đãi','Đã dùng','Hạn dùng','Trạng thái'].map(label=><th key={label}>{label}</th>)}</tr></thead>
     <tbody>{shown.map(row=><tr key={row.id} data-current={g.id===row.id} onClick={()=>select(row.code)}>
      <td><button className="gc-code" aria-pressed={row.id===g.id}>{row.code}</button>
       <button className="gc-copy" title="Sao chép mã" onClick={e=>{e.stopPropagation();copy(row.code)}}>{icon('duplicate')}</button></td>
      <td>{reward(row)}</td><td>{row.used}/{row.quantity}<progress value={row.used} max={row.quantity||1}/></td>
      <td className={soon(row,day)?'gc-soon':''}>{soon(row,day)&&icon('clock')} {row.end?date(row.end):'—'}</td><td>{pill(row)}</td>
     </tr>)}</tbody>
    </table></div>
    {!rows.length&&<p className="muted">Không có mã phù hợp.</p>}
    <footer><small>{rows.length?start+1:0}–{start+shown.length} trong {rows.length} mã</small>
     <select aria-label="Mã mỗi trang" value={limit} onChange={e=>{size(+e.target.value);go(0)}}>{[5,10,20,50].map(n=><option key={n} value={n}>{n} / trang</option>)}</select>
     <button className="icon-button" disabled={!current} aria-label="Trang trước" onClick={()=>go(current-1)}>{icon('left')}</button>
     <b>{current+1}</b><button className="icon-button" aria-label="Trang sau" disabled={current===last} onClick={()=>go(current+1)}>{icon('right')}</button></footer>
   </section>
   {g&&<aside className="tile gc-detail">
    <header><h2>{softIcon('gift')}Chi tiết mã</h2>{pill(g)}</header>
    <GiftTicket ticket={{code:g.code,reward:reward(g)}}/>
    <dl>{[['Đã sử dụng',g.used+'/'+g.quantity+' lượt'],['Còn lại',g.quantity-g.used+' lượt'],['Mỗi tài khoản',g.perUser+' lượt'],['Bắt đầu',g.start?date(g.start):'Ngay khi mở'],['Hạn dùng',date(g.end)]].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    <div className="gc-actions">
     <button className="button primary" onClick={()=>copy(g.code)}>{icon('duplicate')} Sao chép mã</button>
     <button className="button" disabled={busy||statusOf(g,day)!=='Mở'} title="Tặng mã đang mở cho học sinh" onClick={()=>send(g)}>{icon('gift')} Tặng</button>
     <button className="button" onClick={()=>open({mode:'history',gift:g})}>{icon('clock')} Lịch sử</button>
     <button className="button" disabled={busy} onClick={()=>open({mode:'edit',gift:g})}>{icon('edit')} Chỉnh sửa</button>
     <button className="icon-button" disabled={busy} title="Xóa mã" onClick={()=>open({mode:'delete',gift:g})}>{icon('trash')}</button>
    </div>
   </aside>}
  </div>
  {sending&&<SendGift gift={sending} users={users} api={api} flash={flash} close={()=>send(undefined)}/>}
  {editor&&<GiftDialog api={api} editor={editor} close={()=>open(undefined)} saved={saved}/>}
 </div>;
}
