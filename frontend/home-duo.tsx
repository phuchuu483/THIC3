import {useEffect,useRef,useState} from 'react'
import {baseRow,useRoster} from './pet-roster'
import {SpiritStage} from './spirit-stage'
import {FriendStage} from './friend-stage'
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
  // Leaving the special duel remounts the two solo stages. Preserve the exit animation.
  const previous=useRef<{user:number;asura:boolean}>({user,asura:false})
  const asura=active.some((p,i)=>p.sheet==='Kurama'&&rows[i]===1)
  const reverting=previous.current.user===user&&previous.current.asura&&!asura
  useEffect(()=>{previous.current={user,asura}},[user,asura])
  const forms=active.map(p=>[baseRow(p),...available.filter(s=>s.owner===p.id).map(s=>s.row)])
  const [quality]=useQuality(user)
  const {reduced}=usePetMotion(user)
  useEffect(()=>{window.dispatchEvent(new Event('lumi-pet-layout'))},[pairKey,reduced])
  const cast=active.map((p,i)=>({fighter:p,lane:i,row:rows[i],reverting:reverting&&p.sheet==='Kurama',forms:forms[i],unlocked:forms[i].length>1,cycle:(shown?:number)=>cycle(i,shown)}))
  if(active.some(p=>p.spirit))return <>{cast.map(m=>m.fighter.spirit?
    <SpiritStage key={m.fighter.id+':'+m.row} species={m.fighter.spirit} row={m.row} lane={m.lane} reduced={reduced}/>:
    m.fighter.team==='friends'?<FriendStage key={m.fighter.id} cast={[m]} quality={quality} reduced={reduced}/>:
    <FighterStage key={m.fighter.id} cast={[m]} quality={quality} reduced={reduced}/>)}</>
  const friends=cast.filter(m=>m.fighter.team==='friends')
  if(friends.length)return <>
    <FriendStage key={pairKey} cast={friends} quality={quality} reduced={reduced}/>
    {cast.filter(m=>!friends.includes(m)).map(m=><FighterStage key={m.fighter.id} cast={[m]} quality={quality} reduced={reduced}/>)}
  </>
  if(team&&!reduced)return <FighterStage key={pairKey} cast={cast} reduced={false} quality={quality}/>
  return <>{cast.map(member=><FighterStage key={member.fighter.id} cast={[member]} reduced={reduced} quality={quality}/>)}</>
}
