// One short-lived, explicitly requested Agent preview per machine. No storage or recordings.
import {randomUUID} from 'node:crypto';

export function classroomViews({get,fail,now,digest}){
 const views=new Map();
 const instructions=new Map();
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
 return {admin,device,request,instruct,instruction,checkTargets};
}
