import {useEffect,useRef,useState} from 'react'
import type {Fighter,Skin} from '../pixel-pets.mjs'
import {baseRow} from './pet-roster'


export function CharacterPreview({fighter,skin,image}:{fighter:Fighter;skin?:Skin;image:string}){
 const canvas=useRef<HTMLCanvasElement>(null)
 const [mode,choose]=useState(''),[failed,fail]=useState(false)
 useEffect(()=>{
  if(!mode)return
  const node=canvas.current!,c=node.getContext('2d')!
  let frame=0,disposed=false
  async function play(){
   const row=skin?.row??baseRow(fighter)
   const render=fighter.team==='ninja'?await (await import('./shinobi')).previewNinja(c,fighter.sheet,row,mode):
    fighter.team==='yokai'?await (await import('./yokai')).previewYokai(c,fighter.sheet,row,mode):
    await (await import('./fighter-art')).preview(c,fighter,row,mode)
   if(disposed)return
   const start=performance.now()
   function tick(now:number){
    if(disposed)return
    render(now-start)
    frame=requestAnimationFrame(tick)
   }
   frame=requestAnimationFrame(tick)
  }
  play().catch(()=>{if(!disposed)fail(true)})
  return ()=>{disposed=true;cancelAnimationFrame(frame)}
 },[mode,fighter,skin])
 if(fighter.sheet==='Nobita')return <div className="cm-preview"><img src={image} alt="Nobita ngồi vẫy tay"/></div>
 return <div className="cm-preview">
  {!mode||failed?<img src={image} alt=""/>:<canvas width="640" height="360" ref={canvas}/>}
  {failed?<small>Không tải được hoạt ảnh.</small>:<div>{['Di chuyển',...(skin?['Biến hình']:[]),'Kỹ năng'].map(label=><button className="button" key={label} aria-pressed={mode===label} onClick={()=>choose(mode===label?'':label)}>{label}</button>)}</div>}
 </div>
}
