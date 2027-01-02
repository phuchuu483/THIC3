import {useState,type ReactNode} from 'react'
import {fighters,skins} from '../pixel-pets.mjs'
import {baseNames,group,series} from './character-catalog'
import {type Product,format} from './rewards'
import type {useRoster} from './pet-roster'
import {thumbnail,listThumbnail} from './thumbnails'
import {icon} from './shared'
import {channels} from './reward-conditions'

const owners=new Map([...fighters.map(f=>[f.id,f.id] as const),...skins.map(s=>[s.id,s.owner] as const)])
export const characterOwner=(id:string)=>owners.get(id)
const pageSize=6
type Props={products:Product[];initial:string;ownedOnly:boolean;roster:ReturnType<typeof useRoster>;controls:(p:Product,infoOnly?:boolean)=>ReactNode}

export function CharacterShop({products,initial,ownedOnly,roster,controls}:Props){
 const [search,query]=useState(''),[film,filter]=useState('')
 const [chosen,select]=useState(initial),[preview,show]=useState('')
 const entries=new Map(products.map(p=>[p.id,p]))
 const normalize=(text:string)=>text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replaceAll('đ','d').trim()
 const term=normalize(search)
 const list=fighters.map(pet=>{
  const forms=[pet.id,...skins.filter(s=>s.owner===pet.id).map(s=>s.id)].flatMap(id=>entries.get(id)??[])
  const owned=forms.filter(p=>p.owned).length
  return {pet,forms,owned}
 }).filter(({pet,forms,owned})=>forms.length&&(!ownedOnly||owned>0)&&(!film||group(pet)===film)&&(!term||normalize(pet.name).includes(term)||forms.some(p=>normalize(p.title).includes(term))))
 const index=Math.max(0,list.findIndex(item=>item.pet.id===chosen))
 const page=Math.floor(index/pageSize),pages=Math.ceil(list.length/pageSize)
 function choose(id:string){select(id);show('')}
 const current=list[index]
 const pet=current?.pet
 const equipped=pet&&(roster.equipped(pet.id)?.id??pet.id)
 const selected=current&&(current.forms.find(p=>p.id===preview)??(term?current.forms.find(p=>normalize(p.title).includes(term)):undefined)??current.forms.find(p=>p.id===equipped)??current.forms[0])
 const label=(p:Product)=>skins.find(s=>s.id===p.id)?.name??baseNames[pet.sheet]??'Mặc định'
 const missing=selected&&roster.missing(selected.id)
 return <div className="pet-market">
  <section aria-label="Danh sách nhân vật">
   <div className="pm-filter">
    <input type="search" aria-label="Tìm nhân vật" placeholder="Tìm nhân vật hoặc skin" value={search} onChange={e=>{choose('');query(e.target.value)}}/>
    <select aria-label="Lọc theo phim" value={film} onChange={e=>{choose('');filter(e.target.value)}}>
     <option value="">Tất cả phim</option>{series.slice(1).map(name=><option key={name}>{name}</option>)}
    </select>
   </div>
   <div className="pm-list">
   {list.slice(page*pageSize,(page+1)*pageSize).map(({pet:f,forms,owned})=>
    <button key={f.id} aria-pressed={pet.id===f.id} onClick={()=>choose(f.id)}>
     <img loading="lazy" decoding="async" alt="" src={listThumbnail(forms[0].image)}/><b>{f.name}</b><small>{owned}/{forms.length} skin</small>
    </button>)}
   </div>
   {pages>1&&<div className="pm-pages">
    <button aria-label="Trang trước" disabled={!page} onClick={()=>choose(list[(page-1)*pageSize].pet.id)}>←</button>
    {page+1} / {pages}
    <button aria-label="Trang sau" disabled={page+1>=pages} onClick={()=>choose(list[(page+1)*pageSize].pet.id)}>→</button>
   </div>}
  </section>
  {!current?<p role="status">Không tìm thấy nhân vật phù hợp.</p>:<section aria-label="Chi tiết nhân vật">
   <div className="pm-banner">
    <div><h2>{pet.name}</h2><span>{group(pet)} · {label(selected)}</span>
     {selected.owned&&<strong>✓ Đã sở hữu</strong>}
     {roster.owned.includes(pet)&&controlsForHome()}
    </div>
    <img src={thumbnail(selected.image)} alt={label(selected)}/>
   </div>
   <div className="pm-title"><h3>Skin của {pet.name}</h3><span>Đã sở hữu {current.owned}/{current.forms.length}</span></div>
   <div className={pet.team==='friends'?'pm-forms pm-outfits':'pm-forms'}>
    {current.forms.map(p=>{
     const locked=roster.missing(p.id)
     const using=p.owned&&equipped===p.id
     return <button key={p.id} aria-pressed={selected.id===p.id} data-mode={locked?'locked':using?'using':p.owned?'owned':'buy'}
       onClick={()=>show(p.id)}>
      <img loading="lazy" decoding="async" alt="" src={listThumbnail(p.image)}/><b>{label(p)}</b>
      <small>{locked?<>{icon('locked')} Chưa mở</>:using?'Đang dùng':p.owned?'✓ Đã sở hữu':p.access&&p.access.channel!=='buy'?channels[p.access.channel]:!p.stock?'Hết hàng':format(p.price)+' xu'}</small>
     </button>
    })}
   </div>
   <div className="pm-actions" key={selected.id}>
    {missing?<p role="status">{icon('locked')} Cần sở hữu {missing} trước khi dùng {label(selected)}.</p>:
     selected.owned&&selected.id===pet.id&&equipped!==pet.id?<button className="button primary" onClick={()=>roster.equip(pet.id,'')}>{pet.spirit?'Dùng hệ Gió':'Dùng skin mặc định'}</button>:null}
    {!missing&&(!selected.owned||selected.id!==pet.id)&&controls(selected)}
    {selected.owned&&selected.id===pet.id&&<details><summary>Kỹ năng và thông tin</summary>{controls(selected,true)}</details>}
   </div>
  </section>}
 </div>
 function controlsForHome(){
  const active=roster.active.some(p=>p.id===pet.id)
  const full=!active&&roster.active.length===2
  return <button aria-pressed={active} disabled={full} onClick={()=>roster.toggle(pet.id)}>{active?'Tắt trên Trang chủ':full?'Đã bật 2 nhân vật':'Bật trên Trang chủ'}</button>
 }
}
