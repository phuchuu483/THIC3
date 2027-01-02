const fs=require('fs'),esbuild=require('esbuild')
const js=esbuild.buildSync({entryPoints:[__dirname+'/check.tsx'],bundle:true,jsx:'automatic',write:false,format:'iife',minify:true}).outputFiles[0].text.replaceAll('/assets/yyy-rig-v4.webp','data:image/webp;base64,'+fs.readFileSync('public/assets/yyy-rig-v4.webp').toString('base64'))
fs.writeFileSync(__dirname+'/check.html','<!doctype html><style>body{margin:0}header{height:60px}button,canvas{position:fixed;top:0;left:0}</style><header class="topbar"></header><main></main><output>WAIT</output><script>'+js+'</script>')
