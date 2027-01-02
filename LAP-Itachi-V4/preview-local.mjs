import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
const {outputFiles}=await build({stdin:{resolveDir:process.cwd(),contents:`
import {previewNinja} from './frontend/shinobi'
import {ninjaSkill} from './frontend/ninjaSkills'
const canvas=document.querySelector('canvas')
const ctx=canvas.getContext('2d')
const forms=['Akatsuki','Mangekyou','Susanoo']
const modes=['Kỹ năng','Biến hình','Di chuyển']
let row=0,mode=0,slot=0,speed=1,paused=matchMedia('(prefers-reduced-motion: reduce)').matches
const el=id=>document.getElementById(id)
const buttons=(id,labels,set,index)=>el(id).replaceChildren(...labels.map((name,i)=>{
 const b=document.createElement('button')
 b.textContent=name
 b.setAttribute('aria-pressed',i===index)
 b.onclick=()=>{set(i);refresh()}
 return b
}))
let generation=0,render,t=0,last=0
async function refresh(){
 const version=++generation
 buttons('forms',forms,i=>{row=i;slot=0;if(!row&&mode===1)mode=0},row)
 buttons('modes',modes,i=>{mode=i;if(!row&&i===1)row=1},mode)
 buttons('skills',mode===0?[0,1,2].map(i=>ninjaSkill('Itachi',row,i).name):[],i=>slot=i,slot)
 const draw=await previewNinja(ctx,'Itachi',row,modes[mode])
 if(version!==generation)return
 t=paused?1100:0;render=draw
}
function loop(ms){
 if(!paused)t=(t+Math.min(80,ms-last)*speed)%2550
 last=ms
 if(render)render(slot*2550+t)
 requestAnimationFrame(loop)
}
el('pause').onclick=()=>{paused=!paused;el('pause').textContent=paused?'Phát':'Tạm dừng'}
el('pause').textContent=paused?'Phát':'Tạm dừng'
el('speed').onclick=()=>{speed=speed===1?.5:1;el('speed').textContent=speed===1?'1×':'0,5×'}
el('step').onclick=()=>{paused=true;el('pause').textContent='Phát';t=(t+20)%2550}
refresh();requestAnimationFrame(loop)
`},bundle:true,write:false})
let js=outputFiles[0].text
const urls=Object.fromEntries(['base','run','forms'].map(name=>['/assets/shinobi-itachi-'+name+'.webp','data:image/webp;base64,'+readFileSync('public/assets/shinobi-itachi-'+name+'.webp').toString('base64')]))
writeFileSync('LAP-Itachi-V4/Itachi-Lumi.html',`<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Itachi · Lumi</title><style>body{max-width:760px;margin:5vh auto;padding:12px;background:#faf7ee;color:#164837;font:16px system-ui}button{font:600 15px system-ui;padding:10px 13px;border-radius:12px;border:1px solid #b4c6bd;color:inherit;background:white;margin:4px;cursor:pointer}button[aria-pressed=true]{background:#164837;color:white}canvas{display:block;width:100%;margin:16px auto;background:linear-gradient(#e4efdf,#cfdec6);border-radius:24px}small{letter-spacing:3px}h1{margin:8px 0 16px}</style><small>LUMI ART PRO</small><h1>Itachi Uchiha</h1><nav id="forms"></nav><canvas width="640" height="360"></canvas><nav id="modes"></nav><nav id="skills"></nav><hr><button id="pause"></button><button id="speed">1×</button><button id="step">+20 ms</button><script>const urls=${JSON.stringify(urls)};const desc=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,"src");Object.defineProperty(HTMLImageElement.prototype,"src",{...desc,set(v){desc.set.call(this,urls[v]||v)}});${js}</script></html>`)
