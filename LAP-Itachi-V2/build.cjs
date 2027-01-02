const sharp=require('sharp'),fs=require('fs')
const png=fs.readFileSync('upper.png').toString('base64')
const feet=Array.from({length:9},(_,i)=>[26-i*6.5,144,0]).concat([
[-32,139,17],[-38,132,31],[-42,123,45],[-43,114,55],[-41,108,65],[-36,105,72],[-28,105,80],[-18,107,78],[-6,110,69],[7,112,55],[19,114,39],[29,118,21],[35,124,6],[36,132,-8],[32,139,-8]])
function leg(i,h,near){
 const [x,y,a]=feet[i%24],d=Math.hypot(x,y-h),k=Math.sqrt(Math.max(0,29**2-d*d/4))
 const u=x/2+(y-h)*k/d,v=(y+h)/2-x*k/d
 const angle=Math.atan2(u-x,y-v)*180/Math.PI
 return `<g stroke="#0e0b14" stroke-width="1.55" stroke-linejoin="round">
 <g transform="translate(${x} ${y}) rotate(${angle})">
 <path fill="#c3b4b1" d="M-7 -30 H7 L5 2 H-6Z"/>
 <path stroke="none" fill="#fff1e8" d="M0 -23 H6 L4 0 H-1Z"/>
 <path stroke-width=".85" d="M-6 -12L6 -10M-6 -7L6 -5"/>
 </g>
 <path stroke-width="21" stroke-linecap="round" d="M0 ${h} L${u} ${v}"/>
 <path stroke="${near?'#25212f':'#171420'}" stroke-width="17" stroke-linecap="round" d="M0 ${h} L${u} ${v}"/>
 <g transform="translate(${u} ${v}) rotate(${angle})">
 <path fill="#201b29" d="M-9 -2Q-12 6 -7 11L5 12Q12 6 9 -2" stroke="none"/>
 <path fill="#393344" stroke="none" d="M-8 4L6 0L0 4L6 7Z"/>
 </g>
 <g transform="translate(${x} ${y}) rotate(${a})">
 <path fill="#282333" d="M-7 -2Q1 -5 6 -1L15 4L16 9Q5 11 -8 9Z"/>
 <path fill="#ffcca6" stroke-width="1" d="M4 7Q6 -1 14 3L16 7ZM9 3L8 6M12 3L12 6"/>
 <path d="M-7 8H15" />
 </g></g>`
}
async function main(){
let cells=[],frames=[]
for(let i=0;i<24;i++){
 const phase=i*Math.PI/6,h=95+4*Math.sin(phase-.5)
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="640" height="640" viewBox="0 0 160 160"><g transform="translate(80 0)">
 ${leg(i+12,h,false)}${leg(i,h,true)}
 <g transform="translate(0 ${h}) rotate(${-9+2.6*Math.sin(phase-1.3)})"><image x="-95" y="-69" width="175" height="87.5" xlink:href="data:image/png;base64,${png}"/></g></g></svg>`
 let frame=await sharp(Buffer.from(svg)).resize(160).png().toBuffer()
 frames.push(await sharp(frame).raw().toBuffer())
 cells.push({input:frame,left:i%6*160,top:Math.floor(i/6)*160})
}
let sheet=await sharp({create:{width:960,height:640,channels:4,background:'#0000'}}).composite(cells).webp({lossless:true}).toBuffer()
fs.writeFileSync('run.webp',sheet)
await sharp(sheet).flatten({background:'#f9f6ec'}).resize(720).png().toFile('run.png')
await sharp(Buffer.concat(frames),{raw:{width:160,height:3840,channels:4,pageHeight:160}}).webp({loop:0,delay:Array(24).fill(20),lossless:true}).toFile('cycle.webp')
if(fs.existsSync('stage.html'))fs.writeFileSync('Itachi.html',fs.readFileSync('stage.html','utf8').replace('base.webp','data:image/webp;base64,'+fs.readFileSync('base.webp').toString('base64')).replace('run.webp','data:image/webp;base64,'+sheet.toString('base64')))
}
main()
