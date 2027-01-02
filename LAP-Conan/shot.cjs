const fs=require('fs')
const src=fs.readFileSync('Conan-LAP.html','utf8')
const preview=`then(()=>{
document.querySelector('main').style.display='none';document.body.style='margin:0;overflow:hidden'
const o=document.createElement('canvas');o.width=2880;o.height=2160;o.style='width:2880px;border-radius:0'
document.body.append(o);const c=o.getContext('2d')
manual(2)
for(let i=0;i<96;i++){
 if(i===14)release()
 draw()
 c.drawImage(canvas,i%8*360,Math.floor(i/8)*180,360,180)
 tick(25)
}
})`
fs.writeFileSync('shot.html',src.replace('then(()=>requestAnimationFrame(loop))',preview))
