import {useState,useEffect} from 'react'
import {canDuel,fighters,skins as shopSkins,missingSkinRequirement,petCardRequirement,type Fighter} from '../pixel-pets.mjs'
import {useWallet} from './rewards'
// These outfits travel with the character. They are not separate shop products.
export const friendOutfits=fighters.filter(p=>p.team==='friends').flatMap(p=>
 ['Pháp sư','Cao bồi','Siêu nhân','Phi hành gia'].map((name,i)=>({
   id:'outfit-'+p.sheet.toLowerCase()+'-'+(i+1),name,row:i+1,title:p.name+' · '+name,owner:p.id,requires:[p.id]
 })))
export const bundledForms=[...friendOutfits,{id:'outfit-minato-1',owner:'pet-minato',name:'Kurama Chakra Mode',title:'Minato · Kurama Chakra Mode',row:1,requires:['pet-minato']}]
const skins=[...shopSkins,...bundledForms]
const change='lumi-duo-change'

// Preferences only contain IDs. Ownership always comes from the current wallet.
export function baseRow(p:Fighter){
  return p.sheet==='Cell'||p.sheet==='Frieza'?0:p.team==='classic'?-1:p.sheet==='Sasuke'?1:0
}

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
  const skinKey='lumi.skins.'+user
  function readSkins():string[]{
    try{
      const saved=JSON.parse(localStorage.getItem(skinKey)??'[]')
      if(Array.isArray(saved))return saved.filter(id=>skins.some(s=>s.id===id))
    }catch{/* Storage unavailable */}
    return []
  }
  const [selected,setSelected]=useState(readSkins)
  const [ids,set]=useState(read)
  useEffect(()=>{
    const sync=(e:Event)=>{
      const detail=(e as CustomEvent).detail
      if(detail?.key===key)set(detail.ids)
      if(detail?.key===skinKey)setSelected(detail.ids)
    }
    const storage=(e:StorageEvent)=>{if(e.key===key)set(read());if(e.key===skinKey)setSelected(readSkins())}
    window.addEventListener(change,sync)
    window.addEventListener('storage',storage)
    return ()=>{window.removeEventListener(change,sync);window.removeEventListener('storage',storage)}
  },[key])
  const inventory=new Set(wallet?.products.filter(item=>item.owned).map(p=>p.id))
  const owns=(id:string)=>inventory.has(id)
  const owned=fighters.filter(p=>owns(p.id))
  const available=[...shopSkins.filter(s=>owns(s.id)&&!missingSkinRequirement(s.id,owns)),...bundledForms.filter(s=>owns(s.owner))]
  const equipped=(id:string)=>available.find(s=>s.owner===id&&selected.includes(s.id))
  function row(p:Fighter){
    return equipped(p.id)?.row??baseRow(p)
  }
  function equip(owner:string,id:string){
    if(!owns(owner)||id&&!available.some(s=>s.id===id&&s.owner===owner))return
    const ids=available.filter(s=>s.owner!==owner&&selected.includes(s.id)).map(s=>s.id)
    if(id)ids.push(id)
    try{localStorage.setItem(skinKey,JSON.stringify(ids))}catch{/* Keep this tab in sync */}
    window.dispatchEvent(new CustomEvent(change,{detail:{key:skinKey,ids}}))
  }
  const active=owned.filter(p=>ids.includes(p.id))
  const specialPair=['skin-kurama-1','skin-susanoo-1'].every(id=>active.some(p=>equipped(p.id)?.id===id))
  const team=active.length===2&&(specialPair||canDuel(active[0],active[1]))?active[0].team:null
  function toggle(id:string){
    if(!owned.some(p=>p.id===id))return
    const next=active.map(p=>p.id)
    if(next.includes(id))next.splice(next.indexOf(id),1)
    else if(next.length<2)next.push(id)
    else return
    try{localStorage.setItem(key,JSON.stringify(next))}catch{/* in-memory while mounted */}
    window.dispatchEvent(new CustomEvent(change,{detail:{key,ids:next}}))
  }
  return {ready:!!wallet,owned,active,team,toggle,available,equipped,equip,row,missing:(id:string)=>petCardRequirement(id,owns)}
}
