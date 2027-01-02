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
 [[180,630,1300],[310,840,1550],[610,1210,1990]],
 [[240,500,990],[410,930,1460],[610,1210,1990]]
]
export const conanEnd=(row:number,slot:number)=>timing[row][slot][2]
const X=154,Y=300
export const beltReady=210
// Local coordinates relative to the planted foot. The ball stays in the
// dispenser while aiming, then bounces into the extended shoe in frame 13.
export function kickPath(t:number,p:Point){
 const start=t<0?0:t
 if(start<beltReady){
  const z=ease(start/beltReady)
  return [X+4+19*z,Y-68-4*z,13*z]
 }
 if(t<440){
  const z=(t-beltReady)/(440-beltReady)
  return [X+23+33*z,Y-72+59*z*z,13]
 }
 if(t<610){
  const z=(t-440)/170
  return [X+56+40*z,Y-13-66*z*(2-z),13]
 }
 const z=clamp((t-610)/600)
 const height=Math.min(44,Math.hypot(p.x-X-96,p.y-Y+79)*.17)
 return [mix(X+96,p.x,z),mix(Y-79,p.y,z)-4*z*(1-z)*height,13]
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
  const s=adult?220:184
  g.drawImage(imgs[+adult],i%4*192,Math.floor(i/4)*192,192,192,x-s/2,y-s*188/192,s,s)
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
     dot(tx,ty,13-j,'#ff913a7d')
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
  }else if(form===2&&i===1){
   body(t<l*.38?8:t<l?9:u<.49?10:v<.28?11:v<.55?8:0,X,Y,true)
   function path(z:number){return [mix(X+27+ease((q-.65)/.35)*55,p.x,z),mix(Y-14-61*ease((q-.65)/.35),p.y,z)-4*z*(1-z)*92]}
   if(t<h){
    if(u>0)for(let j=1;j<=9;j++){let [x,y]=path(clamp(u-j*.022));dot(x,y,13-j,'#398ce36e')}
    const [x,y]=path(u);ball(x,y,13*ease(q*4),clock*.016)
   }
  }else if(form===1){
   if(i<2){
    let z=u<1?ease(u):1-back
    let dx=Math.max(0,p.x-X-79)*z,dy=i===1?clamp(Y-p.y-27,65,125)*Math.sin((u+back)*PI*.5):0
    let x=X+dx,y=Y-dy
    offsetX=dx;offsetY=-dy
    for(let j=0;j<4;j++)line(x-60,y-12-j*6,x-64-82*Math.sin(z*PI),y-12-j*6,'#55bce8',2)
    rider(t<l?9:v>.15?11:i?7:10,x,y,i?-.26*Math.sin((u+back)*PI):0,dx)
   }else{
    rider(t<l?9:u<1?10:8,X,Y,0,clock*.1)
    if(t<h){
     const x=mix(X,p.x,u),y=mix(Y-15,p.y,u)
     for(let j=0;j<3;j++){
      let bx=x,by=y
      for(let n=1;n<=8;n++){
       let nx=x-n*9,ny=y+Math.sin(n*9+clock*.034+j)*9
       line(bx,by,nx,ny,j===1?'white':'#199adf',2);bx=nx;by=ny
      }}
     dot(x,y,11*q,'#38cfff');dot(x,y,7*q,'#fff')
    }
   }
  }else{
   body(q<.68?4:q<1?5:v<.65?6:7,X,Y,true)
   if(i===2){
    for(let j=0;j<5;j++){
     let z=j*PI*.4+clock*.0015
     let x=mix(X+Math.cos(z)*88,p.x,u),y=mix(Y-120+Math.sin(z)*79,p.y,u)
     if(t<h){dot(x,y,8*q,'#145894');dot(x,y,4*q,'#fff');line(x,y,X+71,Y-156,'#5c9ed289',1.4)}
    }
   }
   if(t>=l&&v<.4){
    const x=mix(X+79,p.x,u),y=mix(Y-157,p.y,u)
    line(X+79,Y-157,x,y,'#3587d6',i?7:3);line(X+79,Y-157,x,y,'#fff',2)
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
 if(morph>=0){
  // Going between skateboard and Shinichi passes through the base pose.
  const viaBase=from*to===2
  const second=viaBase&&morph>=.5
  transform({from:second?0:from,to:viaBase&&!second?0:to,t:viaBase?morph*2-Number(second):morph,end:1})
 }else if(shot&&shot.age<conanEnd(form,shot.slot)){
  const mark={x:X+(shot.target.x-pos.x)*dir/scale,y:Y+(shot.target.y-pos.y)/scale}
  attack({t:shot.age,slot:shot.slot,mark})
 }else if(form===1){
  const d=o.frame>=4&&o.frame<=7?(o.distance??0)*184:0
  rider(o.frame===31?9:d?10:8,X,Y,0,d)
 }else{
  const moving=o.distance!==undefined&&o.frame>=4&&o.frame<=7
  const phase=(o.distance??0)*PI*2
  const lift=moving?Math.abs(Math.sin(phase))*12:0
  const adult=form===2
  const pose=o.frame===31?(adult?13:15):moving?(adult?(lift>6?9:8):(lift>6?12:7)):adult&&clock%3400>2300?4:0
  body(pose,X,Y-lift,adult)
 }
 g.restore()
 return {frame,x:pos.x+offsetX*scale*dir,y:pos.y+offsetY*scale}
}
