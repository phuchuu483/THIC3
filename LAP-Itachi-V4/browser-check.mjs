import './build.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
const page=readFileSync('Itachi-V4.html','utf8')
const verify=`<script>
let frames=0
const cb=[]
let begun=false; window.requestAnimationFrame=f=>{cb.push(f);if(!begun){begun=true;verify()}}
window.onerror=(e)=>document.body.innerText=e
function verify(){
 if(!cb.length)return setTimeout(verify,50)
 const main=document.querySelector('canvas')
 const out=document.createElement('canvas')
 out.width=1280;out.height=900
 const ctx=out.getContext('2d')
 let t=0
 function play(n){for(let i=0;i<n;i++)cb.shift()(t+=100)}
 play(2)
 let i=0
 for(let j=0;j<3;j++)for(let enemy of ['Sasuke','Naruto']){
 document.querySelector('[data-rival="'+enemy+'"]').click()
 document.querySelector('[data-form="'+j+'"]').click()
 play(24)
 document.getElementById('reset').click()
 play([13,17,15][j])
 ctx.drawImage(main,i%2*640,Math.floor(i/2)*300,640,300);i++
 play(180)
 }
 document.body.replaceChildren(out)
 document.body.style='margin:0;padding:0;max-width:none'
 out.style='margin:0;width:1280px;border-radius:0'
}

</script>`
writeFileSync('verify.html',page.replace('<body>','<body>').replace('<header>',()=>verify+'<header>'))


