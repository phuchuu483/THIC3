import {server} from './client.mjs';
import {get} from 'node:http';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {networkInterfaces} from 'node:os';
import {readFileSync} from 'node:fs';
const expected=readFileSync(new URL('client-ip.txt',import.meta.url),'utf8').trim();
if(!Object.values(networkInterfaces()).flat().some(n=>n.address===expected)){
 console.error('Sai may hoac da doi IP. Can dia chi Ethernet '+expected+'. Kiem tra ipconfig.');
 process.exit(1);
}
let gateway,online=false,stopping=false;
function stop(){
 stopping=true;
 server.close();
 server.closeAllConnections();
}
function launch(){
 console.log('Mo Gateway. Dan ma may, bam Ket noi. Khi thay San sang, giu cua so nay mo.');
 gateway=spawn(fileURLToPath(new URL('LumiGateway.exe',import.meta.url)),['--lan'],{stdio:'inherit'});
 gateway.once('error',e=>console.error('Khong mo duoc Gateway:',e.code));
 gateway.once('close',()=>{console.log('Gateway da dong.');stop()});
}
function check(){
 if(stopping)return;
 const req=get({hostname:'127.0.0.1',port:server.address().port,headers:{host:'127.0.0.1:3000'},path:'/version.json',timeout:10000},res=>{
  let body='';
  res.on('data',chunk=>body+=chunk);
  res.on('end',()=>{
   try{
    if(res.statusCode!==200||!JSON.parse(body).version)throw Error();
    if(!online)console.log('OK: Gateway -> 127.0.0.1:3000 -> laptop TLS 3443');
    online=true;
    if(!gateway&&!stopping)launch();
   }catch{failed('HTTP '+res.statusCode)}
  });
  res.on('error',e=>failed(e.code));
 });
 req.on('timeout',()=>req.destroy());
 req.on('error',e=>failed(e.code));
 req.on('close',()=>{if(!stopping)setTimeout(check,4000).unref()});
}
function failed(reason){
 online=false;
 console.error('Kiem tra ket noi that bai:',reason,'- thu lai sau 4 giay');
}
server.once('listening',check);
process.once('SIGINT',stop);
