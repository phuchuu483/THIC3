import {portraitUrl} from './sage-assets'
import {listThumbnail} from './thumbnails'
import {useEffect,useRef,useState,type FormEvent} from 'react'
import {fighters,skins,missingSkinRequirement,petCardName} from '../pixel-pets.mjs'
import {RewardEditor} from './reward-editor'
import {channels} from './reward-conditions'
export {CharacterPreview} from './character-preview'
import type {AdminUser} from './types'
import type {Api} from './studio-model'
import type {CatalogRow} from './shop-manager'
import {ProductPrice} from './product-price'
import {softIcon} from './admin-icons'
import {actionIcon,icon} from './shared'
import {cardSkills} from './pet-skills'

const key=(s:string)=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d').trim()
const hues:Record<string,string>={'SSJ2':'#ffbc15','SSJ3':'#ffae00','SSJ4':'#ff4266','SSJ God':'#ff224c','SSJ Blue':'#0abffc','Ultra Instinct':'#769bdc','Ultra Ego':'#9538ea'}
export const skinTag=(text:string)=>text.match(/^\[(Sự kiện|Giới hạn)\]\s*/)?.[1]??''

type Props={items:CatalogRow[];users:AdminUser[];api:Api;busy:boolean;toggle:(p:CatalogRow)=>void;edit:(p:CatalogRow)=>void;preview:(p:CatalogRow)=>void;refresh:()=>void}
export function CharacterManager({items,users,api,busy,toggle,edit,preview,refresh}:Props){
 const [selected,select]=useState(fighters[0].id),[query,search]=useState(''),[status,filter]=useState('')
 const [giving,give]=useState<CatalogRow>(),[notice,notify]=useState('')
 const [editing,editRule]=useState<CatalogRow>(),[recipient,choose]=useState<number>()
 function conditions(p:CatalogRow){
  return <button className="cm-conditions" disabled={busy} onClick={()=>editRule(p)} aria-label={'Điều kiện nhận '+p.title}>
   {icon('ticket')} Điều kiện{p.rule?' · '+channels[p.rule.channel]:''}{p.rule?.limit?' · '+p.rule.issued+'/'+p.rule.limit:''}
  </button>
 }
 const byId=new Map(items.map(p=>[p.id,p]))
 const list=fighters.filter(f=>byId.has(f.id)&&key((f.spirit?'Linh thú ':'')+f.name+' '+byId.get(f.id)?.title).includes(key(query)))
 const current=list.find(p=>p.id===selected)??list[0]
 const base=current&&byId.get(current.id)
 const forms=(id:string)=>skins.filter(s=>s.owner===id&&byId.has(s.id))
 const all=current?forms(current.id):[]
 const shown=all.filter(s=>!status||String(byId.get(s.id)?.active)===status)
 function tools(p:CatalogRow){
  return <div className="cm-tools">
   {actionIcon('Xem trước','eye','',{onClick:()=>preview(p)})}
   {actionIcon('Chỉnh sửa','edit','',{disabled:busy,onClick:()=>edit(p)})}
   <button className="icon-button" aria-label={'Tặng '+p.title} title="Tặng học sinh" disabled={busy||!p.active||!p.stock||!!p.rule&&p.rule.channel!=='admin'} onClick={()=>{notify('');give(p)}}>{softIcon('gift')}</button>
  </div>
 }
 function state(p:CatalogRow){
  return <button type="button" aria-label={(p.active?'Khóa ':'Mở ')+p.title} className={'cm-state '+(p.active&&p.stock?'selling':'')} disabled={busy} onClick={()=>toggle(p)}>{!p.active?'Đã khóa':p.stock?p.rule?'Đang mở':'Đang bán':'Hết hàng'}</button>
 }
 return <section className="cm-layout">
  <aside className="tile cm-side">
   <h2>{softIcon('paw')} Nhân vật <small>{list.length}</small></h2>
   <label>{icon('search')}<input type="search" aria-label="Tìm nhân vật" placeholder="Tìm nhân vật..." value={query} onChange={e=>search(e.target.value)}/></label>
   <div className="cm-roster">{list.map(f=><button key={f.id} aria-pressed={f===current} onClick={()=>{select(f.id);filter('')}}>
    <img loading="lazy" decoding="async" alt="" src={listThumbnail(byId.get(f.id)!.image)}/><b>{f.name}</b><small>{f.spirit?'Linh thú · 5':forms(f.id).length} skin</small><span aria-hidden>›</span>
   </button>)}</div>
   {!list.length&&<p>Không tìm thấy nhân vật.</p>}
  </aside>
  {base&&<div className="cm-main">
   <div className="tile cm-base">
    <img src={portraitUrl(base.image)} alt=""/><div><h2>{base.title}</h2><small>{current.spirit?'Linh thú · '+cardSkills(current,0):'Nhân vật gốc'}</small></div>
    <ProductPrice {...base}/>{state(base)}{tools(base)}{conditions(base)}
   </div>
   {notice&&<p role="status">{notice}</p>}
   <header><h2>{softIcon('layers')} {current.spirit?'Hệ khác':'Skin biến hình'} <small>{shown.length}</small></h2>
    {!!all.length&&<select aria-label="Trạng thái skin" value={status} onChange={e=>filter(e.target.value)}><option value="">Tất cả trạng thái</option><option value="1">Mở</option><option value="0">Khóa</option></select>}
   </header>
   {!shown.length&&<p className="tile cm-empty">{all.length?'Không có skin phù hợp.':current.name+' hiện chỉ có tạo hình gốc.'}</p>}
   <div className="cm-grid">{shown.map(s=>{
    const p=byId.get(s.id)!,previous=s.requires.at(-1)!
    const name=p.title.startsWith(current.name+' · ')?p.title.slice(current.name.length+3):p.title
    const tag=skinTag(p.description)
    return <article className="tile cm-card" key={p.id}>
     <header><b>{current.spirit?'Linh thú':'#'+s.requires.length}</b>{tag&&<small>{tag}</small>}{state(p)}</header>
     <button className="cm-art" aria-label={'Xem '+name} onClick={()=>preview(p)} style={{background:'radial-gradient(ellipse closest-side,'+(hues[s.name]??current.color)+'55,transparent)'}}><img src={p.image} alt=""/></button>
     <h3>{name}</h3>
     <small>{cardSkills(current,s.row)}</small>
     <small>{current.spirit?'Mua độc lập':'Cần có '+petCardName(previous)}</small>
     <small title="Các giao dịch còn trong kho học sinh">{p.purchases??0} lượt mua · {(p.revenue??0).toLocaleString('vi-VN')} xu</small>
     {conditions(p)}
     <footer><ProductPrice {...p}/>{tools(p)}</footer>
    </article>
   })}</div>
  </div>}
  {editing&&<RewardEditor item={editing} users={users} api={api} close={()=>editRule(undefined)} saved={()=>{notify('Đã cập nhật điều kiện nhận '+editing.title+'.');editRule(undefined);refresh()}} approve={id=>{choose(id);give(editing);editRule(undefined)}}/>}
  {giving&&<Gift item={giving} api={api} users={recipient?users.filter(u=>u.id===recipient):users} close={()=>{give(undefined);choose(undefined)}} saved={name=>{choose(undefined);notify('Đã tặng '+giving.title+' cho '+name+'.');give(undefined);refresh()}}/>}
 </section>
}

function Gift({item,api,users,close,saved}:{item:CatalogRow;api:Api;users:AdminUser[];close:()=>void;saved:(name:string)=>void}){
 const ref=useRef<HTMLDialogElement>(null)
 const [busy,setBusy]=useState(false),[error,report]=useState(''),[query,search]=useState('')
 useEffect(()=>{const node=ref.current!;node.showModal();return ()=>node.close()},[])
 const people=users.filter(u=>u.role==='user'&&u.active&&key(u.last+' '+u.first+' '+u.username).includes(key(query)))
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault()
  const fields=new FormData(e.currentTarget),user=people.find(u=>u.id===Number(fields.get('owner')))
  if(!user||busy)return
  setBusy(true);report('')
  try{
   const path='/admin/users/'+user.id+'/rewards'
   const view=await api<{products:{id:string;created:number|null}[]}>(path)
   const owns=(id:string)=>view.products.some(v=>v.id===id&&v.created!=null)
   const missing=missingSkinRequirement(item.id,owns)
   if(missing)throw Error('Học sinh cần sở hữu '+missing+' trước.')
   if(owns(item.id))throw Error('Học sinh đã có vật phẩm này.')
   await api(path,'POST',{action:'gift',target:item.id,version:item.version,adminPassword:fields.get('password')})
   saved(user.username)
  }catch(err){report(err instanceof Error?err.message:'Không thể tặng.');setBusy(false)}
 }
 return <dialog className="goods-editor" ref={ref} onCancel={e=>{e.preventDefault();if(!busy)close()}}>
  <form onSubmit={submit}><header className="dialog-head"><h2>Tặng {item.title}</h2><button type="button" className="icon-button" disabled={busy} onClick={close}>×</button></header>
   <label>Tìm học sinh<input type="search" value={query} disabled={busy} onChange={e=>search(e.target.value)}/></label>
   <label>Người nhận<select name="owner" defaultValue={item.rule?.channel==='review'?people[0]?.id:''} required key={query} disabled={busy}><option value="">Chọn học sinh</option>{people.map(u=><option key={u.id} value={u.id}>{u.last} {u.first} ({u.username})</option>)}</select></label>
   <label>Mật khẩu quản trị<input required type="password" name="password" autoComplete="current-password" disabled={busy}/></label>
   {error&&<p role="alert">{error}</p>}<footer><button className="button primary" disabled={busy}>Xác nhận tặng</button></footer>
  </form>
 </dialog>
}
