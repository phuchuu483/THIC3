import type {Skill} from './pet-skills'
import {release,contact,end} from './ninjaSkills'

type C=CanvasRenderingContext2D
type Point=[number,number]
const {sin,cos,PI}=Math,tau=PI*2
const clamp=(v:number)=>Math.max(0,Math.min(1,v))
const ease=(v:number)=>v*v*(3-2*v)
const palm:Point[]=[[42,-65],[33,-66],[32,-61],[31,-61],[31,-62],[32,-59],[35,-56],[35,-56],[35,-56],[35,-56]]
// Frame indices 0–3 are the base sheet, 4–7 are the attack sheet.
// Anchors are measured from the bottom centre of each 100-unit cell.
type Pose=[number,...Point]
type Move={wind:Pose;hit:Pose;path?:'ram'|'ball'|'blink'|'flurry'|'punch'|'claw'|'dash'|'slam';radius?:number}
const hand=(i:number):Pose=>[3,...palm[i]]
const guard:Pose=[2,0,-45]
const moves:Record<string,Move>={
 'Tia chocolate':{wind:[0,-12,-92],hit:[4,28,-60],radius:6},
 'Cú húc kẹo ngọt':{wind:guard,hit:[5,38,-32],path:'ram'},
 'Angry Explosion':{wind:guard,hit:[6,0,-45]},
 'Evil Ray':{wind:[0,-12,-80],hit:[4,28,-71],radius:6},
 'Tà khí liên hoàn':{wind:hand(1),hit:hand(1),radius:9},
 'Evil Buster':{wind:[6,0,-45],hit:hand(1),radius:17},
 'Mystic Ball':{wind:guard,hit:[2,0,-46],path:'ball'},
 'Human Extinction Attack':{wind:[2,0,-58],hit:[6,16,-73]},
 'Ill Flash':{wind:hand(2),hit:hand(2),radius:14},
 'Galactic Donut':{wind:hand(3),hit:hand(3),radius:10},
 'Super Ghost Barrage':{wind:[4,32,-61],hit:[4,32,-61],radius:6},
 'Victory Cannon':{wind:[5,-12,-37],hit:[6,34,-55],radius:15},
 'Mystic Strike':{wind:guard,hit:[1,33,-58],path:'blink'},
 'Super Kamehameha':{wind:[5,-15,-39],hit:[6,34,-56],radius:29},
 'Super Ghost Bomb':{wind:[7,0,-122],hit:hand(4),radius:28},
 'Vanishing Ball':{wind:hand(5),hit:hand(5),radius:12},
 'Đột kích điên cuồng':{wind:guard,hit:[1,33,-56],path:'flurry'},
 'Kamehameha':{wind:[5,-14,-41],hit:[6,36,-57],radius:29},
 'Planet Burst':{wind:[7,0,-133],hit:hand(5),radius:38},
 'Blaster Shell':{wind:hand(6),hit:hand(6),radius:12},
 'Wild Rush':{wind:guard,hit:[5,43,-38],path:'punch'},
 'Eraser Cannon':{wind:hand(6),hit:hand(6),radius:16},
 'Rage Blast':{wind:[4,26,-55],hit:[4,26,-55],radius:8},
 'Gigantic Claw':{wind:guard,hit:[7,41,-34],path:'claw'},
 'Wrathful Roar':{wind:guard,hit:[4,26,-55]},
 'Blaster Meteor':{wind:guard,hit:[6,0,-94]},
 'Gigantic Charge':{wind:guard,hit:[5,43,-38],path:'dash'},
 'Gigantic Roar':{wind:[4,26,-55],hit:[4,26,-55],radius:10},
 'Omega Blaster':{wind:hand(9),hit:hand(9),radius:20},
 'Gigantic Impact':{wind:[6,0,-88],hit:[7,41,-34],path:'slam'},
 'Gigantic Catastrophe':{wind:[6,0,-126],hit:hand(9),radius:32}
}

export function combatMove(name:string){return moves[name]}
export function combat(c:C,body:HTMLImageElement,extra:HTMLImageElement,skill:Skill,age:number,dx:number,dy:number,t:number,clash:boolean){
 const {name,color}=skill,{wind,hit,path,radius}=moves[name]
 const charge=clamp(age/release),fire=age>=release,u=clamp((age-release)/(contact-release))
 const fade=clamp((age-contact-90)/(clash?330:end-contact-90))
 const [pose,hx,hy]=fire?hit:wind
 let x=0,y=0,frame=pose
 if(fire&&u<.2&&(wind[0]===7||name==='Gigantic Catastrophe'))frame=wind[0]
 const back=1-ease(fade)
 const glow=(X:number,Y:number,r:number,ink=color)=>{
  if(r<=0)return
  const g=c.createRadialGradient(X,Y,0,X,Y,r)
  g.addColorStop(0,'white');g.addColorStop(.42,'#fff');g.addColorStop(.88,ink);g.addColorStop(1,'white')
  c.fillStyle=g;c.beginPath();c.arc(X,Y,r,0,tau);c.fill()
 }
 function line(ink:string,w:number,...ps:number[]){
  c.beginPath();c.moveTo(ps[0],ps[1])
  for(let i=2;i<ps.length;i+=2)c.lineTo(ps[i],ps[i+1])
  c.strokeStyle=ink;c.lineWidth=w;c.stroke()
 }
 function ring(X:number,Y:number,r:number,ratio=1,rot=0,ink=color,width=2){
  c.strokeStyle=ink;c.lineWidth=width;c.beginPath();c.ellipse(X,Y,r,r*ratio,rot,0,tau);c.stroke()
 }
 function sprite(i:number,X:number,Y:number){
  const im=i<4?body:extra
  c.drawImage(im,(i%4)*im.height,0,im.height,im.height,X-50,Y-98,100,100)
 }
 if(path&&fire){
  let travel=ease(u),arc=0
  switch(path){
   case 'blink':travel=ease(clamp((u-.48)*6));arc=-38*sin(PI*travel);break
   case 'ball':arc=-Math.abs(sin(PI*2*u))*62;break
   case 'flurry':travel=u+.1*sin(4*PI*u);arc=-Math.abs(sin(4*PI*u))*37;break
   case 'ram':arc=-23*sin(PI*u);break
   case 'slam':travel=ease(u);arc=-86*sin(PI*u);break
   case 'claw':arc=-64*sin(PI*u);break
   case 'dash':travel=u*u;break
   case 'punch':travel=Math.sqrt(u);break
  }
  x=(dx-hx)*travel*back;y=((dy-hy)*travel+arc)*back
  if(u<.62&&path!=='ball')frame=path==='slam'?6:path==='flurry'&&sin(4*PI*u)>0?3:1
 }
 c.save()
 if(path&&fire&&fade<.6){
  for(let i=1;i<=3;i++){
   c.globalAlpha=(4-i)*.1*back
   sprite(frame,x-i*Math.min(24,x*.09),y+(path==='flurry'?sin(i)*20:0))
  }
  c.globalAlpha=back
 }
 if(path==='ball'&&fire){
  c.translate(x,y-46);c.rotate(4*PI*u);sprite(2,0,46)
  ring(0,0,49);ring(0,0,44,.56,t*.02,'white')
 }else sprite(fade>.68?0:frame,x,y)
 c.restore()
 c.save();c.globalAlpha*=1-fade;c.shadowColor=color;c.shadowBlur=6
 if(!fire){
  if(radius)glow(hx,hy,radius*charge)
  const cx=radius?hx:0,cy=radius?hy:-45
  for(let j=0;j<9;j++){
   const a=t*.004+j*tau/9,r=(radius??38)*charge+5+(1-(j*.33+t*.003)%1)*21
   line(color,1.6,cx+cos(a)*r,cy+sin(a)*r,cx+cos(a)*(r+charge*7),cy+sin(a)*(r+charge*7))
  }
 }else if(path){
  for(let i=-2;i<=2;i++){
   const h=y-48+i*10
   if(path==='claw'||path==='slam'){
    const a=u*3.5-2.8
    c.beginPath();c.arc(x,y-50,47+i*5,a-1.3,a);c.lineWidth=3;c.strokeStyle=i%2?color:'#fff';c.stroke()
   }else if(path==='ram')glow(x-30-i*16,h,4,i%2?'#ffb624':'#ff51a2')
   else if(path==='blink')line(color,2,x+i*10,h-44,x+i*10,h+20)
   else line(color,2,x-17,h,x-55-18*cos(t*.02+i),h+i*2)
  }
  if(path==='dash'||path==='slam')ring(x,y-46,51+5*sin(t*.02),1,0,color,5)
 }else{
  launch()
 }
 c.restore()
 return {x,y,frame}

 function launch(){
  // An overhead bomb leaves its raised hands before the throwing pose settles.
  const overhead=wind[0]===7||name==='Gigantic Catastrophe'
  const [a,b]=overhead?[wind[1],wind[2]]:[hx,hy]
  const vx=dx-a,vy=dy-b,angle=Math.atan2(vy,vx)
  const X=a+vx*u,Y=b+vy*u
  function beam(width:number,ink=color){
   line(ink,width,a,b,X,Y);line('white',width*.47,a,b,X,Y)
   glow(X,Y,width*.71,ink)
  }
  function ghost(x:number,y:number,r:number){
   c.save();c.translate(x,y);c.rotate(angle);c.scale(r,r)
   c.fillStyle='#fff';c.strokeStyle=color;c.lineWidth=.11
   c.beginPath();c.moveTo(0,-1);c.arc(0,0,1,-PI/2,PI/2)
   c.quadraticCurveTo(-.7,1,-1.9,.5);c.lineTo(-1.3,.15);c.lineTo(-2,-.35)
   c.quadraticCurveTo(-.8,-.28,0,-1);c.closePath();c.fill();c.stroke()
   c.beginPath();c.moveTo(-.3,-.88);c.quadraticCurveTo(-.5,-1.8,-1.25,-1.4);c.stroke()
   line('#461345',.16,-.5,-.4,-.16,-.15,.28,-.43)
   c.fillStyle='#dc2062';c.fillRect(-.05,.19,.45,.2);c.restore()
  }
  function cone(w:number,ink:string){
   c.save();c.translate(a,b);c.rotate(angle)
   const d=Math.hypot(vx,vy)*u
   for(const [scale,col] of [[1,ink],[.57,'#fff']] as const){
    c.fillStyle=col;c.beginPath();c.moveTo(0,-2);c.lineTo(d,-w*scale)
    c.quadraticCurveTo(d+w*scale*1.5,0,d,w*scale);c.lineTo(0,2);c.fill()
   }
   c.restore()
  }
  switch(name){
   case 'Tia chocolate':
   case 'Evil Ray':{
    const candy=name==='Tia chocolate'
    for(let side=candy?0:-1;side<=1;side+=2){
     const points:number[]=[]
     for(let i=0;i<=44;i++){
      const k=i/44
      const amp=candy?sin(t*.027+32*k)*9:side*(15+5*cos(k*30+t*.02))
      points.push(a+vx*k*u,b+vy*k*u+amp*sin(PI*k)*u)
     }
     line(color,candy?6:4,...points);line(candy?'#fff489':'#351454',2,...points)
    }
    if(candy)for(let j=0;j<6;j++){
     const k=(t*.002+j/6)%1
     glow(a+vx*k*u,b+vy*k*u+sin(k*29)*9*u,4,'#ffbf43')
    }
    glow(X,Y,8);break
   }
   case 'Angry Explosion':
    for(let i=0;i<3;i++){
     const r=(1-(1-u)**3)*(55+i*19)
     c.save();c.globalAlpha*=.34;c.fillStyle=i===1?'#ffcd55':color
     c.beginPath();c.arc(0,-45,r,0,tau);c.fill();c.restore()
     ring(0,-45,r,1,0,'#fff',3)
    }
    for(let j=0;j<12;j++){
     const k=j/11
     glow(a+vx*u*k,b+vy*u*k-48*Math.abs(sin(k*PI*3))*u,4+9*k,'#ff9b24')
    }
    break
   case 'Tà khí liên hoàn':
   case 'Super Ghost Barrage':
   case 'Blaster Shell':{
    const ghosts=name==='Super Ghost Barrage',shell=name==='Blaster Shell'
    const count=ghosts?4:shell?3:7
    for(let i=0;i<count;i++){
     const delay=i*.06,k=clamp((u-delay)/(1-delay))
     if(!k)continue
     const z=i-(count-1)/2
     const px=a+vx*k,py=b+vy*k+sin(PI*k)*(shell?z*37:ghosts?z*30+15*sin(7*k+i):z*12+18*sin(k*11+i))
     if(ghosts)ghost(px,py,12)
     else{
      line(shell?'#d5fa35':color,shell?6:3,px-23*k,py+z*5,px,py)
      glow(px,py,shell?11:7,shell?color:'#7627ad')
     }
    }
    break
   }
   case 'Evil Buster':
    glow(X,Y,23,'#55088d');glow(X,Y,14,'#26063c')
    for(let j=0;j<3;j++)ring(X,Y,29,.32,t*.012+j*PI/3,'#e183ff',3)
    break
   case 'Human Extinction Attack':
   case 'Blaster Meteor':{
    const meteor=name==='Blaster Meteor'
    for(let i=0;i<9;i++){
     const k=clamp((u-i*.026)/(1-i*.026))
     const scatter=sin(i*9)*105
     const point=(v:number):Point=>meteor?
      [a+vx*v+scatter*sin(v*PI),b+vy*v-(41+i*9)*sin(v*PI)]:
      [a+vx*ease(v)+scatter*sin(v*PI)*.46,b+vy*v-(88+cos(i*7)*32)*sin(v*PI)]
     const p=point(k)
     if(k>0){line(color,meteor?5:2,...point(Math.max(0,k-.075)),...p);glow(...p,meteor?9:5)}
    }
    break
   }
   case 'Ill Flash':
    beam(12)
    for(let i=0;i<8;i++)line('#fff8a8',3,X,Y,X+cos(i*PI/4)*27,Y+sin(i*PI/4)*27)
    break
   case 'Galactic Donut':
    for(let i=0;i<3;i++){
     const k=clamp((u-i*.08)/(1-i*.08))
     ring(a+vx*k,b+vy*k+(i-1)*k*14,10+k*29,.29,(1-k)*PI*1.5,color,6)
     ring(a+vx*k,b+vy*k+(i-1)*k*14,10+k*29,.29,(1-k)*PI*1.5,'white',2)
    }
    break
   case 'Victory Cannon':cone(16,'#ff921c');ring(X,Y,22,.38,angle+PI/2,'#ffe524',4);break
   case 'Kamehameha':
    beam(29*.85)
    for(let i=0;i<3;i++){
     const k=(i/3+t*.0016)%1
     ring(a+vx*u*k,b+vy*u*k,14+4*k,.32,angle+PI/2,'#ffacfa',2)
    }
    break
   case 'Super Kamehameha':beam(29*.85);break
   case 'Super Ghost Bomb':
    ghost(X,Y-28*sin(PI*u),28)
    for(let i=-1;i<=1;i+=2)ghost(X-20*sin(PI*u),Y+45*i*sin(PI*u),9)
    break
   case 'Vanishing Ball':{
    const k=ease(u),px=a+vx*k,py=b+vy*k-51*sin(PI*k)
    for(let i=1;i<5;i++)glow(px-i*9*k,py+i*4,12-i*2)
    glow(px,py,16);ring(px,py,21,.6,t*.016)
    break
   }
   case 'Planet Burst':
   case 'Gigantic Catastrophe':{
    const planet=name==='Planet Burst',r=planet?38:32
    const y=Y-13*sin(PI*u)
    glow(X,y,r,planet?'#fe2842':'#53df16')
    for(let i=0;i<9;i++){
     const q=i*tau/9+t*.009
     if(planet)line('#f95509',4,X+r*cos(q),y+r*sin(q),X+(r+14)*cos(q+.11),y+(r+14)*sin(q+.11))
     else glow(X+cos(q)*r*1.4,y+sin(q)*r*1.4,6,'#caff25')
    }
    ring(X,y,r+3,1,0,planet?'#ff9829':color,3)
    break
   }
   case 'Eraser Cannon':
    beam(21)
    for(let i=0;i<5;i++){const k=(i/5+t*.002)%1;ring(a+vx*u*k,b+vy*u*k,16,.35,angle+PI/2,'#deff52',3)}
    break
   case 'Rage Blast':
    for(let i=0;i<5;i++){
     const k=clamp((u-i*.09)/(1-i*.09))
     if(!k)continue
     const px=a+vx*k,py=b+vy*k
     line('#fea411',7,px-20*k,py,px,py)
     glow(px,py,7+5*k,'#ffd318')
    }
    break
   case 'Wrathful Roar':
    for(let i=0;i<5;i++){
     const k=clamp((u-i*.09)/(1-i*.09))
     if(k)ring(a+vx*k,b+vy*k,9+50*k,.25,angle+PI/2,i%2?color:'#ffc42b',4)
    }
    break
   case 'Gigantic Roar':
    cone(24+4*sin(t*.03),color)
    for(let i=-1;i<=1;i+=2)line('#e2ff50',3,a,b,X,Y+i*30*u)
    break
   case 'Omega Blaster':
    for(let i=1;i<=6;i++){
     const k=u*(1-i*.078)
     glow(a+vx*k,b+vy*k,29-i*4,i%2?'#c8ff45':color)
    }
    glow(X,Y,30)
    ring(X,Y,33,1,0,'#a0dd19',3)
    for(let i=0;i<10;i++){
     const q=i*tau/10+t*.014
     line(color,3,X+cos(q)*33,Y+sin(q)*33,X+cos(q+.28)*43,Y+sin(q+.28)*43)
    }
    break
  }
 }
}
