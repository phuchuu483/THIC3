const fs=require('fs')
let src=fs.readFileSync('stage.html','utf8')
for(const key of ['child','teen'])src=src.replace(key+'.webp','data:image/webp;base64,'+fs.readFileSync(key+'.webp').toString('base64'))
fs.writeFileSync('Conan-LAP.html',src)
let play=`then(()=>{
 document.querySelector('main').style.display='none';document.body.style='margin:0;overflow:hidden'
 const o=document.createElement('canvas');o.width=3200;o.height=4800;o.style='width:3200px;border-radius:0'
 document.body.append(o);const c=o.getContext('2d')
 demo()
 for(let j=0;j<300;j++){
 draw();let x=j%10*320,y=Math.floor(j/10)*160
 c.drawImage(canvas,x,y,320,160)
 c.fillStyle='#133d36';c.font='bold 11px system-ui';c.fillText($('state').textContent,x+10,y+153)
 for(let t=0;t<5;t++)tick(20)
 }
})`
fs.writeFileSync('reel.html',src.replace('then(()=>requestAnimationFrame(loop))',play))
let doc='<!doctype html><meta charset="utf-8"><style>body{margin:0}iframe{border:0;vertical-align:top}</style>'
for(let w of [390,960]){
 let html=src.replace('then(()=>requestAnimationFrame(loop))',`then(()=>{form=${w===390?1:2};mirror=night=${w===390};labels();cast(2);tick(1090);draw();$('report').textContent=innerWidth+' / '+document.documentElement.scrollWidth})`)
 doc+='<iframe width="'+w+'" height="940" srcdoc="'+html.replaceAll('&','&amp;').replaceAll('"','&quot;')+'"></iframe>'
}
fs.writeFileSync('check.html',doc)
