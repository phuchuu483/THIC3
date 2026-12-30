import type {Params} from './fighter-art'
import {release,contact,end} from './ninjaSkills'
import {burst} from './shinobi'
import {formSkill} from './fighter-kits'

import {unit,smooth,transformation,castPose,stride,flightPhase} from './founder-motion'
type C=CanvasRenderingContext2D
export function seal(c:C,fx:HTMLImageElement,id:number,x:number,y:number,size:number,angle=0){
 const cell=fx.width/3
 c.save();c.translate(x,y);c.rotate(angle)
 c.drawImage(fx,id%3*cell,Math.floor(id/3)*cell,cell,cell,-size/2,-size/2,size,size)
 c.restore()
}

export function paintFounder(c:C,o:Params){
 const {pos:{x,y},size,dir,art,row,frame,shot,time,quality,morph=-1}=o
 const wood=o.fighter.sheet==='Hashirama',fx=art[10],body=art[row]
 const slot=shot?.slot??0,color=formSkill(o.fighter.sheet,row,slot)!.color
 const run=frame>=4&&frame<=9,down=frame===31,hurt=frame===28||frame===30
 const atlas=art[20+row],cell=atlas.height/2
 const step=stride(o.distance??time*.0023)
 const change=morph>=0?transformation(morph,!!o.reverse):null
 const age=shot?.age??0,k=smooth(age/release),u=unit((age-release)/(contact-release)),fade=unit((age-contact)/(end-contact))
 const attack=frame===13||frame===14||frame===27
 const pose=change?change.pose:shot?castPose(age,release,contact):attack?7:run&&frame!==9?step.pose:-1
 const mix=change?.mix??row
 c.save();c.translate(x,y);c.scale(dir*size/100,size/100)
 if(change){
  c.save();c.globalAlpha=change.glow
  c.strokeStyle=color;c.lineWidth=3
  for(let i=0;i<3;i++){
   const t=(morph*2+i/3)%1
   c.beginPath();c.ellipse(0,-6-t*94,33+25*Math.sin(t*Math.PI),9,0,0,2*Math.PI);c.stroke()
  }
  c.restore()
 }
 if(mix&&!down){
  c.save();c.globalAlpha*=mix
  for(let j=0;j<5;j++){
   const a=2.65+j*.48+.09*Math.sin(time/370+j)
   const u=(46+16*(1-mix))*Math.cos(a),v=-54+49*Math.sin(a)
   if(!wood)seal(c,fx,8,u,v,13)
   else{
    c.fillStyle=j%2?'#28e5a1':'#8bd228'
    c.beginPath();c.ellipse(u,v,6,2,a+time/480,0,Math.PI*2);c.fill()
   }
  }
  c.restore()
 }
 if(wood&&slot===2)seal(c,fx,1+row,0,-100,155*k*(1-fade))
 c.save()
 if(down){c.translate(-40,-45);c.rotate(-Math.PI/2)}
 if(hurt)c.rotate(-.22)
 const lift=change?change.glow*9:run?step.lift:shot?0:1.1*Math.sin(time/265)
 const recoil=shot?Math.sin(Math.PI*unit((age-release)/330)):0
 c.translate(-4*recoil,-lift)
 if(pose<0)c.drawImage(body,0,0,body.height,body.height,-52,-98,104,104)
 else{
  const stamp=(r:number)=>c.drawImage(atlas,pose*cell,r*cell,cell,cell,-50,pose<4?-99:-101,104,104)
  if(change&&mix>0&&mix<1){
   stamp(0);c.globalAlpha=mix;stamp(1);c.globalAlpha=1
  }else stamp(mix>=.5?1:0)
 }
 if(change){
  const flash=Math.sin(Math.PI*smooth((morph-.34)/.32))
  c.globalAlpha=flash*.85
  const g=c.createRadialGradient(0,-48,8,0,-48,72)
  g.addColorStop(0,'white');g.addColorStop(.6,color);g.addColorStop(1,'transparent')
  c.fillStyle=g;c.fillRect(-74,-122,148,148)
 }
 c.restore()
 if(o.melee&&(frame===13||frame===14)){
  const strike=wood?(row?4:3):(row?8:5)
  seal(c,fx,strike,41,frame===14?-43:-52,frame===14?42:29,frame===14?-.35:0)
 }
 if(shot){
  const dx=(shot.target.x-x)*dir*100/size,dy=(shot.target.y-y)*100/size
  const push=smooth((age-release+90)/120)
  const a=13+26*push-4*recoil,b=-52,angle=Math.atan2(dy-b,dx-a)
  if(age<release){
   c.save();c.strokeStyle=color;c.lineWidth=2;c.globalAlpha=k
   for(let i=0;i<6;i++){
    const phase=(i/6+time*.002)%1,theta=i*2.4+time*.003
    const r=6+30*(1-phase)
    c.beginPath();c.arc(a+r*Math.cos(theta),b+r*Math.sin(theta),2,0,Math.PI*2);c.stroke()
   }
   c.restore()
  }
  c.save();c.globalAlpha*=1-unit(fade*2)
  if(quality){c.shadowColor=color;c.shadowBlur=quality*3}
  if(slot===2&&!wood){
   // Keep the meteor visible while aiming near the upper edge.
   const top=Math.max(60-y*100/size,dy-145)
   const flight=row?smooth(u):u*u
   seal(c,fx,6+row,dx,top+(dy-top)*flight,128*k,time/640)
  }else if(slot===1&&!wood&&row){
   c.lineCap='round'
   for(const [width,ink] of [[10,color],[4,'white']] as const){
    c.strokeStyle=ink;c.lineWidth=width*k+.1;c.beginPath();c.moveTo(a,b);c.lineTo(a+(dx-a)*u,b+(dy-b)*u);c.stroke()
   }
  }else{
   const fists=wood&&slot===2,count=fists&&row?9:slot===1?3:1
   for(let i=0;i<count;i++){
    const t=flightPhase(u,i,count)
    const spread=(i-(count-1)/2)*(fists?14:25)*(1-t)*push
    const id=fists?4:wood?slot?3+row:0:row?8:5
    const launchY=fists?-45*(1-t):0
    const arc=wood&&!slot?-23*Math.sin(t*Math.PI):0
    const scale=fists?smooth((age-release+45)/140):k*(.3+.7*push)
    seal(c,fx,id,a+(dx-a)*t,b+(dy-b)*t+spread+launchY+arc,
     scale*(count>1?51:fists?95:wood?78+row*14:row?48:97),angle)
   }
  }
  c.restore()
  if(!shot.clash&&age>=contact)burst(c,dx,dy,slot===2?110:53,fade,color)
 }
 c.restore()
 return {x,y,frame:pose<0?frame:pose+40}
}
