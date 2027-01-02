import {petScale} from './pet-scale.js'
import {useEffect,useRef} from 'react'
import {createPortal} from 'react-dom'
import {MotionPath,bounce,clamp,type Flight,type Point} from './fighter-motion'
import {castMs,castTime,changeMs,changeTime,chargeMs,moveRate} from './shadow-timing'
import {nameOf,shadowArt} from './shadow-art'
import {dizzy} from './fighter-gestures'

type Member={row:number;lane:number;forms:number[];cycle:(shown?:number)=>boolean}
type Props={member:Member;quality:number;reduced:boolean}
type Press={id:number;start:number;path:MotionPath;drag:boolean;from:Point;aim:Point;offset:Point}
type Shot={slot:number;start:number;target:Point}
type Morph={start:number;drop:number;travel:number}
const hold=340
export function ShadowStage(props:Props){
 const root=useRef<HTMLDivElement>(null),latest=useRef(props)
 latest.current=props
 const {quality,reduced}=props
 useEffect(()=>{
  const el=root.current!,b=el.querySelector('button')!,canvas=el.querySelector('canvas')!,c=canvas.getContext('2d')!
  const abort=new AbortController(),opts={signal:abort.signal}
  let art:Awaited<ReturnType<typeof shadowArt>>,width=0,height=0,size=0,scale=0,floor=0
  let raf=0,last=0,clock=0,next=2200,stop=0,distance=0,rest=0,stun=0
  let row=latest.current.member.row,dir=latest.current.member.lane?-1:1
  const pos={x:0,y:0},visible={x:0,y:0}
  let shot:Shot|null=null,press:Press|null=null,morph:Morph|null=null,flight:Flight|null=null
  let ride=false,patrol=0,glide=0,landed=-1000
  let tap=-1000,taps=0,autoSlot=0,moving=false
  const ownsCar=()=>latest.current.member.forms.includes(1)
  const radius=()=>size*(row?.94:.49)
  const bound=(x:number)=>clamp(x,radius(),width-radius())
  function layout(){
   const ratio=width?pos.x/width:dir>0?.25:.75
   width=innerWidth
   const nav=document.querySelector('.ph-nav')?.getBoundingClientRect()
   height=nav?.height&&nav.top>0?nav.top:innerHeight
   size=petScale*Math.min(width<720?78:104,width/4.3,height/3.7)
   floor=height-6-size*latest.current.member.lane*.9;scale=size/230
   const dpr=Math.min(devicePixelRatio||1,[1,1.25,1.6][quality])
   canvas.width=width*dpr;canvas.height=height*dpr
   canvas.style.width=width+'px';canvas.style.height=height+'px'
   c.setTransform(dpr,0,0,dpr,0,0);c.lineCap=c.lineJoin='round'
   pos.x=bound(ratio*width);pos.y=floor
   if(morph)morph.travel=morph.drop?0:travel()
   delete b.dataset.form
   if(!moving)stop=pos.x
  }
  function travel(){
   const margin=row?size*.5:size
   return Math.min(320,Math.max(0,((row?-dir:dir)>0?width-pos.x-margin:pos.x-margin)/scale))
  }
  function reset(){
   shot=null;flight=null;glide=0;moving=false;stun=0;next=clock+4200;rest=clock
   delete b.dataset.skill
  }
  function switchForm(drop=0,temporary=false){
   if(morph||press||!ownsCar())return
   reset();tap=-1000
   dir=pos.x<width/2?1:-1
   if(row)dir*=-1
   pos.y=floor
   // A patrol borrows the car without changing the saved equipment.
   if(temporary||ride)ride=!ride
   else if(!latest.current.member.cycle(row))return
   if(reduced){row=1-row;pos.x=bound(pos.x);delete b.dataset.form;return}
   morph={start:clock,travel:drop?0:travel(),drop}
  }
  function fire(slot:number,target?:Point,held=0){
   reset()
   if(target)dir=target.x>=pos.x?1:-1
   else dir=pos.x<width/2?1:-1
   const range=Math.min(size*2.7,(dir>0?width-pos.x:pos.x)-radius())
   const aim=target??{x:pos.x+dir*range,y:floor-size*(row?.61:.48)}
   shot={slot,start:clock-held,target:aim}
   b.dataset.skill=nameOf(row,slot)
  }
  function click(){
   taps=clock-tap<375?taps+1:1
   tap=taps===3?-1000:clock
   fire(taps===3?3:taps-1)
  }
  b.addEventListener('contextmenu',e=>{e.preventDefault();switchForm()},opts)
  b.addEventListener('click',e=>{if(!e.detail&&!morph&&!press)click()},opts)
  b.addEventListener('keydown',e=>{if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')){e.preventDefault();switchForm()}},opts)
  b.addEventListener('pointerdown',e=>{
   if(morph||press||e.button!==0||!e.isPrimary)return
   e.preventDefault();b.setPointerCapture(e.pointerId)
   pos.x=bound(visible.x);pos.y=floor
   reset()
   const from={x:e.clientX,y:e.clientY}
   press={id:e.pointerId,start:e.timeStamp,from,aim:from,path:new MotionPath(),drag:false,offset:{x:visible.x-from.x,y:visible.y-from.y}}
  },opts)
  b.addEventListener('pointermove',e=>{
   const a=press
   if(!a||a.id!==e.pointerId)return
   const {clientX:x,clientY:y}=e
   a.aim={x,y}
   if(e.timeStamp-a.start<hold&&Math.hypot(x-a.from.x,y-a.from.y)>8)a.drag=true
   if(a.drag){
    for(const pt of e.getCoalescedEvents?.()??[])a.path.add(pt.clientX,pt.clientY,pt.timeStamp)
    a.path.add(x,y,e.timeStamp)
    pos.x=bound(x+a.offset.x);pos.y=clamp(y+a.offset.y,size,floor)
   }else dir=x>=pos.x?1:-1
  },opts)
  function cancel(){press=null;pos.y=floor;tap=-1000;reset()}
  b.addEventListener('pointercancel',cancel,opts)
  b.addEventListener('lostpointercapture',()=>{if(press)cancel()},opts)
  b.addEventListener('pointerup',e=>{
   const a=press
   if(!a||a.id!==e.pointerId)return
   press=null
   const elapsed=e.timeStamp-a.start
   if(a.drag){
    tap=-1000;a.path.add(e.clientX,e.clientY,e.timeStamp)
    const v=a.path.velocity(e.timeStamp),drop=floor-pos.y
    if(a.path.spun){pos.y=floor;fire(4)}
    else if(!row&&ownsCar()&&drop>Math.max(size*2,height*.52))switchForm(drop/scale)
    else if(reduced)pos.y=floor
    else if(!row&&!v&&drop>1){glide=drop;dir=pos.x<width/2?1:-1}
    else if(v||drop>1)flight={v:v??{x:0,y:0},time:0,bounces:0}
   }else if(elapsed>=hold){
    tap=-1000;fire(2,{x:e.clientX,y:e.clientY},chargeMs(row,elapsed-hold))
   }else click()
  },opts)
  function draw(now:number){
   raf=requestAnimationFrame(draw)
   if(now-last<[48,33,20][quality])return
   const dt=Math.min(65,now-last);last=now
   if(document.hidden||document.querySelector('dialog[open],[aria-modal=true]:not([hidden])'))return
   clock+=dt
   const current=latest.current.member
   if(!ownsCar()||current.row===1)ride=false
   const targetRow=ownsCar()?(ride?1:current.row):0
   if(reduced&&targetRow===row&&!press&&!shot&&!flight&&!morph&&b.dataset.form===String(row)&&b.dataset.unlocked===String(ownsCar())&&b.dataset.action==='idle')return
   if(morph&&!ownsCar()){morph=null;cancel()}
   if(!morph&&targetRow!==row){row=targetRow;cancel();pos.x=bound(pos.x)}
   if(morph&&clock-morph.start>=changeMs){
    const endX=pos.x+dir*scale*morph.travel*(row?-1:1)
    row=targetRow;morph=null;pos.x=bound(endX);next=clock+550
   }
   if(glide){
    pos.y=Math.min(floor,pos.y+dt*size*(glide>size?.002:.0035))
    if(glide>size)pos.x=bound(pos.x+dt*dir*size*.001)
    if(pos.y>=floor){glide=0;landed=clock;next=clock+1800}
   }
   if(flight&&bounce(pos,flight,dt,width,size,floor,radius())){
    flight=null;stun=clock+1250;pos.y=floor;next=clock+2400
   }
   if(!press&&!flight&&!glide&&!morph&&!shot&&!reduced&&clock>=next){
    if(!moving){
     moving=true;dir=pos.x<width/2?1:-1
     if(!row&&ownsCar()&&++patrol%3===0&&Math.max(pos.x,width-pos.x)>size*5){
      switchForm(0,true);return
     }
     stop=ride?(dir>0?width-radius():radius()):bound(pos.x+dir*Math.min(width*.65,size*(row?6:4)))
    }
    const step=Math.min(Math.abs(stop-pos.x),size*moveRate[row]*dt)
    pos.x=bound(pos.x+dir*step);distance+=step/size
    if(Math.abs(stop-pos.x)<1||pos.x===radius()||pos.x===width-radius()){
     moving=false
     if(ride)switchForm()
     else fire(autoSlot++%4)
    }
   }
   const held=press&&!press.drag?now-press.start-hold:-1
   const active=held>=0?{slot:2,target:press!.aim,start:clock-chargeMs(row,held)}:shot
   let x=pos.x,y=pos.y
   c.clearRect(0,0,width,height);c.save();c.translate(x,y);c.scale(scale*dir,scale)
   const t=clock/1000
   if(morph){
    const offset=art.transform(changeTime(clock-morph.start),!!row,morph.travel,morph.drop,width/scale+250)
    x+=dir*offset*scale
   }else if(active){
    const elapsed=clock-active.start,age=castTime(row,active.slot,elapsed),aim=active.target
    const result=art.cast(row,active.slot,age,Math.abs(aim.x-pos.x)/scale,(aim.y-pos.y)/scale,held>=0)
    x=bound(pos.x+result.x*dir*scale);y=pos.y+result.y*scale
    if(shot&&elapsed>=castMs[row][shot.slot]){
     pos.x=x;pos.y=floor;reset();next=clock+1700
    }
   }else{
    const air=(floor-y)/size
    if(!flight&&!glide&&!press?.drag)art.shadow(0,row?201:82)
    if(flight&&Math.abs(flight.v.x)>.36){c.translate(0,-110);c.rotate(flight.time*.011);c.translate(0,110)}
    if(row)art.car(0,0,t,{roll:distance*3.2,speed:moving?.6:0,lit:reduced?.6:.6+.25*Math.sin(4*t)})
    else art.hero(0,0,reduced?0:t,{walk:moving?Math.sin(distance*6):0,cape:moving?.7:Math.min(1,air),jump:Math.min(1,air*.6),squat:stun>clock?.83:Math.max(0,1-(clock-landed)/290),wrist:!reduced&&!moving&&!flight&&!press?Math.max(0,Math.sin((clock-rest)*.003)):0})
   }
   c.restore()
   if(stun>clock||press?.path.spun)dizzy(c,{x,y,dir},size,clock)
   visible.x=x;visible.y=y
   b.hidden=false;b.dataset.action=morph?'transform':flight?'bounce':glide?'glide':press?.drag?'drag':held>=0?'charge':shot?'cast':moving?'run':'idle'
   if(b.dataset.form!==String(row)||b.dataset.unlocked!==String(ownsCar())){
   b.dataset.unlocked=String(ownsCar())
   const title=(row?'Batmobile':'Batman')+' · '+[0,1,2,3,4].map((s)=>['Bấm','Bấm đúp','Giữ','Bấm 3 lần','Xoay rồi thả'][s]+' '+nameOf(row,s)).join(' · ')+(ownsCar()?' · Chuột phải để '+(row?'xuống xe':'gọi xe'):' · Mua Batmobile trong cửa hàng')
   b.title=title
   b.setAttribute('aria-label',row?'Batmobile':'Batman')
   }
   b.dataset.form=String(row)
   const w=radius()*1.95
   b.style.width=w+'px';b.style.height=size+'px';b.style.transform='translate('+(x-w/2)+'px,'+(y-size)+'px)'
  }
  layout()
  window.addEventListener('resize',layout,opts);window.addEventListener('lumi-pet-layout',layout,opts)
  const observer=new ResizeObserver(layout)
  const nav=document.querySelector('.ph-nav')
  if(nav)observer.observe(nav)
  shadowArt(c).then(paint=>{if(!abort.signal.aborted){art=paint;raf=requestAnimationFrame(draw)}}).catch(error=>console.warn('Không tải được Batman',error))
  return ()=>{abort.abort();observer.disconnect();cancelAnimationFrame(raf)}
 },[quality,reduced,props.member.lane])
 return createPortal(<div ref={root} className="kurama-stage" data-team="solo"><canvas className="kurama-fx" aria-hidden="true"/><button type="button" hidden className="kurama-grip" aria-label="Batman" data-pet="pet-zzz"/></div>,document.body)
}
