// sw-saepan.js — 양몰이 새판 PWA (port3, 12/31). 옛 sw.js(캐시 「양몰이-v5.xx」)와 이름도 캐시도 따로.
//  · 캐시 이름은 「양몰이새판-」 으로 시작 → 지울 때도 우리 것만 지움 (옛 캐시는 안 건드림)
//  · 옛 sw.js 는 켜질 때 자기 것 말고 모든 캐시를 지움 (같은 출처면 우리 캐시도) → 그래서 코드는 늘 「새것 먼저」, 못 받으면 캐시
//  · 코드(html·js·json·webmanifest)는 새것 먼저, 그림·소리는 캐시 먼저. 다른 출처(api·선물 그림·광고)는 안 건드림
const CACHE = '양몰이새판-0102a';
const CORE = ['./', 'index.html', 'manifest-saepan.webmanifest', 'save.js', 'game.js', 'dogs.js', 'house.js', 'settings.js', 'ads.js', 'meta.js', 'yard2.js', 'field2.js', 'extras.js', 'port3.js', 'hd.js', 'lamb.js', 'ghost.js', 'pasture.js', 'tama.js', 'garden.js', 'disc.js', 'tunnel.js',
  'icons/아이콘_192.png', 'icons/아이콘_512.png', 'img/양_동작.png', 'img/개/보더콜리.png', 'img/개/보더콜리_아기.png', 'snd/짖기.mp3?v=snd2', 'snd/양.mp3?v=snd2'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => Promise.all(CORE.map(f => c.add(f).catch(() => {})))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('양몰이새판-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
const isCode = p => /\.(html|js|json|webmanifest)$/.test(p) || p.endsWith('/');
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url); if (u.origin !== location.origin) return;
  const nav = e.request.mode === 'navigate';
  const keep = res => { if (res && res.ok && res.status === 200) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)).catch(() => {}); } return res; };
  if (nav || isCode(u.pathname)) e.respondWith(fetch(e.request).then(keep).catch(() => caches.match(e.request).then(r => r || (nav ? caches.match('index.html') : Response.error()))));
  else e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(keep).catch(() => Response.error())));
});
