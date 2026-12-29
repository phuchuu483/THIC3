import {useEffect,useState} from 'react'
export function useQuality(user:number):[number,(q:number)=>void]{
 const key='lumi.fighter-quality.'+user
 const read=()=>{
  try{const saved=localStorage.getItem(key);if(saved&&/^[012]$/.test(saved))return Number(saved)}catch{}
  return innerWidth<720?1:2
 }
 const [quality,set]=useState(read)
 useEffect(()=>{
  const sync=(e:Event)=>set(e instanceof CustomEvent?e.detail:read())
  window.addEventListener(key,sync);window.addEventListener('storage',sync)
  return ()=>{window.removeEventListener(key,sync);window.removeEventListener('storage',sync)}
 },[key])
 return [quality,q=>{
  try{localStorage.setItem(key,String(q))}catch{}
  window.dispatchEvent(new CustomEvent(key,{detail:q}))
 }]
}
