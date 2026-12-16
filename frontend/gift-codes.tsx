import {usePageState} from './reload-position';
import {keepDraft,readDraft,outsideDialog,discardDraft} from './admin-drafts';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import type {Gift} from './types';
import type {Api} from './studio-model';
import {icon} from './shared';

type Props={gifts:Gift[];api:Api;refresh:()=>Promise<void>;flash:(message:string,error?:boolean)=>void};
type HistoryRow={name:string;username:string;created:number;reward:string;code:string};
type Editor={mode:'edit'|'delete'|'history';gift?:Gift};
const path='/admin/giftcodes';
const today=()=>new Date(Date.now()+25200000).toISOString().slice(0,10);
const date=(v:string)=>v?v.split('-').reverse().join('/'):'Không giới hạn';
const reward=(g:Gift)=>g.kind==='discount'?'Giảm '+g.percent+'%':g.kind==='coins'?g.coins.toLocaleString('vi-VN')+' xu':g.title||'Vật phẩm';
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

async function download(g:Gift){
 const canvas=document.createElement('canvas');
 canvas.width=1400;canvas.height=660;
 const ctx=canvas.getContext('2d')!;
 const fill=ctx.createLinearGradient(0,0,1400,660);
 fill.addColorStop(0,'#f8ffe8');fill.addColorStop(1,'#cceaa2');
 ctx.fillStyle=fill;ctx.beginPath();ctx.roundRect(0,0,1400,660,52);ctx.fill();
 ctx.globalCompositeOperation='destination-out';
 for(const x of [0,1400])for(let y=90;y<=570;y+=120){ctx.beginPath();ctx.arc(x,y,23,0,Math.PI*2);ctx.fill()}
 ctx.globalCompositeOperation='source-over';
 ctx.fillStyle='#15452e';ctx.font='bold 48px Arial';ctx.fillText('Học Vui   •   GIFT CODE',80,100);
 ctx.font='bold 96px Arial';ctx.fillText(reward(g),80,265,805);
 ctx.strokeStyle='#649063';ctx.lineWidth=4;ctx.setLineDash([16,14]);ctx.beginPath();ctx.moveTo(80,324);ctx.lineTo(870,324);ctx.stroke();
 ctx.font='bold 74px monospace';ctx.fillText(g.code,80,440,810);
 ctx.font='36px Arial';ctx.fillText(g.start?'Từ '+date(g.start):'Áp dụng ngay',80,536);
 ctx.fillText('Hạn dùng · '+date(g.end),80,598);
 const img=new Image();img.src='/assets/hv-shop-cat.png';
 await img.decode();
 const scale=Math.min(470/img.width,535/img.height);
 ctx.globalCompositeOperation='multiply';
 ctx.drawImage(img,1110-img.width*scale/2,605-img.height*scale,img.width*scale,img.height*scale);
 const a=document.createElement('a');a.href=canvas.toDataURL('image/png');a.download='HocVui-'+g.code+'.png';a.click();
}

function GiftDialog({editor,api,close,saved}:{editor:Editor;api:Api;close:()=>void;saved:(codes:string[])=>void}){
 const {gift:g,mode}=editor;
 const key='gift:'+(g?.id??'add');
 const draft=mode==='edit'?readDraft(key):undefined;
 const value=(name:string)=>draft?.get(name)?.toString();
 const [kind,choose]=useState(value('kind')??g?.kind??'discount');
 const [batch,multiple]=useState(Number(value('batch')??1)>1);
 const [code,change]=useState(value('code')??g?.code??'');
 const [items,setItems]=useState<{id:string;title:string;active:number;stock:number}[]>([]);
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
      <option value="discount">Giảm giá</option><option value="coins">Tặng xu</option><option value="product">Tặng vật phẩm</option>
     </select></label>
     {kind==='product'?<label>Vật phẩm<select key={items.length} name="product" required defaultValue={value('product')??g?.product??''}><option value="">Chọn vật phẩm</option>
      {items.map(p=><option value={p.id} key={p.id}>{p.title} · {p.active?'Còn '+p.stock:'Khóa'}</option>)}</select></label>:
      kind==='coins'?<label key="coins">Số xu<input name="coins" required type="number" min={1} max={2147483647} defaultValue={value('coins')??(g?.coins||50)}/></label>:
      <label key="percent">Mức giảm (%)<input name="percent" required type="number" min="0.01" step="any" max={100} defaultValue={value('percent')??g?.percent??20}/></label>}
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

export function GiftCodes({gifts,api,refresh,flash}:Props){
 const [search,find]=usePageState('gift-codes.search','');
 const [limit,size]=usePageState('gift-codes.limit',10);
 const [page,go]=usePageState('gift-codes.page',0);
 const [filter,pick]=useState(''),[selected,select]=useState('');
 const [editor,open]=useState<Editor>(),[batch,setBatch]=useState<string[]>([]);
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
  open(undefined);setBatch(codes.length>1?codes:[]);
  if(codes.length>1||!editor?.gift)reset();
  if(codes.length)select(codes.length>1?codes[codes.length-1]:codes[0]);
  void reload();flash(codes.length>1?'Đã tạo '+codes.length+' mã.':'Đã cập nhật Gift code.');
 }
 function pill(row:Gift){const s=statusOf(row,day);return <span className="pill" data-live={s==='Mở'}>{s==='Mở'?'● ':''}{s}</span>}
 return <div className="gc">
  <div className="gc-stats">{cards.map(([label,symbol,f])=><button className="tile" key={label} aria-pressed={filter===f} onClick={()=>{reset();pick(f)}}>
   {icon(symbol)}<span>{label}<b>{gifts.filter(r=>match(r,f)).length}</b></span></button>)}</div>
  {batch.length>0&&<div className="tile gc-inline gc-results"><textarea aria-label="Mã vừa tạo" readOnly value={batch.join('\n')}/>
   <button className="button" onClick={()=>copy(batch.join('\n'))}>Sao chép {batch.length} mã</button><button className="icon-button" aria-label="Đóng" onClick={()=>setBatch([])}>×</button></div>}
  <div className="gc-body">
   <section className="tile gc-list">
    <header><h2>Danh sách mã</h2><button className="button primary" disabled={busy} onClick={()=>open({mode:'edit'})}>＋ Tạo mã mới</button></header>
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
    <header><h2>Chi tiết mã</h2>{pill(g)}</header>
    <div className="gc-ticket"><div><strong>{reward(g)}</strong><b>{g.code}</b></div><img src="/assets/hv-shop-cat.png" alt=""/></div>
    <dl>{[['Đã sử dụng',g.used+'/'+g.quantity+' lượt'],['Còn lại',g.quantity-g.used+' lượt'],['Mỗi tài khoản',g.perUser+' lượt'],['Bắt đầu',g.start?date(g.start):'Ngay khi mở'],['Hạn dùng',date(g.end)]].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    <div className="gc-actions">
     <button className="button primary" onClick={()=>copy(g.code)}>{icon('duplicate')} Sao chép mã</button>
     <button className="button" onClick={()=>download(g).catch(()=>flash('Không thể tạo ảnh.',true))}>{icon('download')} Tải PNG</button>
     <button className="button" onClick={()=>open({mode:'history',gift:g})}>{icon('clock')} Lịch sử</button>
     <button className="button" disabled={busy} onClick={()=>open({mode:'edit',gift:g})}>{icon('edit')} Chỉnh sửa</button>
     <button className="button" disabled={busy} onClick={()=>toggle(g)}>{icon(g.active?'locked':'unlocked')}{g.active?'Khóa mã':'Mở mã'}</button>
     <button className="icon-button" disabled={busy} title="Xóa mã" onClick={()=>open({mode:'delete',gift:g})}>{icon('trash')}</button>
    </div>
   </aside>}
  </div>
  {editor&&<GiftDialog api={api} editor={editor} close={()=>open(undefined)} saved={saved}/>}
 </div>;
}
