import {guardian,energyBow} from './indora'
import {skillFor,projectile,aimLabel,type Skill} from './pet-skills'
import type {Fighter} from '../pixel-pets.mjs'
import {dazed,emotion,orb,showShot,type Shot} from './kurama-fx'
import {useEffect, useRef, useState} from 'react'
import {createPortal} from 'react-dom'

const changed='lumi-kurama-change'
function useKurama(user:number) {
  const key='lumi.kurama.'+user
  const [visible,setVisible]=useState(()=>{
    try{return localStorage.getItem(key)!=='off'}catch{return true}
  })
  useEffect(()=>{
    function update(event:Event){
      const data=(event as CustomEvent<{key:string,visible:boolean}>).detail
      if(data.key===key)setVisible(data.visible)
    }
    window.addEventListener(changed,update)
    return ()=>window.removeEventListener(changed,update)
  },[key])
  function toggle(){
    try{localStorage.setItem(key,visible?'off':'on')}catch{/* session only */}
    window.dispatchEvent(new CustomEvent(changed,{detail:{key,visible:!visible}}))
  }
  return {visible,toggle}
}

const fire='lumi-kurama-fire'

export function KuramaSetting({user,close}:{user:number;close:()=>void}){
  const {visible,toggle}=useKurama(user)
  return <>
    <button type="button" role="switch" aria-checked={visible} onClick={toggle}>
      Hiện Kurama <span aria-hidden="true"/>
    </button>
    {visible&&<button type="button" onClick={()=>{close();window.dispatchEvent(new Event(fire))}}>
      Bắn Bom Vĩ Thú
    </button>}
  </>
}

export function SoloPet({fighter,lane}:{fighter:Fighter;lane:number}){
  const ref=useRef<HTMLCanvasElement>(null)
  useEffect(()=>{
    if(ref.current)return mountPet(ref.current,fighter,lane)
  },[fighter,lane])
  return createPortal(<div className="kurama-stage fighter-stage" data-fighter={fighter.id}>
    <canvas ref={ref} className="kurama-pet" aria-hidden="true"/>
    <canvas className="kurama-fx" width={0} height={0} aria-hidden="true"/>
    <button type="button" className="kurama-grip" hidden aria-label={fighter.name+' – '+fighter.skill}
      title={fighter.name+' · Bấm: '+skillFor(fighter,'near').name+' · Bấm đúp: '+skillFor(fighter,'far').name+' · Nhấn giữ: '+skillFor(fighter,'hold').name+' · Liên thanh: '+skillFor(fighter,'rapid').name}/>
  </div>,document.body)
}

export function Kurama({user,phone}:{user:number;phone:boolean}){
  const {visible}=useKurama(user)
  const ref=useRef<HTMLCanvasElement>(null)
  useEffect(()=>{
    if(visible&&ref.current)return mountPet(ref.current)
  },[visible,phone])
  return visible?createPortal(<div className="kurama-stage">
    <canvas ref={ref} className="kurama-pet" aria-hidden="true"/>
    <canvas className="kurama-fx" width={0} height={0} aria-hidden="true"/>
    <button type="button" className="kurama-grip" hidden aria-label="Kurama – Bắn Bom Vĩ Thú"
      title="Kéo để quăng • Xoay tròn rồi thả để bắn 20 bom nhỏ trong 3 giây • Bấm nhanh 3 lần để chọc giận • Giữ rồi rê để ngắm"/>
  </div>,document.body):null
}

const clamp=(x:number,min:number,max:number)=>Math.max(min,Math.min(max,x))
const random=(min:number,max:number)=>min+Math.random()*(max-min)
const bombFrames=Array.from({length:36},(_,i)=>i<14?90:i<19?70:i<27?40:i===27?140:60)
const bombEnd=bombFrames.reduce<number[]>((a,ms)=>{a.push((a.at(-1)??0)+ms);return a},[])
const burstCount=20,burstTime=3000,interval=burstTime/burstCount
const runCycle=[4,5,6,7]
type Action='sit'|'run'|'leap'|'cast'|'rest'|'drag'|'spin'|'burst'|'throw'|'press'|'charge'|'angry'|'dizzy'|'release'

// Look for a nearly closed path with real enclosed area. Straight throws
// and rapid back-and-forth aiming have little or no signed area.
function circularGesture(){
  const path:{x:number;y:number;t:number}[]=[]
  return (x:number,y:number,t:number)=>{
    while(path.length&&(path[0].t<t-3200||path.length>=320))path.shift()
    const last=path.at(-1)
    if(last&&Math.hypot(x-last.x,y-last.y)<8)return false
    path.push({x,y,t})
    let length=0,area2=0
    for(let i=path.length-2;i>=0;i--){
      const a=path[i],b=path[i+1]
      length+=Math.hypot(a.x-b.x,a.y-b.y)
      area2+=(a.x-x)*(b.y-y)-(b.x-x)*(a.y-y)
      const gap=Math.hypot(a.x-x,a.y-y)
      if(length>=125&&gap<length*.13&&Math.abs(area2)*2*Math.PI>.53*(length+gap)**2)return true
    }
    return false
  }
}

function mountPet(canvas:HTMLCanvasElement,fighter?:Fighter,lane=0){
  const ctx=canvas.getContext('2d')!
  const controller=new AbortController()
  const options={signal:controller.signal}
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  const bar=document.querySelector('.ph-nav')
  const body=new Image(),bomb=new Image(),dust=new Image()
  const susanoo=fighter?.sheet==='Sasuke'?new Image():null
  if(susanoo)susanoo.src='/assets/pet-susanoo.webp'
  let sprites:HTMLImageElement|HTMLCanvasElement=body
  let W=0,H=0,size=0,ground=0,x=0,target=0,dir=1
  let now=0,since=0,until=850,nextCast=5500,prev=0,raf=0
  let action:Action='sit',requested=false,ready=false

  const hit=canvas.parentElement!.querySelector<HTMLButtonElement>('.kurama-grip')!
  const screen=canvas.parentElement!.querySelector<HTMLCanvasElement>('.kurama-fx')!
  const fx=screen.getContext('2d')!
  let top=0,altitude=0,vx=0,vy=0,rotation=0
  let shots:Shot[]=[],clicks:number[]=[],volley=0
  let circle=circularGesture()
  let press:{id:number;start:number;x:number;y:number;px:number;py:number;time:number;ox:number;oy:number}|null=null
  const charge=()=>clamp((now-since)/2100,0,1)
  const range=()=>Math.min(2.5*size,W*.42)
  let rangedCast=false
  // Lock the move to the gesture. Pointer coordinates only steer the attack.
  function selectedSkill(){
    if(!fighter)return
    return skillFor(fighter,action==='charge'||action==='release'?'hold':rangedCast?'far':'near')
  }
  function muzzle(r:number,skill?:Skill){
    if(skill?.shape==='bang'){
      const reach=fighter?.sheet==='Vegeta' ? .34 : .32
      return {x:x+dir*(size*reach+r),y:ground-size*.49}
    }
    if(skill?.shape==='beam'&&(fighter?.sheet==='Rose'||fighter?.sheet==='Goku')){
      return {x:x+dir*size*.30,y:ground-size*.46}
    }
    if(skill?.shape==='arrow')return {x,y:ground-size*1.15}
    if(skill?.shape==='spirit')return {x:clamp(x,r,W-r),y:ground-size*.98-r}
    return {x:clamp(x+dir*(size*.42+r),r,innerWidth-r),
      y:ground-altitude-size*(fighter ? .44:.29)-r*.41}
  }
  function drawBow(c:CanvasRenderingContext2D,skill:Skill,tx:number,ty:number){
    const m=chargingOrb(skill)
    const angle=Math.atan2(ty-m.y,tx-m.x)
    const time=motion.matches?0:now
    energyBow(c,x,ground,size,charge(),angle)
    projectile(c,skill,m.x,m.y,m.r,time,angle)
  }
  function chargingOrb(skill?:Skill){
    if(skill?.shape==='bang'){
      const r=size*(.068+.23*charge())
      return {...muzzle(r,skill),r}
    }
    if(fighter?.sheet==='Rose'&&skill?.shape==='beam'){
      // The right-facing atlas mirrors the cupped hands behind the torso.
      return {x:x-dir*size*.134,y:ground-size*.312,r:size*(.042+.105*charge())}
    }
    const hand=skill?.shape==='beam'||skill?.shape==='nova'
    if(hand){
      const dx=fighter?.sheet==='Goku' ? -.15 : fighter?.sheet==='Vegeto' ? -.09 : fighter?.sheet==='Vegeta' ? .035 : .14
      return {x:x+dir*size*dx,y:ground-size*.30,r:size*(.058+.14*charge())}
    }
    const r=size*(.19+.49*charge())
    return {...muzzle(r,skill),r}
  }
  function launch(tx:number,ty:number,big:boolean){
    const skill=big?selectedSkill():fighter&&skillFor(fighter,'rapid')
    const special=skill&&skill.shape!=='ki'?skill:undefined
    const r=big?size*(.19+.49*charge()):size*(action==='burst' ? .096:.18)*(special?1.55:1)
    const {x:sx,y:sy}=skill?.shape==='bang'?chargingOrb(skill):muzzle(r,skill)
    const duration=motion.matches?65:clamp(Math.hypot(tx-sx,ty-sy)*(action==='burst' ? .34:.55),special?240:140,540)
    if(skill)canvas.dataset.skill=skill.name
    shots.push({skill:special,color:skill?.color,beam:skill?.shape==='beam'||skill?.shape==='nova',x:sx,y:sy,tx,ty,r,big,start:now,duration})
  }
  function castTarget(){
    if(fighter?.sheet==='Goku'&&!rangedCast)return {tx:dir>0?W:0,ty:ground-size*.46}
    return {tx:rangedCast?(dir>0?W-size*.35:size*.35):x+dir*range()*.88,ty:ground-size*.5}
  }
  function aim(){
    if(!press)return
    if(Math.abs(press.px-x)>size*.25)dir=press.px>x?1:-1
    if(x+dir*size*1.25>W||x+dir*size*1.25<0)dir=x<W/2?1:-1
    enter('charge',Infinity)
    clicks=[]
  }
  function cancel(){
    if(!press)return
    const id=press.id
    press=null
    if(hit.hasPointerCapture(id))hit.releasePointerCapture(id)
    altitude=rotation=0
    enter('sit',800)
    resume()
  }
  hit.addEventListener('pointerdown',e=>{
    if(action==='burst'||e.button!==0||!e.isPrimary||press||!ready)return
    e.preventDefault()
    circle=circularGesture()
    hit.setPointerCapture(e.pointerId)
    const px=e.clientX,py=e.clientY-top
    altitude=0
    press={id:e.pointerId,start:e.timeStamp,x:px,y:py,px,py,time:e.timeStamp,ox:x-px,oy:ground-altitude-py}
    vx=vy=rotation=0
    requested=false
    enter('press',Infinity)
    resume()
  },options)
  function move(e:PointerEvent){
    const p=press
    if(!p||e.pointerId!==p.id)return
    const px=e.clientX,py=e.clientY-top
    if(action==='press'){
      if(e.timeStamp-p.start>=340)aim()
      else if(Math.hypot(px-p.x,py-p.y)>7){clicks=[];enter('drag',Infinity)}
    }
    if(action!=='spin'&&circle(px,py,e.timeStamp)){
      clicks=[]
      enter('spin',Infinity)
    }
    if(action==='drag'||action==='spin'){
      const dt=Math.max(8,e.timeStamp-p.time)
      if(px!==p.px||py!==p.py){
        vx=.28*vx+.72*(px-p.px)/dt
        vy=.28*vy+.72*(py-p.py)/dt
        p.time=e.timeStamp
      }
      x=clamp(px+p.ox,size*.5,innerWidth-size*.5)
      altitude=ground-clamp(py+p.oy,size-top,ground)
      if(Math.abs(vx)>.05)dir=vx>0?1:-1
    }
    p.px=px;p.py=py
    if(action==='charge'&&Math.abs(px-x)>size*.3){
      dir=px>x?1:-1
      if(x+dir*size*1.25>W||x+dir*size*1.25<0)dir=x<W/2?1:-1
    }
  }
  hit.addEventListener('pointermove',move,options)
  hit.addEventListener('pointerup',e=>{
    if(!press||e.pointerId!==press.id)return
    move(e)
    const p=press
    press=null
    nextCast=now+9000
    if(action==='spin'){
      dir=x<W/2?1:-1
      volley=0
      vy=rotation=0
      enter('burst',burstTime)
    }else if(action==='drag'){
      const speed=motion.matches?0:clamp(1-(e.timeStamp-p.time)/120,0,1)
      vx=clamp(vx*speed,-2.2,2.2)
      vy=clamp(vy*speed,-1.65,1.65)
      if(altitude<4&&Math.abs(vx)>.25)vy=Math.min(vy,-.72)
      enter('throw',1600)
    }else if(action==='charge'){
      launch(p.px,p.py,true)
      enter('release',420)
    }else{
      clicks=clicks.filter(t=>e.timeStamp-t<950)
      clicks.push(e.timeStamp)
      if(clicks.length>=3){
        clicks=[];volley=0
        enter('angry',2600)
      }else{
        dir=x<W/2?1:-1
        rangedCast=!!fighter&&clicks.length===2
        enter('cast',bombEnd.at(-1)!)
      }
    }
    resume()
  },options)
  hit.addEventListener('click',e=>{if(e.detail===0&&!press)shoot()},options)
  hit.addEventListener('contextmenu',e=>e.preventDefault(),options)
  hit.addEventListener('lostpointercapture',cancel,options)
  hit.addEventListener('pointercancel',cancel,options)
  window.addEventListener('blur',cancel,options)
  window.addEventListener('keydown',e=>{if(e.key==='Escape')cancel()},options)
  function interactions(dt:number){
    if(press){
      if(action==='press'&&performance.now()-press.start>=340)aim()
      return true
    }
    if(action==='burst'){
      vy+=.004*dt
      altitude=motion.matches?0:Math.max(0,altitude-vy*dt)
      // Move away from the edge so the second shot has room to fly back.
      const margin=Math.min(W*.33,Math.max(W*.2,size*1.5))
      x+=(clamp(x,margin,W-margin)-x)*Math.min(1,dt/70)
      while(volley<burstCount&&now-since>=(volley+.5)*interval){
        if(volley)dir=-dir
        const tx=dir>0?random(x+(W-x)*.66,W-12):random(12,x*.34)
        const ty=random(.08,.84)*innerHeight-top
        launch(tx,ty,false)
        volley++
        canvas.dataset.volley=String(volley)
      }
      if(now>=until)enter('rest',850)
      return true
    }
    if(action==='throw'){
      vy+=dt*.0038
      x+=dt*vx;altitude-=dt*vy
      if(x<size*.5||x>innerWidth-size*.5){
        x=clamp(x,size*.5,innerWidth-size*.5)
        vx*=-.65
      }
      if(altitude>ground+top-size){altitude=ground+top-size;vy=Math.abs(vy)*.52}
      if(!motion.matches)rotation+=dt*(vx*.006+dir*.003)
      if(altitude<=0||now>=until||motion.matches){
        altitude=rotation=0
        x=clamp(x,size*.55,W-size*.55)
        enter('dizzy',1750)
      }
      return true
    }
    if(action==='angry'&&volley<8&&now-since>=180+volley*285){
      const tx=innerWidth*(.09+.82*((volley*.618+.5)%1))
      const ty=innerHeight*(.12+.66*((volley*.431+.27)%1)**2)-top
      dir=tx>x?1:-1
      launch(tx,ty,false)
      volley++
    }
    if(action==='dizzy'||action==='angry'||action==='release'){
      if(now>=until)enter('rest',850)
      return true
    }
    return false
  }
  function effects(){
    const spinning=action==='spin',burst=action==='burst'
    const active=spinning||burst||shots.length||action==='charge'||action==='dizzy'||action==='angry'||action==='drag'||action==='throw'
    if(!active){
      if(screen.width){screen.width=screen.height=0}
      return
    }
    if(screen.width!==innerWidth||screen.height!==innerHeight){
      screen.width=innerWidth;screen.height=innerHeight
    }
    fx.setTransform(1,0,0,1,0,top)
    fx.clearRect(0,-top,innerWidth,innerHeight)
    if(action==='drag'||action==='throw'||burst){
      const phase=now-since-(volley-.5)*interval
      const recoil=burst&&!motion.matches&&volley>0?size*.07*(1-phase/interval):0
      fx.save();fx.translate(x,ground-altitude-size*.44);fx.rotate(rotation);fx.scale(dir,1)
      fx.imageSmoothingEnabled=false
      if(burst){fx.shadowColor='#ff211b';fx.shadowBlur=14}
      const frame=burst?(volley&&phase<85?10:9):13
      fx.drawImage(sprites,frame%4*128,Math.floor(frame/4)*128,128,128,-size/2-recoil,-size/2,size,size)
      fx.restore()
    }
    const time=motion.matches?0:now-since
    if(spinning||action==='dizzy'){
      if(fighter){
        fx.save()
        fx.translate(x,ground-altitude)
        fx.rotate(.26*Math.sin(time*.014))
        fx.scale(dir,1)
        fx.drawImage(sprites,256,0,128,128,-size*.5,-size*.94,size,size)
        fx.restore()
      }else dazed(fx,body,x,ground-altitude,size,dir,time)
      emotion(fx,x,Math.max(24-top,ground-altitude-size*1.12),size,time,false)
    }else if(burst||action==='angry'){
      emotion(fx,x,Math.max(24-top,ground-altitude-size),size,time,true)
    }
    if(action==='charge'&&press){
      const skill=selectedSkill()
      const m=chargingOrb(skill),r=m.r
      if(skill){
        canvas.dataset.skill=skill.name
        if(skill.shape==='arrow')drawBow(fx,skill,press.px,press.py)
        else projectile(fx,skill,m.x,m.y,r,motion.matches?0:now,Math.atan2(press.py-m.y,press.px-m.x))
        const close=Math.hypot(press.px-x,press.py-ground+size*.45)<size*1.2
        aimLabel(fx,skill.name,close?x+(x<W/2?1:-1)*size*1.65:press.px,press.py,top)
      }else orb(fx,m.x,m.y,r,motion.matches?0:now)
      fx.beginPath();fx.arc(press.px,press.py,13,0,2*Math.PI)
      fx.strokeStyle='#9433f0';fx.lineWidth=3;fx.stroke()
      fx.fillStyle='#ea4fa3';fx.fillRect(press.px-3,press.py-3,6,6)
    }
    shots=shots.filter(s=>showShot(fx,s,now,motion.matches))
  }

  function layout(){
    const nav=bar?.getBoundingClientRect()
    const bottom=nav?.height?innerHeight-nav.top:0
    const ratio=W?x/W:fighter?(lane ? .85:.28):.075
    W=innerWidth
    size=Math.min(innerWidth<720?78:104,W/3,innerHeight/4)
    H=Math.ceil(Math.min(innerHeight-bottom,size*3.2))
    top=innerHeight-bottom-H
    // Keep the existing pair's lane free when it is enabled.
    const level=fighter?lane:document.querySelector('.home-duo')?1:document.querySelectorAll('.fighter-stage').length
    ground=H-5-Math.round(size*.86*level)
    x=clamp(ratio*W,size*.55,W-size*.55)
    target=clamp(target,size*.55,W-size*.55)
    const scale=Math.min(devicePixelRatio||1,1.5)
    canvas.width=Math.round(W*scale)
    canvas.height=Math.round(H*scale)
    Object.assign(canvas.style,{left:'0px',bottom:bottom+'px',width:W+'px',height:H+'px'})
    ctx.setTransform(scale,0,0,scale,0,0)
    ctx.imageSmoothingEnabled=false
    if(action==='cast')dir=x<W/2?1:-1
  }
  let launched=false
  function enter(value:Action,duration:number){
    launched=false
    action=value
    since=now
    until=now+duration
    canvas.dataset.action=value
    if(fighter&&(value==='cast'||value==='charge'))canvas.dataset.skill=selectedSkill()!.name
    else if(value!=='release')delete canvas.dataset.skill
    if(value==='burst')canvas.dataset.volley='0'
  }
  function chooseRun(){
    target=x<W/2?W-size*.55:size*.55
    target=clamp(target,size*.55,W-size*.55)
    dir=target>x?1:-1
    enter('run',Math.abs(target-x)*1000/(size*1.62))
  }
  function update(dt:number){
    if(interactions(dt))return
    if(action==='cast'){
      if(fighter&&!launched&&now-since>=1260){
        launched=true
        const {tx,ty}=castTarget()
        launch(tx,ty,true)
      }
      if(now>=until){
        enter('rest',1300)
        nextCast=now+random(10500,16500)
      }
      return
    }
    if(action==='leap'&&now<until){
      x=clamp(x+dir*size*dt*.002, size*.55,W-size*.55)
      return
    }
    if((requested||(!motion.matches&&now>=nextCast))&&(fighter||bomb.naturalWidth)){
      rangedCast=!requested
      requested=false
      dir=x<W/2?1:-1
      enter('cast',bombEnd.at(-1)!)
      return
    }
    if(motion.matches){if(action!=='sit')enter('sit',900);return}
    if(action==='run'){
      const step=dt*size*.00162
      if(Math.abs(target-x)>step){x+=dir*step;return}
      x=target
      if(Math.random()<.6){dir=x<W/2?1:-1;enter('leap',650)}
      else enter('sit',random(700,1600))
    }else if(now>=until){
      if(action==='leap')enter('sit',650)
      else chooseRun()
    }
  }
  function draw(){
    const age=now-since
    const casting=action==='cast'
    const f=casting?bombEnd.findIndex(end=>end>age):-1
    const leap=action==='leap'?Math.min(1,age/650):0
    const lift=Math.sin(leap*Math.PI)*size*.61
    const charging=fighter&&(action==='charge'||(casting&&!launched))
    const firing=action==='release'||(casting&&launched&&f<27)
    const palm=(charging||firing)&&fighter&&selectedSkill()?.shape==='bang'
    const pose=palm?3:charging?(selectedSkill()?.shape==='spirit'?3:9):
      action==='charge'?9:action==='angry'?(age%285<150?10:9):
      firing?10:casting?(f<6?8:f<19?9:f<27?10:11):
      action==='run'?runCycle[Math.floor(age/105)%4]:
      action==='leap'?(leap<.27?12:leap<.78?13:14):
      action==='rest'?15:(!motion.matches&&Math.floor(age/125)%15===5?1:0)
    ctx.clearRect(0,0,W,H)
    if(susanoo&&(action==='charge'||action==='release')){
      const alpha=action==='charge'?Math.min(1,age/220):Math.max(0,1-age/390)
      guardian(ctx,susanoo,x,ground,size,W,motion.matches?1:alpha,motion.matches?0:now)
    }
    effects()
    hit.hidden=false
    hit.style.width=hit.style.height=size*.82+'px'
    hit.style.transform='translate('+Math.round(x-size*.41)+'px,'+Math.round(top+ground-altitude-lift-size*.85)+'px)'
    hit.style.cursor=action==='charge'?'crosshair':press?'grabbing':'grab'
    if(action==='drag'||action==='throw'||action==='spin'||action==='burst'||action==='dizzy')return
    ctx.save()
    ctx.translate(Math.round(x),Math.round(ground))
    ctx.scale(dir,1)
    ctx.fillStyle='rgba(27,30,69,.18)'
    ctx.beginPath();ctx.ellipse(0,0,size*.33-lift*.18,size*.043,0,0,Math.PI*2);ctx.fill()
    if(action==='run'&&dust.naturalWidth){
      const j=Math.floor(age/45)%36
      ctx.drawImage(dust,j%6*256,Math.floor(j/6)*128,256,128,-size*1.32,-size*.58,size*1.5,size*.75)
    }
    if(action==='angry'){ctx.shadowColor='#ff211b';ctx.shadowBlur=13}
    ctx.drawImage(sprites,pose%4*128,Math.floor(pose/4)*128,128,128,-size/2,-size*.94-lift,size,size)
    if(fighter&&casting&&!launched){
      const skill=selectedSkill()!
      const m=chargingOrb(skill),r=m.r
      projectile(ctx,skill,(m.x-x)*dir,m.y-ground,r,motion.matches?0:now,0)
    }
    if(!fighter&&casting&&f>=0){
      // The bomb travels from (40,64) to (196,64) inside a 256 x 128 cell.
      const space=(dir>0?W-x:x)-size*.76
      const reach=Math.min(space,size*3.35)
      const scale=reach/216
      const travel=clamp((f-18)/9,0,1)
      const height=clamp((f-12)/6,0,1)
      const origin=size*.76+(space-reach)*travel
      ctx.drawImage(bomb,f%6*256,Math.floor(f/6)*128,256,128,
        origin-40*scale,-size*(.26+.19*height)-64*scale,256*scale,128*scale)
    }
    ctx.restore()
  }
  function tick(t:number){
    if(controller.signal.aborted||document.hidden)return
    raf=requestAnimationFrame(tick)
    if(t-prev<32)return
    const dt=action==='burst'?t-prev:Math.min(65,t-prev);prev=t
    if(document.querySelector('dialog[open],[aria-modal=true]:not([hidden])'))return
    now+=dt
    update(dt)
    draw()
    if(motion.matches&&!requested&&!shots.length&&action==='sit')cancelAnimationFrame(raf)
  }
  function resume(){
    cancelAnimationFrame(raf)
    prev=performance.now()
    if(ready&&!document.hidden)raf=requestAnimationFrame(tick)
  }
  function shoot(){
    if(action==='cast'||press)return
    requested=true
    resume()
  }
  if(!fighter)window.addEventListener(fire,shoot,options)
  document.addEventListener('visibilitychange',resume,options)
  motion.addEventListener('change',()=>{cancel();altitude=rotation=0;enter('sit',900);requested=false;resume()},options)
  const resize=()=>{layout();resume()}
  const observer=new ResizeObserver(resize)
  if(bar)observer.observe(bar)
  window.addEventListener('lumi-pet-layout',resize,options)
  window.addEventListener('resize',resize,options)
  window.addEventListener('lumi-duo-change',()=>queueMicrotask(()=>{if(!controller.signal.aborted)resize()}),options)
  layout()
  body.onload=()=>{ready=true;resume()}
  body.onerror=()=>{canvas.hidden=true}
  bomb.onload=resume
  bomb.onerror=()=>{requested=false}
  if(fighter){
    void import('./home-rivals.js').then(m=>m.soloAtlas(fighter.team,fighter.sheet)).then(atlas=>{
      if(controller.signal.aborted)return
      sprites=atlas
      ready=true
      resume()
    }).catch(()=>{canvas.hidden=true})
  }else{
    body.src='/assets/kurama-motion.webp'
    bomb.src='/assets/kurama-bijudama.webp'
  }
  dust.src='/assets/kurama-footsteps.webp'
  return ()=>{
    controller.abort()
    observer.disconnect()
    cancelAnimationFrame(raf)
    body.onload=body.onerror=bomb.onload=bomb.onerror=null
  }
}
