import {portraitUrl} from './sage-assets'
import {useEffect,useRef,useState} from 'react'
import type {Fighter,Skin} from '../pixel-pets.mjs'
import {baseRow} from './pet-roster'


export function CharacterPreview({fighter,skin,image}:{fighter:Fighter;skin?:Skin;image:string}){
 const canvas=useRef<HTMLCanvasElement>(null)
 const [mode,choose]=useState(''),[failed,fail]=useState(false)
 useEffect(()=>{
  if(!mode||failed)return
  const node=canvas.current!,c=node.getContext('2d')!
  let frame=0,disposed=false,visible=true
  let observer:IntersectionObserver|undefined
  async function play(){
   const row=skin?.row??baseRow(fighter)
   const render=['Minato','Tobirama'].includes(fighter.sheet)?await (await import('./hokage.mjs')).previewHokage(c,fighter.sheet,row,mode):
    fighter.team==='ninja'?await (await import('./shinobi')).previewNinja(c,fighter.sheet,row,mode):
    fighter.team==='yokai'?await (await import('./yokai')).previewYokai(c,fighter.sheet,row,mode):
    await (await import('./fighter-art')).preview(c,fighter,row,mode)
   if(disposed)return
   const start=performance.now()
   const interval=matchMedia('(pointer:coarse)').matches?1000/30:0
   let previous=-Infinity
   function tick(now:number){
    if(disposed||!visible)return
    if(now-previous>=interval-1){previous=now;render(now-start)}
    frame=requestAnimationFrame(tick)
   }
   if(typeof IntersectionObserver!=='undefined'){
    observer=new IntersectionObserver(([entry])=>{
     if(disposed||entry.isIntersecting===visible)return
     visible=entry.isIntersecting
     if(visible)frame=requestAnimationFrame(tick)
     else cancelAnimationFrame(frame)
    })
    observer.observe(node)
   }
   frame=requestAnimationFrame(tick)
  }
  play().catch(()=>{if(!disposed)fail(true)})
  return ()=>{disposed=true;observer?.disconnect();cancelAnimationFrame(frame)}
 },[mode,fighter,skin,failed])
 return <div className="cm-preview">
  {!mode||failed?<img loading="lazy" decoding="async" src={portraitUrl(image)} alt=""/>:<canvas width="640" height="360" ref={canvas}/>}
  {failed?<small>Không tải được hoạt ảnh.</small>:<div>{['Di chuyển',...(fighter.team==='friends'?['Đổi đồ']:skin||fighter.sheet==='Minato'?['Biến hình']:[]),'Kỹ năng'].map(label=><button className="button" key={label} aria-pressed={mode===label} onClick={()=>choose(mode===label?'':label)}>{label}</button>)}</div>}
 </div>
}
