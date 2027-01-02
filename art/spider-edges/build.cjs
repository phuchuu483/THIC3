// Run from the repository root. 32 climbing phases + impact + inverted hold per suit.
const sharp=require('sharp'),fs=require('fs')
const {pose,svg,face,defs,p,l,ink}=require('./draw.cjs')
const read=name=>fs.readFileSync(__dirname+'/../'+name+'.svg','utf8')
const inner=name=>read(name).split('</defs>')[1].replace(/^<g [^>]*>/,'').split('</g></svg>')[0]
const hang=inner('spider-wall-study/hang').replaceAll('M180 0L180 169','M180 62L180 169')
const cling=inner('spider-knees/cling')
const suits=['classic','symbiote','iron','cosmic'].map(n=>read('spider-v4/'+n))
function dress(body,row,frame){
 if(!row)return body
 const suit=suits[row],head=suit.match(/<g transform="translate\(180 102\).*?<\/g>/)[0]
 const upside=frame===33,angle=frame*Math.PI/16
 let behind='',front=''
 body=body.replace(face,'<g id="head"/>')
 if(row===2){
  body=body.replaceAll('url(#a0)','url(#m0)').replaceAll('#fff"','url(#a0)"')
 }else{
  body=body.replaceAll('#74132b',row===1?'#0a1428':'#241565').replaceAll('#671126','#162344')
   .replaceAll('#ff9a87',row===1?'#7b97d3':'#beccff').replaceAll('#700e32','#130f33')
 }
 if(row<=2)for(let i=0;i<4;i++){
  const d=i%2?-1:1,high=i<2,step=Math.sin(angle+i*Math.PI/2)
  const x=upside?180+d*142:d<0?33+12*step:290
  const y=upside?(high?71:312):(high?88:323)+step*40
  const k=upside?180+d*111:d<0?58+18*step:214
  const h=upside?(high?104:249):(high?112:264)+step*21
  if(row===1){
   behind+=p('M165 189C'+k+' '+(h+119)+' '+(x-d*62)+' '+(y-62)+' '+x+' '+y+'C'+(x-d*59)+' '+(y-18)+' '+k+' '+(h+160)+' 166 216Z','url(#m0)',4)
  }else{
   const line='M174 190L'+k+' '+h+'L'+x+' '+y
   behind+=l(line,ink,18)+l(line,'#f3a225',12)+l(line,'#fff19c',4)+'<circle cx="'+k+'" cy="'+h+'" r="11" fill="#ffac24" stroke="#080e23" stroke-width="4"/><circle cx="'+k+'" cy="'+h+'" r="5" fill="#6effff"/>'
  }
 }
 if(row===3){
  const orbit='M28 235C10 184 305 107 304 161'
  behind=l(orbit,'#6448e7',8)+l(orbit,'#a3ffff',4)
  const ring='M28 235C46 290 326 193 304 161'
  front=l(ring,'#8265ff',6)+l(ring,'#bcffff',2)
  for(let i=0;i<10;i++)front+='<circle cx="'+(120+i*13)+'" cy="'+(183+i*29%58)+'" r="1.8" fill="white"/>'
 }
 return behind+body.replace('<g id="head"/>',head)+front
}
async function build(){
 const tiles=[],samples=[]
 for(let row=0;row<4;row++)for(let frame=0;frame<34;frame++){
  const body=frame===33?hang:frame===32?cling:pose(frame/32)
  const data=svg(360,420,dress(body,row,frame)).replace(defs,suits[row].match(/<defs>.*?<\/defs>/)[0].replaceAll('m'+row,'m0').replaceAll('a'+row,'a0')).replaceAll('url(#m'+row+')','url(#m0)').replaceAll('url(#a'+row+')','url(#a0)')
  const input=await sharp(Buffer.from(data)).resize(180,210).png().toBuffer()
  const idx=row*34+frame
  tiles.push({input,left:(idx%8)*180,top:Math.floor(idx/8)*210})
  if([0,16,32,33].includes(frame))samples.push({input,left:(samples.length%4)*180,top:row*210})
 }
 const layer=(width,height,background)=>sharp({create:{width,height,channels:4,background}})
 await layer(1440,3570,'#00000000').composite(tiles).webp({quality:93,alphaQuality:100}).toFile('public/assets/yyy-wall-v4.webp')
 await layer(720,840,'#e3f2ee').composite(samples).png().toFile(__dirname+'/forms.png')
}
build()
