import {ninja} from '../frontend/shinobi'
import {ninjaSkill,ninjaForm,release as launchMs,contact,end} from '../frontend/ninjaSkills'
import {canDuel,fighters} from '../pixel-pets.mjs'

const sheets=Array.from({length:8},(_,i)=>{
 const image=new Image()
 image.src=atlases[i]
 return image
})
const enemies= fighters.filter(p=>canDuel({sheet:'Itachi',team:'ninja'},p))
let enemy='Sasuke',hp=100,enemyHP=100,shot=null,turn=0,enemyReady=0,stun=0
let started=false,goal=490,dash=0,winner='',enemyMove='',enemyCool=[0,0,0]
function reset(name,play=false){
 if(!enemies.some(p=>p.sheet===name))throw Error('Đối thủ không hợp lệ')
 clearTap()
 pointer=null
 enemy=name;hp=enemyHP=100;winner=result=enemyMove=''
 shot=null;turn=hits=stun=rest=locked=slow=0;ready={};enemyCool=[0,0,0]
 goal=490;aim={x:goal,y:174};dash=0;started=play;auto=play
 start('idle',true);next=time+300;enemyReady=time+1100
 for(const b of document.querySelectorAll('[data-rival]'))b.setAttribute('aria-pressed',b.dataset.rival===name)
}
function row(){
 return enemy==='Naruto'?form:[1,0,2][form]
}
function damage(){
 const d=a.k==='combo'?8:[10,16,25][keys.indexOf(a.k)]
 enemyHP=Math.max(0,enemyHP-d)
 if(!shot||shot.age<launchMs){
  stun=time+260
  if(shot){shot=null;enemyReady=time+480;enemyMove='Bị ngắt'}
 }
 if(!enemyHP)knockout('Itachi')
}
function knockout(name){
 winner=name;holding=auto=false;shot=null;started=false;enemyMove=''
}
function foe(dt){
 if(!started||winner)return
 if(time<locked||time<stun)return
 const speed=time<slow?.035:enemy==='Sasuke'?.16:.12
 const dx=clamp(goal-aim.x,-speed*dt,speed*dt)
 if(!shot){aim.x+=dx;dash+=Math.abs(dx)}
 if(!shot&&time>=enemyReady){
  const order=aim.x<335?[0,1,2]:enemy==='Sasuke'?(turn%2?[2,1,0]:[1,2,0]):turn%2?[1,2,0]:[2,1,0]
  const slot=order.find(i=>enemyCool[i]<=time)
  if(slot===undefined)return
  const r=row()
  shot={age:0,slot,row:r,target:{x:a.x,y:174},spent:false}
  enemyCool[slot]=time+[3200,4700,6800][slot]
  enemyMove=ninjaSkill(enemy,r,slot).name
  turn++
 }
 if(!shot)return
 if(shot.age<launchMs)shot.target.x=a.x
 shot.age+=dt
 if(!shot.spent&&shot.age>=contact){
  shot.spent=true
  const shield=form===2&&a.k==='star'&&a.t<=580
  const dodge=a.k==='jump'&&a.t>205&&a.t<750||Math.abs(a.x-shot.target.x)>67
  if(shield||dodge){enemyMove+=shield?' · Đã đỡ':' · Né được'}
  else{
   hp=Math.max(0,hp-(enemy==='Sasuke'?[16,17,25]:[17,16,27])[shot.slot])
   if(!hp){start('hurt',true);knockout(enemy);return}
   if(!a.fired&&a.k!=='shift'){start('hurt',true);result='Trúng đòn'}
  }
 }
 if(shot&&shot.age>=end){
  shot=null;enemyMove='';enemyReady=time+(enemy==='Sasuke'?580:720)
  goal=enemy==='Sasuke'?(turn%3===2?310:525):(turn%2?285:450)
 }
}
function paintEnemy(){
 const r=shot?.row??row(),index=ninjaForm(enemy,r)
 const atlas=[0,1,2].map(i=>sheets[ninjaForm(enemy,i)]).concat(sheets[6],sheets[7])
 let pose=enemy==='Sasuke'?(r===2?18:r===0?26:0):0
 if(!shot&&Math.abs(goal-aim.x)>1&&started)pose=6+Math.floor(dash/13)%6
 if(time<stun||time<locked)pose=16
 if(!enemyHP)pose=32
 const dir=!shot&&goal>aim.x+1&&time>=stun&&time>=locked?1:-1
 g.save()
 ninja(g,atlas,enemy,r,{x:aim.x,y:244},dir,index===5?128:148,time,pose,shot||undefined)
 g.restore()
}
function hud(){
 g.save()
 g.setTransform(2,0,0,2,0,0)
 g.fillStyle='#142f31';g.fillRect(0,257,640,43)
 g.font='bold 14px system-ui'
 for(const [name,life,left,color] of [['Itachi',hp,!mirror,'#fc997d'],[enemy,enemyHP,mirror,'#83dfcc']]){
  const x=left?16:355
  g.fillStyle='#fff';g.fillText(name+'   '+life+' / 100',x,276)
  g.fillStyle='#335457';g.fillRect(x,283,269,6)
  g.fillStyle=color;g.fillRect(x,283,2.69*life,6)
 }
 if(winner){
  g.fillStyle='#102026df';g.fillRect(140,92,360,85)
  g.fillStyle='#fff';g.textAlign='center';g.font='bold 26px system-ui'
  g.fillText(winner+' thắng',320,143)
 }
 g.restore()
 $('info').textContent=enemy+' · '+(enemyMove||(!started?'Chờ':'Thủ'))
 $('auto').textContent=auto?'Chuyển sang thủ công':'Tự đấu'
}

const $=id=>document.getElementById(id),cv=document.querySelector('canvas'),g=cv.getContext('2d'),base=new Image,run=new Image
base.src='base.webp';run.src='run.webp'
const names={shift:'Biến hình',idle:'Chờ',run:'Chạy',stop:'Giảm tốc',jump:'Nhảy',star:'Shuriken',fire:'Hỏa Độn',black:'Amaterasu',combo:'Liên kích',hurt:'Trúng đòn'}
const art=new Image
art.src='forms.webp'
const forms=['Akatsuki','Mangekyou','Susanoo']
const keys=['star','fire','black']
const sets=[
 [['Shuriken',180,480,760,30],['Hỏa Độn',390,860,1280,48],['Phân Thân Quạ',610,1210,1670,38]],
 [['Ảo Thuật Quạ',210,530,930,33],['Amaterasu',360,790,1330,44],['Tsukuyomi',610,1210,1990,56]],
 [['Khiên Yata',300,580,990,36],['Yasaka Magatama',440,940,1400,48],['Totsuka',610,1210,1990,42]]
]
let form=0
const timing={}
function select(i){
 form=i
 keys.forEach((k,j)=>{
 const [label,...data]=sets[i][j]
 names[k]=label;timing[k]=data
 const el=j===2?$('hold'):document.querySelector('[data-a="'+k+'"]')
 el.textContent=['① ','② ','③ Giữ · '][j]+label
 })
 document.querySelectorAll('[data-form]').forEach(el=>el.setAttribute('aria-pressed',+el.dataset.form===i))
 $('note').textContent=[
 'Quạ tụ thành phân thân rồi lao tới điểm bạn thả.',
 'Ảo Thuật Quạ làm chậm bước chạy. Amaterasu cháy tại đích. Tsukuyomi khóa đối thủ dưới trăng đỏ.',
 'Yata đỡ đòn trong 580 ms đầu rồi phản kích. Yasaka phóng ba ngọc cùng một đợt. Totsuka kéo linh hồn vào hồ lô khi trúng.'
 ][i]
}
select(0)
function change(to){
 if(winner)return
 clearTap();pointer=null
 if(to===form&&a.k!=='shift')return
 start('shift')
 a.from=form;a.to=to;a.dest=form+Math.sign(to-form)
 if(form===to)start('idle')
}
document.querySelectorAll('[data-form]').forEach(el=>el.onclick=()=>change(+el.dataset.form))
cv.oncontextmenu=e=>{e.preventDefault();change((form+1)%3)}
let locked=0,slow=0


let time=0,rate=1,paused=matchMedia('(prefers-reduced-motion: reduce)').matches,dark=false,mirror=false,auto=false,aim={x:470,y:176},a,hits=0,rest=0,ready={},next=0,result='',holding=false
const clamp=(x,l,h)=>Math.min(h,Math.max(l,x))
function start(k,bot=false){
 if(winner)return
 if(!started&&(keys.includes(k)||k==='combo')){started=true;enemyReady=time+800}
 if(!bot)auto=false
 if(a?.k==='shift'&&!['idle','shift','hurt'].includes(k))return
 if(a?.k==='run'&&['run','idle'].includes(k)){
   const distance=Math.max(0,a.t-180)*.325
   a={k:'stop',t:0,n:0,x:110+Math.min(distance,210),scroll:Math.max(0,distance-210),then:k==='run'?'idle':k}
   return
 }
 if(k==='combo'&&(time<rest||a?.k==='combo')){result='Đang hồi liên kích';return}
 if(a?.k==='combo')rest=time+900
 holding=k==='black'&&!bot
 a={k,t:0,n:0,x:110,mark:k==='black'&&bot?{...aim}:null}
 if(k!=='idle')result=''
}
start('idle')
function release(){if(holding){holding=false;a.mark={...(pointer&&!pointer.button?pointer.p:aim)}}}
function finish(){if(a.k==='combo')rest=time+900;next=time+420;start('idle',true)}
function hit(ok){if(ok){damage();hits++;a.flash=a.t;result='Trúng × '+a.n}else result='Hụt'}
function tick(dt){
 if(winner)return
 time+=dt;foe(dt);if(winner)return
 if(auto&&a.k==='idle'&&time>=next){
 let k=(aim.x<340?['combo','star','fire']:aim.x>430?['black','star','fire']:['fire','star','black']).find(k=>time>=(ready[k]||0)&&(k!=='combo'||time>=rest))
 if(k){start(k,true);ready[k]=time+({star:1800,fire:2900,black:4900,combo:2600})[k]}
 }
 let k=a.k
 a.t=holding?Math.min(609,a.t+dt):a.t+dt
 let t=a.t
 if(k==='stop'){
   if(t>=420+(a.x-110)/.325)start(a.then,true)
   return
 }
 if(k==='shift'){
   if(t>=1100){
    const end=a.to;select(a.dest)
    if(end===form)finish();else change(end)
   }
   return
 }
 if(timing[k]){
 let [launch,contact,end]=timing[k]
 if(t>=launch&&!a.fired){a.fired=true;a.mark??={...aim}}
 if(t>=contact&&!a.n){a.n++;let ok=Math.hypot(aim.x-a.mark.x,aim.y-a.mark.y)<timing[k][3]
 hit(ok)
 if(ok&&form===1&&k==='star')slow=time+760
 if(ok&&form===1&&k==='black')locked=time+770
 if(ok&&form===2&&k==='black'){locked=time+670;result='Phong ấn'}}
 if(t>=end)finish()
 }else if(k==='combo'){
 if(t>=140&&!a.goal)a.goal=clamp(aim.x-50,110,316)
 if(a.goal)a.x=110+(a.goal-110)*clamp((t-140)/420,0,1)
 while(!a.miss&&a.n<3&&t>=[560,830,1130][a.n]){
 let ok=Math.hypot(aim.x-a.x-50,aim.y-[166,171,153][a.n])<46
 a.n++;hit(ok);if(!ok)a.miss=[560,830,1130][a.n-1]
 }
 let back=(a.miss||1130)+140
 if(t>back)a.x=110+(a.goal-110)*clamp(1-(t-back)/520,0,1)
 if(t>back+600)finish()
 }else if(k==='hurt'&&t>=880||k==='jump'&&t>=1040)finish()
}
function circle(x,y,r,color,stroke=0){g.beginPath();g.arc(x,y,r,0,7);if(stroke){g.lineWidth=stroke;g.strokeStyle=color;g.stroke()}else{g.fillStyle=color;g.fill()}}
function sprite(id,x,y,left=false){
 let sheet=id>=36?run:base,i=id%36
 g.save();g.translate(x,y);if(left)g.scale(-1,1)
 g.drawImage(sheet,i%6*160,Math.floor(i/6)*160,160,160,-80,-155,160,160);g.restore()
}
function flames(x,y,r,black=false){
 g.save();g.translate(x,y);g.scale(r,r)
 for(let i=0;i<11;i++){
 let u=Math.sin(i*17)*.74,h=.65+.37*Math.sin(i*41+time*.018)
 g.fillStyle=(black?['#a02a4a','#110f1d','#302036']:['#dc3921','#ff8d22','#fff2a1'])[i<4?0:i<9?1:2]
 g.beginPath();g.moveTo(u-.32,0);g.bezierCurveTo(u-.5,-h,u+.2,-h,u-.16,-2*h);g.bezierCurveTo(u+.68,-h,u+.4,.3,u-.32,0);g.fill()
 }g.restore()
}
const unit=v=>clamp(v,0,1)
function ease(v){v=unit(v);return v*v*(3-2*v)}
function part(i,x,y,w,angle=0,alpha=1,anchor=.5){
 g.save();g.globalAlpha*=unit(alpha);g.translate(x,y);g.rotate(angle)
 g.drawImage(art,i%3*384,Math.floor(i/3)*384,384,384,-w/2,-w*anchor,w,w)
 g.restore()
}
function line(x,y,u,v,col,width){
 g.strokeStyle=col;g.lineWidth=width;g.lineCap='round'
 g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()
}
function flock(x,y,r,n,alpha,front=0){
 for(let i=0;i<n;i++){
 let z=i*6.283/n+time*.005,s=Math.sin(z)
 if(front===1&&s<0||front===-1&&s>=0)continue
 let dx=x+Math.cos(z)*r,dy=y+Math.sin(z*2)*r*.63
 g.save();g.translate(dx,dy);if(s>0)g.scale(-1,1)
 part(5,0,0,32+9*s,.25*Math.cos(z*2),alpha);g.restore()
 }
}
function armor(x,y,p,k,t,m){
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
 for(let [col,w] of [['#ffbc54',26],['#a92813',23],['#ec571d',14]]){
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
function scene(x,y,k,t,id,m){
 let shifting=k==='shift',p=ease(t/1100),high=shifting&&Math.max(a.from,a.dest)===2
 let power=high?(a.dest===2?p:1-p):form===2?1:0
 let fog=shifting?Math.sin(Math.PI*p):0
 let focus=form===1&&k==='black'?ease(t/600)*(1-ease((t-1460)/500)):0
 if(focus){
 g.save();g.globalAlpha=focus*.91;g.fillStyle='#200d21';g.fillRect(0,0,640,300)
 circle(394,102,89,'#bc203c');circle(394,102,75,'#ff5b52')
 for(let i=0;i<9;i++)line(0,120+i*21,640,99+i*21,'#4c102858',5)
 g.restore()
 }
 paintEnemy()
 if(shifting)id=t<215?3:t<520?18:19
 let pose=shifting?(t>=550?a.dest:a.from):form
 let movement=['jump','run','stop','combo','hurt'].includes(k)
 
 if(power)armor(x,Math.max(231,y),power,k,t,m)
 if(pose===1||shifting&&!high)flock(x,y-83,74+fog*16,shifting?14:4,shifting?fog:1,-1)
 const back=k==='stop'&&t>=180&&id>=36||k==='combo'&&t>=(a.miss||1130)+140&&id>=36
 if(hp&&pose&&!movement&&(!shifting||t>550||t<175)){
   let useSeal=pose===2&&k==='black'&&t<610
   if(useSeal)sprite(19,x,y)
   else part(pose+2,x+(pose===1?-11:0),y-74,155)
 }else sprite(id,x,y,back)
 if(shifting){
 if(!high)flock(x,y-75,56,16,fog,1)
 else for(let j=0;j<13;j++)circle(x+Math.sin(j*43)*65,y-((j*21+t*.22)%210),2*fog,'#ffab35')
 }
 if(pose===1&&!movement)circle(x+10,y-119,2+Math.sin(time*.006),'#ff354999')
}
function skillFX(k,t,m,x,y){
 if(!timing[k])return
 let [l,c,e,r]=timing[k],p=m||(holding&&pointer&&!pointer.button?pointer.p:aim),u=unit((t-l)/(c-l)),fade=unit((e-t)/220)
 if(k==='black'&&t<c){
 circle(p.x,p.y,r*.65+Math.sin(t*.01)*2,form===2?'#ff7921':'#b51e40',2)
 circle(p.x,p.y,4,'#fff6cd')
 }
 if(!form&&k==='black'){
 if(t<c){
 let dx=x+(p.x-x)*u,dy=Math.max(68,y-71+(p.y-y+71)*u-53*Math.sin(u*Math.PI))
 flock(dx,dy,48-28*u,8,ease(t/300))
 if(t>=l){g.save();g.globalAlpha=.86;sprite(36+Math.floor(t/20)%24,Math.min(565,dx),dy+67);g.restore()}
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
 let z=t<l?1-t/l:u
 circle(x+75+(p.x-x-75)*z,y-103+(p.y-y+103)*z,10,t<l?'#6a294d':'#ff6817')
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
 if(k==='black'&&a.flash!=null){
 let z=ease((t-c)/630)
 circle(p.x+(x-56-p.x)*z,p.y+(y-75-p.y)*z-62*Math.sin(z*3.14),15*(1-z),'#fff4a6')
 }
 }
}

function draw(){
 let {k,t,x,mark:m}=a,y=244,id=0,scroll=k==='stop'?210+a.scroll+28*(1-Math.max(0,1-t/420)**3):k==='run'?Math.max(0,t-180)*.325:0
 g.setTransform(mirror?-2:2,0,0,2,mirror?1280:0,0)
 g.fillStyle=dark?'#142435':'#e4efdf';g.fillRect(0,0,640,300)
 circle(479,76,47,dark?'#f7dfba':'#fff7da')
 for(let j=0;j<2;j++){
 g.fillStyle=(dark?['#213749','#2b4653']:['#cedecc','#afcdb9'])[j]
 for(let i=-1;i<8;i++){let p=i*120-scroll*(j+1)*.12%120;g.beginPath();g.moveTo(p-100,240);g.quadraticCurveTo(p,25+j*76,p+115,240);g.fill()}
 }
 g.fillStyle=dark?'#182d33':'#cfdec6';g.fillRect(0,239,640,61)
 g.fillStyle='#739582';for(let i=0;i<15;i++)g.fillRect(i*48-Math.max(0,scroll-210)%48,252,22,2)
 if(k==='stop'){
 let end=240+(x-110)/.325
 x=Math.max(110,x-.325*Math.max(0,t-240))
 id=t<90?5:t<180?4:t<240?3:t<end?36+Math.floor((t-240)/20)%24:t<end+90?3:2
 }
 
 if(k==='idle')id=[0,1,0,35][Math.floor(t/420)%4]
 if(k==='run'){x=110+Math.min(210,scroll);id=t<90?2:t<180?3:36+Math.floor((t-180)/20)%24}
 if(k==='jump'){let u=clamp((t-170)/600,0,1);y-=4*u*(1-u)*75;id=t<170?24:t<330?25:t<570?26:t<770?27:t<920?28:29}
 if(k==='hurt')id=[30,31,32,32,33,34][Math.min(5,Math.floor(t/145))]
 if(k==='combo'){let b=(a.miss||1130)+140
 id=t<140?3:t<515?36+Math.floor((t-140)/20)%24:t>=b?36+Math.floor((t-b)/20)%24:a.miss?14:t<670?13:t<775?14:t<920?13:t<1060?15:16
 if(t>b+520)id=2
 }
 if(k==='star')id=t<90?2:t<180?20:t<350?21:t<590?22:23
 if(k==='fire')id=t<190?18:t<390?19:t<890?19:23
 if(k==='black')id=t<220?18:t<610?19:t<1410?22:23
 g.fillStyle='#18252136';g.beginPath();g.ellipse(x,244,42,5,0,0,7);g.fill()
 scene(x,y,k,t,hp?id:32,m)
 skillFX(k,t,m,x,y)
 if(!form&&(k==='star'||k==='fire')&&m){
 let [l,c]=timing[k],u=(t-l)/(c-l),f=k==='fire'
 let sx=x+(f?17:58),sy=y-(f?102:90)
 if(u>=0&&u<1){g.save();g.translate(sx+(m.x-sx)*u,sy+(m.y-sy)*u-(f?0:65*u*(1-u)))
 if(f){g.rotate(Math.atan2(m.y-sy,m.x-sx)-Math.PI/2);flames(0,0,22);circle(0,0,15,'#ff6c1a');circle(0,0,9,'#ffde72')}
 else{g.rotate(t*.03);g.fillStyle='#1b1c2a';for(let j=0;j<4;j++){g.rotate(Math.PI/2);g.beginPath();g.moveTo(-5,0);g.lineTo(3,-15);g.lineTo(5,3);g.fill()}circle(0,0,3,'#bbc3cd')}g.restore()}
 if(f&&t>=c&&t<c+270)flames(m.x,m.y+20,33*(1-(t-c)/270))
 }
 if(a.flash!=null&&t-a.flash<180)circle(aim.x,aim.y,25+(t-a.flash)*.16,'#fff7c1',3)
 $('status').textContent=(k==='shift'?forms[a.from]+' → '+forms[a.dest]:names[k])+(holding?' · Đang ngắm':'')+'　'+result
 hud()
 $('auto').setAttribute('aria-pressed',auto);$('pause').textContent=paused?'Phát':'Tạm dừng'
}
let taps=0,timer,pointer
function clearTap(){clearTimeout(timer);taps=0}
function manual(k){clearTap();start(k)}
document.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>manual(b.dataset.a))
$('auto').onclick=()=>{if(winner)return;let on=!auto;manual('idle');auto=on;next=time;if(!started&&!winner){started=true;enemyReady=time+850}}
$('speed').onclick=()=>{rate=rate===1?.5:1;$('speed').textContent=rate===1?'1×':'0,5×'}
$('pause').onclick=()=>paused=!paused
$('step').onclick=()=>{paused=true;tick(20)}
$('flip').onclick=()=>mirror=!mirror
$('dark').onclick=()=>dark=!dark
$('near').onclick=()=>goal=289
$('far').onclick=()=>goal=495
$('reset').onclick=()=>reset(enemy,true)
document.querySelectorAll('[data-rival]').forEach(b=>b.onclick=()=>reset(b.dataset.rival))
reset(enemy)
function pos(e){let b=cv.getBoundingClientRect(),x=640*(e.clientX-b.left)/b.width;return {x:clamp(mirror?640-x:x,186,596),y:clamp(300*(e.clientY-b.top)/b.height,52,213)}}
function cancel(){clearTap();pointer=null;if(holding)manual('hurt')}
for(let el of [cv,$('hold')]){
 el.onpointerdown=e=>{
 if(pointer||e.button!==0)return
 el.setPointerCapture(e.pointerId)
 let p=pos(e),button=el!==cv
 pointer={id:e.pointerId,button,p}
 clearTimeout(timer)
 if(button)manual('black')
 else timer=setTimeout(()=>{manual('black');},260)
 }
 el.onpointermove=e=>{if(pointer?.id===e.pointerId&&!pointer.button){pointer.p=pos(e);}}
 el.onpointerup=e=>{
 if(pointer?.id!==e.pointerId)return
 let p=pointer;clearTimeout(timer)
 if(holding)release()
 else if(!p.button){if(++taps===3)manual('combo');else timer=setTimeout(()=>manual(taps===1?'star':'fire'),235)}
 pointer=null
 }
 el.onlostpointercapture=el.onpointercancel=e=>{if(e.pointerId===pointer?.id)cancel()}
}
window.onblur=cancel
window.onkeydown=e=>{
 let key=e.key
 if(e.repeat)return
 let k={1:'star',2:'fire',3:'black',4:'combo',Escape:'hurt'}[key];if(k)manual(k)
}
window.onkeyup=e=>{if(e.key==='3')release()}
let last,accumulator=0
function loop(now){
 if(!paused&&last!=null){
  accumulator+=Math.min(100,now-last)*rate
  while(accumulator>=10){tick(10);accumulator-=10}
 }
 last=now
 draw()
 requestAnimationFrame(loop)
}
Promise.all([base.decode(),run.decode(),art.decode(),...sheets.map(s=>s.decode())]).then(()=>requestAnimationFrame(loop))

