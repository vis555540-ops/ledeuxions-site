// lamb.js — 🐑 아기양 (형 1/1 「아기양 태어나면 대박이지」). 맨 뒤(hd.js 다음)에 읽힘.
// 형 규칙: 즐김이지 중독 아님 — 「그만두고도 기분 좋은가」. 놓친 날 벌 없음(셈이 줄지 않음)·기다리라는 재촉 없음·돈·광고와 무관
//  · 태어남: 「잘 돌본 날」 3번 → 다음 아침 마당에서 태어남. 잘 돌본 날 = 그날 저녁에 모두 집에 데려옴 + (그날 돌보기 ✓ 또는 무리 평균 뽀송 ≥ 60)
//    (첫날부터 하루 할 일을 다 하면 4일째 아침). 한 번에 한 마리만 자람 · 무리가 꽉 차면(FLOCK_MAX) 안 태어나고 말도 없음
//  · 아기양은 save.lamb 에 따로 (save.flock 아님) → 들판·대회·털깎기에 안 나감. 5일 지나면 save.flock 으로 (어른 양)
//  · 이름은 이 기기 저장(save.lamb.name → save.flock[].name)에만. 기록(save.v5.기록.아기양)은 숫자만
'use strict';
const LAMB_NEED = 3, LAMB_DAYS = 5, FLOCK_MAX = 9, LAMB_CLEAN = 60, LAMB_K = 0.68; // LAMB_K = 어른 양 크기의 몇 배
const LAMB_NAMES = { ko: ['아기솜', '콩콩이', '몽글이', '꼬마구름', '솜사탕', '보들이', '방실이'], en: ['Lambkin', 'Pip', 'Bean', 'Puffy', 'Sprout', 'Dot', 'Snowy'] };
const LAMB_POP = !navigator.webdriver || params.get('pop') === '1' || params.get('lamb') === '1'; // 옛 시험(웹드라이버)엔 팝업 없이 조용히 (이름은 자동)
if (save.lamb === undefined) save.lamb = null;
save.lambCare = save.lambCare | 0;

function lambBorn() {
  const mom = save.flock.slice().sort((a, b) => (b.mood + b.clean) - (a.mood + a.clean) || a.id - b.id)[0];
  const n = save.v5.기록.아기양 | 0, used = new Set(save.flock.map(s => s.name)), L = LAMB_NAMES[LANG];
  let name = L[n % L.length]; for (let i = 0; i < L.length && used.has(name); i++) name = L[(n + i + 1) % L.length];
  const id = Math.max(-1, ...save.flock.map(s => s.id | 0)) + 1;
  save.lamb = { id, name, wool: 20, clean: 72, mood: 85, deco: '', limp: false, lamb: true, mom: mom.id, days: 1, born: today(), lastDay: today(), seen: !LAMB_POP };
  save.lambCare = 0;
  save.v5.기록.아기양 = n + 1; // 숫자만 (이사 코드에 기록이 실려 가도 이름은 안 감)
}
function lambGrow() {
  const L = save.lamb;
  save.flock.push({ id: L.id, name: L.name, wool: 30, clean: Math.max(60, L.clean), mood: Math.max(80, L.mood), deco: '', limp: false, mom: L.mom, born: L.born });
  save.lamb = null; if (LAMB_POP) save.lambGrown = { id: L.id, name: L.name };
}
// 하루 넘어갈 때 (game.js dailyUpdate 뒤): 어제(save.day) 를 보고 셈
const _lambDaily = dailyUpdate;
dailyUpdate = function () {
  const prev = save.day, had = !!save.lastDate, avgClean = save.flock.reduce((a, s) => a + s.clean, 0) / Math.max(1, save.flock.length);
  const r = _lambDaily();
  if (r && had && prev) {
    const t = today(); let grew = false;
    if (save.lamb && save.lamb.lastDay !== t) { const L = save.lamb; L.days += 1; L.lastDay = t; L.clean = Math.max(50, L.clean - 10); if (L.days > LAMB_DAYS) { lambGrow(); grew = true; } }
    const good = !!prev.evening && (!!prev.care || avgClean >= LAMB_CLEAN);
    if (!save.lamb && !grew && good) save.lambCare = Math.min(LAMB_NEED, save.lambCare + 1); // 아기양이 자라는 동안은 안 셈 (한 마리씩)
    if (!save.lamb && !grew && save.lambCare >= LAMB_NEED && save.flock.length < FLOCK_MAX) { lambBorn(); badgeNotice(); }
    writeSave();
  }
  return r;
};

// ---- 마당: 엄마 곁을 졸졸 ----
function lambMom() { const L = save.lamb; return L ? G.sheep.find(s => s.ref && s.ref.id === L.mom) || null : null; }
function lambClamp(o) { const P = G.pen; if (!P) return; o.x = Math.max(P.L + 14, Math.min(P.R - 14, o.x)); o.y = Math.max(P.T + 28, Math.min(P.B - 2, o.y)); }
function lambEnter() {
  if (!save.lamb || G.mode !== 'yard') { G.lamb = null; return; }
  const m = lambMom(), P = G.pen;
  G.lamb = { x: m ? m.x + 16 : (P.L + P.R) / 2, y: m ? m.y + 6 : P.T + 60, face: m ? m.face : 1, act: G.sleepy ? 'sleep' : 'idle', anim: 0, hop: 0, tagT: 0, playT: 2 + Math.random() * 3, wa: Math.random() * 6.28 };
  lambClamp(G.lamb);
}
const _lambToYard = toYard;
toYard = function (msg) { _lambToYard(msg); lambEnter(); };
function updateLamb(dt) {
  const o = G.lamb; if (!o) return; if (!save.lamb) { G.lamb = null; return; }
  o.hop = Math.max(0, o.hop - dt); o.tagT = Math.max(0, o.tagT - dt); o.playT -= dt;
  const m = lambMom(), P = G.pen;
  let tx, ty;
  if (m) { tx = m.x + (m.face > 0 ? 17 : -17); ty = m.y + 8; } // 엄마 꼬리 쪽, 조금 앞(아래)에
  else { o.wa += (Math.random() - 0.5) * dt * 2; tx = (P.L + P.R) / 2 + Math.cos(o.wa) * 34; ty = (P.T + P.B) / 2 + 14 + Math.sin(o.wa) * 14; } // 엄마가 풀밭에 가 있으면 우리 안에서 기다림
  const dx = tx - o.x, dy = ty - o.y, dl = Math.hypot(dx, dy);
  const sp = G.sleepy && dl < 30 ? 10 : dl > 26 ? 42 : dl > 5 ? 16 : 0;
  if (sp > 0) { const st = Math.min(dl, sp * dt); o.x += dx / dl * st; o.y += dy / dl * st; if (Math.abs(dx) > 0.6) o.face = dx > 0 ? -1 : 1; }
  else if (m) o.face = m.face;
  for (const q of G.sheep) { if (q === m || !q.penned) continue; const ex = q.x - o.x, ey = q.y - o.y, el = Math.hypot(ex, ey); // 다른 양은 살짝 비켜 줌 (아기양이 가려지지 않게)
    const R = ey > 0 ? 30 : 18; if (el < R && el > 0.01) { const k = (R - el) * Math.min(1, dt * 5); q.x += ex / el * k; q.y += ey / el * k; } } // 앞(아래) 양은 더 멀리
  lambClamp(o);
  if (!G.sleepy && o.playT <= 0) { o.playT = 3 + Math.random() * 4; o.hop = 0.35; } // 가끔 혼자 폴짝 (신나서)
  const act = G.sleepy && sp <= 10 ? 'sleep' : sp >= 42 ? 'run' : sp > 0 ? 'walk' : 'idle';
  if (act !== o.act) { o.act = act; o.anim = 0; }
  o.anim += dt * (act === 'run' ? 9 : act === 'walk' ? 5 : 1.5);
}
const _lambUpdYard = updateYard;
updateYard = function (dt) { _lambUpdYard(dt); updateLamb(dt); };
const LAMB_ROW = { idle: 0, walk: 1, run: 7, sleep: 4 };
function drawLamb(o, cx, cy) {
  const L = save.lamb; if (!L) return;
  const x = Math.round(o.x) - cx, y = Math.round(o.y) - cy;
  const h = (o.hop > 0 ? Math.round(Math.sin(o.hop / 0.35 * Math.PI) * 6) : 0) + (o.act === 'run' ? Math.round(Math.abs(Math.sin(o.anim * Math.PI)) * 3) : 0);
  shadow(x, y, 13);
  drawSheepSpr(L, LAMB_ROW[o.act] || 0, Math.floor(o.anim), x - 16, y - 30 - h, o.face < 0, 1, false);
  if (o.tagT > 0) txt(L.name, x, y - 34 - h, 11, '#fff', 'center');
  if (o.act === 'sleep' && Math.floor(G.time * 1.1) % 2 === 0) txt('z', x + 9, y - 22 - Math.floor((G.time * 4) % 5), 10, '#c8d8ff', 'center');
}
function lambTap(x, y) {
  const o = G.lamb; if (!o || !save.lamb || Math.hypot(x - o.x, y - (o.y - 9)) > 15) return false;
  o.tagT = 2.5; o.hop = 0.35; hearts(o.x, o.y - 26, 1); playBuf('양', 0.6, 1.45) || sfx.baa(); return true;
}
const _lambYardTap = yardTap;
yardTap = function (x, y) { if (!G.pop && !G.panel && lambTap(x, y)) return; _lambYardTap(x, y); };

// ---- 그림: 아기양은 ref.lamb. row 0 가만 · 1 걷기 · 7 뛰기 · 4 자기 · 8 엄마곁 ----
function lambPose(row, f) { return row === 4 ? '아기양_자기' : row === 8 ? '아기양_엄마곁' : row === 7 ? (f % 2 ? '아기양_뛰기' : '아기양_걷기') : row === 1 ? (f % 2 ? '아기양_걷기' : '아기양_가만') : '아기양_가만'; }
function hdLamb(ref, row, f, dx, dy, flip, k) {
  if (typeof HD === 'undefined' || !HD.ok) return false; const n = lambPose(row, f | 0), e = HD.J.sheep[n], im = IMG['hd/양/' + n]; if (!e || !im) return false;
  const s = hdSheepS() * k * LAMB_K, p = hdSmooth(true);
  ctx.save(); ctx.translate(dx + 16 * k, dy + 30 * k); if (flip) ctx.scale(-1, 1); ctx.scale(s, s); ctx.translate(-e.w / 2, -e.f);
  ctx.drawImage(im, 0, 0, e.w, e.h);
  if (ref.clean < 92 && e.hw) { const cnt = ref.clean < 50 ? 3 : ref.clean < 72 ? 2 : 1, sz = e.hw * 0.34; ctx.globalAlpha = Math.min(1, 0.45 + (92 - ref.clean) / 60); // 어른 양과 같은 얼룩 (개수로도 앎)
    for (let i = 0; i < cnt; i++) { const [nm, ox, oy] = HD_DIRT[i], di = IMG['hd/꾸미기/' + nm]; if (di) ctx.drawImage(di, e.bx + ox * e.hw - sz / 2, e.by + oy * e.hw - sz / 2, sz, sz * di.height / di.width); }
    ctx.globalAlpha = 1; }
  ctx.restore(); ctx.imageSmoothingEnabled = p; return true;
}
const _lambSpr = drawSheepSpr;
drawSheepSpr = function (ref, row, f, dx, dy, flip, k, flag) {
  if (!ref || !ref.lamb) return _lambSpr(ref, row, f, dx, dy, flip, k, flag);
  if (hdLamb(ref, row, f, dx, dy, flip, k)) return;
  const k2 = k * LAMB_K; _lambSpr({ wool: 40, clean: ref.clean, deco: '' }, row === 7 ? 1 : row === 8 ? 0 : row, f, dx + 16 * k - 16 * k2, dy + 30 * k - 30 * k2, flip, k2, false); // 옛 픽셀 그림: 작은 양
};

// ---- 돌보기: 빗질 목록에 아기양도 (털 깎기·꾸미기·들판은 X) · 「자라는 중 2/5일」 ----
const _lambCare = startCare;
startCare = function (kind, list, pdog) {
  if (kind === 'brush' && !list && save.lamb) list = save.flock.concat([save.lamb]).sort((a, b) => a.clean - b.clean);
  _lambCare(kind, list, pdog);
};
function lambDots(x, y, n) { for (let i = 0; i < LAMB_DAYS; i++) { const cx = x + i * 16; ctx.lineWidth = 2; ctx.strokeStyle = '#5a3a1e'; ctx.fillStyle = i < n ? '#ffd76a' : '#fff'; ctx.beginPath(); ctx.arc(cx, y, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); if (i < n) { ctx.fillStyle = '#5a3a1e'; ctx.beginPath(); ctx.arc(cx, y, 2, 0, Math.PI * 2); ctx.fill(); } } } // 찬 칸 = 가운데 점 (색만 X)
const _lambClose = renderCloseup;
renderCloseup = function () {
  _lambClose();
  const c = G.care; if (G.mode !== 'care' || !c || c.kind === 'pet' || c.kind === 'shop') return;
  const ref = c.list[c.idx]; if (!ref || !ref.lamb) return;
  const d = Math.min(LAMB_DAYS, ref.days | 0), mom = save.flock.find(s => s.id === ref.mom);
  ltxt('🍼 ' + LG('자라는 중 ' + d + '/' + LAMB_DAYS + '일', 'Growing ' + d + '/' + LAMB_DAYS + ' days'), 30, 160, 13, '#3a2a1e');
  lambDots(38, 186, d);
  if (mom) ltxt(LG('엄마: ', 'Mom: ') + mom.name, 30, 198, 11, '#6b5040');
};

// ---- 팝업: 태어남 (2~3초 → 바로 이름) · 다 자람 ----
const _lambPops = yardPopups;
yardPopups = function () {
  if (save.lamb && !save.lamb.seen && !(G.pop && G.pop.k === 'lamb')) { if (G.pop) (G.popQ = G.popQ || []).unshift(G.pop); G.pop = { k: 'lamb' }; }
  else if (save.lambGrown && !(G.pop && G.pop.k === 'lambGrown')) { if (G.pop) (G.popQ = G.popQ || []).unshift(G.pop); G.pop = { k: 'lambGrown', g: save.lambGrown }; }
  _lambPops();
};
function lambAsk(p) {
  const L = save.lamb; if (!L || p.ask) return; p.ask = true;
  askText(LG('이 아기양의 이름은?', 'Name this lamb'), '', SHEEP_NAME_MAX, v => {
    v = Array.from(String(v || '').trim()).slice(0, SHEEP_NAME_MAX).join('').trim(); if (v) L.name = v; // 비우면 자동 이름 그대로
    L.seen = true; writeSave(); popNext();
    if (G.lamb) { G.lamb.tagT = 3; G.lamb.hop = 0.35; hearts(G.lamb.x, G.lamb.y - 26, 3); }
    say(LG('안녕, ' + L.name + '!', 'Hello, ' + L.name + '!'), 3);
  });
  nameIn.placeholder = L.name;
}
function lambDrawBorn(p) {
  const L = save.lamb; if (!L) { popNext(); return; }
  if (p.ask && !L.seen && nameBox.style.display !== 'block') p.ask = false; // 이름 상자가 다른 일로 닫혔으면 다시 물음
  if (p.t0 == null) { p.t0 = G.time; burst(VW / 2, 200, 46, 120); sfx.win(); setTimeout(() => { playBuf('양', 0.7, 1.4) || sfx.baa(); }, 380); }
  const t = G.time - p.t0;
  G.ui.length = 0; ctx.fillStyle = 'rgba(15,12,10,0.6)'; ctx.fillRect(0, 0, VW, VH);
  box(30, 92, VW - 60, 214, '#fff8e8');
  ltxt(LG('🐑 아기양이 태어났어요!', '🐑 A lamb was born!'), VW / 2, 106, 19, '#3a2a1e', 'center');
  const up = Math.min(1, t / 0.4), bob = Math.round(Math.sin(G.time * 3) * 2);
  ctx.save(); ctx.globalAlpha = up;
  if (!(typeof HD !== 'undefined' && HD.ok && hdPutH('양/아기양_엄마곁', VW / 2, 296 + bob, 150 * (0.85 + 0.15 * up)))) {
    const mom = save.flock.find(s => s.id === L.mom); drawSheepSpr(mom, 0, 0, VW / 2 - 70, 200, false, 3, false); drawSheepSpr(L, 0, 0, VW / 2 - 10, 230 + bob, false, 3, false); }
  ctx.restore();
  if (!p.ask) {
    const mom = save.flock.find(s => s.id === L.mom);
    box(40, 322, VW - 80, 64, '#fff8e8');
    ltxt(LG((mom ? mom.name : '엄마') + ' 곁에 꼭 붙어 있어요', 'Snuggled up next to ' + (mom ? mom.name : 'Mom')), VW / 2, 334, 14, '#3a2a1e', 'center');
    ltxt(LG('🍼 5일 지나면 다 자라요', '🍼 Grows up in 5 days'), VW / 2, 358, 12, '#6b5040', 'center');
    uiBtn(VW / 2 - 100, 404, 200, 52, '✏️', LG('이름 지어 주기', 'Give it a name'), () => lambAsk(p), { name: 'lamb-name' });
    if (t > 2.6) lambAsk(p); // 2~3초 뒤 바로 이름 묻기
  }
  drawParts(0, 0);
}
function lambDrawGrown(p) {
  if (p.t0 == null) { p.t0 = G.time; save.lambGrown = null; writeSave(); sparkle(VW / 2, 300, 18); sfx.win(); }
  const t = G.time - p.t0, ref = save.flock.find(s => s.id === p.g.id) || { wool: 30, clean: 100 };
  G.ui.length = 0; ctx.fillStyle = 'rgba(15,12,10,0.55)'; ctx.fillRect(0, 0, VW, VH);
  box(40, 236, VW - 80, 232, '#fff8e8');
  ltxt(LG('🎉 다 자랐어요!', '🎉 All grown up!'), VW / 2, 252, 19, '#3a2a1e', 'center');
  drawSheepSpr(ref, 0, Math.floor(G.time * 2) % 2, VW / 2 - 16 * 2.6, 290, false, 2.6, false);
  ltxt(LG(p.g.name + '도 이제 양 무리와 함께해요', p.g.name + ' now joins the flock'), VW / 2, 384, 13, '#3a2a1e', 'center');
  uiBtn(VW / 2 - 60, 412, 120, 42, '', LG('좋아', 'OK'), () => popNext(), { col: '#e8dcc4', name: 'lamb-grown-ok' });
  if (t > 3.2) popNext();
  drawParts(0, 0);
}
const _lambDrawPop = drawPop;
drawPop = function () {
  const p = G.pop;
  if (p && p.k === 'lamb') { lambDrawBorn(p); return; }
  if (p && p.k === 'lambGrown') { lambDrawGrown(p); return; }
  _lambDrawPop();
};
Object.assign(window.__game, { toYard, startCare, dailyUpdate, LAMB: { LAMB_NEED, LAMB_DAYS, FLOCK_MAX, LAMB_CLEAN, born: lambBorn, grow: lambGrow }, lambTap, careRef }); // 시험용 손잡이 (lamb) — 감싼 toYard·startCare
