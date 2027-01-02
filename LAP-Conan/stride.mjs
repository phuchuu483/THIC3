import sharp from 'sharp'

const {data,info:{width:w}}=await sharp('stride.png').raw().toBuffer({resolveWithObject:true})
const layers=[]
for(let i=0;i<24;i++){
 const left=Math.round(i%6*256),top=Math.round(Math.floor(i/6)*256)
 const seen=new Set(),groups=[]
 for(let y=top;y<top+256;y++)for(let x=left;x<left+256;x++){
  const j=y*w+x
  if(seen.has(j)||data[4*j+3]<124)continue
  const q=[j];seen.add(j)
  for(let n=0;n<q.length;n++)for(const v of [q[n]-1,q[n]+1,q[n]-w,q[n]+w]){
   if(!seen.has(v)&&data[4*v+3]>=124&&v%w>=left&&v%w<left+256&&Math.floor(v/w)>=top&&Math.floor(v/w)<top+256){seen.add(v);q.push(v)}
  }
  if(q.length>250)groups.push(q)
 }
 const pix=groups.sort((a,b)=>b.length-a.length)[0]
 let x0=w,y0=w,x1=0,y1=0
 for(const n of pix){let x=n%w,y=Math.floor(n/w);x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
 const width=x1-x0+5,height=y1-y0+5,raw=Buffer.alloc(width*height*4)
 for(const n of pix)for(const v of [n,n-1,n+1,n-w,n+w]){
  const k=4*((Math.floor(v/w)-y0+2)*width+v%w-x0+2)
  if(data[v*4+3]>43)data.copy(raw,k,v*4,v*4+4)
 }
 const W=Math.round(width*.72),H=Math.round(height*.72)
 console.log(i,W,H,groups.length,x0-left,x1-left)
 const dx=[9,4,4,10,2,6,6,4,4,9,3,4,-24,0,0,0,0,0,0,15,-7,0,25,-6][i]
 const input=await sharp(raw,{raw:{width,height,channels:4}}).resize(W,H).png().toBuffer()
 layers.push({input,left:i%6*224+112-Math.round(W/2)+dx,top:Math.floor(i/6)*192+188-H})
}
await sharp({create:{width:1344,height:768,channels:4,background:'#0000'}}).composite(layers).webp({lossless:true}).toFile('../public/assets/conan-stride.webp')
await sharp('../public/assets/conan-stride.webp').flatten({background:'#13234a'}).resize(840).png().toFile('stride-proof.png')
