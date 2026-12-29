import {createSocket} from 'node:dgram';
import {randomBytes} from 'node:crypto';
import {request} from 'node:https';
import {isIPv4} from 'node:net';

export function announce(allowed,port=3444,host){
 const s=createSocket('udp4');
 s.on('message',(msg,peer)=>{
  if(allowed.has(peer.address)&&msg.length===40&&/^LUMI-V2 [a-f0-9]{32}$/.test(msg.toString()))
   s.send(msg.toString()+' '+(host||peer.address),peer.port,peer.address);
 });
 s.on('error',err=>console.error('Lumi discovery:',err.code));
 return s.bind(port);
}
// Discovery is only a hint. No login or machine credential is sent during probing.
export function discover({ca,fallback,port=3444,tlsPort=3443,target='255.255.255.255',timeout=3000,onFailure=()=>{}}){
 return new Promise(resolve=>{
  const s=createSocket('udp4'),nonce=Buffer.from('LUMI-V2 '+randomBytes(16).toString('hex'));
  const probes=new Map();
  let done=false;
  const timer=setTimeout(()=>finish(null),timeout);
  function finish(ip){
   if(done)return;
   done=true;clearTimeout(timer);
   try{s.close()}catch{}
   for(const req of probes.values())req.destroy();
   resolve(ip);
  }
  function probe(ip){
   if(done||!isIPv4(ip)||probes.has(ip)||probes.size>=6)return;
   const req=request({hostname:ip,servername:'lumi-classroom.local',ca,agent:false,
    port:tlsPort,minVersion:'TLSv1.2',path:'/version.json',headers:{host:'127.0.0.1:3000'}},res=>{
     res.resume();if(res.statusCode===200)finish(ip);
     else if(!done)onFailure(ip,'HTTP '+res.statusCode);
    });
   probes.set(ip,req);req.on('error',err=>{if(!done)onFailure(ip,err.code)});req.end();
  }
  s.on('error',()=>{});
  s.on('message',(msg,r)=>{
   const ip=msg.toString().slice(41);
   if(r.port===port&&msg.toString()===nonce.toString()+' '+ip&&
    /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.|127\.)/.test(r.address)&&
    ip.split('.').slice(0,3).join('.')===r.address.split('.').slice(0,3).join('.'))probe(ip);
  });
  s.bind(0,()=>{if(!done){try{s.setBroadcast(true);s.send(nonce,port,target)}catch{}}});
  for(const ip of (Array.isArray(fallback)?fallback.slice(0,4):[fallback]))probe(ip);
 });
}
