import type {Skill} from './pet-skills'
type Brush=CanvasRenderingContext2D
const tau=Math.PI*2
export const friezaAura=['#e526ad','#ffa300','#a347ff']
const names=[
 ['Death Beam','Death Saucer','Supernova'],
 ['Golden Death Beam',"Emperor's Death Beam",'Golden Supernova'],
 ['Black Death Beam','Death Breaker','Black Supernova']
]
export function friezaSkill(row:number,mode:'near'|'far'|'rapid'|'hold'):Skill{
 const slot=mode==='hold'?2:mode==='far'?1:0
 return {name:names[row][slot],color:friezaAura[row],frieza:row,
  shape:slot===2?'spirit':slot===0?'death':row===0?'saucer':row===1?'barrage':'breaker'}
}
export function friezaOrb(c:Brush,skill:Skill,r:number,time:number){
 const row=skill.frieza!,t=time*.003
 c.scale(r,r)
 c.shadowColor=skill.color;c.shadowBlur=Math.min(18,r*.56)
 if(skill.shape==='saucer'){
  c.rotate(.24*Math.sin(t))
  c.scale(1.7,.38)
  c.rotate(t*5)
  c.fillStyle='#e61aba';c.strokeStyle='#fff';c.lineWidth=.08
  c.beginPath()
  for(let i=0;i<48;i++){
   const a=i*tau/48,k=i%2?1:.82
   c.lineTo(Math.cos(a)*k,Math.sin(a)*k)
  }
  c.closePath();c.fill();c.stroke()
  c.beginPath();c.arc(0,0,.64,0,tau);c.stroke()
  return
 }
 const nova=skill.shape==='spirit'
 const ink=nova?['#ff4108','#ffba06','#9b36ff'][row]:skill.color
 const light=c.createRadialGradient(-.15,-.18,.04,0,0,1)
 light.addColorStop(0,row===2?'#03000b':'#fff')
 light.addColorStop(.72,row===2?'#260436':nova?'#ffdb60':ink)
 light.addColorStop(.94,ink);light.addColorStop(1,'#fff')
 c.fillStyle=light;c.beginPath();c.arc(0,0,1,0,tau);c.fill()
 if(nova||row===2){
  c.lineWidth=.032
  for(let i=0;i<8;i++){
   c.rotate(tau/8)
   c.strokeStyle=i%2?'#fff':ink
   c.beginPath()
   if(row===2){
    c.moveTo(.75,0);c.lineTo(1.1,.15);c.lineTo(1.04,-.08);c.lineTo(1.23+.13*Math.sin(t*6+i),.12)
   }else c.ellipse(0,0,1.06,.45+.4*Math.cos(i+t),t+i,t,t+2)
   c.stroke()
  }
 }
}
export function friezaAwaken(c:Brush,row:number,t:number,power:number){
 c.save();c.translate(0,-.48);c.globalAlpha*=power
 c.strokeStyle=friezaAura[row];c.lineWidth=.035
 c.shadowColor=c.strokeStyle;c.shadowBlur=9
 for(let i=0;i<10;i++){
  c.rotate(tau/10)
  c.beginPath()
  if(row===0)c.arc(0,0,.3+.45*power,t*5,t*5+.46)
  if(row===1){
   const d=.37+.3*power+.1*Math.cos(t*10+i)
   c.moveTo(d-.13,0);c.lineTo(d+.13,0);c.moveTo(d,-.06);c.lineTo(d,.06)
  }
  if(row===2){
   c.moveTo(.22,0);c.lineTo(.53,.14);c.lineTo(.48,-.03);c.lineTo(.75+.12*Math.sin(i+t*43),.15)
  }
  c.stroke()
 }
 c.restore()
}

// Tip of the index finger, open palm or fist in the 160px pose atlas.
// Offsets are measured from the centre of the rendered square, before mirroring.
export function friezaCast(skill:Skill,size:number,dir:number,power=1){
 const row=skill.frieza!
 const overhead=skill.shape==='spirit'
 const pose=overhead?21:skill.shape==='breaker'?13:skill.shape==='saucer'?23:27
 const [u,v]=overhead?[[109,7],[112,7],[109,8]][row]
  :pose===13?[146,75]:pose===23?[130,70]:[[143,61],[148,62],[144,62]][row]
 const radius=overhead ? .19+.49*power : pose===23 ? .105 : pose===13 ? .12 : .046
 const r=size*radius*(overhead?1:.45+.55*power)
 return {pose,r,x:dir*size*(u/160-.5),y:size*(v/160-.5)-(overhead?r:0)}
}
