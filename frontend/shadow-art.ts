import {petScale} from './pet-scale.js'
import {changeMs,changeTime,moveRate,previewCast} from './shadow-timing'
import {formSkill} from './fighter-kits'
type C=CanvasRenderingContext2D
type Pose=Partial<Record<'walk'|'jump'|'squat'|'hit'|'kick'|'wrist'|'hook'|'cape'|'spin'|'dir'|'size',number>>
type Car=Partial<Record<'open'|'angle'|'speed'|'roll'|'lit'|'gun'|'pods'|'low'|'spray'|'aim',number>>
const cells:Record<string,[number,number,number,number,number,number,number,number]>={"boot":[0,0,140,112,-40,-70,100,80],"fist":[144,0,119,106,-42,-38,85,76],"body":[267,0,223,196,162,190,159,140],"guard":[494,0,140,112,128,178,100,80],"head":[638,0,308,322,130,0,220,230],"cloak":[0,326,504,314,10,167,360,224],"v0":[508,326,386,242,0,0,508,319],"v1":[898,326,292,241,0,0,384,317],"v2":[0,644,398,231,0,0,524,304],"v3":[402,644,382,258,0,0,503,340],"v4":[788,644,299,260,0,0,393,342],"v5":[0,908,408,320,0,0,537,421]}
const {PI,cos,sin,abs,min,max}=Math,TAU=2*PI
export const nameOf=(row:number,slot:number)=>slot===4?(row?'Death Drift':'Blade Storm'):formSkill('Zzz',row,slot)!.name
// Local coordinates are measured from the feet, with a 230-unit standing height.
export async function shadowArt(c:C){
 const atlas=new Image()
 atlas.src='/assets/zzz-motion.webp'
 await atlas.decode()
const u=(x:number)=>max(0,min(1,x)),E=(x:number)=>u(x)**2*(3-2*u(x)),L=(a:number,b:number,q:number)=>a+(b-a)*q,blue='#6ae8ff',gold='#ffc158',ink='#0f1220'
function g(x:number,y:number,s:number,r:number,f:()=>void,sy=s){c.save();c.translate(x,y);c.rotate(r);c.scale(s,sy);f();c.restore()}
function img(id:string){c.drawImage(atlas,...cells[id])}
function alpha(z:number,f:()=>void){c.save();c.globalAlpha*=u(z);f();c.restore()}
function path(pts:number[],col:string|null,w?:number,edge?:string,close=true){c.beginPath();for(let i=0;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);if(close)c.closePath();if(col){c.fillStyle=col;c.fill()}if(w){c.lineWidth=w;c.strokeStyle=edge??ink;c.stroke()}}
function line(x:number,y:number,X:number,Y:number,col:string,w=2){path([x,y,X,Y],null,w,col,false)}
function oval(x:number,y:number,r:number,h:number,col:string|CanvasGradient|null,b=0,e=col){c.beginPath();c.ellipse(x,y,r,h,0,0,TAU);if(col){c.fillStyle=col;c.fill()}if(b){c.lineWidth=b;c.strokeStyle=e??ink;c.stroke()}}
function glow(x:number,y:number,r:number,col=blue){if(r<=0)return;let f=c.createRadialGradient(x,y,0,x,y,r);f.addColorStop(0,'#fff');f.addColorStop(.19,col);f.addColorStop(1,col+'00');oval(x,y,r,r,f)}
function flash(x:number,y:number,q:number,r=90,col=gold){
 if(q<=0||q>=1)return
 alpha(1-q,()=>{oval(x,y,r*q,r*q,null,5*(1-q),col);glow(x,y,r*(1-q)*.7,col);for(let i=0;i<14;i++)g(x,y,1,i*TAU/14,()=>line(r*q*.5,0,r*q*(1.3+sin(i*9)*.35),0,i%2?col:'white',3))})
}
function smoke(x:number,y:number,q:number,s=1){
 if(q<0||q>1)return
 for(let i=0;i<13;i++)alpha((1-q)*.8,()=>oval(x+s*cos(i*23)*q*165,y-s*(18+abs(sin(i*3.41))*q*114),s*(9+q*35),s*(8+q*34),i%3?'#a0aec7':'#e7efff'))
}
function shadow(x:number,w:number){oval(x,0,w,13,'#10172f59');oval(x,0,w*.68,6,'#161c3260')}
function piece(id:string,x:number,y:number,X:number,Y:number,a=0,s=1,sy=s){g(X,Y,s,a,()=>{c.translate(-x,-y);img(id)},sy)}
function bar(x:number,y:number,X:number,Y:number,w:number){line(x,y,X,Y,ink,w+9);line(x,y,X,Y,'#333342',w);line(x-3,y-6,X-3,Y-6,'#525569',w*.5)}
function hero(x:number,y:number,t:number,o:Pose={}){
 const {walk:r=0,jump:j=0,squat:b=0,hit:p=0,kick:k=0,wrist:v=0,hook:m=0,cape:h=0,spin=0,dir=1,size=.56}=o
 let turn=cos(spin),side=turn<0?-1:1
 g(x,y,size*dir,0,()=>{
  c.scale(turn===1?1:side*(.45+.55*abs(turn)),1)
  c.translate(-226,-415+45*b+2*sin(t*5))
  const cape=()=>piece('cloak',215,211,210,211,.35*j+.5*h+.045*sin(t*8),1+.34*h,1-.26*b)
  cape()
  function leg(x:number,y:number,X:number,Y:number,R:number,hip:number){
   bar(hip,308,x,y,51);bar(x,y,X,Y-30,39)
   oval(x,y,31,24,'#44485b',4,ink);line(x-19,y-9,x+11,y-14,'#969cb1',4)
   piece('boot',0,-32,X,Y-30,R)
  }
  leg(289+36*r+26*j+12*b+35*k,349-58*j-30*b-55*k,294+55*r+30*j+29*b+85*k,412-30*max(0,r)-102*j-45*b-146*k,-.04-.47*j-1.12*k,265)
  leg(162-35*r-29*b-30*j,345-19*b-22*j,133-58*r-15*b-43*j,412+29*min(0,r)-52*j-45*b,.08+1.01*j+.19*b,201)
  function arm(ax:number,ay:number,ex:number,ey:number,fx:number,fy:number,flip:number){
   bar(ax,ay,ex,ey,47);bar(ex,ey,fx,fy,44)
   g(ex,ey,1,Math.atan2(fy-ey,fx-ex),()=>{
    path([-5,18,-33,26,-13,4,-30,1,-6,-19,32,-21,38,18],'#303143',4,ink)
    line(0,-12,29,-13,'#82879a',5)
   })
   piece('fist',0,0,fx,fy,flip*.4,flip*1.04,1.04)
  }
  arm(285,222,323+25*p,267-46*p-25*m,345-37*r+91*p-62*v,230-20*p-25*m+22*v,-1)
  img('body')
  piece('guard',181,216,179,220)
  piece('head',233,204,233+10*b,204+7*b,.15*b+.18*v+.08*p-.13*m+.018*sin(t*4))
  arm(170,234,148+87*m+48*v-28*j,271-50*m+15*b,197+36*r+133*m+61*v-65*j+19*b,237-56*m+16*v+116*b+15*j,1)
  if(v>0)glow(225,266,30*v)
  if(turn<0){piece('cloak',215,211,218,207,.21,1.13,.98);oval(237,134,94,73,'#262636');path([150,126,165,169,204,201,259,214,318,179,332,137,313,166,260,187,204,182],'#1a1929');line(200,177,251,189,'#474657',3)}
 },size)
}
function jet(x:number,y:number,s:number,t:number){g(x,y,s,0,()=>{path([0,-16,-80-15*sin(t*110),-6,-58,0,-132+17*cos(74*t),9,0,14],'#228cff');path([0,-9,-88,1,0,9],blue);glow(-5,0,30)})}
function car(x:number,y:number,t:number,o:Car={}){
 const {open=0,angle=0,speed=0,roll=0,lit=1,gun=0,aim=0,pods=0,low=0,spray=0}=o
 let n=(Math.round(angle*8)%8+8)%8,id=[0,2,3,4,3,2,0,1][n],mirror=n>=4&&n<7
 g(x,y,.84*(mirror?-1:1),0,()=>{
  if(speed>0&&id!==1&&id!==4)jet(-211,-86,speed,t)
  if(mirror)c.scale(1,-1)
  if(!angle&&!open){
   c.translate(-254,-319)
   g(0,319,1,0,()=>{c.translate(0,-319);img('v0')},1-.055*low)
   for(let [cx,cy,rx,ry] of [[180,219,51,66],[44,214,26,48]])g(cx,cy,rx,0,()=>{
    c.beginPath();c.arc(0,0,1,0,TAU);c.clip();c.rotate(roll);c.scale(1/rx,1/ry);c.translate(-cx,-cy);img('v0')
   },ry)
   if(lit)for(let X of [306,470])for(let Y of [190,215])alpha(lit*.65,()=>glow(X,Y,25))
   if(gun>0)g(285,81,gun,aim,()=>{
    path([-66,3,-40,-54,19,-54,64,5],'#363e54',7,ink)
    path([0,-57,161,-57,181,-44,181,-21,0,-21],'#454962',6,ink)
    line(13,-39,176,-39,blue,6)
    for(let i=0;i<4;i++)line(35+i*24,-60,25+i*24,-20,ink,8)
    glow(181,-39,19)
   })
   if(pods)for(let X of [100,339])g(X,62,pods,0,()=>{
    path([-35,23,-48,-33,28,-48,49,-9,44,24],'#454962',5,ink)
    for(let i=-1;i<=1;i++){oval(i*22,0,10,12,ink);glow(i*22,0,8,'#ff7541')}
   })
   if(spray)for(let X of [320,470]){line(X,236,X+58,236,ink,18);line(X,232,X+58,232,'#747c95',6)}
  }else if(open){
   c.translate(-263,-412)
   const top=[174,94,209,61,211,39,327,-10,444,-9,451,54,373,113,349,122,327,165,304,162,323,132,280,125,212,130,202,169,172,168,192,131]

   c.save();c.beginPath();c.rect(-1,-1,550,430);for(let i=0;i<top.length;i+=2)i?c.lineTo(top[i],top[i+1]):c.moveTo(top[i],top[i+1]);c.closePath();c.clip('evenodd');img('v5');c.restore()
   g(185,147,1,-open*.22,()=>{c.translate(-185,-147);path(top,null);c.clip();img('v5')})
  }else{
   const im=cells['v'+id];c.translate(-im[6]/2,-im[7]);img('v'+id)
  }
 })
}
function blade(x:number,y:number,r:number){
 g(x,y,1,r,()=>{path([-31,-10,-9,-5,-4,-11,0,-4,5,-11,10,-5,31,-10,19,7,15,1,6,5,0,14,-6,5,-15,1,-19,7],'#272942',2,'#a8c8ea');line(-15,-3,13,-3,gold,2)})
}
function missiles(x:number,t:number,dx:number,dy:number){
 for(let i=0;i<6;i++){
  let q=(t-i*.14)/1.14,X=x+(i%2?71:-129),end=dx+(i%3-1)*37
  if(q<0)continue
  if(q>1){flash(end,dy+(i%2)*49,(q-1)*3,53);continue}
  let y=-215,H=146+i*9,drop=dy-y+(i%2)*49
  const pt=(z:number)=>[X+(end-X)*z*z,y+drop*z-H*sin(PI*z)] as const
  for(let j=0;j<14;j++){let v=max(0,q-j*.012);alpha((1-j/14)*.6,()=>oval(...pt(v),4,4,'#fff'))}
  g(...pt(q),1,Math.atan2(drop-PI*H*cos(PI*q),2*(end-X)*q),()=>{glow(-16,0,17,gold);path([-12,-6,8,-6,19,0,8,6,-12,6],'#d8e8fe',2,ink);path([8,-6,19,0,8,6],'#f55542')})
 }
}
// The same animation clock drives the collection and the live companion.
function transform(t:number,reverse:boolean,travel:number,drop=0,approach=1100){
 const f=reverse?3-t:t, q=u((f-1.54)/.72),mix=E(q),air=4*q*(1-q)
 const open=E((f-1.19)/.34)*(1-E((f-2.26)/.3))
 const x=travel+(reverse?1:-1)*approach*(1-u((f-.38)/.84))**2
 const hx=travel*mix,hy=-128*mix-159*air
 const bodyX=reverse?travel:0
 g(-bodyX,0,1,0,()=>{
  shadow(x,200)
  car(x,0,t,{open:open>.09?open:0,roll:x/72,lit:f>2.46?1:.33,speed:reverse?0:sin(PI*u((t-2.52)/.48))})
  smoke(x-126,0,(reverse?t-1.84:t-.95)/.7)
  if(f<2.48){
   shadow(hx,77*(1-mix))
   c.save()
   if(mix>.45){c.beginPath();c.rect(-10000,-10000,20000,9826);c.clip()}
   if(drop)hero(hx,-drop*(1-mix)-128*mix,t,{cape:1-mix,size:.56-.255*mix})
   else hero(hx,hy,t,{wrist:reverse?0:E(f/.27)*(1-E((f-.82)/.36)),jump:air,cape:air,squat:sin(PI*u((f-1.19)/.36)),size:.56-.255*mix})
   c.restore()
  }
  if(reverse)smoke(0,0,(t-1.46)/.55,.6)
 })
 return (f<1.95?hx:travel)-bodyX
}
function cast(row:number,slot:number,t:number,dx:number,dy:number,holding=false){
 let x=0,y=0
 if(!row){
  const pose:Pose={}
  if(slot===0){
   const punch=(n:number)=>sin(PI*u((t-n)/.35))
   x=max(0,dx-108)*E((t-.12)/1.07)
   pose.hit=punch(.2)+punch(.64);pose.kick=punch(1.18);pose.spin=TAU*E((t-.81)/.45);pose.cape=sin(PI*u(t/2))
   for(const b of [.38,.82,1.36])flash(x+113,b>1?-136:-106,(t-b)/.32,55)
  }else if(slot===1){
   pose.hit=sin(PI*u((t-.2)/.66))
   for(let j=0;j<3;j++){
    const q=(t-.48-j*.11)/1.58
    if(q<=0||q>=1)continue
    const pt=(a:number)=>[95+(dx-95)*sin(PI*a),-112+sin(PI*a)*(dy+112-j*48)+51*sin(TAU*a)] as const
    for(let n=0;n<14;n++)line(...pt(max(0,q-.006*n)),...pt(max(0,q-.006*(n+1))),'#76bafa90',4-n*.2)
    blade(...pt(q),q*28)
   }
  }else if(slot===2){
   const q=E((t-.86)/.79),m=E(t/.38)*(1-E((t-1.3)/.36))
   x=max(0,dx-92)*q
   y=min(0,dy+135)*q*(1-E((t-1.68)/.62))-90*sin(q*PI)
   pose.hook=m;pose.kick=sin(PI*u((t-1.29)/.72));pose.cape=sin(q*PI)
   const sx=x-16+74*m,sy=y-100-31*m,z=E((t-.39)/.43)*(1-E((t-1.35)/.3))
   if(z>0){
    const X=L(sx,dx,z),Y=L(sy,dy,z)
    line(sx,sy,X,Y,ink,7);line(sx,sy,X,Y,blue,2)
    g(X,Y,1,Math.atan2(Y-sy,X-sx),()=>path([-18,-13,9,0,-18,13,-9,0],'#a9cff2',3,ink))
   }
   flash(dx,dy,(t-.81)/.34,45,blue);flash(dx,dy,(t-1.58)/.42)
  }else if(slot===3){
   const positions=[0,dx,.22*dx,.85*dx,.45*dx,.45*dx]
   const i=min(5,Math.floor(t/.57)),q=t/.57-i
   x=positions[i];pose.dir=i===1||i===3?-1:1
   pose.hit=i<4?sin(PI*u(q*1.6)):0
   for(let j=0;j<5;j++)smoke(positions[j],-78,(t-j*.57)/.76,1.6)
   if(i<4)flash(x+104*pose.dir,-106,(q-.28)*2.1,53)
  }else{
   y=-140*E(t/.5)*(1-E((t-3.4)/.5))
   pose.spin=u((t-.37)/3)*TAU*4;pose.cape=.55
   for(let j=0;j<20;j++){
    const q=(t-.38-j*.15)/.74
    if(q>0&&q<1)g(0,y-108,1,j*2.4,()=>{line(q*530,0,q*530+53,0,blue,3);blade(q*530+53,0,q*16)})
   }
  }
  shadow(x,79);hero(x,y,t,pose)
 }else{
  const parts:Car={}
  if(slot===0){
   x=dx*E((t-.45)/.92)
   parts.speed=E(t/.45)*(1-E((t-1.28)/.2));parts.roll=x/72
   smoke(x-142,0,(t-.43)/.86);flash(dx+165,-100,(t-1.24)/.69,169,blue)
  }else if(slot===1){
   parts.pods=E(t/.35)*(1-E((t-2.38)/.4))
  }else if(slot===2){
   parts.gun=E((t-.28)/.47)*(1-E((t-2.48)/.46))
   parts.low=E(t/.43)*(1-E((t-2.83)/.43))
   x=-26*sin(PI*u((t-1.67)/.47))
   parts.aim=Math.atan2(dy+201,dx-26)
  }else if(slot===3)parts.spray=1
  else{
   const q=E((t-.24)/3)
   x=min(190,dx)*sin(q*PI);parts.angle=q
   oval(90,-5,148,26,null,8,'#15193866');smoke(x-94,0,t%1.04)
   for(let j=0;j<10;j++){
    const a=(t-.42-j*.25)/.66
    if(a>0&&a<1)g(x,-118,1,-.19-j*.319,()=>{line(490*a,0,490*a+81,0,gold,5);glow(490*a+81,0,15,gold)})
   }
  }
  shadow(x,205);car(x,0,t,parts)
  if(slot===1)missiles(x,t-.45,dx,dy)
  if(slot===2){
   const angle=parts.aim!,X=x+26+152*cos(angle)+31*sin(angle),Y=-190+152*sin(angle)-31*cos(angle)
   glow(X,Y,52*E((t-.75)/.87)*(1-E((t-2.18)/.32)))
   if(t>=1.67&&t<2.32){
    const q=E((t-1.67)/.16),ex=L(X,dx,q),ey=L(Y,dy,q)
    for(const [col,width] of [['#53a6ff66',58],[blue,24],['white',10]] as const)line(X,Y,ex,ey,col,width)
    flash(dx,dy,(t-1.82)/.5,100,blue)
   }
  }
  if(slot===3)for(let j=0;j<30;j++){
   const q=(t-.4-j*.052)/.25,X=j%2?230:104
   if(q>0&&q<1){glow(X,-70,16,gold);line(L(X,dx,q),L(-70,dy,q),L(X,dx,q)+32,L(-70,dy,q)-2,gold,5)}
   if(q>1)flash(dx,dy,(q-1)*1.8,28)
  }
 }
 if(holding){oval(dx,dy,23,23,null,4,'#378ed9');line(dx-31,dy,dx+31,dy,blue,2);line(dx,dy-31,dx,dy+31,blue,2)}
 return {x,y}
}
return {hero,car,cast,transform,shadow}
}

export async function shadowPreview(c:C,row:number,mode:string){
 const paint=await shadowArt(c)
 return (ms:number)=>{
  const t=ms/1000
  c.clearRect(0,0,640,360);c.save();c.lineJoin=c.lineCap='round'
  if(mode==='Biến hình'){
   const rev=Math.floor(ms/changeMs)%2===1
   c.translate(rev?410:190,310);c.scale(.68*petScale,.68*petScale);paint.transform(changeTime(ms%changeMs),rev,324/petScale)
  }else if(mode==='Di chuyển'){
   const distance=ms*moveRate[row]*230*.57
   const x=145+350-abs(distance%700-350)
   c.translate(x,305);c.scale((distance%700<350?.57:-.57)*petScale,.57*petScale)
   if(row)paint.car(0,0,t,{roll:distance/(72*.57*petScale),speed:.4})
   else paint.hero(0,0,t,{walk:sin(ms*moveRate[row]*6),cape:.68})
  }else{
   const {slot,time,idle}=previewCast(row,ms)
   c.translate(slot===4?320:150,301);c.scale(.56*petScale,.56*petScale)
   if(!idle)paint.cast(row,slot,time,600/petScale,-124/petScale)
   else if(row)paint.car(0,0,t)
   else paint.hero(0,0,t)
   c.restore();c.save();c.font='bold 20px sans-serif';c.fillStyle='#232d53';c.textAlign='center'
   c.fillText(nameOf(row,slot),320,345)
  }
  c.restore()
 }
}
