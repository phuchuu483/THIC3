const fs=require('fs')
let html=fs.readFileSync('stage.html','utf8')
for(let name of ['base','run','forms']){
const file=name+'.webp'
html=html.replace(file,'data:image/webp;base64,'+fs.readFileSync(file).toString('base64'))
}
fs.writeFileSync('Itachi-V3.html',html)
