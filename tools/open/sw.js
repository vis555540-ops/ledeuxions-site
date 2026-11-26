// 아무 파일 열기 서비스워커 — 한 번 열어두면 인터넷이 끊겨도 쓴다.
// 파일은 캐시하지 않는다(파일은 처음부터 서버로 가지 않음). 도구 코드·라이브러리만 담아 둔다.
// 판 올릴 때: V 와 아래 ?v= 를 app.js·handlers.js·build_open_pages.py 의 V 와 같이 바꾼다.
const V = 'open-v1';
const CORE = ['/tools/open/', '/tools/open/app.js?v=1', '/tools/open/app.css?v=1', '/tools/open/handlers.js?v=1', '/tools/open/manifest.webmanifest', '/tools/open/icon-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(V).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('open-v') && k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;   // 이용권 확인(api) 등은 건드리지 않음
  const mine = url.pathname.startsWith('/tools/open/') || url.pathname.startsWith('/tools/hwp/lib/') || url.pathname.startsWith('/web-projects/iphone-heic/vendor/');
  if (!mine) return;
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then((r) => { const cp = r.clone(); caches.open(V).then((c) => c.put(e.request, cp)); return r; })
      .catch(() => caches.match(e.request).then((m) => m || caches.match('/tools/open/'))));
    return;
  }
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((r) => {
    if (r.ok && r.status === 200) { const cp = r.clone(); caches.open(V).then((c) => c.put(e.request, cp)); }
    return r;
  })));
});
