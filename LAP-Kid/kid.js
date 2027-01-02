const $=id=>document.getElementById(id)
const canvas=document.querySelector('canvas'),c=canvas.getContext('2d'),img=new Image()
const PI=Math.PI,tau=2*PI,{sin,cos}=Math
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b)),ease=x=>(x=clamp(x),x*x*(3-2*x)),mix=(a,b,t)=>a+(b-a)*t
const moves=[
 [['Át cơ',230,560,910],['Ảo ảnh tam bài',360,850,1290],['Pháo bài ánh trăng',610,1210,1990]],
 [['Phi bài lượn',190,610,960],['Cú bổ nhào',300,840,1420],['Mưa sao bạc',610,1340,2040]]
]
let W,H,F,x,dir=1,form=0,clock=0,rate=1,action=null,held=null,auto=false,seq=0,last=0,chain=0,until=0,walking=0,dist=0,flash=-1e4
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
let lock=0,bg
const ink='#111839',cyan='#82efff',gold='#ffdf83'
function path(s,fill,stroke=ink,width=2){
 const p=new Path2D(s)
 if(fill){c.fillStyle=fill;c.fill(p)}
 if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke(p)}
}
function line(a,b,x,y,color,w=2){
 c.beginPath();c.moveTo(a,b);c.lineTo(x,y);c.strokeStyle=color;c.lineWidth=w;c.stroke()
}
function oval(x,y,r,h,color,stroke,w=2){
 c.beginPath();c.ellipse(x,y,r,h,0,0,tau)
 if(color){c.fillStyle=color;c.fill()}
 if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}
}
function star(x,y,r,col){
 c.save();c.translate(x,y);c.scale(r,r);path('M0 -1 Q.08 -.08 .77 0 Q.08 .08 0 1 Q-.08 .08 -.77 0 Q-.08 -.08 0 -1',col,null);c.restore()
}
function glow(x,y,r,color){
 const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');oval(x,y,r,r,g)
}
function skyline(){
 let seed=93
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 const sky=c.createLinearGradient(0,0,0,F)
 ;['#101844','#233e84','#687dc8','#ffb5aa'].forEach((v,i)=>sky.addColorStop([0,.5,.86,1][i],v))
 c.fillStyle=sky;c.fillRect(0,0,W,H)
 for(let i=0;i<150;i++)oval(rand()*W,rand()*F*.72,rand()*1.1+.3,1,'#f9fbffad')
 const mx=W*.66
 glow(mx,106,195,'#9ee7ffb0');oval(mx,106,60,60,'#d7f4ff');oval(mx,106,56,56,'#fffef0')
 for(let i=0;i<9;i++){
  const a=rand()*W,y=rand()*160+70
  path(`M${a} ${y}q60 -8 84 -3q24 -3 115 1l-115 5Z`,'#aacdff36',null)
 }
 for(let l=0;l<3;l++){
  for(let i=-5;i<W;){
   const w=20+rand()*54,y=F-36-(1-l*.25)*(rand()*140+44)
   c.fillStyle=['#465b98','#273e79','#182c60'][l];c.fillRect(i,y,w,F-y)
   if(rand()<.35)c.fillRect(i+w/3,y-20,3,22)
   for(let a=i+6;a<i+w-5;a+=9)for(let b=y+9;b<F;b+=12){
    c.fillStyle=rand()>.66?'#ffeabb99':'#aadaff3b';c.fillRect(a,b,4,6)
   }
   i+=w+2
  }
 }
 c.save();c.translate(W*.9,F-201)
 path('M-34 201V-40L0 -142L34 -40V201Z','#1b2c57','#0f1e42',4)
 path('M-34 -44L0 -142L-12 -44Z','#466799',null)
 for(let y of [-43,40,58,145])line(-40,y,40,y,'#5f80b0',5)
 oval(0,0,29,29,'#ffeebc','#a19b95',4)
 for(let i=0;i<12;i++)line(21*cos(i*PI/6),21*sin(i*PI/6),25*cos(i*PI/6),25*sin(i*PI/6),ink)
 line(0,0,-10,-14,ink,3);line(0,0,0,-21,ink,2)
 for(let i=-22;i<30;i+=15)line(i,78,i,120,'#f2c690',5)
 c.restore()
 c.fillStyle='#132344';c.fillRect(0,F-18,W,H-F+18)
 line(0,F-16,W,F-16,'#8daadd',4);line(0,F+10,W,F+10,'#365281',4)
 for(let i=0;i<W;i+=105)line(i,F+13,i-30,H,'#253960')
 bg=document.createElement('canvas');bg.width=canvas.width;bg.height=canvas.height;bg.getContext('2d').drawImage(canvas,0,0)
}
function layout(){
 const old=W
 W=canvas.clientWidth<660?610:1060;H=W===610?520:470;F=H-45
 canvas.width=W*2;canvas.height=H*2;c.setTransform(2,0,0,2,0,0);c.lineJoin=c.lineCap='round'
 x=old?clamp(x*W/old,181,W-181):Math.max(181,W*.27)
 if(old&&W!==old)cancel()
 skyline()
}
function cape(time,run){
 if(reduced)time=0
 const w=sin(time*.006)*9+(run?26:0),s=sin(time*.009)*8
 c.save();c.translate(-4,-81);c.scale(1,.74)
 path(`M4 0 Q-30 25 -70 ${16-w} Q-123 ${-9-w} -140 ${48-w} Q-118 ${30-w} -113 ${66-w} Q-111 ${106-w} -76 ${103-w} C-74 ${71-w} -33 ${124+s-w} -9 63 L11 12Z`,'#fbfaff')
 path(`M1 2 Q-46 ${50-w} -88 ${26-w} Q-121 ${17-w} -139 ${47-w} Q-111 ${23-w} -112 ${70-w} Q-88 ${46-w} -62 ${47-w} Q-23 44 1 2`,'#9c9bd9',null)
 path(`M0 6 Q-12 59 -66 ${68-w} Q-83 ${71-w} -77 ${102-w} Q-71 ${84-w} -39 ${90-w} Q-15 ${84-w} 0 43Z`,'#b2b5ee',null)
 path(`M-1 7 Q-38 ${50-w} -100 ${44-w} Q-56 ${54-w} -1 7`,'#636fb1',null)
 c.restore()
}
function wings(k,bank){
 c.save();c.translate(-9,-111);c.rotate(bank);c.scale(k,.68+.32*k)
 path('M-169 13 L-22 -85 Q-16 -89 -9 -86 L154 -20 L41 -9 L-6 24 L-54 3Z','#fafbff',ink,3)
 path('M-167 12 L-19 -83 L-53 2Z M-12 -84 L149 -21 L40 -10Z','#b4c2ed',null)
 path('M-166 12 L-20 -85 L151 -20 L-17 -71Z','#4165cd',ink,1)
 line(-18,-82,-5,21,'#526391',3);line(-90,-34,1,64,'#a4c9ff',2);line(73,-46,46,66,'#a4c9ff',2)
 c.restore()
}
function kid(i,X,Y,d=dir,k=0,angle=0,alpha=1){
 c.save();c.globalAlpha*=alpha;c.translate(X,Y);c.scale(d,1);c.rotate(angle)
 if(k<1){c.save();c.scale(1-k,1-k);cape(clock,i>=4&&i<=7);c.restore()}
 if(k>0)wings(k,.055*sin(clock*.004))
 c.drawImage(img,i%4*192,(i>>2)*192,192,192,-96,-188,192,192)
 c.restore()
}
function card(X,Y,a,size=1,blue=false){
 c.save();c.translate(X,Y);c.rotate(a);c.scale(size,size)
 path('M-11 -16H11V16H-11Z','#fff',ink,1.7)
 path('M0 7C-17 -4 -5 -12 0 -5C5 -12 17 -4 0 7Z',blue?'#2d66e2':'#df1647',null)
 c.restore()
}
function burst(X,Y,t,col){
 if(t<0||t>=1)return
 c.save();c.globalAlpha=1-t
 oval(X,Y,9+65*t,9+65*t,null,col,3)
 for(let j=0;j<10;j++)star(X+cos(j*tau/10)*(20+t*74),Y+sin(j*tau/10)*(20+t*74),8,col)
 c.restore()
}
function target(){return {x:x<W/2?W*.77:W*.23,y:F-145}}
function gem(p){
 c.save();c.translate(p.x,p.y)
 glow(0,0,66,clock-flash<340?'#ffd079ee':'#58cfff9c')
 path('M-28 -5L-16 -19H16L28 -5L0 25Z','#57a6ff','#e6fbff',2)
 path('M-28 -5H28L12 -5L0 25L-11 -5Z','#b9f6ff',null)
 path('M-11 -5L0 -19L12 -5Z','#fff',null)
 star(-16,-17,8+3*sin(clock*.006),'white')
 c.restore()
}

function attack(a,t,aiming){
 const {slot:i,p,d}=a
 const [name,l,h,end]=moves[form][i]
 const u=clamp((t-l)/(h-l)),v=clamp((t-h)/(end-h)),q=clamp(t/l)
 const y=F-form*116,col=form?cyan:gold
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
  if(aiming){
   oval(p.x,p.y,20,20,null,'#fff')
   for(let j=0;j<4;j++){let a=j*PI/2+clock*.002;line(p.x+cos(a)*14,p.y+sin(a)*14,p.x+cos(a)*26,p.y+sin(a)*26,col)}
  }
 }else if(t<h&&!dive){
  const count=form?(i===2?7:2):i===1?3:1
  for(let j=0;j<count;j++){
   const n=j-(count-1)/2
   const sx=x+d*(form?72:i===2?85:76)+(i===1?n*51:0),sy=y-(form?86:i===2?82:85)-(i===1&&n?43:0)
   function at(z){
    const bow=sin(PI*z)
    if(form&&i===2){
     const r=ease(z/.47),fall=ease((z-.47)/.53)
     return [mix(mix(sx,clamp(p.x,146,W-146)+n*40,r),p.x,fall),mix(mix(sy,45+Math.abs(n)*12,r),p.y,fall)]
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
 if(t>=h){
  if(!a.resolved){
   a.resolved=true
   if(Math.hypot(p.x-a.goal.x,p.y-a.goal.y)<39){
    flash=clock;chain=clock<until?chain+1:1;until=chain===3?0:clock+2100
    if(chain===3)lock=clock+Math.max(0,end-h)+320
    a.result='Trúng ×'+chain
   }else{a.result='Hụt';chain=0}
  }
  burst(p.x,p.y,v*1.4,col)
 }
 return name+(a.result?' · '+a.result:aiming?' · Đang ngắm':'')
}
function cancel(){lock=0;held=null;action=null;chain=0;until=0;walking=0;clearTimeout(clickTimer);clickTimer=null}
function start(kind,slot=0,p=target(),age=0){
 if(kind==='cast'&&clock<lock)return
 if(action?.kind==='morph'&&kind!=='hit')return
 if(action?.kind==='cast'&&!action.resolved){chain=0;until=0}
 const goal=target()
 if(kind==='cast')dir=p.x>=x?1:-1
 else {chain=0;until=0}
 action={kind,slot,p,d:dir,goal,start:clock-age,end:kind==='cast'?moves[form][slot][3]:({morph:1500,hit:850,jump:1000,run:1860})[kind]}
}
function ui(){
 for(let i=0;i<3;i++)$(['one','two','three'][i]).innerHTML='<span>'+['1　Bấm','2　Bấm đúp','3　Giữ và thả'][i]+'</span>'+moves[form][i][0]
 $('change').innerHTML='<span>F　Biến hình</span>'+(form?'Thu cánh':'Tàu lượn trắng')
}
function stop(){auto=false;$('demo').classList.remove('on');$('demo').textContent='▷　Xem liên hoàn'}
function loop(){
 const steps=['run','jump',0,1,2,'hit','morph','run',0,1,2,'hit','morph']
 const step=steps[seq++%steps.length]
 if(typeof step==='number')start('cast',step)
 else start(step)
}
function render(now){
 const dt=Math.min(50,now-last||0)*rate;last=now;clock+=dt
 if(action&&clock-action.start>=action.end){
  if(action.kind==='morph'){form=1-form;ui()}
  action=null
 }
 if(auto&&!action&&clock>=lock)loop()
 let a=action,t=a?clock-a.start:0
 if(held&&clock-held.time>=210&&!a){
  const p=held.p
  dir=p.x>=x?1:-1
  a={kind:'cast',slot:2,p,d:dir,goal:held.goal}
  t=Math.min(609,clock-held.time-210)
 }
 c.drawImage(bg,0,0,W,H)
 if(!reduced)for(let j=0;j<17;j++)star((j*157+64)%W,26+(j*81)%150,2+1.9*sin(clock*.002+j),'#d7edff')
 const run=a?.kind==='run'||walking&&!a
 const y=F-form*116
 if(run){
  if(walking)dir=walking
  const ramp=walking?1:Math.min(ease(t/175),ease((a.end-t)/185))
  const dx=dt*(form?.37:.235)*ramp
  x+=dir*dx;dist+=dx
  if(x>W-181||x<181){x=clamp(x,181,W-181);if(!walking)dir=x<=181?1:-1}
 }
 const goal=a?.goal||target()
 gem(goal)
 oval(x,F,74,8,form?'#02092244':'#04091bbd')
 let label=clock<lock?'Hồi thế':form?'Tàu lượn trắng':'Siêu trộm'
 if(a?.kind==='cast')label=attack(a,t,!!held)
 else if(a?.kind==='morph'){
  label=form?'Thu cánh':'Mở cánh'
  const v=form?1-t/1500:t/1500,k=ease((v-.29)/.45)
  const height=ease((v-.18)/.52)*116+sin(PI*clamp((v-.18)/.65))*41
  kid(v<.09?1:v<.22?2:v<.54?3:14,x,F-height,dir,k)
  const fade=sin(v*PI)
  for(let j=0;j<8;j++){
   const z=v*6+j*tau/8
   card(x+cos(z)*144*fade,F-height-80+sin(z)*78*fade,z,.75*fade,j%2)
  }
  burst(x,F-height-85,(v-.46)*3,cyan)
 }else if(a?.kind==='hit'){
  label=t<440?'Trúng đòn':'Hồi phục'
  kid(t<410?12:form?14:t<620?13:1,x-dir*26*sin(t/850*PI),y-19*sin(t/850*PI),dir,form)
  burst(x+dir*30,y-95,t/390,'#ff7995')
 }else if(a?.kind==='jump'){
  const u=clamp((t-150)/620)
  label=form?'Đổi độ cao':t<770?'Bật nhảy':'Tiếp đất'
  kid(form?15:t<150?2:t<770?3:t<940?13:1,x,y-(form?53:136)*4*u*(1-u),dir,form,form?-.16*sin(tau*u):0)
 }else if(run){
  label=form?'Lướt gió':'Chạy'
  kid(form?15:4+Math.floor(dist/24)%4,x,y-(form?11*sin(dist*.02):6*Math.abs(sin(dist*PI/48))),dir,form)
 }else{
  kid(form?14:0,x,y-(reduced?0:form?7*sin(clock*.003):1.3*(1+sin(clock*.004))),dir,form)
  if(!form)star(x+dir*7,y-106,Math.max(0,9*sin(clock*.0035)-3),'#fff')
 }
 if($('state').textContent!==label)$('state').textContent=label
 requestAnimationFrame(render)
}
let clickTimer
function manual(kind,i){
 stop();clearTimeout(clickTimer);clickTimer=null;held=null;walking=0
 if(kind==='hit')cancel()
 start(kind,i)
}
function point(e){
 const b=canvas.getBoundingClientRect()
 return {x:clamp((e.clientX-b.left)*W/b.width,0,W),y:clamp((e.clientY-b.top)*H/b.height,0,H)}
}
function hold(id,p){
 if(held||clock<lock||action?.kind==='morph')return
 stop()
 if(action?.kind==='cast'&&!action.resolved){chain=0;until=0}
 action=null;walking=0
 held={id,p,goal:target(),time:clock}
}
function release(id,p){
 if(!held||held.id!==id)return
 const age=clock-held.time,goal=held.goal;held=null
 const fire=(slot,age=0)=>{start('cast',slot,p,age);if(action?.kind==='cast')action.goal=goal}
 if(age>=210||id==='button'||id==='3'){
  clearTimeout(clickTimer);clickTimer=null
  fire(2,clamp(age-210,0,609))
 }else if(clickTimer){clearTimeout(clickTimer);clickTimer=null;fire(1)}
 else clickTimer=setTimeout(()=>{clickTimer=null;if(!held)fire(0)},235)
}
canvas.onpointerdown=e=>{
 if(e.button||!e.isPrimary)return
 canvas.setPointerCapture(e.pointerId);hold(e.pointerId,point(e))
}
canvas.onpointermove=e=>{if(held?.id===e.pointerId)held.p=point(e)}
canvas.onpointerup=e=>release(e.pointerId,point(e))
canvas.oncontextmenu=e=>{e.preventDefault();manual('morph')}
$('one').onclick=()=>manual('cast',0)
$('two').onclick=()=>manual('cast',1)
$('three').onpointerdown=e=>{if(e.button)return;$('three').setPointerCapture(e.pointerId);hold('button',target())}
$('three').onpointerup=()=>release('button',target())
$('three').onclick=e=>{if(!e.detail)manual('cast',2)}
for(const el of [canvas,$('three')]){
 el.onpointercancel=()=>{if(held)cancel()}
 el.onlostpointercapture=()=>{if(held)cancel()}
}
$('run').onclick=()=>manual('run')
$('jump').onclick=()=>manual('jump')
$('hit').onclick=()=>manual('hit')
$('change').onclick=()=>manual('morph')
$('flip').onclick=()=>{stop();cancel();dir*=-1;x=W-x}
$('slow').onclick=()=>{rate=rate===1?.5:1;$('slow').textContent=rate===1?'1×':'0,5×'}
$('demo').onclick=()=>{
 cancel()
 if(auto)return stop()
 form=0;ui();seq=0;auto=true;$('demo').classList.add('on');$('demo').textContent='Ⅱ　Dừng'
}
window.onkeydown=e=>{
 if(e.repeat||e.ctrlKey||e.altKey||e.metaKey)return
 const key=e.key.toLowerCase()
 if(key===' '&&e.target.tagName==='BUTTON')e.target.blur()
 if(key==='a'||key==='d'){stop();cancel();walking=dir=key==='a'?-1:1}
 else if(key==='3')hold('3',target())
 else if(key==='escape'){stop();cancel()}
 else if(key===' '){e.preventDefault();manual('jump')}
 else if(key==='1'||key==='2')manual('cast',Number(key)-1)
 else if(key==='f'||key==='h')manual(key==='f'?'morph':'hit')
}
window.onkeyup=e=>{
 if(e.key==='3')release('3',target())
 if(['a','d'].includes(e.key.toLowerCase()))walking=0
}
window.onblur=()=>{stop();cancel()}
img.onload=()=>{layout();ui();window.addEventListener('resize',layout);requestAnimationFrame(render)}
img.src=source
