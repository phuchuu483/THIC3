type Brush=CanvasRenderingContext2D
const tau=Math.PI*2
function line(c:Brush,points:number[],color:string,width:number){
  c.strokeStyle=color;c.lineWidth=width;c.beginPath()
  c.moveTo(points[0],points[1])
  for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
  c.stroke()
}
function disc(c:Brush,r:number,color:string|CanvasGradient){
  c.fillStyle=color;c.beginPath();c.arc(0,0,r,0,tau);c.fill()
}
export function orb(c:Brush,x:number,y:number,r:number,time:number){
  c.save();c.translate(x,y)
  const glow=c.createRadialGradient(0,0,0,0,0,r*1.7)
  glow.addColorStop(0,'#fff');glow.addColorStop(.55,'#fe55ff');glow.addColorStop(1,'#7735ff00')
  disc(c,r*1.7,glow)
  disc(c,r+2,'#fff1ff')
  const core=c.createRadialGradient(-r*.35,-r*.4,0,0,0,r)
  ;['#ce86ff','#6329ab','#180630','#0b0118','#9629e9'].forEach((v,i)=>core.addColorStop(i/4,v))
  disc(c,r,core)
  c.rotate(time*.004)
  for(let i=0;i<12;i++){
    c.rotate(tau/12)
    const d=r*(1.1+((i*.37+time*.001)%1)*.8)
    c.fillStyle=i%2?'#62edff':'#ff66c7'
    c.fillRect(d,-2,4,4)
    if(i%3===0)line(c,[r,0,r*1.12,6,r*1.08,10,d,16],'#f5e1ff',2)
  }
  c.restore()
}
export function emotion(c:Brush,x:number,y:number,s:number,t:number,angry:boolean){
  c.save();c.translate(x,y)
  if(angry){
    c.scale(s/85,s/85)
    for(let i=0;i<4;i++){
      c.rotate(tau/4)
      const p=[3,-13,5,-5,13,-3]
      line(c,p,'white',7);line(c,p,'#eb203e',4)
    }
  }else{
    for(let i=0;i<3;i++){
      const a=t*.006+i*tau/3
      c.save();c.translate(Math.cos(a)*s*.38,Math.sin(a)*s*.09)
      c.beginPath()
      for(let j=0;j<10;j++){
        const b=t*.005+j*tau/10,r=j%2?5:12
        c.lineTo(Math.cos(b)*r,Math.sin(b)*r)
      }
      c.closePath();c.lineWidth=2;c.strokeStyle='#9e500c';c.stroke();c.fillStyle='#ffeb38';c.fill();c.restore()
    }
  }
  c.restore()
}

// Fixed offsets keep branching fractures stable as they spread.
function cracks(c:Brush,r:number){
  for(let i=0;i<12;i++){
    c.save();c.rotate(i*tau/12+.16*Math.sin(i*17))
    const d=r*(.7+.29*Math.cos(i*7)),a=d*.09*Math.cos(i*19)
    const path=[0,0,.17*d,-a,.29*d,a*.4,.43*d,-a,.68*d,a,d,-a*1.4]
    const fork=[.43*d,-a,d*.52,-a-.13*d,d*.7,-d*.24]
    for(const p of [path,fork]){
      line(c,p,'#1e1236ba',3);line(c,p,'#fff',1.3)
    }
    if(i%2)line(c,[.17*d,-a,.24*d,.08*d,.2*d,.14*d],'white',1.5)
    c.restore()
  }
}
export type Shot={x:number;y:number;tx:number;ty:number;start:number;duration:number;r:number;big:boolean}
export function showShot(c:Brush,b:Shot,now:number,reduced:boolean){
  const elapsed=now-b.start,age=elapsed-b.duration
  const t=Math.min(1,elapsed/b.duration)
  if(age<0){
    const dx=b.tx-b.x,dy=b.ty-b.y,x=b.x+t*dx,y=b.y+t*dy
    if(!reduced){
      const tail=Math.min(.24,t)
      line(c,[x-dx*tail,y-dy*tail,x,y],'#a035f888',b.r)
      line(c,[x-dx*tail,y-dy*tail,x,y],'#fff0ff',b.r*.28)
    }
    orb(c,x,y,b.r,now)
    return true
  }
  const life=reduced?420:b.big?1700:550
  if(age>=life)return false
  c.save();c.translate(b.tx,b.ty)
  c.globalAlpha=Math.min(1,(life-age)/(life*.44))
  const radius=b.big?100+b.r*2.3:Math.min(56,b.r*3.6)
  if(b.big)cracks(c,radius*(reduced ? .55:1.25*Math.min(1,age/220)))
  const p=Math.min(1,age/500)
  if(p<1){
    const d=radius*(reduced ? .4:.2+.8*(1-(1-p)**3))
    c.globalAlpha*=1-p
    const flash=c.createRadialGradient(0,0,0,0,0,d)
    ;['#fff','#fff4ac','#fe639c','#9833ff','#5e26ee00'].forEach((v,i)=>flash.addColorStop(i/4,v))
    disc(c,d,flash)
    c.beginPath();c.arc(0,0,d*.85,0,tau);c.lineWidth=4;c.strokeStyle='white';c.stroke()
    for(let i=0;i<22;i++){
      c.rotate(tau/22)
      line(c,[d*.55,0,d*(.8+.36*Math.sin(i*2)),0],i%2?'#ffcf46':'white',3)
    }
  }
  c.restore()
  return true
}
