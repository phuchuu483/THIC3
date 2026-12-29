import {useEffect,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {fighters,type Fighter} from '../pixel-pets.mjs'
import {baseRow,useRoster} from './pet-roster'
import type {SkinControls} from './home-rivals.js'
import {projectile,skillFor} from './pet-skills'
import {icon} from './shared'
import {YokaiStage} from './yokai-stage'
import {SoloPet} from './kurama'

import {CharacterCollection,portrait} from './character-collection'

type Pair=Fighter['team']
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
  const roster=useRoster(user)
  const {ready,active,team,equipped}=roster
  const {reduced,control}=usePetMotion(user)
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
        <p>Trong mục Nhân vật, hãy bật một cặp để giao đấu trên Trang chủ. Các cặp gồm Goku và Vegeta, Cell hoặc Frieza với Goku hoặc Vegeta, Naruto và Sasuke, Vegeto và Black Goku, Gogeta với Vegeto hoặc Black Goku, Inuyasha và Sesshomaru.</p>}
    </section>
  }
  return <CharacterCollection roster={roster} close={close} control={control}/>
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
    if(team&&team!=='yokai'&&!reduce&&layer.current)return animate(layer.current,true,team,controls.current)
  },[team,reduce,pairKey])
  const cast=active.map((p,i)=>({fighter:p,lane:i,row:rows[i],unlocked:forms[i].length>1,cycle:()=>cycle(i)}))
  if(team==='yokai'&&!reduce)return <YokaiStage key={pairKey} cast={cast} reduced={false}/>
  if(team&&!reduce)return createPortal(<div key={pairKey} ref={layer} className="home-duo" data-team={team} aria-hidden="true"/>,document.body)
  return <>{active.map((p,i)=>p.team==='yokai'?<YokaiStage key={p.id} cast={[cast[i]]} reduced={reduce}/>:<SoloPet key={p.id} reduced={reduce} fighter={p} lane={i} row={row(p)} cycle={()=>cycle(i)}/>)}</>
}

const interactive = 'a,button,summary,input,select,textarea,dialog,label,[role=button],[data-action],[contenteditable=true]'
function animate(root:HTMLDivElement,fights:boolean,pair:Exclude<Pair,'yokai'>,controls:SkinControls) {
  const events=new AbortController()
  const overControl=(x:number,y:number)=>!!document.elementFromPoint(x,y)?.closest(interactive)
  void import('./home-rivals.js')
    .then(({mountRivals})=>mountRivals(root,fights,events.signal,overControl,pair,controls.rows,controls))
    .catch(error=>{if(!events.signal.aborted)console.warn('Không tải được nhân vật trên trang chủ',error)})
  return ()=>events.abort()
}
