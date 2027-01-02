const fs=require('fs')
const src=fs.readFileSync('Itachi-V3.html','utf8')
fs.writeFileSync('reel.html',src.replace('then(()=>requestAnimationFrame(loop))',`then(()=>{
document.body.style='padding:0;margin:0;max-width:none'
for(let child of document.body.children)child.style.display='none'
const out=document.createElement('canvas');out.width=3200;out.height=3600;out.style='margin:0;width:3200px;border-radius:0'
document.body.append(out)
let index=0
function shot(k,n){
 if(typeof k==='number')change(k);else start(k)
 for(let j=0;j<n;j++){
 if(j===9)release()
 draw()
 let ctx=out.getContext('2d'),x=index%10*320,y=Math.floor(index/10)*150
 ctx.drawImage(cv,x,y,320,150)
 ctx.fillStyle='#12291e';ctx.font='bold 10px system-ui'
 ctx.fillText(forms[form]+'   /   '+names[a.k],x+9,y+142)
 tick(100);index++
 }
}
for(let i=0;i<3;i++){
 if(i)shot(i,12)
 shot('idle',7);shot('star',11);shot('fire',15);shot('black',24)
}
shot(0,23);shot('run',15);shot('run',7)
})`))
