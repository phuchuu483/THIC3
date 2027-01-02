import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
const urls={'/assets/kid-motion.webp':'data:image/webp;base64,'+readFileSync('public/assets/kid-motion.webp').toString('base64')}
const {outputFiles}=await build({stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`
import {createRoot} from 'react-dom/client'
import {flushSync} from 'react-dom'
import {FighterStage} from './frontend/yokai-stage'
import {preview,loadForm,paintFighter} from './frontend/fighter-art'
import {fighters} from './pixel-pets.mjs'
const fighter=fighters.find(f=>f.sheet==='Kid')
const c=document.querySelector('canvas').getContext('2d')
async function show(){
 const art=[]
 await loadForm(fighter,0,art)
 if(location.hash==='#cards'){
  for(const row of [0,1]){
   paintFighter(c,{fighter,row,art,pos:{x:row?493:211,y:row?362:282},dir:1,size:row?170:248,frame:0,time:0,quality:2})
  }
 }else{
  for(const row of [0,1]){
   const tmp=document.createElement('canvas');tmp.width=640;tmp.height=360
   const draw=await preview(tmp.getContext('2d'),fighter,row,'Kỹ năng')
   for(let i=0;i<3;i++){
    draw(i*2600+[[380,595,920],[395,701,1020]][row][i])
    c.drawImage(tmp,i*320,row*180,320,180)
   }
   const morph=await preview(tmp.getContext('2d'),fighter,1,'Biến hình')
   for(let i=0;i<3;i++){
    morph(240+i*550)
    c.drawImage(tmp,i*320,360,320,180)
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
 const cast=[{fighter,lane:0,row:0,forms:[0],unlocked:false,cycle:row=>{cast[0].row=1-row;return true}}]
 function check(){
 const btn=document.querySelector('[data-pet="pet-kid"]')
 const canvas=document.querySelector('.kurama-fx')
 const pos=canvas.getContext('2d')
 const drawArc=pos.ellipse.bind(pos)
 let end=false
 pos.ellipse=(x,y,r,...rest)=>{
 const p=new DOMPoint(x,y).matrixTransform(pos.getTransform())
 if(Math.abs(p.x-(w-30))<1&&Math.abs(p.y-80)<1)end=true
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
 step(5)
 function toggle(){btn.dispatchEvent(new MouseEvent('contextmenu'));step(65)}
 toggle()
 const locked=btn.dataset.form==='0'
 cast[0].forms.push(1);cast[0].unlocked=true
 if(narrow)toggle()
 send('pointerdown',w*.24,285);step(88)
 send('pointermove',w-70,150);step(5);snap(0)
 send('pointerup',w-30,80);step(14);snap(1)
 step(narrow?17:12);snap(2)
 const name=btn.dataset.skill
 step(50)
 toggle()
 const switched=btn.dataset.form===(narrow?'0':'1')
 send('pointerdown',w*.24,285);step(40);send('pointercancel',w*.24,285);step(5)
 const cancelled=!btn.dataset.skill
 toggle()
 const returned=btn.dataset.form===(narrow?'1':'0')
 document.getElementById('result').textContent=[w,name,'locked '+locked,'switch '+switched,'cancel '+cancelled,'return '+returned,locked&&switched&&cancelled&&returned&&end?'PASS':'FAIL'].join(' / ')
 }
 flushSync(()=>createRoot(document.getElementById('root')).render(<FighterStage cast={cast} reduced={false} quality={2}/>))
}
if(['#mobile','#desktop'].includes(location.hash))demo();else show()
`},jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'},bundle:true,write:false})
writeFileSync((process.env.TEMP||'/tmp')+'/kid-lumi.html','<!doctype html><meta charset="utf-8"><style>body{margin:0;overflow:hidden}.kurama-stage{opacity:0;position:absolute;top:0}</style><canvas width=960 height=540></canvas><div id="result"></div><div id="root"></div><script>const urls='+JSON.stringify(urls)+';const desc=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,"src");Object.defineProperty(HTMLImageElement.prototype,"src",{...desc,set(v){this.decode=()=>this.complete&&this.naturalWidth?Promise.resolve():new Promise((ok,err)=>{this.onload=ok;this.onerror=err});this.style.display="none";document.body.append(this);desc.set.call(this,urls[v]||v)}});'+outputFiles[0].text+'</script>')
