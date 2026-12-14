// Keep sessions, study progress and chat on the server. Only handle page navigation.
self.addEventListener('fetch', event => {
 if (event.request.mode !== 'navigate' || event.request.method !== 'GET') return;
 const url = new URL(event.request.url);
 if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
 event.respondWith(fetch(event.request).catch(() => new Response(
  '<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Learning · Mất kết nối</title><main><h1>Chưa kết nối được với Learning</h1><p>Kiểm tra kết nối Internet để tiếp tục học.</p><a href="">Thử lại</a></main></html>',
  { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } }
 )));
});

self.addEventListener('push',event=>{
 event.waitUntil((async()=>{
  const payload=event.data?.json();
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
  if(unread>0)await self.registration.showNotification('Học Vui · Hộp thư người dùng',{
   body:'Bạn có '+unread+' tin nhắn chưa đọc từ học sinh.',
   icon:'/assets/learning-192.png',badge:'/assets/learning-192.png',
   tag:'student-chat',renotify:true,data:{kind:'chat'}
  });
 })());
});
self.addEventListener('notificationclick',event=>{
 if(event.notification.data?.kind!=='chat')return;
 event.notification.close();
 event.waitUntil((async()=>{
  const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  const admin=windows.find(w=>new URL(w.url).pathname==='/admin');
  if(admin){await admin.focus();admin.postMessage({kind:'open-inbox'});}
  else await self.clients.openWindow('/admin?inbox=1');
 })());
});
