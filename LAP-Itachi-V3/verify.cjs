const fs=require('fs')
const src=fs.readFileSync('Itachi-V3.html','utf8')
let html=src.replace('then(()=>requestAnimationFrame(loop))',`then(()=>{
document.body.style='padding:0;margin:0;max-width:none;display:grid;grid-template-columns:repeat(3,440px);gap:3px'
for(let child of document.body.children)child.style.display='none'
for(let i of [0,1,2])for(let [k,dt] of [['idle',0],['star',390],['fire',645],['black',1090]]){
 select(i);start(k);release();tick(dt);draw()
 const out=document.createElement('canvas');out.width=880;out.height=412;out.style='margin:0;width:440px;border-radius:0'
 out.getContext('2d').drawImage(cv,0,0,880,412);document.body.append(out)
}
})`)
fs.writeFileSync('grid.html',html)
let s='<!doctype html><meta charset=utf-8><style>body{margin:0}iframe{border:0;vertical-align:top}</style>'
for(let [w,i] of [[390,1],[960,2]]){
let body=src.replace('then(()=>requestAnimationFrame(loop))',`then(()=>{select(${i});mirror=${i===1};dark=mirror;draw();$('info').textContent=innerWidth+' / '+document.documentElement.scrollWidth})`)
s+='<iframe width="'+w+'" height="940" srcdoc="'+body.replaceAll('&','&amp;').replaceAll('"','&quot;')+'"></iframe>'
}
fs.writeFileSync('screens.html',s)
