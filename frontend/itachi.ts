type Point={x:number;y:number}
type Shot={age:number;slot:number;target:Point;clash?:boolean;landed?:boolean}
// Launch, impact, recovery and reticle radius in the original LAP coordinates.
const moves=[
 [[180,480,760,30],[390,860,1280,48],[610,1210,1670,38]],
 [[210,530,930,33],[360,790,1330,44],[610,1210,1990,56]],
 [[300,580,990,36],[440,940,1400,48],[610,1210,1990,42]]
]
export const itachiTiming=(row:number,slot:number)=>moves[row][slot]
export function itachi(g:CanvasRenderingContext2D,images:HTMLImageElement[],form:number,pos:Point,dir:number,size:number,time:number,pose:number,shot?:Shot,morph=-1,melee=false,from=form,to=form,distance=0){
const [base,run,art]=images
const timing=itachiTiming(form,shot?.slot??0)
const landed=shot?.landed
function circle(x:number,y:number,r:number,color:string,stroke=0){g.beginPath();g.arc(x,y,r,0,7);if(stroke){g.lineWidth=stroke;g.strokeStyle=color;g.stroke()}else{g.fillStyle=color;g.fill()}}
function sprite(id:number,x:number,y:number,left=false){
 let sheet=id>=36?run:base,i=id%36
 g.save();g.translate(x,y);if(left)g.scale(-1,1)
 g.drawImage(sheet,i%6*160,Math.floor(i/6)*160,160,160,-80,-155,160,160);g.restore()
}
function flames(x:number,y:number,r:number,black=false){
 g.save();g.translate(x,y);g.scale(r,r)
 for(let i=0;i<11;i++){
 let u=Math.sin(i*17)*.74,h=.65+.37*Math.sin(i*41+time*.018)
 g.fillStyle=(black?['#a02a4a','#110f1d','#302036']:['#dc3921','#ff8d22','#fff2a1'])[i<4?0:i<9?1:2]
 g.beginPath();g.moveTo(u-.32,0);g.bezierCurveTo(u-.5,-h,u+.2,-h,u-.16,-2*h);g.bezierCurveTo(u+.68,-h,u+.4,.3,u-.32,0);g.fill()
 }g.restore()
}
const unit=(v:number)=>Math.max(0,Math.min(1,v))
function ease(v:number){v=unit(v);return v*v*(3-2*v)}
function part(i:number,x:number,y:number,w:number,angle=0,alpha=1,anchor=.5){
 g.save();g.globalAlpha*=unit(alpha);g.translate(x,y);g.rotate(angle)
 g.drawImage(art,i%3*384,Math.floor(i/3)*384,384,384,-w/2,-w*anchor,w,w)
 g.restore()
}
function line(x:number,y:number,u:number,v:number,col:string,width:number){
 g.strokeStyle=col;g.lineWidth=width;g.lineCap='round'
 g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()
}
function flock(x:number,y:number,r:number,n:number,alpha:number,front=0){
 for(let i=0;i<n;i++){
 let z=i*6.283/n+time*.005,s=Math.sin(z)
 if(front===1&&s<0||front===-1&&s>=0)continue
 let dx=x+Math.cos(z)*r,dy=y+Math.sin(z*2)*r*.63
 g.save();g.translate(dx,dy);if(s>0)g.scale(-1,1)
 part(5,0,0,32+9*s,.25*Math.cos(z*2),alpha);g.restore()
 }
}
function armor(x:number,y:number,p:number,k:string,t:number,m:Point|null){
 if(!p)return
 const bob=Math.sin(time*.004)*2
 const by=y-122+bob
 const guard=k==='star'?ease(t/230)*(1-ease((t-580)/310)):0
 const swing=k==='black'?ease((t-610)/390)*(1-ease((t-1340)/480)):0
 const tx=x-55+102*swing,ty=by+12-28*swing
 const sx=x+63+12*guard,sy=by+24-5*guard
 g.save();g.globalAlpha*=unit(p*4)
 if(p<.75){
  for(let j=0;j<5;j++){
   let r=ease((p-j*.05)*6)
   g.strokeStyle='#ff8033';g.lineWidth=5;g.beginPath()
   g.ellipse(x,by+65-j*19,56,21,0,-1.57,-1.57+6.28*r);g.stroke()
  }
 }
 let body=ease((p-.21)/.44),arms=ease((p-.54)/.42)
 part(0,x,by+29*(1-body),222,0,body)
 if(arms){
 g.save();g.globalAlpha*=arms
 for(let [u,v,sign] of [[tx,ty,-1],[sx,sy,1]]){
 let ax=x+sign*63,ay=by-3
 for(let [col,w] of [['#ffbc54',26],['#a92813',23],['#ec571d',14]] as const){
 line(ax,ay,ax,ay+30,col,w);line(ax,ay+30,u,v,col,w)
 }}
 part(2,sx,sy,99+32*guard,.06*Math.sin(time*.003)+guard*.36)
 let angle=m?Math.atan2(m.y-ty,m.x-tx)+Math.PI/2:0
 let rot=-.36+.06*Math.sin(time*.004)
 if(k==='black')rot-=.13*ease(t/610)
 rot+=(angle-rot)*swing
 if(k==='black'&&m&&t>=920&&t<1480){
 let reach=ease((t-920)/290)*(1-ease((t-1270)/210))
 let ex=tx+(m.x-tx)*reach,ey=ty+(m.y-ty)*reach
 const len=Math.hypot(ex-tx,ey-ty)
 if(len>75){
 g.save();g.translate(tx,ty);g.rotate(Math.atan2(ey-ty,ex-tx))
 g.beginPath();g.moveTo(65,-6);g.lineTo(len-26,-8);g.lineTo(len,0);g.lineTo(len-26,8);g.lineTo(65,6);g.closePath()
 g.strokeStyle='#b93a0e';g.lineWidth=2;g.stroke()
 const grad=g.createLinearGradient(0,-8,0,8)
 ;['#ff6019','#ffd34a','#fffccc','#ffa319','#e64e04'].forEach((c,i)=>grad.addColorStop(i/4,c))
 g.fillStyle=grad;g.fill()
 for(let j=80;j<len-40;j+=31)line(j,3,j+19,-3,'#fff9bf',1.6)
 g.restore()
 }
 }
 part(1,tx,ty,157,rot,1,.60)
 g.restore()
 }
 g.restore()
}

function skillFX(k:string,t:number,m:Point,x:number,y:number){
 
 let [l,c,e,r]=timing,p=m,u=unit((t-l)/(c-l)),fade=unit((e-t)/220)
 if(k==='black'&&t<c&&!shot?.clash){
 circle(p.x,p.y,r*.65+Math.sin(t*.01)*2,form===2?'#ff7921':'#b51e40',2)
 circle(p.x,p.y,4,'#fff6cd')
 }
 if(!form&&k==='black'){
 if(t<c){
 let dx=x+(p.x-x)*u,dy=y-71+(p.y-y+71)*u-53*Math.sin(u*Math.PI)
 flock(dx,dy,48-28*u,8,ease(t/300))
 if(t>=l){g.save();g.globalAlpha=.86;sprite(36+Math.floor(t/20)%24,dx,dy+67);g.restore()}
 }else flock(p.x,p.y,28+(t-c)*.19,9,fade)
 }
 if(form===1){
 if(k==='star'){
 flock(x+28+(p.x-x-28)*u,y-105+(p.y-y+105)*u,24+14*Math.sin(u*3.14),6,fade)
 }else if(k==='fire'){
 if(t<c){circle(p.x,p.y,26,'#b00d36',2);circle(p.x,p.y,17+6*Math.sin(t*.01),'#401429',3);flames(p.x,p.y+9,10*ease(t/c),true)}
 else flames(p.x,p.y+22,42*fade,true)
 }else{
 flock(p.x,p.y,85-58*u,10,fade*ease(t/610))
 if(t>=c){
 for(let j=0;j<6;j++){let v=j*1.047+t*.003
 line(p.x+Math.cos(v)*70,p.y+Math.sin(v)*70,p.x,p.y,'#eb4266',2*fade)}
 }
 }
 }
 if(form===2){
 if(k==='star'&&t>=l&&t<c){
 const z=u
 circle(x+75+(p.x-x-75)*z,y-103+(p.y-y+103)*z,10,'#ff6817')
 circle(x+75+(p.x-x-75)*z,y-103+(p.y-y+103)*z,5,'#fffacc')
 }
 if(k==='fire'&&t<c){
 let dx=x+45+(p.x-x-45)*u,dy=y-156+(p.y-y+156)*u
 for(let i=0;i<3;i++){
 let angle=i*2.094+t*.008,rad=28*(1-u)
 g.save();g.translate(dx+Math.cos(angle)*rad,dy+Math.sin(angle)*rad);g.rotate(angle)
 circle(0,0,10,'#f97012');circle(0,0,6,'#ffe675');circle(0,0,3,'#ac2811')
 g.fillStyle='#ff9c21';g.beginPath();g.moveTo(9,0);g.quadraticCurveTo(14,12,-7,16);g.lineTo(0,8);g.fill();g.restore()
 }}
 if(k==='black'&&landed){
 let z=ease((t-c)/630)
 circle(p.x+(x-56-p.x)*z,p.y+(y-75-p.y)*z-62*Math.sin(z*3.14),15*(1-z),'#fff4a6')
 }
 }
}


const x=0,y=0,scale=size/160
const m=shot?{x:(shot.target.x-pos.x)*dir/scale,y:(shot.target.y-pos.y)/scale}:null
const k=shot&&shot.age>=0?['star','fire','black'][shot.slot]:'idle'
const t=Math.max(0,shot?.age??0)
let id=pose
const moving=!melee&&pose>=6&&pose<=11
if(moving)id=36+Math.floor(distance?distance*160/6.5:time/20)%24
if(pose===17)id=30
if(melee&&pose===14)id=16
if(k==='star')id=t<90?2:t<180?20:t<350?21:t<590?22:23
if(k==='fire')id=t<190?18:t<890?19:23
if(k==='black')id=t<220?18:t<610?19:t<1410?22:23
g.save()
g.translate(pos.x,pos.y);g.scale(dir*scale,scale)
const changing=morph>=0,progress=ease(morph),fog=changing?Math.sin(Math.PI*progress):0
const power=changing?(from===2?1-progress:0)+(to===2?progress:0):form===2?1:0
if(power)armor(x,y,power,k,t,m)
if(changing)id=morph<.2?3:morph<.5?18:19
if(form===1||fog)flock(x,y-83,74+fog*16,changing?14:4,changing?fog:1,-1)
if(form&&pose===0&&!melee&&(!changing||morph>.65||morph<.16)&&!(form===2&&k==='black'&&t<610)){
 part(form+2,form===1?-11:0,-74,155)
}else sprite(id,x,y)
if(fog)flock(x,y-75,56,16,fog,1)
if(m&&shot&&shot.age>=0&&t<timing[2]){
 if(form===1&&k==='black'&&!shot.clash){
  g.save();g.globalAlpha=ease(t/610)*(1-ease((t-1460)/500))*.76
  circle(m.x,m.y-45,64,'#8c142b');circle(m.x,m.y-45,52,'#ef4554')
  g.restore()
 }
 skillFX(k,t,m,x,y)
 if(!form&&(k==='star'||k==='fire')&&m){
 let [l,c]=timing,u=(t-l)/(c-l),f=k==='fire'
 let sx=x+(f?17:58),sy=y-(f?102:90)
 if(u>=0&&u<1){g.save();g.translate(sx+(m.x-sx)*u,sy+(m.y-sy)*u-(f?0:65*u*(1-u)))
 if(f){g.rotate(Math.atan2(m.y-sy,m.x-sx)-Math.PI/2);flames(0,0,22);circle(0,0,15,'#ff6c1a');circle(0,0,9,'#ffde72')}
 else{g.rotate(t*.03);g.fillStyle='#1b1c2a';for(let j=0;j<4;j++){g.rotate(Math.PI/2);g.beginPath();g.moveTo(-5,0);g.lineTo(3,-15);g.lineTo(5,3);g.fill()}circle(0,0,3,'#bbc3cd')}g.restore()}
 if(f&&t>=c&&t<c+270)flames(m.x,m.y+20,33*(1-(t-c)/270))
 }

}
g.restore()
return {frame:id,...pos}
}
