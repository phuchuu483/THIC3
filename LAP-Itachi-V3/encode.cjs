const sharp=require('sharp')
;(async()=>{
const raw=await sharp('reel.png').removeAlpha().raw().toBuffer(),out=Buffer.alloc(raw.length)
for(let i=0;i<240;i++)for(let j=0;j<150;j++){
let a=((Math.floor(i/10)*150+j)*3200+i%10*320)*3
raw.copy(out,(i*150+j)*960,a,a+960)
}
await sharp(out,{raw:{width:320,height:36000,channels:3,pageHeight:150}}).webp({loop:0,delay:Array(240).fill(100),quality:90}).toFile('Itachi.webp')
console.log((await sharp('Itachi.webp',{animated:true}).metadata()).pages)
await sharp('reel.png').resize(840).png().toFile('review.png')
})()
