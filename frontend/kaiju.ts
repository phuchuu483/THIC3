import type {Params} from './fighter-art'
import {formSkill} from './fighter-kits'
import {release,contact,end} from './ninjaSkills'
import {burst} from './shinobi'

type C=CanvasRenderingContext2D
const {sin,cos,PI}=Math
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

function ring(c:C,x:number,y:number,r:number,ink:string,h=1){
 c.strokeStyle=ink;c.lineWidth=2
 c.beginPath();c.ellipse(x,y,r,r*h,0,0,2*PI);c.stroke()
}

function arc(c:C,x:number,y:number,r:number,a:number,b:number,color:string){
 c.beginPath();c.arc(x,y,r,a,b);c.strokeStyle=color;c.lineWidth=5;c.stroke()
 c.strokeStyle='#fff';c.lineWidth=1.6;c.stroke()
}

function groundAttack(c:C,row:number,dx:number,dy:number,u:number,t:number,color:string){
 if(row===0){
  for(let i=0;i<3;i++){
   const q=clamp(u*1.5-i*.23)
   ring(c,16,0,24*q+Math.abs(dx)*q,color,.12)
   for(const side of [-1,1]){
    const x=16+side*q*Math.abs(dx)
    c.fillStyle=i%2?'#594c53':'#998478'
    c.beginPath();c.moveTo(x,0);c.lineTo(x+5,-(15+i*8)*sin(q*PI));c.lineTo(x+11,0);c.fill()
   }
  }
 }else if(row===1){
  for(let i=-3;i<=3;i++){
   const q=clamp(u*1.35-Math.abs(i)*.11)
   const x=lerp(-20+i*6,dx+i*4,q),y=lerp(-56,dy,q)-(55+i*11)*sin(q*PI)
   c.save();c.translate(x,y);c.rotate(Math.atan2(dy+56-(55+i*11)*PI*cos(q*PI),dx+20))
   c.fillStyle=color;c.strokeStyle='#ffd5fc';c.lineWidth=1.5
   c.beginPath();c.moveTo(-24,0);c.lineTo(-4,-5);c.lineTo(13,0);c.lineTo(-4,5);c.closePath();c.fill();c.stroke();c.restore()
  }
 }else{
  for(let i=0;i<6;i++){
   const q=clamp((u-i*.13)*3)
   if(!q)continue
   const x=lerp(24,dx,i/5),height=(32+Math.abs(dy)+i*6)*q
   ring(c,x,0,22*q,'#ff9338',.22)
   for(let j=0;j<3;j++){
    c.fillStyle=['#fa3e12','#ffae12','#fff9c9'][j]
    const w=(16-j*4)*q,h=height*(1-j*.21)
    c.beginPath();c.moveTo(x-w,0);c.quadraticCurveTo(x-w*1.3,-h*.45,x+w*sin(t*.02+i),-h)
    c.quadraticCurveTo(x+w*1.7,-h*.25,x+w,0);c.fill()
   }
  }
 }
}

function airAttack(c:C,row:number,dx:number,dy:number,u:number,t:number,color:string){
 if(row===0){
  const x=lerp(35,dx,u),y=lerp(-30,dy,u)
  for(let i=0;i<10;i++){
   const r=7+i*3,xx=x+sin(t*.014+i*.5)*7,yy=y+30-i*8
   c.save();c.translate(xx,yy);c.scale(1,.32)
   const a=t*.018+i*.54
   arc(c,0,0,r,a,a+4.8,i%2?'#609abf':'#ffcd54');c.restore()
  }
 }else if(row===1){
  for(let i=-2;i<=2;i++){
   const x=lerp(dx,0,u)+i*35*(1-u)
   beam(c,x,-220,0,-57,color,t+i*9,3,true,false)
   glow(c,0,-48,16+u*25,color)
  }
  if(u>.65)beam(c,0,-48,dx,dy,color,t,6,true,false)
 }else{
  for(let i=-2;i<=2;i++){
   const q=clamp((u-Math.abs(i)*.105)*1.28)
   if(!q)continue
   const h=68+i*24,x=lerp(-10+i*9,dx,q),y=lerp(-55,dy,q)-h*sin(PI*q)
   c.save();c.translate(x,y);c.rotate(Math.atan2(dy+55-h*PI*cos(q*PI),dx+10-i*9))
   beam(c,-7,0,-24,0,'#ff8a19',t,3,false,false)
   c.fillStyle='#454c69';c.fillRect(-8,-4,15,8);c.fillStyle='#e6edff';c.fillRect(-6,-3,12,3)
   c.fillStyle='#ff3049';c.beginPath();c.moveTo(6,-4);c.lineTo(14,0);c.lineTo(6,4);c.fill();c.restore()
  }
 }
}

function ultimate(c:C,dragon:boolean,row:number,mouths:number[],dx:number,dy:number,u:number,t:number,ink:string){
 if(!dragon&&row===2){
  const reach=Math.hypot(dx,dy+44)
  glow(c,0,-44,48+u*46,ink)
  for(let i=0;i<3;i++){
   const r=clamp(u*1.4-i*.2)*Math.max(78,reach)
   ring(c,0,-44,r,i===0?'#ffec7c':ink)
   for(let j=0;j<16;j++){
    const a=j*PI/8+i*.16
    glow(c,cos(a)*r,sin(a)*r-44,10+6*sin(t*.03+j),ink)
   }
  }
  return
 }
 if(dragon&&row===1){
  for(let i=-2;i<=2;i++){
   const q=clamp((u-.1*Math.abs(i))*1.25)
   const x=dx+i*33
   glow(c,x,dy-155,38,'#635499')
   beam(c,x,dy-155,x-i*7,dy-155+155*q,ink,t+i*113,6,true,false)
   if(q===1)glow(c,x-i*7,dy,22,ink)
  }
  return
 }
 const x=lerp(43,dx,u),y=lerp(-42,dy,u)
 if(!dragon){
  beam(c,41,row?-42:-41,x,y,ink,t,13,false,row===1)
  glow(c,41,-42,14,ink)
  if(row===1&&u===1)beam(c,x,y,x+(dx-41)*3,y+(dy+42)*3,ink,t,8,false,true)
  return
 }
 for(const [i,v] of mouths.entries()){
  const yy=(v-256)*100/cell
  const laser=row===2&&i===0,color=laser?ink:'#ffb20a'
  const focus=row===2?Math.min(u,.28):u
  beam(c,45,yy,lerp(45,dx,focus),row===2?lerp(yy,lerp(-42,dy,.28),focus/.28):lerp(yy,dy,focus),color,t+i*84,laser?7:4,!laser,false)
  glow(c,45,yy,9,color)
 }
 if(row===2&&u>.28){
  // The three channels merge into one cannon.
  const fx=lerp(45,dx,.28),fy=lerp(-42,dy,.28)
  glow(c,fx,fy,20,ink);beam(c,fx,fy,x,y,ink,t,16,false,false)
 }
}

// 0–5 are the original poses. 6–15 are the two action rows for each skin.
// Each triple holds the wind-up, release and impact frames.
const attacks=[
 [[11,5,12],[9,9,10],[2,3,3]],
 [[11,9,12],[6,13,13],[2,3,3]],
 [[9,9,10],[9,11,11],[12,13,13]],
 [[9,11,13],[9,10,10],[2,3,3]],
 [[7,8,9],[6,12,12],[2,13,13]],
 [[9,9,10],[6,11,11],[12,3,3]]
]
const strides=[[7,1,8,4],[6,7,8,10],[7,1,8,4],[7,8,4,1],[7,1,4,6],[7,1,8,4]]

export function paintKaiju(c:C,o:Params){
 const {fighter,row,art,frame,dir,size,time:t,pos,shot,morph=-1}=o
 const dragon=fighter.sheet==='Ghidorah',im=art[row],variant=row+(dragon?3:0)
 const slot=shot?.slot??-1,age=shot?.age??0
 const color=formSkill(fighter.sheet,row,slot<0?2:slot)!.color
 const power=clamp(age/release),flight=clamp((age-release)/(contact-release))
 const fade=clamp((age-contact)/(shot?.clash?425:end-contact))
 const hit=frame===28||frame===30||frame===31
 const moving=frame>=4&&frame<=9
 const attack=frame===13||frame===14||frame===27
 const fire=!!shot&&age>=release&&fade<.76
 const stride=dragon?t/130:(o.distance??t*.0025)*4
 const walk=strides[variant][Math.floor(stride)%4]
 let pose=frame===31?15:hit?14:attack?attacks[variant][0][2]:moving?walk:!o.melee&&t%5400>4460?6:0
 if(shot){
  pose=fade>=.76?0:attacks[variant][slot][fire?flight>.7?2:1:0]
  if(dragon&&row===0&&slot===0&&fire)pose=11+Math.min(2,Math.floor(flight*3))
 }
 if(o.kaijuPose!==undefined)pose=o.kaijuPose
 const dx=shot?(shot.target.x-pos.x)*dir*100/size:0
 const dy=shot?(shot.target.y-pos.y)*100/size:0
 const rush=slot===0&&variant!==5?flight*(1-clamp((fade-.1)/.62)):0
 const x=Math.max(0,dx-45)*rush
 const lift=dragon&&moving&&!shot?9+4*sin(t*.019):0
 const leap=variant===4?64:variant===1?24:0
 const y=Math.max(100-pos.y*100/size,(dy+35)*rush-lift-leap*sin(PI*flight)*(slot===0?1:0))
 c.save();c.translate(pos.x,pos.y);c.scale(dir*size/100,size/100)
 c.lineJoin='round';c.lineCap='round'
 c.save();c.translate(x,y)
 if(o.kaijuSpin){c.translate(0,-42);c.rotate(o.kaijuSpin);c.translate(0,42)}
 if(!moving&&!shot&&!o.melee&&!hit)c.scale(1,1+.018*sin(t*.004))
 if(!dragon&&moving&&!shot)c.translate(0,-3*Math.abs(sin(stride*PI/2)))
 const factor=100/cell
 c.scale(factor,factor);c.translate(-128,-256)
 let mouths:number[]=[]
 if(dragon&&pose===3)mouths=heads(c,im,row,t)
 else if(pose>=6){
  const i=pose-6
  c.drawImage(art[20+row],i%5*cell,Math.floor(i/5)*cell,cell,cell,0,0,cell,cell)
 }else c.drawImage(im,pose%3*cell,Math.floor(pose/3)*cell,cell,cell,0,0,cell,cell)
 if(shot&&!fire&&fade===0){
  if(dragon&&slot===2&&row!==2){
   for(const [i,[a,b]] of [[103,135],[161,105],[209,143]].entries())glow(c,a,b,power*(32+6*sin(t*.018+i)),color)
  }else if(!dragon&&slot===2){
   for(let i=0;i<11;i++){
    const u=i/10
    glow(c,15+145*u,194-148*u+29*sin(u*PI*2),clamp(power*12-i)*(22+5*sin(t*.02-i)),color)
   }
   glow(c,row===2?128:197,row===2?155:83,42*power,color)
  }else glow(c,dragon?132:169,153,33*power,color)
 }
 c.restore()
 if(morph>=0)burst(c,0,-42,78,morph,color)
 if(o.kaijuBolt)beam(c,35,-51,dx||72,-35,'#ffc728',t,4,true,false)
 if(frame===0&&!shot&&t&&variant===2)glow(c,0,-37,13+5*sin(t*.007),color)
 if(fire){
  c.save();c.globalAlpha*=1-clamp((fade-.26)*2)
  if(slot===2)ultimate(c,dragon,row,mouths,dx,dy,flight,t,color)
  else if(slot===1){
   if(dragon)airAttack(c,row,dx,dy,flight,t,color)
   else groundAttack(c,row,dx,dy,flight,t,color)
  }else if(variant===5){
   const q=flight*(1-fade),ax=lerp(22,dx,q),ay=lerp(-38,dy,q)
   const n=Math.max(1,Math.min(90,Math.ceil(Math.hypot(ax-22,ay+38)/6)))
   for(let i=0;i<n;i++){
    c.beginPath();c.ellipse(lerp(22,ax,i/n),lerp(-38,ay,i/n),5,2.5,Math.atan2(ay+38,ax-22),0,PI*2)
    c.lineWidth=2;c.strokeStyle=i%2?'#454963':'#b9cee6';c.stroke()
   }
   arc(c,ax,ay,9,-1,PI*1.3,color)
  }else{
   c.translate(x,y)
   if(variant===0)arc(c,5,-24,38,-1.3,1,color)
   if(variant===1)for(let i=0;i<3;i++)arc(c,9+i*6,-49,33,-1.1,.9,color)
   if(variant===2)glow(c,40,-38,28,color)
   if(variant===3)for(let i=0;i<3;i++)glow(c,40,-62+i*17,Math.max(0,16-38*Math.abs(flight-(i+1)/3)),color)
   if(variant===4)beam(c,-6,-76,30,-11,color,t,5,true,false)
  }
  c.restore()
 }
 if(shot&&!shot.clash&&age>=contact)burst(c,dx,dy,slot===2?78:44,(age-contact)/470,color)
 c.restore()
 return {frame:pose,x:pos.x+dir*x*size/100,y:pos.y+y*size/100}
}

// Coordinates in body lengths from the midpoint, shared by both actors.
export const grappleDuration=1680
export function grapple(age:number,kind:number,dragon:boolean){
 const u=clamp(age/grappleDuration)
 const close=sin(PI*.5*clamp(u/.23))*(1-clamp((u-.78)/.22))
 const lift=clamp((u-.24)/.3)
 const fall=clamp((u-.54)/.23)
 const held=u>.23&&u<.78
 const down=u>=.77&&u<.93
 const victim=kind===0?dragon:!dragon
 let height=0,spin=0,pose=0,bolt=false
 let offset=.85-.51*close
 if(kind===0){
  if(victim){
   height=lift*(1-fall*fall)*.66
   spin=held?-fall*PI*2:0
   pose=down?15:held?14:0
   offset+=fall*close*.33
  }else pose=held?fall>.35?5:13:0
 }else if(kind===1){
  pose=held?victim?14:5:0
  bolt=!victim&&u>.42&&u<.73
  offset-=.07*close
 }else{
  height=lift*(1-fall*fall)*.83
  if(victim)pose=down?15:held?14:0
  else{
   height+=close*.56
   pose=held?Math.floor(age/130)%2?1:4:0
  }
  offset-=.24*close
 }
 return {offset,height,spin,pose,bolt}
}
