import {useEffect,useRef} from 'react'
import {createPortal} from 'react-dom'
import type {Fighter} from '../pixel-pets.mjs'
import {formIndex,yokaiSkill} from './yokaiSkills'
import {fencingTime,sparks,striker,swordBeat} from './yokai-swords'
import {actor,castPose,castEnd,impactAt,releaseAt,loadArt,morph,scaleFor,technique,unit} from './yokai'

type Member={fighter:Fighter;lane:number;row:number;unlocked:boolean;cycle:()=>boolean}
type Props={cast:Member[];reduced:boolean}
type Point={x:number;y:number}
type Shot={start:number;slot:number;target:Point;hit:boolean}
type Press={id:number;start:number;from:Point;aim:Point;drag:boolean;dx:number;dy:number}
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x))

export function YokaiStage(props:Props){
 const root=useRef<HTMLDivElement>(null),latest=useRef(props)
 latest.current=props
 useEffect(()=>{
  const node=root.current!,canvas=node.querySelector('canvas')!,c=canvas.getContext('2d')!
  const abort=new AbortController(),options={signal:abort.signal}
  const {cast,reduced}=latest.current,pair=cast.length===2
  let W=0,H=0,S=0,raf=0,clock=0,last=0,next=2200,beat=-1,round=0,leader=0
  let fencing=-1
  const swords=new Image()
  if(pair)swords.src='/assets/duo-yokai-swords.webp'
  const pets=cast.map(({fighter,lane,row},i)=>({
   sheet:fighter.sheet,button:node.querySelectorAll('button')[i],art:[] as HTMLImageElement[],
   x:0,y:0,dir:lane?-1:1,lane,row,saved:row,to:row,change:-2000,hit:-2000,hp:100,
   press:null as Press|null,shot:null as Shot|null,tap:-1000,running:false,slot:0,step:0
  }))
  type Pet=typeof pets[number]
  const form=(p:Pet)=>formIndex(p.sheet,p.row)
  const size=(p:Pet)=>S*scaleFor(form(p))
  function layout(){
   const old=W
   W=innerWidth
   const nav=document.querySelector('.ph-nav')?.getBoundingClientRect()
   H=nav?.height&&nav.top>0?nav.top:innerHeight
   S=Math.min(W<720?78:104,W/(pair?4.7:3),H/3)
   const dpr=Math.min(devicePixelRatio||1,1.5)
   canvas.width=W*dpr;canvas.height=H*dpr
   canvas.style.width=W+'px';canvas.style.height=H+'px'
   c.setTransform(dpr,0,0,dpr,0,0)
   for(const p of pets){
    delete p.button.dataset.form
    p.x=old?p.x*W/old:W*(p.lane? .76:.24)
    p.y=H-6-(pair?0:p.lane*S*.9)
   }
  }
  function change(p:Pet,to:number){
   if(p.to===to)return
   p.shot=null;delete p.button.dataset.skill;p.tap=-1000;p.change=clock;p.to=to;p.running=false
   if(reduced){p.row=to;p.change=-2000}
  }
  function pause(){
   fencing=-1;beat=-1;round=0;next=clock+5400
   for(const p of pets){p.running=false;p.hp=100}
  }
  function fire(p:Pet,slot:number,aim?:Point,held=false){
   const other=pets.find(q=>q!==p)
   const target=aim??(other?{x:other.x,y:other.y-size(other)*.42}:{x:p.x<W/2?W-S*.55:S*.55,y:p.y-S*.52})
   p.dir=target.x>=p.x?1:-1
   p.shot={slot,start:clock-(held?releaseAt-75:0),target,hit:false}
   p.button.dataset.skill=yokaiSkill(p.sheet,p.row,slot).name
  }
  function tap(p:Pet){
   const double=clock-p.tap<365
   p.tap=double?-1000:clock
   fire(p,double?1:0)
  }
  pets.forEach((p,i)=>{
   const b=p.button
   b.addEventListener('contextmenu',e=>{
    e.preventDefault()
    if(!latest.current.cast[i].unlocked||p.press||clock-p.change<1000)return
    pause()
    if(p.row===p.saved)latest.current.cast[i].cycle()
    else change(p,p.saved)
   },options)
   b.addEventListener('pointerdown',e=>{
    if(e.button!==0||!e.isPrimary||clock-p.change<1000)return
    e.preventDefault();pause();b.setPointerCapture(e.pointerId)
    const from={x:e.clientX,y:e.clientY}
    p.shot=null;delete b.dataset.skill
    p.press={id:e.pointerId,start:e.timeStamp,from,aim:from,drag:false,dx:p.x-from.x,dy:p.y-from.y}
   },options)
   b.addEventListener('pointermove',e=>{
    const a=p.press
    if(!a||a.id!==e.pointerId)return
    a.aim={x:e.clientX,y:e.clientY}
    if(e.timeStamp-a.start<340&&Math.hypot(e.clientX-a.from.x,e.clientY-a.from.y)>8)a.drag=true
    if(a.drag){
     p.x=e.clientX+a.dx;p.y=clamp(e.clientY+a.dy,size(p),H-6)
    }else if(Math.abs(e.clientX-p.x)>S*.24)p.dir=e.clientX>p.x?1:-1
   },options)
   b.addEventListener('pointerup',e=>{
    const a=p.press
    if(!a||a.id!==e.pointerId)return
    p.press=null
    if(a.drag)return
    if(e.timeStamp-a.start>=340){
     p.tap=-1000
     fire(p,2,Math.hypot(e.clientX-p.x,e.clientY-p.y+size(p)*.45)<S*.55?undefined:{x:e.clientX,y:e.clientY},true)
    }else tap(p)
   },options)
   b.addEventListener('lostpointercapture',()=>{p.press=null},options)
   b.addEventListener('click',e=>{if(!e.detail){pause();tap(p)}},options)
  })
  function duel(){
   if(!pair||pets.some(p=>p.press))return
   for(const p of pets){p.shot=null;p.hp=100}
   fencing=-1;next=clock;beat=-1;round=0
  }
  window.addEventListener('lumi-duel',duel,options)
  window.addEventListener('resize',layout,options)
  const observer=new ResizeObserver(layout)
  const bar=document.querySelector('.ph-nav')
  if(bar)observer.observe(bar)
  function move(p:Pet,dest:number,dt:number){
   const dist=dest-p.x
   if(Math.abs(dist)<2)return false
   p.dir=Math.sign(dist);p.running=true
   const step=Math.min(Math.abs(dist),dt*S*(form(p)===1? .0034:.0023))
   p.x+=p.dir*step;p.step+=step/(S*.24)
   return true
  }
  function update(dt:number){
   for(const [i,p] of pets.entries()){
    p.running=false
    const state=latest.current.cast[i]
    if(p.saved!==state.row||(!state.unlocked&&p.to)){
     pause();p.saved=state.row;change(p,p.saved)
    }
    if(clock-p.change>=500)p.row=p.to
    if(!p.press&&!p.shot)p.y=Math.min(H-6-(pair?0:p.lane*S*.9),p.y+dt*.85)
    const shot=p.shot
    if(shot){
     const elapsed=clock-shot.start
     if(pair&&!shot.hit&&elapsed>=impactAt(form(p),shot.slot)){
      shot.hit=true
      const other=pets[1-i]
      if(Math.abs(shot.target.x-other.x)<size(other)*.56&&Math.abs(shot.target.y-other.y+size(other)*.42)<size(other)*.56){
       other.hit=clock
       if(beat>=0){
        const damage=shot.slot===2?22:13
        other.hp=round&&beat===6?0:Math.max(1,other.hp-damage)
       }
      }
     }
     if(elapsed>castEnd){p.shot=null;delete p.button.dataset.skill}
    }
   }
   if(reduced||pets.some(p=>p.press||clock-p.change<1000))return
   if(!pair){
    const p=pets[0]
    if(clock<next||p.shot)return
    const edge=size(p)*.52
    if(!move(p,p.dir>0?W-edge:edge,dt)){
     p.dir*=-1;fire(p,p.slot++%3);next=clock+3900
    }
    return
   }
   if(clock<next)return
   fencing=-1
   if(beat<0){
    const left=pets[0].x<=pets[1].x?0:1
    const gap=Math.min(W*.29,(size(pets[0])+size(pets[1]))*.28)
    const moving=pets.map((p,i)=>move(p,clamp(W/2+(left===i?-gap:gap),size(p)*.49,W-size(p)*.49),dt))
    if(moving.some(Boolean))return
    pets[left].dir=1;pets[1-left].dir=-1
    beat=0
    if(pets.every(q=>!q.row)&&swords.naturalWidth){
     fencing=clock;next=clock+fencingTime
     return
    }
   }
   if(beat===6){
    for(const [i,p] of pets.entries()){
     const unlock=latest.current.cast[i].unlocked
     if(unlock)change(p,round?p.saved:1-p.row)
     if(round){p.hp=100;p.hit=-2000}
    }
    if(round)leader=1-leader
    next=clock+(round?5200:1200)
    round=1-round;beat=-1
    return
   }
   const p=pets[(beat+leader)%2]
   fire(p,Math.floor(beat/2))
   beat++;next=clock+(beat===6?2050:1430)
  }
  function paintSwords(){
   const age=clock-fencing
   const first=striker(age,leader)
   const defender=pets[1-first],attacker=pets[first]
   const move=swordBeat(age,leader,defender.sheet==='Sesshomaru')
   for(const p of [defender,attacker]){
    const attacking=p===attacker
    const frame=(p.sheet==='Sesshomaru'?8:0)+(attacking?move.attacker:move.defender)
    const x=p.x+p.dir*S*move.close*(attacking? .7:.3)
    const y=p.y-(attacking?move.jump*S:0)
    actor(c,swords,frame,x,y,S,p.dir)
    p.button.dataset.frame=String(32+frame%8)
    p.button.style.transform='translate('+(x-S*.44)+'px,'+(y-S*.91)+'px)'
    c.fillStyle='#4be6a1';c.fillRect(x-S*.4,y-S-5,S*.8,5)
   }
   if(move.flash>=0)sparks(c,attacker.x+attacker.dir*S*(move.close*.7+move.reach),
    attacker.y-S*move.height,S,move.flash)
  }
  function paint(p:Pet,t:number){
   const b=p.button,s=size(p),a=p.press,shot=p.shot,f=form(p)
   p.x=clamp(p.x,s*.49,W-s*.49)
   const changing=clock-p.change<1000,phase=unit((clock-p.change)/1000)
   const hold=a&&!a.drag&&t-a.start>=340
   const idle=[0,1,2,1,0,0,3,0][Math.floor(clock/270)%8]
   let frame=reduced?0:idle,x=p.x,y=p.y
   if(changing)frame=phase<.25?28:phase<.5?29:phase<.82?30:31
   else if(hold&&a)frame=castPose(f,2,Math.min(releaseAt-1,t-a.start-340))
   else if(a?.drag)frame=9
   else if(shot){
    const age=clock-shot.start
    frame=castPose(f,shot.slot,age)
    if(!reduced&&f===3&&shot.slot===0){
     const jump=Math.sin(Math.PI*unit((age-releaseAt)/680))
     x+=p.dir*Math.min(s*.4,Math.abs(shot.target.x-x)*.44)*jump;y-=s*.19*jump
    }
   }else if(!p.hp&&clock-p.hit>=270)frame=26
   else if(clock-p.hit<540)frame=[24,25,26,27][Math.floor((clock-p.hit)/135)]
   else if(p.running)frame=4+Math.floor(p.step)%4
   if(!p.art[p.row])return
   actor(c,p.art[p.row],frame,x,y,s,p.dir)
   if(changing)morph(c,x,y,s,formIndex(p.sheet,p.to),phase)
   if(hold&&a){
    technique(c,f,2,Math.min(releaseAt-1,t-a.start-340),p,a.aim,p.dir,S,W,H)
    c.strokeStyle=yokaiSkill(p.sheet,p.row,2).color;c.lineWidth=2;c.beginPath();c.arc(a.aim.x,a.aim.y,10,0,Math.PI*2);c.stroke()
   }
   if(shot)technique(c,f,shot.slot,clock-shot.start,p,shot.target,p.dir,S,W,H)
   if(pair&&beat>=0){
    c.fillStyle='#192537';c.fillRect(x-S*.4,y-s-5,S*.8,5)
    c.fillStyle=p.hp>30?'#4be6a1':'#fc765b';c.fillRect(x-S*.4,y-s-5,S*.008*p.hp,5)
   }
   if(b.dataset.form!==String(p.row)){
    b.title=p.sheet+' · '+['Bấm','Bấm đúp','Giữ'].map((label,i)=>label+' '+yokaiSkill(p.sheet,p.row,i).name).join(' · ')+' · Chuột phải để biến hình'
    b.dataset.form=String(p.row)
   }
   b.hidden=false;b.style.width=s*.88+'px';b.style.height=s*.91+'px'
   b.style.transform='translate('+(x-s*.44)+'px,'+(y-s*.91)+'px)'
   b.dataset.frame=String(frame)
  }
  function tick(t:number){
   if(abort.signal.aborted)return
   raf=requestAnimationFrame(tick)
   if(t-last<30)return
   const dt=Math.min(70,t-last);last=t
   if(document.querySelector('dialog[open],[aria-modal=true]:not([hidden])'))return
   if(reduced&&pets.every((p,i)=>p.button.dataset.form===String(latest.current.cast[i].row)&&!p.press&&!p.shot&&!p.button.dataset.skill))return
   clock+=dt;update(dt);c.clearRect(0,0,W,H)
   if(fencing>=0)paintSwords()
   else for(const p of pets)paint(p,t)
  }
  layout()
  Promise.all(pets.map(async p=>{p.art=await loadArt(p.sheet)})).then(()=>{
   if(!abort.signal.aborted)raf=requestAnimationFrame(tick)
  }).catch(e=>console.warn('Không tải được Inuyasha hoặc Sesshomaru',e))
  return ()=>{abort.abort();observer.disconnect();cancelAnimationFrame(raf)}
 },[])
 return createPortal(<div ref={root} className="kurama-stage" data-team="yokai">
  <canvas className="kurama-fx" aria-hidden="true"/>
  {props.cast.map(p=><button key={p.fighter.id} type="button" hidden className="kurama-grip" aria-label={p.fighter.name} data-pet={p.fighter.id}/>)}
 </div>,document.body)
}
