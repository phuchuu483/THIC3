// Local units: the actor is 100 high, facing +X. Only the leading edge
// reaches the pointer. The wake stays anchored to the casting hand.
type Brush=CanvasRenderingContext2D
const {sin,cos,PI}=Math
const unit=(x:number)=>Math.min(1,Math.max(0,x))
const black='#0c0817',violet='#aa4bff',white='#fffaff'
export function moonPath(dx:number,dy:number,u:number){
 const x0=16,y0=-42
 const x=dx-x0,y=dy-y0,p=unit(u)
 return {x:x0+p*x,y:y0+p*y,length:p*Math.hypot(x,y),angle:Math.atan2(y,x)}
}
function stroke(c:Brush,color:string,width:number){
 c.strokeStyle=color;c.lineWidth=width;c.stroke()
}
function edge(c:Brush,w:number){
 stroke(c,'#8720ff49',w*7)
 stroke(c,violet,w*3)
 stroke(c,white,w)
}
function shard(c:Brush,x:number,y:number,a:number,r:number){
 c.save();c.translate(x,y);c.rotate(a);c.scale(r,r)
 c.beginPath();c.moveTo(-1,0);c.lineTo(-.2,-.77);c.lineTo(.97,-.36);c.lineTo(.61,.55);c.lineTo(-.48,.69);c.closePath()
 c.fillStyle=black;c.fill()
 c.beginPath();c.moveTo(-1,0);c.lineTo(-.2,-.77);c.lineTo(.97,-.36);c.lineTo(0,-.18)
 c.fillStyle='#b690ed';c.fill();c.restore()
}

export function gatherMoon(c:Brush,charge:number,t:number,quality:number){
 c.save();c.translate(17,-41);c.globalAlpha*=charge
 const glow=c.createRadialGradient(0,0,0,0,0,28)
 glow.addColorStop(0,'#ffffff');glow.addColorStop(.12,'#d598ff');glow.addColorStop(.4,'#6a20aeaa');glow.addColorStop(1,'#6110ae00')
 c.fillStyle=glow;c.fillRect(-28,-28,56,56)
 for(let i=0;i<4+quality;i++){
  const a=t*.006+i*2.4
  const r=15+charge*(17+8*sin(i+t*.009))
  c.save();c.rotate(a);c.scale(1,.6)
  c.beginPath();c.moveTo(0,0);c.bezierCurveTo(r*.8,0,r,-r,r*.1,-r)
  c.quadraticCurveTo(r*.72,-r*.46,0,0)
  c.fillStyle=black;c.fill();stroke(c,'#c081ff',.6)
  c.restore()
 }
 c.beginPath();c.moveTo(-5,6);c.lineTo(8,-11);edge(c,.9)
 c.restore()
}

// Each strand spans the distance actually travelled, with both ends pinned.
function wake(c:Brush,length:number,t:number,quality:number){
 const count=5+quality*3
 const haze=c.createLinearGradient(0,-48,0,48)
 haze.addColorStop(0,'#7815ff00');haze.addColorStop(.5,'#af53ff99');haze.addColorStop(1,'#7815ff00')
 c.beginPath();c.moveTo(-length,0);c.quadraticCurveTo(-length*.55,-90,0,0);c.quadraticCurveTo(-length*.45,90,-length,0)
 c.fillStyle=haze;c.fill()
 for(let i=0;i<count;i++){
  const k=i/count,phase=i*4.7+t*.008
  const width=i===0?17:2+5*k
  const height=i===0?0:(i%2?1:-1)*k*65
  const curl=sin(phase)*(i===0?8:31)
  c.beginPath();c.moveTo(-length,0)
  c.bezierCurveTo(-length*.71,height*.4+curl-width,-length*.35,height*1.25-curl-width,0,0)
  c.bezierCurveTo(-length*.35,height*1.25-curl+width,-length*.71,height*.4+curl+width,-length,0)
  c.fillStyle=i===0?black:i%3===0?'#6725acaa':'#160d2cda';c.fill()
  if(i%3===0)stroke(c,'#bf76ffb0',.8)
 }
 c.beginPath();c.moveTo(-length,0)
 c.bezierCurveTo(-length*.67,7*sin(t*.01),-length*.34,-7*cos(t*.01),0,0)
 edge(c,1.35)
 for(let i=0;i<12+quality*9;i++){
  const f=(i*.618+t*.00068)%1
  const h=sin(PI*f)
  shard(c,-length*f,h*sin(i*23)*55,t*.007+i, h*(1+i%5))
 }
}

function crescent(c:Brush,t:number,quality:number){
 // The slightly raised top horn keeps the lower edge visible along the footer.
 // Fine ink filaments peel away behind the horns.
 for(let i=0;i<10+quality*4;i++){
  const phase=t*.006+i*4.7,k=(i%7)/7
  const x=-128-57*k+sin(phase)*19,y=i%2?-109+48*k:35-31*k
  const bend=cos(phase)*18
  c.beginPath();c.moveTo(-20,-11)
  c.bezierCurveTo(-48,y*.88,-107,y+bend,x,y)
  c.bezierCurveTo(-107,y+bend,-70,y*.71,-20,-11)
  c.fillStyle=i%3?'#0e071ef5':'#381752bb';c.fill()
 }
 const g=c.createLinearGradient(-118,-12,0,0)
 g.addColorStop(0,'#140a2600');g.addColorStop(.32,'#0b0716');g.addColorStop(.79,'#170d2b');g.addColorStop(1,'#05030c')
 c.beginPath();c.moveTo(-126,-128)
 c.bezierCurveTo(-51,-137,0,-66,0,0)
 c.bezierCurveTo(0,33,-65,45,-124,42)
 c.bezierCurveTo(-60,28,-43,7,-48,-21)
 c.bezierCurveTo(-51,-78,-82,-116,-126,-128)
 c.fillStyle=g;c.fill()
 for(let i=0;i<8+quality*5;i++){
  const v=i/18,r=sin(i*7+t*.009)*11
  c.beginPath();c.moveTo(-134+r,-128+48*v)
  c.bezierCurveTo(-47,-139+58*v,-51*v,-53,-5-v*50,-2)
  c.bezierCurveTo(-48*v,-44,-59,-127+58*v,-134+r,-128+48*v)
  c.fillStyle=i%4?'#080512bd':'#7037b25c';c.fill()
 }
 c.beginPath();c.moveTo(-125,-128)
 c.bezierCurveTo(-51,-137,0,-66,0,0)
 c.bezierCurveTo(0,33,-65,45,-124,42)
 edge(c,2.3)
 for(let i=0;i<6;i++){
  const f=(i/6+t*.00049)%1
  const y=-114+f*142,x=y<0?-.004*y*y:-.024*y*y
  const d=sin(i*33+t*.012)*9
  c.beginPath();c.moveTo(x,y);c.lineTo(x+10+d,y-7);c.lineTo(x+4+d,y-10);c.lineTo(x+18+d,y-20-d)
  edge(c,.52)
 }
}
function rupture(c:Brush,p:number,t:number,quality:number){
 c.save();c.globalAlpha*=1-p
 c.scale(1+.07*sin(t*.09)*(1-p),.65+.35*unit(p*5))
 c.beginPath();c.moveTo(-11,-144);c.quadraticCurveTo(27,-78,0,0)
 c.quadraticCurveTo(-24,-70,-11,-144);c.fillStyle=black;c.fill()
 c.beginPath();c.moveTo(-11,-144);c.quadraticCurveTo(8,-76,0,0);c.lineTo(-6,49);edge(c,2)
 for(const side of [-1,1]){
  c.beginPath();c.moveTo(0,0)
  for(let i=1;i<=7;i++)c.lineTo(side*i*15*unit(p*5),sin(7*i+side)*4)
  stroke(c,black,3);stroke(c,'#dbadff',1)
 }
 for(let i=0;i<16+quality*8;i++){
  const a=i*2.4,r=(40+i%9*12)*Math.sqrt(p)
  shard(c,cos(a)*r,-Math.abs(sin(a))*r+48*p*p,t*.01+i,(2+i%6)*(1-p))
 }
 c.restore()
}

export function blackMoon(c:Brush,dx:number,dy:number,u:number,after:number,t:number,quality:number,clash:boolean){
 const path=moonPath(dx,dy,u)
 c.save();c.translate(path.x,path.y)
 c.save();c.rotate(path.angle)
 const fade=1-unit(after*2.8)
 c.globalAlpha*=fade
 const growth=unit(u*4)
 if(fade>0&&growth>0){
  wake(c,path.length,t,quality)
  c.scale(Math.min(growth,.14+path.length/161),growth*(.35+.65*unit(path.length/100)))
  crescent(c,t,quality)
 }
 c.restore()
 if(!clash&&u>=1&&after<.8)rupture(c,after/.8,t,quality)
 c.restore()
}
