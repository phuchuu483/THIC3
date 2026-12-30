self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
// Only immutable public UI assets. Do not intercept session, media or exam data.
const staticCache='lumi-ui-v1';
function immutableAsset(path){
 return /^\/chunks\/[\w-]+-[\w-]{8}\.js$/.test(path) ||
   /^\/chunks\/(?:login|interface|study|admin|shop)-[a-f0-9]{12}\.css$/.test(path) ||
   /^\/assets\/opt-[a-z0-9-]+-[a-f0-9]{12}\.webp$/.test(path);
}
// Batch eviction scans during a burst of module downloads.
let pruning;
function prune(cache){
 if(!pruning)pruning=new Promise(resolve=>setTimeout(resolve,350)).then(async()=>{
  const keys=await cache.keys();
  await Promise.all(keys.slice(0,Math.max(0,keys.length-96)).map(k=>cache.delete(k)));
 }).finally(()=>{pruning=undefined});
 return pruning;
}
async function loadAsset(request){
 const cache=await caches.open(staticCache).catch(()=>null);
 const hit=await cache?.match(request).catch(()=>undefined);
 if(hit)return hit;
 const response=await fetch(request);
 if(cache && response.status===200 && !response.redirected &&
    /^(?:application\/javascript|text\/(?:css|javascript)|image\/webp)\b/i.test(response.headers.get('content-type')||'') &&
    !/private|no-store/i.test(response.headers.get('cache-control')||'')){
  const copy=response.clone();
  // Cache writes must not delay JS delivery on a cold start.
  return {response,write:cache.put(request,copy).then(()=>prune(cache)).catch(()=>{})};
 }
 return response;
}
self.addEventListener('fetch', event => {
 if (event.request.method !== 'GET') return;
 const url = new URL(event.request.url);
 if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
 if(event.request.mode!=='navigate'){
  if(!url.search && immutableAsset(url.pathname) && !event.request.headers.has('Range') &&
     !event.request.headers.has('Authorization') && event.request.cache==='default' && typeof caches!=='undefined'){
   const asset=loadAsset(event.request);
   event.waitUntil(asset.then(result=>result.write).catch(()=>{}));
   event.respondWith(asset.then(result=>result.response||result));
  }
  return;
 }
 event.respondWith(fetch(event.request).catch(() => new Response(
  '<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Lumi · Mất kết nối</title><main><h1>Chưa kết nối được với Lumi</h1><p>Kiểm tra kết nối Internet để tiếp tục học.</p><a href="">Thử lại</a></main></html>',
  { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } }
 )));
});

self.addEventListener('push',event=>{
 event.waitUntil((async()=>{
  const payload=event.data?.json();
  if(payload?.kind==='support'&&/^[a-f0-9]{32}$/.test(payload.id)){
   await self.registration.showNotification('Lumi · Khẩn cấp',{
    body:'Có tin nhắn hỗ trợ từ trang đăng nhập. Chạm để trả lời.',
    icon:'/assets/lumi-192.png',badge:'/assets/lumi-192.png',tag:'support-'+payload.id,renotify:true,
    data:{kind:'support',id:payload.id}
   });
   return;
  }
  if(payload?.kind==='push-test'){
   await self.registration.showNotification('Lumi · Thông báo thử',{
    body:'Thiết bị này đã nhận được thông báo từ Lumi.',
    icon:'/assets/lumi-192.png',data:{kind:'push-test'}
   });
   return;
  }
  if(payload?.kind==='recovery-request'||payload?.kind==='recovery-result'){
   const request=payload.kind==='recovery-request';
   const id=request&&/^[a-f0-9]{32}$/.test(payload.id)?payload.id:null;
   const actions=id&&/^[a-f0-9]{64}$/.test(payload.proof)&&self.Notification?.maxActions>=2;
   const time=id&&Number.isSafeInteger(payload.created)?new Date(payload.created).toLocaleTimeString('vi-VN'):'';
   await self.registration.showNotification('Lumi · Cấp lại mật khẩu',{
    body:request?'Yêu cầu mới'+(time?' lúc '+time:'')+'. Chạm để xem tài khoản trước khi duyệt.':'Đã có phản hồi. Mở Lumi để xem kết quả.',
    icon:'/assets/lumi-192.png',badge:'/assets/lumi-192.png',tag:id?'recovery-'+id:payload.kind,renotify:true,
    data:{kind:payload.kind,id,...(actions?{proof:payload.proof}:{})},
    ...(actions?{actions:[{action:'approve',title:'Đồng ý'},{action:'deny',title:'Từ chối'}]}:{})
   });
   return;
  }
  if(payload?.kind==='exam'){
   await self.registration.showNotification('Lumi · Có bài nộp mới',{
    body:'Mở Lumi để xem kết quả kiểm tra của học viên.',
    icon:'/assets/lumi-192.png',badge:'/assets/lumi-192.png',
    tag:'exam-'+payload.attempt,data:{kind:'exam'}
   });
   return;
  }
  if(payload?.kind!=='chat')return;
  let unread=payload.unread;
  try{
   const response=await fetch('/api/admin/chat-unread',{cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(2500)});
   if(response.ok)unread=(await response.json()).unread;
   else if(response.status===401||response.status===403)unread=0;
  }catch{}
  if('setAppBadge' in self.navigator){
   try{if(unread)await self.navigator.setAppBadge(unread);else await self.navigator.clearAppBadge();}catch{}
  }
  if(unread>0)await self.registration.showNotification('Lumi · Hộp thư người dùng',{
   body:'Bạn có '+unread+' tin nhắn chưa đọc từ học sinh.',
   icon:'/assets/lumi-192.png',badge:'/assets/lumi-192.png',
   tag:'student-chat',renotify:true,data:{kind:'chat'}
  });
 })());
});
async function decideRecovery({id,proof},approve){
 let message='Chưa xác nhận được kết quả. Chạm để kiểm tra trong Lumi.';
 let resolved=false;
 try{
  const response=await fetch('/api/admin/password-recovery',{
   method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',
   headers:{'Content-Type':'application/json'},body:JSON.stringify({id,proof,approve}),
   signal:AbortSignal.timeout(12000)
  });
  if(response.ok&&(await response.json()).ok===true){
   resolved=true;
   message=approve?'Đã cấp lại mật khẩu.':'Đã từ chối yêu cầu.';
  }else if(response.status===409){
   resolved=true;
   message='Yêu cầu đã hết hạn hoặc đã được xử lý.';
  }else if([401,403].includes(response.status)){
   message='Phiên admin đã thay đổi. Chạm để đăng nhập và duyệt trong Lumi.';
  }
 }catch{/* Never retry a password reset when the response was lost. */}
 await self.registration.showNotification('Lumi · Cấp lại mật khẩu',{
  body:message,icon:'/assets/lumi-192.png',tag:'recovery-'+id,
  data:resolved?{kind:'recovery-done'}:{kind:'recovery-request',id}
 });
 if(resolved){
  const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  for(const client of windows)if(new URL(client.url).pathname.startsWith('/admin'))
   client.postMessage({kind:'recovery-done',id});
 }
}
self.addEventListener('notificationclick',event=>{
 const kind=event.notification.data?.kind;
 if(kind==='support'){
  event.notification.close();
  const id=event.notification.data.id;
  if(!/^[a-f0-9]{32}$/.test(id))return;
  event.waitUntil((async()=>{
   const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
   const admin=windows.find(w=>new URL(w.url).pathname==='/admin');
   if(admin){await admin.focus();admin.postMessage({kind:'open-support',id});}
   else await self.clients.openWindow('/admin?support='+id);
  })());
  return;
 }
 if(kind==='recovery-done'){event.notification.close();return;}
 if(kind==='push-test'){
  event.notification.close();
  event.waitUntil(self.clients.openWindow('/admin?exams=1'));
  return;
 }
 if(kind==='recovery-request'||kind==='recovery-result'){
  event.notification.close();
  const {id,proof}=event.notification.data;
  const targeted=kind==='recovery-request'&&/^[a-f0-9]{32}$/.test(id);
  if(targeted&&/^[a-f0-9]{64}$/.test(proof)&&['approve','deny'].includes(event.action)){
   event.waitUntil(decideRecovery({id,proof},event.action==='approve'));
   return;
  }
  event.waitUntil((async()=>{
   const path=kind==='recovery-request'?'/admin':'/';
   const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
   const target=windows.find(w=>new URL(w.url).pathname===path);
   if(target){await target.focus();target.postMessage({kind,id});}
   else await self.clients.openWindow(targeted?'/admin?recovery='+id:path);
  })());
  return;
 }
 const exam=event.notification.data?.kind==='exam';
 if(!exam&&event.notification.data?.kind!=='chat')return;
 event.notification.close();
 event.waitUntil((async()=>{
  const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  const admin=windows.find(w=>new URL(w.url).pathname==='/admin');
  if(admin){await admin.focus();admin.postMessage({kind:exam?'open-exams':'open-inbox'});}
  else await self.clients.openWindow(exam?'/admin?exams=1':'/admin?inbox=1');
 })());
});
