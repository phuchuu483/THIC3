import {useEffect,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {fighters,type Fighter} from '../pixel-pets.mjs'
import {baseRow,useRoster} from './pet-roster'
import type {SkinControls} from './home-rivals.js'
import {projectile,skillFor} from './pet-skills'
import {icon} from './shared'
import {SoloPet} from './kurama'

const newPortraits=new Set(['Vegeta','Vegeto','Rose'])
type Pair=Fighter['team']
function portrait(p:Fighter,skin?:string){
  const image=skin??(p.sheet==='Kurama'?'kurama-pet':p.sheet==='Susanoo'?'susanoo-chibi':p.id)
  return '/assets/'+image+'.webp'+(p.sheet==='Gogeta'?'?v=gogeta32-2':p.sheet==='Goku'?'?v=goku32-1':newPortraits.has(p.sheet)?'?v=fighters32-1':'')
}

// Keep the switches in place when changing the active pair.
const displayOrder=[...fighters.filter(p=>p.team==='solo'),...fighters.filter(p=>p.team!=='solo')]
function usePetMotion(user:number){
  const key='lumi.motion.'+user
  const [media]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)'))
  const read=()=>{
    try{return localStorage.getItem(key)==='on'}catch{return false}
  }
  const [override,setOverride]=useState(read)
  const [reduced,setReduced]=useState(media.matches)
  useEffect(()=>{
    const sync=()=>setOverride(read())
    const update=()=>setReduced(media.matches)
    window.addEventListener('lumi-motion',sync)
    window.addEventListener('storage',sync)
    media.addEventListener('change',update)
    return ()=>{
      window.removeEventListener('lumi-motion',sync)
      window.removeEventListener('storage',sync)
      media.removeEventListener('change',update)
    }
  },[key,media])
  function toggleMotion(){
    if(override)localStorage.removeItem(key)
    else localStorage.setItem(key,'on')
    window.dispatchEvent(new Event('lumi-motion'))
  }
  return {reduced:reduced&&!override,control:reduced&&<button type="button" className="pet-motion" aria-pressed={override} onClick={toggleMotion}>
    {override?'Dùng lại chế độ giảm chuyển động':'Bật chuyển động nhân vật trên thiết bị này'}
  </button>}
}
export function DuoSettings({user,close,duel}:{user:number,close:()=>void,duel:boolean}){
  const {ready,owned,active,team,row,toggle,available,equipped,equip}=useRoster(user)
  const {reduced,control}=usePetMotion(user)
  const full=active.length===2
  if(duel){
    return <section className="prefs-duel">
      <h3>Đấu ngay</h3>
      {control}
      <div>{[0,1].map(i=>{
        const p=active[i]
        return <div key={i}>{p?<><img src={portrait(p,equipped(p.id)?.id)} alt=""/>{p.name}</>:'Chưa chọn'}</div>
      })}</div>
      {!ready?<p>Đang tải kho…</p>:reduced?<p>Hiệu ứng giao đấu đang tắt theo cài đặt giảm chuyển động của thiết bị.</p>:team?
        <button type="button" onClick={()=>{close();window.dispatchEvent(new Event('lumi-duel'))}}>{icon('trophy')} Bắt đầu giao đấu</button>:
        <p>Trong mục Nhân vật, hãy bật một cặp để giao đấu trên Trang chủ. Các cặp gồm Goku và Vegeta, Cell hoặc Frieza với Goku hoặc Vegeta, Naruto và Sasuke, Vegeto và Black Goku, Gogeta với Vegeto hoặc Black Goku.</p>}
    </section>
  }
  return <section className="prefs-pets">
    <div className="prefs-heading">
      <h3>Nhân vật đồng hành <span aria-live="polite">{active.length}/2</span></h3>
      {ready&&<button type="button" data-action="rewards-shop" onClick={close}>{icon('store')} Mở cửa hàng</button>}
    </div>
    <p>{!ready?'Đang tải kho…':full?(team?'Đã ghép cặp tự động. ':'')+'Tắt một nhân vật để chọn bạn đồng hành khác.':'Chọn tối đa hai nhân vật để đồng hành trên Trang chủ.'}</p>
    {control}
    <div className="prefs-grid">{displayOrder.map(p=>{
      const on=active.includes(p),locked=!owned.includes(p),skin=equipped(p.id)
      const options=available.filter(s=>s.owner===p.id)
      return <div key={p.id} data-active={on} data-locked={locked}>
        <button type="button" role="switch" aria-checked={on} aria-label={p.name} disabled={locked||(!on&&full)}
          onClick={()=>toggle(p.id)} title={p.sheet==='Gogeta'?(['near','far','hold'] as const).map(mode=>skillFor(p,mode,row(p)).name).join(' · '):p.skill}>
          <span aria-hidden="true"/>
          <img src={portrait(p,skin?.id)} alt=""/>
          <strong>{p.name}</strong>
        </button>
        {!locked&&options.length>0?
          <select aria-label={'Skin '+p.name} value={skin?.id??''} onChange={e=>equip(p.id,e.target.value)}>
            <option value="">{p.sheet==='Vegeto'||p.sheet==='Gogeta'?'SSJ2':p.sheet==='Cell'?'Dạng 1':p.sheet==='Ichigo'?'Shikai':p.sheet==='Frieza'?'Final Form':'Mặc định'}</option>
            {options.map(s=><option value={s.id} key={s.id}>{s.name}</option>)}
          </select>:
          <small>{!ready?'…':locked?<>{icon('locked')} Chưa sở hữu</>:on?<>{icon('check')} Đang bật</>:'Đang tắt'}</small>}
      </div>
    })}</div>
    {available.length>0&&<div className="prefs-tip">{icon('bulb')} Nhấp chuột phải vào nhân vật trên Trang chủ để đổi skin đã mở khóa.</div>}
  </section>
}

export function HomeDuo({user}:{user:number}){
  const {active,team,row,available,equipped,equip}=useRoster(user)
  function cycle(index:number,shown?:number){
    const fighter=active[index]
    if(!fighter)return false
    const options=available.filter(s=>s.owner===fighter.id)
    if(!options.length)return false
    const current=shown===undefined?equipped(fighter.id):options.find(s=>s.row===shown)
    const next=options[current ? options.indexOf(current)+1 : 0]
    equip(fighter.id,next?.id??'')
    return true
  }
  const pairKey=active.map(p=>p.id).join('/')
  const rows=active.map(row)
  const forms=active.map(p=>[baseRow(p),...available.filter(s=>s.owner===p.id).map(s=>s.row)])
  const controls=useRef<SkinControls>({rows,forms,cycle,
    spirit(ctx,x,y,r,time){
      const goku=fighters.find(p=>p.sheet==='Goku')!
      projectile(ctx,skillFor(goku,'hold'),x,y,r,time,0)
    }
  })
  useEffect(()=>{
    const current=controls.current
    current.classicNames=active.map(p=>p.sheet).reverse()
    current.rows=rows
    current.forms=forms
    current.cycle=cycle
    current.update?.()
  })
  const layer=useRef<HTMLDivElement>(null)
  const {reduced:reduce}=usePetMotion(user)
  useEffect(()=>{
    window.dispatchEvent(new Event('lumi-pet-layout'))
    if(team&&!reduce&&layer.current)return animate(layer.current,true,team,controls.current)
  },[team,reduce,pairKey])
  if(team&&!reduce)return createPortal(<div key={pairKey} ref={layer} className="home-duo" data-team={team} aria-hidden="true"/>,document.body)
  return <>{active.map((p,i)=><SoloPet key={p.id} reduced={reduce} fighter={p} lane={i} row={row(p)} cycle={()=>cycle(i)}/>)}</>
}

const interactive = 'a,button,summary,input,select,textarea,dialog,label,[role=button],[data-action],[contenteditable=true]'
function animate(root:HTMLDivElement,fights:boolean,pair:Pair,controls:SkinControls) {
  const events=new AbortController()
  const overControl=(x:number,y:number)=>!!document.elementFromPoint(x,y)?.closest(interactive)
  void import('./home-rivals.js')
    .then(({mountRivals})=>mountRivals(root,fights,events.signal,overControl,pair,controls.rows,controls))
    .catch(error=>{if(!events.signal.aborted)console.warn('Không tải được nhân vật trên trang chủ',error)})
  return ()=>events.abort()
}
