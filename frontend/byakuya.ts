import type {Params} from './fighter-art'

type C=CanvasRenderingContext2D
const {sin,cos,PI}=Math
const tau=2*PI
const unit=(x:number)=>Math.max(0,Math.min(1,x))
function smooth(x:number){
 const t=unit(x)
 return t*t*(3-2*t)
}
const pink='#ff72bd',ice='#8ddaff',ink='#211c42'
export const byakuyaMorph=(from:number,to:number)=>from===1&&to===2?2350:1100

// All phases use normalized time so the preview and the live stage agree.
export function bankaiPhase(t:number){
 const drop=unit((t-.25)/.23)
 return {gather:smooth(t/.21),drop:drop*drop,rise:smooth((t-.49)/.24),
  scatter:smooth((t-.74)/.22),open:t>=.25}
}

// Local coordinates are relative to the ankle line. The atlas has four rows
// of four 256px cells. Preserve the planted foot across the passing poses.
const baseline=[190,190,190,190,181,186,180,186,182,182,185,185,187,158,182,182]
export function paintByakuya(c:C,o:Params&{from?:number;to?:number}){
 const {pos,time,shot,dir,row,morph=-1,from=row,to=row}=o
 const scale=o.size/190
 const t=time*.001
 const changing=morph>=0,bankai=changing&&from===1&&to===2
 const phase=bankaiPhase(morph)
 const move=o.distance!==undefined&&o.frame>=4&&o.frame<=9
 const age=shot?.age??-1,slot=shot?.slot??0
 const cast=!!shot&&!changing
 const charge=unit(age/610),travel=unit((age-610)/600),fade=1-smooth((age-1210)/680)
 const power=cast?charge*fade:0
 const wing=changing?(from===3?1-smooth(morph):to===3?smooth((morph-.3)/.7):0):row===3?1:0
 const moving=move&&!cast&&!changing
 let frame=0
 if(bankai)frame=morph<.09?1:phase.open?3:2
 else if(changing)frame=morph<.4?1:3
 else if(cast){
  const cut=(row===0||row===3)&&slot!==2
  frame=age>1670?0:cut?(age<610?8:9):row===3?11:age<400?1:10
 }else if(o.melee){
  if(o.frame===28)frame=14
  else if(o.frame===13||o.frame===14)frame=9
  else if(o.frame>=4&&o.frame<=7)frame=o.frame
  else frame=o.frame===1?8:0
 }else if(o.frame===30||o.frame===31)frame=o.frame===30?15:14
 else if(o.frame===27||o.frame===2)frame=10
 else if(o.frame===9&&!move)frame=14
 else if(row===3)frame=moving?13:12
 else if(moving)frame=4+Math.floor(o.distance!/.24)%4
 else if(row===1)frame=1
 else if(row===2)frame=3

 const aerial=!o.melee&&frame!==14&&frame!==15
 const lift=aerial&&time?wing*(21+5*sin(t*3)+(moving?45+19*sin(t*2):0)):0
 const tx=shot?(shot.target.x-pos.x)*dir/scale:0
 const ty=shot?(shot.target.y-pos.y)/scale+lift:0
 const dash=cast&&slot===1&&(row===0||row===3)&&age>=610?smooth(travel*2.4)*fade:0
 const dx=dash*Math.max(0,tx-65),dy=dash*(ty+70)
 c.save()
 c.translate(pos.x,pos.y-lift*scale)
 c.scale(dir*scale,scale)
 c.lineJoin='round';c.lineCap='round'
 function glow(x:number,y:number,r:number,color:string){
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,'white');g.addColorStop(.2,color);g.addColorStop(1,color+'00')
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
 }
 function line(x:number,y:number,X:number,Y:number,w:number,color:string){
  c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.strokeStyle=color;c.lineWidth=w;c.stroke()
 }
 function ring(x:number,y:number,r:number,h:number,color:string,w=2){
  c.beginPath();c.ellipse(x,y,r,h,0,0,tau);c.lineWidth=w;c.strokeStyle=color;c.stroke()
 }
 function petal(x:number,y:number,a:number,r:number,color=pink){
  c.save();c.translate(x,y);c.rotate(a);c.scale(r,r)
  c.beginPath();c.moveTo(-1,0);c.quadraticCurveTo(0,-.94,1,0);c.quadraticCurveTo(.1,.74,-1,0)
  c.fillStyle=color;c.fill();c.strokeStyle='#fff4fc';c.lineWidth=.13;c.stroke()
  c.restore()
 }
 // Blade extends along local positive Y, including when clipped by the floor.
 function sword(x:number,y:number,angle:number,len:number,w:number,light:string,hilt=true){
  c.save();c.translate(x,y);c.rotate(angle)
  if(len>0){
   const g=c.createLinearGradient(-w,0,w,0)
   g.addColorStop(0,ink);g.addColorStop(.28,light);g.addColorStop(.55,'white');g.addColorStop(.65,'#c7cbfd');g.addColorStop(1,'white')
   c.beginPath();c.moveTo(-w,0);c.lineTo(-w,len*.85);c.lineTo(w,len);c.lineTo(w,0);c.closePath()
   c.fillStyle=g;c.fill();c.lineWidth=1.3;c.strokeStyle=ink;c.stroke()
   line(w-1,1,w-1,len-3,1.6,light)
  }
  if(hilt){
   line(0,-24,0,-3,8,ink);line(0,-24,0,-3,5,'#217184')
   for(let i=0;i<4;i++)line(-2,-6-i*5,2,-9-i*5,1.4,'#edffff')
   line(-10,0,10,0,7,ink);line(-10,0,10,0,4,'#ffce6e')
  }
  c.restore()
 }
 function wings(){
  c.save();c.globalAlpha*=wing
  c.translate(0,-78)
  const spread=wing*(.93+.07*cos(t*5))
  for(const d of [-1,1]){
   c.save();c.scale(d*spread,wing);c.rotate(.09*sin(t*5))
   glow(82,-61,87,'#a1abff')
   for(let i=0;i<9;i++){
    const x=53+82*sin(.25+i*.27),y=-161+i*24
    c.beginPath();c.moveTo(0,0);c.bezierCurveTo(46,-8,109,y*.52,x,y)
    c.bezierCurveTo(x+24,y+61,58,14,0,0)
    const plume=c.createLinearGradient(12,0,x,y)
    plume.addColorStop(0,'#8d9fff');plume.addColorStop(.52,'#e1ebff');plume.addColorStop(1,'white')
    c.fillStyle=plume;c.fill()
    c.strokeStyle='#8ca3eb';c.lineWidth=1;c.stroke()
    c.beginPath();c.moveTo(20,0);c.quadraticCurveTo(83,y*.24,x,y)
    c.lineWidth=2.4;c.strokeStyle='white';c.stroke()
   }
   c.restore()
  }
  c.beginPath();c.arc(0,-35,116,PI*1.11,PI*1.89);c.strokeStyle='#c0daff';c.lineWidth=5;c.stroke()
  c.strokeStyle='white';c.lineWidth=2;c.stroke()
  c.restore()
 }
 function cloud(q:number,count:number){
  for(let i=0;i<count;i++){
   const a=t*(1+i%4*.16)+i*2.4
   const x=cos(a)*(84+14*sin(i)),y=-80+sin(a*2)*35+sin(a)*42
   petal(x*q+48*(1-q),y*q-78*(1-q),a+1,3+i%5)
  }
 }
 if((row===2&&!changing)||(bankai&&morph>.89)){
  c.save()
  if(bankai)c.globalAlpha*=smooth((morph-.89)/.11)
  for(const d of [-1,1])for(let i=0;i<3;i++)sword(d*(52+29*i),-9,PI+d*.09,205-i*26+4*sin(t*2+i),7,pink,false)
  c.restore()
 }
 if(bankai){
  const {rise,scatter,drop}=phase
  c.save();c.beginPath();c.rect(-400,-430,800,431);c.clip()
  if(drop>0&&scatter<1){
   c.save();c.globalAlpha*=1-scatter
   const radius=13+drop*48+rise*107
   glow(47,0,54*drop,pink)
   ring(35*(1-rise),0,radius,11+rise*6,'#ffb1e1',4)
   ring(35*(1-rise),0,radius*.83,8+rise*5,'white');c.restore()
  }
  for(const d of [-1,1])for(let i=0;i<4;i++){
   const x=d*(52+i*33),h=(261-i*25)*smooth((morph-.49-i*.02)/.18)
   if(h<=0)continue
   const split=smooth((morph-.74-i*.014)/.17)
   if(split<1)sword(x,3,PI,h*(1-split),12,pink,false)
   if(split<1)glow(x,-h*(1-split),20*(1-split),pink)
   for(let k=0;k<16*split;k++){
    const a=k*2.4+d*t*4+i
    petal(x*(1-split)+cos(a)*split*114,-h*(1-k/16)*(1-split)+(-94+sin(a)*81)*split,a,4+k%5)
   }
  }
  c.restore()
  if(scatter>0){c.save();c.globalAlpha*=scatter;cloud(1,28);c.restore()}
 }
 c.save();c.translate(dx,dy)
 if(wing>0)wings()
 if(moving&&wing>0)for(let i=0;i<14;i++){
  const a=(t*2+i*.13)%1
  petal(-60-a*122,-78+sin(i*8)*41,0,12*(1-a),ice)
 }
 const x0=frame===13?-114:frame===9?-122:-110
 c.drawImage(o.art[0],frame%4*256,Math.floor(frame/4)*256,256,256,x0,-baseline[frame],200,200)
 if(bankai){
  if(!phase.open||phase.drop<1){
   c.save();c.beginPath();c.rect(-180,-300,360,301);c.clip()
   const x=frame===1?10:48,y=(frame===1?-80:-88)+phase.drop*121
   sword(x,y,0,83*phase.gather,4,pink)
   if(phase.gather<1)cloud(1-phase.gather,28)
   c.restore()
  }
 }else if(changing){
  if(to===1&&morph<.4)sword(-1,-101,2.07,86*(1-smooth(morph/.51)),4,pink)
  c.save();c.globalAlpha*=sin(PI*morph);cloud(1,44);glow(0,-80,108,to===3?ice:pink);c.restore()
 }else if(frame<14){
  if(row===0||row===3){
   if(frame===0)sword(-30,-46,.7,62,4,ice)
   else if(frame===8)sword(-34,-60,1.4,75,4,ice)
   else if(frame===9)sword(53,-31,-1.2,88,4,ice)
   else if(frame===11)sword(14,-57,-1.08,111,5,ice)
   else if(frame===12)sword(-47,-72,.61,80,4,ice)
   else if(frame===13)sword(-56,-48,1.36,90,4,ice)
   else if(frame>=4&&frame<=7){
    const grip=[[ -37,-63],[-14,-60],[-35,-62],[51,-68]][frame-4]
    sword(grip[0],grip[1],frame===7?-1.3:1.37,66,4,ice)
   }
  }
  if(row===1&&frame===1){
   sword(-1,-101,2.07,26,4,pink)
   for(let i=0;i<18;i++){
    const u=(t*.68+i/18)%1
    petal(-24-59*sin(u*5),-113-92*sin(u*2.45),u*3,3+i%4)
   }
  }else if(row===1||row===2)cloud(1,row===2?26:12)
 }
 c.restore()
 if(cast&&power>0){
  const color=row===1||row===2?pink:ice
  const sx=frame===11?22:frame===8?-26:frame===1?9:59
  const sy=frame===11?-56:frame===8?-70:frame===1?-95:-104
  const angle=Math.atan2(ty-sy,tx-sx)
  c.save();c.globalAlpha*=fade
  if(age<610){
   glow(sx,sy,charge*(slot===2?53:27),color)
   for(let i=0;i<10;i++){
    const a=t*7+i*tau/10,r=(1-charge)*55+10
    petal(sx+cos(a)*r,sy+sin(a)*r,a,4,color)
   }
  }else{
   const X=sx+(tx-sx)*travel,Y=sy+(ty-sy)*travel
   const count=24+o.quality*14
   if(row===0&&slot===2){
    // Byakurai
    line(sx,sy,X,Y,12,'#86caff80')
    line(sx,sy,X,Y,4,'#f7ffff')
    let x=sx,y=sy
    for(let j=1;j<=14;j++){
     const a=j/14,z=sin(a*PI)*sin(t*42+j*7)*16
     const u=sx+(X-sx)*a-z*sin(angle),v=sy+(Y-sy)*a+z*cos(angle)
     line(x,y,u,v,2,ice);x=u;y=v
    }
   }else if(row===0||row===3){
    const ultimate=slot===2
    if(ultimate){
     glow(X,Y,89,ice)
     line(sx,sy,X,Y,34,'#9dcbff80');line(sx,sy,X,Y,13,'white')
     sword(X,Y,angle-PI*.5,66,10,ice,false)
    }
    const n=slot===1?(row===3?6:3):1
    for(let i=0;i<n;i++){
     const u=unit(travel*n-i)
     if(u===0)continue
     c.save()
     c.translate(slot===1?tx:X,slot===1?ty:Y)
     c.rotate(angle+(i%2?-1:1)*(1-u)*1.8+i*2.4)
     const r=(row===3?78:54)*(1+.25*u)
     c.beginPath();c.moveTo(-r*.65,-r);c.quadraticCurveTo(r,r*.12,-r*.65,r)
     c.quadraticCurveTo(r*.45,0,-r*.65,-r)
     c.fillStyle='white';c.fill();c.strokeStyle=ice;c.lineWidth=3;c.stroke()
     c.restore()
    }
   }else if(row===2&&slot===2){
    // Senkei collapses the surrounding swords onto the aim point.
    for(let i=0;i<12;i++){
     const a=i*tau/12+t*.6,r=126-118*smooth((travel-.5)*2)
     sword(tx+cos(a)*r,ty+sin(a)*r,a+PI/2,54*unit(travel*4),5,pink,false)
    }
   }else{
    for(let i=0;i<count;i++){
     const q=i/count,a=t*8+i*2.4
     let x=X,y=Y
     if(row===1&&slot===0){
      const u=unit(travel*1.5-q*.5)
      x=sx+(tx-sx)*u;y=sy+(ty-sy)*u+sin(u*PI)*(q-.5)*98
     }else if(row===1&&slot===1){
      x+=cos(a)*(14+q*53);y+=(.5-q)*151+sin(a)*13
     }else if(row===1){
      x+=sin(a)*39-q*95*cos(angle);y+=cos(a)*39-q*95*sin(angle)
     }else if(slot===0){
      x-=q*134;y+=sin(q*5+travel*6)*46
     }else{
      const r=89*(1-smooth((travel-.57)/.43))+9
      x+=cos(a)*sin(q*PI)*r;y+=(2*q-1)*r
     }
     petal(x,y,a,4+i%8)
    }
   }
   if(age>=1210){
    const h=unit((age-1210)/650)
    glow(tx,ty,(slot===2?115:66)*(1-h)+1,color)
    ring(tx,ty,8+h*82,8+h*82,'white',3)
    for(let i=0;i<24;i++){
     const a=i*2.4,r=h*(50+i%7*14)
     petal(tx+cos(a)*r,ty+sin(a)*r,a,9*(1-h),color)
    }
   }
  }
  c.restore()
 }
 c.restore()
 return {x:pos.x+dir*dx*scale,y:pos.y+(dy-lift)*scale,frame}
}
