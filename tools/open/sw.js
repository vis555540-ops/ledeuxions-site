// 아무 파일 열기 서비스워커 — 한 번 열어두면 인터넷이 끊겨도 쓴다.
// 파일은 캐시하지 않는다(파일은 처음부터 서버로 가지 않음). 도구 코드·라이브러리만 담아 둔다.
// 판 올릴 때: V 와 아래 ?v= 를 app.js·handlers.js·build_open_pages.py 의 V 와 같이 바꾼다.
const V = 'open-v2';
const CORE = ['/tools/open/', '/tools/open/app.js?v=2', '/tools/open/app.css?v=2', '/tools/open/handlers.js?v=2', '/tools/open/manifest.webmanifest', '/tools/open/icon-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(V).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('open-v') && k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  // 공유 대상(share_target) — 안드로이드 「공유」로 온 파일을 기기 안 캐시에 잠깐 두고 화면으로 넘긴다. 서버로 안 보냄.
  if (e.request.method === 'POST' && url.origin === location.origin && url.pathname === '/tools/open/share') {
    e.respondWith((async () => {
      try {
        const fd = await e.request.formData();
        const f = fd.getAll('file').find((x) => x && typeof x === 'object' && x.size >= 0);
        if (f) {
          const c = await caches.open('open-share');
          await c.put('shared-file', new Response(f, { headers: { 'X-File-Name': encodeURIComponent(f.name || 'shared'), 'Content-Type': f.type || 'application/octet-stream' } }));
        }
      } catch (err) {}
      return Response.redirect('/tools/open/?shared=1' + (url.searchParams.has('app') ? '&app=1' : ''), 303);
    })());
    return;
  }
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
