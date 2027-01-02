import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
const urls=Object.fromEntries(['conan-child','conan-teen','conan-stride','kid-motion'].map(n=>['/assets/'+n+'.webp','data:image/webp;base64,'+readFileSync('public/assets/'+n+'.webp').toString('base64')]))
const {outputFiles}=await build({stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`
import {createRoot} from 'react-dom/client'
import {flushSync} from 'react-dom'
import {FighterStage} from './frontend/yokai-stage'
import {paintConan} from './frontend/conan'
import {preview} from './frontend/fighter-art'
import {fighters} from './pixel-pets.mjs'
const qs=new URLSearchParams(location.search)
const check=qs.has('test'),width=Number(qs.get('test'))||innerWidth
// No navigation bar in this standalone page. The stage already listens to window resize.
window.ResizeObserver=class {observe(){} disconnect(){}}
const stage=document.getElementById('stage')
const filter=['Conan','Kid']
if(qs.has('flip'))filter.reverse()
const cast=filter.map((s,lane)=>{
 const fighter=fighters.find(f=>f.sheet===s)
 const forms=qs.has('locked')?[0]:s==='Conan'?[0,1,2]:[0,1]
 return {fighter,lane,row:0,forms,unlocked:forms.length>1,cycle(row){
  this.row=forms[(forms.indexOf(row)+1)%forms.length];return true
 }}
})
const bySheet=s=>cast.find(m=>m.fighter.sheet===s)
const canvas=document.querySelector('#proof')
const c=canvas.getContext('2d')
async function runs(){
 if(qs.has('shinichi')){
  canvas.width=960;canvas.height=260
  const teen=new Image()
  teen.src='/assets/conan-teen.webp'
  await teen.decode()
  const dir=qs.has('flip')?-1:1
  c.fillStyle='#a0bcde';c.fillRect(0,237,960,2)
  for(const [i,frame] of [0,4,4,4,4,30].entries()){
   paintConan(c,{art:[null,teen],row:2,dir,size:165,frame,time:0,distance:.36+i*.21,pos:{x:80+i*160,y:240}})
  }
  return
 }
 const tmp=document.createElement('canvas');tmp.width=640;tmp.height=360
 for(let i=0;i<3;i++){
  const draw=await preview(tmp.getContext('2d'),bySheet('Conan').fighter,i,'Di chuyển')
  for(let j=0;j<6;j++){
   const t=i===1?[120,340,520,790,950,1190][j]:[310,438,530,620,695,769][j]
   draw(t)
   const x=147+350*(1-Math.cos(Math.PI*t/1300))/2
   c.drawImage(tmp,x-114,84,228,234,j*180,i*185,180,185)
  }
 }
}
let speed=1
if(check){
 document.body.classList.add('test')
 Object.defineProperty(window,'innerWidth',{value:width})
 Object.defineProperty(window,'innerHeight',{value:420})
 Object.defineProperty(document,'hidden',{value:false})
 window.IntersectionObserver=undefined
 const tasks=new Map()
 let id=0
 window.requestAnimationFrame=fn=>{tasks.set(++id,fn);if(id===1)queueMicrotask(simulate);return id}
 window.cancelAnimationFrame=id=>tasks.delete(id)
 function simulate(){
  const get=s=>document.querySelector('[data-pet="pet-'+s+'"]').dataset
  const conan=get('conan'),kid=get('kid')
  const seen=new Map(),skills=new Set()
  let clashStart=-1
  const art=document.querySelector('.kurama-fx')
  let t=performance.now(),counter=0
  const step=qs.has('slow')?25:50
  for(let n=0;n<105000;n+=step){
   t+=step
   const callbacks=[...tasks.values()];tasks.clear()
   for(const fn of callbacks)fn(t)
   if(conan.action!=='duel'||kid.action!=='duel')continue
   const key=conan.form+':'+kid.form
   if(!seen.has(key))seen.set(key,new Set())
   for(const actor of [kid,conan])if(actor.skill){seen.get(key).add(actor.skill);skills.add(actor.skill)}
   if(conan.skill&&kid.skill){if(clashStart<0)clashStart=n}else clashStart=-1
   const capture=qs.has('melee')?['19','22'].includes(conan.frame)&&!kid.skill:clashStart>=0&&n-clashStart>=945
   if(capture&&counter===seen.size-1){
    const crop=Math.min(width,902),height=Math.min(420,crop*.64)
    const dy=360*height/crop
    c.drawImage(art,(width-crop)/2,420-height,crop,height,counter%3*360,Math.floor(counter/3)*280+230-dy,360,dy)
    c.fillStyle='#163869';c.font='bold 14px system-ui'
    c.fillText(['Conan','Ván trượt','Shinichi'][+conan.form]+'  ×  '+(+kid.form?'Tàu lượn':'Kaito Kid'),counter%3*360+65,Math.floor(counter/3)*280+263)
    counter++
   }
  }
  const count=qs.has('locked')?1:6
  const ok=counter===count&&seen.size===count&&[...seen.values()].every(s=>s.size===6)
  document.getElementById('result').textContent=[ok?'PASS':'FAIL',width,step,counter,skills.size,JSON.stringify([...seen].map(([k,v])=>[k,v.size]))].join(' / ')
 }
}else{
 // Keep preview playback and pointer timestamps on the same clock.
 let then=performance.now(),clock=then
 function stamp(){
  const now=performance.now()
  clock+=(now-then)*speed;then=now;return clock
 }
 window.IntersectionObserver=undefined
 if(navigator.webdriver||navigator.userAgent.includes('HeadlessChrome'))Object.defineProperty(document,'hidden',{value:false})
 window.requestAnimationFrame=fn=>setTimeout(()=>{
  fn(stamp())
  const src=document.querySelector('.kurama-fx')
  if(!src)return
  if(canvas.width!==src.width||canvas.height!==src.height){
   canvas.width=src.width;canvas.height=src.height
  }
  c.clearRect(0,0,canvas.width,canvas.height)
  c.drawImage(src,0,0)
 },17)
 window.cancelAnimationFrame=clearTimeout
 for(const name of ['pointerdown','pointermove','pointerup']){
  document.addEventListener(name,e=>Object.defineProperty(e,'timeStamp',{value:stamp()}),true)
 }
 document.getElementById('motion').onclick=()=>{if(qs.has('travel'))qs.delete('travel');else qs.set('travel','1');location.search=qs}
 document.getElementById('speed').onclick=e=>{speed=speed===1?.5:1;e.target.textContent=speed===1?'1×':'0,5×'}
 document.getElementById('flip').onclick=()=>{if(qs.has('flip'))qs.delete('flip');else qs.set('flip','1');location.search=qs}
}
if(qs.has('runs'))runs()
else if(qs.has('travel')){
 document.body.classList.add('travel')
 document.getElementById('motion').textContent='Xem giao đấu'
 document.querySelector('p').textContent='Conan  ·  Ván trượt điện  ·  Shinichi Kudo'
 document.getElementById('flip').hidden=true
 canvas.width=640;canvas.height=840
 const tmp=document.createElement('canvas');tmp.width=640;tmp.height=360
 const g=tmp.getContext('2d')
 Promise.all([0,1,2].map(i=>preview(g,bySheet('Conan').fighter,i,'Di chuyển'))).then(draw=>{
  function tick(t){
   c.clearRect(0,0,640,840)
   draw.forEach((paint,i)=>{
    paint(t)
    c.fillStyle='#547aaf';c.fillRect(0,i*280+253,640,2)
    c.drawImage(tmp,0,58,640,280,0,i*280,640,280)
   })
   requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
 })
}
else flushSync(()=>createRoot(stage).render(<FighterStage cast={cast} reduced={false} quality={2}/>))
`},jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'},bundle:true,write:false})
writeFileSync('LAP-Conan/Conan-Kid.html','<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Conan × Kaito Kid</title><style>body{margin:0;overflow:hidden;color:#183659;background:linear-gradient(#abbcec,#e8f5ff 78%,#bcd2ef);height:100dvh;text-align:center;font:15px system-ui}header{padding:4vh 12px}h1{margin:4px 0 12px}button{border:none;border-radius:18px;background:#193863;color:white;font:inherit;padding:7px 16px}.kurama-fx,.kurama-grip{position:fixed;left:0;top:0;pointer-events:none}.kurama-grip{pointer-events:auto;background:transparent;touch-action:none;cursor:grab}body:not(.travel,.test) #proof{display:block;position:absolute;inset:0;width:100%;height:100%;pointer-events:none}.kurama-fx,.test header,.test .kurama-stage{display:none}.test #proof{display:block}.travel #proof{display:block;width:min(98vw,calc((100dvh - 192px)*.76));margin:auto}.travel header{padding:12px}button{cursor:pointer}body:not(.test,.travel):after{content:"";position:fixed;bottom:0;left:0;right:0;height:6px;background:#7394c3;pointer-events:none}.test{background:#e4f0ff}</style><header><strong>LUMI ART PRO</strong><h1>Conan × Kaito Kid</h1><button id="motion">Xem di chuyển</button> <button id="flip">Đổi bên</button> <button id="speed">1×</button><p>Chuột phải để đổi dạng. Giữ nhân vật, rê rồi thả để tung chiêu.</p></header><div id="stage"></div><canvas id="proof" width="1080" height="560"></canvas><div id="result"></div><script>window.onerror=(m)=>document.getElementById("result").textContent=m;const urls='+JSON.stringify(urls)+';const desc=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,"src");Object.defineProperty(HTMLImageElement.prototype,"src",{...desc,set(v){if(urls[v]){this.decode=()=>this.complete&&this.naturalWidth?Promise.resolve():new Promise((ok,err)=>{this.onload=ok;this.onerror=err});this.style.display="none";document.body.append(this)}desc.set.call(this,urls[v]||v)}});'+outputFiles[0].text+'</script></html>')
