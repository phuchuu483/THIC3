import {interval,volleyAngle,volleyCount,finishHit,finishEnd} from './fighter-motion'
import {projectile} from './pet-skills'
import {burst} from './shinobi'
type C=CanvasRenderingContext2D
type Actor={x:number;y:number;dir:number}
export function dizzy(c:C,p:Actor,s:number,t:number){
 c.save();c.translate(p.x,p.y-s*.93)
 c.strokeStyle='#ffc020';c.lineWidth=2;c.beginPath();c.ellipse(0,0,s*.38,s*.095,0,0,Math.PI*2);c.stroke()
 for(let i=0;i<3;i++){
  const a=t*.008+2.094*i
  c.save();c.translate(Math.cos(a)*s*.38,Math.sin(a)*s*.095)
  c.rotate(t*.006);c.fillStyle='#ffdf23';c.strokeStyle='#ad590a'
  c.beginPath()
  for(let k=0;k<10;k++){const r=s*(k%2?.038:.092);c.lineTo(r*Math.cos(.628*k),r*Math.sin(.628*k))}
  c.closePath();c.stroke();c.fill();c.restore()
 }
 c.restore()
}
export function fury(c:C,p:Actor,s:number,age:number,color:string,count=10,arrow=false){
 c.save();c.translate(p.x,p.y-s*.52)
 if(age<count*interval+120){
  c.save();c.globalAlpha=.2
  c.fillStyle='#ff3c18';c.beginPath();c.arc(0,0,s*.42,0,Math.PI*2);c.fill();c.restore()
  c.strokeStyle='#fa2529';c.lineWidth=3
  for(let i=0;i<4;i++){
   c.save();c.translate(-s*.31,-s*.41);c.rotate(i*Math.PI/2)
   c.beginPath();c.moveTo(2,-11);c.quadraticCurveTo(2,-2,11,-2);c.stroke();c.restore()
  }
 }
 for(let j=0;j<volleyCount(age,count);j++){
  const t=(age-140-j*interval)/640
  if(t>1)continue
  const a=volleyAngle(j,count),x=Math.cos(a),y=Math.sin(a),r=(.32+4.9*t)*s
  c.globalAlpha=1-t*t
  c.strokeStyle=color;c.lineWidth=s*.046;c.beginPath();c.moveTo(x*r,y*r);c.lineTo(x*(r-s*.36),y*(r-s*.36));c.stroke()
  projectile(c,{name:'Liên thanh',shape:arrow?'arrow':'ki',color},x*r,y*r,s*(arrow ? .16 : .105),age,a)
 }
 c.restore()
}
export function execution(c:C,from:Actor,to:Actor,s:number,h:number,age:number,color:string){
 const x=from.x+from.dir*s*.31,y=from.y-s*.46
 const dx=to.x-x,dy=to.y-h*.5-y
 const power=Math.min(1,age/finishHit)
 c.save()
 if(age<890){
  c.globalAlpha=Math.min(1,(890-age)/300)
  projectile(c,{name:'Kết liễu',shape:'nova',color},x,y,s*(.08+.2*power),age,0)
  if(age>160){
   const k=Math.min(1,(age-160)/(finishHit-160))
   c.shadowColor=color;c.shadowBlur=16;c.lineCap='round'
   for(const [width,ink] of [[.37,color],[.22,'#fff'],[.08,color]] as const){
    c.strokeStyle=ink;c.lineWidth=s*width*power;c.beginPath();c.moveTo(x,y);c.lineTo(x+dx*k,y+dy*k);c.stroke()
   }
  }
 }
 c.restore()
 burst(c,to.x,to.y-h*.5,s*1.32,(age-finishHit)/620,color)
 if(age>finishHit&&age<finishEnd-200){
  c.save();c.font='900 '+Math.round(s*.28)+'px sans-serif';c.textAlign='center';c.strokeStyle='#39172d';c.lineWidth=5;c.fillStyle='#ffdb52'
  c.strokeText('K.O.',to.x,to.y-h*.95);c.fillText('K.O.',to.x,to.y-h*.95);c.restore()
 }
}
