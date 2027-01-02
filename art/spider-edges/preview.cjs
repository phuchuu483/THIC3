const sharp=require('sharp'),{svg,pose,l,g,at}=require('./draw.cjs')
process.chdir(__dirname)
const rect=(x,y,w,h,r,f)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+f+'"/>'
const text=(x,y,t,size=19,color='#183d39')=>'<text x="'+x+'" y="'+y+'" font-family="Arial" fill="'+color+'" font-size="'+size+'" font-weight="bold">'+t+'</text>'
function stage(t,width=640,height=620,scale=.55){
 const y=height-215-186*t*scale
 let drawing=rect(0,0,width,height,0,'#fff9ee')+rect(0,0,width,48,0,'#1b5049')+text(width/2-34,32,'LUMI',22,'#fff')
 for(const side of [-1,1]){
  const edge=side===1?width-13:13
  drawing+=rect(side===1?edge:0,48,13,height,0,'#9fc8bc')
  for(let i=60;i<height;i+=52)drawing+=l('M'+edge+' '+i+'h'+side*13,'#648e87',2)
  drawing+=g('translate('+edge+' '+y+') scale('+side*scale+' '+scale+') translate(-302 0)',pose(t+(side===1?.5:0)))
 }
 return svg(width,height,drawing)
}
const board=[0,.25,.5,.75].map((t,i)=>at(i*277,4,rect(258,0,12,395,4,'#74ab9e')+at(-44,0,pose(t)))).join('')
sharp(Buffer.from(svg(1108,405,rect(0,0,1108,405,0,'#e7f3ed')+board))).png().toFile('review.png')





async function render(){
 const width=508,height=584,scale=.55
 const frames=[]
 for(let i=0;i<=96;i++){
  const t=i/32
  const frame=await sharp(Buffer.from(stage(t,width,height,scale))).ensureAlpha().raw().toBuffer()
  frames.push(frame)
 }
 for(const rate of [1,.5]){
  const delay=frames.map((_,i)=>i===96?500:rate===1?(i%2?30:20):50)
  await sharp(Buffer.concat(frames),{raw:{width,height:height*frames.length,channels:4,pageHeight:height}}).gif({delay,loop:0,dither:0,effort:3}).toFile('edges-'+rate+'.gif')
 }
}
render()


