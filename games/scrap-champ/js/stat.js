// 판 수 세기 (형 12/4). 사건 이름 + 어디서 왔는지(site·itch·other)만 보낸다. 이름·저장·IP 는 안 보냄.
// navigator.sendBeacon 으로 던지고 끝 — 답을 안 기다리고, 실패해도 아무 일 없음. 놀이를 절대 막지 않는다.
// 끄는 곳: 집(localhost·127·192.168·file:) · ?allclear·?testwin · 자동 시험 브라우저(navigator.webdriver) · ?nostat
const API = 'https://scores.ledeuxions.com/scrapchamp/hit';
let on = false, src = 'other';

export function initStat({ test }) {
  try {
    const h = location.hostname, ref = document.referrer || '';
    if (test || navigator.webdriver || !navigator.sendBeacon || location.protocol === 'file:' || /^(localhost|127\.|192\.168\.|10\.|\[::1\]|$)/.test(h) || new URLSearchParams(location.search).has('nostat')) return;
    on = true;
    src = /(^|\.)ledeuxions\.com$/.test(h) ? 'site' : (/itch\.(io|zone)$|hwcdn\.net$/.test(h) || /^https?:\/\/([^/]*\.)?itch\.io\//.test(ref)) ? 'itch' : 'other';
    openHit();
  } catch (e) { on = false; }
}

function send(o) { try { navigator.sendBeacon(API, new Blob([JSON.stringify(o)], { type: 'text/plain' })); } catch (e) { } }
export function hit(e) { if (on) send({ e, s: src }); }

// 연 기기 수(대략): 기기 무작위 값 + 오늘 날짜를 해시해서 open 에만 붙임 → 날마다 다른 값
async function openHit() {
  let u;
  try {
    let id = localStorage.getItem('gocheol_sid');
    if (!id) { id = [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join(''); localStorage.setItem('gocheol_sid', id); }
    const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(id + '|' + new Date().toISOString().slice(0, 10)));
    u = [...new Uint8Array(d)].slice(0, 16).map(x => x.toString(16).padStart(2, '0')).join('');
  } catch (e) { u = undefined; }
  send(u ? { e: 'open', s: src, u } : { e: 'open', s: src });
}
