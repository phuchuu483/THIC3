import {useEffect,useState} from 'react'
import {baseRow,useRoster} from './pet-roster'
import {FighterStage} from './yokai-stage'
import {CharacterCollection} from './character-collection'
import {useQuality} from './fighter-quality'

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
export function DuoSettings({user,close}:{user:number,close:()=>void}){
  const roster=useRoster(user)
  const {control}=usePetMotion(user)
  const [quality,setQuality]=useQuality(user)
  return <CharacterCollection roster={roster} close={close} control={<>{control}<div className="pc-fx"><label>Hiệu ứng <select aria-label="Chất lượng hiệu ứng nhân vật" value={quality} onChange={e=>setQuality(Number(e.target.value))}>
    <option value={0}>Thấp</option><option value={1}>Trung bình</option><option value={2}>Cao</option>
  </select></label><span>Kéo nhanh để ném · Xoay rồi thả để bắn liên thanh · Nhấc đối thủ đang đấu để kết liễu</span></div></>}/>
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
  const [quality]=useQuality(user)
  const {reduced}=usePetMotion(user)
  useEffect(()=>{window.dispatchEvent(new Event('lumi-pet-layout'))},[pairKey,reduced])
  const cast=active.map((p,i)=>({fighter:p,lane:i,row:rows[i],forms:forms[i],unlocked:forms[i].length>1,cycle:(shown?:number)=>cycle(i,shown)}))
  if(team&&!reduced)return <FighterStage key={pairKey} cast={cast} reduced={false} quality={quality}/>
  return <>{cast.map(member=><FighterStage key={member.fighter.id} cast={[member]} reduced={reduced} quality={quality}/>)}</>
}
