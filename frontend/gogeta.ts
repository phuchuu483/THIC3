import type {Skill} from './pet-skills'

export const gogetaAura=['#ffb000','#ce1741','#ff241c','#009fff']
const kits=[
 ['Thunder Kamehameha','Lightning Volley','Soul Punisher'],
 ['100x Big Bang Kamehameha','Crimson Fang','Wild Stardust'],
 ['Big Bang Kamehameha','God Flare','Divine Sun'],
 ['Full Force Kamehameha','Stardust Fall','Meteor Explosion']
]
export function gogetaSkill(row:number,mode:'near'|'far'|'hold'|'rapid'):Skill{
 const slot=mode==='hold'?2:mode==='near'?0:1
 return {name:kits[row][slot],shape:slot===0?'beam':slot===1?'ki':'spirit',
  color:gogetaAura[row],gogeta:{row,slot}}
}

// Palm locations on the four pose sheets, measured in 120px squares.
const hands={
 16:[[36,75],[51,75],[42,71],[36,75]],
 17:[[37,75],[56,75],[42,71],[37,75]],
 18:[[107,54],[111,56],[105,50],[105,54]],
 21:[[49,9],[69,9],[48,9],[49,9]],
 27:[[109,52],[115,56],[110,53],[106,54]]
}
export function gogetaCast(skill:Skill,size:number,dir:number,power=1,firing=true){
 const {row,slot}=skill.gogeta!
 const pose=slot===2?21:slot===1?27:firing?18:power<.4?16:17
 const [x,y]=hands[pose][row]
 const r=size*(slot===2? .12+.32*power:slot===1? .045+.042*power:.052+.087*power)
 return {pose,x:dir*(x/120-.5)*size,y:(y/120-.5)*size-(slot===2?r:0),r}
}

type Brush=CanvasRenderingContext2D
const tau=2*Math.PI
export function gogetaOrb(c:Brush,skill:Skill,r:number,time:number){
 const {row,slot}=skill.gogeta!
 c.scale(r,r)
 c.rotate(time*.003*(row%2?-1:1))
 const glow=c.createRadialGradient(0,0,0,0,0,1)
 glow.addColorStop(0,'white');glow.addColorStop(.55,['#fff690','#ffa574','#ffbb78','#82ffff'][row])
 glow.addColorStop(.9,skill.color);glow.addColorStop(1,'white')
 c.fillStyle=glow;c.beginPath();c.arc(0,0,1,0,tau);c.fill()
 c.strokeStyle=skill.color;c.lineWidth=.105
 for(let i=0;i<row+3;i++){
  c.rotate(tau/(row+3));c.beginPath()
  if(row===0){c.moveTo(.8,0);c.lineTo(1.3,.12);c.lineTo(1.18,-.14);c.lineTo(1.6,0)}
  if(row===1){c.moveTo(.8,-.5);c.quadraticCurveTo(1.7,-.2,1,1)}
  if(row===2)c.arc(0,0,1.18+.09*Math.sin(time*.009+i),0,.98)
  if(row===3)c.ellipse(0,0,1.3,.47,0,0,Math.PI)
  c.stroke()
 }
 if(slot===2){
  c.fillStyle='#fff'
  for(let i=0;i<12;i++){
   c.rotate(tau/12)
   c.fillRect(1.5+.18*Math.sin(time*.005+i),0,.12,.06)
  }
 }
}

export function gogetaTrail(c:Brush,skill:Skill,x:number,y:number,X:number,Y:number,r:number,time:number){
 const {row,slot}=skill.gogeta!
 const d=Math.hypot(X-x,Y-y)
 if(d<1)return
 c.save();c.translate(x,y);c.rotate(Math.atan2(Y-y,X-x))
 c.lineCap='round';c.shadowColor=skill.color;c.shadowBlur=7
 const count=slot===1?[5,3,1,7][row]:1
 for(let i=0;i<count;i++){
  const offset=(i-(count-1)/2)*r
  c.beginPath()
  for(let j=0;j<=32;j++){
   const u=j/32
   const wave=Math.sin(u*(row===0?73:16)+time*.012)
   const h=Math.sin(Math.PI*u)*(offset+wave*r*[.28,.48,.07,.16][row])
   c.lineTo(u*d,h)
  }
  c.strokeStyle=skill.color;c.lineWidth=r*(slot===0?1.5:count===1?1:.42);c.stroke()
  c.strokeStyle='white';c.lineWidth*=.42;c.stroke()
 }
 c.restore()
}

// The idle SSJ4 tail pivots behind the sash. All other poses have drawn tails.
export function gogetaIdle(c:Brush,image:CanvasImageSource,x:number,y:number,size:number,time:number){
 c.save();c.translate(x,y);c.scale(size/320,size/320)
 const tail=new Path2D('M24 130 L98 130 L112 155 L112 187 L128 200 L141 207 L108 222 L24 222 Z')
 c.save()
 c.translate(123,211);c.rotate(.13*Math.sin(time*.004));c.translate(-123,-211)
 c.clip(tail)
 c.drawImage(image,0,0,160,160,0,0,320,320)
 c.restore()
 const body=new Path2D()
 body.rect(0,0,320,320);body.addPath(tail)
 c.clip(body,'evenodd')
 c.drawImage(image,0,0,160,160,0,0,320,320)
 c.restore()
}

export function gogetaImpact(c:Brush,skill:Skill,x:number,y:number,r:number,t:number){
 if(t>=1)return
 const row=skill.gogeta!.row
 c.save();c.translate(x,y);c.globalAlpha*=1-t
 c.strokeStyle=skill.color;c.shadowColor=skill.color;c.shadowBlur=10
 const radius=(.3+2.5*t)*r
 c.lineWidth=2+4*(1-t)
 for(let i=0;i<[12,3,2,8][row];i++){
  c.rotate(tau/[12,3,2,8][row])
  c.beginPath()
  if(row===0){c.moveTo(radius*.35,0);c.lineTo(radius*.68,6);c.lineTo(radius*.61,-3);c.lineTo(radius,0)}
  if(row===1)c.ellipse(0,0,radius,radius*.28,t*3,0,tau)
  if(row===2)c.arc(0,0,radius*(i ? .7 : 1),0,tau)
  if(row===3){c.moveTo(radius*.55,0);c.lineTo(radius,6);c.lineTo(radius*1.4,0);c.closePath()}
  c.stroke()
 }
 c.restore()
}
