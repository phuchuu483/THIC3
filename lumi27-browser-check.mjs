// Optional local UI smoke test. No real credentials, LMS or Chat network calls.
import {build} from 'esbuild';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import assert from 'node:assert/strict';

const fixture=await build({stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`
 import React from 'react';
 import {createRoot} from 'react-dom/client';
 import {LumiAdmin,LumiOpen} from './frontend/lumi27';
 let posted=false;
 HTMLFormElement.prototype.submit=function(){
  posted=this.action==='https://lumi-school27.mkhoi3241.workers.dev/v1/lms-entry'
    &&this.method==='post'&&this.elements.ticket.value==='fixture';
 };
 window.fetch=async(url,init)=>url==='/api/lumi25'&&JSON.parse(init.body).peer===3
  ? Response.json({ticket:'fixture'})
  : Response.json({online:2,rooms:1,p95:33,errors:0,ram:5,redis:true,outbox:0,
   counts:{REVIEW:1},guardian:null,users:[],reviews:[{id:'1',from:'lms_3',text:'a'.repeat(200)}]});
 createRoot(document.querySelector('#app')).render(<div className="lu ro-admin">
  <div className="lu-card ro-panel"><LumiAdmin/></div>
  <div className="lu-row"><button>Nhắn tin</button><LumiOpen peer={3}/></div></div>);
 const timer=setInterval(()=>{
  const toggle=document.querySelector('.lumi27 button');
  if(!toggle)return;
  if(toggle.innerText==='Mở quản lý chat')toggle.click();
  if(!posted)document.querySelector('.lu-main').click();
  if(!posted||!document.querySelector('.lumi27 article button'))return;
  clearInterval(timer);
  document.body.dataset.result=document.documentElement.scrollWidth<=innerWidth?'pass':'overflow';
 },60);
`},define:{'process.env.NODE_ENV':'"production"'},bundle:true,write:false});
const css=readFileSync('public/style.css');
const server=createServer((req,res)=>{
 res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'self'; script-src 'self'; form-action 'none'");
 if(req.url==='/bundle.js')return res.writeHead(200,{'Content-Type':'text/javascript'}).end(fixture.outputFiles[0].contents);
 if(req.url==='/style.css')return res.writeHead(200,{'Content-Type':'text/css'}).end(css);
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end('<!doctype html><link rel="stylesheet" href="/style.css"><div id="app"></div><script src="/bundle.js"></script>');
}).listen(0,'127.0.0.1');
await once(server,'listening');
try{
 for(const width of [390,1366]){
  const {stdout}=await promisify(execFile)(process.env.CHROME_BIN||'C:/Program Files/Google/Chrome/Application/chrome.exe',
   ['--headless','--disable-background-networking','--no-first-run','--disable-extensions','--disable-sync',
    '--user-data-dir='+join(tmpdir(),'lumi27-'+randomUUID()),'--window-size='+width+',840','--virtual-time-budget=3500',
    '--dump-dom','http://127.0.0.1:'+server.address().port],{windowsHide:true,timeout:25000});
  assert.match(stdout,/data-result="pass"/);
  console.log('Chat form and moderation layout OK',width);
 }
}finally{server.close()}
