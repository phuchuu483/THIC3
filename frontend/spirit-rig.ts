import {clamp} from './spirit-effects'
import {headPart} from './spirit-heads'

type C=CanvasRenderingContext2D
type Head=ReturnType<typeof headPart>
export type Action='move'|'held'|'thrown'|'dizzy'|'still'
export const wings=(s:string,e:number)=>s==='rooster'||s==='dragon'&&(e===0||e===2)
const ink='#231931',cream='#fff2d0',tau=2*Math.PI
// Half-step, paw clearance, forelimb offset and body lift in local units.
// During stance the paw sweeps two half-steps while the body advances as far.
const gaits:Record<string,[number,number,number,number]>={
 mouse:[5,7,0,2],buffalo:[7,5,.9,1],tiger:[9,10,.24,2.5],
 rabbit:[12,23,0,16],cat:[6.5,8,1.17,1.6],dragon:[8,8,.67,2],
 snake:[12,0,0,0],horse:[10,13,.1,3],goat:[8,11,.38,2.8],
 monkey:[11,21,0,12],rooster:[6,6,0,2],dog:[8,9,.52,2.2],pig:[5.5,5,1,1.5]
}
export function strideScale(s:string){
 const half=gaits[s][0]
 return (s==='rabbit'||s==='monkey' ? 5.5 : 4)*half/(100*tau)
}
const coats=[
 ['#fff7de','#86de9a','#11745c','#eaffda'],
 ['#388af4','#1147a5','#162d83','#8cf8ff'],
 ['#ff5736','#c21c26','#752031','#ffcf21'],
 ['#8852df','#5031ac','#28185b','#ffe229'],
 ['#e79947','#a85227','#622d21','#96dc40']
]
type Fur=ReturnType<typeof coat>
function coat(s:string,e:number){
 let [base,shade,deep,flash]=coats[e]
 if(s==='rabbit'||s==='horse'||s==='goat'||s==='dog'||s==='cat'||s==='mouse'){
  shade=base;base=e===0?'#fff7de':'#fff7ef'
 }
 if(s==='pig'){shade='#ef8a89';base='#ffcecd'}
 if(s==='buffalo'&&(e===2||e===4)){base='#935345';shade='#552f32'}
 if(s==='monkey'&&e===4)base='#b96928'
 return {base,shade,deep,flash,accent:coats[e][0]}
}
function shape(c:C,path:string,color:string,width=1.6,edge=ink){
 const p=new Path2D(path)
 c.fillStyle=color;c.fill(p)
 if(width){c.lineWidth=width;c.strokeStyle=edge;c.stroke(p)}
}
function oval(c:C,x:number,y:number,w:number,h:number,fill:string,outline=1.5,a=0){
 c.beginPath();c.ellipse(x,y,w,h,a,0,tau);c.fillStyle=fill;c.fill()
 if(outline){c.lineWidth=outline;c.strokeStyle=ink;c.stroke()}
}
function curve(c:C,p:Path2D,width:number,color:string){
 c.lineWidth=width;c.strokeStyle=color;c.stroke(p)
}
function jewel(c:C,x:number,y:number){
 c.save();c.translate(x,y)
 shape(c,'M0 -6L2 -2L6 0L2 2L0 6L-2 2L-6 0L-2 -2Z','#ffbd10',1,'#994109')
 shape(c,'M0 -5V0H-5Z M0 5V0H5Z','#fffbd8',0)
 c.restore()
}
function tip(c:C,e:number,f:Fur){
 if(e===2)shape(c,'M-2 2Q-15 0 -8 -10L-6 -5Q0 -9 -2 -19Q12 -8 5 1Z','#ff5621')
 else if(e===3)shape(c,'M-3 3L-8 -9L-2 -7L-4 -16L7 -4L1 -5L3 2Z',f.flash)
 else shape(c,'M0 2Q-12 -7 1 -16Q10 -4 0 2Z',f.flash)
 shape(c,'M-1 0L0 -9L2 -2Z',e===2?'#fff052':'#fff9de',0)
}
function tail(c:C,s:string,e:number,f:Fur,p:number){
 c.save();c.translate(-15,-30);c.rotate(.19*Math.sin(p-.9));c.scale(.87,.92)
 if(s==='rabbit'||s==='goat'){
  oval(c,-10,-5,8,8,cream);oval(c,-12,-7,5,4,'#fff',0)
 }else if(s==='rooster'||s==='horse'||s==='dog'){
  for(let i=0;i<(s==='dog'?1:3);i++){
   c.save();c.rotate(-.48+i*.52+.18*Math.sin(p-i*.48))
   shape(c,'M1 3Q-11 12 -22 0Q-30 -10 -35 -6Q-25 -26 -11 -13Q-6 -7 1 -6Z',i===1?f.flash:f.shade)
   shape(c,'M0 1Q-11 10 -23 -4L-14 0L-20 -6Q-7 -4 0 1',cream,0);c.restore()
  }
 }else{
  const thin=s==='mouse'||s==='pig'
  const path=new Path2D('M0 0C-20 9 -34 -1 -28 -17')
  if(s==='monkey'||s==='pig')path.bezierCurveTo(-22,-37,-6,-12,-20,-14)
  else path.quadraticCurveTo(-25,-25,-29,-28+Math.cos(p-.6)*5)
  const width=thin?3:s==='dragon'?13:s==='buffalo'?4:8
  curve(c,path,width+3,ink);curve(c,path,width,thin?'#ffacac':f.shade)
  c.save();c.translate(0,-width*.21);curve(c,path,width*.44,thin?'#ffdfc1':f.base);c.restore()
  if(s==='tiger')for(const [x,y,r] of [[-13,1,0],[-23,-2,.6],[-28,-10,1.4],[-27,-19,1.6]])oval(c,x,y,2.4,4.5,f.deep,0,r)
  if(s!=='pig'&&s!=='monkey'){
   c.translate(-29,-28+Math.cos(p-.6)*5);c.rotate(-.34+.32*Math.sin(p-1.2))
   if(s==='tiger')oval(c,0,0,4,5,f.deep)
   else tip(c,e,f)
  }
 }
 c.restore()
}
function wing(c:C,f:Fur,phase:number,far:boolean,bat:boolean,power:number){
 const a=Math.sin(phase+(far ? .28:0))
 c.save();c.translate(far?5:-7,far?-41:-37)
 c.rotate((far?1.4:.15)+a*(.92+power*.21))
 c.scale(far ? .84:1,.72+.27*Math.cos(phase))
 if(bat){
  shape(c,'M3 1Q-15 -37 -38 -23Q-24 -19 -31 -6Q-18 -10 -15 3Q-7 -4 3 1Z','#c52a42')
  shape(c,'M2 1Q-14 -36 -38 -23Q-17 -24 -15 1L-16 -15L-30 -6L-16 -19Z','#50243a',1)
 }else{
  shape(c,'M3 0Q-13 14 -30 4L-22 2Q-34 1 -38 -9L-29 -7Q-41 -15 -39 -28Q-30 -17 -14 -17Q2 -16 3 0Z',far?f.shade:f.flash)
  shape(c,'M0 0Q-12 8 -24 1L-15 -1L-31 -10L-18 -7L-30 -17Q-3 -11 0 0',cream,.8)
 }
 c.restore()
}
// Solve a two-link leg toward its planted foot. Bend the elbow and knee in
// opposite directions and let the trailing paw clear the ground on return.
function limb(c:C,f:Fur,x:number,y:number,tx:number,ty:number,front:boolean,far:boolean,hoof:boolean,r:number){
 const dx=tx-x,dy=ty-y,len=Math.max(1,Math.hypot(dx,dy))
 const bend=(front?-1:1)*Math.max(ty<y?5:0,Math.sqrt(Math.max(0,14*14-len*len/4))*.52)
 const kx=x+dx*.5+dy/len*bend,ky=y+dy*.5-dx/len*bend
 const bone=new Path2D();bone.moveTo(x,y);bone.lineTo(kx,ky);bone.lineTo(tx,ty)
 const color=far?f.shade:f.base
 curve(c,bone,r*2+3,ink);curve(c,bone,r*2,color)
 if(!far){
  oval(c,x,y,r+.4,r+.7,color,0)
  const light=new Path2D();light.moveTo(x,y);light.lineTo(kx,ky);light.lineTo(tx,ty)
  c.save();c.translate(-r*.35,0);curve(c,light,r*.7,f.shade+'99');c.restore()
  oval(c,x+2,y-1,2,1.3,'#fff9',0,-.5)
 }
 if(hoof){
  c.save();c.translate(tx,ty);c.rotate(-Math.atan2(dx,dy)*.35)
  shape(c,'M-5 -3L4 -4L8 3Q5 6 -5 4Z',far?ink:f.deep,1.3)
  oval(c,3,0,2,1.5,'#fff8',0);c.restore()
 }else{
  oval(c,tx+1,ty,r+1.2,r*.78,far?f.shade:cream,1.3)
  if(!far)for(const q of [0,3])oval(c,tx+q,ty+2,.6,1.5,f.shade,0)
 }
}
function torso(c:C,f:Fur,s:string,e:number){
 const g=c.createLinearGradient(0,-45,0,-15)
 g.addColorStop(0,f.base);g.addColorStop(.72,f.base);g.addColorStop(1,f.shade)
 c.beginPath();c.ellipse(0,-31,25,16,-.1,0,tau);c.fillStyle=g;c.fill();c.strokeStyle=ink;c.lineWidth=1.7;c.stroke()
 shape(c,'M-16 -21Q10 -18 19 -39Q30 -22 9 -17Q-6 -12 -16 -21',cream,0)
 if(s==='tiger')shape(c,'M-21 -39L-12 -43L-11 -31Z M-8 -45L-1 -46L-3 -34Z M2 -46L9 -46L5 -37Z',f.deep,0)
 else if(e===4){
  shape(c,'M-23 -35L-18 -44L-9 -46L-6 -38L-15 -31Z','#bc6127',1)
  shape(c,'M-20 -40Q-23 -51 -12 -45Q-8 -51 -4 -44L-7 -41Z',f.flash,1)
 }else if(e===3)shape(c,'M-18 -40L-6 -44L-10 -37L1 -39L-16 -28L-11 -35Z','#ffdb19',.8)
 else shape(c,'M-24 -35Q-17 -49 -3 -42Q4 -36 -6 -34Q-13 -35 -9 -39Q-8 -36 -6 -38Q-12 -44 -24 -35',e===2?f.flash:f.shade,0)
}
function serpent(c:C,f:Fur,p:number,x:number,y:number){
 const body=new Path2D()
 body.moveTo(-42,-10)
 for(let i=0;i<=40;i++){
  const t=i/40
  body.lineTo(-42+54*t,-10+4*Math.sin(t*9-p)*Math.sin(Math.PI*t))
 }
 body.bezierCurveTo(31,-13,x-18,-25,x,y)
 curve(c,body,19,ink);curve(c,body,16,f.shade)
 curve(c,body,9,f.base);curve(c,body,3,f.flash)
 jewel(c,x-3,y+10)
}
export function pose(s:string,e:number,t:number,phase:number,mode:number,age:number,action:Action){
 const fly=wings(s,e),walk=action==='move',hold=action==='held',fall=action==='thrown',dizzy=action==='dizzy'
 const moving=walk||hold||fall
 const p=walk?phase:hold||fall?t/68:0
 const flap=walk?t/82:p
 const small=s==='mouse'||s==='monkey'
 const hop=s==='rabbit'||s==='monkey'
 const cast=age>=0&&walk
 const elapsed=age-400
 const charge=cast?clamp(age/360)*clamp(1-(elapsed+40)/80):0
 const duration=mode===0?280:mode===1?1500:2000
 const active=cast&&elapsed>=-40&&elapsed<duration
 const pulse=active&&elapsed>0?(mode===2?elapsed%200/200:elapsed/duration):0
 const thrust=active?Math.min(1,(elapsed+40)/80,(duration-elapsed)/130):0
 const kick=active?(mode===1 ? .45+.2*Math.sin(elapsed/45):Math.sin(Math.PI*pulse)):0
 const reach=cast?clamp(age/170)*clamp((duration-elapsed)/170):0
 const sweep=mode===1?Math.sin(elapsed/208)*thrust:0
 const lift=gaits[s][3]
 const jump=walk?(fly?3*Math.sin(flap):hop?lift*Math.max(0,Math.sin(p)):lift*(1+Math.cos(2*p))):0
 const drop=charge*5+(dizzy?6:0)-(hold?4:0)
 const bodyY=drop-jump
 const hx=(small?9:s==='snake'?11:s==='rooster'?14:17)-charge*6+thrust*5-kick*3+(dizzy?5*Math.sin(t/80):0)
 const hy=(s==='horse'||s==='snake'?-52:s==='rooster'?-48:-43)+bodyY+charge*3-thrust*4+3*sweep+(hold?4:0)
 const tilt=charge*.23-thrust*.13-kick*(mode===2 ? .19:.12)+.14*sweep+(dizzy ? .3*Math.sin(t/77):hold ? .18:fall?-.2:walk ? .044*Math.sin(p):0)
 const paw=['mouse','cat','monkey','rabbit'].includes(s)
 const armX=hx+6+reach*11+thrust*3-kick*5
 const armY=hy+10-charge*6-thrust*12+Math.sin(p)*2+sweep*4
 return {fly,walk,hold,fall,dizzy,moving,p,flap,small,hop,charge,thrust,kick,reach,bodyY,hx,hy,tilt,paw,armX,armY}
}
export function drawRig(c:C,img:HTMLImageElement,head:Head,s:string,e:number,t:number,state:ReturnType<typeof pose>){
 const {fly,walk,hold,fall,dizzy,moving,p,flap,small,hop,charge,thrust,kick,reach,bodyY,hx,hy,tilt,paw,armX,armY}=state
 const f=coat(s,e),bird=s==='rooster',hoof=['horse','buffalo','goat','pig'].includes(s)
 c.save();c.lineCap='round';c.lineJoin='round'
 if(!fly&&!hold&&!fall)oval(c,0,-2,27,2.5,'#27316433',0)
 if(s==='snake')serpent(c,f,p,hx,hy)
 else{
  c.save();c.translate(0,bodyY)
  tail(c,s,e,f,moving?p:0)
  if(fly)wing(c,f,flap,true,!bird&&e===2,reach)
  function leg(front:boolean,far:boolean){
   const side=far?-1:1,base=front?13:-14
   if((small||bird)&&front){
    if(bird)return
    const lift=far ? .52:1
    limb(c,f,side*7,-33,armX*lift-4,(armY-bodyY)*lift-14*(1-lift)+(far?7:0),true,far,false,5)
    return
   }
   const x=small||bird?side*5:base+side*1.5
   const [strideLength,clearance,offset]=gaits[s]
   const stride=p+(far?Math.PI:0)+(front?Math.PI+offset:0)
   const u=((stride/tau)%1+1)%1
   const swing=hop?Math.sin(p)*(front?1:-1):u<.5?1-4*u:-Math.cos((u-.5)*tau)
   let tx=x+(moving?swing*strideLength:0)
   let ty=-5-bodyY-(walk?(hop?Math.max(0,Math.sin(p))*clearance:Math.max(0,-Math.sin(stride))*clearance):0)
   if(fly||hold||fall){tx=x+(fly?-9:0)+Math.sin(stride)*6;ty=-12+5*Math.cos(stride)}
   if(front&&!far&&thrust){tx+=thrust*7;ty-=thrust*6}
   limb(c,f,x,-27,tx,ty,front,far,hoof,bird?3:hoof?5:6)
  }
  leg(false,true);leg(true,true)
  torso(c,f,s,e)
  const neck=new Path2D();neck.moveTo(9,-31);neck.lineTo(hx,hy-bodyY-3)
  curve(c,neck,21,ink);curve(c,neck,18,f.base);curve(c,neck,10,cream)
  leg(false,false)
  if(!bird&&!small&&!fly){
   if(s==='tiger')shape(c,'M-21 -30L-10 -28L-20 -25Z M-21 -24L-12 -23L-19 -20Z',f.deep,0)
   else if(e===3)shape(c,'M-22 -30L-12 -32L-16 -26L-9 -26L-19 -19L-16 -24L-23 -24Z',f.flash,.6)
   else if(e===2)shape(c,'M-21 -34Q-18 -25 -13 -33Q-7 -27 -17 -22Q-25 -26 -21 -34',f.flash,0)
   else if(e===4)shape(c,'M-24 -34L-19 -39L-10 -37L-12 -30L-17 -27L-22 -28Z','#ca6b28',1.2)
   else shape(c,'M-22 -26Q-20 -37 -12 -32Q-6 -25 -15 -26Q-18 -27 -15 -30Q-14 -27 -12 -29Q-18 -35 -22 -26',f.flash,.5)
  }
  if(fly)wing(c,f,flap,false,!bird&&e===2,reach)
  if(!paw||reach===0)leg(true,false)
  jewel(c,small?3:17,-35)
  c.restore()
 }
 c.save();c.translate(hx,hy);c.rotate(tilt);c.scale(head.sx,head.scale)
 c.translate(-head.x,-head.y);c.clip(head.mask)
 if(img.naturalWidth)c.drawImage(img,0,0,160,160)
 c.restore()
 if(paw&&reach>0){
  const w=small?1:reach
  limb(c,f,small?6:12,bodyY-30,14+(armX-14)*w,-5+(armY+5)*w,true,false,false,5)
 }
 const cos=Math.cos(tilt),sin=Math.sin(tilt)
 let x=hx+head.mouthX*cos-head.mouthY*sin,y=hy+head.mouthX*sin+head.mouthY*cos
 if(paw){
  const w=small?1:reach
  x=14+(armX-14)*w+10;y=-5+(armY+5)*w-4
 }
 if(s==='buffalo'){x=hx+20-7*charge;y=hy-34+kick*3}
 if(!paw&&s!=='buffalo')x+=8
 if(dizzy)for(let j=0;j<3;j++){
  const a=t/155+j*tau/3
  jewel(c,hx+Math.cos(a)*24,hy-43+Math.sin(a)*6)
 }
 c.restore()
 return {x,y}
}
