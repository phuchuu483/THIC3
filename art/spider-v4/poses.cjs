const sharp=require('sharp'),vm=require('node:vm'),fs=require('fs')
const html=fs.readFileSync(__dirname+'/preview.html','utf8')
const js=html.match(/<script>([\s\S]*)<\/script>/)[1]
let d='',body='',depth=0
const ctx={
 save(){body+='<g>';depth++},restore(){body+='</g>'.repeat(depth-stack.pop());depth=(body.match(/<g[ >]/g)||[]).length-(body.match(/<\/g>/g)||[]).length},
 translate(x,y){transform('translate('+x+' '+y+')')},rotate(r){transform('rotate('+r*180/Math.PI+')')},scale(x,y){transform('scale('+x+' '+y+')')},
 beginPath(){d=''},moveTo(x,y){d+='M'+x+' '+y},lineTo(x,y){d+='L'+x+' '+y},bezierCurveTo(...args){d+='C'+args.join(' ')},
 fill(){body+='<path d="'+d+'" fill="'+this.fillStyle+'"/>'},stroke(){body+='<path d="'+d+'" fill="none" stroke="'+this.strokeStyle+'" stroke-width="'+this.lineWidth+'"/>'},
 ellipse(x,y,w,h,r,a){d='M'+(x+(a?w:-w))+' '+y+'a'+w+' '+h+' '+r*180/Math.PI+' 0 0 '+(a?-2:2)*w+' 0'},
 drawImage(img,x,y){body+='<use xlink:href="#cell'+(x/360+y/360*5)+'" x="-90" y="-90"/>'}
}
let stack=[]
ctx.save=()=>{stack.push(depth);body+='<g>';depth++}
ctx.restore=()=>{let n=stack.pop();body+='</g>'.repeat(depth-n);depth=n}
function transform(t){depth++;body+='<g transform="'+t+'">'}
const canvas={getContext:()=>ctx}
vm.runInNewContext(js,{document:{querySelector:k=>k==='canvas'?canvas:{},getElementById:()=>({}),body:{}},location:{search:'grid'},Image:class{async decode(){}}})
setImmediate(async()=>{
 let defs=''
 for(let i=0;i<20;i++){
  const bytes=await sharp('public/assets/yyy-rig-v4.webp').extract({left:i%5*360,top:Math.floor(i/5)*360,width:360,height:360}).png().toBuffer()
  defs+='<image id="cell'+i+'" width="180" height="180" xlink:href="data:image/png;base64,'+bytes.toString('base64')+'"/>'
 }
 const svg='<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="960" height="624" stroke-linecap="round" stroke-linejoin="round"><defs>'+defs+'</defs>'+body+'</svg>'
 await sharp(Buffer.from(svg)).flatten({background:'#d8efe5'}).png().toFile(__dirname+'/poses.png')
})
