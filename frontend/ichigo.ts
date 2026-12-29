import type {Skill} from './pet-skills'

type Brush=CanvasRenderingContext2D
export type BladePattern='arc'|'wave'|'cut'|'claw'|'orb'|'ray'|'void'|'cross'|'chain'
type Move=[string,BladePattern,number]
type Kit=[Move,Move,Move]
// Gesture order: click, double click, hold. Each shot retains its own
// technique even when the player changes form before it lands.
const kits:Kit[]=[
 [['Nguyệt Trảm','arc',1],['Song Nguyệt','arc',2],['Getsuga Tenshō','wave',1]],
 [['Hắc Trảm','arc',2],['Shunpo Liên Trảm','cut',4],['Kuroi Getsuga Tenshō','wave',2]],
 [['Hư Trảo','claw',3],['Bala','orb',4],['Cero','ray',1]],
 [['Ảnh Trảm','cut',1],['Hắc Triều','wave',3],['Final Getsuga Tenshō','void',1]],
 [['Song Đao Trảm','cross',1],['Song Nguyệt Liên Kích','arc',3],['Getsuga Jūjishō','cross',2]],
 [['Huyết Trảm','arc',1],['Xích Tỏa','chain',1],['Huyết Liên Phong Ấn','chain',3]],
 [['Giác Trảm','claw',2],['Bạch Cốt Liệt Trảm','cut',3],['Gran Rey Cero Getsuga','ray',2]],
 [['Lam Nguyệt','arc',2],['Thiên Tỏa','chain',2],['Hắc Kiếm Liên Trảm','cut',7]]
]
export const aura=['#009fea','#ed174d','#ff471c','#7846c5','#07cabe','#ef1235','#fb9926','#249bff']
export function technique(row:number,mode:'near'|'far'|'hold'|'rapid'):Skill{
 const slot=mode==='hold'?2:mode==='far'?1:0
 const [name,pattern,count]=kits[row][slot]
 return {name,color:aura[row],shape:'zanpakuto',blade:{pattern,count,row,slot}}
}
function link(c:Brush,x:number,y:number,angle:number,odd:number){
 c.save()
 c.translate(x,y)
 c.rotate(angle)
 c.beginPath()
 c.ellipse(0,0,.18,odd ? .04:.095,0,0,Math.PI*2)
 c.stroke()
 c.restore()
}
export function bladeArt(c:Brush,skill:Skill,time:number){
 const {pattern,count,row,slot}=skill.blade!
 const t=time*.006
 const dark=[1,3,5,7].includes(row)
 c.scale(1+slot*.28,1+slot*.28)
 c.shadowColor=skill.color
 c.shadowBlur=9
 c.lineCap='round'
 c.strokeStyle=skill.color
 c.fillStyle=dark?'#120f27':row===6?'#fffde2':'#e2fcff'
 c.lineWidth=.08
 for(let i=0;i<count;i++){
  c.save()
  const k=i-(count-1)/2
  if(pattern==='chain'){
   c.rotate(k*.46)
   for(let j=0;j<11;j++)link(c,-j*.26,.28*Math.sin(t-j*.55),.51*Math.cos(t-j*.55),j%2)
  }else if(pattern==='orb'||pattern==='ray'){
   c.translate(-i*.73,k*.42)
   c.beginPath()
   c.arc(0,0,(pattern==='ray'?.82:.35)+.04*Math.sin(t),0,Math.PI*2)
   c.fill();c.stroke()
   c.strokeStyle='white';c.lineWidth=.045
   c.beginPath();c.ellipse(0,0,.25,.86,t+i,0,Math.PI*2);c.stroke()
  }else if(pattern==='void'){
   c.rotate(-.25)
   for(let j=-7;j<=7;j++){
    c.beginPath();c.moveTo(0,0);c.lineTo(-1.4+.5*Math.sin(t+j),j*.25)
    c.lineTo(.35,j*.15);c.fill();c.stroke()
   }
  }else if(pattern==='cut'||pattern==='claw'){
   c.translate(k*.31,k*.23)
   c.rotate(pattern==='cut'?(i%2?-.82:.82):-.42)
   c.beginPath();c.moveTo(-1.24,.1);c.quadraticCurveTo(.1,-.42,1.24,0)
   c.quadraticCurveTo(.1,-.13,-1.24,.1);c.fill();c.stroke()
  }else{
   c.translate(-i*.38,0)
   if(pattern==='wave')c.scale(1.45,1.35)
   for(let j=0;j<(pattern==='cross'?2:1);j++){
    c.save()
    if(pattern==='cross')c.rotate(j?-.77:.77)
    c.beginPath();c.moveTo(-.65,-1.3)
    c.quadraticCurveTo(1.5,0,-.65,1.3)
    c.quadraticCurveTo(.62,0,-.65,-1.3);c.fill();c.stroke()
    c.restore()
   }
  }
  c.restore()
 }
}

// Local coordinates in units of one character height, feet at the origin.
export function awaken(c:Brush,row:number,t:number,power:number){
 c.save()
 c.translate(0,-.48)
 c.globalAlpha*=power
 c.strokeStyle=aura[row]
 c.shadowColor=aura[row]
 c.shadowBlur=8
 c.lineWidth=.036
 c.lineCap='round'
 const tau=Math.PI*2
 if(row===5){
  c.scale(.46,.46)
  c.lineWidth=.085
  for(const sign of [-1,1])for(let i=-6;i<=6;i++){
   const x=(i+(t*5)%1)*.26
   link(c,x,sign*x*.66,sign*.58,i%2)
  }
 }else if(row===2){
  for(const d of [-1,1]){
   c.beginPath();c.moveTo(d*.12,0);c.quadraticCurveTo(d*.9,-.35,d*.31,-.91*power)
   c.lineTo(d*.35,-.37);c.stroke()
  }
 }else if(row===3){
  for(let i=-5;i<=5;i++){
   c.strokeStyle=i%2?'#120b26':aura[row]
   c.lineWidth=.082
   c.beginPath();c.moveTo(i*.11,.45);c.quadraticCurveTo(i*.19,.1,i*.1+.17*Math.sin(i+t*9),.4-power*(1.15+.25*Math.cos(i)));c.stroke()
  }
 }else if(row===4||row===6){
  for(const d of [-1,1]){
   c.save();c.rotate(d*(row===4 ? .77:.31))
   c.fillStyle=row===6?'#fff8da':'#9affff'
   c.beginPath();c.moveTo(-.085,.7);c.lineTo(0,-power);c.lineTo(.085,.7);c.fill();c.stroke();c.restore()
  }
 }else{
  const n=row===0?1:row===1?3:8
  for(let i=0;i<n;i++){
   c.save();c.rotate(i*tau/n+t*(row===1?-8:5))
   c.strokeStyle=row===7&&i%2?'#fff':aura[row]
   c.beginPath();c.arc(0,0,.36+.35*power,0,tau*.72/n);c.stroke()
   c.restore()
  }
 }
 c.restore()
}

// Draw the wake along the shot vector. Cero remains connected to its source.
export function bladeTrail(c:Brush,skill:Skill,x:number,y:number,angle:number,r:number,distance:number,time:number){
 const beam=skill.blade?.pattern==='ray'
 const length=beam?distance:Math.min(distance,r*6)
 if(length<1)return
 c.save()
 c.translate(x,y)
 c.rotate(angle)
 const fade=c.createLinearGradient(-length,0,0,0)
 fade.addColorStop(0,skill.color+(beam?'cc':'00'))
 fade.addColorStop(1,skill.color+'e0')
 c.fillStyle=fade
 c.shadowColor=skill.color
 c.shadowBlur=10
 const width=r*(beam ? .82 : .65)
 c.beginPath()
 c.moveTo(-length,beam?-width*.55:0)
 c.lineTo(0,-width);c.lineTo(0,width)
 c.lineTo(-length,beam?width*.55:0)
 c.fill()
 c.lineCap='round'
 for(let i=-2;i<=2;i++){
  const offset=width*i*.42
  c.lineWidth=i===0&&beam?width*.64:1.5
  c.strokeStyle=i===0?'#fff':i%2?'#ffffffba':skill.color
  c.beginPath()
  for(let j=0;j<=28;j++){
   const u=j/28
   const bend=beam?Math.sin(time*.016+i+u*12)*width*.32:0
   c.lineTo(-length*u*(beam?1:1-Math.abs(i)*.16),offset*(1-u*.6)+(i?bend:0))
  }
  c.stroke()
 }
 c.restore()
}
