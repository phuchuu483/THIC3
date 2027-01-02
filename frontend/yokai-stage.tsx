import {petScale} from './pet-scale.js'
import {YyyStage} from './yyy-stage'
import {ShadowStage} from './shadow-stage'
import {isCrystalPair,grapple,grappleDuration} from './kaiju'
import {impactTime} from './marked-strike'
import {restSheet} from './sage-assets'
import {travelFrame} from './spirit-motion'
import {skillCount} from './fighter-kits'
import {approachTime,comboEnd,evades,exchange,meleePose} from './duel-motion'
import {MotionPath,bounce,volleySize,volleyDuration,volleyCount,volleyAngle,finishEnd,finishHit,type Flight} from './fighter-motion'
import {dizzy,fury,execution} from './fighter-gestures'
import {paintFighter,loadForm,moveFor,stageSize} from './fighter-art'
import {useEffect,useRef} from 'react'
import {createPortal} from 'react-dom'
import type {Fighter} from '../pixel-pets.mjs'
import {formIndex,yokaiSkill} from './yokaiSkills'
import {fencingTime,sparks,striker,swordBeat} from './yokai-swords'
import {actor,castPose,castEnd,impactAt,releaseAt,loadArt,morph,scaleFor,technique,unit} from './yokai'

import {ninja,loadNinja,clash} from './shinobi'
import {itachiTiming} from './itachi'
import {byakuyaMorph} from './byakuya'
import {detectiveRounds,clashAge,rangedSlot} from './detective-duel'
import {kidEnd,kidMorph,kidContact} from './kid'
import {beltReady,conanContact,conanEnd,aptxDuration,chargePower} from './conan'
import {ninjaSkill,release,contact,end,finishers} from './ninjaSkills'
type Member={fighter:Fighter;reverting?:boolean;lane:number;row:number;unlocked:boolean;forms:number[];cycle:(shown?:number)=>boolean}
type Props={cast:Member[];reduced:boolean;quality:number}
type Point={x:number;y:number}
type Shot={power?:number;charged?:boolean;special?:ReturnType<typeof moveFor>;start:number;slot:number;target:Point;hit:boolean;landed?:boolean;clash?:boolean}
type Press={path:MotionPath;duel:boolean;id:number;start:number;from:Point;aim:Point;drag:boolean;dx:number;dy:number}
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x))

export function FighterStage(props:Props){
 if(props.cast.length===1&&props.cast[0].fighter.sheet==='Yyy')return <YyyStage member={props.cast[0]} reduced={props.reduced} quality={props.quality}/>
 if(props.cast.length===1&&props.cast[0].fighter.sheet==='Zzz')return <ShadowStage member={props.cast[0]} reduced={props.reduced} quality={props.quality}/>
 return <StandardStage {...props}/>
}
function StandardStage(props:Props){
 const root=useRef<HTMLDivElement>(null),latest=useRef(props)
 latest.current=props
 useEffect(()=>{
  const node=root.current!,canvas=node.querySelector('canvas')!,c=canvas.getContext('2d')!
  const abort=new AbortController(),options={signal:abort.signal}
  const {cast,reduced}=latest.current,pair=cast.length===2
  let W=0,H=0,baseSize=0,S=0,raf=0,clock=0,last=0,next=2200,beat=-1,round=0,leader=0
  const detective=pair&&cast.some(m=>m.fighter.sheet==='Kid')&&cast.some(m=>m.fighter.sheet==='Conan')
  const ci=cast[0].fighter.sheet==='Conan'?0:1
  const founders=cast.some(m=>m.fighter.team==='founders')
  const intervals=founders||cast.some(m=>m.fighter.sheet==='Conan')?[32,16,12]:[48,33,20]
  const hasNinja=cast.some(m=>m.fighter.team==='ninja')
  const kaiju=cast[0].fighter.team==='kaiju'
  const yokai=cast[0].fighter.team==='yokai'
  // Madara shares the duel clock with ninjas but keeps his own renderer and atlas.
  const skill=(sheet:string,row:number,slot:number)=>{
   const fighter=cast.find(m=>m.fighter.sheet===sheet)!.fighter
   return fighter.team==='ninja'?ninjaSkill(sheet,row,slot):yokai?yokaiSkill(sheet,row,slot):moveFor(fighter,row,slot)
  }
  const launch=!yokai?release:releaseAt
  let rangedTurn=0,lastStrike=-1,combo=-1,duelStart=-1
  let stroke:ReturnType<typeof exchange>|undefined
  let fencing=-1,swordClash=-1
  const rest=new Image()
  if(cast.some(p=>['Naruto','Sasuke','Ichigo','Inuyasha'].includes(p.fighter.sheet)))rest.src=restSheet
  const swords=new Image()
  if(pair&&yokai)swords.src='/assets/duo-yokai-swords.webp'
  const pets=cast.map(({fighter,lane,row},i)=>({
   fighter,flight:null as Flight|null,rage:-1,daze:-1,visibleX:0,visibleY:0,
   sheet:fighter.sheet,button:node.querySelectorAll('button')[i],art:[] as HTMLImageElement[],
   x:0,y:0,dir:lane?-1:1,lane,row,saved:row,from:row,to:row,change:-2000,hit:-2000,hp:100,candyUntil:0,healUntil:0,
   press:null as Press|null,shot:null as Shot|null,tap:-1000,taps:0,running:false,restStart:-1,duelSlots:new Map<number,number>(),slot:0,step:0,distance:0,remaining:0
  }))
  type Pet=typeof pets[number]
  const isNinja=(p:Pet)=>p.fighter.team==='ninja'
  const usesFormAtlas=(p:Pet)=>!yokai&&!isNinja(p)
  function hitTime(p:Pet,slot:number){
   if(p.sheet==='Kid')return kidContact(p.row,slot)
   if(p.sheet==='Conan')return conanContact(p.row,slot)
   if(p.sheet==='Itachi')return itachiTiming(p.row,slot)[1]
   if(p.sheet==="Minato"&&p.row===0&&slot===2)return release+impactTime
   return !yokai?contact:impactAt(form(p),slot)
  }
  function strike(attacker:Pet,victim:Pet,damage:number){
   const bonus=attacker.sheet==='Broly'?Math.floor((100-attacker.hp)/20):0
   victim.hp=Math.max(1,victim.hp-damage-bonus)
   if(victim.sheet==='Buu'&&victim.row===5&&victim.hp<85&&clock>=victim.healUntil){
    victim.hp=Math.min(100,victim.hp+12)
    victim.healUntil=clock+2400
   }
  }
  let finish:{victim:Pet;attacker:Pet;start:number;landed:boolean}|null=null
  const floor=(p:Pet)=>H-6-(pair?0:p.lane*S*.9)
  const form=(p:Pet)=>formIndex(p.sheet,p.row)
  const size=(p:Pet)=>usesFormAtlas(p)?stageSize(p.fighter,baseSize,W,floor(p),pair):isNinja(p)?S:S*scaleFor(form(p))
  const centerY=(p:Pet)=>p.y-size(p)*(p.sheet==='Kid'&&p.row===1?1.07:p.sheet==='Conan'&&p.row===2 ? .54 : .42)
  const clashHeight=()=>detective&&pets[ci].row===1?H-6:H-6-(kaiju?size(pets[0])*.43:S*.58)
  const clashX=()=>{
   if(!kaiju||duelStart<0)return W/2
   const q=unit((clock-duelStart-contact)/425)
   const power=pets.map(p=>p.hp+12*p.row)
   const advantage=(power[0]-power[1])/100+(leader?1:-1)*.26
   return W/2+size(pets[0])*q*(advantage*.35+.07*Math.sin(q*12))
  }
  function layout(){
   const old=W
   W=innerWidth
   const nav=document.querySelector('.ph-nav')?.getBoundingClientRect()
   H=nav?.height&&nav.top>0?nav.top:innerHeight
   baseSize=Math.min(W<720?78:104,W/(pair?4.7:3),H/3)
   S=baseSize*petScale
   const dpr=Math.min(devicePixelRatio||1,[1,1.25,1.6][props.quality])
   canvas.width=W*dpr;canvas.height=H*dpr
   canvas.style.width=W+'px';canvas.style.height=H+'px'
   c.setTransform(dpr,0,0,dpr,0,0)
   for(const p of pets){
    delete p.button.dataset.form
    p.x=old?p.x*W/old:W*(p.lane? .76:.24)
    p.y=floor(p)
   }
  }
  const changeTime=(p:Pet)=>p.sheet==='Byakuya'?byakuyaMorph(p.from,p.to):p.sheet==='Kid'?kidMorph:p.sheet==='Conan'&&p.from===1&&p.to===2?aptxDuration:1000
  function change(p:Pet,to:number){
   if(p.to===to)return
   if(p.sheet==='Conan'&&p.row===1&&p.shot?.slot===2&&!p.shot.clash)p.x=p.visibleX
   p.from=p.row
   if(usesFormAtlas(p)&&!p.art[to])void loadForm(p.fighter,to,p.art).catch(error=>{if(p.to===to)p.to=p.row;console.warn('Không tải được dạng biến hình',error)})
   p.distance=0;p.shot=null;delete p.button.dataset.skill;p.tap=-1000;p.change=clock;p.to=to;p.running=false
   if(reduced&&p.art[to]){p.row=to;p.change=-changeTime(p)}
  }
  function pause(keepHealth=false){
   for(const p of pets)if(p.shot?.clash||detective&&p.shot){p.shot=null;delete p.button.dataset.skill}
   combo=duelStart=swordClash=-1;fencing=-1;beat=-1;round=0;next=clock+5400
   for(const p of pets){p.running=false;if(!keepHealth)p.hp=100}
  }
  function defaultTarget(p:Pet){
   const other=pets.find(q=>q!==p)
   return (other?{x:other.x,y:centerY(other)}:{x:p.x<W/2?W-S*.55:S*.55,y:p.y-(kaiju?size(p)*.43:S*.52)})
  }
  const mugetsu=(p:Pet)=>p.sheet==='Ichigo'&&p.row===3
  function holdTarget(p:Pet,aim:Point){
   if(mugetsu(p)||p.sheet==='Byakuya'||p.sheet==='Kid'||p.sheet==='Conan')return {x:clamp(aim.x,0,W),y:clamp(aim.y,0,H)}
   if(p.sheet==='Minato'&&p.row===0)return {x:clamp(aim.x,0,W),y:clamp(aim.y,0,H-6)}
   return Math.hypot(aim.x-p.x,aim.y-p.y+size(p)*.45)<S*.55?defaultTarget(p):aim
  }
  function fire(p:Pet,slot:number,aim?:Point,heldMs?:number){
   if(p.sheet==='Conan'&&p.row===0&&slot===2&&heldMs!==undefined)heldMs=Math.min(heldMs,beltReady)
   const power=p.sheet==='Conan'&&p.row!==0&&slot===2&&heldMs!==undefined?chargePower(heldMs):undefined
   const target=aim??defaultTarget(p)
   p.dir=target.x>=p.x?1:-1
   // A short manual hold throws immediately. Automatic casts retain the full charge.
   if(p.sheet==='Minato'&&p.row===0&&slot===2&&heldMs!==undefined)heldMs=launch-1
   const advance=power!==undefined||(mugetsu(p)&&slot===2&&heldMs!==undefined)?launch:heldMs===undefined?0:!yokai?Math.min(launch-1,heldMs):launch-75
   p.shot={slot,power,charged:heldMs!==undefined&&heldMs>=launch,start:clock-advance,target,hit:false}
   p.button.dataset.skill=skill(p.sheet,p.row,slot).name
  }
  const cosmic=(p:Pet)=>p.sheet==='Godzilla'&&p.row===3
  function tap(p:Pet){
   const count=clock-p.tap<365?p.taps+1:1
   if(p.fighter.team==='founders'&&count===3){
    p.shot=null;p.tap=-1000;p.rage=clock;p.button.dataset.shots='0'
    p.button.dataset.skill=skill(p.sheet,p.row,1).name
    return
   }
   const limit=p.fighter.team==='founders'?3:skillCount(p.sheet,p.row)===4?3:2
   p.taps=count
   p.tap=count===limit?-1000:clock
   fire(p,count===3?3:count-1)
  }
  pets.forEach((p,i)=>{
   const b=p.button
   b.addEventListener('contextmenu',e=>{
    e.preventDefault()
    if(finish||p.flight||p.rage>=0||p.press||clock-p.change<changeTime(p))return
    if(p.sheet==='Tobirama'){pause();p.tap=-1000;fire(p,1);return}
    if(!latest.current.cast[i].unlocked)return
    pause()
    if(!yokai){
     const options=latest.current.cast[i].forms
     const next=options[(options.indexOf(p.row)+1)%options.length]
     latest.current.cast[i].cycle(p.row)
     change(p,next)
    }else if(p.row===p.saved)latest.current.cast[i].cycle()
    else change(p,p.saved)
   },options)
   b.addEventListener('pointerdown',e=>{
    if(e.button!==0||!e.isPrimary||clock-p.change<changeTime(p)||finish||p.rage>=0)return
    const duel=pair&&pets.every(q=>q.hp>0&&!q.press&&!q.flight&&q.rage<0&&clock-q.change>=changeTime(q))
    const path=new MotionPath()
    path.add(e.clientX,e.clientY,e.timeStamp)
    if(p.sheet==='Conan'&&p.row===1&&p.shot?.slot===2&&!p.shot.clash)p.x=p.visibleX
    if(p.sheet==='Minato'&&p.row===0&&p.shot?.slot===2){
     p.x=p.visibleX;p.y=p.visibleY
    }
    p.flight=null;p.daze=-1
    if(duel){
     for(const q of pets){q.x=q.visibleX;q.y=detective?floor(q):q.visibleY;q.shot=null;delete q.button.dataset.skill}
    }
    e.preventDefault();pause(duel);b.setPointerCapture(e.pointerId)
    const from={x:e.clientX,y:e.clientY}
    p.shot=null;delete b.dataset.skill
    p.press={path,duel,id:e.pointerId,start:e.timeStamp,from,aim:from,drag:false,dx:p.x-from.x,dy:p.y-from.y}
   },options)
   b.addEventListener('pointermove',e=>{
    const a=p.press
    if(!a||a.id!==e.pointerId)return
    a.aim={x:e.clientX,y:e.clientY}
    if(e.timeStamp-a.start<340&&Math.hypot(e.clientX-a.from.x,e.clientY-a.from.y)>8)a.drag=true
    if(a.drag){
     for(const q of e.getCoalescedEvents?.()??[])a.path.add(q.clientX,q.clientY,q.timeStamp)
     a.path.add(e.clientX,e.clientY,e.timeStamp)
     p.x=clamp(e.clientX+a.dx,size(p)/2,W-size(p)/2);p.y=clamp(e.clientY+a.dy,size(p),H-6)
     if(a.duel&&!finish&&a.from.y-e.clientY>Math.max(18,size(p)*.25)){
      const attacker=pets[1-i]
      finish={attacker,victim:p,start:clock,landed:false}
      attacker.daze=-1;attacker.candyUntil=0
      fire(attacker,2,{x:p.x,y:p.y-size(p)*.5})
      attacker.button.dataset.action='finisher'
      p.button.dataset.action='lift'
     }
    }else if(Math.abs(e.clientX-p.x)>S*.24)p.dir=e.clientX>p.x?1:-1
   },options)
   b.addEventListener('pointerup',e=>{
    const a=p.press
    if(!a||a.id!==e.pointerId)return
    p.press=null
    if(finish)return
    if(a.drag){
     p.tap=-1000
     a.path.add(e.clientX,e.clientY,e.timeStamp)
     const v=a.path.velocity(e.timeStamp)
     if(a.path.spun&&cosmic(p)){
      p.y=floor(p);fire(p,3)
     }else if(a.path.spun){
      p.rage=clock;p.button.dataset.shots='0'
      p.y=clamp(p.y,size(p)*1.25,H-size(p)*.78)
     }else if(v){
      p.flight={v,time:0,bounces:0};p.button.dataset.bounces='0'
     }
     next=clock+5400;return
    }
    if(e.timeStamp-a.start>=340){
     p.tap=-1000
     fire(p,2,holdTarget(p,{x:e.clientX,y:e.clientY}),e.timeStamp-a.start-340)
    }else tap(p)
   },options)
   function cancelPress(e:PointerEvent){
    if(p.press?.id===e.pointerId)p.press=null
   }
   b.addEventListener('lostpointercapture',cancelPress,options)
   b.addEventListener('pointercancel',cancelPress,options)
   window.addEventListener('blur',()=>{p.press=null},options)
   window.addEventListener('keydown',e=>{if(e.key==='Escape')p.press=null},options)
   b.addEventListener('click',e=>{if(!e.detail&&!finish&&p.rage<0){pause();tap(p)}},options)
  })
  function duel(){
   if(finish||!pair||pets.some(p=>p.press||p.flight||p.rage>=0))return
   for(const p of pets){p.shot=null;p.hp=100}
   combo=duelStart=-1;fencing=-1;next=clock;beat=-1;round=0
  }
  window.addEventListener('lumi-duel',duel,options)
  window.addEventListener('resize',layout,options)
  const observer=new ResizeObserver(layout)
  const bar=document.querySelector('.ph-nav')
  if(bar)observer.observe(bar)
  function move(p:Pet,dest:number,dt:number){
   const dist=dest-p.x
   if(Math.abs(dist)<2){p.distance=0;return false}
   if(p.dir!==Math.sign(dist))p.distance=0
   p.dir=Math.sign(dist);p.running=true
   const ramp=p.fighter.team==='founders'||p.sheet==='Kid'||p.sheet==='Conan' ? .45+.55*unit(Math.min(p.distance,Math.abs(dist)/S)/.34):1
   const speed=p.sheet==='Conan'?[.00235,.0045,.00285][p.row]:p.sheet==='Kid'&&p.row===1 ? .0037 : form(p)===1 ? .0034 : .0023
   const step=Math.min(Math.abs(dist),dt*S*ramp*speed)
   p.x+=p.dir*step;p.step+=step/(S*.24)
   p.distance+=step/S;p.remaining=(Math.abs(dist)-step)/S
   return true
  }
  function advance(dt:number){
   stroke=undefined
   update(dt)
  }
  function update(dt:number){
   if(finish){
    const {attacker,victim,start}=finish,age=clock-start
    // Play the actual hold animation on a compressed timeline. Lock aim on impact.
    if(!finish.landed&&attacker.shot){
     attacker.dir=victim.x>=attacker.x?1:-1
     attacker.shot.target={x:victim.x,y:detective?centerY(victim):victim.y-size(victim)*.5}
    }
    const impact=hitTime(attacker,2)
    const elapsed=age<finishHit?impact*age/finishHit:impact+age-finishHit
    if(elapsed>=end)attacker.shot=null
    else if(attacker.shot)attacker.shot.start=clock-elapsed
    if(age>=finishHit&&!finish.landed){
     if(attacker.shot)attacker.shot.landed=true
     finish.landed=true;victim.hp=0;victim.hit=clock;victim.button.dataset.action='ko'
     const id=victim.press?.id
     victim.press=null
     if(id!==undefined&&victim.button.hasPointerCapture(id))victim.button.releasePointerCapture(id)
    }
    if(finish.landed&&age>finishHit+320)victim.y=Math.min(floor(victim),victim.y+dt*.78)
    if(age>finishEnd){
     delete attacker.button.dataset.skill
     finish=null;pause()
     for(const p of pets)change(p,p.saved)
    }
    return
   }
   let busy=false
   for(const [i,p] of pets.entries()){
    p.running=false
    const state=latest.current.cast[i]
    if(p.saved!==state.row||!state.forms.includes(p.to)){
     pause();p.saved=state.row;change(p,p.saved)
    }
    if(clock-p.change>=changeTime(p)*.5){
     if(p.art[p.to])p.row=p.to
     else if(usesFormAtlas(p)){p.change=clock-485;busy=true}
    }
    if(p.flight){
     const flight=p.flight
     if(bounce(p,flight,dt,W,size(p),H-6,size(p)*.46)){
      p.flight=null;p.daze=clock+1480;p.y=floor(p)
     }
     p.button.dataset.bounces=String(flight.bounces);busy=true;continue
    }
    if(p.rage>=0){
     const elapsed=clock-p.rage,count=volleySize(p.sheet,p.row)
     p.button.dataset.shots=String(volleyCount(elapsed,count))
     if(elapsed<volleyDuration(count)){
      const heading=Math.cos(volleyAngle(Math.max(0,volleyCount(elapsed,count)-1),count))
      p.dir=heading>=0?1:-1;busy=true;continue
     }
     p.rage=-1;delete p.button.dataset.skill
    }
    if(clock<p.daze){busy=true;continue}
    if(!p.press&&!p.shot)p.y=Math.min(H-6-(pair?0:p.lane*S*.9),p.y+dt*.85)
    const shot=p.shot
    if(shot){
     const elapsed=clock-shot.start
     if(pair&&!shot.clash&&kaiju&&p.sheet==='Ghidorah'&&p.row===2&&shot.slot===1&&elapsed<contact){
      shot.target=defaultTarget(p)
     }
     if(pair&&!shot.clash&&!shot.hit&&elapsed>=hitTime(p,shot.slot)){
      shot.hit=true
      const other=pets[1-i]
      if(Math.abs(shot.target.x-other.x)<size(other)*.56&&Math.abs(shot.target.y-centerY(other))<size(other)*.56){
       shot.landed=true
       other.hit=clock
       if(p.sheet==='Buu'&&p.row===0&&shot.slot===0)other.candyUntil=clock+1200
       if(beat>=0||detective){
        const damage=detective?3:shot.slot===2?22:13
        if(round&&beat===6)other.hp=0
        else strike(p,other,damage)
       }
      }
     }
     const duration=p.sheet==='Kid'?kidEnd(p.row,shot.slot):p.sheet==='Conan'?conanEnd(p.row,shot.slot):p.sheet==='Itachi'?itachiTiming(p.row,shot.slot)[2]:!yokai?end:castEnd
     if(p.sheet==='Conan'?elapsed>=duration:elapsed>duration){
      if(!shot.clash&&p.sheet==='Conan'&&p.row===1&&shot.slot===2)p.x=shot.target.x
      p.shot=null;delete p.button.dataset.skill
     }
    }
   }
   if(busy||reduced||pets.some(p=>p.press||clock-p.change<changeTime(p)))return
   if(!pair){
    const p=pets[0]
    if(clock<next||p.shot)return
    const edge=size(p)*(p.sheet==='Byakuya' ? .9 :p.sheet==='Kid'?1.02:p.sheet==='Conan' ? .62 : isNinja(p)&&p.row===2 ? .88 : .52)
    if(!move(p,p.dir>0?W-edge:edge,dt)){
     p.dir*=-1;fire(p,p.slot++%skillCount(p.sheet,p.row));next=clock+3900
    }
    return
   }
   if(!yokai){comboDuel(dt);return}
   if(clock<next)return
   if(fencing>=0){
    fencing=-1;swordClash=clock;next=clock+1450
    for(const p of pets){
     fire(p,0,{x:W/2,y:H-6-S*.45})
     p.shot!.clash=true
     p.shot!.start+=910-impactAt(form(p),0)
    }
    return
   }
   if(swordClash>=0)swordClash=-1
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
  // The two actors share a clock and a target. Both arrive before the clash resolves.
  function clashSlot(p:Pet,q:Pet,index:number,last:boolean){
   if(p.sheet==='Buu'||p.sheet==='Broly'){
    const count=skillCount(p.sheet,p.row)
    const slot=p.duelSlots.get(p.row)??(last?2:index%count)
    p.duelSlots.set(p.row,(slot+1)%count)
    return slot
   }
   if(p.fighter.team==='founders')return last?2:p.row?1:0
   if(isCrystalPair(p.sheet))return last?2:0
   if(p.fighter.team==='kaiju')return last?2:1
   if(isNinja(p))return finishers[index]
   if(p.sheet==='Goku'&&q.sheet==='Frieza'&&p.row===-1)return 2
   if(p.sheet==='Goku'&&p.row===-1)return 0
   if(p.sheet==='Goku'&&p.row===0&&q.sheet==='Vegeta')return 0
   if(p.sheet==='Vegeta'&&p.row===0)return 2
   if(p.sheet==='Goku'&&q.sheet==='Cell'&&q.row===2&&p.row===5)return 2
   if(p.sheet==='Cell'&&p.row===2)return 0
   if(p.sheet==='Frieza'&&index===0)return 2
   if(p.sheet==='Gogeta'&&q.sheet==='Rose'&&q.row===3)return 2
   if(q.sheet==='Vegeto'&&p.sheet==='Rose'&&p.row===2)return 2
   if(p.sheet==='Vegeto'&&q.sheet==='Rose'&&q.row===2)return 0
   if(p.sheet==='Rose'&&q.sheet==='Gogeta'&&p.row===3)return 2
   return last||index%2===0?2:0
  }
  function comboDuel(dt:number){
   if(clock<next)return
   const gap=Math.min(detective?W/2-S*1.01:W*.26,kaiju?size(pets[0])*.85:S*2.4)
   const members=latest.current.cast
   const pairs=detective?detectiveRounds(members[ci].forms,members[1-ci].forms,pets[ci].saved,pets[1-ci].saved):null
   const rounds=pairs?pairs.length:hasNinja?3:Math.max(2,...latest.current.cast.map(m=>m.forms.length))
   if(pairs&&round>=rounds){pause();return}
   const lastRound=round===rounds-1
   if(beat<0){
    if(pairs){
     for(const [i,p] of pets.entries())change(p,pairs[round][i===ci?0:1])
     if(pets.some(p=>clock-p.change<changeTime(p)))return
    }
    const approaching=pets.map((p,i)=>move(p,W/2+(i?gap:-gap),dt))
    if(approaching.some(Boolean))return
    pets[0].dir=1;pets[1].dir=-1
    if(!detective&&!round&&(cast[0].fighter.team!=='solo'||pets.some(p=>p.sheet==='Byakuya')))for(const [i,p] of pets.entries())change(p,latest.current.cast[i].forms[0])
    rangedTurn=0;lastStrike=-1;combo=clock+Math.max(0,...pets.map(p=>changeTime(p)-clock+p.change))+approachTime;beat=0
    return
   }
   if(beat===0){
    if(combo>=0&&clock-combo<comboEnd){
     const hit=exchange(clock-combo,leader)
     stroke=hit
     if(hit.contact&&hit.index!==lastStrike){
      lastStrike=hit.index
      const victim=pets[1-hit.attacker]
      if(!evades(victim)){
       victim.hit=clock
       strike(pets[hit.attacker],victim,detective?1:!hasNinja?Math.max(1,Math.floor(15/rounds)):4)
      }
     }
     return
    }
    if(detective){
     // Alternate two attacks per actor. Recovery completes before the reply.
     combo=-1
     const turn=rangedTurn
     if(turn<4){
      const actor=pets[(leader+round+turn)%2]
      const key=actor.row
      const slot=rangedSlot(Math.abs(pets[0].x-pets[1].x)/S,round,turn<2?undefined:actor.duelSlots.get(key))
      actor.duelSlots.set(key,slot)
      fire(actor,slot)
      next=clock+(actor.sheet==='Kid'?kidEnd(key,slot):conanEnd(key,slot))+150
      rangedTurn++
      return
     }
    }
    if(kaiju&&clock-combo<comboEnd+grappleDuration)return
    combo=-1;beat=1;duelStart=clock
    for(const p of pets){
     const opponent=pets.find(q=>q!==p)!
     const slot=detective?2:cast[0].fighter.team==='solo'?(lastRound?2:1):clashSlot(p,opponent,round,lastRound)
     fire(p,slot,{x:W/2,y:clashHeight()})
     if(isNinja(p))p.shot!.start-=hitTime(p,slot)-contact
     p.shot!.clash=true
     if(p.sheet==='Gogeta'&&opponent.sheet==='Rose'&&opponent.row===3&&lastRound){
      p.shot!.special=moveFor(p.fighter,0,2)
      p.button.dataset.skill=p.shot!.special.name
     }
    }
    next=clock+contact+425
    return
   }
   if(beat===1){
    beat=2
    for(const [i,p] of pets.entries()){
     p.hp=lastRound?(i===leader?0:12):Math.max(1,p.hp-Math.floor((detective?30:48)/rounds))
     p.hit=clock
    }
    next=clock+760
    return
   }
   duelStart=-1
   const reset=lastRound
   round=(round+1)%rounds
   for(const [i,p] of pets.entries()){
    const options=latest.current.cast[i].forms
    const row=pairs?pairs[round][i===ci?0:1]:options[Math.min(round,options.length-1)]
    change(p,reset?p.saved:row)
    if(reset){p.hp=100;p.hit=-2000}
   }
   if(reset)leader=1-leader
   beat=-1;next=clock+(reset?5800:1150)
  }
  function paintSwords(){
   const age=clock-fencing
   const first=striker(age,leader)
   const defender=pets[1-first],attacker=pets[first]
   const move=swordBeat(age,leader,defender.sheet==='Sesshomaru')
   for(const p of [defender,attacker]){
    const attacking=p===attacker
    const frame=(p.sheet==='Sesshomaru'?8:0)+(attacking?move.attacker:move.defender)
    const closure=move.close*S+Math.abs(attacker.x-defender.x)-1.12*S
    const x=p.x+p.dir*closure*(attacking? .7:.3)
    const y=p.y-(attacking?move.jump*S:0)
    actor(c,swords,frame,x,y,S,p.dir)
    p.button.dataset.action="duel";p.visibleX=x;p.visibleY=y;p.button.dataset.frame=String(32+frame%8)
    p.button.style.transform='translate('+(x-S*.44)+'px,'+(y-S*.91)+'px)'
    c.fillStyle='#4be6a1';c.fillRect(x-S*.4,y-S-5,S*.8,5)
   }
   if(move.flash>=0)sparks(c,attacker.visibleX+attacker.dir*S*move.reach,
    attacker.y-S*move.height,S,move.flash)
  }
  function impact(hit:ReturnType<typeof exchange>){
   if(hit.flash<0||evades(pets[1-hit.attacker]))return
   const attacker=pets[hit.attacker]
   const pose=meleePose(attacker,size(attacker),W/2,true,isNinja(attacker),hit)
   sparks(c,pose.hitX,pose.hitY,S,hit.flash)
  }
  function paint(p:Pet,t:number){
   const shinobi=isNinja(p),standard=usesFormAtlas(p)
   const b=p.button,s=size(p),a=p.press,shot=p.shot,f=form(p)
   const margin=p.sheet==='Byakuya'?Math.min(s*.88,W*.45):p.sheet==='Kid'?s:kaiju?s*.5:s*(shinobi&&p.row===2&&!p.flight ? .88 : .46)
   p.x=clamp(p.x,margin,W-margin)
   const changing=clock-p.change<changeTime(p),phase=unit((clock-p.change)/changeTime(p))
   const hold=a&&!a.drag&&t-a.start>=340
   const idle=[0,1,2,1,0,0,3,0][Math.floor(clock/270)%8]
   let frame=reduced?0:idle,x=p.x,y=p.y
   const dizzyNow=!!a?.path.spun||clock<p.daze
   const forced=finish?.victim===p?(p.hp?17:31):finish?.attacker===p?undefined:
    p.rage>=0?(clock-p.rage<140?2:27):p.flight?30:dizzyNow?30:a?.drag?9:undefined
   if(!finish)b.dataset.action=p.flight?'bounce':p.rage>=0?'fury':dizzyNow?'dizzy':a?.drag?'drag':beat>=0?'duel':shot?'cast':'idle'
   b.dataset.hp=String(p.hp)
   if(p.flight&&!reduced){
    c.save();c.translate(x,y-s*.5);c.rotate(p.flight.time*.012*Math.sign(p.flight.v.x));c.translate(-x,-y+s*.5)
   }
   const resting=!reduced&&forced===undefined&&beat<0&&!p.running&&!a&&!shot&&!changing&&
    !finish&&clock>=p.candyUntil&&clock-p.hit>=540&&combo<0&&!stroke
   if(!resting)p.restStart=-1
   else if(p.restStart<0)p.restStart=clock
   const restAge=resting?clock-p.restStart:0
   // Keep the foot and hit target fixed even for a single-frame rest pose.
   if(resting){
    const phase=restAge*.004+p.lane*1.7
    const breath=Math.sin(phase)*unit(restAge/180)
    c.save();c.translate(x,y)
    c.transform(1-.007*breath,0,.013*Math.sin(phase*.71)*unit(restAge/180),1+.023*breath,0,0)
    c.translate(-x,-y)
   }
   const restRow=['Naruto','Sasuke','Ichigo','Inuyasha'].indexOf(p.sheet)
   if(clock<p.candyUntil&&!finish&&!shot&&!a&&!changing){
    c.save()
    c.translate(x,y-s*.32)
    c.rotate(.25*Math.sin((p.candyUntil-clock)*.01))
    c.scale(s/100,s/100)
    c.fillStyle='#51271e';c.fillRect(-20,-30,40,60)
    for(let i=0;i<6;i++){
     const u=-18+i%2*19,v=-28+Math.floor(i/2)*19
     c.fillStyle='#90452c';c.fillRect(u,v,17,17)
     c.fillStyle='#da9460';c.fillRect(u+1,v,15,2)
    }
    c.fillStyle='#ff5a9b';c.fillRect(-21,5,42,18)
    c.fillStyle='white';c.font='bold 13px sans-serif';c.textAlign='center';c.fillText('Buu',0,19)
    c.restore()
   }else if(restRow>=0&&p.row===(restRow===1?1:0)&&rest.naturalWidth&&resting&&restAge%8700<1900){
    frame=Math.floor(restAge%8700/475)
    c.save();c.translate(x,y);c.scale(p.dir,1)
    c.drawImage(rest,frame*160,restRow*160,160,160,-s*.5,-s*.98,s,s);c.restore()
   }else if(!yokai){
    const i=pets.indexOf(p)
    frame=0
    if(stroke&&!changing){
     const hit=stroke
     const pose=meleePose(p,s,W/2,hit.attacker===i,shinobi,hit)
     x=pose.x;y=pose.y;frame=pose.frame
    }else if(duelStart>=0&&clock-duelStart>=contact+425){
     x-=p.dir*Math.min(s*.56,W*.14)*Math.sin(Math.PI*unit((clock-duelStart-contact-425)/740))
     frame=p.hp?17:5
    }else if(a?.drag)frame=4
    else if(clock-p.hit<410)frame=17
    else if(p.running)frame=6+Math.floor(p.step)%6
    else if(!reduced&&!shot&&!a&&!changing&&clock%8700<1900&&(p.sheet==='Minato'||p.sheet==='Tobirama')){
     frame=[0,30,30,32][Math.floor(clock%8700/475)]
    }
    else if(p.sheet==='Sasuke')frame=p.row===2?18:p.row===0?26:0
    const motion=p.running&&p.row===1&&(p.sheet==='Kurama'||p.sheet==='Susanoo')&&forced===undefined&&!shot&&!changing
     ?travelFrame(p.sheet==='Kurama',p.distance,p.remaining):undefined
    if(standard&&!(detective&&stroke)){
     if(duelStart>=0&&clock-duelStart>=contact+425)frame=detective?30:p.hp?28:31
     else if(p.running){
      const fly=p.sheet==='Byakuya'?p.row===3:p.sheet==='Ghidorah'||p.sheet==='Frieza'||p.sheet==='Susanoo'||!founders&&!isCrystalPair(p.sheet)&&p.sheet!=='Godzilla'&&p.sheet!=='Kurama'&&p.sheet!=='Conan'&&p.sheet!=='Kid'&&p.slot%skillCount(p.sheet,p.row)===2
      frame=fly?9:4+Math.floor(p.step)%4
      if(motion)y-=s*.39*motion.lift
      else if(fly&&!pair&&p.sheet!=='Byakuya')y-=s*(kaiju ? .2:.48)*unit(Math.min(p.x,W-p.x)/s-.55)
     }
     else if(combo<0)frame=clock-p.hit<390?30:0
    }
    if(forced!==undefined){
     frame=standard?forced:forced===31?28:forced===27?20:forced===30?17:forced===9?4:forced
     if(volleySize(p.sheet,p.row)===20)frame=dizzyNow?30:p.flight?31:p.rage>=0?27:frame
     if(standard&&(p.sheet==='Goku'||p.sheet==='Vegeta')){
      if(dizzyNow)frame=45
      if(p.rage>=0)frame=clock-p.rage<140?46:[47,48,27][volleyCount(clock-p.rage)%3]
     }
    }
    const aim=hold&&a&&(mugetsu(p)||p.sheet==='Byakuya'||p.sheet==='Kid'||p.sheet==='Conan'||founders||shinobi||isCrystalPair(p.sheet))?holdTarget(p,a.aim):a?.aim
    if(hold&&(mugetsu(p)||p.sheet==='Byakuya'||p.sheet==='Kid'||p.sheet==='Conan'||founders||shinobi||p.fighter.team==='kaiju')&&aim)p.dir=aim.x>=p.x?1:-1
    const chargeLimit=p.sheet==='Conan'&&p.row===0?beltReady:release-1
    const cast=hold&&a&&aim?{power:p.sheet==='Conan'?chargePower(t-a.start-340):undefined,charged:t-a.start-340>=release,age:Math.min(chargeLimit,t-a.start-340),target:aim,slot:2}:
     shot&&!(shot.clash&&clock-shot.start>=contact+425)?{...shot,landingX:clamp(shot.target.x,margin,W-margin),age:detective&&shot.clash?clashAge(clock-shot.start,hitTime(p,shot.slot),contact):clock-shot.start,ground:H-6}:undefined
    const grip=kaiju&&combo>=0&&clock-combo>=comboEnd?grapple(clock-combo-comboEnd,(round+leader)%3,p.sheet==='Ghidorah'||p.sheet==='Destoroyah'):null
    if(grip){
     x=W/2-p.dir*grip.offset*s
     y-=grip.height*s
    }
    if(kaiju){
     if(cast&&shot?.clash)cast.target={x:clashX(),y:clashHeight()}
     if(duelStart>=0&&pets.some(q=>q.sheet==='Godzilla'&&q.row===2&&q.shot?.slot===2)&&p.sheet==='Ghidorah'){
      x-=p.dir*s*.38*Math.sin(Math.PI*unit((clock-duelStart-contact)/425))
     }
     const rival=pets[1-pets.indexOf(p)]
     if(rival&&cosmic(rival)&&rival.shot?.slot===0&&!grip&&!p.press&&!p.flight&&!finish){
      const progress=unit((clock-rival.shot.start-release)/(contact-release))
      y-=s*.6*Math.sin(Math.PI*progress)
     }
     x=clamp(x,s*.5,W-s*.5)
     y=Math.max(y,s+8)
    }
    const drawn=standard?paintFighter(c,{fighter:p.fighter,width:W,art:p.art,row:p.row,from:p.from,to:p.to,pos:{x,y},dir:p.dir,size:s,time:reduced?0:clock,
      frame,duelClose:detective?stroke?.close:undefined,remaining:p.running?p.remaining:undefined,kaijuPose:grip?.pose,kaijuSpin:grip?.spin,kaijuBolt:grip?.bolt,distance:p.running?p.distance:detective&&stroke?stroke.close*1.6:undefined,travel:motion?.index,reverse:p.to===0,melee:combo>=0,shot:cast,morph:changing?phase:-1,quality:latest.current.quality,hp:p.hp,
      rest:resting,restAge}):ninja(c,p.art,p.sheet,p.row,{x,y},p.dir,s,reduced?0:clock,frame,cast,changing?phase:-1,combo>=0,p.from,p.to,p.running?p.distance:0)
    x=drawn.x;y=drawn.y;frame=drawn.frame
    if(hold&&aim){
     c.strokeStyle=skill(p.sheet,p.row,2).color;c.lineWidth=2
     c.beginPath();c.arc(aim.x,aim.y,10,0,Math.PI*2);c.stroke()
     if(p.sheet==='Minato'&&p.row===0){
      c.save();c.strokeStyle='#ffbd23';c.lineWidth=2
      c.beginPath();c.ellipse(aim.x,H-9,s*.34,4,0,0,Math.PI*2);c.stroke();c.restore()
     }
    }
   }else{
    if(changing)frame=phase<.25?28:phase<.5?29:phase<.82?30:31
    else if(hold&&a)frame=castPose(f,2,Math.min(releaseAt-1,t-a.start-340))
    else if(a?.drag)frame=9
    else if(shot&&(shot.start>=p.hit||clock-p.hit>=540)){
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
    if(forced!==undefined)frame=forced===31?26:forced===30?25:forced===27?18:forced
    if(p.running&&f===3)y-=Math.abs(Math.sin(p.step*1.57))*s*.065
    actor(c,p.art[p.row],frame,x,y,s,p.dir)
    if(f===3&&p.running){
     c.fillStyle='#d2d5ec8a';c.beginPath();c.ellipse(x-p.dir*s*.4,y-4,s*.14,6,0,0,Math.PI*2);c.fill()
    }
    if(changing)morph(c,x,y,s,formIndex(p.sheet,p.to),phase)
    if(hold&&a){
     technique(c,f,2,Math.min(releaseAt-1,t-a.start-340),p,a.aim,p.dir,S,W,H)
     c.strokeStyle=skill(p.sheet,p.row,2).color;c.lineWidth=2;c.beginPath();c.arc(a.aim.x,a.aim.y,10,0,Math.PI*2);c.stroke()
    }
    if(shot)technique(c,f,shot.slot,clock-shot.start,{x,y},shot.target,p.dir,S,W,H)
   }
   if(resting||p.flight&&!reduced)c.restore()
   if(!reduced&&p.healUntil-clock>1550&&p.hp>0){
    c.save();c.globalAlpha=(p.healUntil-clock-1550)/850
    c.font='bold 14px sans-serif';c.fillStyle='#168449'
    c.fillText('+12',x-10,y-s*(1.35-c.globalAlpha*.4));c.restore()
   }
   if(dizzyNow)dizzy(c,p,s,clock)
   if(p.rage>=0)fury(c,{x,y,dir:p.dir},s,clock-p.rage,skill(p.sheet,p.row,0).color,volleySize(p.sheet,p.row),p.sheet==='Susanoo'&&p.row===1,p.fighter.team==='founders'?{wood:p.sheet==='Hashirama',row:p.row,fx:p.art[10]}:undefined)
   if(pair&&(beat>=0||finish)){
    const bar=y-s*(detective?1.24:shinobi&&p.row===2?1.41:1)-5
    const middle=stroke?x-p.dir*Math.max(0,S*.46-Math.abs(x-W/2)):x
    c.fillStyle='#192537';c.fillRect(middle-S*.4,bar,S*.8,5)
    c.fillStyle=p.hp>30?'#4be6a1':'#fc765b';c.fillRect(middle-S*.4,bar,S*.008*p.hp,5)
   }
   if(b.dataset.form!==String(p.row)){
    b.title=p.fighter.name+' · '+['Bấm','Bấm đúp','Giữ','Bấm 3 lần'].slice(0,skillCount(p.sheet,p.row)).map((label,i)=>label+' '+skill(p.sheet,p.row,i).name).join(' · ')+(latest.current.cast[pets.indexOf(p)].unlocked?' · Chuột phải để biến hình':p.sheet==='Tobirama'?' · Chuột phải để chém':'')+(cosmic(p)?' · Xoay rồi thả để dùng Supernova':' · Xoay rồi thả để bắn '+volleySize(p.sheet,p.row)+' lần')
    b.dataset.form=String(p.row)
   }
   p.visibleX=x;p.visibleY=y;b.hidden=false;b.style.width=s*.88+'px';b.style.height=s*.91+'px'
   b.style.transform='translate('+(x-s*.44)+'px,'+(y-s*.91)+'px)'
   b.dataset.frame=String(frame)
  }
  let ready=false,visible=true
  function schedule(){
   if(abort.signal.aborted)return
   if(!ready||document.hidden||!visible){cancelAnimationFrame(raf);raf=0;return}
   if(!raf){last=performance.now();raf=requestAnimationFrame(tick)}
  }
  const visibility=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(([entry])=>{
   visible=entry.isIntersecting;schedule()
  })
  visibility?.observe(canvas)
  document.addEventListener('visibilitychange',schedule,options)
  function tick(t:number){
   if(abort.signal.aborted)return
   raf=requestAnimationFrame(tick)
   if(t-last<intervals[latest.current.quality])return
   const dt=Math.min(70,t-last);last=t
   if(document.querySelector('dialog[open],[aria-modal=true]:not([hidden])'))return
   if(reduced&&!finish&&pets.every((p,i)=>p.button.dataset.form===String(latest.current.cast[i].row)&&!p.press&&!p.shot&&!p.flight&&p.daze<clock&&p.rage<0&&!p.button.dataset.skill&&p.button.dataset.action==='idle'))return
   clock+=dt;advance(dt);c.clearRect(0,0,W,H)
   c.save()
   const shock=finish?clock-finish.start-finishHit:-1
   if(shock>=0&&shock<200)c.translate(4*Math.sin(shock*.12),3*Math.cos(shock*.1))
   if(fencing>=0)paintSwords()
   else if(stroke){
    const hit=stroke
    paint(pets[1-hit.attacker],t)
    paint(pets[hit.attacker],t)
    impact(hit)
   }else for(const p of pets)paint(p,t)
   if(swordClash>=0)clash(c,W/2,H-6-S*.45,S,clock-swordClash+300,0,['#ffbc42','#53ff88'])
   if(duelStart>=0)clash(c,clashX(),clashHeight(),S,clock-duelStart,round%3,
    pets.map(p=>p.shot?.special?.color??skill(p.sheet,p.row,p.shot?.slot??2).color))
   if(finish){
    const {attacker,victim,start}=finish
    execution(c,
     {x:victim.visibleX,y:victim.visibleY,dir:victim.dir},size(attacker),size(victim),clock-start,skill(attacker.sheet,attacker.row,2).color)
   }
   c.restore()
  }
  layout()
  Promise.all(pets.map(async (p,i)=>{
   if(!usesFormAtlas(p))p.art=await (isNinja(p)?loadNinja:loadArt)(p.sheet)
   else{
    await loadForm(p.fighter,p.row,p.art)
    if(!reduced&&p.sheet==='Kurama'&&(p.row===1||cast[i].reverting))p.change=0
    if(pair)for(const row of cast[i].forms)if(row!==p.row)void loadForm(p.fighter,row,p.art).catch(()=>{})
   }
  })).then(()=>{
   ready=true;schedule()
  }).catch(e=>console.warn('Không tải được hoạt ảnh nhân vật',e))
  return ()=>{abort.abort();observer.disconnect();visibility?.disconnect();cancelAnimationFrame(raf)}
 },[props.reduced,props.quality])
 return createPortal(<div ref={root} className="kurama-stage" data-team={props.cast[0].fighter.team}>
  <canvas className="kurama-fx" aria-hidden="true"/>
  {props.cast.map(p=><button key={p.fighter.id} type="button" hidden className="kurama-grip" aria-label={p.fighter.name} data-pet={p.fighter.id}/>)}
 </div>,document.body)
}
