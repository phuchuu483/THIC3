import {petScale} from './pet-scale.js'
import {arts,formIndex} from './yokaiSkills'

type C=CanvasRenderingContext2D
type Point={x:number;y:number}
export const unit=(x:number)=>Math.max(0,Math.min(1,x))
const tau=Math.PI*2
export async function loadArt(sheet:string){
 return Promise.all([0,1].map(async row=>{
  const im=new Image()
  im.src='/assets/duo-'+sheet.toLowerCase()+'-'+row+'.webp'
  await im.decode()
  return im
 }))
}
export const scaleFor=(form:number)=>form===3?2.12:1
export function actor(c:C,im:HTMLImageElement,frame:number,x:number,y:number,size:number,dir:number){
 c.save();c.translate(x,y);c.scale(dir,1)
 c.fillStyle='#23386438';c.beginPath();c.ellipse(0,-1,size*.31,size*.036,0,0,tau);c.fill()
 c.drawImage(im,frame%4*160,(frame>>2)*160,160,160,-size*.5,-size*.969,size,size)
 c.restore()
}
function ring(c:C,x:number,y:number,r:number,color:string,width:number){
 c.beginPath();c.arc(x,y,r,0,tau);c.strokeStyle=color;c.lineWidth=width;c.stroke()
}
function glow(c:C,x:number,y:number,r:number,color:string){
 const g=c.createRadialGradient(x,y,0,x,y,r)
 g.addColorStop(0,'#fff');g.addColorStop(.24,color);g.addColorStop(1,color+'00')
 c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
}
export function morph(c:C,x:number,y:number,size:number,form:number,t:number){
 const power=Math.sin(Math.PI*unit(t)),color=arts[form][form%2?2:0][1]
 c.save();c.translate(x,y);c.scale(size,size);c.globalAlpha=power
 glow(c,0,-.46,.83,color)
 for(let i=0;i<16;i++){
  const phase=(i*.37+t*2)%1,a=i*tau/16+t*5
  c.fillStyle=i%2?color:'#fff'
  c.beginPath();c.ellipse(Math.cos(a)*.49,-phase*1.2,.018,.045+phase*.14,Math.sin(a)*.25,0,tau);c.fill()
 }
 c.scale(1,.23);ring(c,0,-.2,.22+.57*t,color,.052)
 c.restore()
}

// Fit the outer halo inside the visible area even at either end of the footer.
export function portalBounds(w:number,h:number,size:number,target:Point){
 const r=Math.min(size*1.28,w*.426,h*.426),pad=r*1.16
 return {r,x:Math.max(pad,Math.min(w-pad,target.x)),y:Math.max(pad,Math.min(h-pad,target.y))}
}
function meido(c:C,target:Point,size:number,t:number,w:number,h:number){
 const b=portalBounds(w,h,size,target)
 const r=b.r*Math.sin(Math.PI/2*unit(Math.min(t/.22,(1-t)/.25)))
 if(r<1)return
 c.save();c.translate(b.x,b.y);c.scale(r,r)
 const g=c.createRadialGradient(0,0,0,0,0,1)
 g.addColorStop(0,'#01000b');g.addColorStop(.76,'#09031b');g.addColorStop(.94,'#27114e');g.addColorStop(1,'#a654ff')
 c.beginPath();c.arc(0,0,1,0,tau);c.fillStyle=g;c.fill()
 c.shadowColor='#962dff';c.shadowBlur=r*.09
 ring(c,0,0,1,'#974bff',.05);ring(c,0,0,.986,'#fffaff',.014)
 c.shadowBlur=0
 for(let i=0;i<112;i++){
  const p=(i*.618+t*1.2)%1,d=(1-p)**.65*(i%5?1:1.12),a=i*1.754+p*p*6
  c.fillStyle=i%3?'#ddd0ff':'#966aff';c.globalAlpha=Math.sin(Math.PI*p)
  c.save();c.rotate(a);c.fillRect(d,0,i%5? .01:.045,i%5? .01:.023);c.restore()
 }
 c.restore()
}

// Anchor coordinates are measured from the foot pivot in hundredths of a cell.
// Each keyframe tracks the blade tip, claws, or open jaw for that particular pose.
type Key=[frame:number,forward:number,above:number]
const sequences:Key[][]=[
 [[12, -40,10],[13,-11,93],[14,41,1],[15,44,3]],
 [[16,32,65],[17,-42,38],[18,43,52],[18,43,52]],
 [[16,32,65],[13,-11,93],[13,-11,93],[23,46,47]],
 [[12,-20,25],[13,37,80],[14,44,10],[15,45,8]],
 [[16,36,54],[17,-12,48],[18,45,41],[18,45,41]],
 [[20,32,7],[21,35,35],[22,14,70],[23,44,46]],
 [[12,-37,21],[13,-6,91],[14,45,1],[15,45,7]],
 [[16,33,65],[17,-15,58],[18,47,40],[18,47,40]],
 [[12,-37,21],[13,-6,91],[13,-6,91],[14,45,1]],
 [[8,38,33],[12,37,40],[10,26,49],[10,26,49]],
 [[16,36,42],[17,38,48],[23,40,47],[23,40,47]],
 [[20,35,29],[21,38,43],[22,31,78],[22,31,78]]
]
export const releaseAt=420
export const castEnd=1990
const travel=[490,540,560,280,430,510,360,320,486,340,540,560]
export function impactAt(form:number,slot:number){
 return releaseAt+travel[form*3+slot]
}
function cue(slot:number,age:number){
 if(age<releaseAt)return age<140?0:age<280||slot!==2?1:2
 return slot===2||age>=releaseAt+185?3:2
}
export function castPose(form:number,slot:number,age:number){
 const keys=sequences[form*3+slot]
 if(age>=impactAt(form,slot)+135)return age<1300?19:0
 return keys[cue(slot,age)][0]
}
export function origin(form:number,slot:number,age:number,foot:Point,dir:number,size:number){
 const keys=sequences[form*3+slot]
 // Travelling attacks detach at release. Lightning follows the moving sword.
 const key=cue(slot,form===2&&slot===0?age:Math.min(age,releaseAt))
 const [,dx,dy]=keys[key],s=size*scaleFor(form)/100
 return {x:foot.x+dir*s*dx,y:foot.y-s*dy}
}
export function technique(c:C,form:number,slot:number,age:number,foot:Point,target:Point,dir:number,size:number,w:number,h:number){
 const code=form*3+slot,color=arts[form][slot][1],s=size*scaleFor(form)
 const {x,y}=origin(form,slot,age,foot,dir,size)
 if(age<releaseAt){
  if(age>140)glow(c,x,y,s*(.022+.072*unit((age-140)/280)),color)
  return
 }
 const elapsed=age-releaseAt,t=unit(elapsed/(castEnd-releaseAt))
 if(t>=1)return
 const u=unit(elapsed/travel[code])
 const after=unit((elapsed-travel[code])/(castEnd-impactAt(form,slot)))
 if(code===8){
  const b=portalBounds(w,h,size,target)
  if(elapsed<180){
   const progress=elapsed/180
   c.save();c.strokeStyle=color;c.shadowBlur=10;c.shadowColor=color;c.lineWidth=size*.033
   c.beginPath();c.moveTo(x,y)
   c.lineTo(x+(b.x-x)*progress,y+(b.y-y)*progress);c.stroke();c.restore()
  }else{
   const phase=(elapsed-180)/(castEnd-releaseAt-180)
   meido(c,target,size,phase,w,h)
   c.save();c.translate(b.x,b.y)
   for(let j=0;j<22;j++){
    const k=(phase*2+j*.618)%1,a=j*2.4-phase*4
    c.globalAlpha=Math.sin(k*Math.PI)*Math.sin(phase*Math.PI)
    c.fillStyle=j%2?'#6645b4':'#e6c7ff'
    c.fillRect(Math.cos(a)*b.r*(1.48-k),Math.sin(a)*b.r*(1.48-k),4,6)
   }
   c.restore()
  }
  return
 }
 const dx=target.x-x,dy=target.y-y,len=Math.hypot(dx,dy)
 c.save();c.translate(x,y);c.rotate(Math.atan2(dy,dx))
 c.globalAlpha=unit((1-t)*3)
 if(code===6||code===7||code===10)c.globalAlpha*=unit((impactAt(form,slot)+135-age)/135)
 c.shadowColor=color;c.shadowBlur=8;c.lineCap='round'
 const line=(width:number,ink=color)=>{c.strokeStyle=ink;c.lineWidth=width;c.stroke()}
 const r=size*.55*(.04+.96*unit(u*4))
 if(code===5||code===11){
  // The demon's fire spreads outward. The hound concentrates energy before detonation.
  const burst=after
  glow(c,len*u,0,r*(.55+burst),color)
  c.translate(len*u,0)
  if(code===5){
   for(let i=0;i<14;i++){
    c.rotate(tau/14)
    const tip=r*(.43+burst*1.65)*(.84+.22*Math.sin(t*29+i))
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(tip*.54,-tip*.44,tip,0)
    c.quadraticCurveTo(tip*.68,-tip*.19,0,0)
    c.fillStyle=i%2?'#ffbb37':'#ef2921';c.fill()
   }
  }else{
   for(let i=0;i<5;i++){
    c.rotate(tau/5+.2*t)
    c.beginPath();c.ellipse(0,0,r*(.55+burst*1.6),r*.23,0,0,tau);line(3,i%2?'white':color)
   }
  }
  glow(c,0,0,r*.74,code===5?'#ffbc29':'#58e8ff')
  c.restore();return
 }else if(code===0||code===3||code===4){
  // Wind crests, descending claw marks and spinning blood blades.
  c.translate(len*u,0)
  if(code===3)c.rotate(-.82)
  if(code!==4){
   c.save()
   for(let i=-1;i<=1;i++){
    c.globalAlpha=.42
    c.beginPath();c.moveTo(-r*1.2,i*r*.72)
    c.quadraticCurveTo(-r*.42,i*r*.34+Math.sin(t*26+i)*r*.2,0,i*r*.41)
    line(size*.036,code===3?'#ff6c3f':'#ffd35c')
   }
   c.restore()
  }
  for(let i=-1;i<=1;i++){
   c.save();c.translate(i*r*.32,i*r*(code===4? .62:.21))
   if(code===4)c.rotate(t*18+i)
   c.beginPath();c.moveTo(0,-r);c.quadraticCurveTo(code===3?r*.24:r,0,0,r)
   line(size*.085);line(size*.025,'white');c.restore()
  }
 }else if(code===1){
  c.translate(len*u,0)
  for(let i=0;i<9;i++){
   if(i*r*.16>len*u)break
   c.beginPath();c.ellipse(-i*r*.16,0,r*.21,r*(1-i*.08),.28+Math.sin(t*23+i)*.12,0,tau)
   line(4,i%2?color:'white')
  }
 }else if(code===2){
  for(let i=-5;i<=5;i++){
   c.save();c.translate(len*unit(u-Math.abs(i)*.024),r*i*.25*Math.sin(u*2.5))
   c.rotate(i*.045);c.beginPath();c.moveTo(r*.45,0);c.lineTo(0,6);c.lineTo(-r*.68,0);c.lineTo(0,-6);c.closePath()
   c.fillStyle='#caffff';c.fill();line(2);c.restore()
  }
 }else if(code===7||code===6){
  for(let j=0;j<(code===7?1:5);j++){
   c.beginPath()
   for(let i=0;i<=48;i++){
    const v=i/48
    const offset=code===7?Math.sin(v*13-t*19)*.73:Math.sin(i*33+j*5+Math.floor(t*22))*.24+(j-2)*.29
    c.lineTo(v*len*u,r*offset*Math.sin(v*Math.PI))
   }
   line(7);line(2,'white')
  }
 }else if(code===10){
  for(let i=0;i<30;i++){
   const p=i===0?1:(i*.071+t)%1
   c.globalAlpha=(1-t)*.55*unit((impactAt(form,slot)+135-age)/135)
   glow(c,len*u*p,Math.sin(i*9+t*7)*r*p,r*(.38+p*.58),color)
  }
 }else if(code===9){
  c.translate(len*u,0)
  for(const sign of [-1,1]){
   c.beginPath();c.arc(0,0,r,sign*1.57-.9,sign*1.57+.9);line(6,'white')
   for(let i=-2;i<=2;i++){
    c.beginPath();c.moveTo(i*r*.29,sign*r*.84);c.lineTo(i*r*.28,sign*r*.38);line(4)
   }
  }
 }else{
  glow(c,len*u,0,r*.82,color)
  for(let i=0;i<3;i++)ring(c,len*u,0,r*((t*3+i/3)%1),color,3)
 }
 if(u===1&&code!==10){
  c.globalAlpha=unit((1-t)*3)
  const p=after
  c.translate(code===0||code===1||code===3||code===4||code===9?0:len,0)
  glow(c,0,0,r*(1+p),color)
  for(let i=0;i<12;i++){
   c.rotate(tau/12)
   c.fillStyle=i%2?'white':color
   c.fillRect(r*p*1.75,0,r*.3,3)
  }
 }
 c.restore()
}

export async function previewYokai(c:C,sheet:string,row:number,mode:string){
 const art=await loadArt(sheet)
 return (time:number)=>{
  const elapsed=Math.max(0,time),t=elapsed%2800,slot=Math.floor(elapsed/2800)%3
  const changing=mode==='Biến hình',running=mode==='Di chuyển'
  const current=changing&&t<850?0:row,form=formIndex(sheet,current)
  const s=petScale*(mode==='Kỹ năng'?113:changing&&sheet==='Sesshomaru'&&row===1?105:150),dir=running&&t>1400?-1:1
  const x=running?160+320*(1-Math.abs(1-t/1400)):changing?320:142
  c.clearRect(0,0,640,360)
  if(!running&&!changing){
   c.textAlign='center';c.fillStyle='#1b2354';c.font='bold 20px sans-serif'
   c.fillText(arts[form][slot][0],320,350)
  }
  const frame=running?4+Math.floor(t/110)%4:changing?(t<500?0:t<850?28:t<1200?30:31):t<castEnd?castPose(form,slot,t):0
  actor(c,art[current],frame,x,326,s*scaleFor(form),dir)
  if(changing)morph(c,x,326,s*scaleFor(form),form,unit((t-350)/1000))
  else if(!running)technique(c,form,slot,t,{x,y:326},{x:463,y:185},1,s,640,360)
 }
}
