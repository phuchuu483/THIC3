import {contact,end,ninjaSkill,release} from './ninjaSkills'

type Brush=CanvasRenderingContext2D
type Point={x:number;y:number}
type Shot={age:number;slot:number;target:Point;clash?:boolean}
const {sin,cos,PI}=Math
const unit=(v:number)=>Math.max(0,Math.min(1,v))
const mix=(a:number,b:number,t:number)=>a+(b-a)*t

function sphere(c:Brush,x:number,y:number,r:number,ink:string){
 if(r<=0)return
 const g=c.createRadialGradient(x-r*.3,y-r*.45,0,x,y,r)
 g.addColorStop(0,'#d7faff');g.addColorStop(.26,ink);g.addColorStop(.91,'#110a25');g.addColorStop(1,ink)
 c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,2*PI);c.fill()
}

function vortex(c:Brush,x:number,y:number,r:number,t:number,ink:string){
 if(r<1)return
 c.save();c.translate(x,y);c.rotate(t*.009)
 c.fillStyle='#190a39cc';c.beginPath();c.arc(0,0,r*.76,0,2*PI);c.fill()
 for(let i=0;i<8;i++){
  c.rotate(PI/4)
  c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-r*.36,-r*.5,r*.22,-r,r,-r*.3)
  c.bezierCurveTo(r*.2,-r*.54,-r*.16,-r*.26,0,0)
  c.fillStyle=i%2?ink:'#eedaff';c.fill()
 }
 c.restore()
}

// A row is a separate 5 by 2 atlas. Match the common duel poses without
// duplicating the walk and recovery drawings in the download.
function stance(pose:number){
 if(pose>=6&&pose<=11)return [1,2,6,6,2,1][pose-6]
 if(pose===13)return 3
 if(pose===14)return 7
 if(pose===17||pose===28||pose===4)return 8
 if(pose===2||pose===5)return 5
 if(pose===20)return 9
 return 0
}

export function obito(c:Brush,im:HTMLImageElement,row:number,pos:Point,dir:number,size:number,
 t:number,pose:number,shot:Shot|undefined,morph:number,melee:boolean){
 const age=shot?.age??0,slot=shot?.slot??-1
 const charge=unit(age/release),flight=unit((age-release)/(contact-release))
 const fade=unit((age-contact)/(shot?.clash?425:end-contact))
 const dx=shot?(shot.target.x-pos.x)*dir*100/size:0
 const dy=shot?(shot.target.y-pos.y)*100/size:0
 const color=ninjaSkill('Obito',row,shot?.slot??2).color
 const warp=slot===0&&row===0
 const step=slot===0?unit((flight-.42)/.45)*(1-unit((fade-.14)/.67)):0
 const x=(dx-40)*step
 const y=(dy+52)*step-(row===2&&!melee&&pose!==8&&pose!==17?9+3*sin(t*.004):0)*(1-step)
 let frame=stance(pose)
 if(shot)frame=fade>.78?0:age<release?4:slot===0?flight<.47?5:3:9
 if(morph>=0)frame=morph<.48?5:morph<.8?4:0
 c.save();c.translate(pos.x,pos.y);c.scale(dir*size/100,size/100);c.lineCap='round'
 c.save();c.translate(x,y)
 if(row===2){
  for(let i=0;i<6;i++){
   const a=PI*(1+i/5)+.12*sin(t*.003)
   sphere(c,cos(a)*46,-52+sin(a)*51+3*sin(i+t*.006),5,'#37294b')
  }
  if(frame===0){
   c.strokeStyle='#21142e';c.lineWidth=4;c.beginPath();c.moveTo(-29,0);c.lineTo(-40,-78);c.stroke()
   c.beginPath();c.arc(-41,-90,12,-.65,PI+.65);c.stroke()
  }
 }
 if(warp)c.globalAlpha*=1-.82*sin(PI*step)
 if(frame===0&&t)c.scale(1,1+.017*sin(t*.005))
 c.drawImage(im,frame%5*160,Math.floor(frame/5)*160,160,160,-50,-100,100,100)
 c.restore()
 if(morph>=0)vortex(c,0,-45,55*sin(PI*morph),t,color)
 if(shot){
  c.globalAlpha*=1-fade
  c.shadowColor=color;c.shadowBlur=6
  const px=mix(39,dx,flight),py=mix(y-59,dy,flight)
  if(slot===0){
   if(warp){
    vortex(c,0,-46,38*sin(PI*step),t,color)
    vortex(c,x+39,y-51,charge*21,t,color)
   }else{
    c.save();c.translate(x+31,y-52);c.rotate(-1.5+flight*1.95)
    c.strokeStyle='#21152e';c.lineWidth=5;c.beginPath();c.moveTo(-15,0);c.lineTo(47*charge,0);c.stroke()
    if(row===2){c.strokeStyle=color;c.lineWidth=4;c.beginPath();c.arc(0,0,46*charge,-1.3,.8);c.stroke()}
    c.restore()
   }
  }else if(slot===1&&row!==2){
   for(let i=8;i>=0;i--){
    const q=Math.max(0,flight-i*.016)
    const offset=row===1?sin(t*.022+i*.72)*i*2:0
    sphere(c,mix(39,dx,q),mix(y-59,dy,q)+offset,charge*(16-i*1.5),i%2?'#ff6119':'#ffce52')
   }
  }else if(slot===2&&row===0){
   vortex(c,px,py,charge*(25+flight*24+fade*16),t,color)
  }else if(slot===2&&row===1){
   for(const side of [-1,1])for(let i=0;i<=24;i++){
    const q=i/24*flight
    c.beginPath();c.ellipse(mix(39,dx,q),mix(y-59,dy,q)+side*sin(q*PI)*38,7,3,i*.6,0,2*PI)
    c.strokeStyle=i%2?'#eedaff':color;c.lineWidth=2.5;c.stroke()
   }
   vortex(c,px,py,charge*15,t,color)
  }else if(slot===1){
   for(let i=-2;i<=2;i++)sphere(c,px,py+i*charge*(1-flight)*19,9*charge,'#403065')
  }else{
   const h=mix(y-138,dy,flight),a=mix(0,dx,flight)
   for(let i=0;i<12;i++){
    const angle=i*PI/6+t*.006,r=40+14*sin(t*.012+i)
    sphere(c,a+r*cos(angle),h+r*sin(angle),3*charge,i%2?color:'#36cfff')
   }
   sphere(c,a,h,36*charge,color)
  }
  if(fade>0){
   c.strokeStyle=color;c.lineWidth=5*(1-fade)
   c.beginPath();c.arc(dx,dy,10+60*Math.sqrt(fade),0,PI*2);c.stroke()
  }
 }
 c.restore()
 return {frame:pose,x:pos.x+dir*x*size/100,y:pos.y+y*size/100}
}
