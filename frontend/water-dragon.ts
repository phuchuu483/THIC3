import {contact,release,end} from './ninjaSkills'

const clamp=(x:number)=>Math.min(1,Math.max(0,x))
const smooth=(v:number)=>{const t=clamp(v);return t*t*(3-2*t)}
const {sin,cos,PI}=Math
type C=CanvasRenderingContext2D

// Coordinates relative to the caster's feet, in hundredths of a pet height.
export function waterDragon(c:C,head:HTMLImageElement,age:number,time:number,dx:number,dy:number,room=125){
 const grow=smooth((age-65)/(release-65)),u=smooth((age-release)/(contact-release))
 const splash=clamp((age-contact)/(end-contact))
 const wave=time*.005
 c.save()
 c.lineJoin=c.lineCap='round'
 function ripple(x:number,y:number,r:number,stretch:number){
  for(let i=0;i<3;i++){
   const a=wave+i*2.1
   c.beginPath();c.ellipse(x,y,r*(1-.14*i),r*stretch*(1-.17*i),0,a,a+4.9)
   c.lineWidth=5-i;c.strokeStyle=['#0873d5','#28d8ff','#edffff'][i];c.stroke()
  }
 }
 c.save()
 c.globalAlpha*=1-u
 ripple(0,-4,52*smooth(age/310),.19)
 c.restore()
 if(grow>0&&splash<.22){
  c.save()
  c.globalAlpha*=1-smooth(splash/.22)
  const pitch=Math.atan2(dy+125,Math.max(75,dx-110))
  const angle=pitch*(.24+.76*u)
  const k=grow*(1-.28*u)
  // Move the tip of the snout to the aim point, then dissolve.
  const x=(Math.min(119,room-6)*grow)*(1-u)+dx*u
  const y=(-132+5*sin(wave))*grow*(1-u)+dy*u
  const nx=x-92*k*cos(angle),ny=y-92*k*sin(angle)
  const bend=sin(wave)*9
  const length=Math.hypot(nx,ny)
  const count=Math.min(92,40+Math.floor(length/14))
  const tail=smooth((u-.45)/.65)*.75
  const points:{x:number;y:number;r:number}[]=[]
  for(let i=0;i<=count;i++){
   const v=tail+(1-tail)*i/count,b=1-v
   const curl=3*v*b*grow*(1-u)
   const ripple=sin(v*10-wave*1.6)*sin(PI*v)*grow
   const px=nx*v*v*(3-2*v)+curl*(b*156-v*(158+bend))+u*nx*v*(1-v)*(1-2*v)-ripple*13*sin(angle)
   const py=ny*(v+v*(1-v)*(.56-u*.56))+curl*(b*12-v*34)+ripple*(5+u*14)*cos(angle)
   points.push({x:px,y:py,r:(7+15*v+2*sin(11*v-wave))*k})
  }
  const spine=points.map((p,i)=>{
   const a=points[Math.max(0,i-1)],b=points[Math.min(count,i+1)]
   const d=Math.max(.001,Math.hypot(b.x-a.x,b.y-a.y))
   return {...p,rx:(a.y-b.y)*p.r/d,ry:(b.x-a.x)*p.r/d}
  })
  function stream(offset:number,width:number,color:string,phase:number){
   c.beginPath()
   for(const side of [1,-1]){
    for(let j=0;j<=count;j++){
     const i=side===1?j:count-j,p=spine[i]
     const f=offset+side*width+(phase ? .13*sin(i*15/count-wave*2+phase):0)
     c.lineTo(p.x+p.rx*f,p.y+p.ry*f)
    }
   }
   c.closePath();c.fillStyle=color;c.fill()
  }
  stream(0,1.05,'#094eb2',0)
  stream(0,.94,'#0a91eb',0)
  stream(-.56,.32,'#43e8ff',1)
  stream(.4,.32,'#0958c8',2)
  stream(.16,.1,'#52dcff',3)
  stream(-.74,.065,'#e6ffff',1)
  stream(.84,.11,'#aeffff',2)
  // Travelling whitewater crests following the local tangent.
  for(let j=0;j<16;j++){
   const v=(j/16+wave*.09)%1,p=spine[Math.floor(v*count)]
   c.save()
   c.translate(p.x,p.y);c.rotate(Math.atan2(-p.rx,p.ry))
   c.scale(k*sin(PI*v),k*sin(PI*v)*(j%2?1:-1))
   c.beginPath();c.moveTo(11,13)
   c.bezierCurveTo(-1,14,-2,24,-18,21)
   c.quadraticCurveTo(-11,21,-9,17)
   c.quadraticCurveTo(-16,20,-23,16)
   c.quadraticCurveTo(-12,17,0,12)
   c.fillStyle=j%3?'#c7f5ff':'#fff';c.fill();c.restore()
  }
  for(let j=0;j<26;j++){
   const v=(j*.38197+wave*.13)%1,p=spine[Math.floor(v*count)]
   const a=(j%2?1:-1)*(1.08+.42*sin(v*13+j))
   c.beginPath();c.arc(p.x+p.rx*a,p.y+p.ry*a,(1+j%3)*k,0,2*PI)
   c.fillStyle=j%2?'#c4ffff':'#44d5ff';c.fill()
  }
  c.translate(x,y);c.rotate(angle);c.scale(k,k)
  c.drawImage(head,-140,-43,144,76)
  c.restore()
 }
 if(splash>0){
  c.globalAlpha*=1-smooth((splash-.12)/.88)
  const r=95*(1-(1-splash)**3)
  ripple(dx,dy,r,.38)
  for(let i=0;i<32;i++){
   const a=i*2.4,d=r*(.5+.15*(i%5))
   const x=dx+d*cos(a),y=dy+d*sin(a)-splash*(1-splash)*128+60*splash*splash
   c.beginPath();c.ellipse(x,y,3+8*(1-splash),2+i%3,a,0,2*PI)
   c.fillStyle=['#078be8','#74ecff','#e2ffff'][i%3];c.fill()
  }
 }
 c.restore()
}

