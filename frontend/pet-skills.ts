import {yokaiSkill} from './yokaiSkills'
import {gogetaOrb,gogetaSkill} from './gogeta'
import {bladeArt,technique,type BladePattern} from './ichigo'
import {friezaSkill,friezaOrb} from './frieza'
import {arrow} from './indora'
import {fighters,skins,petCardNote,type Fighter} from '../pixel-pets.mjs'

export type Skill={name:string;color:string;blade?:{pattern:BladePattern;count:number;row:number;slot:number};frieza?:number;gogeta?:{row:number;slot:number};shape:'saucer'|'breaker'|'barrage'|'zanpakuto'|'death'|'solar'|'beam'|'spiral'|'wind'|'blackfire'|'bolt'|'arrow'|'fire'|'spirit'|'bang'|'nova'|'crescent'|'ki'}
const wind:Skill={name:'Rasenshuriken',shape:'wind',color:'#13cfff'}
const kits:Record<string,{near:Skill['shape'];far:Skill;hold?:Skill;rapid?:Skill}>={
  Cell:{near:'beam',far:{name:'Death Beam',shape:'death',color:'#ff228d'},
    hold:{name:'Solar Flare',shape:'solar',color:'#ffe650'},
    rapid:{name:'Death Beam',shape:'death',color:'#ff228d'}},
  Goku:{near:'beam',far:{name:'Genkidama',shape:'spirit',color:'#3d9fff'}},
  Vegeta:{near:'beam',far:{name:'Big Bang Attack',shape:'bang',color:'#188cff'}},
  Vegeto:{near:'beam',far:{name:'Big Bang Kamehameha',shape:'nova',color:'#06d6f7'}},
  Naruto:{near:'spiral',far:wind,rapid:wind},
  Susanoo:{near:'crescent',far:{name:'Indora no Ya',shape:'arrow',color:'#ac4aff'},
    rapid:{name:'Tên chakra',shape:'arrow',color:'#bd63ff'}},
  Sasuke:{near:'bolt',far:{name:'Amaterasu',shape:'blackfire',color:'#6815a4'},
    hold:{name:'Indora no Ya',shape:'arrow',color:'#9e45fc'},
    rapid:{name:'Katon: Gōkakyū no Jutsu',shape:'fire',color:'#ff540d'}},
  Rose:{near:'beam',far:{name:'Kamehameha Rosé',shape:'beam',color:'#ff168b'},
    hold:{name:'Big Bang Attack Rosé',shape:'bang',color:'#ff3299'},
    rapid:{name:'Lưỡi liềm Rosé',shape:'crescent',color:'#ff48bb'}}
}
export function skillFor(p:Fighter,mode:'hold'|'near'|'far'|'rapid',row=0):Skill{
  if(p.team==='yokai')return yokaiSkill(p.sheet,row,mode==='hold'?2:mode==='near'?0:1)
  if(p.sheet==='Gogeta')return gogetaSkill(row,mode)
  if(p.sheet==='Frieza')return friezaSkill(row,mode)
  if(p.sheet==='Ichigo')return technique(row,mode)
  const kit=kits[p.sheet]
  if(mode==='rapid')return kit.rapid??{name:'Ki liên thanh',color:p.color,shape:'ki'}
  if(mode==='hold')return kit.hold??kit.far
  if(mode==='far')return kit.far
  return {name:p.sheet==='Rose'?'Kamehameha hồng':p.skill,color:p.color,shape:kit.near}
}

export function cardSkills(p:Fighter,row:number){
  if(p.sheet==='Kurama')return p.skill
  const modes=['near','far','hold','rapid'] as const
  return [...new Set(modes.map(mode=>skillFor(p,mode,row).name))].join(' · ')
}
const skillsById=new Map<string,string>()
for(const p of fighters){
  skillsById.set(p.id,cardSkills(p,0))
  for(const skin of skins.filter(s=>s.owner===p.id))skillsById.set(skin.id,cardSkills(p,skin.row))
}
export function cardDescription(item:{id:string;description:string}){
  const skills=skillsById.get(item.id)
  if(!skills)return item.description
  return [skills,petCardNote(item.id,item.description)].filter(Boolean).join('\n')
}

type Brush=CanvasRenderingContext2D
const tau=2*Math.PI

function ring(c:Brush,x:number,y:number,angle:number,color:string,width:number){
  c.beginPath();c.ellipse(0,0,x,y,angle,0,tau)
  c.strokeStyle=color;c.lineWidth=width;c.stroke()
}

function lightning(c:Brush,r:number,t:number,n:number,stroke="#568aff"){
  c.lineCap='round'
  for(let i=0;i<n;i++){
    c.rotate(tau/n)
    c.beginPath();c.moveTo(0,0)
    for(let j=1;j<=6;j++)c.lineTo(j*r*.31,Math.sin(i*4+j*17+Math.floor(t/62)*3)*r*.25)
    c.lineWidth=Math.max(3,r*.1);c.strokeStyle=stroke;c.stroke()
    c.lineWidth=1.7;c.strokeStyle='white';c.stroke()
  }
}

// Local +X points along the trajectory. Keep each projectile's transform isolated.
export function projectile(c:Brush,skill:Skill,x:number,y:number,r:number,time:number,angle:number){
  const {shape,color}=skill
  const t=time*.001
  c.save();c.translate(x,y);c.rotate(angle)
  c.shadowColor=color;c.shadowBlur=Math.min(14,r*.55)
  if(skill.gogeta){gogetaOrb(c,skill,r,time);c.restore();return}
  if(skill.frieza!==undefined){friezaOrb(c,skill,r,time);c.restore();return}
  if(skill.blade){c.scale(r,r);bladeArt(c,skill,time);c.restore();return}
  if(shape==='crescent'){
    c.scale(r,r)
    c.beginPath();c.moveTo(-.94,-1.65);c.quadraticCurveTo(1.84,0,-.94,1.65)
    c.quadraticCurveTo(.55,0,-.94,-1.65)
    c.closePath();c.fillStyle=color;c.fill();c.strokeStyle='#fff1ff';c.lineWidth=.085;c.stroke()
    c.restore();return
  }
  if(shape==='arrow'){arrow(c,r,time);c.restore();return}
  if(shape==='blackfire'){
    c.rotate(-angle)
    darkFlame(c,r,time)
    c.restore();return
  }
  if(shape==='fire'){
    c.scale(r,r)
    for(let i=0;i<7;i++){
      const h=(i-3)*.27,tip=-1.7-.7*Math.sin(17*t+i*2)
      c.beginPath();c.moveTo(.32,h*.64)
      c.quadraticCurveTo(-.8,h-.45,tip,h+.38*Math.cos(i+16*t))
      c.quadraticCurveTo(-.7,h+.44,.32,h*.64)
      c.fillStyle=i%2?'#ff4800':'#ffa310';c.fill()
    }
    c.beginPath();c.arc(0,0,.86,0,tau);c.fillStyle='#ffbe1d';c.fill()
    c.lineWidth=.08;c.strokeStyle='#ff6c05';c.stroke()
    c.beginPath();c.moveTo(-.65,0);c.lineTo(.1,-.47);c.lineTo(.63,0);c.lineTo(.1,.47)
    c.fillStyle='#fff5ad';c.fill()
    c.restore();return
  }
  if(shape==='wind'){
    c.rotate(t*13)
    for(let i=0;i<4;i++){
      c.rotate(tau/4);c.beginPath();c.moveTo(0,-r*.46)
      c.quadraticCurveTo(1.22*r,-r*.68,2.04*r,r*.37)
      c.quadraticCurveTo(r*1.1,0,r*.34,r*.42)
      c.fillStyle='#f1ffff';c.fill();c.strokeStyle=color;c.lineWidth=1.4;c.stroke()
    }
    r*=.61
  }
  if(shape==='bolt'){lightning(c,r,time,9);r*=.53}
  if(shape==='bang'||shape==='nova'){
    const rose=shape==='bang'&&color==='#ff3299'
    lightning(c,r*.8,time,5,rose?'#ff49b3':undefined)
    ring(c,r*1.23,r*1.23,0,rose?'#ffc5f2':'#fff18c',2)
  }
  if(shape==='spirit'){
    for(let i=0;i<18;i++){
      const a=i*2.4+t,d=r*(1+((i*.37-t*.8)%1+1)%1)
      c.fillStyle=i%2?'#fff':'#91f9ff';c.fillRect(Math.cos(a)*d,Math.sin(a)*d,3,3)
    }
  }
  const g=c.createRadialGradient(0,0,0,0,0,r)
  g.addColorStop(0,'#fff');g.addColorStop(.45,'#edffff');g.addColorStop(.92,color);g.addColorStop(1,'white')
  c.beginPath();c.arc(0,0,r,0,tau);c.fillStyle=g;c.fill()
  if(shape==='spiral'||shape==='wind'||shape==='spirit'||shape==='nova'){
    for(let i=0;i<5;i++)ring(c,r*1.09,r*(.35+.21*Math.sin(6*t+i)),i+4*t,'#ffffffda',Math.max(1,r*.05))
  }
  c.restore()
}

export function aimLabel(c:Brush,name:string,x:number,y:number,top:number){
  c.save()
  c.font='bold 13px system-ui'
  const w=c.measureText(name).width+22
  const left=Math.max(5,Math.min(innerWidth-w-5,x-w/2))
  const row=y+top<65?y+27:y-53
  c.beginPath();c.roundRect(left,row,w,26,10);c.fillStyle='#101832ed';c.fill()
  c.fillStyle='white';c.textBaseline='middle';c.fillText(name,left+11,row+13)
  c.restore()
}

export function darkFlame(c:Brush,r:number,time:number){
  c.save()
  c.scale(r,r)
  c.shadowColor='#9520fe';c.shadowBlur=7
  c.strokeStyle='#c05cff';c.lineWidth=.035
  for(let i=-3;i<=3;i++){
    const x=i*.25,h=1.9-Math.abs(i)*.36+.2*Math.sin(time*.012+i)
    const drift=.22*Math.cos(i*13+time*.008)
    c.beginPath();c.moveTo(x-.23,.48)
    c.bezierCurveTo(x-.53,-.14,x+.2,-h*.54,x+drift,-h)
    c.bezierCurveTo(x+.57,-h*.42,x+.3,-.1,x+.22,.48)
    c.fillStyle=i%2?'#1e0539':'#090111';c.fill();c.stroke()
  }
  c.beginPath();c.ellipse(0,.31,.9,.44,0,0,tau);c.fillStyle='#08020c';c.fill()
  c.restore()
}
// A single local pulse, centered on the forehead in either renderer.
export function solarFlare(ctx:CanvasRenderingContext2D,x:number,y:number,size:number,phase:number){
  ctx.save()
  ctx.translate(x,y)
  ctx.globalAlpha*=Math.sin(Math.PI*phase)
  const radius=size*(.5+phase)
  const glow=ctx.createRadialGradient(0,0,0,0,0,radius)
  glow.addColorStop(0,'#fff')
  glow.addColorStop(.25,'#fffda9da')
  glow.addColorStop(1,'#ffcd2600')
  ctx.fillStyle=glow
  ctx.fillRect(-radius,-radius,radius*2,radius*2)
  ctx.fillStyle='#fffbd1'
  for(let i=0;i<16;i++){
    ctx.rotate(Math.PI/8)
    ctx.beginPath()
    ctx.moveTo(0,-size*.05)
    ctx.lineTo(radius*(i%2 ? .72 : 1.15),0)
    ctx.lineTo(0,size*.05)
    ctx.fill()
  }
  ctx.restore()
}
