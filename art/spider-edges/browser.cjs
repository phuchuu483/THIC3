// Serve the self-contained component test only, without a Lumi account or database.
const http=require('node:http'), fs=require('node:fs'), os=require('node:os'),path=require('node:path')
const {spawn}=require('node:child_process')
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'lumi-wall-'))
const html=fs.readFileSync(__dirname+'/../spider-v4/check.html','utf8')
let child,timeout
const results=[]
const server=http.createServer((req,res)=>{
 res.setHeader('Content-Type','text/html;charset=utf-8')
 if(req.url==='/'){
  res.end('<style>iframe{border:none;position:absolute;left:0;top:0}</style><iframe width="390" height="844" src="/check"></iframe><iframe style="left:400px" width="1280" height="800" src="/check"></iframe>')
 }else if(req.url==='/check'){
  res.end(html+`<script>
  let last=''
  setInterval(()=>{
   const value=document.querySelector('output').textContent
   if(value!==last){last=value;fetch('/result',{method:'POST',body:innerWidth+' '+value.slice(0,300)})}
  },100)
  </script>`)
 }else if(req.url==='/result'&&req.method==='POST'){
  let output=''
  req.on('data',s=>output+=s)
  req.on('end',()=>{
   res.end('ok')
   console.log(output.slice(0,300))
   if(/^\d+ PASS/.test(output))results.push(output)
   if(results.length===2||/^\d+ (FAIL|WARN|ERROR)/.test(output))finish()
  })
 }else{res.writeHead(404);res.end()}
})
function finish(){
 clearTimeout(timeout);server.close();server.closeAllConnections();child.kill()
 process.exitCode=results.length===2?0:1
}
server.listen(0,'127.0.0.1',()=>{
 child=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--no-first-run','--disable-extensions','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','--window-size=1700,1024','--user-data-dir='+profile,'http://127.0.0.1:'+server.address().port+'/'],{windowsHide:true,stdio:'ignore'})
 timeout=setTimeout(finish,20000)
})
