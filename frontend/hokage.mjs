const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n))
export const names=[['Rasengan','Ōdama Rasengan'],['Rasengan Kurama','Vĩ Thú Ngọc'],['Thủy Đoạn Ba','Thủy Long Đạn','Phi Lôi Thần Trảm']]
export const charge=t=>clamp((t-500)/1500)
export function gesture(ms,distance,drag=false){
 return drag||ms<500&&distance>8?'drag':ms<500?'tap':'hold'
}
export async function atlas(url='/assets/hokage-v1.webp'){
 const im=new Image()
 im.src=url
 await im.decode()
 return im
}
function line(c,color,width,draw){
 c.beginPath();draw();c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.stroke()
}
function ring(c,x,y,r,color,width=2){
 line(c,color,width,()=>c.arc(x,y,r,0,Math.PI*2))
}
function sphere(c,x,y,r,t,dark){
 c.save();c.translate(x,y);c.rotate(t*.005)
 const g=c.createRadialGradient(0,0,0,0,0,r*1.4)
 const colors=dark?['#e6acff','#7120c0','#12082b','#ff70fa','#ba5aff00']:['#fff','#78ffff','#098cf9','#caffff','#09afff00']
 ;[0,.28,.66,.7,1].forEach((v,i)=>g.addColorStop(v,colors[i]))
 c.fillStyle=g;c.fillRect(-r*2,-r*2,4*r,4*r)
 for(let i=0;i<9;i++){
  c.rotate(2.4)
  line(c,dark?'#e394ff99':'#ffffffcc',r*.06,()=>{
   c.moveTo(0,0);c.bezierCurveTo(r*.6,-r*.4,r*.85,r*.52,-r*.55,r*(.32+i*.075))
  })
 }
 c.restore()
}
function dragon(c,x,y,r,t,angle){
 c.save();c.translate(x,y);c.rotate(angle);c.scale(r/40,r/40)
 for(let i=20;i>=0;i--){
  const u=i/20,v=Math.sin(t*.009-i*.43)*25
  c.fillStyle='#127ec8';c.beginPath();c.arc(-i*6,v,2+17*(1-u),0,7);c.fill()
  ring(c,-i*6,v,2+16*(1-u),'#7ff9ff',2)
  ring(c,-i*6,v-20,1+i%3,'white',1)
 }
 c.translate(0,Math.sin(t*.009)*25)
 const head=new Path2D('M-12 -7 L-40 -41 L-3 -23 L-9 -40 L12 -17 L32 -11 L35 0 L8 2 L32 12 L15 19 L-18 13 L-34 24 Z')
 c.fillStyle='#18bde6';c.fill(head);c.strokeStyle='#dfffff';c.lineWidth=3;c.stroke(head)
 c.fillStyle='#062f61';c.fill(new Path2D('M-9 -16 L10 -8 L3 -5 Z'))
 c.fillStyle='white';c.fill(new Path2D('M23 0 L28 0 L24 7 Z'))
 c.restore()
}
export function paint(c,img,p,t,reduced=false){
 const {x,y,s,dir,row,shot,run=0,morph=0}=p
 const age=shot?t-shot.start:0,loading=shot?.loading
 const frame=p.greeting?4:shot?(loading||age<140?4:age<430?5:0):run?[1,2,3,2][Math.floor(run*5)%4]:0
 const time=reduced?0:t
 c.save();c.translate(x,y);c.scale(dir,1)
 c.fillStyle='#19224233';c.beginPath();c.ellipse(0,-.025*s,.28*s,.04*s,0,0,7);c.fill()
 if(row===1||morph||run){
  c.save();c.globalAlpha=morph?1:.62
  for(let i=0;i<9;i++){
   const f=(time/820+i/9)%1
   const a=(i%2?1:-1)*s*(.26+.12*Math.sin(i+f*4))
   line(c,row===2?'#24d9ff':'#ffb909',s*.022,()=>{c.moveTo(a,-s*f);c.lineTo(a-(run?.2:.04)*s,-s*(f-.06))})
  }
  c.restore()
 }
 if(row===1&&shot?.slot===1&&(loading||age<430)){
  const strength=(.35+.65*shot.power)*(loading?1:clamp(1-age/430))
  c.save();c.translate(0,-s*.28);c.scale(s*strength,s*strength)
  for(let i=0;i<9;i++){
   c.save();c.rotate(-1.27+i*.235+.055*Math.sin(time*.006+i))
   const tail=new Path2D('M0 0 Q-.18 -.49 0 -.81 Q.13 -1 .04 -1.28 Q.25 -1.07 .12 -.7 Q.03 -.43 .05 0 Z')
   c.fillStyle='#ff9405bd';c.fill(tail);c.lineWidth=.021;c.strokeStyle='#ffeb74';c.stroke(tail);c.restore()
  }
  c.restore()
 }
 c.drawImage(img,frame*240,row*240,240,240,-s*.5,-s*.95,s,s)
 if(morph)ring(c,0,-s*.49,s*morph*.7,'#ffda32',s*.08)
 c.restore()
 if(!shot)return
 const {to,slot,power}=shot
 const k=loading?0:clamp((age-140)/490)
 const a=loading?0:clamp(age/140)
 const offset=slot===1?s*(row===2?.50+.12*power:.14+.24*power):s*.08
 const origin=shot.origin??{x:x+dir*s*((row===2?.07:.28)+a*(row===2?.29:.13))+dir*offset,y:y-s*(row===2?.43:.47)}
 if(!loading&&age>=140&&!shot.origin)shot.origin=origin
 const X=origin.x+(to.x-origin.x)*k,Y=origin.y+(to.y-origin.y)*k
 const color=row===1&&slot===1?'#c951ff':'#39e1ff'
 const r=s*(slot===1?.15+.24*power:.11)
 if(loading)ring(c,to.x,to.y,8,color)
 if(k>=1){
  const f=clamp((age-630)/340)
  c.save();c.globalAlpha=1-f
  for(let i=0;i<3;i++)ring(c,X,Y,r*(.45+f*(1+i*.6)),i===1?'white':color,3)
  c.restore()
 }else if(slot===2){
  line(c,'#b4faff',6,()=>{c.moveTo(x,y-s*.5);c.lineTo(X,Y)})
  line(c,'white',3,()=>{c.moveTo(X-16,Y+23);c.lineTo(X+16,Y-23)})
 }else if(row===2&&slot===1){
  c.save();c.translate(X,Y);c.scale(dir,1);dragon(c,0,0,r*.76,time,loading?0:Math.atan2(to.y-origin.y,Math.max(60,(to.x-origin.x)*dir)));c.restore()
 }else if(row===2){
  for(const [w,col] of [[7,'#199ae5'],[3,'#a1fff9'],[1,'white']])
   line(c,col,w,()=>{c.moveTo(origin.x,origin.y);c.lineTo(X,Y)})
 }else{
  sphere(c,X,Y,r,time,row===1&&slot===1)
 }
}
export async function previewHokage(c,sheet,row,mode){
 const im=await atlas()
 return t=>{
  c.clearRect(0,0,640,360)
  const travel=mode==='Di chuyển',swap=mode==='Biến hình',u=t%3400
  const x=travel?120+400*(1-Math.abs(1-t%4000/2000)):swap?320:138
  const slot=Math.floor(t/3400)%(sheet==='Tobirama'?3:2)
  const delay=slot===1?2000:600
  paint(c,im,{x,y:308,s:240,dir:travel&&t%4000>2000?-1:1,
   row:sheet==='Tobirama'?2:swap?Number(u>850&&u<2550):row,
   morph:swap?clamp(1-Math.abs(u%1700-850)/350):0,
   run:travel?t/1200:0,shot:!travel&&!swap&&u>=300&&u<delay+970?
   {start:t-u+delay,slot,loading:u<delay,power:slot===1?charge(u):0,to:{x:510,y:138}}:null},t)
 }
}

export async function mountHokage(root,members,signal,reduced=false,quality=1,url){
 const img=await atlas(url)
 if(signal.aborted)return
 const canvas=root.querySelector('canvas'),c=canvas.getContext('2d')
 const pets=members().map((m,i)=>({i,b:root.querySelectorAll('button')[i],row:m.fighter.sheet==='Tobirama'?2:m.row,
  dir:m.lane?-1:1,lane:m.lane,ready:0,run:0,next:performance.now()+4200}))
 const listen=(el,type,fn)=>el.addEventListener(type,fn,{signal})
 const box=()=>canvas.getBoundingClientRect()
 let w,h,s,raf,last=0
 function layout(){
  const nav=document.querySelector('.ph-nav')?.getBoundingClientRect()
  const old=w
  w=root.clientWidth||innerWidth;h=Math.min(root.clientHeight||innerHeight,nav?.top>0?nav.top:innerHeight)
  s=Math.min(w<720?86:120,w/3.8,h/3)
  const d=Math.min(devicePixelRatio||1,[1,1.4,2][quality]??1)
  canvas.width=w*d;canvas.height=h*d;canvas.style.width=w+'px';canvas.style.height=h+'px'
  c.setTransform(d,0,0,d,0,0)
  for(const p of pets){
   p.x=clamp(old?p.x*w/old:w*(p.lane?.76:.24),s*.52,w-s*.52)
   p.s=s;p.y=h-6;p.b.style.width=s*.78+'px';p.b.style.height=s*.94+'px'
   p.b.hidden=false
  }
 }
 layout()
 listen(window,'resize',layout);listen(window,'lumi-pet-layout',layout)
 function cancel(p){
  if(p.shot?.loading)p.shot=null
  p.press=null
 }
 const point=e=>({x:e.clientX-box().left,y:e.clientY-box().top})
 function aim(p,q){
  if(Math.abs(q.x-p.x)<s*.42&&q.y>p.y-s){
   const dir=p.x<s*1.25?1:p.x>w-s*1.25?-1:p.dir
   return {x:clamp(p.x+dir*s*2,12,w-12),y:p.y-s*1.5}
  }
  return {x:clamp(q.x,12,w-12),y:clamp(q.y,12,h-12)}
 }
 function cast(p,slot,t,to,power=0,loading=false){
  p.dir=to.x>=p.x?1:-1;p.shot={slot,start:t,to,power,loading};p.next=t+4200
 }
 function alternate(p){
  if(p.press||p.shot||p.swap)return
  if(p.row===2)cast(p,2,performance.now(),aim(p,p))
  else members()[p.i].cycle(p.row)
 }
 for(const p of pets){
  const b=p.b
  listen(b,'contextmenu',e=>{e.preventDefault();alternate(p)})
  listen(b,'pointerdown',e=>{
   if(e.button!==0||p.press||p.shot||p.swap)return
   e.preventDefault();b.setPointerCapture(e.pointerId)
   const q=point(e)
   p.press={id:e.pointerId,t:e.timeStamp,q,from:q,x:p.x,y:p.y}
   p.next=e.timeStamp+4200;p.run=0
  })
  function move(e){
   const a=p.press
   if(!a||a.id!==e.pointerId)return
   a.q=point(e)
   const dx=a.q.x-a.from.x,dy=a.q.y-a.from.y
   a.drag=gesture(e.timeStamp-a.t,Math.hypot(dx,dy),a.drag)==='drag'
   if(a.drag){
    p.x=clamp(a.x+dx,s*.52,w-s*.52);p.y=clamp(a.y+dy,s,h-6)
   }
  }
  listen(b,'pointermove',move)
  listen(b,'pointerup',e=>{
   const a=p.press
   if(!a||a.id!==e.pointerId)return
   move(e);cancel(p)
   if(a.drag){p.next=e.timeStamp+3500;return}
   const ms=e.timeStamp-a.t,slot=Number(ms>=500)
   if(slot&&e.timeStamp<p.ready)return
   if(slot)p.ready=e.timeStamp+10000
   cast(p,slot,e.timeStamp,aim(p,a.q),charge(ms))
  })
  for(const type of ['pointercancel','lostpointercapture'])listen(b,type,e=>{if(e.pointerId===p.press?.id)cancel(p)})
  listen(b,'click',e=>{if(!e.detail&&!p.press&&!p.shot)cast(p,0,performance.now(),aim(p,p))})
  listen(b,'keydown',e=>{if(e.key==='m')alternate(p)})
 }
 for(const name of ['blur','keydown','visibilitychange'])listen(name==='visibilitychange'?document:window,name,e=>{
  if(name!=='keydown'||e.key==='Escape')pets.forEach(cancel)
 })
 function tick(t){
  raf=requestAnimationFrame(tick)
  if(last&&t-last<(reduced?49:quality===0?32:15))return
  const dt=Math.min(40,t-last);last=t
  const hidden=!!document.querySelector('dialog[open],[aria-modal=true]:not([hidden])')
  root.style.visibility=hidden?'hidden':''
  if(hidden){pets.forEach(cancel);return}
  c.clearRect(0,0,w,h)
  for(const p of pets){
   const desired=members()[p.i].row
   if(p.row!==2&&p.row!==desired&&!p.swap){
    cancel(p);p.shot=null;p.swap=t;p.next=t+4000
   }
   if(p.swap){
    const f=reduced?1:clamp((t-p.swap)/630)
    p.morph=Math.sin(f*Math.PI)
    if(f>=.5)p.row=desired
    if(f===1){p.swap=0;p.morph=0}
   }
   const a=p.press
   if(a&&!a.drag&&t-a.t>=500&&t>=p.ready)cast(p,1,t,aim(p,a.q),charge(t-a.t),true)
   if(p.shot&&!p.shot.loading&&t-p.shot.start>=970)p.shot=null
   if(!a&&!p.shot)p.y=Math.min(h-6,p.y+dt*.8)
   if(!reduced&&!a&&!p.shot&&!p.swap&&t>p.next){
    const lo=p.lane?w*.56:s*.54,hi=p.lane?w-s*.54:w*.44
    if(p.x<=lo)p.dir=1
    if(p.x>=hi)p.dir=-1
    const distance=dt*.0012*s
    p.x=clamp(p.x+p.dir*distance,s*.5,w-s*.5);p.run+=distance/s
    if(t>p.next+1050){p.run=0;p.next=t+5300}
   }else p.run=0
   p.b.style.transform='translate('+(p.x-s*.39)+'px,'+(p.y-s*.94)+'px)'
   const tip=names[p.row][0]+' · Giữ trái — '+names[p.row][1]+' · Chuột phải — '+(p.row===2?names[2][2]:'Đổi dạng')
   const left=Math.ceil((p.ready-t)/1000)
   const label=tip+(left>0?' · Hồi '+left+'s':'')
   if(p.b.title!==label)p.b.title=label
   const greet=!reduced&&pets.length===2&&t%18000<1750&&pets.every(q=>!q.press&&!q.shot&&!q.swap&&!q.run)
   p.greeting=greet
   if(greet){
    p.dir=p.x<pets[1-p.i].x?1:-1
    c.fillStyle="#ffb52d";c.font="bold 20px system-ui";c.fillText("✦",p.x-8,p.y-s*(1.08+.05*Math.sin(t*.009)))
   }
   paint(c,img,p,t,reduced)
   if(left>0||p.shot?.loading){
    const f=left>0?1-(p.ready-t)/10000:p.shot.power
    const y=p.y-s*.96
    line(c,'#162743',5,()=>{c.moveTo(p.x-26,y);c.lineTo(p.x+26,y)})
    line(c,left>0?'#ffbb44':'#36eaff',3,()=>{c.moveTo(p.x-26,y);c.lineTo(p.x-26+52*f,y)})
   }
  }
 }
 raf=requestAnimationFrame(tick)
 signal.addEventListener('abort',()=>cancelAnimationFrame(raf),{once:true})
}
