import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
const images=['action-rest',...Array.from({length:8},(_,i)=>'shinobi-'+i),...['base','run','forms'].map(k=>'shinobi-itachi-'+k)]
const urls=Object.fromEntries(images.map(name=>['/assets/'+name+'.webp','data:image/webp;base64,'+readFileSync('public/assets/'+name+'.webp').toString('base64')]))
const {outputFiles}=await build({stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`
import {flushSync} from 'react-dom'
import {createRoot} from 'react-dom/client'
import {FighterStage} from './frontend/yokai-stage'
import {fighters} from './pixel-pets.mjs'
const hash=location.hash
const cast=[hash.includes('sasuke')?'Sasuke':'Naruto','Itachi'].map((sheet,lane)=>{
 const forms=sheet==='Sasuke'?[1,0,2]:hash.includes('base')?[0]:[0,1,2]
 return {fighter:fighters.find(f=>f.sheet===sheet),lane,row:forms[0],forms,unlocked:forms.length>1,cycle:()=>false}
})
const tasks=new Map()
let id=0,done=false
Object.defineProperty(document,"hidden",{value:false});window.IntersectionObserver=undefined; document.querySelector("pre").textContent="mounted";Object.defineProperty(window,"innerWidth",{value:hash.includes("naruto")?390:960})
window.requestAnimationFrame=fn=>{
 tasks.set(++id,fn)
 if(!done){done=true;queueMicrotask(check)}
 return id
}
window.cancelAnimationFrame=n=>tasks.delete(n)
function check(){
 const btn=document.querySelector('[data-pet="pet-itachi"]')
 const rows=new Set(),skills=new Set()
 let t=performance.now(),pics=[],captureAt=-1
 window.dispatchEvent(new Event('lumi-duel'))
 for(let i=0;i<900;i++){
 t+=32
 const pending=[...tasks.values()];tasks.clear()
 for(let fn of pending)fn(t)
 if(!btn.dataset.form)continue
 rows.add(btn.dataset.form)
 if(btn.dataset.skill&&!skills.has(btn.dataset.skill)){
  skills.add(btn.dataset.skill);captureAt=i+34
 }
 if(i===captureAt&&pics.length<3){
   const canvas=document.querySelector('canvas')
   const img=new Image();img.src=canvas.toDataURL();img.style.cssText="display:block;margin-top:-"+(innerHeight-180)+"px;width:"+innerWidth+"px";pics.push(img)
 }
 }
 document.querySelector("canvas").style.display="none";for(const img of pics){const box=document.createElement("div");box.style.cssText="height:180px;overflow:hidden;border-bottom:1px solid #dbceba";box.append(img);document.body.append(box)};const ok=rows.size===cast[1].forms.length&&skills.size>=3
 document.body.dataset.result=ok?'pass':'failed'
 document.querySelector('pre').textContent=[document.body.dataset.result,innerWidth,[...rows],[...skills]].join(' / ')
}
flushSync(()=>createRoot(document.getElementById('root')).render(<FighterStage cast={cast} reduced={false} quality={2}/>))
`},jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'},bundle:true,write:false})
writeFileSync('LAP-Itachi-V4/home.html','<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#fff8ee}canvas,button{position:absolute;top:0;left:0}button{opacity:0}</style><pre>loading</pre><div id="root"></div><script>console.warn=(...a)=>document.querySelector("pre").textContent=a.join(" ");window.onunhandledrejection=e=>document.querySelector("pre").textContent=String(e.reason);window.onerror=(e)=>document.querySelector("pre").textContent=String(e);const urls='+JSON.stringify(urls)+';const desc=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,"src");Object.defineProperty(HTMLImageElement.prototype,"src",{...desc,set(v){this.decode=()=>this.complete&&this.naturalWidth?Promise.resolve():new Promise((ok,err)=>{this.onload=ok;this.onerror=err});this.style.display="none";document.body.append(this);document.querySelector("pre").textContent=v.split("?")[0];desc.set.call(this,urls[v.split("?")[0]]||v)}});'+outputFiles[0].text+'</script>')






