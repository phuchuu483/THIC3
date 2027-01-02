import {useEffect,useRef} from 'react'
import {createPortal} from 'react-dom'
import {MotionPath,bounce,clamp,type Flight,type Point} from './fighter-motion'
import {dizzy} from './fighter-gestures'
import {formSkill} from './fighter-kits'
import {yyyArt,thread,durations} from './yyy-art'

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
  let travel:{start:number;x:number;y:number;to:number;hang:boolean;recover:boolean;run:boolean;wall:boolean}|null=null
  const pos={x:0,y:0},visible={x:0,y:0}
  const bound=(x:number)=>clamp(x,s*.6,w-s*.6)
  function reset(){
   flight=null;shot=null;travel=null;next=t+2600
   delete button.dataset.skill
  }
  function layout(){
   const ratio=w?pos.x/w:member.lane?.73:.27
   const nav=document.querySelector('.ph-nav')?.getBoundingClientRect()
   w=innerWidth;h=nav?.height&&nav.top>0?nav.top:innerHeight
   s=Math.min(w<720?78:104,w/4.3,h/4)
   floor=h-6-s*latest.current.lane*.9
   const dpr=Math.min(devicePixelRatio||1,[1,1.25,1.6][quality])
   canvas.width=w*dpr;canvas.height=h*dpr
   canvas.style.width=w+'px';canvas.style.height=h+'px'
   c.setTransform(dpr,0,0,dpr,0,0);c.lineCap=c.lineJoin='round'
   pos.x=bound(w*ratio);pos.y=floor;reset();press=null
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
   pos.x=bound(visible.x);pos.y=clamp(visible.y,s,floor)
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
    pos.x=bound(x+a.offset.x);pos.y=clamp(y+a.offset.y,s,floor)
   }else dir=x>pos.x?1:-1
  },opts)
  function cancel(){if(press){press=null;pos.y=floor;reset()}}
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
    else flight={v:a.path.velocity(e.timeStamp)??{x:0,y:0},time:0,bounces:0}
   }else if(e.timeStamp-a.time>=hold){
    tap=-1000;cast(2,{x:e.clientX,y:e.clientY})
   }else click()
  },opts)
  function swing(recover=false){
   const hang=!recover&&beat%5===3
   const run=!recover&&beat%5===2,wall=!recover&&beat%5===4
   dir=pos.x<w/2?1:-1
   travel={start:t,x:pos.x,y:pos.y,to:hang?pos.x:wall?(dir>0?w-s*.5:s*.5):bound(pos.x+dir*s*(recover?1:3.6)),hang,recover,run,wall}
  }
  function draw(now:number){
   raf=requestAnimationFrame(draw)
   if(now-last<[48,33,20][quality])return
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
    const done=bounce(pos,flight,dt,w,s,floor,s*.6)
    if(done||flight.time>260||flight.bounces){flight=null;swing(true)}
   }
   if(!reduced&&!press&&!travel&&!shot&&!change&&!flight&&t>=next){
    beat++;swing()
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
    else art.pose(row,1,pos,dir,s)
    if(press.path.spun&&!reduced)dizzy(c,{...pos,dir},s,t)
   }else if(shot){
    action='cast'
    const age=t-shot.start
    Object.assign(visible,art.attack(row,shot.slot,age,pos,dir,s,shot.target,reduced))
    if(age>=durations[shot.slot]){pos.y=floor;reset()}
   }else if(flight){
    action='throw';art.pose(row,1,pos,dir,s,flight.time*.009*dir)
   }else if(travel){
    const a=travel,u=clamp((t-a.start)/(a.hang?3200:a.wall?3400:a.recover?800:1460),0,1)
    const progress=(1-Math.cos(Math.PI*u))/2
    action=a.hang?'hang':a.recover?'recover':'swing'
    pos.x=a.x+(a.to-a.x)*progress
    const lift=Math.sin(Math.PI*u)*Math.min(s*1.65,floor-s)
    pos.y=clamp(a.y+(floor-a.y)*progress-lift,s,floor)
    Object.assign(visible,pos)
    if(a.run){
     action='run';pos.y=floor
     art.stride(row,pos,dir,s,Math.abs(pos.x-a.x))
    }else if(a.wall){
     const rise=Math.min(3*s,floor-s),side=dir>0?1:-1
     if(u<.42){
      action='run';pos.x=a.x+(a.to-a.x)*u/.42;pos.y=floor
      art.stride(row,pos,dir,s,Math.abs(pos.x-a.x))
     }else if(u<.72){
      action='climb';pos.x=a.to;pos.y=floor-rise*(u-.42)/.3
      art.stride(row,pos,dir,s,floor-pos.y,true)
     }else{
      action='swing';const fall=(u-.72)/.28
      pos.x=a.to-side*s*1.5*fall;pos.y=floor-rise*(1-fall*fall)
      art.pose(row,1,pos,-dir,s,dir*Math.PI*2*fall)
     }
    }else if(a.hang){
     const angle=Math.PI*Math.min(1,Math.sin(Math.PI*u)*2)
     thread(c,{x:pos.x,y:0},{x:pos.x,y:pos.y-s*.85})
     art.pose(row,0,pos,dir,s,angle)
    }else if(u<.1||u>.92)art.pose(row,1,pos,dir,s)
    else{
     thread(c,{x:(a.x+a.to)/2,y:0},{x:pos.x+dir*s*.31,y:pos.y-s*.54})
     art.pose(row,2,pos,dir,s)
    }
    Object.assign(visible,pos)
    if(u===1){if(a.wall)dir*=-1;travel=null;next=t+2400}
   }else art.pose(row,0,pos,dir,s)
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
  yyyArt(c).then(a=>{if(!abort.signal.aborted){art=a;raf=requestAnimationFrame(draw)}}).catch(e=>console.warn('Không tải được Spider-Man',e))
  return ()=>{abort.abort();observer.disconnect();cancelAnimationFrame(raf)}
 },[member.lane,quality,reduced])
 const title='Spider-Man · Bấm để đánh gần · Bấm đúp để phóng tơ · Giữ để ngắm · Xoay rồi thả hoặc bấm 3 lần để bắn liên tục'+(member.forms.length>1?' · Chuột phải để đổi dạng':'')
 return createPortal(<div ref={root} className="kurama-stage" data-team="solo"><canvas className="kurama-fx" aria-hidden="true"/><button type="button" hidden className="kurama-grip" title={title} aria-label={title} data-pet="pet-yyy"/></div>,document.body)
}
