import type {Params} from './fighter-art'
type Point={x:number;y:number}
type Transition={from:number;to:number;t:number;end:number}
type Cast={t:number;slot:number;mark:Point}
const clamp=(n:number,a=0,b=1)=>Math.max(a,Math.min(n,b))
const ease=(n:number)=>(n=clamp(n),n*n*(3-2*n))
const mix=(a:number,b:number,p:number)=>a+(b-a)*p
const PI=Math.PI
// Launch, contact and recovery, in milliseconds.
const timing=[
 [[260,590,1040],[350,810,1280],[610,1210,1990]],
 [[180,630,1300],[310,840,1550],[610,1600,2200]],
 [[240,500,990],[410,930,1460],[610,1210,1990]]
]
export const conanContact=(row:number,slot:number)=>timing[row][slot][1]
export const conanEnd=(row:number,slot:number)=>timing[row][slot][2]
const X=154,Y=300
// Scale the slimmer upright atlas and its attachments around the soles.
const shinichiScale=1.15
const ballRadius=13
export const beltReady=210
export const aptxDuration=2200
export const chargePower=(ms:number)=>clamp(ms/1600)
// Local coordinates relative to the planted foot. The ball stays in the
// dispenser while aiming, then bounces into the extended shoe in frame 13.
export function kickPath(t:number,p:Point){
 const start=t<0?0:t
 if(start<beltReady){
  const z=ease(start/beltReady)
  return [X+4+19*z,Y-68-4*z,ballRadius*z]
 }
 if(t<440){
  const z=(t-beltReady)/(440-beltReady)
  return [X+23+33*z,Y-72+59*z*z,ballRadius]
 }
 if(t<610){
  const z=(t-440)/170
  return [X+56+40*z,Y-ballRadius-66*z*(2-z),ballRadius]
 }
 const z=clamp((t-610)/600)
 const height=Math.min(44,Math.hypot(p.x-X-96,p.y-Y+79)*.17)
 return [mix(X+96,p.x,z),mix(Y-79,p.y,z)-4*z*(1-z)*height,ballRadius]
}

export function paintConan(g:CanvasRenderingContext2D,o:Params&{from?:number;to?:number}){
 const {art:imgs,row:form,pos,dir,time:clock,shot,morph=-1,from=0,to=form}=o
 const scale=o.size/184
 let frame=0,offsetX=0,offsetY=0
 function dot(x:number,y:number,r:number,c:string,w=0){
  g.beginPath();g.arc(x,y,Math.max(0,r),0,PI*2)
  if(w){g.strokeStyle=c;g.lineWidth=w;g.stroke()}else{g.fillStyle=c;g.fill()}
 }
 function line(x:number,y:number,u:number,v:number,c:string,w:number){g.lineCap='round';g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()}
 function star(x:number,y:number,r:number,col:string){for(let i=0;i<4;i++)line(x,y,x+Math.cos(i*PI/2)*r,y+Math.sin(i*PI/2)*r,col,2)}
 function body(i:number,x:number,y:number,adult=false){
  frame=i
  const s=adult?220*shinichiScale:184
  g.drawImage(imgs[+adult],i%4*192,Math.floor(i/4)*192,192,192,x-s/2,y-s*188/192,s,s)
 }
 // The stride atlas is anchored at the pelvis horizontally and sole vertically.
 function stride(i:number,x:number,y:number){
  frame=i
  const z=form===1 ? .9 : 1
  g.drawImage(imgs[2],i%6*224,Math.floor(i/6)*192,224,192,x-112*z,y-188*z,224*z,192*z)
 }
 function board(x:number,y:number,d=0){
  g.save();g.translate(x,y)
  for(const j of [-51,51]){
   dot(j,-10,10,'#191c2d');dot(j,-10,8,'#ffce39')
   line(j,-10,j+6*Math.cos(d/10),-10+6*Math.sin(d/10),'#b17b23',2)
   dot(j,-10,4,'#344351');dot(j,-10,2,'#ddd')
  }
  line(-59,-20,59,-20,'#142331',8)
  line(-30,-15,30,-15,'#344358',12)
  for(let i=-1;i<=1;i++)line(-17,-15+i*3,17,-15+i*3,'#6cffff',1.6)
  for(const [c,w,dy] of [['#212331',10,0],['#dd342c',7,0],['#282632',5,-3]] as const){
   line(-72,-23+dy,72,-23+dy,c,w);for(const n of [-1,1])line(n*72,-23+dy,n*85,-29+dy,c,w)
  }
  g.restore()
 }
 function rider(i:number,x:number,y:number,a=0,d=0){
  g.save();g.translate(x,y-28);g.rotate(a);board(0,28,d);body(i,0,3);g.restore()
 }
 function ball(x:number,y:number,r:number,angle:number){
  g.save();g.translate(x,y);g.rotate(angle);dot(0,0,r,'#fff');dot(0,0,r,'#142638',1.6)
  for(let i=0;i<5;i++){g.rotate(PI*.4);line(0,0,r*.8,0,'#344050',1);dot(r*.76,0,r*.22,'#1b2738')}
  dot(0,0,r*.34,'#1b2738');g.restore()
 }
 function powerKick(t:number,p:Point){
  const reverse=p.x<X
  if(reverse)p={x:2*X-p.x,y:p.y}
  g.save()
  if(reverse){g.translate(2*X,0);g.scale(-1,1)}
  body(t<440?0:t<610?12:t<910?13:t<1080?12:t<1200?7:0,X,Y)
  if(t<440){
   line(X-13,Y-68,X+17,Y-68,'#17243a',6)
   dot(X+4,Y-68,8,'#47546a');dot(X+4,Y-68,6,'#c4d9e0')
   dot(X+4,Y-68,4,'#e14c31')
   if(t<=beltReady)star(X+4,Y-68,9+3*Math.sin(clock*.02),'#fff4b3')
  }
  if(t<=1210){
   const [x,y,r]=kickPath(t,p)
   if(t>=610){
    for(let j=10;j>0;j--){
     const [tx,ty]=kickPath(Math.max(610,t-j*12),p)
     dot(tx,ty,ballRadius-j,'#ff913a7d')
    }
    if(t<730)star(X+88,Y-79,20*(730-t)/120,'#ffb02a')
   }else if(t>=beltReady){
    g.fillStyle='#24374345';g.beginPath();g.ellipse(x,Y,7+6*clamp((y-Y+80)/67),2,0,0,PI*2);g.fill()
    if(Math.abs(t-440)<55)dot(X+56,Y-3,6+Math.abs(t-440)*.2,'#ffe290',2)
   }
   if(r>0)ball(x,y,r,t*.014)
  }
  g.restore()
 }
 function aptx(p:number){
  if(p<.19){
   const u=ease(p/.19)
   board(X-125*u,Y,-125*u)
   body(u<.1?8:u<.78?6:3,X,Y-25*(1-u)-37*Math.sin(PI*u))
   return
  }
  if(p<.48){
   const u=ease((p-.19)/.12),lift=ease((p-.31)/.115)
   body(1,X,Y)
   // Raise the capsule from the jacket to the mouth, then close the hand.
   const x=X+12+33*u-27*lift,y=Y-72-31*u-9*lift
   // Cover the resting cuff before drawing the lifted sleeve.
   line(X+9,Y-85,X+26,Y-77,'#17255c',17)
   line(X+9,Y-86,X+26,Y-78,'#28439b',13)
   line(X+28,Y-78,x,y+10,'#161833',17)
   line(X+28,Y-78,x,y+10,'#273c98',13)
   dot(x,y+9,9,'#251720');dot(x,y+9,7,'#ffcb93')
   const r=1-ease((p-.407)/.046)
   if(r>0){
    g.save();g.translate(x,y);g.rotate(-.52);g.scale(r,r)
    line(-7,0,7,0,'#231a34',13);line(-7,0,7,0,'#fff',10)
    line(-7,0,-4,0,'#ec233c',10);line(-8,-2,-4,-2,'#ffb6ad',2)
    if(p<.35)star(10,-8,5,'#fff1a4')
    g.restore()
   }
   return
  }
  const pulse=Math.sin((p-.48)*PI*10)**2
  const shaking=p<.78?Math.sin(p*175)*2.5:0
  body(p<.59?14:p<.73?15:p<.82?2:p<.91?3:0,X+shaking,Y,p>=.73)
  g.save()
  g.globalAlpha=clamp((.91-p)*6)*(.4+pulse*.6)
  for(let j=0;j<7;j++){
   const a=j*2*PI/7+.25
   const d=62+19*pulse
   line(X+Math.cos(a)*d,Y-87+Math.sin(a)*d,X+Math.cos(a)*(d+18),Y-87+Math.sin(a)*(d+18),p<.73?'#f34743':'#63caff',4)
  }
  g.globalAlpha=Math.exp(-((p-.73)**2)/.0016)
  const glow=g.createRadialGradient(X,Y-101,40,X,Y-101,145)
  glow.addColorStop(0,'white');glow.addColorStop(1,'#a6e9ff00')
  g.fillStyle=glow;g.fillRect(X-145,Y-246,290,290)
  g.restore()
 }
 function strike(x:number,y:number,r:number,dx:number,dy:number,t:number){
  const length=Math.hypot(dx,dy)||1
  for(let j=6;j>0;j--)dot(x-dx/length*r*j*.66,y-dy/length*r*j*.66,r*(1-j*.115),'#ff931e99')
  dot(x,y,r+3,'#ffbb39',4)
  ball(x,y,r,t*.032)
 }
 function shock(x:number,y:number,u:number){
  g.save();g.globalAlpha=1-u
  const d=15+u*123
  g.beginPath();g.ellipse(x,y,d,d*.14,0,0,PI*2)
  g.lineWidth=5;g.strokeStyle='#ff8726';g.stroke()
  for(let j=0;j<11;j++){
   const a=(j+.5)*PI/11
   line(x+Math.cos(a)*d*.55,y-Math.sin(a)*d*.42,x+Math.cos(a)*d,y-Math.sin(a)*d,j%2?'#ff7731':'#ffd339',4)
  }
  g.restore()
 }
 function skateKick(t:number,p:Point,power:number){
  const [launch,hit,end]=timing[1][2]
  const dash=ease((t-launch)/360)
  const jump=clamp((t-launch-360)/840)
  const land=ease((jump-.46)/.54)
  const floor=Y
  const top=Y+(8-pos.y)/scale
  const destY=clamp(p.y+13,Math.min(Y,top+172),Y)
  const landing=shot?.clash?X:shot?.landingX===undefined?p.x:X+(shot.landingX-pos.x)*dir/scale
  const retreat=shot?.clash?ease((jump-.63)/.37):land
  const x=mix(X,mix(p.x,landing,retreat),dash)
  const y=mix(Y,destY,dash)
  offsetX=x-X;offsetY=y-Y
  if(t<launch){
   rider(9,X,Y,0,clock*.25)
   for(const side of [-1,1]){
    const r=14+8*power+2*Math.sin(clock*.025)
    dot(X+side*51,Y-10,r,'#26cfff',3)
    star(X+side*51,Y-10,6+power*6,'white')
   }
   return
  }
  if(dash<1){
   for(let j=0;j<5;j++){
    const trail=Math.max(0,dash-.04-j*.038)
    line(mix(X,p.x,trail)-65,mix(Y,destY,trail)-j*8-7,x-62,y-j*8-7,j%2?'#fff':'#1ac9ff',4)
   }
   rider(10,x,y,-.08*Math.sin(PI*dash),x-X)
   return
  }
  const by=mix(y,Y,ease(jump*2))
  if(jump===1){
   offsetY=0
   rider(t<end-235?9:8,x,Y)
  }else{
   // Roll the deck clear of the impact and catch the rider on descent.
   const roll=112*ease(jump/.49)*(1-ease((jump-.76)/.24))
   board(x-roll,by,x-X-roll)
   const lift=Math.min(136,Math.max(0,y-top-201))
   const feet=mix(y,Y,land)-25-lift*Math.sin(jump*PI)
   const wind=ease((jump-.27)/.17)
   const cx=x-60*Math.sin(PI*jump)
   offsetX=cx-X;offsetY=feet-Y
   g.save();g.translate(cx,feet-72);g.rotate(.86*wind*(1-land))
   body(jump<.19?6:jump<.44?12:jump<.69?13:7,0,72)
   if(jump<.44){
    dot(0,4,8,'#263444');dot(0,4,5,'#f44432')
    star(0,4,9,'#fff2ba')
    ball(8+83*wind,4-11*wind,ballRadius*ease((jump-.15)/.12),clock*.01)
   }
   g.restore()
   if(jump>=.44&&t<=hit){
    const u=clamp((t-(launch+360+840*.44))/(hit-(launch+360+840*.44)))
    const sx=p.x-60*Math.sin(.44*PI)+91*Math.cos(.86)+7*Math.sin(.86)
    const sy=y-97-lift*Math.sin(.44*PI)+91*Math.sin(.86)-7*Math.cos(.86)
    strike(mix(sx,p.x,u),mix(sy,floor,u),ballRadius,p.x-sx,floor-sy,t)
   }
  }
  if(t>=hit)shock(p.x,floor,clamp((t-hit)/(end-hit)))
 }
 function giantKick(t:number,p:Point,power:number){
  const [launch,hit,end]=timing[2][2]
  const wind=ease((t-launch)/185),flight=clamp((t-launch-185)/(hit-launch-185))
  const r=ballRadius*(1+2*clamp(power))
  body(t<launch?8:wind<1?9:flight<.52?10:t<hit+90?11:t<hit+230?8:0,X,Y,true)
  const sx=X+96*shinichiScale+r,sy=Y-83*shinichiScale
  if(t<launch+185){
   const x=mix(X+47*shinichiScale+r,sx,wind),y=mix(Y-r,sy,wind)
   dot(x,y,r+4+2*Math.sin(clock*.019),'#2399ff',3)
   for(let j=0;j<5;j++){
    const a=clock*.005+j*PI*.4
    star(x+Math.cos(a)*(r+6),y+Math.sin(a)*(r+6),2+power*3,'#60ddff')
   }
   ball(x,y,r,clock*.005)
  }else if(t<=hit){
   strike(mix(sx,p.x,flight),mix(sy,p.y,flight),r,p.x-sx,p.y-sy,t)
  }
  if(t>=hit)shock(p.x,p.y,clamp((t-hit)/(end-hit)))
 }
 function transform(a:Transition){
  const skate=a.from===1||a.to===1
  let p=a.t/a.end
  if(a.to===0)p=1-p
  if(skate){
   if(p<.09)body(0,X,Y)
   else if(p<.24)body(4,X,Y)
   else if(p<.41)body(5,X,Y)
   else if(p<.73){
    let u=(p-.41)/.32
    board(X,Y);body(6,X,Y-27-66*Math.sin(PI*u))
   }else{
    let u=(p-.73)/.27
    rider(u<.42?9:8,X,Y,0,0)
    for(let j=0;j<5;j++)line(X-67,Y-6-j*4,X-67-55*Math.sin(PI*u),Y-6-j*4,'#57cff4',2)
   }
  }else{
   const f=Math.sin(p*PI)**2
   g.save();g.globalAlpha=f*.85
   for(let j=0;j<3;j++){g.strokeStyle=['#4ab5fb','#fff','#76ddff'][j];g.lineWidth=4-j;g.beginPath();g.ellipse(X,Y-50-p*125,102,25,-.27,p*11+j*2,p*11+j*2+4);g.stroke()}
   g.restore()
   body(p<.11?0:p<.3?14:p<.5?15:p<.61?2:p<.74?3:p<.87?1:0,X,Y,p>=.5)
   g.save();g.globalAlpha=f
   for(let i=0;i<24;i++){
    let z=i*2.4+p*5
    star(X+Math.cos(z)*(55+i*2),Y-((i*37+p*235)%232),3+i%5,i%2?'white':'#50baff')
   }
   let glow=g.createRadialGradient(X,Y-93,4,X,Y-93,132)
   glow.addColorStop(0,'#ffffff');glow.addColorStop(.54,'#e8fafff5');glow.addColorStop(1,'#62c9ff00')
   g.globalAlpha=Math.exp(-((p-.5)**2)/.006)
   g.fillStyle=glow;g.fillRect(X-140,Y-237,280,280);g.restore()
  }
 }
 function attack(a:Cast){
  let {t,slot:i}=a
  const [l,h,e]=timing[form][i],p=a.mark,u=clamp((t-l)/(h-l)),v=clamp((t-h)/(e-h)),q=clamp(t/l)
  const back=ease((v-.23)/.77)

  if(form===0&&i===0){
   body(t<160||v>.4?0:2,X,Y)
   if(t>=l&&t<h){
    const x=mix(X+61,p.x,u),y=mix(Y-95,p.y,u)
    line(x,y,x-21,y+2,'#5c87ab',2);dot(x,y,3,'#1a314d')
   }
   if(t>=h)for(let j=0;j<3;j++)dot(p.x+10*j,p.y-28-j*11-v*19,3+j,'#519bd5',2)
  }else if(form===0&&i===1){
   body(v>.45?0:1,X,Y)
   for(let j=0;j<3;j++){
    const z=(t-l-j*76)/(h-l)
    if(z>=0&&z<1){
     g.strokeStyle=['#b23431','#f57536','#fff'][j];g.lineWidth=4
     g.beginPath();g.arc(mix(X+10,p.x,z)-20,mix(Y-95,p.y,z),24+29*z,-1,1);g.stroke()
    }}
  }else if(form===0&&i===2){
   powerKick(t,p)
  }else if(i===2){
   const power=shot?.power??q
   if(form===1)skateKick(t,p,power)
   else giantKick(t,p,power)
   return
  }else if(form===2&&i===1){
   body(t<l*.38?8:t<l?9:u<.49?10:v<.28?11:v<.55?8:0,X,Y,true)
   const swing=ease((q-.65)/.35)
   const footX=X+(27+55*swing)*shinichiScale,footY=Y-14-61*swing*shinichiScale
   function path(z:number){return [mix(footX,p.x,z),mix(footY,p.y,z)-4*z*(1-z)*92]}
   if(t<h){
    if(u>0)for(let j=1;j<=9;j++){let [x,y]=path(clamp(u-j*.022));dot(x,y,ballRadius-j,'#398ce36e')}
    const [x,y]=path(u);ball(x,y,ballRadius*ease(q*4),clock*.016)
   }
  }else if(form===1){
   let z=u<1?ease(u):1-back
   let dx=Math.max(0,p.x-X-79)*z,dy=i===1?clamp(Y-p.y-27,65,125)*Math.sin((u+back)*PI*.5):0
   let x=X+dx,y=Y-dy
   offsetX=dx;offsetY=-dy
   for(let j=0;j<4;j++)line(x-60,y-12-j*6,x-64-82*Math.sin(z*PI),y-12-j*6,'#55bce8',2)
   rider(t<l?9:v>.15?11:i?7:10,x,y,i?-.26*Math.sin((u+back)*PI):0,dx)
  }else{
   body(q<.68?4:q<1?5:v<.65?6:7,X,Y,true)
   if(t>=l&&v<.4){
    const handX=X+79*shinichiScale,handY=Y-157*shinichiScale
    const x=mix(handX,p.x,u),y=mix(handY,p.y,u)
    line(handX,handY,x,y,'#3587d6',i?7:3);line(handX,handY,x,y,'#fff',2)
    star(x,y,11,'#fff9b2')
   }
  }
  if(t>=h&&v<.75){
   g.save();g.globalAlpha=1-v/.75
   dot(p.x,p.y,18+65*v,'#ffad34',3)
   for(let j=0;j<9;j++){
    let z=j*PI*2/9
    star(p.x+Math.cos(z)*(21+50*v),p.y+Math.sin(z)*(21+50*v),5,'#fff')
   }
   g.restore()
  }
 }

 g.save()
 g.translate(pos.x,pos.y)
 g.scale(scale*dir,scale)
 g.translate(-X,-Y)
 if(morph>=0&&from===1&&to===2){
  aptx(morph)
 }else if(morph>=0){
  // Returning to the skateboard passes through the base pose.
  const viaBase=from===2&&to===1
  const second=viaBase&&morph>=.5
  transform({from:second?0:from,to:viaBase&&!second?0:to,t:viaBase?morph*2-Number(second):morph,end:1})
 }else if(shot&&shot.age<conanEnd(form,shot.slot)){
  const mark={x:X+(shot.target.x-pos.x)*dir/scale,y:Y+(shot.target.y-pos.y)/scale}
  attack({t:shot.age,slot:shot.slot,mark})
 }else if(o.frame===30||o.frame===31||o.melee&&o.frame===28){
  if(form===1)board(X,Y)
  if(form===2)body(13,X,Y,true)
  else stride(20,X,Y-(form===1?28:0))
 }else if(o.melee&&o.frame!==4&&o.frame!==5&&o.frame!==6&&o.frame!==7){
  const kick=o.frame===13||o.frame===14
  if(form===1)board(X,Y)
  if(form===2)body(kick?10:12,X,Y,true)
  else stride(kick?19:form===1?15:18,X,Y-(form===1?27:0)-(kick?20:0))
 }else if(o.frame>=4&&o.frame<=7){
  const d=o.distance??0,remaining=o.remaining??Infinity
  if(form===1){
   const phase=d*PI*1.15
   const pose=remaining<.32?16:d<.24?12:d<.46?13:Math.sin(phase)>.72?15:14
   g.save();g.translate(X,Y-27)
   g.rotate(remaining<.32?-.065*ease(remaining/.32):.024*Math.sin(phase))
   board(0,27,d*184)
   stride(pose,0,0)
   g.restore()
  }else if(form===2){
   const unit=220*shinichiScale/192
   const cycle=(d*184/(unit*68/.36))%1
   frame=6+Math.floor(cycle*6)
   g.save();g.translate(X,Y-188*unit);g.scale(unit,unit)
   runShinichi(g,imgs[1],cycle,ease(Math.min(d,remaining)/.28))
   g.restore()
  }else{
   const phase=d/1.11
   const step=Math.floor(phase*6)%6
   const lift=7*Math.max(0,Math.cos(phase*4*PI))**2
   stride(step,X,Y-lift)
  }
 }else if(o.frame===9){
  if(form===2)body(9,X,Y,true)
  else stride(17,X,Y)
  if(form===1)board(X,Y+24)
 }else if(form===1){
  rider(8,X,Y)
 }else{
  const adult=form===2
  body(adult&&clock%3400>2300?4:0,X,Y,adult)
 }
 g.restore()
 return {frame,x:pos.x+offsetX*scale*dir,y:pos.y+offsetY*scale}
}

type Joint=[number,number]
const tau=Math.PI*2
// Ankle relative to the pelvis. The supporting foot travels back at ground
// speed for 36% of the cycle. The free foot folds up, then reaches forward.
const swing:Joint[]=[[-34,63],[-48,45],[-45,30],[-30,27],[-9,33],[14,39],[32,47],[40,56],[34,63]]
function ankle(t:number):Joint{
 if(t<.36)return [34-68*t/.36,63]
 const f=(t-.36)*12.5,i=Math.min(7,Math.floor(f)),u=f-i
 const [x,y]=swing[i],[a,b]=swing[i+1]
 return [x+(a-x)*u,y+(b-y)*u]
}

// Frame 9 of the same 192px sheet as the standing pose supplies the head,
// jacket, cuffs, fists and shoes. Rotate each joint in local sheet units.
function runShinichi(g:CanvasRenderingContext2D,img:CanvasImageSource,phase:number,drive:number){
 const ink='#101634',blue='#304580',dark='#1c295a'
 function patch(x:number,y:number,w:number,h:number){
  g.drawImage(img,192+x,384+y,w,h,x,y,w,h)
 }
 function shape(color:string,...p:number[]){
  g.beginPath();g.moveTo(p[0],p[1])
  for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1])
  g.closePath();g.fillStyle=color;g.fill()
 }
 function segment(x:number,y:number,a:number,b:number,w:number,far:boolean){
  const d=Math.hypot(a-x,b-y)
  g.save();g.translate(x,y);g.rotate(Math.atan2(y-b,x-a)+Math.PI/2)
  shape(ink,-w,-3,0,-w,w,-3,w-1,d-3,w,d+3,0,d+6,-w,d+3,-w+1,d-5)
  shape(far?'#263770':blue,1-w,-2,0,1-w,w-1,-2,w-2,d-3,w-1,d+2,0,d+5,1-w,d+2,2-w,d-5)
  shape(dark,1-w,-2,1,d*.42,2-w,d-5,1-w,d+2,0,d+5,w-1,d+2,1,d-4)
  shape(far?blue:'#4962a0',w-2,0,w-3,d-7,w-6,d-13)
  g.restore()
 }
 const bounce=Math.sin((phase-.18)*tau)**2
 const hip=105+drive*(7-5*bounce)
 const spread=.34+.66*drive
 function leg(t:number,far:boolean){
  const side=far?1:-1
  const [dx,dy]=ankle(t)
  const x=side*5,a=dx*spread+side*7*(1-drive)
  const b=175-hip-(63-dy)*drive
  const length=Math.hypot(a-x,b)
  const bend=Math.sqrt(Math.max(0,37**2-length**2/4))/length
  const k=(x+a)/2+b*bend,l=b/2-(a-x)*bend
  g.save();g.translate(0,hip)
  segment(x,0,k,l,10,far)
  segment(k,l,a,b,8.8,far)
  g.translate(a,b);g.rotate(Math.min(1.15,Math.max(0,(k-a)/32))*drive*Math.min(1,(63-dy)/12))
  g.translate(-82,-175)
  g.beginPath();g.moveTo(70,169);g.lineTo(81,173);g.lineTo(93,171);g.lineTo(104,181);g.lineTo(104,188);g.lineTo(70,188);g.closePath();g.clip()
  patch(70,169,34,19)
  g.restore()
 }
 function arm(far:boolean){
  const stride=Math.cos((phase+.07)*tau)*(far?1:-1)*spread
  const x=far?121:95,y=70
  const a=x+stride*23-6,b=y+Math.sqrt(30**2-(a-x)**2)
  segment(x,y,a,b,8,far)
  g.save();g.translate(a,b)
  g.rotate(-stride*1.03-.07)
  // Forearm and fist from the leading sleeve.
  g.translate(-127,-92)
  patch(128,82,29,19)
  g.restore()
 }
 leg((phase+.5)%1,true);leg(phase,false)
 g.save();g.translate(0,hip);g.rotate(-.17*(1-drive)-.025*Math.sin(phase*tau*2))
 g.translate(-97,-105)
 arm(true)
 g.save();g.beginPath();g.moveTo(83,10)
 for(const [x,y] of [[155,10],[155,70],[128,69],[121,90],[119,121],[113,121],[110,108],[103,116],[77,104],[92,89],[88,64],[83,58]])g.lineTo(x,y)
 g.closePath();g.clip();patch(77,10,78,111);g.restore()
 arm(false)
 g.restore()
}
