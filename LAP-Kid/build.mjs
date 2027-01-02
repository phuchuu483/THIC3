import {readFileSync,writeFileSync} from 'node:fs'
const read=file=>readFileSync(file,'utf8')
writeFileSync('Kaito-Kid.html',read('index.html')
 .replace("'kid.webp'","'data:image/webp;base64,"+readFileSync('kid.webp').toString('base64')+"'")
 .replace('<script src="kid.js"></script>',()=>'<script>'+read('kid.js')+'</script>'))
