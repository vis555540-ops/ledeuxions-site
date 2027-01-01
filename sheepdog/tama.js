// tama.js — 1/1 형 「강아지를 다마고치처럼 · 양 몰고 나면 할 게 없어」 → 대표 강아지 바람 4가지 🍖 배 · 🎾 놀이 · 🛁 깨끗 · 💤 기운
// 형 규칙 「끝내고도 기분 좋은가」: 죽음·아픔·떠남 없음 · 벌 주는 시계 없음 · 연속 끊김 없음 · 놓칠까 봐 X. 돌보지 않으면 = 조금 시무룩 (생각 풍선만)
//  · 값 0~100 은 개마다 d.need{play,clean,energy,at} (배는 옛 d.hunger·fedAt 그대로 = hungerOf)
//  · 마당에 있을 때만 조금씩 줄어듦 (배 40분·놀이 25분·깨끗 60분에 100 · 기운은 놀 때마다 ↓ + 아주 천천히). 마당에선 10 밑으로 안 내려감
//  · 떠나 있을 때 (앱 끔·들판): 한 시간에 4 · 40 밑으로는 안 내려감 (밤새 자고 와도 굶주림 없음) · 기운은 쉬었으니 오름
//  · 35 밑 = 생각 풍선 + 그쪽으로 감 (밥그릇 · 나 · 개집) → 채워 주면 꼬리 살랑 + ♥ + 「고마워요!」
//  · 넷 다 80 이상 = 「행복해요!」 + 작은 재주 (빙글 · 데굴 · 폴짝) — 가득 찰 때마다 한 번 (3분에 한 번까지) · 💰+1 하루 3번까지 · 기록 「행복」
//  · 🛁 씻기: 깨끗 50 밑이면 머리 위 🛁 → 톡 → 쓰담처럼 문지르면 보글보글
'use strict';
const NEED_K = ['food', 'play', 'clean', 'energy'];
const NEED_IC = { food: '🍖', play: '🎾', clean: '🛁', energy: '💤' };
const NEED_TX = { food: ['배', 'Food'], play: ['놀이', 'Play'], clean: ['깨끗', 'Clean'], energy: ['기운', 'Energy'] };
const NEED_RATE = { food: 100 / 2400, play: 100 / 1500, clean: 100 / 3600, energy: 100 / 5400 }; // 마당에서 1초에
const NEED_FLOOR = 10, NEED_LOW = 35, NEED_FULL = 80, NEED_OFF_FLOOR = 40, NEED_OFF_DROP = 4, NEED_OFF_REST = 20;
const REST_HOUSE = 1.2, REST_NIGHT = 0.8, REST_NAP = 1.6, TRICK_CD = 180000, TRICK_COIN_DAY = 3, WASH_RUB = 14;
if (!save.tama || typeof save.tama !== 'object') save.tama = { trickAt: 0, n: 0 };

function needRec(d) { if (!d.need || typeof d.need !== 'object') d.need = { play: 70, clean: 80, energy: 80, at: Date.now() }; return d.need; }
function needOf(d, k) {
  if (k === 'food') return hungerOf(d);
  const n = needRec(d), v = Math.max(0, Math.min(100, +n[k] || 0)), h = Math.max(0, (Date.now() - (n.at || Date.now())) / 3600000);
  if (k === 'energy') return Math.min(100, v + h * NEED_OFF_REST);                 // 떠나 있는 동안 쉼
  return Math.max(Math.min(v, NEED_OFF_FLOOR), v - h * NEED_OFF_DROP);           // 한 시간에 4 · 40 밑으로 안 내려감
}
function needSync(d) { const n = needRec(d), t = Date.now(); for (const k of ['play', 'clean', 'energy']) n[k] = needOf(d, k); n.at = t; }
function needSet(d, k, v) { v = Math.max(0, Math.min(100, v)); if (k === 'food') { d.hunger = v; d.fedAt = Date.now(); return; } needSync(d); needRec(d)[k] = v; }
function needAdd(d, k, n) { if (!d || (k !== 'food' && d !== save.dog)) return; needSet(d, k, needOf(d, k) + n); } // 배는 모든 개 · 나머지는 대표만
const needAll = d => NEED_K.map(k => needOf(d, k));
const TM = () => G.tama || (G.tama = { wishT: 5, wish: null, wishShow: 0, last: null, full: false, pending: false, trick: null, nap: 0, wash: null, fx: [], washAt: null });

// ---------- 마당에서 줄고 차기 ----------
function needTick(dt) {
  const d = save.dog; if (!d) return; const T = TM(), o = G.dogW;
  const f = hungerOf(d); if (f > NEED_FLOOR) needSet(d, 'food', Math.max(NEED_FLOOR, f - NEED_RATE.food * dt));
  needSync(d); const n = needRec(d);
  for (const k of ['play', 'clean']) if (n[k] > NEED_FLOOR) n[k] = Math.max(NEED_FLOOR, n[k] - NEED_RATE[k] * dt);
  const rest = o && o.inHouse ? REST_HOUSE : G.sleepy ? REST_NIGHT : T.nap > 0 && G.ai && G.ai.tx == null ? REST_NAP : 0;
  if (rest) n.energy = Math.min(100, n.energy + rest * dt); else if (n.energy > NEED_FLOOR) n.energy = Math.max(NEED_FLOOR, n.energy - NEED_RATE.energy * dt);
}
function leadFree() { const o = G.dogW, Y = YP(), T = TM();
  return !!(o && G.dog && !busy(o) && !o.callTo && !o.toHouse && !o.waitBall && !G.dog.hidden && !G.sleepy && !T.trick && !T.wash && !Y.ball && !(Y.throwT > 0) && !Y.charge && G.ai && G.ai.feed === 0 && !Y.give); }
function tamaThank(k, rest) {
  const o = G.dogW; if (!o || o.inHouse || !G.dog || G.dog.hidden) return; const T = TM();
  o.wagT = 0.8; o.heart = 0; hearts(G.dog.x, G.dog.y - 40, 3); sayAt(o, rest ? LG('기운이 났어요!', 'Feeling better!') : LG('고마워요!', 'Thank you!'), 2); VIB(12);
  if (T.wish === k) { T.wish = null; T.wishShow = 0; } if (k === 'energy') T.nap = 0;
}
function tamaWish(k) { // 생각 풍선 + 바라는 쪽으로 감
  const T = TM(), o = G.dogW; T.wish = k; T.wishShow = 3.2;
  if (k === 'food') goTo(o, YD.bowl.x + 10, YD.bowl.y + 26, false, 3);
  else if (k === 'play') goTo(o, BALL_HAND.x + 22, BALL_HAND.y - 8, false, 3);   // 나(던지는 손) 쪽
  else if (k === 'clean') goTo(o, BALL_HAND.x - 22, BALL_HAND.y - 8, false, 3);
  else if (houseBought()) { o.toHouse = true; goTo(o, DOGH_SPOT.x, DOGH_SPOT.y, false, 1); }     // 개집에 들어가 쉼
  else { T.nap = 30; goTo(o, 92 + Math.random() * 40, 500 + Math.random() * 30, false, 30); sayAt(o, 'z', 30); } // 집이 없으면 풀밭에서 낮잠
}
function startTrick() {
  const T = TM(), o = G.dogW, st = save.tama; T.pending = false;
  T.trick = { kind: ['spin', 'roll', 'hop'][st.n % 3], t: 0, dog: G.dog }; st.n = (st.n | 0) + 1; st.trickAt = Date.now();
  G.ai.tx = null; G.ai.t = 2.5; recAdd('행복');
  const c = dayCount('행복하루'); if (c.n < TRICK_COIN_DAY) { c.n++; save.coins += 1; fx('num', G.dog.x + 26, G.dog.y - 30, '💰+1'); }
  say(LG('행복해요! ' + dogName() + '이(가) 재주를 부려요 ✨', 'So happy! ' + dogName() + ' does a trick ✨'), 3); sfx.win(); VIB([20, 30, 40]);
  hearts(G.dog.x, G.dog.y - 44, 5); writeSave();
}
function tamaUpdate(dt) {
  const T = TM(), d = save.dog, o = G.dogW; if (!d) return;
  needTick(dt);
  for (const e of T.fx) e.t += dt; T.fx = T.fx.filter(e => e.t < e.life);
  const now = needAll(d);
  if (T.last) NEED_K.forEach((k, i) => { const a = T.last[i], b = now[i]; if (a < NEED_LOW && (b - a >= 8 || b >= NEED_LOW)) tamaThank(k, k === 'energy' && b - a < 8); });
  T.last = now;
  if (T.nap > 0) { T.nap -= dt; if (o && (busy(o) || o.callTo || o.toHouse || (G.ai.tx != null && T.nap < 28))) T.nap = 0; else if (o && T.nap > 0 && G.ai.tx == null && !o.say) sayAt(o, 'z', 2); }
  if (T.wash) { T.wash.t += dt; if (T.wash.t > 20 || !o || o.inHouse) T.wash = null; else if (G.ai) { G.ai.tx = null; G.ai.t = Math.max(G.ai.t, 0.5); } }
  // 재주
  if (T.trick) { const k = T.trick; k.t += dt; if (k.dog !== G.dog || k.t > 1.5) { T.trick = null; if (G.dog) G.dog.bob = 0; }
    else { G.ai.tx = null; G.ai.t = Math.max(G.ai.t, 0.6); if (k.kind === 'hop') G.dog.bob = Math.round(Math.abs(Math.sin(k.t / 1.5 * Math.PI * 3)) * 12); else G.dog.bob = Math.round(Math.sin(Math.min(1, k.t / 1.2) * Math.PI) * 8); } }
  const full = now.every(v => v >= NEED_FULL);
  if (full && !T.full) T.pending = true; if (!full) T.pending = false; T.full = full;
  if (T.pending && leadFree() && Date.now() - (save.tama.trickAt || 0) >= TRICK_CD) startTrick();
  // 바람 (35 밑)
  if (T.wishShow > 0) T.wishShow -= dt;
  if (T.wish && now[NEED_K.indexOf(T.wish)] >= NEED_LOW) { T.wish = null; T.wishShow = 0; }
  T.wishT -= dt;
  if (T.wishT <= 0) { T.wishT = 9 + Math.random() * 5;
    const low = NEED_K.map((k, i) => [k, now[i]]).filter(a => a[1] < NEED_LOW).sort((a, b) => a[1] - b[1]);
    if (low.length && leadFree() && !(T.nap > 0)) tamaWish(low[0][0]); else if (!low.length) T.wish = null; }
}
// ---------- 🛁 씻기 ----------
function startWash() { const T = TM(), o = G.dogW; T.wash = { t: 0 }; T.wish = T.wish === 'clean' ? null : T.wish; goTo(o, G.dog.x, G.dog.y, false, 20); sfx.splash(); VIB(12);
  for (let i = 0; i < 6; i++) washBub(G.dog.x + (Math.random() - 0.5) * 30, G.dog.y - 20 - Math.random() * 20);
  say(LG('강아지를 문질러 보글보글 씻겨 주세요 🛁', 'Rub your dog to scrub with bubbles 🛁'), 3.5); }
function washBub(x, y) { TM().fx.push({ x, y, vx: (Math.random() - 0.5) * 24, r: 2.5 + Math.random() * 4, t: 0, life: 0.9 + Math.random() * 0.6 }); }
function washRub(o) {
  const T = TM(), d = save.dog; T.wash.t = 0; needAdd(d, 'clean', WASH_RUB); sfx.brush(); o.petT = 0.45;
  for (let i = 0; i < 5; i++) washBub(G.dog.x + (Math.random() - 0.5) * 34, G.dog.y - 14 - Math.random() * 26);
  if (needOf(d, 'clean') >= 98) { T.wash = null; sfx.win(); sparkle(G.dog.x, G.dog.y - 30, 14); say(LG('반짝반짝 깨끗해요! ✨', 'Squeaky clean! ✨'), 2.5); bondGive(d, 2); writeSave(); }
}
// ---------- 그리기 ----------
function tamaStrip(x, y) { // 위 띠: 아이콘 + 둥근 막대 · 35 밑 = 아이콘이 흔들 + 「!」 (색만이 아니라 모양으로)
  const d = save.dog, v = needAll(d);
  NEED_K.forEach((k, i) => { const ix = x + i * 64, low = v[i] < NEED_LOW, wob = low ? Math.sin(G.time * 9 + i) * 0.28 : 0;
    ctx.save(); ctx.translate(ix + 7, y + 7); ctx.rotate(wob); ltxt(NEED_IC[k], 0, -7, 12, '#000', 'center'); ctx.restore();
    rrFill(ix + 16, y + 3, 33, 9, 4.5, '#2a1e16'); const w = 31 * Math.max(0, Math.min(1, v[i] / 100));
    if (w > 0.5) rrFill(ix + 17, y + 4, Math.max(w, 6), 7, 3.5, low ? '#ff9a6a' : v[i] >= NEED_FULL ? '#ffe680' : '#ffd76a');
    if (low) { softDot(ix + 55, y + 7.5, 5.5, '#fff8e8'); ltxt('!', ix + 55, y + 2, 10, '#b0301a', 'center'); }
    if (G.mode === 'yard' && !G.panel && !G.pop) G.ui.push({ x: ix - 4, y: y - 6, w: 62, h: 26, fn: () => needTap(k), label: 'need ' + k }); });
}
// 형 1/1 「깨끗은 어떻게 해? 그 다음은 기운」 → 위 아이콘을 톡 하면 바로 그 일 (🍖 밥 · 🎾 공 · 🛁 씻기 · 💤 쉬기)
function needTap(k) { const o = G.dogW, d = save.dog; if (!o || !d) return; sfx.click();
  if (G.sleepy && k !== 'energy') { say(LG('지금은 자는 시간이에요 🌙', 'It\'s sleep time 🌙')); return; }
  if (k === 'food') { if (hungerNow() > 90) { say(LG('아직 배불러요!', 'Still full!')); return; } if (G.ai && !G.ai.feed) { G.bowl.sx = 24; G.ai.feed = 1; say(LG('밥그릇에 밥을 담았어요 🍖', 'Food in the bowl 🍖'), 2.5); } return; }
  if (k === 'play') { yardIcon('ball'); return; }
  if (k === 'clean') { if (needOf(d, 'clean') >= 98) { say(LG('벌써 반짝반짝해요!', 'Already squeaky clean!')); return; } if (!TM().wash) startWash(); return; }
  if (k === 'energy') { if (needOf(d, 'energy') >= 98) { say(LG('기운이 넘쳐요!', 'Full of energy!')); return; }
    if (houseBought()) { sendHome(o); say(LG('개집에 들어가 쉬어요 💤 (기운이 차요)', 'Resting in the dog house 💤'), 3); }
    else { const T = TM(); T.nap = 30; goTo(o, 92 + Math.random() * 40, 500 + Math.random() * 30, false, 30); sayAt(o, 'z', 30); say(LG('풀밭에서 낮잠 💤 (기운이 차요)', 'Napping on the grass 💤'), 3); } }
}
function tamaPanelBars(d, x, y) { // 강아지 상세 (대표): 작은 막대 넷
  needAll(d).forEach((v, i) => { const k = NEED_K[i]; ltxt(NEED_IC[k], x, y + i * 20, 12, '#000'); bar(x + 20, y + 1 + i * 20, 96, v / 100); if (v < NEED_LOW) ltxt('!', x + 122, y + i * 20, 12, '#b0301a'); });
}
function thought(x, y, s) { // 생각 풍선 (말풍선과 다른 모양: 구름 + 작은 동그라미 둘)
  const bx = Math.round(x + 22), by = Math.round(y - 84 + Math.sin(G.time * 2.4) * 1.5);
  ctx.fillStyle = 'rgba(58,42,30,0.45)'; for (const [cx, cy, r] of [[x + 8, y - 52, 3.2], [x + 14, y - 60, 4.4]]) { ctx.beginPath(); ctx.arc(cx, cy + 1, r + 1, 0, 7); ctx.fill(); }
  for (const [cx, cy, r] of [[x + 8, y - 52, 3.2], [x + 14, y - 60, 4.4]]) softDot(cx, cy, r, '#fdf6e4');
  for (const [dx, dy, r] of [[-11, 0, 11], [0, -5, 13], [11, 0, 11], [0, 5, 11]]) softDot(bx + dx, by + dy + 1.5, r + 1.2, 'rgba(58,42,30,0.45)');
  for (const [dx, dy, r] of [[-11, 0, 11], [0, -5, 13], [11, 0, 11], [0, 5, 11]]) softDot(bx + dx, by + dy, r, '#fdf6e4');
  ltxt(s, bx, by - 9, 16, '#000', 'center');
}
function tamaDraw() {
  const T = TM(), o = G.dogW; T.washAt = null; if (!o || !G.dog) return;
  for (const e of T.fx) { const p = e.t / e.life, x = e.x + e.vx * e.t, y = e.y - 30 * p; ctx.save(); ctx.globalAlpha = Math.max(0, 1 - p); ctx.strokeStyle = 'rgba(90,130,170,0.9)'; ctx.lineWidth = 1.2;
    ctx.fillStyle = 'rgba(235,248,255,0.8)'; ctx.beginPath(); ctx.arc(x, y, e.r * (1 + p * 0.4), 0, 7); ctx.fill(); ctx.stroke(); softDot(x - e.r * 0.35, y - e.r * 0.35, e.r * 0.28, '#fff'); ctx.restore(); }
  if (o.inHouse || G.dog.hidden) return; const x = Math.round(G.dog.x), y = Math.round(G.dog.y), d = save.dog;
  if (T.wish && T.wishShow > 0 && !T.trick) thought(x, y, NEED_IC[T.wish]);
  if (!T.wash && !T.trick && needOf(d, 'clean') < 50 && !(o.snackT > 0) && !d.o.아픔 && (d.o.젖음 || 0) < 30 && !(o.heart > 0) && !o.say) { bubble(x, y - 56, '🛁'); T.washAt = [x, y - 70]; }
  if (T.wash && !o.say && !(o.heart > 0)) txt(LG('🛁 문질러요', '🛁 Rub!'), x, y - 78, 12, '#fff', 'center'); // 말풍선과 겹치지 않게
}
// 옛 판 비교 시험(softui: 옛 game.js 등을 갈아 끼움)에서는 붙이지 않음 — 도우미가 없으면 그냥 안 씀
const TAMA_OK = typeof rrFill === 'function' && typeof softDot === 'function' && typeof dayCount === 'function' && typeof YP === 'function' && typeof updateYard2 === 'function';
if (TAMA_OK) {
// 재주: 대표 강아지 그림을 돌림 (빙글 = 가운데 · 데굴 = 발 쪽 · 폴짝 = 안 돌림)
const _tamaDrawDog = drawDog;
drawDog = function (cx, cy) {
  const T = G.tama, k = T && T.trick;
  if (!k || G.mode !== 'yard' || k.dog !== G.dog || k.kind === 'hop') return _tamaDrawDog(cx, cy);
  const u = Math.min(1, k.t / 1.2), e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2, a = e * Math.PI * 2 * (k.kind === 'roll' ? -1 : 1) * (G.dog.face < 0 ? -1 : 1);
  const px = Math.round(G.dog.x) - cx, py = Math.round(G.dog.y) - cy - (k.kind === 'roll' ? 12 : 22) - (G.dog.bob || 0);
  ctx.save(); ctx.translate(px + (k.kind === 'roll' ? Math.sin(e * Math.PI) * 10 : 0), py); ctx.rotate(a); ctx.translate(-px, -py); try { _tamaDrawDog(cx, cy); } finally { ctx.restore(); }
};
// ---------- 이어 붙이기 ----------
const _tamaUY2 = updateYard2;
updateYard2 = function (dt) { _tamaUY2(dt); tamaUpdate(dt); };
const _tamaYE = yardEnter;
yardEnter = function () { const T = TM(); T.trick = null; T.nap = 0; T.wash = null; T.wish = null; T.wishShow = 0; T.fx.length = 0; T.last = null; T.wishT = 5; _tamaYE(); };
const _tamaDX = drawYardExtras;
drawYardExtras = function () { _tamaDX(); tamaDraw(); };
const _tamaPet = petTick;
petTick = function (o) { const T = TM(); if (T.wash && o && o.lead) { washRub(o); return; } _tamaPet(o); };
const _tamaDown = yardDown;
yardDown = function (x, y) {
  const T = TM(), o = G.dogW;
  if (T.washAt && Math.abs(x - T.washAt[0]) <= 20 && Math.abs(y - T.washAt[1]) <= 18) { startWash(); return true; }
  if (o && T.wish === 'clean' && T.wishShow > 0 && !T.wash && !G.dog.hidden && Math.hypot(x - G.dog.x, y - (G.dog.y - 18)) < 34) { startWash(); return true; }
  return _tamaDown(x, y);
};
if (typeof walkDone === 'function') { const _tamaWalk = walkDone; walkDone = function () { const r = _tamaWalk.apply(this, arguments); try { for (const p of WALK.dogs || []) { needAdd(p.d, 'play', 35); needAdd(p.d, 'energy', -12); } writeSave(); } catch (e) {} return r; }; }
}
setInterval(() => { if (G.mode === 'yard') writeSave(); }, 10000); // 바람 값 저장 (10초마다)
if (navigator.webdriver) Object.assign(window.__game, { // 시험 기계에서만: 시간 건너뛰기 (마당 안 = 줄어듦 / 떠나 있음 = 한 시간에 4·40 밑 X)
  tamaSkip: sec => { needTick(sec); }, tamaAway: h => { const d = save.dog, n = needRec(d), ms = h * 3600000; needSync(d); d.fedAt -= ms; n.at -= ms; writeSave(); },
});
Object.assign(window.__game, { needTap, needOf, needAdd, needSet, needAll, tama: () => { const T = TM(); return { wish: T.wish, wishShow: T.wishShow, trick: T.trick && T.trick.kind, nap: T.nap, wash: !!T.wash, washAt: T.washAt, pending: T.pending, full: T.full, n: save.tama.n, trickAt: save.tama.trickAt }; }, startWash, tamaWish });
