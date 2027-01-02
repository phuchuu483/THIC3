const sharp=require('sharp')
;(async()=>{
const raw=await sharp('reel.png').removeAlpha().raw().toBuffer(),out=Buffer.alloc(raw.length)
for(let i=0;i<240;i++)for(let j=0;j<160;j++){
let a=((Math.floor(i/10)*160+j)*3200+i%10*320)*3
raw.copy(out,(i*160+j)*960,a,a+960)
}
await sharp(out.subarray(0,240*160*960),{raw:{width:320,height:38400,channels:3,pageHeight:160}}).webp({loop:0,delay:Array(240).fill(100),quality:92}).toFile('Conan.webp')
await sharp('reel.png').resize(750).png().toFile('review.png')
await sharp('check.png').resize(770).png().toFile('ui.png')
})()

