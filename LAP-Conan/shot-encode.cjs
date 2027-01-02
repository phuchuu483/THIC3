const sharp=require('sharp')
;(async()=>{
const src=await sharp('shot.png').removeAlpha().raw().toBuffer(),out=Buffer.alloc(src.length)
for(let i=0;i<96;i++)for(let j=0;j<180;j++){
 const start=((Math.floor(i/8)*180+j)*2880+i%8*360)*3
 src.copy(out,(i*180+j)*1080,start,start+1080)
}
await sharp(out,{raw:{width:360,height:17280,channels:3,pageHeight:180}}).webp({lossless:true,delay:Array(96).fill(25),loop:0}).toFile('Cu-sut-tang-luc.webp')
let snaps=[0,10,18,23,27,30,33,54].map(i=>out.subarray(i*194400,(i+1)*194400))
await sharp(Buffer.concat(snaps),{raw:{width:360,height:1440,channels:3}}).extract({left:0,top:0,width:310,height:1440}).png().toFile('inspect.png')
})()
