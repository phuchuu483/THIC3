const fs=require('fs')
let src=fs.readFileSync('Itachi.html','utf8')
let s='<!doctype html><meta charset=utf-8><style>body{margin:0}iframe{border:0;vertical-align:top}</style>'
for(let [w,k] of [[390,'run'],[960,'black']]){
let html=src.replace('then(()=>requestAnimationFrame(loop))',`then(()=>{
start('${k}');release();tick(${k==='run'?1900:1340});mirror=${w===390};dark=mirror;draw();$('info').textContent=innerWidth+' / '+document.documentElement.scrollWidth
})`)
s+='<iframe width="'+w+'" height="900" srcdoc="'+html.replaceAll('&','&amp;').replaceAll('"','&quot;')+'"></iframe>'
}
fs.writeFileSync('verify.html',s)
