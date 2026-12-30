// One short-lived, explicitly requested Agent preview per machine. No storage or recordings.
import {randomUUID} from 'node:crypto';
import {pilotProof} from './classroom.mjs';

export function classroomViews({get,fail,now,digest}){
 const views=new Map();
 const instructions=new Map();
 const screens=new Map();
 // One teacher and one latest frame per LAN server. Never persist presentation data.
 let live;
 function stop(){
  for(const client of live?.clients.values()??[])client.res.end();
  clearTimeout(live?.timer);
  live=null;
 }
 function present(session,d){
  const time=now();
  if(live?.until<=time)stop();
  if(d.action==='start'){
   checkTargets(d.targets);
   if(live)fail(409,'Đang có giáo viên chia sẻ màn hình.');
   live={session,key:randomUUID(),targets:new Map(d.targets.map(t=>[t.id,t.instance])),seen:new Map(),clients:new Map()};
  }else{
   if(!live||session!==live.session||d.key!==live.key)fail(409,'Phiên chia sẻ đã kết thúc.');
   if(d.action==='stop'){stop();return {ok:true}}
   if(d.action==='vp8'){
    if(!Buffer.isBuffer(d.bytes)||d.bytes.length<3||d.bytes.length>1048576)fail(400,'Gói video không hợp lệ.');
    const keyFrame=(d.bytes[0]&1)===0;
    if(keyFrame&&(d.bytes.length<10||d.bytes.readUIntBE(3,3)!==0x9d012a))fail(400,'Khung hình VP8 không hợp lệ.');
    const packet=Buffer.allocUnsafe(4+d.bytes.length);
    packet.writeUInt32BE(d.bytes.length);
    d.bytes.copy(packet,4);
    live.videoAt=time;
    let waiting=0,slow=0;
    for(const [id,client] of live.clients){
     if(client.res.destroyed||client.res.writableEnded||screen(id,live.targets.get(id))!=='open'){
      client.res.end();live.clients.delete(id);continue;
     }
     // Do not accumulate stale deltas on a slow machine. Restart at the next key frame.
     if(client.res.writableLength>0){
      client.blockedAt??=time;
      if(client.res.writableLength>98304||time-client.blockedAt>100){
       client.ready=false;slow++;continue;
      }
     }else client.blockedAt=null;
     if(keyFrame)client.ready=true;
     if(client.ready)client.res.write(packet);
     else waiting++;
    }
    return {ok:true,waiting,slow,receivers:live.clients.size};
   }
   if(d.action!=='frame'||typeof d.image!=='string'||d.image.length>340000||
    !/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+=*$/.test(d.image))fail(400,'Khung hình không hợp lệ.');
   if(live.image!==d.image){
    live.image=d.image;
    live.seq=randomUUID();
   }
  }
  clearTimeout(live.timer);
  live.until=time+8000;
  live.timer=setTimeout(stop,8000);
  live.timer.unref?.();
  return {key:live.key,viewers:[...live.seen.values()].filter(t=>time-t<4500).length};
 }
 function receive(id,proof,last,videoResponse){
  const time=now(),instance=live?.targets.get(id);
  if(!instance||!live.image||live.until<=time)return {active:false};
  const station=get(`SELECT m.secret FROM play_stations m JOIN station_agent a ON a.id=m.id
   WHERE m.id=? AND a.instance=? AND a.stamp>?`,id,instance,time-20000);
  if(!station||![time,time-15000].some(t=>proof===pilotProof(station.secret,t)))fail(403,'Phiên Agent không hợp lệ.');
  if(screen(id,instance)!=='open')return {active:false};
  const video=live.videoAt>time-2500;
  if(videoResponse&&video){
   const clients=live.clients;
   clients.get(id)?.res.end();
   const client={res:videoResponse,ready:false};
   clients.set(id,client);
   videoResponse.socket?.setNoDelay(true);
   videoResponse.writeHead(200,{'Content-Type':'application/octet-stream','Cache-Control':'no-store'});
   videoResponse.flushHeaders();
   const check=setInterval(()=>{
    if(live?.clients!==clients||live.videoAt<=now()-2500||screen(id,instance)!=='open'||
     !get('SELECT 1 FROM station_agent WHERE id=? AND instance=? AND stamp>?',id,instance,now()-20000)){
     videoResponse.end();
    }else if(client.ready)live.seen.set(id,now());
   },1000);
   videoResponse.once('close',()=>{clearInterval(check);if(clients.get(id)===client)clients.delete(id)});
   return;
  }
  const seq=live.seq;
  if(last)live.seen.set(id,time);
  return {active:true,video,seq,image:seq===last?undefined:live.image};
 }
 function screen(id,instance){
  const state=screens.get(id);
  return state&&state.instance===instance&&state.until>now()?state.mode:'open';
 }
 function checkTargets(targets){
  if(!Array.isArray(targets)||!targets.length||targets.length>60)
   fail(400,'Chọn từ 1 đến 60 máy.');
  for(const target of targets){
   if(typeof target?.id!=='string'||typeof target.instance!=='string'||
    !get('SELECT 1 FROM station_agent WHERE id=? AND instance=? AND stamp>?',target.id,target.instance,now()-20000))
    fail(409,'Có máy đã ngắt kết nối hoặc đổi phiên. Hãy chọn lại.');
  }
 }
 function instruct(d){
  const {action,targets}=d;
  checkTargets(targets);
  if(['pause','blank','open'].includes(action)){
   for(const {id,instance} of targets){
    if(action!=='open')live?.clients.get(id)?.res.end();
    if(action==='open')screens.delete(id);
    else screens.set(id,{instance,mode:action,until:now()+60*60000});
   }
   return {ok:true};
  }
  if(!['notice','return'].includes(action))fail(400,'Yêu cầu không hợp lệ.');
  const text=typeof d.text==='string'?d.text.trim():'';
  if(action==='notice'&&(!text||text.length>240))fail(400,'Thông báo dài từ 1 đến 240 ký tự.');
  for(const {id,instance} of targets){
   const entry={instance,action,text:action==='notice'?text:'',key:randomUUID()};
   instructions.set(id,entry);
   setTimeout(()=>{if(instructions.get(id)===entry)instructions.delete(id)},30000).unref?.();
  }
  return {ok:true};
 }
 function instruction(id,instance){
  const entry=instructions.get(id);
  return entry?.instance===instance?entry:null;
 }
 function clear(id){
  clearTimeout(views.get(id)?.timer);
  views.delete(id);
 }
 function active(id,instance){
  const v=views.get(id);
  if(!v||v.instance!==instance)return;
  if(v.until<=now()){clear(id);return}
  return v;
 }
 function admin(session,d){
  const {id,instance,action}=d;
  if(typeof id!=='string'||typeof instance!=='string'||!get('SELECT 1 FROM station_agent WHERE id=? AND instance=? AND stamp>?',id,instance,now()-20000))
   fail(409,'Máy đã ngắt kết nối hoặc đổi phiên.');
  let v=active(id,instance);
  if(action==='request'){
   if(v&&v.session!==session)fail(409,'Một giáo viên khác đang xem máy này.');
   clear(id);
   v={instance,session,key:randomUUID(),state:'waiting'};
   views.set(id,v);
  }else if(!v||v.session!==session||v.key!==d.key)fail(409,'Phiên chia sẻ đã kết thúc.');
  if(action==='stop'){clear(id);return {ok:true}}
  if(action!=='read'&&action!=='request')fail(400,'Yêu cầu không hợp lệ.');
  clearTimeout(v.timer);
  v.until=now()+14000;
  v.timer=setTimeout(()=>clear(id),14000);
  v.timer.unref?.();
  const fresh=v.stamp>now()-4000;
  return {key:v.key,state:v.state,sequence:fresh?v.sequence:0,
   image:fresh&&d.sequence!==v.sequence?v.image:null};
 }
 function device(auth,instance,d){
  const token=/^LumiDesktop ([a-f0-9]{64})$/.exec(auth||'')?.[1];
  const station=token&&get('SELECT m.id FROM play_stations m JOIN station_agent a ON a.id=m.id WHERE m.secret=? AND a.instance=?',digest(token),instance||'');
  if(!station)fail(403,'Máy chưa xác thực.');
  const v=active(station.id,instance);
  if(!v||v.key!==d.key||v.state==='stopped')return {active:false};
  if(!['sharing','paused','stopped'].includes(d.state))fail(400,'Trạng thái không hợp lệ.');
  if(d.state==='sharing'&&(typeof d.image!=='string'||d.image.length>96000||!/^\/9j\/[A-Za-z0-9+/]+=*$/.test(d.image)))fail(400,'Hình không hợp lệ.');
  v.state=d.state;
  v.sequence=(v.sequence||0)+1;
  v.stamp=now();
  v.image=d.state==='sharing'?d.image:null;
  return {active:v.state!=='stopped'};
 }
 function request(id,instance){
  const v=active(id,instance);
  return v&&v.state!=='stopped'?v.key:null;
 }
 return {admin,device,request,instruct,instruction,checkTargets,screen,present,receive};
}
