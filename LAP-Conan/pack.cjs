const sharp=require('sharp'),fs=require('fs')
async function pack(name){
 const w=1254,data=await sharp(name+'.png').raw().toBuffer()
 let layers=[]
 for(let i=0;i<16;i++){
 const left=Math.round(i%4*w/4),top=Math.round(Math.floor(i/4)*w/4)
 const seen=new Set();let biggest=[]
 for(let y=top;y<top+313;y++)for(let x=left;x<left+313;x++){
 let j=y*w+x
 if(seen.has(j)||data[4*j+3]<105)continue
 let q=[j];seen.add(j)
 for(let n=0;n<q.length;n++)for(let v of [q[n]-1,q[n]+1,q[n]-w,q[n]+w]){
 if(!seen.has(v)&&data[4*v+3]>=105&&v%w>=left&&v%w<left+313&&Math.floor(v/w)>=top&&Math.floor(v/w)<top+313){seen.add(v);q.push(v)}
 }
 if(q.length>biggest.length)biggest=q
 }
 let x0=w,y0=w,x1=0,y1=0
 for(let n of biggest){let x=n%w,y=Math.floor(n/w);x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
 const width=x1-x0+5,height=y1-y0+5,raw=Buffer.alloc(width*height*4)
 for(let n of biggest)for(let v of [n,n-1,n+1,n-w,n+w]){
 let k=4*((Math.floor(v/w)-y0+2)*width+v%w-x0+2)
 if(data[v*4+3]>=42)data.copy(raw,k,v*4,v*4+4)
 }
 let W=Math.round(width*.60),H=Math.round(height*.60)
 let offset=(name==='child'?[0,0,12,5,0,0,0,0,0,0,-3,-13,0,13,0,0]:[0,0,0,0,0,8,22,0,0,9,23,20,0,0,0,0])[i]
 let frame=await sharp(raw,{raw:{width,height,channels:4}}).resize(W,H,{fit:'fill'}).png().toBuffer()
 layers.push({input:frame,left:i%4*192+Math.round(96-W/2+offset),top:Math.floor(i/4)*192+188-H})
 }
 const sheet=await sharp({create:{width:768,height:768,channels:4,background:'#0000'}}).composite(layers).webp({lossless:true}).toBuffer()
 fs.writeFileSync(name+'.webp',sheet)
 await sharp(sheet).flatten({background:'#faf5e9'}).resize(448).png().toFile(name+'-check.png')
}
Promise.all(['child','teen'].map(pack))
