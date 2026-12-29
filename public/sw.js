self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
// Keep sessions, study progress and chat on the server. Only handle page navigation.
self.addEventListener('fetch', event => {
 if (event.request.mode !== 'navigate' || event.request.method !== 'GET') return;
 const url = new URL(event.request.url);
 if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
 event.respondWith(fetch(event.request).catch(() => new Response(
  '<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Lumi · Mất kết nối</title><main><h1>Chưa kết nối được với Lumi</h1><p>Kiểm tra kết nối Internet để tiếp tục học.</p><a href="">Thử lại</a></main></html>',
  { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } }
 )));
});

self.addEventListener('push',event=>{
 event.waitUntil((async()=>{
  const payload=event.data?.json();
  if(payload?.kind==='recovery-request'||payload?.kind==='recovery-result'){
   const request=payload.kind==='recovery-request';
   await self.registration.showNotification('Lumi · Cấp lại mật khẩu',{
    body:request?'Có yêu cầu mới cần bạn xác minh.':'Đã có phản hồi. Mở Lumi để xem kết quả.',
    icon:'/assets/lumi-192.png',badge:'/assets/lumi-192.png',tag:payload.kind,data:{kind:payload.kind}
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
self.addEventListener('notificationclick',event=>{
 const kind=event.notification.data?.kind;
 if(kind==='recovery-request'||kind==='recovery-result'){
  event.notification.close();
  event.waitUntil((async()=>{
   const path=kind==='recovery-request'?'/admin':'/';
   const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
   const target=windows.find(w=>new URL(w.url).pathname===path);
   if(target){await target.focus();target.postMessage({kind});}
   else await self.clients.openWindow(path);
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
