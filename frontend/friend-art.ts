import type {Params} from './fighter-art'
import {contact,release,end} from './ninjaSkills'

type C=CanvasRenderingContext2D
const tau=Math.PI*2
const unit=(n:number)=>Math.max(0,Math.min(1,n))
function star(c:C,x:number,y:number,r:number,color:string,angle=0){
 c.beginPath()
 for(let j=0;j<10;j++){
  const a=angle+j*Math.PI/5,d=j%2?r*.48:r
  c.lineTo(x+d*Math.sin(a),y-d*Math.cos(a))
 }
 c.closePath();c.strokeStyle='#fff';c.lineWidth=1.6;c.stroke();c.fillStyle=color;c.fill()
}
function portal(c:C,x:number,y:number,k:number){
 c.save();c.translate(x,y);c.scale(k,k)
 c.fillStyle='#512b94';c.fillRect(-24,-44,48,88)
 c.strokeStyle='#fb69a5';c.lineWidth=5;c.strokeRect(-24,-44,48,88)
 c.fillStyle='#ffadc8';c.beginPath();c.moveTo(-24,-44);c.lineTo(-48,-52)
 c.lineTo(-48,52);c.lineTo(-24,44);c.fill();c.stroke()
 c.fillStyle='#ffdd45';c.beginPath();c.arc(-41,3,4,0,tau);c.fill();c.restore()
}
function gadget(c:C,o:Params,cat:boolean){
 const {age,slot,target}=o.shot!
 const tx=(target.x-o.pos.x)*o.dir*100/o.size,ty=(target.y-o.pos.y)*100/o.size
 const x=slot===2?0:cat?39:slot?39:36,y=slot===2?-110:cat?-35:slot?-73:-65
 const u=unit((age-release)/(contact-release)),charge=unit(age/release),fade=unit((end-age)/(end-contact))
 const color=(cat?['#ff69a9','#00baff','#ff68af']:['#178fea','#ffb108','#975aff'])[slot]
 c.globalAlpha=fade
 if(slot===2&&cat)portal(c,57,-53,charge)
 if(age<release){
  if(!cat&&slot===0)return
  for(let i=0;i<6;i++){
   const a=age*.006+i*tau/6,r=28-15*charge
   star(c,x+r*Math.sin(a),y+r*Math.cos(a),3+charge*2,color,a)
  }
  return
 }
 const sx=cat&&slot===2?57:x,sy=cat&&slot===2?-53:y
 const dx=tx-sx,dy=ty-sy,len=Math.hypot(dx,dy),angle=Math.atan2(dy,dx)
 c.save();c.translate(sx,sy);c.rotate(angle)
 if(cat&&slot===0){
  const l=len*u,w=4+26*u
  const g=c.createLinearGradient(0,-w,0,w)
  g.addColorStop(0,'#ff5094aa');g.addColorStop(.5,'#fff9bddd');g.addColorStop(1,'#ff5094aa')
  c.fillStyle=g;c.strokeStyle=color;c.lineWidth=1.6
  c.beginPath();c.moveTo(0,-4);c.lineTo(l,-w);c.lineTo(l,w);c.lineTo(0,4);c.closePath();c.fill();c.stroke()
 }else if(cat&&slot===1){
  for(let i=0;i<6;i++){
   const v=u-i*.075
   if(v<0)continue
   c.beginPath();c.ellipse(v*len,0,6+7*v,11+16*v,0,0,tau)
   c.lineWidth=5;c.strokeStyle=color;c.stroke();c.lineWidth=2.5;c.strokeStyle='white';c.stroke()
  }
 }else if(!slot){
  const h=Math.min(55,len*.21)
  c.translate(len*u,-h*Math.sin(Math.PI*u));c.rotate(Math.atan2(-h*Math.PI*Math.cos(Math.PI*u),len))
  c.strokeStyle=color;c.lineWidth=1.6;c.fillStyle='white'
  c.beginPath();c.moveTo(21,0);c.lineTo(-17,-12);c.lineTo(-10,0);c.lineTo(-17,12);c.closePath();c.fill();c.stroke()
  c.beginPath();c.moveTo(-10,0);c.lineTo(21,0);c.stroke()
 }else if(!cat&&slot===2){
  c.restore();c.save()
  for(let j=-1;j<=1;j++){
   const v=u*(1+.16*j*(1-u)),mx=tx+j*23-110*(1-v),my=ty-210*(1-v)
   const g=c.createLinearGradient(mx-35,my-67,mx,my);g.addColorStop(0,'#975aff00');g.addColorStop(1,color)
   c.strokeStyle=g;c.lineWidth=12;c.beginPath();c.moveTo(mx-35,my-67);c.lineTo(mx,my);c.stroke()
   star(c,mx,my,14,'#ffc839',v*6+j)
  }
 }else{
  for(let j=-2;j<=2;j++){
   const v=u+.25*j*u*(1-u)
   star(c,len*v,Math.sin(Math.PI*u)*j*15,10-Math.abs(j),j%2?'#ffcf32':color,v*7)
  }
 }
 c.restore()
 if(age>=contact){
  if(cat&&slot===2)portal(c,tx,ty,fade)
  for(let i=0;i<9;i++){
   const a=i*tau/9,r=10+54*(1-fade)
   star(c,tx+r*Math.cos(a),ty+r*Math.sin(a),8*fade,color,a)
  }
 }
}
export function paintFriend(c:C,o:Params){
 const {frame,shot,pos,size,time,dir}=o,cat=o.fighter.sheet==='Doraemon'
 const running=frame>=4&&frame<=8
 const pose=shot?4+shot.slot:[17,28,30,31].includes(frame)?7:frame===9?3:
  running?1+frame%2:o.melee?1:frame===27||frame===2?6:o.rest&&time%8400>6200?8:0
 c.save();c.translate(pos.x,pos.y);c.scale(dir*size/100,size/100)
 const bob=pose===3?4*Math.sin(time/135):running?-3*Math.abs(Math.sin(time/72)):0
 c.drawImage(o.art[0],pose%3*256,Math.floor(pose/3)*256,256,256,-50,-98+bob,100,100)
 if(shot)gadget(c,o,cat)
 c.restore()
 return {frame,x:pos.x,y:pos.y}
}
