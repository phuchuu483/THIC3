import type {Params} from './fighter-art'
import {formSkill} from './fighter-kits'
import {release,contact,end} from './ninjaSkills'
import {burst} from './shinobi'

type C=CanvasRenderingContext2D
const {sin,cos,PI}=Math
const clamp=(v:number)=>Math.max(0,Math.min(1,v))
const lerp=(a:number,b:number,u:number)=>a+(b-a)*u
const cell=256

function glow(c:C,x:number,y:number,r:number,ink:string){
 if(r<=0)return
 const g=c.createRadialGradient(x,y,0,x,y,r)
 g.addColorStop(0,'#ffffff');g.addColorStop(.28,ink);g.addColorStop(1,ink+'00')
 c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
}

function beam(c:C,x:number,y:number,tx:number,ty:number,ink:string,t:number,width:number,bolt:boolean,spiral:boolean){
 const length=Math.hypot(tx-x,ty-y)
 if(length<1)return
 c.save();c.translate(x,y);c.rotate(Math.atan2(ty-y,tx-x))
 const n=Math.min(48,Math.ceil(length/9))
 c.beginPath();c.moveTo(0,0)
 for(let i=1;i<n;i++){
  const offset=bolt?sin(i*31+t*.041)*4+sin(i*2.7-t*.04)*2:0
  c.lineTo(length*i/n,offset)
 }
 c.lineTo(length,0)
 for(const [scale,color] of [[2.2,ink+'55'],[1,ink],[.44,'white']] as const){
  c.lineWidth=width*scale;c.strokeStyle=color;c.stroke()
 }
 if(spiral){
  c.beginPath()
  for(let x=0;x<length;x+=3)c.lineTo(x,sin(x*.15-t*.019)*width*.75)
  c.lineWidth=2;c.strokeStyle='#fff4fd';c.stroke()
 }
 c.restore()
}

// The three jaw heights are measured in the firing cell, top to bottom.
// Pivot each neck separately and use the same transformed point for the beam.
const jaws=[[136,175,211],[136,173,211],[131,165,201]]
function heads(c:C,im:HTMLImageElement,row:number,t:number){
 const heights=jaws[row],hinge=176
 function part(x:number,y:number,w:number,h:number){
  c.drawImage(im,x,cell+y,w,h,x,y,w,h)
 }
 // Exclude a stray sliver from the adjacent Mecha charge drawing.
 const inset=row===2?7:0
 part(inset,0,hinge-inset,cell)
 return heights.map((y,i)=>{
  const top=i===0?0:Math.floor((heights[i-1]+y)/2)-6
  const bottom=i===2?cell:Math.floor((heights[i+1]+y)/2)-6
  const angle=.036*sin(t*.013+i*2.1)
  c.save();c.translate(hinge,y);c.rotate(angle);c.translate(-hinge,-y)
  part(hinge-2,top,cell-hinge+2,bottom-top)
  c.restore()
  return y+sin(angle)*(245-hinge)
 })
}

function ring(c:C,x:number,y:number,r:number,ink:string,h=1){
 c.strokeStyle=ink;c.lineWidth=2
 c.beginPath();c.ellipse(x,y,r,r*h,0,0,2*PI);c.stroke()
}

function arc(c:C,x:number,y:number,r:number,a:number,b:number,color:string){
 c.beginPath();c.arc(x,y,r,a,b);c.strokeStyle=color;c.lineWidth=5;c.stroke()
 c.strokeStyle='#fff';c.lineWidth=1.6;c.stroke()
}

function groundAttack(c:C,row:number,dx:number,dy:number,u:number,t:number,color:string){
 if(row===0){
  for(let i=0;i<3;i++){
   const q=clamp(u*1.5-i*.23)
   ring(c,16,0,24*q+Math.abs(dx)*q,color,.12)
   for(const side of [-1,1]){
    const x=16+side*q*Math.abs(dx)
    c.fillStyle=i%2?'#594c53':'#998478'
    c.beginPath();c.moveTo(x,0);c.lineTo(x+5,-(15+i*8)*sin(q*PI));c.lineTo(x+11,0);c.fill()
   }
  }
 }else if(row===1){
  for(let i=-3;i<=3;i++){
   const q=clamp(u*1.35-Math.abs(i)*.11)
   if(!q)continue
   const sx=-20+i*6,sy=-47-i*4
   const x=lerp(sx,dx+i*4,q),y=lerp(sy,dy,q)-(55+i*11)*sin(q*PI)
   c.save();c.translate(x,y);c.rotate(Math.atan2(dy-sy-(55+i*11)*PI*cos(q*PI),dx+i*4-sx))
   c.fillStyle=color;c.strokeStyle='#ffd5fc';c.lineWidth=1.5
   c.beginPath();c.moveTo(-24,0);c.lineTo(-4,-5);c.lineTo(13,0);c.lineTo(-4,5);c.closePath();c.fill();c.stroke();c.restore()
  }
 }else{
  for(let i=0;i<6;i++){
   const q=clamp((u-i*.13)*3)
   if(!q)continue
   const x=lerp(24,dx,i/5),height=(32+Math.abs(dy)+i*6)*q
   ring(c,x,0,22*q,'#ff9338',.22)
   for(let j=0;j<3;j++){
    c.fillStyle=['#fa3e12','#ffae12','#fff9c9'][j]
    const w=(16-j*4)*q,h=height*(1-j*.21)
    c.beginPath();c.moveTo(x-w,0);c.quadraticCurveTo(x-w*1.3,-h*.45,x+w*sin(t*.02+i),-h)
    c.quadraticCurveTo(x+w*1.7,-h*.25,x+w,0);c.fill()
   }
  }
 }
}

function airAttack(c:C,row:number,dx:number,dy:number,u:number,t:number,color:string){
 if(row===0){
  const x=lerp(35,dx,u),y=lerp(-30,dy,u)
  for(let i=0;i<10;i++){
   const r=7+i*3,xx=x+sin(t*.014+i*.5)*7,yy=y+30-i*8
   c.save();c.translate(xx,yy);c.scale(1,.32)
   const a=t*.018+i*.54
   arc(c,0,0,r,a,a+4.8,i%2?'#609abf':'#ffcd54');c.restore()
  }
 }else if(row===1){
  for(let i=-2;i<=2;i++){
   const x=lerp(dx,0,u)+i*35*(1-u)
   beam(c,x,-220,0,-57,color,t+i*9,3,true,false)
  }
  glow(c,0,-57,9+u*9,color)
  if(u>.65)beam(c,0,-57,lerp(0,dx,(u-.65)/.35),lerp(-57,dy,(u-.65)/.35),color,t,6,true,false)
 }else{
  for(let i=-2;i<=2;i++){
   const q=clamp((u-Math.abs(i)*.105)*1.28)
   if(!q)continue
   // Launch from the two missile racks in the spread-wing pose.
   const sx=i<0?-26:34,sy=-55+Math.abs(i)*6
   const h=68+i*24,x=lerp(sx,dx,q),y=lerp(sy,dy,q)-h*sin(PI*q)
   c.save();c.translate(x,y);c.rotate(Math.atan2(dy-sy-h*PI*cos(q*PI),dx-sx))
   beam(c,-7,0,-24,0,'#ff8a19',t,3,false,false)
   c.fillStyle='#454c69';c.fillRect(-8,-4,15,8);c.fillStyle='#e6edff';c.fillRect(-6,-3,12,3)
   c.fillStyle='#ff3049';c.beginPath();c.moveTo(6,-4);c.lineTo(14,0);c.lineTo(6,4);c.fill();c.restore()
  }
 }
}

function ultimate(c:C,dragon:boolean,row:number,mouths:number[],dx:number,dy:number,u:number,t:number,ink:string,clash:boolean){
 if(!dragon&&row===2){
  const reach=Math.hypot(dx,dy+44)
  c.save();c.globalAlpha*=.42;glow(c,0,-44,48+u*46,ink);c.restore()
  for(let i=0;i<3;i++){
   const r=clamp(u*1.4-i*.2)*Math.max(78,reach)
   ring(c,0,-44,r,i===0?'#ffec7c':ink)
   for(let j=0;j<16;j++){
    const a=j*PI/8+i*.16
    glow(c,cos(a)*r,sin(a)*r-44,10+6*sin(t*.03+j),ink)
   }
  }
  return
 }
 if(dragon&&row===1){
  for(let i=-2;i<=2;i++){
   const q=clamp((u-.1*Math.abs(i))*1.25)
   const x=dx+i*33
   glow(c,x,dy-155,38,'#635499')
   beam(c,x,dy-155,x-i*7,dy-155+155*q,ink,t+i*113,6,true,false)
   if(q===1)glow(c,x-i*7,dy,22,ink)
  }
  return
 }
 const x=lerp(43,dx,u),y=lerp(-42,dy,u)
 if(!dragon){
  beam(c,41,-42,x,y,ink,t,13,false,row===1)
  glow(c,41,-42,14,ink)
  if(row===1&&u===1&&!clash)beam(c,x,y,x+(dx-41)*3,y+(dy+42)*3,ink,t,8,false,true)
  return
 }
 for(const [i,v] of mouths.entries()){
  const yy=(v-256)*100/cell
  const laser=row===2&&i===0,color=laser?ink:'#ffb20a'
  const focus=row===2?Math.min(u,.28):u
  beam(c,45,yy,lerp(45,dx,focus),row===2?lerp(yy,lerp(-42,dy,.28),focus/.28):lerp(yy,dy,focus),color,t+i*84,laser?7:4,!laser,false)
  glow(c,45,yy,9,color)
 }
 if(row===2&&u>.28){
  // The three channels merge into one cannon.
  const fx=lerp(45,dx,.28),fy=lerp(-42,dy,.28)
  glow(c,fx,fy,20,ink);beam(c,fx,fy,x,y,ink,t,16,false,false)
 }
}

const gold='#ffbd52',violet='#aa52ff',ice='#70faff'
function eclipse(c:C,x:number,y:number,r:number,t:number){
 if(r<=0)return
 c.save();c.translate(x,y);c.rotate(-.42)
 glow(c,0,0,r*2.2,violet)
 c.fillStyle='#0d0621';c.beginPath();c.arc(0,0,r,0,2*PI);c.fill()
 ring(c,0,0,r,gold)
 ring(c,0,0,1.68*r,'#fff2ac',.19)
 for(let i=0;i<14;i++){
  const q=(t/670+i/14)%1,a=i*2.4+q*4,d=r*(1+3*(1-q))
  glow(c,d*cos(a),d*sin(a)*.65,1+3*q,i%2?gold:ice)
 }
 c.restore()
}

function cosmicCast(c:C,slot:number,dx:number,dy:number,u:number,t:number,fade:number,reach:number){
 if(slot===0){
  // The gravity well collapses on the same frame as both fists land.
  const lift=sin(PI*u)
  if(u<1){
   ring(c,dx,dy-60*lift,32+13*lift,violet,.34)
   for(let i=0;i<9;i++){
    const a=i*2*PI/9+t*.006
    glow(c,dx+35*cos(a),dy-60*lift+9*sin(a),4,gold)
   }
  }else{
   for(let i=0;i<3;i++)ring(c,dx,-4,10+clamp(2*fade-i*.21)*90,i===1?gold:violet,.2)
   for(let i=-3;i<=3;i++){
    const h=(45-8*Math.abs(i))*sin(clamp(fade*3)*PI)
    if(h>0)beam(c,dx+6*i,-4,dx+15*i,-4-h,gold,t,3,false,false)
   }
  }
 }else if(slot===1){
  for(let i=-3;i<=3;i++){
   const q=clamp((u-.11*Math.abs(i))/(1-.11*Math.abs(i)))
   if(!q)continue
   const x=dx+i*21+72*(1-q),y=dy-(166+41*sin(i*4))*(1-q)
   if(q===1){glow(c,x,y,18,gold);continue}
   c.fillStyle=violet;c.beginPath();c.moveTo(x-7,y-4);c.lineTo(x+24,y-60);c.lineTo(x+8,y+2);c.fill()
   beam(c,x+12,y-29,x,y,gold,t,4,false,false)
   glow(c,x,y,16,gold)
   c.beginPath()
   for(let j=0;j<7;j++){
    const a=j*2*PI/7+t*.01,r=j%2?6:8
    c.lineTo(x+cos(a)*r,y+sin(a)*r)
   }
   c.closePath();c.fillStyle='#402055';c.fill();c.strokeStyle=gold;c.lineWidth=2;c.stroke()
  }
 }else if(slot===2){
  const x=lerp(41,dx,u),y=lerp(-34,dy,u)
  beam(c,41,-34,x,y,violet,t,14,false,false)
  beam(c,41,-34,x,y,gold,t,5,false,true)
  glow(c,41,-34,12,ice)
  eclipse(c,x,y,11+4*u,t)
 }else{
  // Expand to the furthest corner, without a full-screen white flash.
  const r=lerp(14,reach,u*u)
  glow(c,12,-56,19+9*sin(u*PI),gold)
  for(let i=0;i<3;i++)ring(c,12,-56,r*(1-.14*i),[ice,gold,violet][i])
  for(let i=0;i<30;i++){
   const a=i*PI/15+t*.0003,d=r*(1-.11*(i%3))
   beam(c,12+.8*d*cos(a),-56+.8*d*sin(a),12+d*cos(a),-56+d*sin(a),i%2?gold:violet,t,3,false,false)
  }
 }
}

// 0–5 are the original poses. 6–15 are the two action rows for each skin.
// Each triple holds the wind-up, release and impact frames.
const attacks=[
 [[11,5,12],[9,10,10],[2,3,3]],
 [[11,9,12],[10,6,6],[2,3,3]],
 [[9,9,10],[9,11,11],[12,13,13]],
 [[9,11,13],[9,10,10],[2,3,3]],
 [[7,8,14],[13,12,12],[2,13,13]],
 [[10,9,9],[6,11,11],[12,3,3]],
 [[7,8,9],[6,11,11],[2,3,3],[12,13,13]]
]
// Coordinates relative to the feet in a 100-unit cell. The same anchors
// drive approach distance and the flash, including mirrored strikes.
const strikes=[[47,-33],[45,-42],[44,-46],[43,-47],[34,-29],[18,-10]]
const bites=[[45,-70],[42,-20],[43,-48]]
const chargePoints=[
 [[-27,-34],[32,-38],[42,-59]],
 [[18,-50],[-15,-38],[42,-59]],
 [[38,-83],[16,-13],[6,-34]],
 [[26,-62],[-26,-46],[9,-50]],
 [[23,-22],[3,-81],[9,-50]],
 [[31,-37],[-26,-51],[10,-37]],
 [[15,-12],[20,-30],[40,-86],[24,-40]]
]
const strides=[[7,1,8,4],[6,7,8,10],[7,1,8,4],[7,8,4,1],[7,1,4,6],[7,1,8,4],[6,1,0,4]]

export const isCrystalPair=(sheet:string)=>sheet==='SpaceGodzilla'||sheet==='Destoroyah'

// Foot-relative coordinates in percent of the cell. Each move has separate
// wind-up and release sockets. A detached projectile keeps its release socket.
const sockets=[
 [[[18,-67]],[[38,-47]],[[0,-76]],[[25,-4]],[[-21,-73],[15,-69]],[[-16,-77],[26,-71]]],
 [[[15,-65]],[[37,-40]],[[-17,-82]],[[45,-32]],[[6,-34]],[[9,-41]]],
]
const energyScale=1.5
const coronaWidth=4.2*energyScale

// Facets are painted in local coordinates, so each shard can grow and tilt
// independently while its base stays on the fissure.
function shard(c:C,x:number,h:number,tilt:number,w:number){
 if(h<.3)return
 c.save();c.translate(x,0);c.rotate(tilt)
 const face=(color:string,...xy:number[])=>{
  c.beginPath()
  for(let i=0;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1])
  c.closePath();c.fillStyle=color;c.fill()
 }
 c.beginPath();c.moveTo(-w,0);c.lineTo(-w,-h*.72);c.lineTo(0,-h)
 c.lineTo(w,-h*.78);c.lineTo(w*.66,0);c.closePath()
 const g=c.createLinearGradient(0,0,0,-h)
 for(const [at,color] of [[0,'#fffaff'],[.24,'#e195ff'],[.54,'#7933fa'],[.8,'#757cff'],[1,'#bcffff']] as const)g.addColorStop(at,color)
 c.fillStyle=g;c.fill();c.strokeStyle='#ddfaff';c.lineWidth=.75;c.stroke()
 face('#a2ffff',0,-h,w,-h*.78,w*.22,-h*.62)
 face('#e4dfff',0,-h,-w,-h*.72,w*.22,-h*.62)
 face('#5beaffaa',w,-h*.78,w*.22,-h*.62,w*.66,0)
 face('#ffffff99',0,-h,w*.22,-h*.62,-w*.5,-h*.15)
 face('#fffaff',-w,0,w*.2,-h*.49,w*.38,0)
 c.restore()
}
function crystalSpikes(c:C,x:number,y:number,dx:number,u:number,age:number){
 const count=Math.max(1,Math.min(9,Math.ceil(Math.abs(dx-x)/45)))
 const fade=clamp((age-contact)/380)
 const tip=lerp(x,dx,u)
 c.save();c.globalAlpha*=1-fade
 glow(c,x,y,18*(1-u),'#be53ff')
 c.beginPath();c.moveTo(x,y)
 for(let i=1;i<=count*5;i++){
  const f=i/(count*5)
  if(f>=u)break
  c.lineTo(lerp(x,dx,f),-3+sin(i*17)*2)
 }
 c.lineTo(tip,-3)
 for(const [w,color] of [[7,'#b746ff66'],[3,'#ea7dff'],[1.2,'white']] as const){
  c.strokeStyle=color;c.lineWidth=w;c.stroke()
 }
 for(let i=1;i<=count;i++){
  const f=i/count,progress=clamp((u-f)*count+1)
  if(!progress)break
  const a=lerp(x,dx,f),peak=i===count
  const height=(peak?112:16+50*f*f+sin(i*5)*6)*(1-(1-progress)**3)
  const h=height*(1-fade*fade)
  c.save();c.translate(a,-3)
  glow(c,0,-h*.24,h*.68,'#aa45ff')
  if(peak){
   shard(c,-11,h*.69,-.23,8)
   shard(c,6,h*.75,.59,10)
  }
  shard(c,-5,h*.78,-.06,Math.min(7,h*.12))
  shard(c,0,h,peak?.23:.33,Math.min(13,h*.15))
  shard(c,4,h*.52,.79,Math.min(8,h*.13))
  glow(c,0,-4,h*.31,'#f488ff')
  for(let j=0;j<(peak?14:5);j++){
   const seed=i*9+j*13
   const life=clamp((age-release-(contact-release)*(i-1)/count)/740)
   const px=sin(seed)*(8+life*height*.58),py=-height*(.24+.77*Math.abs(cos(seed)))*sin(PI*life)
   c.save();c.translate(px,py);c.rotate(seed+life*6)
   if(j%3===0&&fade===0){
    c.fillStyle='#442573';c.fillRect(-2,-1,4,3)
   }else{
    c.fillStyle=j%2?'#cbfaff':'#f1aaff';c.fillRect(-.7,-2,1.4,4)
   }
   c.restore()
  }
  c.restore()
 }
 c.restore()
}
function paintCrystalPair(c:C,o:Params){
 const {fighter,row,art,pos,size,dir,time:t,shot}=o
 const red=fighter.sheet==='Destoroyah',slot=shot?.slot??0,age=shot?.age??0
 const ink=formSkill(fighter.sheet,row,shot?slot:2)!.color
 const u=clamp((age-release)/(contact-release)),power=clamp(age/release)
 const fired=age>=release,detached=red&&slot!==2
 const idle=!shot&&!o.melee&&o.frame<4
 const walking=o.frame>=4&&o.frame<=9
 const full=slot===2&&shot?.charged
 const recovery=detached?980:contact+235
 let pose=0
 if(shot){
  if(age>=recovery)pose=age<recovery+185&&slot?3*slot:0
  else if(fired)pose=slot*3+2
  else if(age>330||!slot)pose=slot*3+1
  else pose=slot*3
 }else if(o.kaijuPose!==undefined)pose=o.kaijuPose===15?3:8
 else if(walking)pose=12+Math.floor(o.distance===undefined?t/105:o.distance/.24)%8
 else if([13,14,27].includes(o.frame))pose=8
 else if(o.frame>=17)pose=3
 else if(idle&&red&&sin(t*.003)<-.4)pose=11
 c.save();c.translate(pos.x,pos.y);c.scale(dir*size/100,size/100)
 c.lineCap='round';c.lineJoin='round'
 c.save()
 if(o.kaijuSpin){c.translate(0,-42);c.rotate(o.kaijuSpin);c.translate(0,42)}
 if(idle)c.scale(1,1+.016*sin(t*.004))
 const tile=192
 const run=pose>=12,index=run?pose-12:pose
 c.drawImage(run?art[20]:art[row],index%4*tile,Math.floor(index/4)*tile,tile,tile,-50,-100,100,100)
 if(idle){
  const breath=.5+.5*sin(t*.004)
  if(red)glow(c,11,-35,7+7*breath,ink)
  else{
   for(const x of [-19,26])glow(c,x,-67,6+7*breath,ink)
   for(let i=0;i<4;i++){
    const x=(i%2?1:-1)*(42+3*sin(t*.003+i)),y=-34-i*14+5*sin(i+t*.002)
    c.fillStyle=i%2?ink:'#affaff';c.beginPath();c.moveTo(x,y-4)
    c.lineTo(x+2,y);c.lineTo(x,y+4);c.lineTo(x-2,y);c.fill()
   }
  }
 }
 c.restore()
 if(shot){
  const dx=(shot.target.x-pos.x)*dir*100/size,dy=(shot.target.y-pos.y)*100/size
  const points=sockets[Number(red)][slot*2+Number(fired)]
  const ground=!red&&slot===1&&!shot.clash
  const scale=slot===1?1:energyScale
  if(ground&&fired&&age<contact+380)crystalSpikes(c,points[0][0],points[0][1],dx,u,age)
  if(!fired&&pose===slot*3+1){
   for(const [x,y] of points){
    glow(c,x,y,(full?22:14)*power,ink)
    if(full){
     ring(c,x,y,13+2*sin(t*.013),ink)
     for(let i=0;i<6;i++){
      const a=i*PI/3+t*.007
      glow(c,x+cos(a)*18,y+sin(a)*18,3,ink)
     }
    }
   }
  }else if(fired&&!ground&&age<contact+235){
   c.save();c.globalAlpha*=1-clamp((age-contact)/235)
   for(const [i,[x,y]] of points.entries()){
    const tx=lerp(x,dx,u),ty=lerp(y,dy,u)
    if(detached){
     if(u===1)continue
     if(slot===0){glow(c,tx,ty,17*scale,ink);ring(c,tx,ty,7*scale,ink)}
     else{
      c.save();c.translate(tx,ty);c.rotate(Math.atan2(dy-y,dx-x))
      arc(c,-22,0,22,-1.13,1.13,ink);c.restore()
     }
    }else if(!red&&slot===2){
     c.beginPath();c.moveTo(x,y)
     const bend=i?16:-24
     for(let j=1;j<=28;j++){
      const v=u*j/28
      c.lineTo(lerp(x,dx,v),lerp(y,dy,v)+bend*sin(PI*v))
     }
     c.strokeStyle=ink;c.lineWidth=(full?7:4)*scale;c.stroke()
     c.strokeStyle='#fff';c.lineWidth=1.6*scale;c.stroke()
     glow(c,tx,ty+bend*sin(PI*u),9*scale,ink)
    }else{
     const width=red?(full?13:9)*scale:coronaWidth
     beam(c,x,y,tx,ty,ink,t,width,false,!red)
     glow(c,x,y,2*width,ink);glow(c,tx,ty,2.4*width,ink)
    }
   }
   c.restore()
  }
  if(!shot.clash&&age>=contact)burst(c,dx,ground?-6:dy,full?74:slot===2?60:38,(age-contact)/470,ink)
 }
 c.restore()
 return {frame:pose,x:pos.x,y:pos.y}
}

export function paintKaiju(c:C,o:Params){
 if(isCrystalPair(o.fighter.sheet))return paintCrystalPair(c,o)
 const {fighter,row,art,frame,dir,size,time:t,pos,shot,morph=-1}=o
 const dragon=fighter.sheet==='Ghidorah',im=art[row]
 const cosmic=!dragon&&row===3,variant=cosmic?6:row+(dragon?3:0)
 const slot=shot?.slot??-1,age=shot?.age??0
 const color=formSkill(fighter.sheet,row,slot<0?2:slot)!.color
 const power=clamp(age/release),flight=clamp((age-release)/(contact-release))
 const fade=clamp((age-contact)/(shot?.clash?425:end-contact))
 const hit=frame===28||frame===30||frame===31
 const moving=frame>=4&&frame<=9
 const attack=frame===13||frame===14||frame===27
 const fire=!!shot&&age>=release&&fade<.76
 const stride=dragon?t/130:(o.distance??t*.0025)*4
 const walk=strides[variant][Math.floor(stride)%4]
 let pose=frame===31?15:hit?14:attack?attacks[variant][0][2]:moving?walk:!o.melee&&t%5400>4460?6:0
 if(shot){
  pose=fade>=.76?0:attacks[variant][slot][fire?flight>.7?2:1:0]
  if(cosmic&&slot===0&&fire)pose=flight===1?10:flight>.42?9:8
  if(cosmic&&fade>=.52&&fade<.76)pose=6
  if(fire&&slot===0&&variant===3)pose=11+Math.min(2,Math.floor(flight*3))
  if(fire&&variant===3&&slot===1)pose=flight<.28?7:flight<.57?8:10
  if(fire&&variant===4&&slot===0&&fade>.24)pose=9
  if(fire&&variant===5&&slot===0&&fade>.63)pose=10
 }
 if(o.kaijuPose!==undefined&&!shot){
  pose=o.kaijuPose
  // The evolved sheets use frame 13 for a kick or a roar, not a grab.
  if(!dragon&&row!==0&&pose===13)pose=cosmic?5:row===1?12:10
 }
 // Charged Ghidorah raises its talons in frame 14. Use its crouch on hit.
 if(variant===4&&pose===14&&(!shot||slot!==0))pose=9
 const dx=shot?(shot.target.x-pos.x)*dir*100/size:0
 const dy=shot?(shot.target.y-pos.y)*100/size:0
 const [tipX,tipY]=strikes[variant]??[0,0]
 const advance=variant===3?clamp(flight*3):flight
 const retreat=clamp((fade-.1)/.62)
 const rush=slot===0&&variant!==5?advance*(1-retreat):0
 const x=Math.max(0,dx-tipX)*rush
 const lift=dragon&&moving&&!shot?9+4*sin(t*.019):0
 const leap=cosmic?72:variant===4?64:variant===1?24:0
 const y=Math.max(100-pos.y*100/size,(cosmic?0:Math.min(0,dy-tipY)*rush)-lift-leap*sin(PI*flight)*(slot===0?1:0))
 c.save();c.translate(pos.x,pos.y);c.scale(dir*size/100,size/100)
 c.lineJoin='round';c.lineCap='round'
 c.save();c.translate(x,y)
 if(o.kaijuSpin){c.translate(0,-42);c.rotate(o.kaijuSpin);c.translate(0,42)}
 if(!moving&&!shot&&!o.melee&&!hit)c.scale(1,1+.018*sin(t*.004))
 if(!dragon&&moving&&!shot)c.translate(0,-3*Math.abs(sin(stride*PI/2)))
 const factor=100/cell
 c.scale(factor,factor);c.translate(-128,-256)
 let mouths:number[]=[]
 if(dragon&&pose===3)mouths=heads(c,im,row,t)
 else if(pose>=6){
  const i=pose-6
  c.drawImage(art[20+row],i%5*cell,Math.floor(i/5)*cell,cell,cell,0,0,cell,cell)
 }else c.drawImage(im,pose%3*cell,Math.floor(pose/3)*cell,cell,cell,0,0,cell,cell)
 if(shot&&!fire&&fade===0){
  const [px,py]=chargePoints[variant][slot]
  if(cosmic){
   const cx=128+px/factor,cy=256+py/factor
   if(slot===2||slot===3)eclipse(c,cx,cy,34*power,t)
   else glow(c,cx,cy,34*power,color)
  }else if(dragon&&slot===2&&row!==2){
   for(const [i,[a,b]] of [[103,135],[161,105],[209,143]].entries())glow(c,a,b,power*(32+6*sin(t*.018+i)),color)
  }else if(!dragon&&slot===2&&row!==2){
   for(let i=0;i<11;i++){
    const u=i/10
    glow(c,15+145*u,194-148*u+29*sin(u*PI*2),clamp(power*12-i)*(22+5*sin(t*.02-i)),color)
   }
   glow(c,128+px/factor,256+py/factor,32*power,color)
  }else{
   glow(c,128+px/factor,256+py/factor,33*power,color)
  }
 }
 c.restore()
 if(morph>=0)burst(c,0,-42,78,morph,color)
 if(o.kaijuBolt)beam(c,35,-51,dx||72,-35,'#ffc728',t,4,true,false)
 if(frame===0&&!shot&&t&&variant===2)glow(c,0,-37,13+5*sin(t*.007),color)
 if(fire){
  c.save();c.globalAlpha*=1-clamp((fade-.26)*2)
  if(cosmic){
   const reach=slot===3&&c.canvas?.width?Math.hypot(c.canvas.width,c.canvas.height)/Math.hypot(c.getTransform().a,c.getTransform().b):Math.hypot(dx,dy)+80
   cosmicCast(c,slot,dx,dy,flight,t,fade,reach)
  }else if(slot===2)ultimate(c,dragon,row,mouths,dx,dy,flight,t,color,!!shot.clash)
  else if(slot===1){
   if(dragon)airAttack(c,row,dx,dy,flight,t,color)
   else groundAttack(c,row,dx,dy,flight,t,color)
  }else if(variant===5){
   const q=flight*(1-clamp((fade-.06)/.54))
   const sx=37,sy=-35,ax=lerp(sx,dx,q),ay=lerp(sy,dy,q)
   const n=Math.min(90,Math.ceil(Math.hypot(ax-sx,ay-sy)/6))
   for(let i=0;i<n;i++){
    c.beginPath();c.ellipse(lerp(sx,ax,i/n),lerp(sy,ay,i/n),5,2.5,Math.atan2(ay-sy,ax-sx),0,PI*2)
    c.lineWidth=2;c.strokeStyle=i%2?'#454963':'#b9cee6';c.stroke()
   }
   if(q>0)arc(c,ax,ay,9,-1,PI*1.3,color)
  }else{
   c.translate(x,y)
   const swing=clamp((flight-.56)/.44)
   c.globalAlpha*=1-clamp((fade-.04)*5)
   if(variant===0){
    const angle=lerp(.58,-.38,swing)
    arc(c,4,-20,44,angle,angle+.69,color)
   }
   if(variant===1&&pose===12){
    for(let i=-1;i<=1;i++)arc(c,tipX-32,tipY+5*i,32,-.95,swing*.95,color)
   }
   if(variant===2&&pose===10)glow(c,tipX,tipY,12+12*swing,color)
   if(variant===3){
    const [bx,by]=bites[pose-11]
    glow(c,bx,by,16*clamp(1-Math.abs(flight*3-(pose-11)-.8)),color)
   }
   if(variant===4&&pose===14)beam(c,2,-47,tipX,tipY,color,t,5,true,false)
  }
  c.restore()
 }
 if(shot&&!shot.clash&&age>=contact&&!(cosmic&&slot===3))burst(c,dx,cosmic&&slot===0?-8:dy,slot===2?78:44,(age-contact)/470,color)
 c.restore()
 return {frame:pose,x:pos.x+dir*x*size/100,y:pos.y+y*size/100}
}

// Coordinates in body lengths from the midpoint, shared by both actors.
export const grappleDuration=1680
export function grapple(age:number,kind:number,dragon:boolean){
 const u=clamp(age/grappleDuration)
 const close=sin(PI*.5*clamp(u/.23))*(1-clamp((u-.78)/.22))
 const lift=clamp((u-.24)/.3)
 const fall=clamp((u-.54)/.23)
 const held=u>.23&&u<.78
 const down=u>=.77&&u<.93
 const victim=kind===0?dragon:!dragon
 let height=0,spin=0,pose=0,bolt=false
 let offset=.85-.51*close
 if(kind===0){
  if(victim){
   height=lift*(1-fall*fall)*.66
   spin=held?-fall*PI*2:0
   pose=down?15:held?14:0
   offset+=fall*close*.33
  }else pose=held?fall>.35?5:13:0
 }else if(kind===1){
  pose=held?victim?14:5:0
  bolt=!victim&&u>.42&&u<.73
  offset-=.07*close
 }else{
  height=lift*(1-fall*fall)*.83
  if(victim)pose=down?15:held?14:0
  else{
   height+=close*.56
   pose=held?Math.floor(age/130)%2?1:4:0
  }
  offset-=.24*close
 }
 return {offset,height,spin,pose,bolt}
}
