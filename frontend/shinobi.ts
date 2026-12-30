import {sageMotion} from './sage-assets'
import {orbRadius,contact,end,ninjaForm,ninjaMoves,release} from './ninjaSkills'
type C=CanvasRenderingContext2D
type Point={x:number;y:number}
type Cast={age:number;slot:number;target:Point;clash?:boolean}
const tau=Math.PI*2, sin=Math.sin, cos=Math.cos
const sat=(v:number)=>Math.max(0,Math.min(1,v))
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
const smooth=(t:number)=>t*t*(3-2*t)
const colors=['#fa9521','#ffc815','#fc381b','#1eafff','#932aff','#b73aff']
export function loadNinja(sheet:string){
 return Promise.all([0,1,2,6,7].map(async row=>{
  const im=new Image()
  const index=row>=6?row:ninjaForm(sheet,row)
  im.src=index===0?sageMotion:'/assets/shinobi-'+index+'.webp'
  await im.decode()
  return im
 }))
}
function path(c:C,color:string,w:number,...xy:number[]){
 c.beginPath();c.moveTo(xy[0],xy[1])
 for(let i=2;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1])
 c.lineWidth=w;c.strokeStyle=color;c.stroke()
}
function disk(c:C,x:number,y:number,r:number,color:string){
 c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill()
}
function halo(c:C,x:number,y:number,r:number,color:string){
 if(r<=0)return
 const g=c.createRadialGradient(x,y,0,x,y,r)
 g.addColorStop(0,'white');g.addColorStop(.4,color+'c4');g.addColorStop(1,color+'00')
 c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
}
function lightning(c:C,x:number,y:number,a:number,b:number,color:string,t:number,w=3){
 const pts=[x,y],d=Math.hypot(x-a,y-b)*.12
 for(let i=1;i<9;i++)pts.push(mix(x,a,i/9)+d*sin(i*71+Math.floor(t/55)),mix(y,b,i/9)+d*cos(i*93+t*.05))
 pts.push(a,b);path(c,color,w,...pts);path(c,'white',w*.37,...pts)
}
function orb(c:C,x:number,y:number,r:number,color:string,t:number,blade=false){
 if(r<.1)return
 c.save();c.translate(x,y);c.rotate(t*.014);halo(c,0,0,r*2,color)
 if(blade)for(let i=0;i<4;i++){
  c.rotate(tau/4);c.fillStyle='#ffffffef';c.strokeStyle=color;c.lineWidth=1.5
  c.beginPath();c.moveTo(-r*.65,0);c.quadraticCurveTo(-r,-r*1.6,r*.55,-r*2.5)
  c.quadraticCurveTo(0,-r*1.6,r*.78,0);c.fill();c.stroke()
 }
 disk(c,0,0,r,color);halo(c,0,0,r,color)
 for(let i=0;i<6;i++){
  c.rotate(1.1);c.strokeStyle='#ffffffc9';c.lineWidth=1.25
  c.beginPath();c.ellipse(0,0,r*.98,r*.53,0,0,4.1);c.stroke()
 }
 c.restore()
}
function flame(c:C,x:number,y:number,r:number,t:number,ink:string,core:string){
 c.save();c.translate(x,y)
 for(let j=-4;j<=4;j++){
  const xx=j*r*.21,h=r*(1.8-Math.abs(j)*.25+.24*sin(j+t*.02))
  c.beginPath();c.moveTo(xx-r*.32,0)
  c.bezierCurveTo(xx-r*.7,-h*.4,xx+r*.28,-h*.46,xx+r*.13,-h)
  c.quadraticCurveTo(xx+r*.63,-h*.36,xx+r*.3,0)
  c.strokeStyle=ink;c.lineWidth=2;c.stroke();c.fillStyle=core;c.fill()
 }
 c.restore()
}
function guardian(c:C,im:HTMLImageElement,i:number,x:number,y:number,size:number){
 c.drawImage(im,i%2*320,Math.floor(i/2)*320,320,320,x-size/2,y-size,size,size)
}
function sprite(c:C,im:HTMLImageElement,pose:number,x=0,y=0,size=100){
 c.drawImage(im,pose%6*160,Math.floor(pose/6)*160,160,160,x-size/2,y-size,size,size)
}
function tails(c:C,im:HTMLImageElement,t:number,reach:number,dx:number,dy:number){
 for(let j=0;j<9;j++){
  const a=(j-4)*.46+.08*sin(t*.004+j),len=76+7*sin(j*3+t*.005)
  const q=sat(reach*1.8-.8*j/8)
  const x=mix(len*sin(a),dx+5,q),y=mix(-len*cos(a),dy+44,q)+sin(q*Math.PI)*(j-4)*14
  c.save();c.translate(-5,-44);c.rotate(Math.atan2(x,-y)-.09)
  if(j<4)c.scale(-1,1)
  const height=Math.hypot(x,y)
  c.drawImage(im,320,0,320,320,-26,-height,52,height+4)
  c.restore()
 }
}
export function burst(c:C,x:number,y:number,r:number,t:number,color:string){
 if(t<0||t>=1)return
 c.save();c.translate(x,y);c.globalAlpha*=1-t
 halo(c,0,0,r*(.5+t),color)
 c.strokeStyle=color;c.lineWidth=r*.06
 c.beginPath();c.arc(0,0,r*Math.sqrt(t),0,tau);c.stroke()
 for(let i=0;i<18;i++){
  c.rotate(tau/18);const a=r*(t+.15)*(.7+.25*sin(i*11))
  path(c,i%2?color:'#ffffff',r*.026,a,0,a+r*.29,0)
 }
 c.restore()
}
// All offsets are measured in a 100-unit sprite cell from its bottom centre.
const hand=[36,30,31,29,29,29]
const raised=[[-5,-92],[-12,-89],[-10,-86],[23,-84],[-15,-89],[-16,-89]]
const wind=[19,18,21,18,21,22,1,31,19,19,18,21,24,18,21,18,30,18]
const strike=[34,30,20,23,20,22,13,31,34,34,18,21,28,23,20,26,20,23]
// Two assistants face inward. Their palm anchors match pose 20 in the base sheet.
function windClones(c:C,im:HTMLImageElement,age:number,time:number,orbY:number){
 const rise=smooth(sat((age-138)/164))
 const fade=smooth(sat((age-release)/180))
 if(!rise||fade===1)return
 for(const side of [-1,1]){
  c.save()
  c.scale(-side,1)
  const x=-75,alpha=rise*(1-fade)
  c.globalAlpha*=alpha
  sprite(c,im,age<270?18:20,x,-3,89)
  if(age>=270&&age<release){
   const power=sat((age-270)/140)
   c.globalAlpha*=power
   halo(c,x+28,-54,12,'#36dafa')
   for(let i=0;i<3;i++){
    const drift=sin(time*.009+i*2.1)*10
    c.beginPath();c.moveTo(x+28,-54)
    c.quadraticCurveTo(-58+drift,orbY+15,0,orbY)
    c.strokeStyle=i?'#57dfffbe':'#ffffff';c.lineWidth=i?1.6:3;c.stroke()
    const k=(time*.002+i/3)%1
    disk(c,-47*(1-k)**2+2*(1-k)*k*(-58+drift),-54*(1-k)**2+2*(1-k)*k*(orbY+15)+orbY*k*k,2,'white')
   }
  }
  c.restore()
  const puff=(age<release?age-138:age-release)/190
  if(puff>=0&&puff<1){
   c.save();c.globalAlpha*=1-puff
   for(let i=0;i<9;i++){
    const a=i*tau/9
    disk(c,side*75+cos(a)*(15+22*puff),-38+sin(a)*29-puff*18,13+puff*6,i%2?'#edefff':'#c9dcea')
   }
   c.restore()
  }
 }
}

export function ninja(c:C,art:HTMLImageElement[],sheet:string,row:number,pos:Point,dir:number,size:number,
 time:number,pose:number,shot?:Cast,morph=-1,melee=false){
 const f=ninjaForm(sheet,row),code=shot?f*3+shot.slot:-1
 const ink=shot?ninjaMoves[code][1]:colors[f],age=shot?.age??0
 const charge=sat(age/release),flight=sat((age-release)/(contact-release)),after=sat((age-contact)/(end-contact))
 const u=smooth(flight),home=1-smooth(shot?.clash?sat((age-contact-100)/315):sat((after-.25)/.68)),power=charge*home
 const dx=shot?(shot.target.x-pos.x)*dir*100/size:0,dy=shot?(shot.target.y-pos.y)*100/size:0
 const windPower=smooth(sat((age-255)/(release-255)))
 const orbY=-104-42*windPower
 const dash=[0,6,8,9,12].includes(code),reach=code===12?45:hand[f]+6
 const hover=!melee&&f===1?11+4*sin(time*.004):0
 let x=dash?(dx-reach)*u*home:0,y=-hover
 if(code===2){
  // Keep both clones on screen even if the cast starts at the edge.
  const width=c.canvas.width/c.getTransform().a
  const pad=Math.min(width/2,size*1.13)
  const center=Math.max(pad,Math.min(width-pad,pos.x))
  x=(center-pos.x)*dir*100/size*smooth(sat(age/210))*(1-smooth(sat((age-release-140)/310)))
 }
 if(dash)y=mix(y,dy+50,u*home)-15*sin(Math.PI*flight)
 if(code===5||code===14)y-=Math.min(105,Math.max(0,pos.y*100/size-194))*power
 if(shot){
  pose=age<release?wind[code]:after<.64?strike[code]:after<.85?5:1
  if(code===2&&age<release)pose=age<75?19:age<270?18:21
  if(code===12&&age>=release&&after<.55)pose=[25,26,27,28][Math.min(3,Math.floor((age-release)/192))]
  if(code===6&&age>=release&&after<.53)pose=[24,25,12,14,13,26][Math.min(5,Math.floor((age-release)/165))]
  if(code===10&&age<release)pose=age<200?30:18
 }
 if(morph>=0)pose=morph<.4?30:morph<.76?31:32
 c.save();c.translate(pos.x,pos.y);c.scale(dir*size/100,size/100);c.lineCap='round';c.lineJoin='round'
 c.save();c.translate(x,y)
 if(code===2){
  windClones(c,art[row],age,time,orbY)
  if(age<release&&windPower>0)orb(c,0,orbY,orbRadius(code,charge)*windPower,ink,time,true)
 }
 if(f===2)tails(c,art[4],time,code===7?u*home:0,dx-x,dy-y)
 if(f===5){
  const kind=code===17?1:code===15&&age>=release?2:0
  if(pose>=3&&pose<=11)for(const sign of [-1,1]){
   c.save();c.scale(sign,1);c.translate(0,-69);c.rotate(sin(time*.008)*.1)
   for(let j=0;j<6;j++){
    c.fillStyle=j%2?'#9b48e9cd':'#7143c3ba'
    c.beginPath();c.moveTo(0,0);c.lineTo(96-j*6,-44+j*14);c.lineTo(21,29);c.fill()
   }
   c.restore()
  }
  guardian(c,art[3],kind,kind===2?29:0,-3+sin(time*.004)*2,137+(code===17?65:22)*power)
 }
 if(code===5)guardian(c,art[3],3,0,-7,175*power)
 if(f===1){
  for(let j=0;j<7;j++){
   const a=3.46+j*.46+.055*sin(time*.003)
   const v=code===3?sat((flight-j*.07)/(1-j*.07))*home:0
   disk(c,mix(cos(a)*55,dx-x,v),mix(-49+sin(a)*55,dy-y,v),6,'#19132b')
  }
  if(!shot&&pose===0){path(c,'#21152c',3,23,-5,23,-90);c.strokeStyle='#21152c';c.beginPath();c.arc(23,-95,6,0,tau);c.stroke()}
 }
 if(f===0&&pose>=6&&pose<=11){
  for(let j=0;j<2;j++)path(c,'#242238',3,-10,-54,-38,-53+j*4,-55,-52+sin(time*.02+j)*6)
 }
 if(code===6&&flight>0&&flight<1){
  c.save();c.globalAlpha=.32;sprite(c,art[row],33,-25);c.globalAlpha=.16;sprite(c,art[row],33,-51);c.restore()
 }
 c.save()
 if(f===2&&!shot&&pose===0)c.scale(1,1+.018*sin(time*.005))
 sprite(c,art[row],pose);c.restore()
 if(f===4&&[18,19,20,23,30,31,32,0,1].includes(pose)){
  halo(c,pose===0?17:13,-64,shot?6:3,'#ab1aff')
 }
 if(f===4&&pose===26&&!shot)lightning(c,4,-44,45,-46,'#b030ff',time,4)
 if(code===12&&flight>.34&&flight<.68){
  burst(c,x-15,y-42,46,(flight-.34)/.34,'#ae45fa')
 }
 if(code===12&&age<contact+410){
  const tip:Record<number,number[]>={24:[15,-37],25:[-31,-90],26:[47,-47],27:[43,-2],28:[46,-48]}
  const [tx,ty]=tip[pose]??[22,-48]
  lightning(c,0,-44,tx,ty,ink,time,4)
  if(pose===26||pose===27||pose===28){
   c.strokeStyle='#b268ff';c.lineWidth=4;c.beginPath();c.arc(0,-42,48,-1+.32*(pose-26),.78);c.stroke()
  }
 }
 c.restore()
 if(morph>=0)burst(c,0,-48,95,morph,colors[f])
 if(shot){
  c.save();c.globalAlpha*=1-sat((after-.12)*3)
  const top=raised[f]
  const swing=code===11?0:smooth(sat((age-release+45)/105))
  const startX=mix(top[0],hand[f],swing),startY=mix(top[1]-10,-51,swing)
  const px=mix(startX,dx,u),py=mix(startY+y,dy,u)
  const radius=orbRadius(code,charge)
  switch(code){
   case 0:case 8:case 9:{
    const hx=x+mix(4,reach,sat((age-release+80)/80)),hy=y+mix(-31,-50,sat((age-release+80)/80))
    if(code===9){
     halo(c,hx,hy,32*charge,ink)
     for(let j=0;j<9;j++)lightning(c,hx,hy,hx+28*charge*cos(j*.7),hy+28*charge*sin(j*.7),ink,time+j*12)
    }else orb(c,hx,hy,radius*(code===8?1.55:1),ink,time)
    break
   }
   case 1:for(let j=0;j<5;j++){
    const a=j-2,k=age-release
    if(k<0)break
    const q=sat(k/(600+j*74)),xx=mix(28+Math.abs(a)*20,dx-25,q)
    const yy=mix(y,dy+29,q)-Math.sin(q*Math.PI)*(90+a*37)
    sprite(c,art[row],q>.84?25:6+Math.floor(time/80+j)%6,xx,yy,78)
    burst(c,xx,yy-32,35,k/265,'#b9c6da')
    if(after>.02)burst(c,xx,yy-32,41,after*2,'#e4eef7')
   }break
   case 2:{
    if(age>=release)orb(c,mix(x,dx,u),mix(orbY,dy,u),radius*windPower,ink,time,true)
    break
   }
   case 4:orb(c,px,py,radius,ink,time,true);break
   case 5:for(const j of [-1,1])orb(c,mix(j*60*charge,dx,u),mix(y-157*charge,dy,u),radius*1.27,j<0?'#1edaff':ink,time*j,true);break
   case 6:if(flight>0)for(let j=0;j<4;j++)path(c,ink,2,x-15,-42+y+j*6,x-66,-42+y+j*6);break
   case 10:{
    const xx=mix(17,dx,u),yy=mix(-57,dy,u)
    if(flight>0)flame(c,xx,yy,radius*1.3,time,'#ff4503','#ffac18')
    orb(c,xx,yy,radius*(.44+flight),ink,time);break
   }
   case 11:{
    const cloudY=Math.max(-pos.y*100/size+35,dy-295)
    for(let j=-3;j<=3;j++)disk(c,dx+j*19,cloudY+sin(j*7)*8,charge*(29-3*Math.abs(j)),'#363954')
    lightning(c,top[0],top[1],top[0]+8,top[1]-charge*36,ink,time)
    if(flight>0){
     const yy=mix(cloudY+50,dy,u)
     lightning(c,dx,cloudY,dx,yy,ink,time,15)
     guardian(c,art[4],0,dx,yy+5,110)
    }
    break
   }
   case 13:
    halo(c,15,-56,charge*10,'#ff0034')
    if(flight>0)flame(c,dx,dy+30,flight*47,time,ink,'#160d20')
    break
   case 14:{
    const yy=mix(Math.max(-pos.y*100/size+65,dy-195),dy,u)
    halo(c,dx,yy,charge*85,ink);disk(c,dx,yy,charge*38,'#271936')
    for(let j=0;j<46;j++){
     const a=j*2.4+time*.001,r=(1-charge)*125+Math.sqrt(j)*6
     disk(c,dx+cos(a)*r,yy+sin(a)*r,5+j%6,['#554455','#756369','#413744'][j%3])
    }break
   }
   case 15:
    if(age>=release){
     c.save();c.translate(mix(92,dx,u),mix(-61,dy,u));c.rotate(.3)
     for(const w of [12,5]){c.beginPath();c.arc(-36,0,43,-1.3,1.3);c.strokeStyle=w===5?'white':ink;c.lineWidth=w;c.stroke()}c.restore()
    }break
   case 16:
    for(let j=0;j<3;j++){
     const a=j*tau/3+time*.008,xx=mix(12,dx,u)+cos(a)*charge*20,yy=mix(-53,dy,u)+sin(a)*charge*20
     disk(c,xx,yy,10,ink);disk(c,xx,yy,4,'#fff')
     path(c,ink,5,xx,yy,xx-16*sin(a),yy+16*cos(a))
    }break
   case 17:{
    const xx=mix(76*charge,dx,u),yy=mix(-95*charge-8,dy,u)
    const a=Math.atan2(dy+103,dx-76)
    c.translate(xx,yy);c.rotate(a)
    lightning(c,-126*charge,0,0,0,ink,time,10)
    c.drawImage(art[4],0,490,320,150,-147*charge,-29,150*charge,58)
    break
   }
  }
  c.restore()
  if(!shot.clash)burst(c,dx,dy,shot.slot===2?89:56,(age-contact)/530,ink)
  if(code===8&&after>0&&after<.8){
   c.save();c.globalAlpha=1-after/.8;guardian(c,art[4],3,dx,dy+62,142);c.restore()
  }
 }
 c.restore()
 return {frame:pose,x:pos.x+dir*x*size/100,y:pos.y+y*size/100}
}

export function clash(c:C,x:number,y:number,s:number,age:number,round:number,inks?:string[]){
 const t=age-contact
 if(t<0)return
 const a=inks?.[0]??['#2fceff','#ff5a10','#ff211a'][round],b=inks?.[1]??['#356eff','#411e56','#a338ff'][round]
 if(t<425){
  halo(c,x,y,s*.78,a)
  for(let j=0;j<10;j++)lightning(c,x,y,x+cos(j*.628)*s*.79,y+sin(j*.628)*s*.73,j%2?a:b,age+j,4)
 }
 burst(c,x,y,s*1.4,(t-410)/550,b)
 burst(c,x,y,s,(t-430)/450,a)
}

export async function previewNinja(c:C,sheet:string,row:number,mode:string){
 const art=await loadNinja(sheet)
 return (t:number)=>{
  c.clearRect(0,0,640,360)
  const phase=t%2550,skills=mode==='Kỹ năng',move=mode==='Di chuyển'
  const slot=Math.floor(t/2550)%3
  const moving=move&&phase<1900
  const morph=move||skills?-1:phase<1000?phase/1000:-1
  const form=morph>=0&&morph<.5?(sheet==='Naruto'?0:1):row
  const pose=moving?(phase<1150?6+Math.floor(phase/92)%6:phase<1320?2:phase<1710?4:5):sheet==='Sasuke'?(form===0?26:form===2?18:0):0
  const pos={x:skills?137:move?117+405*sat(phase/1900):320,y:320-(moving?96*sin(Math.PI*sat((phase-1320)/390)):0)}
  const large=skills&&sheet==='Naruto'&&row===0&&slot===2
  ninja(c,art,sheet,form,pos,1,skills?(large?106:116):154,t,pose,
   skills&&phase<end?{age:phase,slot,target:{x:505,y:large?185:245}}:undefined,morph)
  if(skills){
   c.fillStyle='#161932';c.textAlign='center';c.font='bold 21px sans-serif'
   c.fillText(ninjaMoves[ninjaForm(sheet,row)*3+slot][0],320,348)
  }
 }
}
