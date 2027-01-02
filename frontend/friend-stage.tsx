import {petScale} from './pet-scale.js'
import {MotionPath,bounce,volleyCount,volleyAngle,furyTime,type Flight} from './fighter-motion'
import {dizzy,fury} from './fighter-gestures'
import {travel} from './friend-motion'
import {useRef,useEffect} from 'react'
import {createPortal} from 'react-dom'
import type {Fighter} from '../pixel-pets.mjs'
import {loadForm,moveFor,type Action} from './fighter-art'
import {actor,paintFriend,dress,swapTime} from './friend-art'
import {end,release} from './ninjaSkills'

type Member={fighter:Fighter;lane:number;row:number;forms:number[];cycle:(row:number)=>boolean}
type Props={cast:Member[];quality:number;reduced:boolean}
type Press={path:MotionPath;dx:number;dy:number;id:number;x:number;y:number;time:number;drag:boolean;aim:{x:number;y:number}}
const clamp=(x:number,l:number,h:number)=>Math.max(l,Math.min(h,x))
const names=['Thường','Pháp sư','Cao bồi','Siêu nhân','Phi hành gia']

// This stage deliberately has no opponent, health, damage or combat timeline.
export function FriendStage(props:Props){
 const ref=useRef<HTMLDivElement>(null),latest=useRef(props)
 latest.current=props
 useEffect(()=>{
  const root=ref.current!,canvas=root.querySelector('canvas')!,c=canvas.getContext('2d')!
  const art:HTMLImageElement[]=[],abort=new AbortController(),opts={signal:abort.signal}
  const {cast,reduced,quality}=latest.current
  const pets=cast.map(({fighter,lane},i)=>({
   fighter,cat:fighter.sheet==='Doraemon',i,lane,b:root.querySelectorAll('button')[i],
   flight:null as Flight|null,daze:-1,rage:-1,taps:0,
   x:0,y:0,start:0,side:lane?1:-1,dir:lane?-1:1,tap:-999,press:null as Press|null,shot:null as Action|null
  }))
  type Pet=typeof pets[number]
  const helper=pets.find(p=>p.cat)
  const member=(p:Pet)=>latest.current.cast[p.i]
  let swap:{p:Pet;from:number;to:number;start:number}|undefined
  let dirty=true
  let w=0,h=0,s=0,last=0,clock=0,raf=0,next=720,meeting=-1,turn=0
  function layout(){
   dirty=true
   const old=w
   if(old)pause()
   w=innerWidth
   const nav=document.querySelector('.ph-nav')?.getBoundingClientRect()
   h=nav?.height&&nav.top>0?nav.top:innerHeight
   s=petScale*Math.min(w<720?82:112,w/3.8,h/3)
   const d=Math.min(devicePixelRatio||1,[1,1.4,2][quality]??1)
   canvas.width=w*d;canvas.height=h*d;canvas.style.width=w+'px';canvas.style.height=h+'px'
   c.setTransform(d,0,0,d,0,0)
   for(const p of pets){
    p.x=clamp(old?p.x*w/old:w*(p.lane?.74:.26),s*.55,w-s*.55);p.y=h-5
   }
  }
  function pause(){
   next=clock+720;meeting=-1
  }
  const reacting=(p:Pet)=>!!p.flight||clock<p.daze||p.rage>=0
  function enrage(p:Pet){
   p.tap=-999;p.shot=null;p.flight=null;p.daze=-1;p.rage=clock
   p.b.dataset.shots='0'
   p.y=clamp(p.y,s*1.25,h-s*.78)
   pause()
  }
  function change(p:Pet){
   if(swap||pets.some(q=>q.press||reacting(q)))return
   const m=member(p)
   if(m.forms.length<2)return
   if(reduced){m.cycle(m.row);return}
   pause()
   for(const q of pets){q.shot=null;q.tap=-999;delete q.b.dataset.skill}
   p.dir=p.x<w/2?1:-1
   swap={p,from:m.row,to:m.forms[(m.forms.indexOf(m.row)+1)%m.forms.length],start:clock}
  }
  function tap(p:Pet){
   p.taps=clock-p.tap<365?p.taps+1:1
   if(p.taps>=3){enrage(p);return}
   p.tap=clock
   const twice=p.taps===2
   const x=p.x<w/2?w-s*.5:s*.5
   p.dir=x>p.x?1:-1
   p.shot={slot:twice?1:0,age:0,target:{x,y:p.y-s*.72}}
  }
  for(const p of pets){
   const b=p.b
   b.addEventListener('contextmenu',e=>{e.preventDefault();change(p)},opts)
   b.addEventListener('keydown',e=>{
    if(e.key==='ContextMenu'||e.key==='F10'&&e.shiftKey){e.preventDefault();change(p)}
   },opts)
   b.addEventListener('click',e=>{if(!e.detail&&!swap&&!reacting(p)&&!p.press){pause();tap(p)}},opts)
   b.addEventListener('pointerdown',e=>{
    if(e.button!==0||!e.isPrimary||p.press||swap||p.rage>=0)return
    e.preventDefault()
    p.flight=null;p.daze=-1
    const path=new MotionPath()
    path.add(e.clientX,e.clientY,e.timeStamp)
    pause();b.setPointerCapture(e.pointerId);p.shot=null
    p.press={path,dx:p.x-e.clientX,dy:p.y-e.clientY,id:e.pointerId,x:e.clientX,y:e.clientY,time:clock,drag:false,aim:{x:e.clientX,y:e.clientY}}
   },opts)
   b.addEventListener('pointermove',e=>{
    const a=p.press
    if(!a||a.id!==e.pointerId)return
    a.aim={x:e.clientX,y:e.clientY}
    if(clock-a.time<340&&Math.hypot(e.clientX-a.x,e.clientY-a.y)>7)a.drag=true
    if(a.drag){
     for(const q of e.getCoalescedEvents?.()??[])a.path.add(q.clientX,q.clientY,q.timeStamp)
     a.path.add(e.clientX,e.clientY,e.timeStamp)
     p.x=clamp(e.clientX+a.dx,s*.52,w-s*.52);p.y=clamp(e.clientY+a.dy,s*1.2,h-5)
    }
   },opts)
   const cancel=(e:PointerEvent)=>{
    if(e.pointerId===p.press?.id){p.press=null;p.tap=-999;pause()}
   }
   b.addEventListener('lostpointercapture',cancel,opts)
   b.addEventListener('pointercancel',cancel,opts)
   b.addEventListener('pointerup',e=>{
    const a=p.press
    if(!a||a.id!==e.pointerId)return
    p.press=null;pause()
    if(a.drag){
     p.tap=-999
     a.path.add(e.clientX,e.clientY,e.timeStamp)
     const v=a.path.velocity(e.timeStamp)
     if(a.path.spun)enrage(p)
     else if(v&&!reduced){
      p.flight={v,time:0,bounces:0};b.dataset.bounces='0'
     }
     return
    }
    if(clock-a.time<340){tap(p);return}
    p.tap=-999
    if(Math.hypot(a.aim.x-p.x,a.aim.y-p.y+s*.45)<s*.55)a.aim={x:p.x<w/2?w-s*.5:s*.5,y:p.y-s*.6}
    p.dir=a.aim.x>p.x?1:-1
    p.shot={age:Math.min(release-1,clock-a.time-340),slot:2,target:a.aim}
   },opts)
  }
  function tick(now:number){
   if(abort.signal.aborted)return
   raf=requestAnimationFrame(tick)
   const dt=Math.min(70,now-last);last=now
   if(document.querySelector('dialog[open],[aria-modal=true]:not([hidden])'))return
   clock+=dt
   // Inventory may change on another tab during the costume transition.
   if(swap&&(!member(swap.p).forms.includes(swap.to)||member(swap.p).row!==swap.from))swap=undefined
   if(swap&&clock-swap.start>=swapTime){
    if(member(swap.p).row===swap.from)member(swap.p).cycle(swap.from)
    swap=undefined;pause()
   }
   for(const p of pets){
    if(p.flight){
     const f=p.flight
     if(bounce(p,f,dt,w,s*1.2,h-5,s*.52)){
      p.flight=null;p.y=h-5;p.daze=clock+1480;pause()
     }
     p.b.dataset.bounces=String(f.bounces)
    }
    if(p.rage>=0){
     const age=clock-p.rage
     p.b.dataset.shots=String(volleyCount(age))
     if(age>=furyTime){p.rage=-1;pause()}
     else if(!reduced)p.dir=Math.cos(volleyAngle(volleyCount(age)))>=0?1:-1
    }
   }
   const busy=pets.some(p=>p.press||p.shot||reacting(p))
   const auto=!reduced&&!swap&&!busy&&clock>next&&pets.every(p=>meeting>=0||p.y>=h-5)
   const sleep=!reduced&&!auto&&clock%30000>29000
   const animating=!!swap||auto||busy
   if(reduced&&!dirty&&!animating&&pets.every(p=>p.b.dataset.form===String(member(p).row)&&p.b.dataset.action===(sleep?'sleep':'idle')))return
   dirty=false
   c.clearRect(0,0,w,h)
   const pair=pets.length===2
   if(auto&&meeting<0){
    meeting=clock
    for(const p of pets)p.start=p.x
    if(pair){
     pets[0].side=pets[0].x<=pets[1].x?-1:1
     pets[1].side=-pets[0].side
    }else pets[0].side=pets[0].x<w/2?-1:1
   }
   const elapsed=clock-meeting
   const flight=turn%3===0
   const greet=pair&&turn%3===1
   const duration=flight?clamp(w*2.7,2800,4700):clamp(w*1.2,850,2200)
   const happy=auto&&greet&&elapsed>=duration
   for(const p of pets){
    const {b,cat,fighter,press}=p,row=member(p).row
    const hidden=swap&&swap.to&&!swap.p.cat&&cat
    b.hidden=!!hidden
    if(hidden)continue
    if(p.shot&&(p.shot.age+=dt)>end)p.shot=null
    const hold=press&&!press.drag&&clock-press.time>=340
    const shot=hold?{slot:2,age:Math.min(release-1,clock-press.time-340),target:press.aim}:p.shot??undefined
    if(shot)p.dir=shot.target.x>p.x?1:-1
    const fly=auto&&flight&&elapsed<duration
    const running=auto&&!flight&&elapsed<duration
    if(auto){
     const edge=Math.max(s*.61,w*(turn%2?.14:.2))
     const offset=greet?s*.36:w/2-edge
     const goal=w/2+p.side*(flight||!pair?-offset:offset)
     const high=pair?(turn%2===0?cat:!cat):true
     const altitude=Math.min(s*(high?2.25:.84),(h-5-s*1.18)*(high?.94:.31))
     const point=travel(p.start,goal,elapsed/duration,flight?altitude:0)
     p.dir=happy?-p.side:goal>p.start?1:-1
     p.x=point.x
     p.y=h-5-point.lift
    }else if(!press&&!shot&&!swap&&!reacting(p)){
     p.y=reduced?h-5:Math.min(h-5,p.y+dt*s*.004)
    }
    const joy=happy&&elapsed<duration+800
    const y=p.y-(joy?s*.11*Math.abs(Math.sin((elapsed-duration)*Math.PI/400)):0)
    const swapping=swap?.p===p
    const spun=press?.path.spun||clock<p.daze
    const angry=p.rage>=0
    if(p.flight||spun||angry){
     c.save();c.translate(p.x,y-s*.5)
     if(!reduced)c.rotate(p.flight?p.flight.time*.012*p.dir:Math.sin(clock*(angry?.043:.012))*(angry?.08:.24))
     c.translate(0,s*.5);c.scale(s*p.dir/100,s/100)
     actor(c,art,cat,row,angry?'cast':p.flight?'raise':'stand',clock)
     c.restore()
     if(spun)dizzy(c,p,s,reduced?0:clock)
     if(angry)fury(c,p,s,clock-p.rage,moveFor(fighter,row,0).color)
    }else if(swapping&&swap){
     c.save();c.translate(p.x,y);c.scale(s*p.dir/100,s/100)
     dress(c,art,cat,swap.from,swap.to,clock-swap.start,helper?member(helper).row:0)
     c.restore()
    }else paintFriend(c,{fighter,art,row,pos:{x:p.x,y},dir:p.dir,size:s,time:reduced?0:clock,quality,
     frame:joy?9:fly?10:running?4:0,shot,rest:sleep&&!animating})
    b.dataset.action=p.flight?'bounce':spun?'dizzy':angry?'fury':swapping?cat?'pocket':'door':shot?'cast':press?.drag?'drag':joy?'high-five':fly?'fly':running?'run':sleep&&!animating?'sleep':'idle'
    if(shot)b.dataset.skill=moveFor(fighter,row,shot.slot).name
    else delete b.dataset.skill
    if(b.dataset.form!==String(row)||b.dataset.unlocked!==String(member(p).forms.length)){
     b.dataset.unlocked=String(member(p).forms.length)
     b.dataset.form=String(row)
     b.title=[fighter.name+' · '+names[row],...['Bấm','Bấm đúp','Giữ'].map((l,i)=>l+' '+moveFor(fighter,row,i).name),
      'Kéo và thả nhanh để ném','Xoay rồi thả hoặc bấm nhanh 3 lần để chọc giận',
      member(p).forms.length>1?'Chuột phải để đổi skin':'Mua skin trong cửa hàng'].join(' · ')
    }
    b.style.width=s*.75+'px';b.style.height=s*.94+'px'
    b.style.transform='translate('+(p.x-s*.375)+'px,'+(y-s*.94)+'px)'
   }
   if(happy){
    c.textAlign='center';c.font='bold '+s*.26+'px sans-serif';c.fillStyle='#f34274'
    c.fillText('♥',w/2,h-s*(1.2+.11*Math.sin(elapsed/240)))
   }
   if(auto&&elapsed>=duration+(greet?800:0)){
    turn++;meeting=-1;next=clock+(greet?260:620)
   }
  }
  layout()
  window.addEventListener('resize',layout,opts);window.addEventListener('lumi-pet-layout',layout,opts)
  loadForm(cast[0].fighter,0,art).then(()=>{if(!abort.signal.aborted)raf=requestAnimationFrame(tick)})
  return ()=>{abort.abort();cancelAnimationFrame(raf)}
 },[props.reduced,props.quality])
 return createPortal(<div ref={ref} className="kurama-stage" data-team="friends">
  <canvas className="kurama-fx" aria-hidden="true"/>
  {props.cast.map(({fighter})=><button key={fighter.id} data-pet={fighter.id} aria-label={fighter.name} hidden type="button" className="kurama-grip"/>)}
 </div>,document.body)
}
