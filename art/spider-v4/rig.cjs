// Pack the approved vector layers in separate 180px cells at 2x density.
const fs=require('fs'),sharp=require('sharp')
const layers=[]
for(const [row,name] of ['classic','symbiote','iron','cosmic'].entries()){
 const source=fs.readFileSync(__dirname+'/'+name+'.svg','utf8')
 const defs=source.match(/<defs>.*?<\/defs>/)[0]
 function part(start,end,x,y){
  const i=source.indexOf(start),j=source.indexOf(end,i+1)
  if(i<0||j<i)throw Error(name+start)
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="'+(x-90)+' '+(y-90)+' 180 180" stroke-linejoin="round" stroke-linecap="round">'+defs+source.slice(i,j)+'</svg>'
  layers.push({input:Buffer.from(svg),density:144,left:layers.length%5*360,top:row*360})
 }
 part('<g transform="translate(-31 -8)','</svg>',149,94)
 if(row===3)layers.at(-1).input=Buffer.from(layers.at(-1).input.toString().split('<path d="M21 296C52')[0]+'</svg>')
 part('<path d="M125 148','<path d="M112 195',145,244)
 part('<path d="M75 289','<g transform="translate(290',87,297)
 part('<path d="M101 220','<g transform="translate(-31',114,230)
 part('<path d="M213 185','<path d="M125 148',228,194)
}
sharp({create:{width:1800,height:1440,channels:4,background:'#00000000'}}).composite(layers).webp({quality:96}).toFile('public/assets/yyy-rig-v4.webp')
