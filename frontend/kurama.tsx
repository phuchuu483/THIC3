import {petScale} from './pet-scale.js'
import {gogetaCast,gogetaIdle} from './gogeta'
import {friezaCast} from './frieza'
import {energyBow} from './indora'
import {skillFor,projectile,aimLabel,type Skill} from './pet-skills'
import type {Fighter} from '../pixel-pets.mjs'
import {dazed,emotion,orb,showShot,type Shot} from './kurama-fx'
import {useEffect, useRef} from 'react'
import {createPortal} from 'react-dom'

export function SoloPet({fighter,lane,row,cycle,reduced}:{fighter:Fighter;lane:number;row:number;cycle:()=>boolean;reduced:boolean}){
  const ref=useRef<HTMLCanvasElement>(null)
  const loadForm=useRef<((row:number)=>void)|null>(null)
  useEffect(()=>{
    if(ref.current)return mountPet(ref.current,fighter.sheet==='Kurama'?undefined:fighter,lane,loadForm,reduced)
  },[fighter,lane,reduced])
  useEffect(()=>{loadForm.current?.(row)},[fighter,lane,row,reduced])
  return createPortal(<div className="kurama-stage fighter-stage" data-fighter={fighter.id} data-form={row}>
    <canvas ref={ref} className="kurama-pet" aria-hidden="true"/>
    <canvas className="kurama-fx" width={0} height={0} aria-hidden="true"/>
    <button type="button" className="kurama-grip" hidden aria-label={fighter.name+' – '+(fighter.sheet==='Ichigo'||fighter.sheet==='Frieza'||fighter.sheet==='Gogeta'?skillFor(fighter,'near',row).name:fighter.skill)}
      onContextMenu={e=>{
        if(e.button===2&&(e.nativeEvent as PointerEvent).pointerType!=='touch'&&cycle())e.preventDefault()
      }}
      title={fighter.sheet==='Susanoo'?'Susanoo · Bấm để chém · Giữ để ngắm Indora no Ya · Bấm 3 lần hoặc xoay rồi thả để bắn 20 tên':fighter.sheet==='Kurama'?'Kurama · Bấm để bắn Bom Vĩ Thú · Giữ để ngắm · Xoay rồi thả để bắn liên thanh':fighter.name+' · Chuột phải: đổi skin · Bấm: '+skillFor(fighter,'near',row).name+' · Bấm đúp: '+skillFor(fighter,'far',row).name+' · Nhấn giữ: '+skillFor(fighter,'hold',row).name+' · Liên thanh: '+skillFor(fighter,'rapid',row).name}/>
  </div>,document.body)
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

function mountPet(canvas:HTMLCanvasElement,fighter:Fighter|undefined,lane:number,loadForm:{current:((row:number)=>void)|null},reduced:boolean){
  const ctx=canvas.getContext('2d')!
  const controller=new AbortController()
  const options={signal:controller.signal}
  const motion={matches:reduced}
  const bar=document.querySelector('.ph-nav')
  const body=new Image(),bomb=new Image(),dust=new Image()
  let change:import('./home-rivals.js').FormChange|undefined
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
  let rangedCast=false
  const gogeta=fighter?.sheet==='Gogeta'
  const frieza=fighter?.sheet==='Frieza'
  const susanoo=fighter?.sheet==='Susanoo'
  const hasPoses=()=>!!sprites.dataset.poses
  let releaseHeight=0,pressedHeight=0,lastRise=0,lastFrame=0
  // The main canvas only covers the footer. Use the full-screen effects
  // layer for the ascent, the throw and the return to the same lane.
  function spiritHeight(){
    if(!frieza&&!gogeta&&fighter?.sheet!=='Goku')return 0
    const age=now-since
    const ease=(t:number)=>t*t*(3-2*t)
    if(action==='release')return releaseHeight*(1-ease(clamp((age-180)/520,0,1)))
    if(action!=='charge')return 0
    const height=Math.max(0,top+ground-Math.max(innerHeight*.5+size*.47,size*2.45))
    const from=frieza?pressedHeight:0
    return from+(height-from)*(motion.matches?1:ease(clamp(age/760,0,1)))
  }
  const ichigo=fighter?.sheet==='Ichigo'
  let currentRow=0,crossings=0,startX=0
  function airborne(){
    return action==='run'&&!motion.matches&&(frieza?crossings%3!==0:(gogeta||ichigo)&&crossings%3===2)
  }
  function hovering(){
    return frieza&&!motion.matches&&!change&&action==='sit'
  }
  function flightHeight(){
    if(frieza){
      if(action==='press'||action==='cast'||action==='angry')return pressedHeight
      if(action==='rest')return pressedHeight*(1-clamp((now-since)/380,0,1))
    }
    if(hovering())return size*(.23+.052*Math.sin(now*.0038))*clamp((now-since)/300,0,1)
    if(!airborne())return 0
    const progress=clamp((x-startX)/(target-startX||1),0,1)
    return Math.max(0,top+ground-size*1.4)*(.47+.1*Math.sin(progress*2*Math.PI))*Math.sin(progress*Math.PI)
  }
  function sprite(g:CanvasRenderingContext2D,frame:number,dx:number,dy:number){
    // Compact atlas: idle, three steps, two wing beats, dizzy, sword up/down, bow.
    if(susanoo)frame=[0,0,6,9,1,2,3,2,7,9,8,0,4,5,4,0][frame]
    const cell=hasPoses()?160:128
    if(hasPoses())g.imageSmoothingEnabled=true
    if(gogeta&&currentRow===1&&frame===0&&!motion.matches)return gogetaIdle(g,sprites,dx,dy,size,now)
    g.drawImage(sprites,frame%4*cell,(frame>>2)*cell,cell,cell,dx,dy,size,size)
  }
  // Lock the move to the gesture. Pointer coordinates only steer the attack.
  function selectedSkill(){
    if(!fighter)return
    return skillFor(fighter,action==='charge'||action==='release'?'hold':rangedCast?'far':'near',currentRow)
  }
  function gogetaOrigin(skill:Skill,firing:boolean){
    const power=skill.shape==='spirit'?charge():firing?1:clamp((now-since)/1260,0,1)
    const hand=gogetaCast(skill,size,dir,power,firing)
    return {x:x+hand.x,y:ground-spiritHeight()-size*.469+hand.y,r:hand.r}
  }
  function friezaOrigin(skill:Skill){
    const power=skill.shape==='spirit'?charge():clamp((now-since)/1260,0,1)
    const hand=friezaCast(skill,size,dir,power)
    return {x:x+hand.x,y:ground-spiritHeight()-flightHeight()-size*.469+hand.y,r:hand.r}
  }
  function muzzle(r:number,skill?:Skill){
    if(skill?.blade)return {x:x+dir*size*.32,y:ground-altitude-size*(currentRow===2 ? .65 : .45)}
    if(skill?.shape==='solar')return {x:x+dir*size*.06,y:ground-size*.66}
    if(skill?.frieza!==undefined)return friezaOrigin(skill)
    if(susanoo)return {x:x+dir*size*.38,y:ground-altitude-size*.46}
    if(skill?.shape==='bang'||(fighter?.sheet==='Vegeta'&&skill?.shape==='beam')){
      const reach=hasPoses() ? .36 : fighter?.sheet==='Vegeta' ? .34 : .32
      return {x:x+dir*(size*reach+r),y:ground-size*(hasPoses() ? .42 : .49)}
    }
    if(hasPoses()&&skill?.shape==='nova')return {x:x+dir*size*.32,y:ground-size*.46}
    if(skill?.shape==='beam'&&(fighter?.sheet==='Rose'||fighter?.sheet==='Goku'||fighter?.sheet==='Cell')){
      return {x:x+dir*size*.30,y:ground-size*.46}
    }
    if(skill?.shape==='arrow')return {x,y:ground-size*1.15}
    if(skill?.shape==='spirit')return {x:clamp(x,r,W-r),y:ground-spiritHeight()-size*.98-r}
    return {x:clamp(x+dir*(size*.42+r),r,innerWidth-r),
      y:ground-altitude-size*(fighter ? .44:.29)-r*.41}
  }
  function drawBow(c:CanvasRenderingContext2D,skill:Skill,tx:number,ty:number){
    const m=chargingOrb(skill)
    const angle=Math.atan2(ty-m.y,tx-m.x)
    const time=motion.matches?0:now
    if(!susanoo)energyBow(c,x,ground,size,charge(),angle)
    projectile(c,skill,m.x,m.y,m.r,time,angle)
  }
  function chargingOrb(skill?:Skill){
    if(skill?.gogeta)return gogetaOrigin(skill,false)
    if(skill?.blade)return {...muzzle(0,skill),r:size*(.052+.1*charge())}
    if(skill?.frieza!==undefined)return friezaOrigin(skill)
    if(skill?.shape==='solar')return {...muzzle(0,skill),r:size*(.026+.032*charge())}
    if(skill?.shape==='bang'||(fighter?.sheet==='Vegeta'&&skill?.shape==='beam')){
      const r=size*(.068+.23*charge())
      return {...muzzle(r,skill),r}
    }
    if(!hasPoses()&&fighter?.sheet==='Rose'&&skill?.shape==='beam'){
      // The right-facing atlas mirrors the cupped hands behind the torso.
      return {x:x-dir*size*.134,y:ground-size*.312,r:size*(.042+.105*charge())}
    }
    const hand=skill?.shape==='beam'||skill?.shape==='nova'
    if(hand){
      const dx=hasPoses() ? (skill?.shape==='nova' ? -.20 : -.245)
        : fighter?.sheet==='Goku' ? -.15 : fighter?.sheet==='Vegeto' ? -.09 : .14
      return {x:x+dir*size*dx,y:ground-size*.30,r:size*(.058+.14*charge())}
    }
    const r=size*(.19+.49*charge())
    return {...muzzle(r,skill),r}
  }
  function launch(tx:number,ty:number,big:boolean){
    const skill=big?selectedSkill():fighter&&skillFor(fighter,'rapid',currentRow)
    const special=skill&&(skill.gogeta||skill.shape!=='ki')?skill:undefined
    // A held energy ball leaves from its last visible position.
    const held=skill?.gogeta?gogetaOrigin(skill,true):big&&(skill?.frieza!==undefined||action==='charge'&&skill?.shape==='bang')?chargingOrb(skill):null
    const r=skill?.blade ? size*(big ? .17+.14*charge() : .1)
      : skill?.frieza!==undefined ? held?.r??size*.046
      : skill?.shape==='solar' ? size
      : held?.r??(big?size*(.19+.49*charge()):size*(action==='burst' ? .096:.18)*(special?1.55:1))
    const {x:sx,y:sy}=held??(fighter?.sheet==='Vegeta'&&skill?.shape==='beam'
      ? muzzle(0,skill)
      : skill?.shape==='bang'?chargingOrb(skill):muzzle(r,skill))
    const duration=motion.matches?65:clamp(Math.hypot(tx-sx,ty-sy)*(action==='burst' ? .34:.55),special?240:140,540)
    if((frieza||gogeta)&&action==='cast')ty=sy
    canvas.dataset.skill=skill?.name??'Bom Vĩ Thú'
    shots.push({skill:special,color:skill?.color,beam:skill?.blade?.pattern==='ray'||skill?.shape==='death'||skill?.shape==='beam'||skill?.shape==='nova',x:sx,y:sy,tx,ty,r,big,start:now,duration})
  }
  function castTarget(){
    return {tx:dir>0?W:0,ty:ground-size*(hasPoses()&&fighter?.sheet==='Vegeta' ? .42 : fighter ? .46 : .38)}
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
    if(change||action==='burst'||e.button!==0||!e.isPrimary||press||!ready)return
    e.preventDefault()
    circle=circularGesture()
    hit.setPointerCapture(e.pointerId)
    const px=e.clientX,py=e.clientY-top
    altitude=0
    if(frieza)pressedHeight=lastRise
    press={id:e.pointerId,start:e.timeStamp,x:px,y:py,px,py,time:e.timeStamp,ox:x-px,oy:ground-(frieza?pressedHeight:altitude)-py}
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
    if(!(action==='charge'&&(frieza||gogeta||fighter?.sheet==='Goku'))&&action!=='spin'&&circle(px,py,e.timeStamp)){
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
      releaseHeight=spiritHeight()
      launch(p.px,p.py,true)
      enter('release',releaseHeight&&!motion.matches?700:420)
    }else{
      clicks=clicks.filter(t=>e.timeStamp-t<950)
      clicks.push(e.timeStamp)
      if(clicks.length>=3){
        clicks=[];volley=0
        if(susanoo)enter('burst',burstTime)
        else enter('angry',2600)
      }else{
        dir=x<W/2?1:-1
        rangedCast=!!fighter&&clicks.length===2
        enter('cast',bombEnd.at(-1)!)
      }
    }
    resume()
  },options)
  hit.addEventListener('click',e=>{if(e.detail===0&&!press)shoot()},options)
  hit.addEventListener('contextmenu',e=>{if(!fighter||e.button!==2)e.preventDefault()},options)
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
      if(now>=until)enter(action==='release'&&releaseHeight?'sit':'rest',850)
      return true
    }
    return false
  }
  function effects(){
    const spinning=action==='spin',burst=action==='burst'
    const active=flightHeight()>0||hovering()||airborne()||spiritHeight()>0||spinning||burst||shots.length||action==='charge'||action==='dizzy'||action==='angry'||action==='drag'||action==='throw'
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
      const firing=volley&&phase<85
      const frame=susanoo&&burst?9:hasPoses()?(burst?(firing?27:12):29):burst?(firing?10:9):13
      sprite(fx,frame,-size/2-recoil,-size/2)
      fx.restore()
    }
    const time=motion.matches?0:now-since
    if(spinning||action==='dizzy'){
      if(fighter){
        fx.save()
        fx.translate(x,ground-altitude)
        fx.rotate(.26*Math.sin(time*.014))
        fx.scale(dir,1)
        const hurt=ichigo&&time<350?(time<170?15:28):30
        sprite(fx,hasPoses()?(spinning?29:hurt):2,-size*.5,-size*.94)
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
        if(skill.shape!=='solar'){
          const close=Math.hypot(press.px-x,press.py-ground+size*.45)<size*1.2
          aimLabel(fx,skill.name,close?x+(x<W/2?1:-1)*size*1.65:press.px,press.py,top)
        }
      }else orb(fx,m.x,m.y,r,motion.matches?0:now)
      if(skill?.shape!=='solar'){
        fx.beginPath();fx.arc(press.px,press.py,13,0,2*Math.PI)
        fx.strokeStyle='#9433f0';fx.lineWidth=3;fx.stroke()
        fx.fillStyle='#ea4fa3';fx.fillRect(press.px-3,press.py-3,6,6)
      }
    }
    shots=shots.filter(s=>showShot(fx,s,now,motion.matches))
  }

  function layout(){
    const nav=bar?.getBoundingClientRect()
    const bottom=nav?.height?innerHeight-nav.top:0
    if(W&&airborne())startX*=innerWidth/W
    const ratio=W?x/W:lane ? .85:.28
    W=innerWidth
    size=petScale*Math.min(innerWidth<720?78:104,W/3,innerHeight/4)
    H=Math.ceil(Math.min(innerHeight-bottom,size*3.2))
    top=innerHeight-bottom-H
    ground=H-5-Math.round(size*.86*lane)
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
    if(frieza&&(value==='cast'||value==='rest'))pressedHeight=lastRise
    launched=false
    action=value
    since=now
    until=now+duration
    canvas.dataset.action=value
    if(value==='cast'||value==='charge')canvas.dataset.skill=selectedSkill()?.name??'Bom Vĩ Thú'
    else if(value!=='release')delete canvas.dataset.skill
    if(value==='burst')canvas.dataset.volley='0'
  }
  function chooseRun(){
    startX=x
    target=x<W/2?W-size*.55:size*.55
    target=clamp(target,size*.55,W-size*.55)
    dir=target>x?1:-1
    if(hasPoses()||susanoo)crossings++
    enter('run',Math.abs(target-x)*1000/(size*1.62))
  }
  function update(dt:number){
    if(interactions(dt))return
    if(action==='cast'){
      if(!launched&&now-since>=(fighter?1260:bombEnd[18])){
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
    if((requested||(!motion.matches&&!airborne()&&now>=nextCast))&&(fighter||bomb.naturalWidth)){
      rangedCast=!requested
      requested=false
      dir=x<W/2?1:-1
      enter('cast',bombEnd.at(-1)!)
      return
    }
    if(motion.matches){if(action!=='sit')enter('sit',900);return}
    if(action==='run'){
      const age=now-since
      const teleport=!frieza&&hasPoses()&&crossings%3===0
      if(teleport&&age<290)return
      if(teleport&&age<470&&Math.abs(target-x)>size*1.5){
        x=target-dir*size*.75
      }
      const step=dt*size*(airborne()||hasPoses()&&crossings%3===2 ? .0036 : .00162)
      if(Math.abs(target-x)>step){x+=dir*step;return}
      x=target
      if(Math.random()<.6){dir=x<W/2?1:-1;enter('leap',650)}
      else enter('sit',random(700,1600))
    }else if(now>=until){
      if(action==='leap')enter('sit',650)
      else chooseRun()
    }
  }
  // Shared fighter poses, keyed to the existing launch and hit windows.
  function fighterPose(age:number,leap:number,charging:boolean,firing:boolean){
    if(action==='run'){
      const remaining=Math.abs(target-x)/size
      if(frieza&&airborne())return age<155?8:remaining<.55?11:age<810?10:9
      if(!frieza&&crossings%3===0&&age<470)return age<290?24:25
      if(crossings%3===2)return age<155?8:remaining<.55?11:age<810?10:9
      return runCycle[Math.floor(age/85)%4]
    }
    if(action==='leap')return leap<.25?8:leap<.76?9:11
    if(gogeta&&action==='angry')return 27
    if(frieza&&action==='angry')return age<155?24:27
    if(ichigo&&action==='angry'){
      const beat=Math.floor(age/285)
      return age%285<155?3:[13,14,27,26][beat%4]
    }
    if(action==='angry')return age%285<155?12:27
    if(charging||firing){
      const skill=selectedSkill()
      if(skill?.gogeta)return firing&&skill.shape==='spirit'?23:gogetaCast(skill,size,dir,age/1260,firing).pose
      if(skill?.frieza!==undefined)return firing&&skill.shape==='spirit'?23:friezaCast(skill,size,dir).pose
      if(skill?.blade){
        if(skill.blade.slot===2)return charging?(age<300?20:21):(age<300?22:23)
        if(skill.blade.slot===1)return firing?27:age<460?12:age<900?25:26
        return firing?18:age<450?16:17
      }
      const shape=skill?.shape
      if(shape==='death')return 27
      if(shape==='solar')return charging?(age<210?20:21):(age<240?22:23)
      // The old palm slot covered both Vegeta attacks and Big Bang Attack Rosé.
      if(fighter?.sheet==='Vegeta'||shape==='bang')return 27
      if(shape==='spirit'){
        if(charging)return age<230?20:age<880?21:22
        return action==='release'&&age>480?11:23
      }
      if(firing)return 18
      // Big Bang Kamehameha holds both hands at the hip until release.
      return shape==='nova'||age<380?16:17
    }
    if(hovering())return [0,16,17,18,17,16][Math.floor(age/215)%6]
    if(frieza&&action==='rest')return 0
    if(action==='cast')return 19
    if(ichigo&&action==='rest'&&until-since>1000)return age<260?19:age<570?3:0
    if(action==='rest')return age<200?19:age<1050?31:11
    if(action==='press')return frieza||gogeta?lastFrame:ichigo?3:1
    return 0
  }
  function draw(){
    const age=now-since
    const casting=action==='cast'
    const f=casting?bombEnd.findIndex(end=>end>age):-1
    const leap=action==='leap'?Math.min(1,age/650):0
    const flying=action==='run'&&(frieza?airborne():susanoo?crossings%2===0:hasPoses()&&crossings%3===2)
    const lift=airborne()?0:flying?size*.86*Math.min(1,age/330,Math.abs(target-x)/size):Math.sin(leap*Math.PI)*size*.61
    const charging=fighter&&(action==='charge'||(casting&&!launched))
    const firing=action==='release'||(casting&&launched&&(frieza||gogeta||f<27))
    const palm=(charging||firing)&&fighter&&(fighter.sheet==='Vegeta'||selectedSkill()?.shape==='bang')
    const pose=palm?3:charging?(selectedSkill()?.shape==='spirit'?3:9):
      action==='charge'?9:action==='angry'?(age%285<150?10:9):
      firing?10:casting?(f<6?8:f<19?9:f<27?10:11):
      action==='run'?runCycle[Math.floor(age/105)%4]:
      action==='leap'?(leap<.27?12:leap<.78?13:14):
      action==='rest'?15:(!motion.matches&&Math.floor(age/125)%15===5?1:0)
    ctx.clearRect(0,0,W,H)
    effects()
    hit.hidden=false
    hit.style.width=hit.style.height=size*.82+'px'
    const rise=spiritHeight()+flightHeight()
    hit.style.transform='translate('+Math.round(x-size*.41)+'px,'+Math.round(top+ground-altitude-lift-rise-size*.85)+'px)'
    hit.style.cursor=action==='charge'?'crosshair':press?'grabbing':'grab'
    if(action==='drag'||action==='throw'||action==='spin'||action==='burst'||action==='dizzy')return
    ctx.save()
    ctx.translate(Math.round(x),Math.round(ground))
    ctx.scale(dir,1)
    ctx.fillStyle='rgba(27,30,69,.18)'
    ctx.beginPath();ctx.ellipse(0,0,Math.max(size*.08,size*.33-(lift+rise)*.18),size*.043,0,0,Math.PI*2);ctx.fill()
    if(!change&&!flying&&action==='run'&&dust.naturalWidth){
      const j=Math.floor(age/45)%36
      ctx.drawImage(dust,j%6*256,Math.floor(j/6)*128,256,128,-size*1.32,-size*.58,size*1.5,size*.75)
    }
    if(change){
      change.draw(ctx,size)
      ctx.restore()
      return
    }
    if(action==='angry'){ctx.shadowColor='#ff211b';ctx.shadowBlur=13}
    let frame=hasPoses()?fighterPose(age,leap,!!charging,firing):pose
    if(susanoo){
      if(flying||action==='leap')frame=Math.floor(age/155)%2?12:13
      if(charging||firing)frame=selectedSkill()?.shape==='arrow'?9:charging?8:10
    }
    lastFrame=frame
    lastRise=rise+lift
    if(rise>0){
      if(frieza&&casting&&!launched){
        const skill=selectedSkill()!,m=chargingOrb(skill)
        projectile(fx,skill,m.x,m.y,m.r,motion.matches?0:now,0)
      }
      ctx.restore()
      fx.save()
      fx.translate(x,ground-rise)
      fx.scale(dir,1)
      sprite(fx,frame,-size/2,-size*(hasPoses() ? .969 : .94))
      fx.restore()
      return
    }
    if(!frieza&&hasPoses()&&frame===24){
      ctx.globalAlpha=1-clamp((age-140)/150,0,1)
      ctx.fillStyle='#98edff'
      for(let j=0;j<10;j++)ctx.fillRect((j-5)*size*.07,-size*(.9-.2*Math.sin(j+age*.03)),2,size*.46)
    }
    sprite(ctx,frame,-size/2,-size*(hasPoses() ? .969 : .94)-lift)
    if(fighter&&casting&&!launched&&(!susanoo||rangedCast)){
      const skill=selectedSkill()!
      const m=chargingOrb(skill),r=m.r
      projectile(ctx,skill,(m.x-x)*dir,m.y-ground,r,motion.matches?0:now,0)
    }
    if(!fighter&&casting&&!launched&&bomb.naturalWidth&&f>=0){
      const scale=size/128
      ctx.drawImage(bomb,f%6*256,Math.floor(f/6)*128,256,128,size*.58-40*scale,-size*.4-64*scale,256*scale,128*scale)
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
    if(change){
      if(change.advance(motion.matches?2:dt/1000))change=undefined
    }else update(dt)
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
  document.addEventListener('visibilitychange',resume,options)
  window.addEventListener('pageshow',resume,options)
  window.addEventListener('focus',resume,options)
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
  if(susanoo){
    body.src='/assets/susanoo-poses.webp'
  }else if(fighter){
    let latest=0
    loadForm.current=row=>{
      const request=++latest
      void import('./home-rivals.js').then(async m=>{
        const atlas=await m.soloAtlas(fighter.team,fighter.sheet,row)
        if(controller.signal.aborted||request!==latest)return
        if(ready&&!motion.matches&&sprites instanceof HTMLCanvasElement){
          cancel()
          altitude=rotation=0
          enter('sit',1500)
          nextCast=Math.max(nextCast,now+1650)
          change=m.soloChange(fighter.sheet,row,sprites,atlas,()=>{sprites=atlas;currentRow=row})
        }else{
          change=undefined
          sprites=atlas
          currentRow=row
        }
        canvas.hidden=false
        ready=true
        resume()
      }).catch(()=>{if(!controller.signal.aborted&&request===latest&&!ready)canvas.hidden=true})
    }
  }else{
    body.src='/assets/kurama-motion.webp'
    bomb.src='/assets/kurama-bijudama.webp'
  }
  dust.src='/assets/kurama-footsteps.webp'
  return ()=>{
    loadForm.current=null
    controller.abort()
    observer.disconnect()
    cancelAnimationFrame(raf)
    body.onload=body.onerror=bomb.onload=bomb.onerror=null
  }
}
