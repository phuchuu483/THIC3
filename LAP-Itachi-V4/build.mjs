import {build} from 'vite'
import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const read=p=>readFileSync(p,'utf8')
const url=p=>'data:image/webp;base64,'+readFileSync(p).toString('base64')
const images=Array.from({length:8},(_,i)=>url('../public/assets/shinobi-'+i+'.webp'))
const output=await build({configFile:false,publicDir:false,build:{write:false,lib:{entry:'arena.js',formats:['iife'],name:'Itachi'},minify:'esbuild'}})
let code='const atlases='+JSON.stringify(images)+';'+output[0].output[0].code
for(const file of ['base.webp','run.webp','forms.webp'])code=code.replace(file,()=>url('../LAP-Itachi-V3/'+file))
writeFileSync('Itachi-V4.html',read('arena.html').replace('/*ARENA*/',()=>code))
