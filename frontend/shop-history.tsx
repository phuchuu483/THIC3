import {useState} from 'react'
import {skins,fighters} from '../pixel-pets.mjs'
import {art,format,type Wallet} from './rewards'
import {icon} from './shared'
import {thumbnail} from './thumbnails'

const filters=['Tất cả','Nhận xu','Chi xu'] as const
const pageSize=6
const date=new Intl.DateTimeFormat('vi-VN',{day:'2-digit',month:'2-digit',year:'numeric',timeZone:'Asia/Ho_Chi_Minh'})
const coin=thumbnail(art('coins.png'))
const names=new Map([...skins.map(s=>[s.title,s.id] as const),...fighters.map(f=>[f.name,f.id] as const)])

export function ShopHistory({log,products}:Pick<Wallet,'log'|'products'>){
 const [filter,setFilter]=useState<typeof filters[number]>('Tất cả')
 const [index,go]=useState(0)
 const rows=log.filter(t=>filter==='Tất cả'||(filter==='Nhận xu'?t.amount>0:t.amount<0))
 const pages=Math.ceil(rows.length/pageSize)
 const page=Math.min(index,Math.max(0,pages-1))
 const items=rows.slice(page*pageSize,(page+1)*pageSize)
 const groups=new Map<string,typeof items>()
 let spent=0,received=0
 for(const t of items){
  const day=date.format(t.created)
  if(!groups.has(day))groups.set(day,[])
  groups.get(day)!.push(t)
  if(t.amount<0)spent-=t.amount
  else received+=t.amount
 }
 return <section className="shop-history" aria-label="Giao dịch gần đây">
  <header>
   <h2>{icon('history')} Giao dịch gần đây</h2>
   <div role="group" aria-label="Lọc giao dịch">{filters.map(f=>
    <button key={f} aria-pressed={f===filter} onClick={()=>{setFilter(f);go(0)}}>{f}</button>)}</div>
  </header>
  {!items.length&&<p role="status">Chưa có giao dịch phù hợp.</p>}
  {Array.from(groups,([day,entries])=><div key={day}>
   <h3>{icon('calendar')} {day}</h3>
   <ul>{entries.map(({title,amount},i)=>{
    const name=title.replace(/^(Được tặng|Hoàn xu) · /,'')
    const product=products.find(p=>p.title===name)??products.find(p=>p.id===names.get(name))
    const id=product?.id??names.get(name)
    const kind=amount===0?'Quà tặng':amount>0?'Nhận xu':skins.some(s=>s.id===id)?'Mua skin':
      fighters.some(f=>f.id===id)?'Mua nhân vật':product?'Mua vật phẩm':'Chi xu'
    const image=product?.image&&product.image!=='/assets/lumi-game-covers.webp'?thumbnail(product.image):coin
    return <li key={i} data-flow={amount>0?'in':amount<0?'out':'gift'}>
     <img src={image} alt="" loading="lazy" onError={e=>{if(e.currentTarget.getAttribute('src')!==coin)e.currentTarget.src=coin}}/>
     <div><strong>{title}</strong><small>{kind}</small></div>
     <b>{amount>0?'+':''}{format(amount)} <img src={coin} alt="xu"/></b>
    </li>
   })}</ul>
  </div>)}
  {!!items.length&&<footer>
   <div role="status">{items.length} giao dịch trên trang này
    {received>0&&<span>Đã nhận <b>{format(received)} xu</b></span>}
    {spent>0&&<span>Đã chi <b>{format(spent)} xu</b></span>}
   </div>
   {pages>1&&<nav aria-label="Trang giao dịch">
    <button disabled={!page} aria-label="Giao dịch trước" onClick={()=>go(page-1)}>‹</button>
    {Array.from({length:pages},(_,n)=><button key={n} aria-current={n===page?'page':undefined} onClick={()=>go(n)}>{n+1}</button>)}
    <button disabled={page+1===pages} aria-label="Giao dịch sau" onClick={()=>go(page+1)}>›</button>
   </nav>}
  </footer>}
 </section>
}
