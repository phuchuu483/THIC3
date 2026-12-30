import type {Params} from './fighter-art'
import {release,contact,end} from './ninjaSkills'
import {burst} from './shinobi'
import {formSkill} from './fighter-kits'

type C=CanvasRenderingContext2D
const unit=(t:number)=>Math.min(1,Math.max(0,t))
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
 const pose=shot||frame===13||frame===14||frame===27?3:run?1+Math.floor(time/102)%2:0
 c.save();c.translate(x,y);c.scale(dir*size/100,size/100)
 if(morph>=0)burst(c,0,-48,98,morph,color)
 if(row&&!down){
  for(let j=0;j<5;j++){
   const a=2.65+j*.48+.09*Math.sin(time/370+j)
   const u=46*Math.cos(a),v=-54+49*Math.sin(a)
   if(!wood)seal(c,fx,8,u,v,13)
   else{
    c.fillStyle=j%2?'#28e5a1':'#8bd228'
    c.beginPath();c.ellipse(u,v,6,2,a+time/480,0,Math.PI*2);c.fill()
   }
  }
 }
 const age=shot?.age??0,k=unit(age/release),u=unit((age-release)/(contact-release)),fade=unit((age-contact)/(end-contact))
 if(wood&&slot===2)seal(c,fx,1+row,0,-100,155*k*(1-fade))
 c.save()
 if(down){c.translate(-40,-45);c.rotate(-Math.PI/2)}
 if(hurt)c.rotate(-.22)
 const lift=run?4*Math.abs(Math.sin(time/65)):1.6*Math.sin(time/265)
 c.drawImage(body,pose*body.height,0,body.height,body.height,-52,-101-lift,104,104)
 c.restore()
 if(o.melee&&(frame===13||frame===14)){
  const strike=wood?(row?4:3):(row?8:5)
  seal(c,fx,strike,41,frame===14?-43:-52,frame===14?42:29,frame===14?-.35:0)
 }
 if(shot){
  const dx=(shot.target.x-x)*dir*100/size,dy=(shot.target.y-y)*100/size
  const a=40,b=-51,angle=Math.atan2(dy-b,dx-a)
  c.save();c.globalAlpha*=1-unit(fade*2)
  if(quality){c.shadowColor=color;c.shadowBlur=quality*4}
  if(slot===2&&!wood){
   // Keep the meteor visible while aiming near the upper edge.
   const top=Math.max(60-y*100/size,dy-145)
   seal(c,fx,6+row,dx,top+(dy-top)*u*u,128*k,time/640)
  }else if(slot===1&&!wood&&row){
   c.lineCap='round'
   for(const [width,ink] of [[10,color],[4,'white']] as const){
    c.strokeStyle=ink;c.lineWidth=width*k+.1;c.beginPath();c.moveTo(a,b);c.lineTo(a+(dx-a)*u,b+(dy-b)*u);c.stroke()
   }
  }else{
   const fists=wood&&slot===2,count=fists&&row?9:slot===1?3:1
   for(let i=0;i<count;i++){
    const t=count===1?u:unit(u*1.5-i*.5/(count-1))
    const spread=(i-(count-1)/2)*(fists?15:25)*(1-t)
    const id=fists?4:wood?slot?3+row:0:row?8:5
    seal(c,fx,id,a+(dx-a)*t,b+(dy-b)*t+spread+(fists?-45*(1-t):0),
     k*(count>1?51:fists?95:wood?78+row*14:row?48:97),angle)
   }
  }
  c.restore()
  if(!shot.clash&&age>=contact)burst(c,dx,dy,slot===2?110:53,fade,color)
 }
 c.restore()
 return {x,y,frame:shot?18:frame}
}
