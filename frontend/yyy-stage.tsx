import {petScale} from './pet-scale.js'
import {useEffect,useRef} from 'react'
import {createPortal} from 'react-dom'
import {MotionPath,bounce,clamp,type Flight,type Point} from './fighter-motion'
import {dizzy} from './fighter-gestures'
import {formSkill} from './fighter-kits'
import {yyyArt,durations} from './yyy-art'

import {wallSide,wallX} from './yyy-motion'
import {renderTravel,travelTo,type Travel} from './yyy-travel'
type Member={row:number;lane:number;forms:number[];cycle:(shown?:number)=>boolean}
type Press={id:number;time:number;start:Point;aim:Point;path:MotionPath;drag:boolean;offset:Point}
type Action={slot:number;start:number;target:Point}
const hold=340
export function YyyStage({member,quality,reduced}:{member:Member;quality:number;reduced:boolean}){
 const root=useRef<HTMLDivElement>(null),latest=useRef(member)
 latest.current=member
 useEffect(()=>{
  const el=root.current!,button=el.querySelector('button')!,canvas=el.querySelector('canvas')!,c=canvas.getContext('2d')!
  const abort=new AbortController(),opts={signal:abort.signal}
  let art:Awaited<ReturnType<typeof yyyArt>>,raf=0,t=0,last=0,w=0,h=0,s=0,floor=0
  let row=latest.current.row,dir=member.lane?-1:1,next=1900,beat=0,taps=0,tap=-1000
  let press:Press|null=null,shot:Action|null=null,flight:Flight|null=null,change:{from:number;start:number}|null=null
  let travel:Travel|null=null,top=0
  const bounds=()=>({w,s,top,floor})
  function go(mode:Travel['mode'],side:number,edge=false){
   dir=side;travel=travelTo(mode,pos,side,t,bounds(),edge)
  }
  const pos={x:0,y:0},visible={x:0,y:0}
  const bound=(x:number)=>clamp(x,s*.6,w-s*.6)
  function reset(){
   flight=null;shot=null;travel=null;next=t+2600
   delete button.dataset.skill
  }
  const header=()=>Math.max(0,...Array.from(document.querySelectorAll('.topbar,.ph-head'),node=>node.getBoundingClientRect().bottom))
  function layout(){
   const ratio=w?pos.x/w:member.lane?.73:.27
   const nav=document.querySelector('.ph-nav')?.getBoundingClientRect()
   w=innerWidth;h=nav?.height&&nav.top>0?nav.top:innerHeight
   top=Math.min(header(),h*.5)
   s=petScale*Math.min(w<720?78:104,w/4.3,(h-top)/3.4)
   floor=h-6-s*latest.current.lane*.9
   const dpr=Math.min(devicePixelRatio||1,[1,1.25,1.6][quality])
   canvas.width=w*dpr;canvas.height=h*dpr
   canvas.style.width=w+'px';canvas.style.height=h+'px'
   c.setTransform(dpr,0,0,dpr,0,0);c.lineCap=c.lineJoin='round'
   pos.x=bound(w*ratio);pos.y=floor;reset();press=null;Object.assign(visible,pos)
   delete button.dataset.action
  }
  function cast(slot:number,aim?:Point){
   reset()
   dir=aim?(aim.x>=pos.x?1:-1):pos.x<w/2?1:-1
   const target=aim??{x:pos.x+dir*s*(slot===0?1.55:2.6),y:pos.y-s*.56}
   shot={slot,start:t,target:{x:clamp(target.x,8,w-8),y:clamp(target.y,8,h-8)}}
   button.dataset.skill=formSkill('Yyy',row,slot)?.name
  }
  function click(){
   taps=t-tap<420?taps+1:1
   tap=taps>=3?-1000:t
   cast(taps===3?3:taps-1)
  }
  function cycle(){
   if(!press&&!change&&latest.current.forms.length>1)latest.current.cycle(row)
  }
  button.addEventListener('contextmenu',e=>{e.preventDefault();cycle()},opts)
  button.addEventListener('click',e=>{if(!e.detail&&!press&&!change)click()},opts)
  button.addEventListener('keydown',e=>{
   if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')){e.preventDefault();cycle()}
  },opts)
  button.addEventListener('pointerdown',e=>{
   if(press||change||e.button!==0||!e.isPrimary)return
   e.preventDefault();button.setPointerCapture(e.pointerId)
   const start={x:e.clientX,y:e.clientY}
   pos.x=visible.x;pos.y=clamp(visible.y,top+s,floor)
   reset()
   press={id:e.pointerId,time:e.timeStamp,start,aim:start,drag:false,path:new MotionPath(),offset:{x:pos.x-start.x,y:pos.y-start.y}}
  },opts)
  button.addEventListener('pointermove',e=>{
   const a=press
   if(!a||e.pointerId!==a.id)return
   const x=e.clientX,y=e.clientY
   a.aim={x,y}
   if(e.timeStamp-a.time<hold&&Math.hypot(x-a.start.x,y-a.start.y)>8)a.drag=true
   if(a.drag){
    for(const pt of e.getCoalescedEvents?.()??[])a.path.add(pt.clientX,pt.clientY,pt.timeStamp)
    a.path.add(x,y,e.timeStamp)
    pos.x=bound(x+a.offset.x);pos.y=clamp(y+a.offset.y,top+s,floor)
   }else dir=x>pos.x?1:-1
  },opts)
  function cancel(){if(press){press=null;pos.y=floor;reset()}}
  window.addEventListener('blur',cancel,opts)
  button.addEventListener('pointercancel',cancel,opts)
  button.addEventListener('lostpointercapture',cancel,opts)
  button.addEventListener('pointerup',e=>{
   const a=press
   if(!a||a.id!==e.pointerId)return
   press=null
   if(a.drag){
    tap=-1000
    a.path.add(e.clientX,e.clientY,e.timeStamp)
    if(a.path.spun)cast(3)
    else if(reduced)pos.y=floor
    else if(wallSide(pos.x,bounds())){
     const side=wallSide(pos.x,bounds())
     pos.x=wallX(side,bounds());go('cling',side)
    }
    else flight={v:a.path.velocity(e.timeStamp)??{x:0,y:0},time:0,bounces:0}
   }else if(e.timeStamp-a.time>=hold){
    tap=-1000;cast(2,{x:e.clientX,y:e.clientY})
   }else click()
  },opts)
  function draw(now:number){
   raf=requestAnimationFrame(draw)
   if(now-last<[40,32,15][quality])return
   const dt=Math.min(60,now-last);last=now
   if(document.hidden||document.querySelector('dialog[open],[aria-modal=true]:not([hidden])')){cancel();return}
   t+=dt
   if(row!==latest.current.row){
    cancel();reset();pos.y=floor;tap=-1000
    change=reduced?null:{from:row,start:t};row=latest.current.row
    delete button.dataset.action
   }
   if(reduced&&!press&&!shot&&button.dataset.action==='idle')return
   c.clearRect(0,0,w,h)
   if(flight){
    const done=bounce(pos,flight,dt,w,top+s,floor,s*.6)
    if(done||flight.time>260||flight.bounces){
     flight=null
     const side=wallSide(pos.x,bounds())
     if(side){pos.x=wallX(side,bounds());go('cling',side)}
     else go('recover',dir)
    }
   }
   if(!reduced&&!press&&!travel&&!shot&&!change&&!flight&&t>=next){
    const edge=wallSide(pos.x,bounds())
    if(edge)go('climb',edge)
    else go('run',pos.x<w/2?1:-1,++beat%3===0)
   }
   let action='idle'
   Object.assign(visible,pos)
   if(change){
    action='transform'
    const u=clamp((t-change.start)/680,0,1)
    art.morph(change.from,row,u,pos,dir,s)
    if(u===1)change=null
   }else if(press){
    action=press.drag?'drag':now-press.time>=hold?'charge':'press'
    if(action==='charge')art.charge(row,pos,dir,s,press.aim)
    else art.rig(row,pos,dir,s,{mode:press.drag?'drag':'idle',time:reduced?0:t})
    if(press.path.spun&&!reduced)dizzy(c,{...pos,dir},s,t)
   }else if(shot){
    action='cast'
    const age=t-shot.start
    if(row===0&&shot.slot===2&&!reduced){
     const q=art.swing(pos,dir,s,shot.target,age,bounds())
     visible.x=q.x;visible.y=q.y
     if(q.wall||age>=durations[2]){
      pos.x=q.x;pos.y=q.y;reset()
      if(q.wall)go('cling',q.wall)
      else go('recover',dir)
     }
    }else{
     Object.assign(visible,art.attack(row,shot.slot,age,pos,dir,s,shot.target,reduced,top))
     if(age>=durations[shot.slot]){
      reset()
      if(!reduced&&pos.y<floor-1)go('recover',dir)
      else pos.y=floor
     }
    }
   }else if(flight){
    action='throw';art.rig(row,pos,dir,s,{mode:'drag',time:t,angle:flight.time*.009*dir})
   }else if(travel){
    action=travel.mode
    const lastTravel=travel
    travel=renderTravel(c,art,travel,t,bounds(),row,pos)
    Object.assign(visible,pos)
    if(!travel){
     dir=lastTravel.mode==='turn'?-lastTravel.dir:lastTravel.dir
     next=t+2400
    }
   }else art.rig(row,pos,dir,s,{mode:'idle',time:reduced?0:t})
   button.hidden=false;button.dataset.action=action;button.dataset.form=String(row)
   button.style.width=s*.78+'px';button.style.height=s+'px'
   button.style.transform='translate('+(visible.x-s*.39)+'px,'+(visible.y-s)+'px)'
  }
  layout()
  window.addEventListener('resize',layout,opts)
  window.addEventListener('lumi-pet-layout',layout,opts)
  const observer=new ResizeObserver(layout)
  const nav=document.querySelector('.ph-nav')
  if(nav)observer.observe(nav)
  document.querySelectorAll('.topbar,.ph-head').forEach(node=>observer.observe(node))
  window.addEventListener('scroll',()=>{
   const bottom=Math.min(header(),h*.5)
   if(top===bottom)return
   top=bottom
   if(travel?.mode==='climb')go('climb',travel.dir)
  },{...opts,passive:true})
  yyyArt(c).then(a=>{if(!abort.signal.aborted){art=a;raf=requestAnimationFrame(draw)}}).catch(e=>console.warn('Không tải được Spider-Man',e))
  return ()=>{abort.abort();observer.disconnect();cancelAnimationFrame(raf)}
 },[member.lane,quality,reduced])
 const title='Spider-Man · Bấm để đánh gần · Bấm đúp để phóng tơ · '+(member.row===0?'Giữ để ngắm, thả để đu tơ':'Giữ để ngắm')+' · Xoay rồi thả hoặc bấm 3 lần để bắn liên tục'+(member.forms.length>1?' · Chuột phải để đổi dạng':'')
 return createPortal(<div ref={root} className="kurama-stage" data-team="solo"><canvas className="kurama-fx" aria-hidden="true"/><button type="button" hidden className="kurama-grip" title={title} aria-label={title} data-pet="pet-yyy"/></div>,document.body)
}
