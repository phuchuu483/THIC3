import {gogetaTrail,gogetaImpact} from './gogeta'
import {bladeTrail} from './ichigo'
import {solarFlare,darkFlame,projectile,type Skill} from './pet-skills'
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
export function orb(c:Brush,x:number,y:number,r:number,time:number,color?:string){
  c.save();c.translate(x,y)
  const glow=c.createRadialGradient(0,0,0,0,0,r*1.7)
  glow.addColorStop(0,'#fff');glow.addColorStop(.55,color??'#fe55ff');glow.addColorStop(1,(color??'#7735ff')+'00')
  disc(c,r*1.7,glow)
  disc(c,r+2,'#fff1ff')
  const core=c.createRadialGradient(-r*.35,-r*.4,0,0,0,r)
  ;(color?['#fff','#eaffff',color,color,'#fff']:['#ce86ff','#6329ab','#180630','#0b0118','#9629e9']).forEach((v,i)=>core.addColorStop(i/4,v))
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
// Local coordinates follow the head on the seated and standing atlas frames.
export function dazed(c:Brush,sprites:HTMLImageElement,x:number,feet:number,s:number,dir:number,t:number){
  const wave=Math.sin(t*.012),step=Math.cos(t*.012)
  const frame=step<-.15?0:2
  c.save()
  c.translate(x,feet)
  c.scale(s/128,s/128)
  c.fillStyle='#30134838'
  c.beginPath();c.ellipse(0,0,42,5,0,0,tau);c.fill()
  c.translate(wave*7,-Math.abs(wave)*5)
  c.rotate(.25*wave+.06*Math.sin(t*.028))
  c.scale(dir,1)
  c.imageSmoothingEnabled=false
  c.drawImage(sprites,frame*128,0,128,128,-64,-119,128,128)
  c.save()
  c.translate(frame===0?17:23,-56)
  disc(c,14,'#361336')
  disc(c,12,'#fffadd')
  const spiral:number[]=[]
  for(let j=0;j<=44;j++){
    const a=t*.014+j*.285,r=1+j*.22
    spiral.push(r*Math.cos(a),r*Math.sin(a))
  }
  line(c,spiral,'#57248f',2.8)
  c.restore()
  // Sweat drops and short tremor marks move with the face.
  for(let i=0;i<2;i++){
    c.save();c.translate(49+i*10,-76+((t*.047+i*20)%32))
    c.rotate(.4)
    line(c,[0,-6,0,2],'#13528c',6)
    disc(c,4,'#51e9ff')
    c.restore()
    line(c,[-66-i*7,-76,-70-i*7,-64,-66-i*7,-52],'#603aa8',3)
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
    c.scale(s/100,s/100)
    for(let i=0;i<3;i++){
      const a=t*.008+i*tau/3
      c.beginPath();c.ellipse(0,0,40,10,-.14,a-1.7,a)
      c.lineWidth=4;c.strokeStyle=['#8b55ef','#ff9d24','#32bfea'][i];c.stroke()
      c.save();c.rotate(-.14);c.translate(40*Math.cos(a),10*Math.sin(a));c.rotate(a)
      c.beginPath()
      for(let j=0;j<10;j++){
        const b=j*tau/10,r=j%2?4:10
        c.lineTo(Math.cos(b)*r,Math.sin(b)*r)
      }
      c.closePath();c.lineWidth=2;c.strokeStyle='#512776';c.stroke();c.fillStyle='#ffef60';c.fill();c.restore()
    }
  }
  c.restore()
}

// Fixed offsets keep branching fractures stable as they spread.
export function cracks(c:Brush,r:number){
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
export type Shot={skill?:Skill;color?:string;beam?:boolean;x:number;y:number;tx:number;ty:number;start:number;duration:number;r:number;big:boolean}
export function showShot(c:Brush,b:Shot,now:number,reduced:boolean){
  if(b.skill?.shape==='solar'){
    const phase=(now-b.start)/420
    if(phase>=1)return false
    solarFlare(c,b.x,b.y,b.r*(reduced ? .38 : 1),reduced ? .5 : phase)
    return true
  }
  const elapsed=now-b.start,age=elapsed-b.duration
  const t=Math.min(1,elapsed/b.duration)
  if(age<0){
    const dx=b.tx-b.x,dy=b.ty-b.y,x=b.x+t*dx,y=b.y+t*dy
    if(!reduced){
      if(b.skill?.gogeta){
        const tail=b.skill.gogeta.slot===2?Math.min(.15,t):t
        gogetaTrail(c,b.skill,x-dx*tail,y-dy*tail,x,y,b.r,now)
      }else if(b.skill?.shape==='barrage'){
        for(let j=-2;j<=2;j++){
          const offset=j*14*Math.sin(t*Math.PI)
          line(c,[b.x,b.y,x,y+offset],'#ff8400',5)
          line(c,[b.x,b.y,x,y+offset],'#fff5b2',2)
        }
      }else if(b.skill?.shape==='breaker'){
        for(const side of [-1,1]){
          line(c,[b.x,b.y,x-dx*.06,y+side*b.r,x,y],'#8f24ff',b.r*.45)
          line(c,[b.x,b.y,x,y],'#170522',b.r*.5)
        }
      }else if(b.skill?.blade){
        bladeTrail(c,b.skill,x,y,Math.atan2(dy,dx),b.r,t*Math.hypot(dx,dy),now)
      }else if(b.skill?.shape==='blackfire'){
        for(let i=1;i<=5;i++){
          const lag=Math.min(t,.034*i)
          c.save();c.translate(x-dx*lag,y-dy*lag)
          darkFlame(c,b.r*(1-i*.15),now-i*43);c.restore()
        }
      }else{
        const tail=b.beam?t:Math.min(.24,t)
        const width=b.skill?.shape==='arrow'?b.r*.28:b.r
        if(b.skill?.shape==='nova')line(c,[b.x,b.y,x,y],'#ffe34c88',b.r*1.55)
        line(c,[x-dx*tail,y-dy*tail,x,y],b.color??'#a035f888',width)
        line(c,[x-dx*tail,y-dy*tail,x,y],'#fff0ff',width*.28)
      }
    }
    if(b.skill)projectile(c,b.skill,x,y,b.r,reduced?0:now,Math.atan2(dy,dx))
    else orb(c,x,y,b.r,now,b.color)
    return true
  }
  if(b.skill?.gogeta?.slot===2&&!reduced)gogetaImpact(c,b.skill,b.tx,b.ty,b.r,age/480)
  const life=reduced?420:b.big?1700:550
  if(age>=life)return false
  c.save();c.translate(b.tx,b.ty)
  c.globalAlpha=Math.min(1,(life-age)/(life*.44))
  const radius=b.big?100+b.r*2.3:Math.min(56,b.r*3.6)
  if(b.big&&!b.color)cracks(c,radius*(reduced ? .55:1.25*Math.min(1,age/220)))
  const p=Math.min(1,age/500)
  if(b.skill?.shape==='blackfire'){
    darkFlame(c,b.r*(1+.4*p),reduced?0:now)
  }else if(p<1){
    const d=radius*(reduced ? .4:.2+.8*(1-(1-p)**3))
    c.globalAlpha*=1-p
    const flash=c.createRadialGradient(0,0,0,0,0,d)
    ;['#fff','#fff4ac',b.skill?.color??'#fe639c',b.skill?.shape==='arrow'?'#3820a3':b.skill?.color??'#9833ff',(b.skill?.color??'#5e26ee')+'00'].forEach((v,i)=>flash.addColorStop(i/4,v))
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
