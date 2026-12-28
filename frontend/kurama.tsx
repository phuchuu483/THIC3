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

export function Kurama({user,phone}:{user:number;phone:boolean}){
  const {visible}=useKurama(user)
  const ref=useRef<HTMLCanvasElement>(null)
  useEffect(()=>{
    if(visible&&ref.current)return mountFox(ref.current)
  },[visible,phone])
  return visible?createPortal(<canvas ref={ref} className="kurama-pet" aria-hidden="true"/>,document.body):null
}

const clamp=(x:number,min:number,max:number)=>Math.max(min,Math.min(max,x))
const random=(min:number,max:number)=>min+Math.random()*(max-min)
const bombFrames=Array.from({length:36},(_,i)=>i<14?90:i<19?70:i<27?40:i===27?140:60)
const bombEnd=bombFrames.reduce<number[]>((a,ms)=>{a.push((a.at(-1)??0)+ms);return a},[])
const runCycle=[4,5,6,7]
type Action='sit'|'run'|'leap'|'cast'|'rest'

function mountFox(canvas:HTMLCanvasElement){
  const ctx=canvas.getContext('2d')!
  const controller=new AbortController()
  const options={signal:controller.signal}
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  const main=document.getElementById('main-content')
  const bar=document.querySelector('.ph-nav')
  const sprites=new Image(),bomb=new Image(),dust=new Image()
  let W=0,H=0,size=0,ground=0,x=0,target=0,dir=1
  let now=0,since=0,until=850,nextCast=5500,prev=0,raf=0
  let action:Action='sit',requested=false,ready=false

  function layout(){
    const edge=clamp(main?.getBoundingClientRect().left??0,0,Math.max(0,innerWidth-260))
    const nav=bar?.getBoundingClientRect()
    const bottom=nav?.height?innerHeight-nav.top:0
    const ratio=W?x/W:.23
    W=Math.floor(innerWidth-edge)
    size=Math.min(innerWidth<720?78:104,W/3,innerHeight/4)
    H=Math.ceil(Math.min(innerHeight-bottom,size*3.2))
    // Keep the existing pair's lane free when it is enabled.
    ground=H-5-(document.querySelector('.home-duo')?Math.round(size*.82):0)
    x=clamp(ratio*W,size*.55,W-size*.55)
    target=clamp(target,size*.55,W-size*.55)
    const scale=Math.min(devicePixelRatio||1,1.5)
    canvas.width=Math.round(W*scale)
    canvas.height=Math.round(H*scale)
    Object.assign(canvas.style,{left:edge+'px',bottom:bottom+'px',width:W+'px',height:H+'px'})
    ctx.setTransform(scale,0,0,scale,0,0)
    ctx.imageSmoothingEnabled=false
    if(action==='cast')dir=x<W/2?1:-1
  }
  function enter(value:Action,duration:number){
    action=value
    since=now
    until=now+duration
    canvas.dataset.action=value
  }
  function chooseRun(){
    target=x<W/2?random(.62,.85)*W:random(.12,.38)*W
    target=clamp(target,size*.55,W-size*.55)
    dir=target>x?1:-1
    enter('run',Math.abs(target-x)*1000/(size*1.62))
  }
  function update(dt:number){
    if(action==='cast'){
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
    if((requested||(!motion.matches&&now>=nextCast))&&bomb.naturalWidth){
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
    const pose=casting?(f<6?8:f<19?9:f<27?10:11):
      action==='run'?runCycle[Math.floor(age/105)%4]:
      action==='leap'?(leap<.27?12:leap<.78?13:14):
      action==='rest'?15:(!motion.matches&&Math.floor(age/125)%15===5?1:0)
    ctx.clearRect(0,0,W,H)
    ctx.save()
    ctx.translate(Math.round(x),Math.round(ground))
    ctx.scale(dir,1)
    ctx.fillStyle='rgba(27,30,69,.18)'
    ctx.beginPath();ctx.ellipse(0,0,size*.33-lift*.18,size*.043,0,0,Math.PI*2);ctx.fill()
    if(action==='run'&&dust.naturalWidth){
      const j=Math.floor(age/45)%36
      ctx.drawImage(dust,j%6*256,Math.floor(j/6)*128,256,128,-size*1.32,-size*.58,size*1.5,size*.75)
    }
    ctx.drawImage(sprites,pose%4*128,Math.floor(pose/4)*128,128,128,-size/2,-size*.94-lift,size,size)
    if(casting&&f>=0){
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
    const dt=Math.min(65,t-prev);prev=t
    if(document.querySelector('dialog[open],[aria-modal=true]:not([hidden])'))return
    now+=dt
    update(dt)
    draw()
    if(motion.matches&&!requested&&action==='sit')cancelAnimationFrame(raf)
  }
  function resume(){
    cancelAnimationFrame(raf)
    prev=performance.now()
    if(ready&&!document.hidden)raf=requestAnimationFrame(tick)
  }
  function shoot(){
    if(action==='cast')return
    requested=true
    resume()
  }
  document.addEventListener('click',e=>{
    if(!ready||e.defaultPrevented||!(e.target instanceof Element)||
       e.target.closest('a,button,input,select,textarea,label,summary,dialog,[role=button],[data-action],[contenteditable=true]'))return
    const box=canvas.getBoundingClientRect()
    if(Math.hypot(e.clientX-box.left-x,e.clientY-box.top-ground+size*.45)<size*.44)shoot()
  },options)
  window.addEventListener(fire,shoot,options)
  document.addEventListener('visibilitychange',resume,options)
  motion.addEventListener('change',()=>{enter('sit',900);requested=false;resume()},options)
  const resize=()=>{layout();resume()}
  const observer=new ResizeObserver(resize)
  if(main)observer.observe(main)
  if(bar)observer.observe(bar)
  window.addEventListener('resize',resize,options)
  window.addEventListener('lumi-duo-change',()=>queueMicrotask(()=>{if(!controller.signal.aborted)resize()}),options)
  layout()
  sprites.onload=()=>{ready=true;resume()}
  sprites.onerror=()=>{canvas.hidden=true}
  bomb.onload=resume
  bomb.onerror=()=>{requested=false}
  sprites.src='/assets/kurama-motion.webp'
  bomb.src='/assets/kurama-bijudama.webp'
  dust.src='/assets/kurama-footsteps.webp'
  return ()=>{
    controller.abort()
    observer.disconnect()
    cancelAnimationFrame(raf)
    sprites.onload=sprites.onerror=bomb.onload=bomb.onerror=null
  }
}
