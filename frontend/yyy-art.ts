import {petScale} from './pet-scale.js'
import {clamp,type Point} from './fighter-motion'
import {colors,durations,ease,mix,tau,thread,web} from './yyy-effects'
import {castTime,swingPoint,type Bounds} from './yyy-motion'
import {travelTo,renderTravel,type Travel} from './yyy-travel'
export {durations,thread}

type Brush=CanvasRenderingContext2D
type Pair=[number,number]
type Motion='idle'|'run'|'climb'|'cling'|'hang'|'drag'|'land'|'charge'|'cast'|'swing'|'turn'
type State={mode:Motion;time:number;slot?:number;aim?:Point;phase?:number;angle?:number;open?:number}
const pi=Math.PI, sin=Math.sin, cos=Math.cos
const pulse=(u:number,start:number,end:number)=>sin(pi*clamp((u-start)/(end-start),0,1))
const point=(x:number,y:number)=>({x,y})
const along=(a:Point,b:Point,u:number)=>point(mix(a.x,b.x,u),mix(a.y,b.y,u))
const polar=(p:Point,r:number,a:number)=>point(p.x+r*cos(a),p.y+r*sin(a))

export async function yyyArt(c:Brush){
 const image=new Image(),atlas=new Image()
 image.src='/assets/yyy-rig-v4.webp'
 atlas.src='/assets/yyy-wall-v4.webp'
 await Promise.all([image.decode(),atlas.decode()])
 // The edge sits at x=302 in the 360px artwork. The inverted pose has a different pivot.
 function wall(row:number,p:Point,dir:number,s:number,mode:'climb'|'cling'|'hang',phase:number,u:number){
  const hanging=mode==='hang'
  const frame=mode==='climb'?Math.round(phase/tau*32)%32:hanging?33:32
  const cell=row*34+frame
  const unit=s/352
  const angle=hanging?pi*(ease(u/.22)+ease((u-.81)/.19)-1)+.045*sin(u*tau*2):0
  const x=hanging?180:302-.39*352
  const y=hanging?210:mode==='cling'?183:210
  const center=p.y-s/2+(hanging?.075*s*sin(pi*ease(u/.22)):0)
  c.save()
  c.translate(p.x,center);c.scale(dir*unit,unit);c.rotate(angle)
  c.drawImage(atlas,cell%8*180,Math.floor(cell/8)*210,180,210,-x,-y,360,420)
  c.restore()
  return point(p.x+dir*unit*148*sin(angle),center-unit*148*cos(angle))
 }
 // Draw in 320 design units per standing height. Anchors use the very same transform as the limbs.
 function rig(row:number,p:Point,dir:number,s:number,state:State,anchorsOnly=false){
  const {mode,time:t,slot=0,aim,phase=0,angle=0,open=1}=state
  if(mode==='climb'||mode==='cling'||mode==='hang'){
   const ankle=wall(row,p,dir,s,mode,phase,.5)
   return {right:p,left:p,tips:[],ankle}
  }
  const black=row===1,iron=row===2,cosmic=row===3
  const body=['#214db4','#202e52','#d21632','#5137c4'][row],light=['#5589fa','#596e9e','#ff6454','#9d8aff'][row]
  const ink='#080e23',unit=s/320,u=t/durations[slot],wave=sin(t*.004)
  let tilt=0,hip=-90,head=0,spread=1,fold=0,strike=0,spin=angle
  let left:Pair=[-35,-107],right:Pair=[84,-142],foot:Pair=[-58,-37],toe:Pair=[58,-37]
  let shoot=true,second=false
  const stride=sin(phase),up=Math.max(0,cos(phase)),down=Math.max(0,-cos(phase))
  if(mode==='idle'||mode==='turn'){
   hip+=wave*3+(black?10:cosmic?-25+8*wave:0);head=.035*wave
   if(black){tilt=.17;left=[-58,-48];right=[87,-92];shoot=false}
   if(iron){left=[-56,-117];right=[61,-114];shoot=false}
   if(cosmic){foot=[-29,hip+59];toe=[38,hip+48];left=[-87,hip-45];right=[87,hip-45];second=true}
   if(mode==='turn'){hip+=20*sin(pi*phase);tilt=-.19*sin(pi*phase)}
  }else if(mode==='run'){
   hip+=8*Math.abs(stride);tilt=.29;shoot=false
   left=[-43+65*stride,hip-29-25*stride];right=[43-65*stride,hip-29+25*stride]
   foot=[-68*stride,-37-45*down];toe=[68*stride,-37-45*up]
   if(black){hip=-76;tilt=.61;left=[65+58*stride,-20-54*up];right=[102-58*stride,-20-54*down];foot[0]-=46;toe[0]-=46}
   if(iron){hip-=19;foot[1]-=19;toe[1]-=19}
   if(cosmic){hip=-136+wave*8;tilt=.52;left=[-55,-113];right=[148,-186];foot=[-103,-67];toe=[-42,-58];shoot=true}
  }else if(mode==='drag'||mode==='swing'||mode==='land'){
   fold=mode==='land'?phase:1
   hip=mode==='land'?-90+31*fold:-112
   tilt=mode==='land'?.43*fold:-.13
   foot=[-59,-37-(mode==='land'?0:51)];toe=[45,-37-(mode==='land'?0:27)]
   left=mode==='land'?[67,-18]:[-62,-102];right=mode==='land'?[99,-106]:[82,-162];shoot=false
   if(mode==='drag'){left=[-101,-173];right=[94,-175];toe[1]+=22;spread=.58}
  }else if(mode==='charge'||mode==='cast'){
   if(mode==='charge'){
    hip+=18;tilt=row?.16:-.07;left=[-73,-90];right=[72,-160];spread=1.12
    if(black){left=[-63,-21];right=[76,-24];shoot=false}
    if(iron){left=[-62,-60];right=[64,-61];shoot=false;spread=.8}
    if(cosmic){left=[-99,-203];right=[100,-202];second=true;hip=-120}
   }else if(slot===0){
    const pull=pulse(u,.15,.47),hit=pulse(u,.31,.59),kick=pulse(u,.56,.82)
    strike=hit+kick;tilt=.3*hit-.28*kick;hip+=pull*16
    right=[90-58*pull,-145+35*pull];left=[-35+159*hit,-108-41*hit];toe=[58+82*kick,-37-99*kick];shoot=u<.33
    if(!row)spin-=tau*ease((u-.72)/.28)
    if(black){tilt=.37*strike;left=[-55+180*hit,-97-111*hit];right=[75+50*kick,-184+124*kick]}
    if(iron){left=[-47,-127];right=[48,-127];shoot=false}
    if(cosmic){right=[78,-144+116*kick];second=true;hip-=24}
   }else if(slot===1){
    const a=pulse(u,0,.4),b=pulse(u,.19,.63),cross=pulse(u,.49,1)
    tilt=.18*(a-b);right=[64+54*a-61*cross,-141-38*a];left=[-60+157*b+126*cross,-105-57*b-48*cross];second=true
    if(black){hip+=31*cross;tilt=.36;left=[-32,-18];right=[117,-18];shoot=second=false}
    if(iron){spread=1+.18*sin(u*pi);left=[-65,-120];right=[70,-123];shoot=second=false}
    if(cosmic){left=[-99+99*cross,-112-92*a];right=[104-92*cross,-121-95*b]}
   }else if(slot===2){
    const impact=pulse(u,.31,.58)
    if(black){hip+=20*impact;tilt=.33*impact;left=[-52,-160+140*impact];right=[83,-158+137*impact];shoot=false}
    if(iron){foot=[-38,-69];toe=[43,-66];tilt=.63*impact;spread=.65+.48*impact;shoot=false;right=[91,-68];left=[-68,-90]}
    if(cosmic){const close=ease((u-.17)/.25);left=[-112+120*close,-195+73*close];right=[112-91*close,-195+73*close];second=true}
   }else{
    const cycle=cos(t*pi/140),lift=pulse(u,0,1)
    hip-=25*lift;left=[-97+37*cycle,-139-48*cycle];right=[97+37*cycle,-139+48*cycle];second=true
    if(!row){spin=tau*2*ease(u);foot=[-59,-94];toe=[28,-46]}
    if(black){tilt=.2;spread=.52+.64*lift;left=[-50,-91];right=[54,-89];shoot=second=false}
    if(iron){spread=1+.08*cycle;left=[-65,-88];right=[67,-87];shoot=second=false}
    if(cosmic){foot=[38,-69];toe=[-38,-69];left=[-90,-116];right=[91,-116]}
   }
  }
  if(mode==='cast'&&u>.86){
   const settle=ease((u-.86)/.14)
   const relax=(v:Pair,x:number,y:number):Pair=>[mix(v[0],x,settle),mix(v[1],y,settle)]
   left=relax(left,black?-58:cosmic?-87:iron?-56:-35,black?-48:cosmic?-160:iron?-117:-107)
   right=relax(right,black?87:cosmic?87:iron?61:84,black?-92:cosmic?-160:iron?-114:-142)
   foot=relax(foot,cosmic?-29:-58,cosmic?-56:-37)
   toe=relax(toe,cosmic?38:58,cosmic?-67:-37)
   hip=mix(hip,black?-80:cosmic?-115:-90,settle);tilt=mix(tilt,black?.17:0,settle)
   spread=mix(spread,1,settle)
  }
  const world=(x:number,y:number)=>point(p.x+dir*unit*(x*cos(spin)-(y+160)*sin(spin)),p.y-s/2+unit*(x*sin(spin)+(y+160)*cos(spin)))
  const shoulder:Pair=[34+54*sin(tilt),hip-54]
  let aimAngle=0
  if(aim&&!row&&(mode==='charge'||mode==='swing'||slot===2)){
   const joint=world(...shoulder)
   aimAngle=Math.atan2(aim.y-joint.y,dir*(aim.x-joint.x))-spin
   right=[Math.max(98,shoulder[0]+83*cos(aimAngle)),shoulder[1]+72*sin(aimAngle)];shoot=true
  }
  c.save();c.lineCap='round';c.lineJoin='round';c.translate(p.x,p.y-s/2);c.scale(dir*unit,unit);c.rotate(spin);c.translate(0,160)
  function stamp(col:number,[x,y]:Pair,r=0,flip=1,scale=1){
   c.save();c.translate(x,y);c.rotate(r);c.scale(flip*scale,scale)
   c.drawImage(image,col*360,row*360,360,360,-90,-90,180,180);c.restore()
  }
  function line(from:Pair,to:Pair,width:number,color:string){
   c.beginPath();c.moveTo(...from);c.lineTo(...to);c.lineWidth=width;c.strokeStyle=color;c.stroke()
  }
  function pipe(a:Pair,b:Pair,width:number,color=body){
   line(a,b,width+6,ink);line(a,b,width,color)
   line([a[0]-2,a[1]-width*.2],[b[0]-2,b[1]-width*.2],width*.17,iron?'#ffdb66':light)
  }
  const tips:Point[]=[]
  if(black||iron)for(let k=0;k<4;k++){
   const side=k%2?1:-1,high=k<2,beat=sin(t*.006+k*1.57+phase)
   const base:Pair=[side*27,hip-36],extent=spread*open
   const joint:Pair=[side*(95+beat*10)*extent,hip+(high?-124:15)*extent]
   let tip:Pair=[side*(143+beat*15)*extent,hip+(high?-65:85)*extent]
   if(mode==='run'&&iron&&!high)tip=[side*116-40*stride,Math.min(-2,-2-32*(side>0?up:down))]
   if(mode==='cast'&&slot===0&&k<2)tip=[mix(tip[0],250,strike),mix(tip[1],-147+side*41,strike)]
   if(black)tip[1]=Math.min(-4,tip[1]+37*beat)
   tips.push(world(...tip))
   if(anchorsOnly)continue
   if(black){
    c.beginPath();c.moveTo(...base);c.bezierCurveTo(joint[0],hip+22,joint[0],joint[1]-side*62,...tip)
    c.bezierCurveTo(joint[0],joint[1]-side*28,joint[0],hip+57,base[0],base[1]+24)
    c.fillStyle=body;c.fill();c.strokeStyle=ink;c.lineWidth=4;c.stroke()
   }else{
    pipe(base,joint,13,'#ffac25');pipe(joint,tip,8,'#ffd56b')
    line(joint,joint,22,ink);line(joint,joint,16,'#fa982e');line(joint,joint,8,'#84ffff')
   }
  }
  function orbit(front:boolean){
   if(!cosmic)return
   c.beginPath();c.ellipse(0,hip-38,152*open,39,-.39+.12*wave,front?0:pi,front?pi:tau)
   c.lineWidth=6;c.strokeStyle='#834aff';c.stroke();c.lineWidth=3;c.strokeStyle='#90ffff';c.stroke()
  }
  const anchors={right:world(right[0]+10*cos(aimAngle),right[1]+10*sin(aimAngle)),left:world(...left),tips,ankle:world(toe[0]-16,toe[1]+18)}
  if(anchorsOnly){c.restore();return anchors}
  orbit(false)
  function limb(a:Pair,b:Pair,bend:number,leg=false){
   const x=b[0]-a[0],y=b[1]-a[1],d=Math.max(1,Math.hypot(x,y))
   const h=bend*Math.sqrt(Math.max(0,(leg?40:45)**2-d*d/4))
   const mid:Pair=[a[0]+x*.5-y*h/d,a[1]+y*.5+x*h/d]
   pipe(a,mid,leg?35:29);pipe(mid,b,leg?26:23)
   line(mid,mid,leg?28:23,body)
   if(iron)line(mid,mid,leg?19:14,'#ffc546')
  }
  limb([-18,hip],foot,.58,true);limb([19,hip],toe,-.7,true)
  stamp(2,foot);stamp(2,toe,0,-1)
  limb(shoulder,right,.62)
  stamp(1,[0,hip],tilt)
  limb([-34+54*sin(tilt),hip-52],left,.8)
  stamp(0,[4+149*sin(tilt),hip-150*cos(tilt)],head+tilt*.65)
  stamp(second?4:3,left,0,left[0]<0?-1:1)
  stamp(shoot?4:3,right,aimAngle)
  orbit(true);c.restore()
  return anchors
 }

 function morph(from:number,to:number,u:number,p:Point,dir:number,s:number){
  const special=to||from,progress=to?u:1-u
  const y=p.y-s*1.12*ease(progress),q=point(p.x,p.y-(special===3?.22:0)*s*sin(u*pi))
  for(const [row,above] of [[from,!!to],[to,!to]] as const){
   c.save();c.beginPath();c.rect(p.x-s,y,2*s,above?-2*s:2*s);c.clip()
   rig(row,q,dir,s,{mode:'idle',time:u*680,open:row===special?ease(progress):1})
   c.restore()
  }
  if(!special)return
  c.save();c.globalAlpha=sin(pi*u)
  for(let i=-5;i<=5;i++){
   const a=i*.065*s,x=p.x+a
   if(special===1)thread(c,point(x,y+12),point(x,y-11-9*sin(i+u*15)),6,colors[1],8)
   if(special===2){c.fillStyle=i%2?'#ffca45':'#cb1a2a';c.fillRect(x,y+Math.abs(i)*2,s*.065,8)}
   if(special===3)web(c,polar(q,s*.55,i*.55+u*tau),s*.045,colors[3])
  }
  c.restore()
 }
 function charge(row:number,p:Point,dir:number,s:number,aim:Point){
  const hands=rig(row,p,dir,s,{mode:'charge',time:0,aim})
  c.save();c.setLineDash([5,7]);thread(c,hands.right,aim,0,colors[row],1);c.restore()
  web(c,aim,s*.12,colors[row])
 }
 function swing(p:Point,dir:number,s:number,aim:Point,t:number,b:Bounds){
  const q=swingPoint(p,aim,t,b)
  const hand=rig(0,q,dir,s,{mode:t<castTime?'charge':'swing',time:t,aim,angle:t<castTime?0:clamp(q.angle*.32,-.6,.6)*sin(pi*q.u)}).right
  thread(c,hand,along(hand,aim,clamp(t/castTime,0,1)))
  if(t>=castTime)web(c,aim,s*.09,colors[0])
  return q
 }
 function attack(row:number,slot:number,t:number,p:Point,dir:number,s:number,target:Point,reduced=false,top=0){
  const u=clamp(t/durations[slot],0,1),color=colors[row],q={...p}
  const b=row===1,j=row===2,k=row===3
  const hit=point(p.x+dir*s*.79,p.y-s*.46)
  const lift=pulse(u,0,1)
  if(!reduced){
   if(slot===0){
    q.x+=dir*s*(k?mix(1.32,.65,ease((u-.39)/.12))*pulse(u,0,.86):.27*pulse(u,.25,.86))
    q.y-=s*(k?.8*pulse(u,.4,.82):.26*pulse(u,.61,1))
   }
   if(slot===1&&!row){q.y-=s*.37*lift;q.x+=dir*s*.34*lift}
   if(slot===2&&j){
    const f=ease(u/.37)*(1-ease((u-.55)/.45))
    q.x=mix(p.x,target.x-dir*s*.14,f);q.y=Math.max(s,mix(p.y,Math.min(p.y,target.y+s*.32),f)-s*1.17*pulse(u,0,.37))
   }
   if(slot===2&&k)q.y-=s*.22*lift
   if(slot===3)q.y-=s*[.73,.07,.27,.46][row]*lift
   const transform=c.getTransform()
   q.x=clamp(q.x,.5*s,c.canvas.width/transform.a-.5*s);q.y=clamp(q.y,top+s,c.canvas.height/transform.d)
  }
  if(reduced){
   rig(row,p,dir,s,{mode:'idle',time:0});web(c,target,s*.23,color);return q
  }
  const {right,left,tips}=rig(row,q,dir,s,{mode:'cast',time:t,slot})
  c.save()
  if(slot===0){
   if(!row&&u<.45)thread(c,right,along(right,along(target,hit,ease((u-.16)/.29)),ease(u/.16)),6)
   if(b&&u>.25&&u<.76)for(let i=-1;i<=1;i++)thread(c,point(hit.x-dir*s*.31,hit.y+s*(i*.09-.26)),point(hit.x+s*.14*dir,hit.y+s*(i*.09+.2)),-10,color,4)
   if(k){web(c,p,s*.35*lift,color);web(c,q,s*.26*lift,color)}
   for(const at of [.45,.685]){const power=pulse(u,at,at+.18);if(power)web(c,hit,s*.28*power,color)}
  }else if(slot===1){
   for(let i=0;i<2;i++){
    const f=clamp((t-120-i*185)/275,0,1)
    if(!f)continue
    const start=j?tips[i]:i?left:right
    const end=along(start,target,f),sign=i?1:-1
    c.globalAlpha=1-ease((u-.65)/.35)
    if(b){
     const base=point(start.x,p.y),root=point(end.x,p.y)
     thread(c,base,root,sign*s*.09,color,6)
     if(f===1)thread(c,root,target,-s*.58,color,5)
    }else{
     thread(c,start,end,sign*s*.16,color,j?3:2)
     if(j){
      c.beginPath();c.moveTo(start.x,start.y)
      for(let segment=1;segment<=10;segment++){
       const v=segment/10,z=along(start,end,v)
       c.lineTo(z.x,z.y+sin(pi*v)*s*(sign*.08+.035*sin(segment*7+t*.04)))
      }
      c.strokeStyle='#6af8ff';c.lineWidth=1.6;c.stroke()
     }
     if(k)web(c,end,s*.12,color)
    }
    if(f===1)web(c,target,s*(i?.39:.23),color)
   }
  }else if(slot===2){
   const close=ease(u/.37),slam=pulse(u,.25,.58)
   if(b){
    const grabbed=point(target.x,Math.max(10,target.y-s*.82*slam))
    for(const tip of tips)thread(c,tip,along(tip,grabbed,close),-s*.35*lift,color,5)
    if(u>.35)web(c,grabbed,s*.23,color)
   }
   if(k)for(let i=0;i<6;i++){
    const gate=polar(target,s*(1.04-.82*close),tau*i/6+u*pi)
    web(c,gate,s*.14,color);thread(c,gate,target,7,color)
   }
   const impact=b?.58:.37
   if(u>impact){
    const progress=(u-impact)/(1-impact)
    c.globalAlpha=1-ease(progress)
    web(c,target,s*(.25+1.8*(u-impact)),color)
    if(j||b){
     c.beginPath();c.ellipse(target.x,target.y,s*(.16+progress*1.48),s*(.06+.32*progress),0,0,tau)
     c.strokeStyle=color;c.lineWidth=1+3*(1-progress);c.stroke()
    }
   }
  }else{
   for(let i=0;i<20;i++){
    const age=t-i*140,theta=tau*i/20-pi/2
    if(age>330)continue
    if(age<0){
     if(k)web(c,polar(point(q.x,q.y-s*.5),s*.64,theta+t*.002),s*.06,color)
     continue
    }
    // Evaluate launch coordinates at release, independent of subsequent wrist movement.
    const release=i*140
    const origin=point(q.x,Math.max(top+s,p.y-s*[.73,.07,.27,.46][row]*sin(pi*release/durations[3])))
    const launch=rig(row,origin,dir,s,{mode:'cast',time:release,slot},true)
    const base=k?polar(point(origin.x,origin.y-s*.5),s*.64,theta+release*.002):j||b?launch.tips[i%4]:i%2?launch.left:launch.right
    const f=age/330,end=polar(base,s*(.07+f*2.25),theta)
    c.globalAlpha=1-f*.8
    thread(c,base,end,b?14:0,color,b?4:2);web(c,end,s*.1,color)
   }
  }
  c.restore()
  return q
 }
 return {rig,wall,morph,attack,charge,swing}
}

export async function yyyPreview(c:Brush,row:number,mode:string){
 const art=await yyyArt(c)
 const bounds={w:640,s:116*petScale,top:8,floor:348}
 const path:Travel[]=[]
 if(mode==='Di chuyển'){
  const pos=point(1.64*bounds.s,bounds.floor)
  for(const side of [1,-1]){
   let start=path.length?path[path.length-1].start+path[path.length-1].ms:0
   for(const step of ['run','climb','hang','land'] as const){
    const part=travelTo(step,pos,step==='land'?-side:side,start,bounds,step==='run')
    path.push(part);start+=part.ms;Object.assign(pos,part.dest)
   }
  }
 }
 return (time:number)=>{
  const t=time%2400,p=point(148,315),s=148*petScale
  c.clearRect(0,0,640,360)
  if(mode==='Biến hình'){
   const reverse=Math.floor(time/2400)%2
   art.morph(reverse?row:0,reverse?0:row,Math.min(1,t/1000),point(320,310),1,220*petScale)
  }else if(mode==='Di chuyển'){
   const end=path[path.length-1],at=time%(end.start+end.ms)
   const part=path.find(a=>at<a.start+a.ms)??end
   renderTravel(c,art,part,at,bounds,row,p)
  }else{
   const slot=Math.floor(time/3000)%4,age=time%3000,aim=point(428,161)
   if(slot===2&&!row){
    const anchor=point(316,56)
    if(age<430)art.charge(row,p,1,s,anchor)
    else if(age<2070)art.swing(p,1,s,anchor,age-430,{w:640,s,floor:p.y,top:0})
    else{
     const end=swingPoint(p,anchor,1640,{w:640,s,floor:p.y,top:0})
     art.rig(row,point(end.x,mix(end.y,p.y,ease((age-2070)/480))),1,s,{mode:age<2550?'swing':'idle',time})
    }
   }else if(age<durations[slot])art.attack(row,slot,age,p,1,s,aim)
   else art.rig(row,p,1,s,{mode:'idle',time})
  }
 }
}
