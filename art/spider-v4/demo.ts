import {yyyArt,durations} from '../../frontend/yyy-art'
import {swingPoint} from '../../frontend/yyy-motion'
import {travelTo,renderTravel} from '../../frontend/yyy-travel'
const canvas=document.querySelector('canvas')!,c=canvas.getContext('2d')!
const el=(id:string)=>document.getElementById(id) as HTMLSelectElement
const scrub=document.querySelector('input')!
let dir=1,rate=1,paused=false,time=0,last=0,aim={x:540,y:94}
const b={w:960,top:38,floor:500,s:128}
const reset=()=>{time=0}
el('form').onchange=el('move').onchange=reset
el('flip').onclick=()=>{dir*=-1}
el('speed').onclick=()=>{rate=rate===1?.5:1;el('speed').textContent=rate===1?'1×':'0,5×'}
function pause(v){paused=v;el('play').textContent=v?'Phát':'Tạm dừng'}
el('play').onclick=()=>pause(!paused)
canvas.onpointerdown=e=>{aim={x:e.offsetX*960/canvas.clientWidth,y:e.offsetY*540/canvas.clientHeight};reset();pause(false)}
let duration=6000
scrub.oninput=()=>{pause(true);time=+scrub.value*duration/1000}
yyyArt(c).then(art=>{
 if(location.search.includes('grid')){
  document.body.className='grid'
  canvas.height=624
  for(let row=0;row<4;row++)for(let i=0;i<6;i++)art.rig(row,{x:i*160+80,y:row*156+147},1,124,{mode:['idle','run','climb','cling','hang','charge'][i],time:330,phase:1,angle:i===4?Math.PI:0,aim:{x:900,y:0}})
  return
 }
 function frame(now){
  const row=el('form').selectedIndex,m=el('move').selectedIndex
  duration=m===0?7650:m===1?2600:m===6?2200:durations[m-2]+980
  if(!paused)time=(time+Math.min(60,now-last)*rate)%duration
  last=now;scrub.value=String(1000*time/duration)
  c.clearRect(0,0,960,540);c.fillStyle='#276356';c.fillRect(0,0,960,38);c.fillStyle='white';c.font='bold 18px system-ui';c.fillText('LUMI',20,25)
  const p={x:dir>0?234:726,y:500},s=b.s
  if(m===0){
   let a=travelTo('run',p,dir,0,b,true)
   while(a){
    const end=a.start+a.ms
    const next=renderTravel(c,art,a,Math.min(time,end),b,row,p)
    if(time<end)break
    if(!next){c.clearRect(0,38,960,502);art.rig(row,p,-dir,s,{mode:'idle',time});break}
    c.clearRect(0,38,960,502);a=next
   }
  }else if(m===1){
   const d=time/duration*550;p.x+=dir*d
   art.rig(row,p,dir,s,{mode:'run',time,phase:d/s*2*Math.PI})
  }else if(m===6)art.morph(0,row||1,Math.min(1,time/900),{x:480,y:445},dir,290)
  else{
   const slot=m-2,t=time-500,target=slot===2&&!row?aim:{x:p.x+dir*s*(slot===0?1.55:2.6),y:425}
   if(slot===2&&!row){
    const d=target.x>=p.x?1:-1
    if(t<0)art.charge(row,p,d,s,target)
    else{
     let q
     for(let age=0;age<=Math.min(t,1640);age+=10){
      q=swingPoint(p,target,age,b)
      if(q.wall||age+10>Math.min(t,1640))break
     }
     if(!q.wall)art.swing(p,d,s,target,Math.min(t,1640),b)
     if(q.wall){c.clearRect(0,38,960,502);art.rig(0,q,d,s,{mode:'cling',time})}
    }
   }else if(t<0&&slot===2)art.charge(row,p,dir,s,target)
   else if(t>=0&&t<durations[slot])art.attack(row,slot,t,p,dir,s,target)
   else art.rig(row,p,dir,s,{mode:'idle',time})
  }
  requestAnimationFrame(frame)
 }
 requestAnimationFrame(frame)
})
