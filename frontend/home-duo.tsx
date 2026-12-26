import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

type Mode = 'off' | 'roam' | 'fight'
const change = 'lumi-duo-change'
const reduced = '(prefers-reduced-motion: reduce)'
function useMode(user: number) {
  const key = 'lumi.duo.' + user
  const read = (): Mode => {
    try {
      const saved = localStorage.getItem(key)
      if (saved === 'off' || saved === 'roam' || saved === 'fight') return saved
    } catch { /* Storage may be disabled. */ }
    return matchMedia(reduced).matches ? 'off' : 'fight'
  }
  const [mode,set] = useState(read)
  useEffect(() => {
    const media = matchMedia(reduced)
    const refresh = () => set(read())
    const update = (e: Event) => {
      const detail = (e as CustomEvent<{key:string, mode:Mode}>).detail
      if (detail.key === key) set(detail.mode)
    }
    window.addEventListener(change,update)
    media.addEventListener('change',refresh)
    return () => {
      window.removeEventListener(change,update)
      media.removeEventListener('change',refresh)
    }
  },[key])
  function save(mode:Mode) {
    try { localStorage.setItem(key,mode) } catch { /* Use current session. */ }
    window.dispatchEvent(new CustomEvent(change,{detail:{key,mode}}))
  }
  return {mode,save}
}

export function DuoSettings({user,close}:{user:number, close:()=>void}) {
  const {mode,save} = useMode(user)
  return <>
    <button type="button" role="switch" aria-checked={mode!=='off'} onClick={()=>save(mode==='off'?'roam':'off')}>
      Goku, Vegeta, Vegeto và Black Goku <span aria-hidden="true"/>
    </button>
    {mode!=='off' && <button type="button" role="switch" aria-checked={mode==='fight'} onClick={()=>save(mode==='fight'?'roam':'fight')}>
      Tự động chiến đấu <span aria-hidden="true"/>
    </button>}
    {mode==='fight' && <button type="button" onClick={()=>{close();window.dispatchEvent(new Event('lumi-duel'))}}>⚡ Đấu ngay</button>}
  </>
}

export function HomeDuo({user}:{user:number}) {
  const {mode} = useMode(user)
  const layer = useRef<HTMLDivElement>(null)
  useEffect(()=>{
    if (mode!=='off' && layer.current) return animate(layer.current,mode==='fight')
  },[mode])
  if (mode==='off') return null
  return createPortal(<div ref={layer} className="home-duo" aria-hidden="true">
    <canvas width="96" height="96"/><canvas width="96" height="96"/><canvas width="320" height="160"/>
  </div>,document.body)
}

const delays: number[][] = [[150,90,70,50,50,80,40,70,60,90,60,50,80,50,90,70,60,120,70,70,70,70,70,70,80,80,80,80,80,80,80,80,80,50,50,50,50,50,50,50,70,70,70,70,70,70,70,70,70,70,70,70,70,120,60,60,60,60,60,90],[150,90,70,60,50,80,60,100,50,50,90,60,110,80,60,90,60,120,70,70,70,70,70,70,80,80,80,80,80,80,80,80,80,50,50,50,50,50,50,50,70,70,70,70,70,70,70,70,70,70,70,70,70,120,60,60,60,60,60,90],[150,90,70,50,50,100,50,80,70,80,60,100,50,80,60,60,110,60,70,70,70,70,70,70,80,80,80,80,80,80,80,80,80,50,50,50,50,50,50,50,70,70,70,70,70,70,70,70,70,70,70,70,70,120,60,60,60,60,60,90],[150,90,70,50,50,60,60,90,70,60,90,100,40,80,60,60,80,120,70,70,70,70,70,70,80,80,80,80,80,80,80,80,80,50,50,50,50,50,50,50,70,70,70,70,70,70,70,70,70,70,70,70,70,120,60,60,60,60,60,90]]
const clamp = (v:number,lo:number,hi:number)=>Math.max(lo,Math.min(v,hi))
const random = (lo:number,hi:number)=>lo+Math.random()*(hi-lo)
const interactive = 'a,button,summary,input,select,textarea,dialog,label,[role=button],[data-action],[contenteditable=true]'
async function image(name:string) {
  const img = new Image()
  img.src='/assets/duo-'+name+'.webp'
  await img.decode()
  return img
}

function animate(root:HTMLDivElement,fights:boolean) {
  const [left,right,stage] = Array.from(root.querySelectorAll('canvas'))
  const ctx = stage.getContext('2d')!
  ctx.imageSmoothingEnabled=false
  const events = new AbortController()
  const options = {signal:events.signal}
  // Keep the extra pair lazy and share the portal's lifetime and preferences.
  void import('./home-rivals.js')
    .then(({mountRivals}) => mountRivals(root,fights,events.signal,overControl))
    .catch(error => { if (!events.signal.aborted) console.warn('Không tải được Vegeto và Black Goku',error) })
  let width=0, height=0, size=0, arena=0, top=0, bottom=0, edge=0, center=0, floor=0
  let now=0, last=0, timer=0, ready=false, busy=false, due=random(15000,30000)
  let phase:'free'|'meet'|'duel'|'rest'='free'
  let form=0, frame=0, next=0, round=0, loser=0, until=0
  let sheets:HTMLImageElement[]=[]
  let tracks:number[]=[]
  const hp=[100,100]
  const pets=[left,right].map((canvas,i)=>({
    canvas, g:canvas.getContext('2d')!, x:0,y:0,tx:0,ty:0,face:i?-1:1,
    stop:0,flash:0,form:0,action:0,held:false,tap:-1000
  }))
  type Pet = typeof pets[number]
  let images:HTMLImageElement[]=[]
  function measure(){
    const content=document.getElementById('main-content')?.getBoundingClientRect()
    width=innerWidth; height=innerHeight
    edge=clamp(content?.left||0,0,Math.max(0,width-280))
    top=Math.min(height*.4,Math.max(68,document.querySelector('.topbar,.ph-head')?.getBoundingClientRect().bottom||0))
    bottom=height-(width<720?84:28)
    size=Math.min(width<720?75:102,(width-edge)/3,Math.max(40,(bottom-top)/2))
    arena=Math.min(358,width-edge-8,(bottom-top)*2)
    root.hidden=arena<176
    center=clamp(center||edge+(width-edge)/2,edge+arena/2,width-arena/2)
    floor=clamp(floor||bottom,top+arena/2,bottom)
    stage.style.width=arena+'px'
    for(const p of pets){
      p.canvas.style.width=size+'px'
      p.x=clamp(p.x,edge+size/2,width-size/2)
      p.y=clamp(p.y,top+size,bottom)
      p.tx=clamp(p.tx,edge+size/2,width-size/2)
      p.ty=clamp(p.ty,top+size,bottom)
    }
    if(phase==='meet'||phase==='duel') {
      placeArena()
      align()
    }
    tracks=Array.from(document.querySelectorAll('#main-content :is(section,article,.tile,.tp-hero,.wh-hero)'))
      .map(el=>el.getBoundingClientRect().top).filter(y=>y>=top+size && y<=bottom)
  }
  // Sample both fighters and the beam before choosing a place to land.
  function placeArena(){
    let best=Infinity
    for(let i=0;i<12;i++){
      const x=random(edge+arena/2,width-arena/2)
      const y=random(top+arena/2,bottom)
      let score=0
      for(const offset of [-.3,0,.3]){
        for(const level of [.13,.24]) {
          const node=document.elementFromPoint(x+offset*arena,y-level*arena)
          if(node?.closest(interactive))score+=5
          else if(node?.closest('h1,h2,h3,p,li,small,strong,td,span'))score++
        }
      }
      if(score<best){center=x;floor=y;best=score}
      if(best===0)break
    }
  }
  function align(){
    pets.forEach((p,i)=>{
      p.tx=center+(i?1:-1)*arena*.30
      p.ty=floor-arena*.05
      p.stop=0
    })
  }
  function overControl(x:number,y:number){
    return !!document.elementFromPoint(x,y)?.closest(interactive)
  }
  function wander(p:Pet){
    p.tx=random(edge+size/2,width-size/2)
    p.ty=Math.random()<.5 ? p.y : tracks.length && Math.random()<.65 ?
      tracks[Math.floor(Math.random()*tracks.length)] : random(top+size,bottom)
    p.stop=now+random(600,2300)
  }
  function move(p:Pet,dt:number){
    if(p.held || now<p.stop || now<p.action) return false
    const dx=p.tx-p.x,dy=p.ty-p.y,dist=Math.hypot(dx,dy)
    if(dist<2){
      if(phase==='free') wander(p)
      return false
    }
    const step=Math.min(1,dt*(phase==='meet'?.43:Math.abs(dy)>12?.19:.095)/dist)
    if(Math.abs(dx)>1)p.face=Math.sign(dx)
    p.x+=dx*step;p.y+=dy*step
    return true
  }
  // Pause movement and damage until the burst has settled. During a duel
  // the stage keeps the HP bars while the individual canvases change form.
  let morph:{start:number,target:number,resume:'free'|'duel'}|null=null
  function transform(target:number,resume:'free'|'duel'){
    morph={start:now,target,resume}
    pets.forEach((p,i)=>{
      p.action=0
      p.tap=-1000
      p.canvas.hidden=false
      if(resume==='duel')p.face=i?-1:1
    })
  }
  function drawAura(g:CanvasRenderingContext2D,t:number,color:string){
    const charge=Math.min(1,t/620),burst=Math.max(0,(t-620)/500)
    g.save()
    const glow=g.createRadialGradient(0,0,8,0,0,58)
    glow.addColorStop(0,color+'33')
    glow.addColorStop(.56,color+'aa')
    glow.addColorStop(1,color+'00')
    g.globalAlpha=charge*(1-burst)
    g.fillStyle=glow
    g.fillRect(-60,-60,120,120)
    g.globalAlpha=1-burst
    if(t<620){
      for(let i=0;i<16;i++){
        const a=i*2.4+t*.004,r=96*(.15+.55*((i/16+1-charge)%1))
        g.fillStyle=i%2?color:'white'
        g.fillRect(Math.cos(a)*r,Math.sin(a)*r,3,3)
      }
    }else{
      g.strokeStyle=color
      g.lineWidth=4
      g.beginPath()
      g.ellipse(0,23,19+71*burst,6+20*burst,0,0,Math.PI*2)
      g.stroke()
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6,r=48+32*burst
        g.beginPath()
        g.moveTo(29*Math.cos(a),29*Math.sin(a))
        g.lineTo(r*Math.cos(a),r*Math.sin(a))
        g.stroke()
        g.fillStyle=i%2?'white':color
        g.fillRect(Math.cos(a+.2)*r,Math.sin(a+.2)*r,4,4)
      }
    }
    g.restore()
  }
  function paintTransform(){
    if(!morph)return
    const {start,target,resume}=morph
    const elapsed=now-start
    if(resume==='duel'){
      stage.style.transform='translate('+Math.round(center-arena/2)+'px,'+Math.round(floor-arena/2)+'px)'
      ctx.clearRect(0,0,320,160)
      paintHealth()
      pets.forEach(p=>{p.x=p.tx;p.y=p.ty})
    }
    if(elapsed>=620&&pets[0].form!==target){
      form=target
      for(const p of pets){p.form=target;p.flash=now+520}
    }
    for(const [i,p] of pets.entries())paint(p,i,false)
    if(elapsed<1120)return
    morph=null
    if(resume==='duel'){
      left.hidden=right.hidden=true
      frame=0;next=now
      fight()
    }else{
      pets.forEach(wander)
    }
  }
  function paint(p:Pet,i:number,moving:boolean){
    const {canvas,g}=p
    const down=phase==='rest'&&loser===i
    const flying=moving && (Math.abs(p.ty-p.y)>10||phase==='meet')
    const running=moving&&!flying
    const t=morph?now-morph.start:0
    const col=morph?(t<220?0:t<620?5:t<930?6:0):down?3:p.action>now?1:flying?4:0
    const shake=morph&&t<620?Math.sin(t*.081)*size*.019:0
    const bob=morph?size*(t<620?.07*Math.sin(Math.PI*t/620):-.14*Math.sin(Math.PI*(t-620)/500)):down?0:Math.sin(now/(running?55:310))*2
    const side=morph?192:96
    if(canvas.width!==side)canvas.width=canvas.height=side
    const display=size*side/96
    canvas.style.width=display+'px'
    canvas.style.transform='translate('+Math.round(p.x-display/2+shake)+'px,'+Math.round(p.y-size/2-display/2+bob)+'px)'
    canvas.style.opacity=overControl(p.x,p.y-size*.5)?'.24':'1'
    g.clearRect(0,0,side,side)
    g.save()
    g.imageSmoothingEnabled=false
    g.translate(side/2,side/2)
    const color=['#ffcf17','#ff9827','#fa324b',i?'#a9e7ff':'#b051ff'][p.form]
    if(morph)drawAura(g,t,color)
    if(p.face!==(i?-1:1))g.scale(-1,1)
    if(down){g.translate(0,18);g.rotate(i?1.25:-1.25)}
    if(p.flash>now){
      g.shadowColor=color
      g.shadowBlur=14
    }
    const step=running?Math.floor(now/110)%4:col
    g.drawImage(images[i+(running?2:0)],step*96,p.form*96,96,96,-48,-48,96,96)
    g.restore()
  }
  async function challenge(){
    if(!fights||busy||phase!=='free'||pets.some(p=>p.held))return
    busy=true
    const id=pets[0].form
    try{
      const pair=await Promise.all([image(String(id*2)),image(String(id*2+1))])
      if(events.signal.aborted||pets.some(p=>p.held))return
      sheets=pair;form=id;round=0;phase='meet'
      hp.fill(100)
      placeArena()
      for(const p of pets){p.form=form;p.flash=now+650}
      align()
    }catch{due=now+30000}finally{busy=false}
  }
  function paintHealth(){
    hp.forEach((value,i)=>{
      const x=i?218:22
      ctx.fillStyle='#15243fbc'
      ctx.fillRect(x,7,80,7)
      ctx.fillStyle=i?'#ffb733':'#ba99ff'
      ctx.fillRect(x+1,8,Math.round(value*.78),5)
    })
  }
  function fight(){
    if(now<next)return
    if(frame===60){
      round++
      if(round===3){
        phase='rest';loser=hp[0]<hp[1]?0:1;until=now+random(5000,10000)
        stage.hidden=true;sheets=[]
        pets.forEach((p,i)=>{p.form=form;p.canvas.hidden=false;p.face=i?-1:1;p.x=p.tx;p.y=p.ty})
        return
      }
      const id=(form+1)%4
      const saved=sheets
      next=Infinity
      Promise.all([image(String(id*2)),image(String(id*2+1))]).then(pair=>{
        if(events.signal.aborted)return
        sheets=pair;transform(id,'duel')
      }).catch(()=>{sheets=saved}).finally(()=>{if(!morph){frame=0;next=now}})
      return
    }
    const t=frame%30
    stage.style.transform='translate('+Math.round(center-arena/2)+'px,'+Math.round(floor-arena/2)+'px)'
    ctx.clearRect(0,0,320,160)
    ctx.drawImage(sheets[Math.floor(frame/30)],t%6*320,Math.floor(t/6)*160,320,160,0,0,320,160)
    // Damage belongs to this cosmetic match only.
    if(frame===8||frame===14||frame===53){
      const target=frame===8?1:frame===14?0:Math.random()<.5?0:1
      hp[target]=Math.max(1,hp[target]-Math.round(random(9,16)))
      if(round===2&&frame===53)hp[hp[0]<hp[1]?0:1]=0
    }
    paintHealth()
    next=Math.max(now-36,next)+delays[form][frame++]
    stage.dataset.form=String(form)
    stage.dataset.frame=String(frame)
  }
  function tick(time:number){
    timer=requestAnimationFrame(tick)
    if(time-last<(phase==='duel'?15:1000/24))return
    const dt=Math.min(85,time-last);last=time
    const covered=!!document.querySelector('dialog[open],[aria-modal=true]:not([hidden])')
    root.style.visibility=covered?'hidden':'visible'
    if(covered||root.hidden||!ready)return
    now+=dt
    if(morph){paintTransform();return}
    if(phase==='free'&&now>=due)void challenge()
    if(phase==='rest'&&now>=until){
      phase='free';due=now+random(15000,30000)
      transform((form+1)%4,'free')
      paintTransform();return
    }
    if(phase==='duel'){fight();return}
    for(const [i,p] of pets.entries())paint(p,i,phase!=='rest'&&move(p,dt))
    if(phase==='meet'&&pets.every(p=>Math.hypot(p.tx-p.x,p.ty-p.y)<2)){
      phase='duel';frame=0;next=now
      left.hidden=right.hidden=true;stage.hidden=false;fight()
    }
  }
  let drag: {p:Pet,id:number,x:number,y:number,moved:boolean}|undefined
  function release(){
    if(!drag)return
    const p=drag.p
    p.held=false;p.stop=now+1500;p.tx=p.x;p.ty=p.y
    drag=undefined
  }
  document.addEventListener('pointerdown',e=>{
    if(!ready||morph||phase!=='free'||busy||drag||!e.isPrimary||e.button!==0||overControl(e.clientX,e.clientY))return
    const p=pets.find(p=>Math.hypot(p.x-e.clientX,p.y-size/2-e.clientY)<size*.4)
    if(!p||root.style.visibility==='hidden')return
    p.held=true;drag={p,id:e.pointerId,x:e.clientX,y:e.clientY,moved:false}
  },options)
  document.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return
    if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5)return
    drag.moved=true
    drag.p.x=clamp(e.clientX,edge+size/2,width-size/2)
    drag.p.y=clamp(e.clientY+size/2,top+size,bottom)
  },options)
  document.addEventListener('pointerup',e=>{
    if(!drag||e.pointerId!==drag.id)return
    const {p,moved}=drag
    if(!moved){
      if(now-p.tap<350)transform((p.form+1)%4,'free')
      else {p.action=now+260;p.tap=now}
    }
    release()
  },options)
  window.addEventListener('pointercancel',release,options)
  window.addEventListener('blur',release,options)
  window.addEventListener('lumi-duel',()=>{due=now},options)
  window.addEventListener('resize',measure,options)
  document.addEventListener('scroll',measure,{...options,capture:true,passive:true})
  const observer=new ResizeObserver(measure)
  const main=document.getElementById('main-content')
  if(main)observer.observe(main)
  function visibility(){
    cancelAnimationFrame(timer);last=performance.now()
    if(!document.hidden&&ready)timer=requestAnimationFrame(tick)
  }
  document.addEventListener('visibilitychange',visibility,options)
  stage.hidden=true
  measure()
  pets.forEach((p,i)=>{
    p.x=i?width-size*.7:edge+size*.7;p.y=bottom
    p.tx=edge+(width-edge)*(i?.65:.35);p.ty=bottom
  })
  Promise.all(['Vegeta','Goku','run-v','run-g'].map(image)).then(result=>{
    if(events.signal.aborted)return
    images=result;ready=true;visibility()
  }).catch(()=>{root.hidden=true})
  return ()=>{events.abort();observer.disconnect();cancelAnimationFrame(timer)}
}
