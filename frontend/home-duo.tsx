import {useEffect,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {fighters,type Fighter} from '../pixel-pets.mjs'
import {baseRow,useRoster} from './pet-roster'
import type {SkinControls} from './home-rivals.js'
import {projectile,skillFor} from './pet-skills'
import {SoloPet} from './kurama'

const newPortraits=new Set(['Vegeta','Vegeto','Rose'])
type Pair=Fighter['team']
export function DuoSettings({user,close}:{user:number,close:()=>void}){
  const {ready,owned,active,team,toggle,available,equipped,equip}=useRoster(user)
  return <>
    <fieldset className="pet-roster">
      <legend>Nhân vật · {active.length}/2</legend>
      <small>{!ready?'Đang tải kho…':team?'Đã ghép cặp · Tự động giao đấu':active.length===2?'Hai nhân vật đi riêng. Tắt một để đổi.':'Bật hai nhân vật cùng hàng để giao đấu. Kurama và Susanoo luôn đi riêng.'}</small>
      <div>{fighters.map(p=>{
        const on=active.includes(p),locked=!owned.includes(p)
        const image=equipped(p.id)?.id??(p.sheet==='Kurama'?'kurama-pet':p.sheet==='Susanoo'?'susanoo-chibi':p.id)
        return <button key={p.id} type="button" aria-pressed={on} disabled={locked||(!on&&active.length===2)}
          onClick={()=>toggle(p.id)} title={p.skill}>
          <img src={'/assets/'+image+'.webp'+(p.sheet==='Goku'?'?v=goku32-1':newPortraits.has(p.sheet)?'?v=fighters32-1':'')} alt=""/>
          <strong>{p.name}</strong><small>{locked?'Chưa sở hữu':on?'Đang bật':'Bật'}</small>
        </button>
      })}</div>
      {available.length>0&&<small>Nhấp chuột phải vào nhân vật trên Trang chủ để đổi lần lượt các skin đã mở khóa.</small>}
      {owned.map(p=>available.some(s=>s.owner===p.id)&&<label className="skin-choice" key={p.id}>
        {p.name}
        <select aria-label={'Skin '+p.name} value={equipped(p.id)?.id??''} onChange={e=>equip(p.id,e.target.value)}>
          <option value="">{p.sheet==='Vegeto'?'SSJ2':'Mặc định'}</option>
          {available.filter(s=>s.owner===p.id).map(s=><option value={s.id} key={s.id}>{s.name}</option>)}
        </select>
      </label>)}
      {ready&&<button type="button" data-action="rewards-shop" onClick={close}>Mở cửa hàng</button>}
    </fieldset>
    {team&&!matchMedia("(prefers-reduced-motion: reduce)").matches&&<button type="button" onClick={()=>{close();window.dispatchEvent(new Event('lumi-duel'))}}>⚡ Đấu ngay</button>}
  </>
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
    current.rows=rows
    current.forms=forms
    current.cycle=cycle
    current.update?.()
  })
  const layer=useRef<HTMLDivElement>(null)
  const [reduce,setReduce]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(()=>{
    const media=matchMedia('(prefers-reduced-motion: reduce)')
    const update=()=>setReduce(media.matches)
    media.addEventListener('change',update)
    return ()=>media.removeEventListener('change',update)
  },[])
  useEffect(()=>{
    window.dispatchEvent(new Event('lumi-pet-layout'))
    if(team&&!reduce&&layer.current)return animate(layer.current,true,team,controls.current)
  },[team,reduce])
  if(team&&!reduce)return createPortal(<div key={team} ref={layer} className="home-duo" data-team={team} aria-hidden="true"/>,document.body)
  return <>{active.map((p,i)=><SoloPet key={p.id} fighter={p} lane={i} row={row(p)} cycle={()=>cycle(i)}/>)}</>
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
