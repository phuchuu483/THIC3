import {useEffect,useRef} from 'react'
import {createPortal} from 'react-dom'
import {effect,clamp,nextEffect,palettes} from './spirit-effects'

// Origin in the approved, bottom-aligned 240px portrait. Anchor on paw, muzzle or horns.
const anchors:Record<string,number[]>={
 mouse:[29,-51],buffalo:[23,-75],tiger:[37,-48],rabbit:[35,-52],cat:[38,-47],
 dragon:[31,-46],snake:[30,-59],horse:[41,-57],goat:[36,-62],
 monkey:[35,-55],rooster:[20,-64],dog:[39,-47],pig:[36,-54]
}
type C=CanvasRenderingContext2D
const wings=(s:string,e:number)=>s==='rooster'||s==='dragon'&&(e===0||e===2)
const backwards=(s:string,e:number)=>s==='dragon'&&(e===2||e===4)||s==='pig'&&(e===1||e===4)
function picture(s:string,e:number){
 const img=new Image()
 img.src='/assets/'+(e?'skin-spirit-'+s+'-'+e:'pet-spirit-'+s)+'.webp'
 return img
}
function paint(c:C,img:HTMLImageElement,s:string,e:number,time:number,phase:number,mode:number,age:number,
               range:number,rotation:number,dizzy:boolean,moving:boolean){
 const [x,y]=anchors[s],fly=wings(s,e),[dark,light]=palettes[e]
 const stride=Math.sin(phase),charge=age>=0&&age<400?age/400:0
 const recoil=age>=400&&age<700?Math.sin((age-400)*Math.PI/300):0
 const jump=moving&&!fly&&s!=='snake'?Math.abs(stride)*(s==='rabbit'?14:5):0
 c.save()
 if(moving){
  for(let i=0;i<6;i++){
   const u=(i/6+time/780)%1
   c.globalAlpha=1-u;c.fillStyle=i%2?light:dark
   c.beginPath();c.ellipse(-24-43*u,-8-14*u+5*Math.sin(u*6+i),4-u*3,2.4,-.55,0,Math.PI*2);c.fill()
  }
  c.globalAlpha=1
 }
 c.translate(-recoil*5,-jump-50);c.rotate(rotation+(moving?stride*.045:0)-.09*charge+.07*recoil)
 c.translate(0,50)
 c.save()
 if(backwards(s,e))c.scale(-1,1)
 const lift=charge*.08+(moving?0.02*Math.sin(time/160):0)
 c.scale(1+lift,1-lift)
 if(img.naturalWidth){
  // Leave the painted contact shadow on the ground when the pet takes flight.
  const crop=fly ? (s==='rooster' ? 5 : 7) : 0
  c.drawImage(img,0,0,img.naturalWidth,img.naturalHeight-crop,-50,-100,100,100-crop*100/img.naturalHeight)
 }
 c.restore()
 if(dizzy){
  for(let j=0;j<3;j++){
   c.fillStyle='#ffc320';c.font='bold 18px sans-serif'
   c.fillText('★',Math.sin(time/135+j*2.094)*29-8,-88+Math.cos(time/135+j*2.094)*8)
  }
 }
 if(age>=0){
  c.translate(x,y)
  effect(c,e,mode,age,range,-y+jump,fly)
 }
 c.restore()
}
export async function previewSpirit(c:C,s:string,e:number,mode:string){
 const img=picture(s,e)
 await img.decode()
 return (ms:number)=>{
  const skills=mode==='Kỹ năng'
  c.clearRect(0,0,640,360);c.save()
  c.translate(skills?124:320-183*Math.cos(ms/1050),274-(wings(s,e)?54*Math.sin(ms/560):0))
  c.scale(!skills&&Math.sin(ms/1050)<0?-1.9:1.9,1.9)
  paint(c,img,s,e,ms,ms/113,Math.floor(ms/3400)%3,skills?ms%3400:-1,196,0,false,true)
  c.restore()
 }
}
type Props={species:string;row:number;lane:number;reduced:boolean}
export function SpiritStage({species:s,row:e,lane,reduced}:Props){
 const canvas=useRef<HTMLCanvasElement>(null),grip=useRef<HTMLButtonElement>(null)
 useEffect(()=>{
  const node=canvas.current!,button=grip.current!,c=node.getContext('2d')!
  const img=picture(s,e),fly=wings(s,e),abort=new AbortController(),opt={signal:abort.signal}
  let w=0,h=0,size=0,x=0,y=0,dir=lane?-1:1,frame=0,last=0,time=0,phase=0
  let vx=0,vy=0,spin=0,angle=0,dizzyUntil=0,fall=false
  let next=5000+5000*Math.random(),mode=-1,started=-1,range=170
  let drag:{id:number;dx:number;dy:number;at:number;heading?:number;turn:number;distance:number}|undefined
  const floor=()=>h-size/2
  function bounds(){
   x=clamp(x,size/2,w-size/2);y=clamp(y,size/2,floor())
  }
  function layout(){
   const rect=document.querySelector('.ph-nav')?.getBoundingClientRect()
   const old=w
   w=innerWidth;h=(rect?.height&&rect.top>0?rect.top:innerHeight)-6
   size=Math.min(w<720?78:104,w/3,h/3)
   x=old?x*w/old:w*(lane ? .76 : .24)
   if(!old||(!drag&&!fall&&!fly))y=floor()
   bounds()
   const dpr=Math.min(devicePixelRatio||1,1.5)
   node.width=w*dpr;node.height=h*dpr
   node.style.width=w+'px';node.style.height=h+'px'
   c.setTransform(dpr,0,0,dpr,0,0)
   button.style.width=button.style.height=size*.8+'px'
  }
  layout()
  const observer=new ResizeObserver(layout)
  const nav=document.querySelector('.ph-nav')
  if(nav)observer.observe(nav)
  window.addEventListener('resize',layout,opt)
  function release(cancel=false){
   if(!drag)return
   const {id,turn,at,distance}=drag
   drag=undefined
   if(button.hasPointerCapture(id))button.releasePointerCapture(id)
   if(cancel||performance.now()-at>110)vx=vy=0
   if(!cancel&&Math.abs(turn)>5){
    spin=Math.sign(turn)*.016;vx*=.32;vy*=.32
    dizzyUntil=time+1600
   }
   fall=!reduced&&distance>0
   if(reduced){y=floor();angle=spin=0}
   next=time+5000+Math.random()*5000
  }
  button.addEventListener('pointerdown',ev=>{
   if(ev.button!==0||drag)return
   ev.preventDefault();button.setPointerCapture(ev.pointerId)
   drag={id:ev.pointerId,dx:x-ev.clientX,dy:y-ev.clientY,at:performance.now(),turn:0,distance:0}
   fall=false;started=-1;dizzyUntil=angle=spin=vx=vy=0
  },opt)
  button.addEventListener('pointermove',ev=>{
   if(!drag||drag.id!==ev.pointerId)return
   const now=performance.now(),dt=Math.max(8,now-drag.at)
   const dx=ev.clientX+drag.dx-x,dy=ev.clientY+drag.dy-y
   const dist=Math.hypot(dx,dy)
   if(dist<2)return
   const heading=Math.atan2(dy,dx)
   if(drag.heading!==undefined){
    const a=heading-drag.heading,delta=Math.atan2(Math.sin(a),Math.cos(a))
    if(Math.abs(delta)<1.65)drag.turn+=delta
   }
   drag.heading=heading;drag.at=now;drag.distance+=dist
   vx=clamp(dx/dt,-1.6,1.6);vy=clamp(dy/dt,-1.6,1.6)
   x+=dx;y+=dy;bounds()
   if(!reduced&&drag.distance>size)angle=drag.turn
  },opt)
  button.addEventListener('pointerup',ev=>{if(drag?.id===ev.pointerId)release()},opt)
  for(const event of ['pointercancel','lostpointercapture'])button.addEventListener(event,()=>release(true),opt)
  button.addEventListener('contextmenu',ev=>ev.preventDefault(),opt)
  window.addEventListener('blur',()=>release(true),opt)
  window.addEventListener('keydown',ev=>{if(ev.key==='Escape')release(true)},opt)
  function tick(now:number){
   if(reduced&&!drag&&last&&now-last<160){frame=requestAnimationFrame(tick);return}
   const dt=last?Math.min(40,now-last):0
   time+=dt;last=now
   if(!drag&&fall){
    vy+=dt*.003;x+=vx*dt;y+=vy*dt
    if(x<size/2||x>w-size/2)vx*=-.72
    if(y<size/2)vy=Math.abs(vy)*.72
    if(y>=floor()){
     if(vy>.65||Math.abs(vx)>.7)dizzyUntil=time+1250
     vy*=-.46;vx*=.68
     if(Math.abs(vy)<.15&&Math.abs(vx)<.12)fall=false
    }
    bounds()
   }
   if(!drag){
    spin*=Math.exp(-dt/225)
    if(Math.abs(spin)>.002)angle+=spin*dt
    else angle=Math.atan2(Math.sin(angle),Math.cos(angle))*Math.exp(-dt/110)
   }
   const moving=!reduced&&!drag&&!fall&&time>=dizzyUntil
   if(moving){
    const pace=fly ? .107 : s==='snake' ? .047 : s==='rabbit' ? .092 : .073
    // Keep the complete burst in front of a walking pet on narrow screens.
    const speed=started<0?pace:Math.min(pace,size*.00037)
    x+=dir*speed*dt;phase+=dt*speed/(size*.09)
    if(x<=size/2||x>=w-size/2)dir=x<=size/2?1:-1
    const target=fly?floor()-(h-size)*(.48+.39*Math.sin(2*Math.PI*x/w+lane)+.055*Math.sin(time/300)):floor()
    y+=clamp(target-y,-dt*.32,dt*.32)
    bounds()
    if(time>=next){
     const room=(dir>0?w-x:x)-size*.45
     if(room>Math.min(size*2.65,w*.58)){
      mode=nextEffect(mode);started=time;next=time+5000+Math.random()*5000
      range=clamp(room*100/size-136,65,205)
     }
    }
   }
   if(started>=0&&time-started>3100)started=-1
   c.clearRect(0,0,w,h);c.save()
   c.translate(x,y+size/2);c.scale(dir*size/100,size/100)
   paint(c,img,s,e,time,phase,mode,started<0?-1:time-started,range,angle,time<dizzyUntil,moving)
   c.restore()
   button.style.transform='translate3d('+(x-size*.4)+'px,'+(y-size*.4)+'px,0)'
   frame=requestAnimationFrame(tick)
  }
  frame=requestAnimationFrame(tick)
  return ()=>{abort.abort();observer.disconnect();cancelAnimationFrame(frame)}
 },[s,e,lane,reduced])
 return createPortal(<div className="kurama-stage" data-spirit={s}>
  <canvas ref={canvas} className="kurama-fx" aria-hidden="true"/>
  <button type="button" ref={grip} className="kurama-grip" aria-label="Kéo linh thú" style={{cursor:'grab'}}/>
 </div>,document.body)
}
