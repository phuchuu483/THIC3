export const spiritSkills=[
 ['Phong đao','Lốc xoáy','10 lưỡi gió'],
 ['Thủy cầu','Dòng nước xoắn','10 thủy đạn'],
 ['Hỏa cầu','Khè lửa','10 đạn lửa'],
 ['Lôi cầu','Sét phân nhánh','10 lôi đạn'],
 ['Địa thạch','Trụ đá trồi','10 mảnh nham thạch']
]
export const palettes=[
 ['#168768','#83f8b6'],['#086cde','#5defff'],['#ee3910','#ffce27'],
 ['#7324cc','#ffed35'],['#824026','#ffb556']
]
type C=CanvasRenderingContext2D
export const burstTimes=Array.from({length:10},(_,i)=>i*200)
export const clamp=(v:number,a=0,b=1)=>Math.max(a,Math.min(b,v))
export function nextEffect(previous:number){
 return previous<0?Math.floor(Math.random()*3):(previous+1+Math.floor(Math.random()*2))%3
}
function line(c:C,color:string,width:number,...points:number[]){
 c.beginPath()
 for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
 c.strokeStyle=color;c.lineWidth=width;c.stroke()
}
function dot(c:C,x:number,y:number,r:number,color:string){
 c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill()
}
function shard(c:C,r:number,hot:boolean){
 c.beginPath();c.moveTo(-r,-r*.3);c.lineTo(-.45*r,-r);c.lineTo(r*.6,-r*.85)
 c.lineTo(r,.25*r);c.lineTo(.45*r,r);c.lineTo(-.7*r,.75*r);c.closePath()
 c.fillStyle=hot?'#763224':'#925033';c.fill()
 line(c,hot?'#ff8229':'#e9b278',r*.24,-r*.66,-r*.28,-r*.34,-r*.71,r*.42,-r*.6)
 if(hot)line(c,'#ffc445',r*.14,0,-r*.7,-r*.24,.12*r,.3*r,r*.27,.17*r,r*.84)
}
function bolt(c:C,x:number,y:number,length:number,slope:number,t:number){
 const points=[x,y]
 for(let i=1;i<13;i++)points.push(x+i*length/13,y+i*slope/13+Math.sin(i*37+Math.floor(t/80))*6)
 points.push(x+length,y+slope)
 line(c,'#8031d1',6,...points);line(c,'#ffdb29',3.8,...points);line(c,'#fff',1.6,...points)
}
function shot(c:C,e:number,t:number,small:boolean){
 const [dark,light]=palettes[e]
 c.save()
 if(small)c.scale(.55,.55)
 if(e===0){
  c.beginPath();c.moveTo(-9,-24);c.quadraticCurveTo(31,0,-9,24);c.quadraticCurveTo(12,0,-9,-24)
  c.fillStyle=light;c.fill();c.strokeStyle=dark;c.lineWidth=2;c.stroke()
  line(c,'white',2,5,-7,7,0,5,7)
 }else if(e===4){
  c.rotate(t/120);shard(c,16,small)
 }else{
  if(e===2){
   c.beginPath();c.moveTo(1,-13);c.lineTo(-40,-9);c.lineTo(-28,-3);c.lineTo(-57,5);c.lineTo(0,13)
   c.fillStyle=dark;c.fill()
  }
  if(e===3)for(let i=0;i<4;i++){c.rotate(Math.PI/2);bolt(c,6,0,18,0,t+i*80)}
  const g=c.createRadialGradient(4,-5,1,0,0,15)
  g.addColorStop(0,'white');g.addColorStop(.48,light);g.addColorStop(1,dark)
  c.fillStyle=g;c.beginPath();c.arc(0,0,15,0,Math.PI*2);c.fill()
  if(e===1){c.strokeStyle='#fff';c.lineWidth=2;c.beginPath();c.arc(0,0,11,t/120,t/120+2);c.stroke()}
 }
 c.restore()
}
function stream(c:C,e:number,t:number,span:number,ground:number){
 const u=clamp(t/400),[dark,light]=palettes[e]
 c.globalAlpha*=clamp((1500-t)/300)
 if(e===0){
  c.translate(span*t/1600,0)
  for(let i=0;i<10;i++){
   const r=(7+2.5*i)*u
   c.beginPath();c.ellipse(Math.sin(t/100+i*.4)*6,30-i*6,r,r*.27,-.15,0,Math.PI*2)
   c.lineWidth=4;c.strokeStyle=i%2?dark:light;c.stroke()
   dot(c,Math.cos(i+t/95)*r,30-i*6,2,'white')
  }
 }else if(e===3){
  bolt(c,0,0,span*u,0,t)
  for(const d of [-1,1])bolt(c,span*u*.53,0,span*u*.32,d*28*u,t+80)
 }else if(e===4){
  for(let i=0;i<7;i++){
   const h=Math.sin(Math.PI*clamp((t-i*130)/665))*(42+i*5)
   if(h<1)continue
   c.save();c.translate(span*(i+1)/8,ground);c.scale(.85,h/36);c.translate(0,-18)
   shard(c,18,false);c.restore()
  }
 }else{
  for(let i=0;i<=36;i++){
   const f=i/36,x=f*span*u,y=Math.sin(f*13-t/83)*(2+f*7)
   if(e===1){
    dot(c,x,y,6+f*4,dark);dot(c,x,-y,5+f*3,light);dot(c,x,-y-2,1.7,'white')
   }else{
    const r=5+f*(15+5*Math.sin(i*4-t/42))
    dot(c,x,y,r,dark);dot(c,x,y+1,r*.71,light);dot(c,x,y+2,r*.36,'#fff6b6')
   }
  }
 }
}
// All coordinates are relative to the species' emission point in a 100-unit pet.
export function effect(c:C,e:number,mode:number,age:number,span:number,ground:number,fly:boolean,origins?:Map<number,DOMMatrix>){
 const t=age-400
 if(t>2700)return
 c.save();c.lineCap='round';c.lineJoin='round'
 const [dark,light]=palettes[e]
 if(t<0){
  const k=clamp(age/400)
  dot(c,0,0,k*12,dark);dot(c,0,0,k*9,light);dot(c,1,-1,k*5,'white')
  for(let i=0;i<6;i++)dot(c,Math.sin(i*2+k*4)*(1-k)*27,Math.cos(i*2+k*4)*(1-k)*27,2,light)
 }else if(mode===1){
  if(fly&&e!==4)c.rotate(.32)
  stream(c,e,t,span,ground)
 }else for(const delay of mode===2?burstTimes:[0]){
  const p=(t-delay)/(mode===2?785:1080)
  if(p<0||p>=1)continue
  // Lock a projectile to its world-space launch transform, even during recoil.
  if(origins&&!origins.has(delay))origins.set(delay,c.getTransform())
  c.save()
  if(origins)c.setTransform(origins.get(delay)!)
  c.globalAlpha*=clamp((1-p)*5)
  c.translate(span*p,(fly?span*p*.32:0)-Math.sin(Math.PI*p)*(mode===2?12+12*Math.sin(delay/190):24))
  shot(c,e,t-delay,mode===2);c.restore()
 }
 c.restore()
}
