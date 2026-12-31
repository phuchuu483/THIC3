import type {Params} from './fighter-art'
import {formSkill} from './fighter-kits'
import {release,contact,end} from './ninjaSkills'
import {burst} from './shinobi'

type C=CanvasRenderingContext2D
const {sin,PI}=Math
const clamp=(v:number)=>Math.max(0,Math.min(1,v))
const lerp=(a:number,b:number,u:number)=>a+(b-a)*u
const cell=256

function glow(c:C,x:number,y:number,r:number,ink:string){
 if(r<=0)return
 const g=c.createRadialGradient(x,y,0,x,y,r)
 g.addColorStop(0,'#ffffff');g.addColorStop(.28,ink);g.addColorStop(1,ink+'00')
 c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
}

function beam(c:C,x:number,y:number,tx:number,ty:number,ink:string,t:number,width:number,bolt:boolean,spiral:boolean){
 const length=Math.hypot(tx-x,ty-y)
 if(length<1)return
 c.save();c.translate(x,y);c.rotate(Math.atan2(ty-y,tx-x))
 const n=Math.min(48,Math.ceil(length/9))
 c.beginPath();c.moveTo(0,0)
 for(let i=1;i<n;i++){
  const offset=bolt?sin(i*31+t*.041)*4+sin(i*2.7-t*.04)*2:0
  c.lineTo(length*i/n,offset)
 }
 c.lineTo(length,0)
 for(const [scale,color] of [[2.2,ink+'55'],[1,ink],[.44,'white']] as const){
  c.lineWidth=width*scale;c.strokeStyle=color;c.stroke()
 }
 if(spiral){
  c.beginPath()
  for(let x=0;x<length;x+=3)c.lineTo(x,sin(x*.15-t*.019)*width*.75)
  c.lineWidth=2;c.strokeStyle='#fff4fd';c.stroke()
 }
 c.restore()
}

// The three jaw heights are measured in the firing cell, top to bottom.
// Pivot each neck separately and use the same transformed point for the beam.
const jaws=[[136,175,211],[136,173,211],[131,165,201]]
function heads(c:C,im:HTMLImageElement,row:number,t:number){
 const heights=jaws[row],hinge=176
 function part(x:number,y:number,w:number,h:number){
  c.drawImage(im,x,cell+y,w,h,x,y,w,h)
 }
 // Exclude a stray sliver from the adjacent Mecha charge drawing.
 const inset=row===2?7:0
 part(inset,0,hinge-inset,cell)
 return heights.map((y,i)=>{
  const top=i===0?0:Math.floor((heights[i-1]+y)/2)-6
  const bottom=i===2?cell:Math.floor((heights[i+1]+y)/2)-6
  const angle=.036*sin(t*.013+i*2.1)
  c.save();c.translate(hinge,y);c.rotate(angle);c.translate(-hinge,-y)
  part(hinge-2,top,cell-hinge+2,bottom-top)
  c.restore()
  return y+sin(angle)*(245-hinge)
 })
}

export function paintKaiju(c:C,o:Params){
 const {fighter,row,art,frame,dir,size,time:t,pos,shot,morph=-1}=o
 const dragon=fighter.sheet==='Ghidorah',im=art[row]
 const slot=shot?.slot??-1,age=shot?.age??0
 const color=formSkill(fighter.sheet,row,slot<0?2:slot)!.color
 const power=clamp(age/release),flight=clamp((age-release)/(contact-release))
 const fade=clamp((age-contact)/(shot?.clash?425:end-contact))
 const hit=frame===28||frame===30||frame===31
 const moving=frame>=4&&frame<=9
 const attack=frame===13||frame===14||frame===27
 const fire=!!shot&&age>=release&&fade<.76
 const stride=dragon?t/160:(o.distance??t*.0025)*3
 const walk=[1,0,4,0][Math.floor(stride)%4]
 const pose=shot?fade>=.76?0:fire?slot===0?5:3:2:attack?5:hit?4:moving?dragon?Math.floor(stride)%2?1:4:walk:0
 const dx=shot?(shot.target.x-pos.x)*dir*100/size:0
 const dy=shot?(shot.target.y-pos.y)*100/size:0
 const rush=slot===0?flight*(1-clamp((fade-.1)/.62)):0
 const x=Math.max(0,dx-45)*rush
 const lift=dragon&&moving&&!shot?9+4*sin(t*.019):0
 const y=Math.max(100-pos.y*100/size,dy+35)*rush-lift
 c.save();c.translate(pos.x,pos.y);c.scale(dir*size/100,size/100)
 c.lineJoin='round';c.lineCap='round'
 c.save();c.translate(x,y)
 if(hit){
  c.translate(0,-40);c.rotate(frame===31?-.82:-.18);c.translate(0,40)
 }
 if(!moving&&!shot&&!o.melee&&!hit)c.scale(1,1+.018*sin(t*.004))
 if(!dragon&&moving&&!shot)c.translate(0,-3*Math.abs(sin(stride*PI/2)))
 const factor=100/cell
 c.scale(factor,factor);c.translate(-128,-256)
 let mouths:number[]=[]
 if(dragon&&pose===3)mouths=heads(c,im,row,t)
 else c.drawImage(im,pose%3*cell,Math.floor(pose/3)*cell,cell,cell,0,0,cell,cell)
 if(pose===2){
  if(dragon){
   const points=row===2?[[96,130],[151,101],[195,132]]:[[103,135],[161,105],[209,143]]
   for(const [i,[a,b]] of points.entries())glow(c,a,b,power*(32+6*sin(t*.018+i)),row===2&&i!==1?'#ffbf22':color)
  }else{
   for(let i=0;i<11;i++){
    const u=i/10
    glow(c,15+145*u,194-148*u+29*sin(u*PI*2),clamp(power*12-i)*(22+5*sin(t*.02-i)),color)
   }
   glow(c,197,83,42*power,color)
  }
 }
 c.restore()
 if(morph>=0)burst(c,0,-42,78,morph,color)
 if(fire&&slot!==0){
  c.save();c.globalAlpha*=1-clamp((fade-.26)*2)
  const origins=dragon?mouths:[[150,149,135][row]]
  for(const [i,v] of origins.entries()){
   const a=dragon?45:41,b=(v-256)*factor
   const laser=dragon&&row===2&&i===0
   const ink=dragon&&row===2&&!laser?'#ffba16':color
   const tx=lerp(a,dx,flight),ty=lerp(b,dy,flight)
   if(slot===2){
    const width=dragon?laser?7:row===1?6:4:row===2?22:13
    beam(c,a,b,tx,ty,ink,t+i*91,width,dragon&&!laser,!dragon&&row===1)
    glow(c,a,b,Math.min(14,width*1.7),ink)
    if(!dragon&&row===2){
     c.save();c.translate(a,b);c.rotate(Math.atan2(ty-b,tx-a))
     const length=Math.hypot(tx-a,ty-b)
     for(let j=0;j<4;j++){
      const u=(j*.25+t*.002)%1
      c.beginPath();c.ellipse(length*u,0,4,10+u*14,0,0,2*PI)
      c.lineWidth=2;c.strokeStyle='#ffbd31';c.stroke()
     }
     c.restore()
    }
   }else if(dragon){
    const py=ty+sin(PI*flight)*(i-1)*28
    beam(c,tx,py,lerp(tx,a,.09),lerp(py,b,.09),ink,t,3,!laser,false)
    glow(c,tx,py,14,ink)
   }else{
    glow(c,tx,ty,25,color)
    c.beginPath();c.arc(tx,ty,8+flight*17,0,2*PI);c.strokeStyle=color;c.lineWidth=3;c.stroke()
   }
  }
  c.restore()
 }
 if(shot&&!shot.clash&&age>=contact)burst(c,dx,dy,slot===2?78:44,(age-contact)/470,color)
 c.restore()
 return {frame:pose,x:pos.x+dir*x*size/100,y:pos.y+y*size/100}
}
