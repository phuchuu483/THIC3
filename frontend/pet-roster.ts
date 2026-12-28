import {useState,useEffect} from 'react'
import {fighters} from '../pixel-pets.mjs'
import {useWallet} from './rewards'
const change='lumi-duo-change'

// Preferences only contain IDs. Ownership always comes from the current wallet.
export function useRoster(user:number){
  const wallet=useWallet()?.data
  const key='lumi.fighters.'+user
  const read=():string[]=>{
    try{
      const ids=JSON.parse(localStorage.getItem(key)??'[]')
      if(Array.isArray(ids))return [...new Set(ids.filter(id=>fighters.some(p=>p.id===id)))].slice(0,2)
    }catch{/* Storage unavailable */}
    return []
  }
  const [ids,set]=useState(read)
  useEffect(()=>{
    const sync=(e:Event)=>{
      const detail=(e as CustomEvent).detail
      if(detail?.key===key)set(detail.ids)
    }
    const storage=(e:StorageEvent)=>{if(e.key===key)set(read())}
    window.addEventListener(change,sync)
    window.addEventListener('storage',storage)
    return ()=>{window.removeEventListener(change,sync);window.removeEventListener('storage',storage)}
  },[key])
  const owned=fighters.filter(p=>wallet?.products.some(item=>item.id===p.id&&item.owned))
  const active=owned.filter(p=>ids.includes(p.id))
  const team=active.length===2&&active[0].team===active[1].team?active[0].team:null
  function toggle(id:string){
    if(!owned.some(p=>p.id===id))return
    const next=active.map(p=>p.id)
    if(next.includes(id))next.splice(next.indexOf(id),1)
    else if(next.length<2)next.push(id)
    else return
    try{localStorage.setItem(key,JSON.stringify(next))}catch{/* in-memory while mounted */}
    window.dispatchEvent(new CustomEvent(change,{detail:{key,ids:next}}))
  }
  return {ready:!!wallet,owned,active,team,toggle}
}
