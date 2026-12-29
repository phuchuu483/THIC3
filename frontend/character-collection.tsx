import {useState,useRef,useEffect} from 'react'
import {fighters,skins,petCardName,type Fighter} from '../pixel-pets.mjs'
import type {useRoster} from './pet-roster'
import {format,useWallet,type Product} from './rewards'
import {icon} from './shared'
import {CharacterPreview} from './character-preview'
import {channels} from './reward-conditions'

const newPortraits=new Set(['Vegeta','Vegeto','Rose'])
export function portrait(p:Fighter,skin?:string){
  const image=skin??(p.sheet==='Kurama'?'kurama-pet':p.sheet==='Susanoo'?'susanoo-chibi':p.id)
  return '/assets/'+image+'.webp'+(p.team==='ninja'?'?v=shinobi36':p.sheet==='Gogeta'?'?v=gogeta32-2':p.sheet==='Goku'?'?v=goku32-1':newPortraits.has(p.sheet)?'?v=fighters32-1':'')
}

const series=['Tất cả','Dragon Ball','Naruto','Bleach','Inuyasha']
function group(p:Fighter){
  if(p.team==='yokai')return 'Inuyasha'
  if(p.sheet==='Ichigo')return 'Bleach'
  if(['Naruto','Sasuke','Kurama','Susanoo'].includes(p.sheet))return 'Naruto'
  return 'Dragon Ball'
}
const baseNames:Record<string,string>={Inuyasha:'Thường',Sesshomaru:'Dạng người',Vegeto:'SSJ2',Gogeta:'SSJ2',Cell:'Dạng 1',Ichigo:'Shikai',Frieza:'Final Form'}
const size=6

function saleStatus(p:Product|undefined,balance:number){
  if(!p||p.archived||!p.active)return 'Chưa mở bán'
  if(p.access?.pending)return 'Chờ duyệt'
  if(p.access&&p.access.channel!=='buy')return channels[p.access.channel]
  if(!p.stock)return 'Hết hàng'
  if(p.access?.reason)return p.access.reason
  if(p.price>balance)return 'Thiếu '+format(p.price-balance)+' xu'
  return ''
}

type Props={roster:ReturnType<typeof useRoster>;close:()=>void;control:React.ReactNode}
export function CharacterCollection({roster,close,control}:Props){
  const panel=useRef<HTMLElement>(null)
  const [session,restart]=useState(0)
  const wallet=useWallet()
  const {owned,active,equipped,equip,toggle,missing}=roster
  const [filter,setFilter]=useState(series[0])
  const [query,search]=useState('')
  const [page,setPage]=useState(0)
  const [selected,select]=useState(active[0]?.id??fighters[0].id)
  const [preview,show]=useState('')
  const [pending,confirm]=useState<Product|null>(null)
  const [busy,wait]=useState(false)
  const [message,notify]=useState('')
  // The settings dialog stays mounted when closed. Stop its animation and discard any pending confirmation.
  useEffect(()=>{
    const dialog=panel.current?.closest('dialog')
    const stop=()=>{restart(n=>n+1);confirm(null);notify('')}
    dialog?.addEventListener('close',stop)
    return ()=>dialog?.removeEventListener('close',stop)
  },[!!wallet?.data])
  const matches=fighters.filter(p=>(filter===series[0]||group(p)===filter)&&p.name.toLowerCase().includes(query.trim().toLowerCase()))
  const pages=Math.ceil(matches.length/size)
  const cards=matches.slice(page*size,(page+1)*size)
  const fighter=cards.find(p=>p.id===selected)??cards[0]
  const data=wallet?.data
  if(!data)return <div className="prefs-pets" role="status">{wallet?.error||'Đang tải kho…'}{control}</div>
  function reset(){
    setPage(0);select('');pick('')
  }
  function pick(id:string){
    show(id);notify('');confirm(null)
  }
  async function buy(item:Product){
    if(!wallet||busy)return
    wait(true)
    try{
      await wallet.redeem(item.id,false,item.price)
      notify('Đã mở khóa '+item.title)
    }catch(e){
      wallet.refresh()
      notify(e instanceof Error?e.message:'Chưa thể đổi xu.')
    }finally{wait(false);confirm(null)}
  }
  const visible=cards.length>0
  const forms=skins.filter(s=>s.owner===fighter?.id)
  const options=visible?[{id:fighter.id,name:baseNames[fighter.sheet]??'Mặc định'},...forms]:[]
  const current=fighter&&equipped(fighter.id)
  const worn=owned.includes(fighter)?current?.id??fighter.id:''
  const id=options.find(o=>o.id===preview)?.id||worn||fighter?.id
  const skin=forms.find(s=>s.id===id)
  const products=new Map(data.products.map(p=>[p.id,p]))
  const item=products.get(id)
  const required=missing(id)
  const target=required&&options.find(o=>petCardName(o.id)===required)
  const reason=saleStatus(item,data.balance)
  const ownedCount=options.filter(s=>products.get(s.id)?.owned).length
  function chooseCharacter(p:Fighter){
    select(p.id)
    pick('')
    if(!owned.includes(p))return
    if(!active.includes(p)&&active.length>=2){
      notify('Đã chọn '+active.map(a=>a.name).join(' và ')+'. Hãy bỏ chọn một nhân vật trước.')
      return
    }
    toggle(p.id)
  }
  function chooseForm(key:string){
    pick(key)
    if(products.get(key)?.owned&&!missing(key))equip(fighter.id,key===fighter.id?'':key)
  }
  return <section ref={panel} className="prefs-pets pc">
    <div className="prefs-heading">
      <h3>Bộ sưu tập nhân vật</h3>
      {active.length>0&&<div className="pc-selected" role="group" aria-label="Nhân vật đang chọn">
        {active.map(p=><div key={p.id} className="pc-chip">
          <span className="pc-face"><img src={portrait(p,equipped(p.id)?.id)} alt=""/></span>
          <strong>{p.name}</strong>
          <button type="button" aria-label={'Bỏ chọn '+p.name} title={'Bỏ chọn '+p.name}
            onClick={()=>{toggle(p.id);notify('')}}>{icon('cross')}</button>
        </div>)}
      </div>}
      <button type="button" data-action="rewards-shop" onClick={close}>{icon('store')} Cửa hàng</button>
    </div>
    {control}
    <div className="pc-filter" role="group" aria-label="Lọc theo phim">
      {series.map(name=><button key={name} aria-pressed={name===filter} onClick={()=>{reset();setFilter(name);search('')}}>{name}</button>)}
    </div>
    <div className="pc-columns">
      <div className="pc-library">
        <label>{icon('search')}<input type="search" value={query} aria-label="Tìm nhân vật" placeholder="Tìm nhân vật" onChange={e=>{reset();search(e.target.value)}}/></label>
        <div className="pc-cards">{cards.map(p=>
          <button key={p.id} type="button" aria-pressed={active.includes(p)} data-preview={fighter===p}
            onClick={()=>chooseCharacter(p)} title={!owned.includes(p)?'Xem trước '+p.name:active.includes(p)?'Bỏ chọn '+p.name:'Chọn '+p.name}>
            <img alt="" src={portrait(p,equipped(p.id)?.id)}/><strong>{p.name}</strong>
            {active.includes(p)?<i className="pc-check" aria-hidden="true">{icon('check')}</i>:!owned.includes(p)&&<i aria-label="Chưa sở hữu">{icon('locked')}</i>}
          </button>)}</div>
        {pages>1&&<div className="pc-pager">
          <button aria-label="Trang nhân vật trước" disabled={!page} onClick={()=>{setPage(page-1);pick('')}}>{icon('left')}</button>
          {page+1} / {pages}
          <button aria-label="Trang nhân vật sau" disabled={page+1>=pages} onClick={()=>{setPage(page+1);pick('')}}>{icon('right')}</button>
        </div>}
        {!visible&&<button onClick={()=>{reset();search('')}}>Không tìm thấy · Xóa tìm kiếm</button>}
        <small className="pc-hint">Chọn để hiển thị · Chọn lại để ẩn</small>
      </div>
      {visible&&<div className="pc-detail">
        <div className="pc-banner">
          <CharacterPreview key={session+':'+id} fighter={fighter} skin={skin} image={portrait(fighter,skin?.id)}/>
          <div className="pc-caption"><strong>{fighter.name}</strong><em>{skin?.name??baseNames[fighter.sheet]??'Mặc định'}</em></div>
        </div>
        <div className="pc-title"><strong>{forms.length?'Skin của ':''}{fighter.name}</strong>
          <small>{ownedCount===options.length&&icon('check')}{ownedCount}/{options.length} đã sở hữu</small>
        </div>
        <div className="pc-list" data-many={options.length>4} style={{'--forms':Math.min(options.length,7)} as React.CSSProperties}>
          {options.map(o=>{
            const locked=!products.get(o.id)?.owned||!!missing(o.id)
            const label=o.name+(locked?' · Chưa mở khóa':o.id===worn?' · Đang dùng':' · Trang bị')
            return <button type="button" key={o.id} aria-label={label} title={label} aria-pressed={id===o.id} onClick={()=>chooseForm(o.id)}>
              <img alt="" src={portrait(fighter,o.id===fighter.id?undefined:o.id)}/>
              <strong>{o.name}</strong>
              {locked?<i>{icon('locked')}</i>:o.id===worn&&<i className="pc-check">{icon('check')}</i>}
            </button>
          })}
        </div>
        {(!item?.owned||required)&&<div className="pc-actions">
          {target?<button onClick={()=>pick(target.id)}>Xem {required} {icon('right')}</button>:
           required||reason||!item?<button data-action="rewards-shop" onClick={close}>Xem cửa hàng {icon('right')}</button>:
           pending?.id===id&&pending.price===item.price?<>
            <button disabled={busy} onClick={()=>confirm(null)}>Hủy</button>
            <button disabled={busy} onClick={()=>void buy(item)}>{busy?'Đang xử lý…':'Xác nhận đổi '+format(item.price)+' xu'}</button>
           </>:<button disabled={busy} onClick={()=>{notify('');confirm(item)}}>Mua · {format(item.price)} xu</button>}
        </div>}
        <div role="status">{message||(required?'Cần có '+required:!item?.owned&&reason)||''}</div>
      </div>}
    </div>
  </section>
}
