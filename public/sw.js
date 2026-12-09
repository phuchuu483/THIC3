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
