import type {Params} from './fighter-art'
type Point={x:number;y:number}
type Paint=string|CanvasGradient|null
export const kidMorph=1500
// Release, contact and recovery in milliseconds, by form and input.
const timing=[
 [[230,560,910],[360,850,1290],[610,1210,1990]],
 [[190,610,960],[300,840,1420],[610,1340,2040]]
]
export const kidContact=(row:number,slot:number)=>timing[row][slot][1]
export const kidEnd=(row:number,slot:number)=>timing[row][slot][2]
const PI=Math.PI,tau=2*PI,{sin,cos}=Math
const clamp=(x:number,a=0,b=1)=>Math.max(a,Math.min(x,b))
const ease=(x:number)=>(x=clamp(x),x*x*(3-2*x))
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
const ink='#111839',cyan='#82efff',gold='#ffdf83'

// Use atlas coordinates for the actor, wings and all projectiles. The stage
// receives the visible anchor so the grip follows the pilot during a dive.
export function paintKid(c:CanvasRenderingContext2D,o:Params&{to?:number}){
 const {pos,dir,time:clock,row:form,shot,morph=-1}=o
 const img=o.art[0],scale=o.size/184
 const W=(o.width??640)/scale
 const x=pos.x/scale,F=pos.y/scale
 const reduced=clock===0
 let frame=0,visible={x:pos.x,y:pos.y}
 function path(s:string,fill:Paint,stroke:string|null=ink,width=2){
  const p=new Path2D(s)
  if(fill){c.fillStyle=fill;c.fill(p)}
  if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke(p)}
 }
 function line(a:number,b:number,x:number,y:number,color:string,w=2){
  c.beginPath();c.moveTo(a,b);c.lineTo(x,y);c.strokeStyle=color;c.lineWidth=w;c.stroke()
 }
 function oval(x:number,y:number,r:number,h:number,color:Paint,stroke?:string,w=2){
  c.beginPath();c.ellipse(x,y,r,h,0,0,tau)
  if(color){c.fillStyle=color;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}
 }
 function star(x:number,y:number,r:number,col:string){
  c.save();c.translate(x,y);c.scale(r,r);path('M0 -1 Q.08 -.08 .77 0 Q.08 .08 0 1 Q-.08 .08 -.77 0 Q-.08 -.08 0 -1',col,null);c.restore()
 }
 function glow(x:number,y:number,r:number,color:string){
  const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');oval(x,y,r,r,g)
 }
 function cape(time:number,run:boolean){
  if(reduced)time=0
  const w=sin(time*.006)*9+(run?26:0),s=sin(time*.009)*8
  c.save();c.translate(-4,-81);c.scale(1,.74)
  path(`M4 0 Q-30 25 -70 ${16-w} Q-123 ${-9-w} -140 ${48-w} Q-118 ${30-w} -113 ${66-w} Q-111 ${106-w} -76 ${103-w} C-74 ${71-w} -33 ${124+s-w} -9 63 L11 12Z`,'#fbfaff')
  path(`M1 2 Q-46 ${50-w} -88 ${26-w} Q-121 ${17-w} -139 ${47-w} Q-111 ${23-w} -112 ${70-w} Q-88 ${46-w} -62 ${47-w} Q-23 44 1 2`,'#9c9bd9',null)
  path(`M0 6 Q-12 59 -66 ${68-w} Q-83 ${71-w} -77 ${102-w} Q-71 ${84-w} -39 ${90-w} Q-15 ${84-w} 0 43Z`,'#b2b5ee',null)
  path(`M-1 7 Q-38 ${50-w} -100 ${44-w} Q-56 ${54-w} -1 7`,'#636fb1',null)
  c.restore()
 }
 function wings(k:number,bank:number){
  c.save();c.translate(-9,-111);c.rotate(bank);c.scale(k,.68+.32*k)
  path('M-169 13 L-22 -85 Q-16 -89 -9 -86 L154 -20 L41 -9 L-6 24 L-54 3Z','#fafbff',ink,3)
  path('M-167 12 L-19 -83 L-53 2Z M-12 -84 L149 -21 L40 -10Z','#b4c2ed',null)
  path('M-166 12 L-20 -85 L151 -20 L-17 -71Z','#4165cd',ink,1)
  line(-18,-82,-5,21,'#526391',3);line(-90,-34,1,64,'#a4c9ff',2);line(73,-46,46,66,'#a4c9ff',2)
  c.restore()
 }
 function kid(i:number,X:number,Y:number,d=dir,k=0,angle=0,alpha=1){
  frame=i;visible={x:X*scale,y:Y*scale}
  c.save();c.globalAlpha*=alpha;c.translate(X,Y);c.scale(d,1);c.rotate(angle)
  if(k<1){c.save();c.scale(1-k,1-k);cape(clock,i>=4&&i<=7);c.restore()}
  if(k>0)wings(k,.055*sin(clock*.004))
  c.drawImage(img,i%4*192,(i>>2)*192,192,192,-96,-188,192,192)
  c.restore()
 }
 function card(X:number,Y:number,a:number,size=1,blue=false){
  c.save();c.translate(X,Y);c.rotate(a);c.scale(size,size)
  path('M-11 -16H11V16H-11Z','#fff',ink,1.7)
  path('M0 7C-17 -4 -5 -12 0 -5C5 -12 17 -4 0 7Z',blue?'#2d66e2':'#df1647',null)
  c.restore()
 }
 function burst(X:number,Y:number,t:number,col:string){
  if(t<0||t>=1)return
  c.save();c.globalAlpha=1-t
  oval(X,Y,9+65*t,9+65*t,null,col,3)
  for(let j=0;j<10;j++)star(X+cos(j*tau/10)*(20+t*74),Y+sin(j*tau/10)*(20+t*74),8,col)
  c.restore()
 }
 function attack(i:number,p:Point,t:number){
  const d=dir
  const [l,h,end]=timing[form][i]
  const u=clamp((t-l)/(h-l)),v=clamp((t-h)/(end-h)),q=clamp(t/l)
  const col=form?cyan:gold
  const dive=form&&i===1
  let X=x,Y=y,angle=0
  if(dive){
   const go=t<h?ease(u):1-ease(v)
   X=mix(x,clamp(p.x-d*62,186,W-186),go);Y=mix(y,clamp(p.y+84,270,F),go)-34*sin(PI*go)
   angle=.34*sin(PI*go)
   if(!reduced&&t>=l)for(let j=1;j<=4;j++)kid(15,mix(X,x,j*.08),mix(Y,y,j*.08),d,1,angle,.1)
  }
  if(!reduced&&!form&&i===1)for(const side of [-1,1])kid(t<l?8:9,x+d*side*51,y-43,d,0,0,.48*sin(PI*clamp(t/end)))
  const pose=form?(t<l||v>.38?14:15):v>.6?1:i===2?(t<l?10:11):(t<l?8:9)
  kid(pose,X,Y,d,form,angle)
  if(t<l){
   const ax=x+d*(form?39:i===2?49:-63),ay=y-(form?43:i===2?77:96)
   glow(ax,ay,15+q*26,col+'c9')
   for(let j=0;j<5;j++)star(ax+cos(clock*.007+j*tau/5)*q*30,ay+sin(clock*.007+j*tau/5)*q*30,5,'white')
  }else if(t<h&&!dive){
   const count=form?(i===2?7:2):i===1?3:1
   for(let j=0;j<count;j++){
    const n=j-(count-1)/2
    const sx=x+d*(form?72:i===2?85:76)+(i===1?n*51:0),sy=y-(form?86:i===2?82:85)-(i===1&&n?43:0)
    function at(z:number){
     const bow=sin(PI*z)
     if(form&&i===2){
      const r=ease(z/.47),fall=ease((z-.47)/.53)
      return [mix(mix(sx,clamp(p.x,146,W-146)+n*40,r),p.x,fall),mix(mix(sy,Math.max(40,Math.min(sy,p.y)-190)+Math.abs(n)*12,r),p.y,fall)]
     }
     return [mix(sx,p.x,z),mix(sy,p.y,z)+bow*(form?n*166:i===1?n*92:-34)]
    }
    const [tx,ty]=at(u)
    for(let b=1;b<=6;b++){
     const [a,bY]=at(clamp(u-b*.02))
     line(a,bY,tx,ty,col+'57',(7-b)*(i===2?2:1))
    }
    glow(tx,ty,i===2?39:20,col+'aa')
    card(tx,ty,u*PI*4+n,i===2&&!form?1.55:.88,j%2===1)
   }
  }
  if(dive&&t>=l&&t<=h){
   const z=clamp((u-.72)/.28)
   const ax=X+d*72,ay=Y-86
   line(ax,ay,mix(ax,p.x,z),mix(ay,p.y,z),cyan,4)
   star(mix(ax,p.x,z),mix(ay,p.y,z),14,'#fff')
  }
  if(t>=h)burst(p.x,p.y,v*1.4,col)
 }
 c.save()
 c.scale(scale,scale)
 c.lineJoin=c.lineCap='round'
 const y=form?Math.max(205,F-116+102*(o.duelClose??0)):F
 if(morph>=0){
  const v=o.to===0?1-morph:morph,k=ease((v-.29)/.45)
  const height=ease((v-.18)/.52)*116+sin(PI*clamp((v-.18)/.65))*41
  kid(v<.09?1:v<.22?2:v<.54?3:14,x,F-height,dir,k)
  const fade=sin(v*PI)
  for(let j=0;j<8;j++){
   const z=v*6+j*tau/8
   card(x+cos(z)*144*fade,F-height-80+sin(z)*78*fade,z,.75*fade,!!(j%2))
  }
  burst(x,F-height-85,(v-.46)*3,cyan)
 }else if(shot&&shot.age<kidEnd(form,shot.slot)){
  attack(shot.slot,{x:shot.target.x/scale,y:shot.target.y/scale},shot.age)
 }else if(o.frame===30||o.frame===31||o.melee&&o.frame===28){
  kid(12,x,y,dir,form)
 }else if(o.melee&&(o.frame===13||o.frame===14)){
  kid(form?15:9,x,y,dir,form,form?.18:0)
  if(!form)card(x+dir*80,y-86,.55,.72)
 }else if(o.melee&&o.frame<4){
  kid(form?14:1,x,y,dir,form)
 }else if(o.frame===9||o.frame===27){
  kid(form?15:o.frame===9?3:11,x,y,dir,form)
 }else if(o.distance!==undefined&&o.frame>=4&&o.frame<=7){
  const dist=o.distance*184
  kid(form?15:4+Math.floor(dist/24)%4,x,y-(form?11*sin(dist*.02):6*Math.abs(sin(dist*PI/48))),dir,form)
 }else{
  kid(form?14:0,x,y-(form&&!reduced?7*sin(clock*.003):0),dir,form)
  if(!form&&!reduced)star(x+dir*7,y-106,Math.max(0,9*sin(clock*.0035)-3),'#fff')
 }
 c.restore()
 return {frame,...visible}
}
