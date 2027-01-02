import {clamp,type Point} from './fighter-motion'

type Brush=CanvasRenderingContext2D
export const durations=[1100,1050,1640,3000]
const tau=2*Math.PI
const colors=['#ecf8ff','#403e70','#ffcc52','#cda2ff']
const ease=(u:number)=>.5-.5*Math.cos(Math.PI*clamp(u,0,1))
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
export function thread(c:Brush,a:Point,b:Point,bend=0,color=colors[0],weight=2){
 c.beginPath();c.moveTo(a.x,a.y)
 c.quadraticCurveTo((a.x+b.x)/2,(a.y+b.y)/2+bend,b.x,b.y)
 c.strokeStyle='#21174598';c.lineWidth=weight+1.6;c.stroke()
 c.strokeStyle=color;c.lineWidth=weight;c.stroke()
}
function web(c:Brush,p:Point,r:number,color:string){
 c.save();c.translate(p.x,p.y)
 for(let j=0;j<8;j++){
  c.rotate(tau/8)
  c.beginPath();c.moveTo(0,0);c.lineTo(r,0)
  for(const d of [.38,.67,.94]){
   c.moveTo(d*r,0);c.quadraticCurveTo(.67*d*r,.28*d*r,.707*d*r,.707*d*r)
  }
  c.lineWidth=2.4;c.strokeStyle='#39266e88';c.stroke()
  c.lineWidth=1.2;c.strokeStyle=color;c.stroke()
 }
 c.restore()
}
export async function yyyArt(c:Brush){
 const image=new Image()
 image.src='/assets/yyy-motion.webp'
 await image.decode()
 // All cells share a foot pivot and one wrist anchor. Mirror around the pivot.
 function pose(row:number,frame:number,p:Point,dir:number,s:number,angle=0){
  c.save();c.translate(p.x,p.y-s/2);c.rotate(angle);c.scale(dir*s/240,s/240)
  c.drawImage(image,320*frame,280*row,320,280,-136,-138,320,280)
  c.restore()
 }
 // Use the upper body from the approved pose. Plant alternate feet along the route.
 function stride(row:number,p:Point,dir:number,s:number,distance:number,wall=false){
  const phase=distance/s/.84
  const bob=Math.abs(Math.sin(phase*tau))*.035
  const cloth=['#163790','#151a31','#b1111d','#553896'][row]
  const boot=['#ed152b','#222e49','#ffbc40','#966dff'][row]
  c.save();c.translate(p.x,p.y-s/2)
  if(wall)c.rotate(-dir*Math.PI/2)
  c.scale(s*dir,s)
  c.lineCap='round';c.lineJoin='round'
  for(const side of [0,.5]){
   const u=(phase+side)%1,air=u>=.5
   const x=air?-.21+.42*ease((u-.5)*2):.21-u*.84
   const y=.45-(air?.125*Math.sin((u-.5)*tau):0)
   const hip=.18-bob,dx=x,dy=y-hip,d=Math.hypot(dx,dy)
   const bend=Math.sqrt(Math.max(0,.2**2-d*d*.25))
   const kx=x/2+bend*dy/d,ky=(hip+y)/2-bend*dx/d
   for(const stroke of [true,false]){
    c.beginPath();c.moveTo(0,hip);c.lineTo(kx,ky);c.lineTo(x,y)
    c.lineWidth=stroke?.132:.105;c.strokeStyle=stroke?'#080b25':cloth;c.stroke()
    c.beginPath();c.moveTo(mix(kx,x,.45),mix(ky,y,.45));c.lineTo(x,y);c.lineTo(x+.065,y)
    c.lineWidth=stroke?.108:.09;c.strokeStyle=stroke?'#090d25':boot;c.stroke()
   }
  }
  c.translate(0,-bob);c.rotate(.12)
  c.beginPath();c.rect(-.7,-.6,1.5,.81);c.clip()
  c.drawImage(image,0,row*280,320,280,-136/240,-138/240,320/240,280/240)
  c.restore()
 }
 function morph(from:number,to:number,u:number,p:Point,dir:number,s:number){
  if(u>=1){pose(to,0,p,dir,s);return}
  const y=p.y+s*(.1-1.22*ease(u))
  c.save();c.beginPath();c.rect(p.x-s,p.y-s*1.2,2*s,y-p.y+s*1.2);c.clip()
  pose(from,1,p,dir,s);c.restore()
  c.save();c.beginPath();c.rect(p.x-s,y,2*s,s*1.3);c.clip()
  pose(to,u>.85?0:1,p,dir,s);c.restore()
  c.save();c.globalAlpha=Math.sin(Math.PI*u)
  c.shadowBlur=12;c.shadowColor=colors[to]
  for(let i=0;i<14;i++){
   const a=i*tau/14+u*5
   c.fillStyle=colors[to];c.beginPath()
   c.arc(p.x+s*.47*Math.cos(a),y+s*.11*Math.sin(a),s*(to===1?.068:.026),0,tau);c.fill()
  }
  c.restore()
 }
 function charge(row:number,p:Point,dir:number,s:number,aim:Point){
  pose(row,1,p,dir,s)
  for(const side of [-1,1])thread(c,{x:p.x+side*dir*s*.18,y:p.y-s*.38},{x:p.x+side*s*.9,y:p.y-s*.88},4,colors[row])
  c.save();c.setLineDash([5,7])
  thread(c,{x:p.x,y:p.y-s*.42},aim,-s*.35,colors[row],1)
  c.restore();web(c,aim,s*.14,colors[row])
 }
 function attack(row:number,slot:number,t:number,p:Point,dir:number,s:number,target:Point,reduced=false){
  const color=colors[row],q={...p},duration=durations[slot]
  const wrist={x:p.x+dir*s*.31,y:p.y-s*.54}
  let frame=2,angle=0
  c.save()
  if(slot===3){
   for(let i=0;i<20;i++){
    const u=(t-i*140)/330
    if(u<0||u>1)continue
    const a=tau*i/20,r=s*(.18+u*2.25)
    const end={x:wrist.x+Math.cos(a)*r,y:wrist.y+Math.sin(a)*r}
    c.globalAlpha=1-u*.75
    thread(c,wrist,end,7,color);web(c,end,s*.105,color)
   }
   c.globalAlpha=1
  }else if(slot===1){
   for(let i=0;i<2;i++){
    const u=clamp((t-i*185)/275,0,1)
    if(!u)continue
    c.globalAlpha=clamp((duration-t)/320,0,1)
    thread(c,wrist,{x:mix(wrist.x,target.x,u),y:mix(wrist.y,target.y,u)},(i?1:-1)*s*.15,color)
    if(u===1)web(c,target,s*(i?.38:.24),color)
   }
  }else if(slot===0){
   const pull=ease((t-220)/250),reach=ease(t/210)
   const hit={x:mix(wrist.x,mix(target.x,p.x+dir*s*.79,pull),reach),y:mix(wrist.y,p.y-s*.54,reach)}
   if(t<480)thread(c,wrist,hit,12*(1-pull),color)
   else{
    frame=t>750?3:Math.floor(t/85)%2?1:2
    if(!reduced)q.x+=dir*s*.26*Math.sin(Math.PI*(t-480)/620)
    if(t>750)hit.y-=s*.55*ease((t-750)/350)
   }
   web(c,hit,s*(t>750?.24:.14),color)
  }else{
   const u=ease(t/610),after=clamp((t-610)/1030,0,1)
   const back=ease((t-850)/790)
   const width=c.canvas.width/c.getTransform().a,height=c.canvas.height/c.getTransform().d
   const dest={x:clamp(target.x-dir*s*.33,s*.58,width-s*.58),y:clamp(target.y+s*.39,s,height)}
   if(row===1){
    const slam=Math.sin(Math.PI*after)
    for(let i=-2;i<=2;i++){
     const root={x:target.x+i*s*.36,y:p.y}
     thread(c,root,{x:mix(root.x,target.x,u),y:mix(root.y,target.y,u)-slam*s*.52},-s*.8*u,color,7)
    }
    if(after>0)web(c,{x:target.x,y:target.y-slam*s*.52},s*.26,color)
   }else if(row===3){
    for(let i=0;i<6;i++){
     const a=tau*i/6+t*.002,d=s*(1.06-.7*u)
     const portal={x:target.x+d*Math.cos(a),y:target.y+d*Math.sin(a)}
     web(c,portal,s*.12,color);thread(c,portal,target,8,color)
    }
   }else if(!reduced){
    q.x=mix(p.x,dest.x,u*(1-back));q.y=mix(p.y,dest.y,u*(1-back))
    if(row===2)q.y=Math.max(s,q.y-s*1.6*Math.sin(Math.PI*u))
    else thread(c,{x:p.x,y:p.y-s/2},{x:q.x,y:q.y-s/2},10,color)
    frame=t<150?1:t<850?3:1
    angle=dir*tau*back
   }
   if(t>=610){c.globalAlpha=1-after;web(c,target,s*(.4+after*.85),color)}
  }
  c.restore()
  pose(row,reduced?2:frame,q,dir,s,angle)
  return q
 }
 return {pose,morph,attack,charge,stride}
}

export async function yyyPreview(c:Brush,row:number,mode:string){
 const art=await yyyArt(c)
 return (time:number)=>{
  const t=time%2400,p={x:165,y:306},s=157
  c.clearRect(0,0,640,360)
  if(mode==='Biến hình'){
   const reverse=Math.floor(time/2400)%2
   art.morph(reverse?row:0,reverse?0:row,Math.min(1,t/1000),{x:320,y:310},1,220)
  }else if(mode==='Di chuyển'){
   const dir=Math.floor(time/2400)%2?-1:1
   const u=ease(t/2400)
   p.x=320+dir*(u-.5)*382;p.y-=104*Math.sin(Math.PI*u)
   thread(c,{x:320,y:0},{x:p.x+dir*s*.31,y:p.y-s*.54},0)
   art.pose(row,2,p,dir,s)
  }else{
   const elapsed=time%12000,slot=Math.floor(elapsed/3000),age=elapsed%3000
   if(age<durations[slot])art.attack(row,slot,age,p,1,s,{x:447,y:198})
   else art.pose(row,0,p,1,s)
  }
 }
}
