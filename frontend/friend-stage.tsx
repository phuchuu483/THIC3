import {travel} from './friend-motion'
import {useRef,useEffect} from 'react'
import {createPortal} from 'react-dom'
import type {Fighter} from '../pixel-pets.mjs'
import {loadForm,moveFor,type Action} from './fighter-art'
import {paintFriend,dress,swapTime} from './friend-art'
import {end,release} from './ninjaSkills'

type Member={fighter:Fighter;lane:number;row:number;forms:number[];cycle:(row:number)=>boolean}
type Props={cast:Member[];quality:number;reduced:boolean}
type Press={id:number;x:number;y:number;time:number;drag:boolean;aim:{x:number;y:number}}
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
   s=Math.min(w<720?82:112,w/3.8,h/3)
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
  function change(p:Pet){
   if(swap||pets.some(q=>q.press))return
   const m=member(p)
   if(reduced){m.cycle(m.row);return}
   pause()
   for(const q of pets){q.shot=null;q.tap=-999;delete q.b.dataset.skill}
   p.dir=p.x<w/2?1:-1
   swap={p,from:m.row,to:m.forms[(m.forms.indexOf(m.row)+1)%m.forms.length],start:clock}
  }
  function tap(p:Pet){
   const twice=clock-p.tap<365
   p.tap=twice?-999:clock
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
   b.addEventListener('click',e=>{if(!e.detail&&!swap){pause();tap(p)}},opts)
   b.addEventListener('pointerdown',e=>{
    if(e.button!==0||p.press||swap)return
    pause();b.setPointerCapture(e.pointerId);p.shot=null
    p.press={id:e.pointerId,x:e.clientX,y:e.clientY,time:clock,drag:false,aim:{x:e.clientX,y:e.clientY}}
   },opts)
   b.addEventListener('pointermove',e=>{
    const a=p.press
    if(!a||a.id!==e.pointerId)return
    a.aim={x:e.clientX,y:e.clientY}
    if(clock-a.time<340&&Math.hypot(e.clientX-a.x,e.clientY-a.y)>7)a.drag=true
    if(a.drag){
     p.x=clamp(e.clientX,s*.52,w-s*.52);p.y=clamp(e.clientY+s*.45,s*1.35,h-5)
    }
   },opts)
   b.addEventListener('lostpointercapture',e=>{if(e.pointerId===p.press?.id)p.press=null},opts)
   b.addEventListener('pointerup',e=>{
    const a=p.press
    if(!a||a.id!==e.pointerId)return
    p.press=null;pause()
    if(a.drag){p.tap=-999;return}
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
   if(swap&&clock-swap.start>=swapTime){
    if(member(swap.p).row===swap.from)member(swap.p).cycle(swap.from)
    swap=undefined;pause()
   }
   const auto=!reduced&&!swap&&clock>next&&pets.every(p=>!p.press&&!p.shot&&(meeting>=0||p.y>=h-5))
   const sleep=!reduced&&!auto&&clock%30000>29000
   const animating=!!swap||auto||pets.some(p=>p.press||p.shot)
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
    }else if(!reduced&&!press&&!shot&&!swap){
     p.y=Math.min(h-5,p.y+dt*s*.004)
    }
    const joy=happy&&elapsed<duration+800
    const y=p.y-(joy?s*.11*Math.abs(Math.sin((elapsed-duration)*Math.PI/400)):0)
    const swapping=swap?.p===p
    if(swapping&&swap){
     c.save();c.translate(p.x,y);c.scale(s*p.dir/100,s/100)
     dress(c,art,cat,swap.from,swap.to,clock-swap.start,helper?member(helper).row:0)
     c.restore()
    }else paintFriend(c,{fighter,art,row,pos:{x:p.x,y},dir:p.dir,size:s,time:reduced?0:clock,quality,
     frame:joy?9:fly?10:running?4:0,shot,rest:sleep&&!animating})
    b.dataset.action=swapping?cat?'pocket':'door':shot?'cast':press?.drag?'drag':joy?'high-five':fly?'fly':running?'run':sleep&&!animating?'sleep':'idle'
    if(shot)b.dataset.skill=moveFor(fighter,row,shot.slot).name
    else delete b.dataset.skill
    if(b.dataset.form!==String(row)){
     b.dataset.form=String(row)
     b.title=[fighter.name+' · '+names[row],...['Bấm','Bấm đúp','Giữ'].map((l,i)=>l+' '+moveFor(fighter,row,i).name),
      cat?'Chuột phải để lấy bảo bối từ túi':'Chuột phải để nhận bảo bối từ Doraemon'].join(' · ')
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
