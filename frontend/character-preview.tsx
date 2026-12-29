import {gogetaIdle,gogetaCast,gogetaSkill} from './gogeta'
import {friezaCast,friezaSkill} from './frieza'
import {useEffect,useRef,useState} from 'react'
import type {Fighter,Skin} from '../pixel-pets.mjs'
import {baseRow} from './pet-roster'
import {skillFor,projectile} from './pet-skills'

export function CharacterPreview({fighter,skin,image}:{fighter:Fighter;skin?:Skin;image:string}){
 const canvas=useRef<HTMLCanvasElement>(null)
 const [mode,choose]=useState(''),[failed,fail]=useState(false)
 useEffect(()=>{
  if(!mode)return
  const node=canvas.current!,c=node.getContext('2d')!
  let frame=0,disposed=false
  async function play(){
   if(fighter.team==='yokai'||fighter.team==='ninja'){
    const render=fighter.team==='ninja'?await (await import('./shinobi')).previewNinja(c,fighter.sheet,skin?.row??baseRow(fighter),mode):await (await import('./yokai')).previewYokai(c,fighter.sheet,skin?.row??0,mode)
    const start=performance.now()
    function tick(now:number){
     if(disposed)return
     render(now-start)
     frame=requestAnimationFrame(tick)
    }
    if(!disposed)frame=requestAnimationFrame(tick)
    return
   }
   const m=await import('./home-rivals.js')
   const solo=fighter.team==='solo'&&fighter.sheet!=='Ichigo',fox=fighter.sheet==='Kurama'
   const row=skin?.row??baseRow(fighter)
   const sheet=solo?new Image():await m.soloAtlas(fighter.team,fighter.sheet,row)
   if(sheet instanceof Image){sheet.src=fox?'/assets/kurama-motion.webp':'/assets/susanoo-poses.webp';await sheet.decode()}
   const initial=mode==='Biến hình'?await m.soloAtlas(fighter.team,fighter.sheet,baseRow(fighter)):null
   if(disposed)return
   const full=!!sheet.dataset.poses,cell=full?160:128
   let change:ReturnType<typeof m.soloChange>|undefined,last=0,loop=-1
   function draw(t:number){
    if(disposed)return
    frame=requestAnimationFrame(tick)
    if(t-last<34)return
    const dt=Math.min(.08,(t-last)/1000);last=t
    const phase=t%2800,step=Math.floor(phase/105)%4
    c.clearRect(0,0,640,360)
    c.save();c.scale(2,2);c.translate(160,151)
    if(initial&&sheet instanceof HTMLCanvasElement){
     if(loop!==Math.floor(t/2800)){loop=Math.floor(t/2800);change=m.soloChange(fighter.sheet,row,initial,sheet,()=>{})}
     if(change&&!change.advance(dt)){change.draw(c,118);c.restore();return}
     change=undefined
    }
    let i=0
    if(mode==='Di chuyển'){
     c.translate(-92+184*(1-Math.abs(phase-1400)/1400),0)
     if(phase>1400)c.scale(-1,1)
     i=solo&&!fox?[1,2,3,2][step]:4+step
    }
    if(mode==='Kỹ năng'){
     c.translate(-70,0)
     const firing=phase>=1000
     const slot=fighter.sheet==='Ichigo'||fighter.sheet==='Frieza'||fighter.sheet==='Gogeta'?Math.floor(t/2800)%3:0
     i=phase>1900?0:full?(fighter.sheet==='Vegeta'?27:firing?18:17):solo&&!fox?(firing?8:7):firing?10:9
     if(slot&&phase<=1900)i=slot===1?(firing?27:12):(firing?22:21)
     if(fighter.sheet==='Gogeta'&&phase<=1900){
      const skill=gogetaSkill(row,slot===0?'near':slot===1?'far':'hold')
      const hand=gogetaCast(skill,124,1,Math.min(1,phase/1000)*(slot===2 ? .19 : 1),firing)
      i=slot===2&&firing?23:hand.pose
      const travel=Math.max(0,phase-1000)
      projectile(c,skill,hand.x+travel*.26,-56+hand.y+(slot===2?travel*.1:0),hand.r,t,0)
     }else if(fighter.sheet==='Frieza'&&phase<=1900){
      const skill=friezaSkill(row,slot===0?'near':slot===1?'far':'hold')
      const hand=friezaCast(skill,124,1,Math.min(1,phase/1000)*(slot===2 ? .15 : 1))
      i=slot===2&&firing?23:hand.pose
      const travel=Math.max(0,phase-1000)
      projectile(c,skill,hand.x+travel*.26,-56+hand.y+(slot===2?travel*.1:0),hand.r,t,0)
     }else{
      const x=fighter.sheet==='Cell'&&!firing?-29:36+Math.max(0,phase-1000)*.26
      if(phase<1900){
       if(fox){c.fillStyle='#531f84';c.beginPath();c.arc(x,-48,10+Math.min(phase/55,18),0,Math.PI*2);c.fill()}
       else if(firing||!solo)projectile(c,skillFor(fighter,slot===0?'near':slot===1?'far':'hold',row),x,fighter.sheet==='Cell'&&!firing?-37:-48,9+Math.min(phase/70,14),t,0)
      }
     }
    }
    if(fighter.sheet==='Gogeta'&&row===1&&i===0)gogetaIdle(c,sheet,-62,-118,124,t)
    else c.drawImage(sheet,i%4*cell,(i>>2)*cell,cell,cell,-62,-118,124,124)
    c.restore()
   }
   const start=performance.now()
   const tick=(now:number)=>draw(now-start)
   frame=requestAnimationFrame(tick)
  }
  play().catch(()=>{if(!disposed)fail(true)})
  return ()=>{disposed=true;cancelAnimationFrame(frame)}
 },[mode,fighter,skin])
 return <div className="cm-preview">
  {!mode||failed?<img src={image} alt=""/>:<canvas width="640" height="360" ref={canvas}/>}
  {failed?<small>Không tải được hoạt ảnh.</small>:<div>{['Di chuyển',...(skin?['Biến hình']:[]),'Kỹ năng'].map(label=><button className="button" key={label} aria-pressed={mode===label} onClick={()=>choose(mode===label?'':label)}>{label}</button>)}</div>}
 </div>
}
