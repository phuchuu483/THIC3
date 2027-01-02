import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
const urls=Object.fromEntries(['child','teen','stride'].map(n=>['/assets/conan-'+n+'.webp','data:image/webp;base64,'+readFileSync('public/assets/conan-'+n+'.webp').toString('base64')]))
const {outputFiles}=await build({stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`
import {createRoot} from 'react-dom/client'
import {flushSync} from 'react-dom'
import {chargePower,aptxDuration,conanEnd} from './frontend/conan'
import {FighterStage} from './frontend/yokai-stage'
import {preview,loadForm,paintFighter} from './frontend/fighter-art'
import {fighters} from './pixel-pets.mjs'
const fighter=fighters.find(f=>f.sheet==='Conan')
const c=document.querySelector('canvas').getContext('2d')
async function play(){
 const art=[]
 await loadForm(fighter,0,art)
 const canvas=c.canvas
 document.title='Conan · Lumi Art Pro'
 document.body.style.cssText='background:#f8f5e9;color:#16392f;font:16px system-ui;margin:auto;max-width:960px;padding:16px;overflow:auto'
 canvas.style.cssText='width:100%;touch-action:none;background:linear-gradient(#ecfaff,#fffdf2);border-radius:22px;cursor:crosshair;box-shadow:0 10px 25px #294a3612'
 document.body.insertAdjacentHTML('afterbegin','<h2>Conan · Lumi Art Pro</h2><p>Giữ trên sân để tụ lực, rê đến đích rồi thả. Chuột phải để biến hình.</p>')
 const menu=document.getElementById('result')
 menu.innerHTML='<button>Ván trượt</button><button>Uống APTX-4869</button><button>Shinichi</button><button>1×</button><button>Đổi hướng</button>'
 const buttons=menu.querySelectorAll('button')
 buttons.forEach(b=>b.style.cssText='margin:14px 6px 0 0;padding:10px 14px;font:bold 15px system-ui;color:white;border-radius:20px;border:none;background:#17624f;cursor:pointer')
 let row=1,time=0,last=performance.now(),rate=1,dir=1,x=165,down=null,start=null,morph=null,power=0,target={x:790,y:310}
 function reset(r){row=r;down=start=morph=null;x=dir>0?165:795}
 function change(){reset(1);morph=time}
 buttons[0].onclick=()=>reset(1)
 buttons[1].onclick=change
 buttons[2].onclick=()=>reset(2)
 buttons[3].onclick=()=>{rate=rate===1?.5:1;buttons[3].textContent=rate+'×'}
 buttons[4].onclick=()=>{dir=-dir;reset(row)}
 function aim(e){
  const r=canvas.getBoundingClientRect()
  target={x:Math.max(0,Math.min(960,960*(e.clientX-r.left)/r.width)),y:Math.max(0,Math.min(500,540*(e.clientY-r.top)/r.height))}
  dir=target.x<x?-1:1
 }
 canvas.oncontextmenu=e=>{e.preventDefault();row===1?change():reset(1)}
 canvas.onpointerdown=e=>{
  if(e.button||!e.isPrimary||morph!==null||start!==null)return
  canvas.setPointerCapture(e.pointerId);down=time;aim(e)
 }
 canvas.onpointermove=e=>{if(down!==null&&e.isPrimary)aim(e)}
 canvas.onpointercancel=()=>{down=null}
 canvas.onpointerup=e=>{
  if(down===null||!e.isPrimary)return
  aim(e);power=chargePower(time-down);down=null;start=time
 }
 function draw(now){
  time+=(now-last)*rate;last=now
  if(morph!==null&&time-morph>=aptxDuration){row=2;morph=null}
  const landingX=Math.max(92,Math.min(868,target.x))
  if(start!==null&&time-start+610>=conanEnd(row,2)){start=null;if(row===1)x=landingX}
  const age=down!==null?Math.min(609,time-down):start!==null?610+time-start:0
  const shot=down!==null||start!==null?{age,power:down!==null?chargePower(time-down):power,slot:2,target,landingX}:undefined
  c.clearRect(0,0,960,540)
  c.fillStyle='#d1e9d9';c.fillRect(0,500,960,40)
  if(down!==null){c.strokeStyle='#1d7ca6';c.lineWidth=3;c.beginPath();c.arc(target.x,target.y,13,0,2*Math.PI);c.stroke()}
  paintFighter(c,{fighter,row,art,pos:{x,y:500},size:165,dir,time,quality:2,frame:0,shot,from:1,to:2,morph:morph===null?-1:(time-morph)/aptxDuration})
  requestAnimationFrame(draw)
 }
 requestAnimationFrame(draw)
}
async function show(){
 const art=[]
 await loadForm(fighter,0,art)
 if(location.hash==='#charge'){
 c.canvas.width=1200;c.canvas.height=780
 c.fillStyle='#fff9f0';c.fillRect(0,0,1200,780)
 for(const [row,times] of [[1,[400,845,1140,1345,1500,1660]],[0,[.07,.31,.41,.61,.78,1]],[2,[20,315,608,779,900,1185]]]){
 for(const [j,t] of times.entries()){
 c.save();c.translate(j*200,(row===1?0:row===0?1:2)*260)
 c.beginPath();c.rect(0,0,200,260);c.clip()
 const pos={x:row===0?100:row===1?58:58,y:240}
 paintFighter(c,{fighter,row,art,pos,size:row===1?109:row===2?117:145,dir:1,frame:0,time:t*2,quality:2,from:1,to:2,morph:row===0?t:-1,shot:row?{age:t,slot:2,target:{x:row===2?165:142,y:row===2?108:177}}:undefined})
 c.restore()
 }}
 return
 }
 for(let row=0;row<3;row++){
 if(location.hash==='#portraits'){
 paintFighter(c,{fighter,row,art,pos:{x:row*320+(row===2?130:160),y:302},size:row===2?242:286,dir:1,frame:0,time:0,quality:2,shot:row===2?{age:305,slot:0,target:{x:955,y:130}}:undefined})
 }else{
 const tmp=document.createElement('canvas');tmp.width=640;tmp.height=360
 const draw=await preview(tmp.getContext('2d'),fighter,row,'Kỹ năng')
 for(let slot=0;slot<3;slot++){
 draw(slot*2600+[[430,615,935],[500,690,900],[400,660,1000]][row][slot])
 c.drawImage(tmp,slot*320,row*180,320,180)
 }
 }
 }
}
function demo(){
 const narrow=location.hash==='#mobile'
 const w=narrow?390:960
 Object.defineProperty(window,'innerWidth',{value:w})
 Object.defineProperty(window,'innerHeight',{value:330})
 Object.defineProperty(document,'hidden',{value:false})
 window.IntersectionObserver=undefined
 const tasks=new Map()
 let id=0,done=false
 window.requestAnimationFrame=fn=>{
 tasks.set(++id,fn)
 if(!done){done=true;queueMicrotask(check)}
 return id
 }
 window.cancelAnimationFrame=n=>tasks.delete(n)
 const cast=[{fighter,lane:0,row:narrow?1:2,forms:[0,1,2],unlocked:true,cycle:()=>false}]
 function check(){
 const btn=document.querySelector('[data-pet="pet-conan"]')
 const canvas=document.querySelector('.kurama-fx')
 const pos=canvas.getContext('2d')
 const drawArc=pos.ellipse.bind(pos)
 let end=false
 pos.ellipse=(x,y,r,...rest)=>{
 const p=new DOMPoint(x,y).matrixTransform(pos.getTransform())
 if(Math.abs(p.x-(w-30))<1&&Math.abs(p.y-(narrow?324:80))<1)end=true
 drawArc(x,y,r,...rest)
 }
 btn.setPointerCapture=()=>{}
 let t=performance.now()
 function step(n){for(let i=0;i<n;i++){t+=25;const callbacks=[...tasks.values()];tasks.clear();for(const fn of callbacks)fn(t)}}
 function send(type,x,y){
 const e=new PointerEvent(type,{pointerId:2,isPrimary:true,button:0,clientX:x,clientY:y})
 Object.defineProperty(e,'timeStamp',{value:t})
 btn.dispatchEvent(e)
 }
 function snap(i){c.drawImage(canvas,0,i*180,w*.5,165)}
 step(4);send('pointerdown',w*.24,285);step(88)
 send('pointermove',w-70,150);step(5);snap(0)
 send('pointerup',w-30,80);step(narrow?27:8);snap(1)
 step(narrow?14:17);snap(2)
 document.getElementById('result').textContent=[w,btn.dataset.skill,'frame '+btn.dataset.frame,end?'PASS':'FAIL'].join(' / ')
 }
 flushSync(()=>createRoot(document.getElementById('root')).render(<FighterStage cast={cast} reduced={false} quality={2}/>))
}
if(['#mobile','#desktop'].includes(location.hash))demo();else if(location.hash==='#charge')show();else play()
`},jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'},bundle:true,write:false})
writeFileSync('LAP-Conan/charge-check.html','<!doctype html><meta charset="utf-8"><style>body{margin:0;overflow:hidden}.kurama-stage{opacity:0;position:absolute;top:0}</style><canvas width=960 height=540></canvas><div id="result"></div><div id="root"></div><script>const urls='+JSON.stringify(urls)+';const desc=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,"src");Object.defineProperty(HTMLImageElement.prototype,"src",{...desc,set(v){this.decode=()=>this.complete&&this.naturalWidth?Promise.resolve():new Promise((ok,err)=>{this.onload=ok;this.onerror=err});this.style.display="none";document.body.append(this);desc.set.call(this,urls[v]||v)}});'+outputFiles[0].text+'</script>')
