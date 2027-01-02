import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
const {outputFiles}=await build({stdin:{resolveDir:process.cwd(),contents:`
import {ninja,loadNinja,previewNinja} from './frontend/shinobi'
import {itachiTiming} from './frontend/itachi'
async function run(){
 const grid=location.hash==='#grid'
 const art=await loadNinja('Itachi')
 const ctx=document.querySelector('canvas').getContext('2d')
 if(!grid){
 for(let i=0;i<3;i++)ninja(ctx,art,'Itachi',i,{x:160+i*320,y:306},1,i===2?202:292,320,0)
 return
 }
 for(let i=0;i<3;i++){
 for(let j=0;j<3;j++){
 const draw=await previewNinja(ctx,'Itachi',i,'Kỹ năng')
 const temp=document.createElement('canvas');temp.width=640;temp.height=360
 const frame=await previewNinja(temp.getContext('2d'),'Itachi',i,'Kỹ năng')
 const [start,hit]=itachiTiming(i,j)
 frame(j*2550+(j===2?hit-10:(start+hit)/2))
 ctx.drawImage(temp,j*320,i*180,320,180)
 }}
}
run().catch(e=>document.body.innerText=String(e))
`},bundle:true,write:false})
let js=outputFiles[0].text
const assets=Object.fromEntries(['base','run','forms'].map(name=>['/assets/shinobi-itachi-'+name+'.webp','data:image/webp;base64,'+readFileSync('public/assets/shinobi-itachi-'+name+'.webp').toString('base64')]))
writeFileSync('LAP-Itachi-V4/check.html','<style>body{margin:0;overflow:hidden}</style><canvas width=960 height=540></canvas><script>const urls='+JSON.stringify(assets)+';const desc=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,"src");Object.defineProperty(HTMLImageElement.prototype,"src",{...desc,set(v){desc.set.call(this,urls[v]||v)}});'+js+'</script>')
