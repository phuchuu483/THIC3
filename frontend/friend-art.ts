import type {Params} from './fighter-art'
import {contact,release,end} from './ninjaSkills'

type C=CanvasRenderingContext2D
const tau=Math.PI*2
const unit=(n:number)=>Math.max(0,Math.min(1,n))
function star(c:C,x:number,y:number,r:number,color:string,angle=0){
 c.beginPath()
 for(let j=0;j<10;j++){
  const a=angle+j*Math.PI/5,d=j%2?r*.48:r
  c.lineTo(x+d*Math.sin(a),y-d*Math.cos(a))
 }
 c.closePath();c.strokeStyle='#fff';c.lineWidth=1.6;c.stroke();c.fillStyle=color;c.fill()
}
function portal(c:C,x:number,y:number,k:number){
 c.save();c.translate(x,y);c.scale(k,k)
 c.fillStyle='#512b94';c.fillRect(-24,-44,48,88)
 c.strokeStyle='#fb69a5';c.lineWidth=5;c.strokeRect(-24,-44,48,88)
 c.fillStyle='#ffadc8';c.beginPath();c.moveTo(-24,-44);c.lineTo(-48,-52)
 c.lineTo(-48,52);c.lineTo(-24,44);c.fill();c.stroke()
 c.fillStyle='#ffdd45';c.beginPath();c.arc(-41,3,4,0,tau);c.fill();c.restore()
}
function paperPlane(c:C){
 c.strokeStyle='#178fea';c.lineWidth=1.6;c.fillStyle='white'
 c.beginPath();c.moveTo(21,0);c.lineTo(-17,-12);c.lineTo(-10,0);c.lineTo(-17,12);c.closePath();c.fill();c.stroke()
 c.beginPath();c.moveTo(-10,0);c.lineTo(21,0);c.stroke()
}
function gadget(c:C,o:Params,cat:boolean){
 const {age,slot,target}=o.shot!
 const tx=(target.x-o.pos.x)*o.dir*100/o.size,ty=(target.y-o.pos.y)*100/o.size
 const x=slot===2?0:cat?42:27,y=slot===2?-110:cat?-40:-49
 const u=unit((age-release)/(contact-release)),charge=unit(age/release),fade=unit((end-age)/(end-contact))
 const color=(cat?['#ff69a9','#00baff','#ff68af']:['#178fea','#ffb108','#975aff'])[slot]
 c.globalAlpha=fade
 if(slot===2&&cat)portal(c,57,-53,charge)
 if(age<release){
  if(!cat&&slot===0){
   const wind=Math.sin(Math.PI*charge)
   c.save();c.translate(x-13*wind,y-8*wind);c.rotate(-.6*wind)
   paperPlane(c);c.restore();return
  }
  for(let i=0;i<6;i++){
   const a=age*.006+i*tau/6,r=28-15*charge
   star(c,x+r*Math.sin(a),y+r*Math.cos(a),3+charge*2,color,a)
  }
  return
 }
 const sx=cat&&slot===2?57:x,sy=cat&&slot===2?-53:y
 const dx=tx-sx,dy=ty-sy,len=Math.hypot(dx,dy),angle=Math.atan2(dy,dx)
 c.save();c.translate(sx,sy);c.rotate(angle)
 if(cat&&slot<2)c.globalAlpha*=unit((contact+170-age)/170)
 if(cat&&slot===0){
  const l=len*u,w=4+26*u
  const g=c.createLinearGradient(0,-w,0,w)
  g.addColorStop(0,'#ff5094aa');g.addColorStop(.5,'#fff9bddd');g.addColorStop(1,'#ff5094aa')
  c.fillStyle=g;c.strokeStyle=color;c.lineWidth=1.6
  c.beginPath();c.moveTo(0,-4);c.lineTo(l,-w);c.lineTo(l,w);c.lineTo(0,4);c.closePath();c.fill();c.stroke()
 }else if(cat&&slot===1){
  for(let i=0;i<6;i++){
   const v=u-i*.075
   if(v<0)continue
   c.beginPath();c.ellipse(v*len,0,6+7*v,11+16*v,0,0,tau)
   c.lineWidth=5;c.strokeStyle=color;c.stroke();c.lineWidth=2.5;c.strokeStyle='white';c.stroke()
  }
 }else if(!slot){
  const h=Math.min(55,len*.21)
  c.translate(len*u,-h*Math.sin(Math.PI*u));c.rotate(Math.atan2(-h*Math.PI*Math.cos(Math.PI*u),len))
  paperPlane(c)
 }else if(!cat&&slot===2){
  c.restore();c.save()
  for(let j=-1;j<=1;j++){
   const v=u*(1+.16*j*(1-u)),mx=tx+j*23-110*(1-v),my=ty-Math.min(210,Math.max(0,target.y*100/o.size-76))*(1-v)
   const g=c.createLinearGradient(mx-35,my-67,mx,my);g.addColorStop(0,'#975aff00');g.addColorStop(1,color)
   c.strokeStyle=g;c.lineWidth=12;c.beginPath();c.moveTo(mx-35,my-67);c.lineTo(mx,my);c.stroke()
   star(c,mx,my,14,'#ffc839',v*6+j)
  }
 }else{
  for(let j=-2;j<=2;j++){
   const v=u+.25*j*u*(1-u)
   star(c,len*v,Math.sin(Math.PI*u)*j*15,10-Math.abs(j),j%2?'#ffcf32':color,v*7)
  }
 }
 c.restore()
 if(age>=contact){
  if(cat&&slot===2)portal(c,tx,ty,fade)
  for(let i=0;i<9;i++){
   const a=i*tau/9,r=10+54*(1-fade)
   star(c,tx+r*Math.cos(a),ty+r*Math.sin(a),8*fade,color,a)
  }
 }
}
// Shared drawing coordinates: 100 units tall, feet at (0,0), facing right.
export type Pose='stand'|'run'|'fetch'|'raise'|'cheer'|'give'|'sleep'|'cast'
function sprite(c:C,img:HTMLImageElement,i:number,cols:number){
 c.drawImage(img,i%cols*256,Math.floor(i/cols)*256,256,256,-50,-98,100,100)
}
export function actor(c:C,art:HTMLImageElement[],cat:boolean,row:number,pose:Pose,t:number){
 const index=row+(cat?0:5)
 c.save()
 if(pose==='run'){
  const phase=(t%420)/420
  c.translate(0,-3*Math.sin(phase*Math.PI*2)**2)
  sprite(c,art[2],index+(phase<.5?0:10),5)
 }else if(pose==='stand'){
  sprite(c,art[0],index,5)
 }else if(!row&&pose!=='cast'){
  if(pose==='sleep')c.scale(1,.98+.02*Math.sin(t/260))
  const action={sleep:cat?9:11,give:cat?1:5,fetch:cat?0:5,raise:cat?2:6,cheer:cat?3:7,cast:cat?1:5}[pose]
  sprite(c,art[1],action,4)
 }else if(pose==='sleep'){
  c.scale(1,.95+.014*Math.sin(t/460))
  sprite(c,art[0],index,5)
 }else{
  if(pose==='cheer')c.rotate(-.065)
  sprite(c,art[2],20+index,5)
 }
 c.restore()
}

function shape(c:C,d:string,fill:string){
 const path=new Path2D(d)
 c.lineJoin='round';c.strokeStyle='#24204c';c.lineWidth=1.5;c.fillStyle=fill;c.fill(path);c.stroke(path)
}
function oval(c:C,x:number,y:number,r:number,h:number,color:string,fill=true){
 c.beginPath();c.ellipse(x,y,r,h,0,0,tau)
 if(fill){c.fillStyle=color;c.fill()}else{c.strokeStyle=color;c.lineWidth=2;c.stroke()}
}
function pistol(c:C,x:number,y:number,tilt=0){
 c.save();c.translate(x,y);c.rotate(tilt);c.scale(.86,.86)
 shape(c,'M-9 -1Q-12 2 -9 5L-12 12Q-13 15 -9 15H-6L-2 6H10Q14 6 14 3V0Z','#ff9828')
 shape(c,'M-6 -6H4Q10 -6 8 1H-8Q-13 -4 -6 -6Z','#31c4fd')
 oval(c,13,2,2.6,4,'#ff6526');oval(c,-6,5,2.1,2.1,'#fefd80')
 c.fillStyle='#fff';c.fillRect(-6,-4,9,1.4);c.restore()
}
function accessory(c:C,row:number){
 switch(row){
 case 1:
  shape(c,'M-18 2Q-15 -28 10 -23L21 -12L10 -14L17 3Z','#8449df')
  oval(c,0,2,23,5,'#5124aa');star(c,0,-6,7,'#ffce23');break
 case 2:
  shape(c,'M-22 -7Q-21 11 19 2L23 -7L13 -3Q11 -22 0 -15Q-12 -22 -13 -3Z','#ba6328')
  star(c,0,-7,7,'#ffd040');break
 case 3:
  shape(c,'M-10 -9L9 -9Q4 3 19 21Q-4 14 -21 22Z','#f52d48')
  star(c,0,1,7,'#ffdf00');break
 case 4:
  oval(c,0,-4,19,18,'#f5fbff');oval(c,0,-3,16,14,'#3fb5fc')
  oval(c,-7,-9,5,2,'white');shape(c,'M-15 9H15V15H-15Z','#3881ee');break
 }
}
function door(c:C,k:number){
 c.save();c.translate(98,0);c.scale(-k,k)
 c.lineWidth=2
 c.fillStyle='#ff8cbc';c.fillRect(-43,-121,86,121)
 c.strokeStyle='#ae2976';c.strokeRect(-43,-121,86,121)
 const light=c.createLinearGradient(0,-113,0,0);light.addColorStop(0,'#ffbb40');light.addColorStop(.6,'#fffacb');light.addColorStop(1,'#ffdb86')
 c.fillStyle=light;c.fillRect(-36,-114,72,114)
 shape(c,'M-36 -115L-65 -127V6L-36 0Z','#ff81b7')
 shape(c,'M-40 -110L-60 -119V-2L-40 -6Z','#fa5997')
 oval(c,-56,-56,5,5,'#ffdb29');c.restore()
}
export const swapTime=2550
export function dress(c:C,art:HTMLImageElement[],cat:boolean,from:number,to:number,age:number,helperRow=0){
 const progress=(start:number,duration:number)=>unit((age-start)/duration)
 const open=Math.min(progress(0,340),1-progress(2040,430))
 if(!cat&&to&&open>0){
  door(c,open)
  c.save();c.translate(98,0);c.scale(-open,open)
  actor(c,art,true,helperRow,age<630?'fetch':age<1650?'give':'cheer',age)
  c.restore()
 }
 const receive=progress(680,540),wear=progress(1260,530),reveal=progress(1790,240)
 const old=age<960?from:0
 if(!to&&age<1790)actor(c,art,cat,old,'raise',age)
 else if(age<1790)actor(c,art,cat,old,age<1250?'fetch':'raise',age)
 else if(!cat&&to&&age<2170){
  const jump=Math.sin(Math.PI*progress(1790,380))
  c.save();c.translate(0,-10*jump);sprite(c,art[3],to+5,5);c.restore()
 }
 else actor(c,art,cat,to,cat&&to===2&&age<2260?'fetch':age<2200?'cheer':'stand',age)
 if(from&&age>=960&&age<1360){
  const away=progress(960,400)
  c.save();c.translate(-37*away,-80-47*away);c.scale(1-away,1-away);c.rotate(-away);accessory(c,from);c.restore()
 }
 if(to&&age<1850){
  const sx=cat?8:90,hand=cat?32:26
  const x=(sx+(hand-sx)*receive)*(1-wear)
  const y=-29-(cat?8:16)*receive-(cat?49:41)*wear-30*Math.sin(Math.PI*wear)-6*Math.sin(Math.PI*receive)
  const scale=progress(cat?180:430,380)*(1-reveal)
  c.save();c.translate(x,y);c.scale(scale,scale);accessory(c,to);c.restore()
 }
 if(to===2&&age>(cat?1810:720)){
  const k=progress(cat?1810:720,260),finish=progress(1850,400)
  c.save();c.translate(cat?7+finish*21:78-51*receive,cat?-29-10*finish:-30-6*receive+finish*9)
  c.scale(cat?k:-k,k);pistol(c,0,0);c.restore()
 }
 for(let j=0;j<9;j++){
  const a=j*tau/9+age/630,r=30+30*reveal
  star(c,Math.sin(a)*r,-52+Math.cos(a)*r,7*Math.sin(progress(1510,890)*Math.PI),'#ffbc2f',a)
 }
}
function magic(c:C,o:Params,cat:boolean){
 const {age,slot,target}=o.shot!,row=o.row
 const x=cat?28:24,y=cat?-39:-47
 const dx=(target.x-o.pos.x)*o.dir*100/o.size-x,dy=(target.y-o.pos.y)*100/o.size-y
 const u=unit((age-release)/(contact-release)),fade=unit((end-age)/(end-contact))
 const ink=['','#9854fa','#ef9936','#129fff','#713aea'][row]
 c.save();c.translate(x,y)
 const ready=unit(age/release),kick=Math.sin(Math.PI*unit(u*3))
 let ox=0,oy=0
 if(row===2&&slot===0){
  const tilt=Math.atan2(dy,Math.max(1,dx))*ready-.38*(1-ready)-.16*kick
  pistol(c,2-4*kick,-2,tilt)
  ox=2-4*kick+11*Math.cos(tilt);oy=-2+11*Math.sin(tilt)
 }else if(row===1){
  const angle=(cat ? -.6 : .65)*(1-ready)+(cat ? .91 : .42)*kick
  c.save();c.rotate(angle)
  shape(c,'M0 0L12 -25L15 -24L3 2Z','#e7b137');star(c,14,-25,5+3*ready,'#ffbc12',age/300)
  c.restore()
  ox=14*Math.cos(angle)+25*Math.sin(angle);oy=14*Math.sin(angle)-25*Math.cos(angle)
 }else if(row===2&&cat&&slot===1&&age<release){
  const a=age*.017
  c.save();c.rotate(-.14)
  c.strokeStyle='#995023';c.lineWidth=2.4;c.beginPath();c.moveTo(0,0)
  c.lineTo(26+7*Math.cos(a),-15+5*Math.sin(a));c.stroke()
  oval(c,26+7*Math.cos(a),-15+5*Math.sin(a),13+7*ready,5+4*ready,'#b56d2b',false)
  c.restore()
 }else if(age<release&&row===3){
  for(let i=0;i<3;i++)oval(c,0,0,4+ready*i*5,7+ready*i*6,i%2?'#ffda36':ink,false)
 }else if(age<release&&row===4){
  if(cat&&slot===0){
   shape(c,'M-9 -3H9L12 6H-12Z','#2261a5')
   for(const i of [-1,0,1])oval(c,i*5,2,1.5,1.5,i?'#62f6ff':'#ffb840')
  }
  oval(c,0,0,18,7,'#71eaff',false)
  star(c,18*Math.cos(age*.012),7*Math.sin(age*.012),4,'#ffc826',age*.01)
 }
 c.translate(ox,oy)
 const X=dx-ox,Y=dy-oy
 const arc=(v:number)=>-Math.min(58,Math.abs(X)*.18)*Math.sin(v*Math.PI)
 const line=(points:number[],color:string,width:number)=>{
  c.beginPath();for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
  c.strokeStyle=color;c.lineWidth=width;c.stroke()
 }
 c.globalAlpha=fade
 if(age<release){star(c,0,0,3+8*age/release,'#ffcc35',age/120);c.restore();return}
 const x1=u*X,y1=u*Y,a=age*.009
 c.lineCap='round'
 if(row===1&&slot===2&&cat){
  for(const [i,col] of ['#ff6d98','#ffc844','#57e7b8','#6097ff','#9765fb'].entries()){
   const points=[]
   for(let j=0;j<=32;j++){const v=u*j/32;points.push(X*v,Y*v+arc(v)+(i-2)*4)}
   line(points,col,4)
  }
 }else if(row===3&&!cat&&!slot){
  const points=[0,0]
  for(let i=1;i<18;i++)points.push(x1*i/18,y1*i/18+(i%2?1:-1)*9)
  points.push(x1,y1);line(points,ink,8);line(points,'#fff247',4)
 }else if(row===2&&cat&&slot===1){
  line([0,0,x1,y1],'#aa591f',3);oval(c,x1,y1,19,27,'#bc7527',false)
 }else if(row===2&&!cat&&!slot){
  for(let i=4;i>0;i--)oval(c,X,Y,i*6,i*6,i%2?'#ef4150':'white')
  oval(c,x1,y1,7,6,'#21beff')
 }else{
  const count=row===1&&slot!==2||row===4&&slot===2&&cat?7:row===3&&slot===2||row===2&&slot===2?5:1
  for(let j=0;j<count;j++){
   const v=u*(1-(1-u)*j*.14),angle=a+tau*j/count
   c.save();c.translate(X*v,Y*v)
   if(count>1)c.translate(19*Math.cos(angle),24*Math.sin(angle))
   if(row===1){
    if(slot===0){
     const r=cat?11:5
     oval(c,0,0,r,r,cat?'#68e3fc80':'#ffe22a');oval(c,0,0,r,r,cat?'#359ae6':'#ffb322',false);oval(c,-2,-3,2,2,'white')
    }else if(slot===1){
     for(let i=0;i<(cat?2:5);i++){c.rotate(cat?Math.PI:tau/5);oval(c,6,0,5,cat?9:5,cat?'#ac64ff':'#ff679a')}
     oval(c,0,0,3,3,'#ffce28')
    }else{c.rotate(a);shape(c,'M0 -24A24 24 0 0 0 0 24Q-20 0 0 -24Z','#ffde39')}
   }else if(row===2){
    if(!slot){line([0,0,-x1,-y1],'#1ccffd',7);line([0,0,-x1,-y1],'white',2)}
    else if(slot===1){c.rotate(a);shape(c,'M-12 -12V4A12 12 0 0 0 12 4V-12H5V4A5 5 0 0 1 -5 4V-12Z','#ffc43b')}
    else if(cat)oval(c,0,0,13+j*3,5,'#d79c41',false)
    else star(c,0,0,15,'#ffb01f',angle)
   }else if(row===3){
    if(!slot){c.rotate(a);shape(c,'M0 -18L-11 1H-2L-6 19L12 -4H3L10 -18Z','#ffdd36')}
    else if(slot===1&&cat)shape(c,'M-17 -14L0 -22L17 -14V2Q17 15 0 23Q-17 15 -17 2Z','#4bbcff')
    else if(slot===1){oval(c,0,-3,9,8,'#a4f5fa');oval(c,0,1,18,5,'#7264fc')}
    else if(cat)line([-43,0,5,0],j%2?'#ff3d53':'#ffcf27',4)
    else oval(c,0,0,8+j*3,13+j*4,ink,false)
   }else if(slot===0){
    c.rotate(a/3)
    if(cat){c.fillStyle='#3295ea';c.fillRect(-23,-7,46,14);oval(c,0,0,9,10,'#ffca32')}
    else{oval(c,0,0,14,14,'#fc9948');oval(c,0,0,23,6,'#a668ff',false)}
   }else if(slot===1){
    c.rotate(Math.atan2(Y,X));line([-38,0,0,0],'#ff9840',8)
    if(cat)shape(c,'M-14 -7L7 -7L20 0L7 7H-14Z','#e2f6ff')
    else star(c,0,0,14,'#ffda53',a)
   }else if(cat)star(c,0,0,6,j%2?ink:'#00caff',angle)
   else{c.rotate(a/3);oval(c,0,0,21,21,'#1b1242');oval(c,0,0,32,10,ink,false)}
   c.restore()
  }
 }
 c.restore()
}
function bamboo(c:C,t:number,x:number,y:number){
 c.save();c.translate(x,y)
 c.lineCap='round'
 c.strokeStyle='#703d0e';c.lineWidth=4
 c.beginPath();c.moveTo(0,2);c.lineTo(0,-10);c.stroke()
 c.strokeStyle='#ffdc4d';c.lineWidth=2;c.stroke()
 oval(c,0,1,6,2.3,'#995416');oval(c,0,0,5,1.9,'#ffd836')
 c.translate(0,-11)
 oval(c,0,0,27,4,'#fff6b85e')
 c.scale(1,.2)
 const a=t*.036
 for(let i=0;i<3;i++){
  c.globalAlpha=[.12,.35,1][i]
  c.save();c.rotate(a+(i-2)*.41)
  for(let side=0;side<2;side++){
   c.rotate(Math.PI)
   oval(c,13,0,14,5.8,'#98520c');oval(c,13,0,13,4.4,'#ffdc34')
  }
  c.restore()
 }
 c.restore()
 oval(c,x,y-11,3.4,3.2,'#954e14');oval(c,x,y-11.5,2.6,2.4,'#ffde46')
}
export function paintFriend(c:C,o:Params){
 const {frame,shot,pos,size,time,dir,row}=o,cat=o.fighter.sheet==='Doraemon'
 c.save();c.translate(pos.x,pos.y);c.scale(dir*size/100,size/100)
 const index=row+(cat?0:5)
 if(frame===10&&!shot){
  c.rotate(.045*Math.sin(time/280))
  sprite(c,o.art[3],index+10,5)
  bamboo(c,time,[-3,-9,-9,-1,-2,-3,-9,-8,-2,-3][index],-93)
 }else if(frame===9&&!shot){
  c.rotate(.048*Math.sin(time/105))
  sprite(c,o.art[3],index,5)
 }else if(!shot&&!o.rest&&frame===0&&time>0){
  const beat=(time+(cat?0:630))%2360
  c.scale(1,1+.018*Math.sin(beat*tau/2360))
  sprite(c,beat>1890?o.art[3]:o.art[0],index,5)
 }else if(shot&&shot.age<(row===2?100:row===4?240:!cat&&!row&&!shot.slot?245:165)){
  if(!row&&cat)actor(c,o.art,true,0,'fetch',time)
  else if(!cat&&!row&&!shot.slot){
   sprite(c,o.art[1],4,4)
   c.save();c.translate(15,-48);c.rotate(-.5);paperPlane(c);c.restore()
  }
  else if(row===1||row===4)sprite(c,o.art[3],index,5)
  else actor(c,o.art,cat,row,'stand',time)
  c.restore()
  return {frame,x:pos.x,y:pos.y}
 }else if(shot&&!row&&cat){
  const draw=unit((shot.age-165)/240),putAway=unit((shot.age-contact-170)/360)
  const reach=Math.min(draw,1-putAway)
  actor(c,o.art,true,0,shot.slot===2?'raise':reach<.45?'fetch':'give',time)
  if(shot.slot<2){
   c.save();c.translate(8+18*reach,-29-11*reach-5*Math.sin(Math.PI*reach))
   c.scale(reach,reach);c.rotate(-.6*(1-reach))
   if(shot.slot===0){
    shape(c,'M-7 -4H5L16 -10V10L5 4H-7Z','#ff5a96');oval(c,16,0,3,10,'#fff0a2')
   }else{
    shape(c,'M-8 -10H13V10H-8Z','#aabbd2');oval(c,13,0,6,10,'#6c7496');oval(c,13,0,4,7,'#1c2147')
   }
   c.restore()
  }
 }else if(shot&&!row){
  if(shot.slot===2&&shot.age>release)sprite(c,o.art[3],15,5)
  else if(!shot.slot&&shot.age>contact)sprite(c,o.art[1],7,4)
  else actor(c,o.art,false,0,shot.slot===2?'raise':'cast',time)
 }
 else actor(c,o.art,cat,row,shot?'cast':frame>=4&&frame<=8?'run':o.rest?'sleep':'stand',time)
 if(shot&&!cat&&row===2&&shot.slot===0&&shot.age<release){
  // Squint inside the near lens of the cowboy's aiming pose.
  oval(c,2,-72,4.7,6.4,'#fff')
  c.strokeStyle='#212035';c.lineWidth=1.7;c.beginPath()
  c.moveTo(-1,-71);c.quadraticCurveTo(2,-74,5,-71);c.stroke()
 }
 if(row===2&&!shot&&frame===0&&!o.rest)pistol(c,cat?25:16,cat?-29:-30,-.37)
 if(shot)(row?magic:gadget)(c,o,cat)
 c.restore()
 return {frame,x:pos.x,y:pos.y}
}
