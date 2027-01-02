const fs=require('fs'),sharp=require('sharp')
process.chdir(__dirname)
const src=fs.readFileSync('../spider-v6d/model.cjs','utf8')
const base=src.slice(src.indexOf('const ink='),src.indexOf('const poses=')).replace('Math.atan2(f[1]-e[1],f[0]-e[0])*180/Math.PI+90','Math.atan2(f[0]-e[0],e[1]-f[1])*180/Math.PI').replace('wrist*.83','wrist').replace(/const hand=open\?.*?:fist/,'const hand=fist')
const old=fs.readFileSync('../spider-guard/guard-v5c.svg','utf8')
const defs=old.match(/<defs>.*?<\/defs>/s)[0],mask=old.slice(old.indexOf('<g stroke="none" clip-path="url(#mask)">'),old.lastIndexOf('</g></g></svg>')),spider=old.match(/<g transform="translate\(234 269\).*?<\/g>/s)[0]
const code='const defs='+JSON.stringify(defs)+',mask='+JSON.stringify(mask)+',spider='+JSON.stringify(spider)+';\n'+base+fs.readFileSync('motion.js','utf8')
const frame=new Function(code+';return (i,t)=>i===4?chain(t):frame(i,t)')()
const names=['run','climb','cling','hang'],counts=[20,32,56,80]
const render=(i,t,w)=>sharp(Buffer.from(frame(i,t))).resize(w,w).png().toBuffer()
async function main(){
 let list=[]
 for(let i=0;i<5;i++)for(let j=0;j<8;j++)list.push({input:await render(i,i===4?.28+j*.053:j/8,156),left:j*156,top:i*156})
 await sharp({create:{width:1248,height:780,channels:3,background:'white'}}).composite(list).png().toFile('test.png')
 if(process.argv[2]=='test')return
 fs.writeFileSync('preview.html',fs.readFileSync('template.html','utf8').replace('/*MODEL*/',()=>code))
 await Promise.all(counts.map(async(n,i)=>{
 const frames=[]
 for(let j=0;j<n;j++)frames.push(await sharp(Buffer.from(frame(i,j/n))).resize(320,320).ensureAlpha().raw().toBuffer())
 await sharp(Buffer.concat(frames),{raw:{width:320,height:320*n,pageHeight:320,channels:4}}).gif({loop:0,delay:frames.map(()=>40),dither:0}).toFile(names[i]+'.gif')
 }))
}
main()


