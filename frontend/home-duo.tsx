import {useEffect,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {fighters,type Fighter} from '../pixel-pets.mjs'
import {useRoster} from './pet-roster'
import {SoloPet} from './kurama'

type Pair=Fighter['team']
export function DuoSettings({user,close}:{user:number,close:()=>void}){
  const {ready,owned,active,team,toggle}=useRoster(user)
  return <>
    <fieldset className="pet-roster">
      <legend>Nhân vật · {active.length}/2</legend>
      <small>{!ready?'Đang tải kho…':team?'Đã ghép cặp · Tự động giao đấu':active.length===2?'Hai nhân vật đi riêng. Tắt một để đổi.':'Bật hai nhân vật cùng hàng để giao đấu.'}</small>
      <div>{fighters.map(p=>{
        const on=active.includes(p),locked=!owned.includes(p)
        return <button key={p.id} type="button" aria-pressed={on} disabled={locked||(!on&&active.length===2)}
          onClick={()=>toggle(p.id)} title={p.skill}>
          <img src={'/assets/'+p.id+'.webp'} alt=""/>
          <strong>{p.name}</strong><small>{locked?'Chưa sở hữu':on?'Đang bật':'Bật'}</small>
        </button>
      })}</div>
      {ready&&owned.length<6&&<button type="button" data-action="rewards-shop" onClick={close}>Mở cửa hàng</button>}
    </fieldset>
    {team&&!matchMedia("(prefers-reduced-motion: reduce)").matches&&<button type="button" onClick={()=>{close();window.dispatchEvent(new Event('lumi-duel'))}}>⚡ Đấu ngay</button>}
  </>
}

export function HomeDuo({user}:{user:number}){
  const {active,team}=useRoster(user)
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
    if(team&&!reduce&&layer.current)return animate(layer.current,true,team)
  },[team,reduce,active.length])
  if(team&&!reduce)return createPortal(<div key={team} ref={layer} className="home-duo" data-team={team} aria-hidden="true"/>,document.body)
  return <>{active.map((p,i)=><SoloPet key={p.id} fighter={p} lane={i}/>)}</>
}

const interactive = 'a,button,summary,input,select,textarea,dialog,label,[role=button],[data-action],[contenteditable=true]'
function animate(root:HTMLDivElement,fights:boolean,pair:Pair) {
  const events=new AbortController()
  const overControl=(x:number,y:number)=>!!document.elementFromPoint(x,y)?.closest(interactive)
  void import('./home-rivals.js')
    .then(({mountRivals})=>mountRivals(root,fights,events.signal,overControl,pair))
    .catch(error=>{if(!events.signal.aborted)console.warn('Không tải được nhân vật trên trang chủ',error)})
  return ()=>events.abort()
}
