// yard2.js — port2 (12/31) 마당 놀이: ⚾ 공 던지기 · 🦴 간식 · 💩 응가 치우기 · ☔ 비/🛁 목욕/💊 수의사 · ❄ 눈 · 🦋 나비 · 👋 부르기 · 🏠 집에 들어가
//  · 성격 5종 걸음 · 마음(단짝 반기기) · 자람/숨은 능력 알림 · 꾹 누르면 놀이 말풍선 · 문지르면 쓰담(하루 5번 💰) · 감사 현수막 · 진동
// 옛 판: 화면.js S3 (220~870), 개패턴(45~84), 저장.js 배갱신·비갱신·날씨보기. 옛 마당 180×390 → 새 마당 360×780 이라 좌표는 ×2.
'use strict';
const POOP_AFTER = 150000, POOP_MAX = 6, POOP_COIN = 1, POOP_MOOD = 3;
const WET_H = 15, DRY_H = 60, SICK_AUTO_H = 3, VET_COST = 15, SICK_GRACE_LV = 5; // 옛 아픔_봐주는탄은 정의가 없었음(옛 판 버그) → 5탄 전엔 안 아픔
const HOUSE_REST = 120, BALL_DAY = 3, PET_DAY = 5, CALL_DAY = 10;
const WEATHER_URL = 'https://api.open-meteo.com/v1/forecast?latitude=37.57&longitude=126.98&current=precipitation,weather_code';
const PLAY = { x0: 24, x1: 336, y0: 312, y1: 552 };        // 마당 놀이 땅
const BALL_HAND = { x: 180, y: 548 };                            // 공 던지는 손 · 물어 오는 자리
const PUDDLES = [{ x: 104, y: 480 }, { x: 150, y: 420 }, { x: 176, y: 540 }];
const YP = () => G.y2 || (G.y2 = { fx: [], bf: [], rain: [], call: null, ball: null, charge: null, throwT: 0, vet: null, banner: 0, press: null, menu: null, holes: [], dig: null, toy: 'ball' }); // dig: 🕳 구멍은 이번 켬 동안만 (저장 X)
const inPen = (x, y) => x > 180 && x < 360 && y > 270 && y < 420;
const clampPlay = (x, y) => { x = Math.max(PLAY.x0, Math.min(PLAY.x1, x)); y = Math.max(PLAY.y0, Math.min(PLAY.y1, y)); if (inPen(x, y)) y = 430; return [x, y]; };
function playOf(d) { if (!d.play || d.play.date !== today()) d.play = { date: today(), pet: 0, tug: 0, feed: 0 }; return d.play; }
function houseBought() { return !!save.doghouse; }
function raining() { if (params.get('비') === '1') return true; const w = save.v5.날씨; return !!(w && w.비); }
function winter() { if (params.get('눈') === '1') return true; const q = params.get('date'); const m = q ? +q.slice(5, 7) : new Date().getMonth() + 1; return m === 12 || m === 1 || m === 2; }
// ---------- 마당 강아지 목록 (대표 = G.dog, 친구 = G.pals) ----------
function yardDogs() { const L = G.dog ? [Object.assign(G.dogW || (G.dogW = {}), { lead: true, ref: save.dog })] : []; return L.concat(G.pals || []); }
const ox = o => o.lead ? G.dog.x : o.x, oy = o => o.lead ? G.dog.y : o.y;
function goTo(o, x, y, fast, hold) {
  [x, y] = clampPlay(x, y);
  if (o.lead) { const a = G.ai; if (a.feed) return; a.tx = x; a.ty = y; a.run = !!fast && save.dog.days >= 2; a.t = hold == null ? 3 : hold; G.dog.hidden = false; }
  else { o.tx = x; o.ty = y; o.fast = !!fast; o.hold = hold == null ? 3 : hold; o.t = 99; }
}
function busy(o) { return o.ball || o.inHouse || (o.lead && G.ai.feed) || o.ref.o.아픔 || o.dig; }
function sayAt(o, s, t) { o.say = s; o.sayT = t || 2; }
const NA = (d, k, n) => { if (typeof needAdd === 'function') needAdd(d, k, n); }; // tama.js: 강아지 바람 4가지 (배·놀이·깨끗·기운)
function fx(kind, x, y, s, col) { YP().fx.push({ kind, x, y, s, col, t: 0, life: kind === 'num' ? 1.1 : kind === 'heart' ? 1.3 : kind === 'paper' ? 1.2 : 0.45, w: Math.random() * 6 }); }

// ---------- 성격 걸음 (옛 개패턴 셈) ----------
const PERS_W = { 활발: [4, 3, 0.5, 2], 겁많음: [0.5, 1, 3, 0.5], 느긋: [1, 3, 2, 1], 장난꾸러기: [3, 2, 1, 3], 차분: [0.5, 2, 2.5, 1] }; // [뛰기, 산책, 쉬기, 인사]
function wander(o) {
  const d = o.ref, x = ox(o), y = oy(o), any = () => clampPlay(40 + Math.random() * 280, PLAY.y0 + Math.random() * (PLAY.y1 - PLAY.y0)), near = r => clampPlay(x + (Math.random() - 0.5) * r, y + (Math.random() - 0.5) * r);
  if (raining() && houseBought()) { goTo(o, DOGH_SPOT.x + 10 + Math.random() * 30, DOGH_SPOT.y + Math.random() * 20, false, 6); return; }
  if (raining()) { sayAt(o, '💧', 3); o.shiver = 3; goTo(o, ...near(50), false, 4); return; }
  if (hungerOf(d) < 30) { goTo(o, YD.bowl.x + 10, YD.bowl.y + 26, false, 3); sayAt(o, '🍖', 4); return; }
  if (d.mood < 40 && Math.random() < 0.6) { goTo(o, x, y, false, 5 + Math.random() * 4); sayAt(o, '…', 4); return; }
  if (d.days < 2) { const r = Math.random(); if (r < 0.4) goTo(o, ...near(80), false, 2 + Math.random() * 2); else if (r < 0.75) { goTo(o, x, y, false, 5 + Math.random() * 5); sayAt(o, 'z', 4); } else { goTo(o, ...near(80), true, 1.5); sayAt(o, '♪', 1); } return; }
  const w = PERS_W[d.personality] || PERS_W.느긋, run = d.mood >= 70 ? w[0] : w[0] * 0.4, pals = yardDogs().filter(q => q !== o && !q.inHouse);
  const opts = [[w[1], () => goTo(o, ...any(), false, 1.5 + Math.random() * 2)], [w[2], () => goTo(o, x, y, false, 3 + Math.random() * 3)],
    [run, () => { goTo(o, ...any(), true, 1); sayAt(o, '♪', 1.5); }],
    [pals.length ? w[3] : 0, () => { const q = pals[Math.floor(Math.random() * pals.length)]; goTo(o, ox(q) + (ox(q) < x ? 24 : -24), oy(q), false, 1.5); sayAt(o, '♥', 2.5); }]];
  let tot = opts.reduce((s, a) => s + a[0], 0), r = Math.random() * tot; for (const [wt, f] of opts) if ((r -= wt) < 0) { f(); return; } opts[0][1]();
}

// ---------- 마당에 들어올 때 ----------
function yardEnter() {
  const Y = YP(); Y.fx.length = 0; Y.ball = null; Y.charge = null; Y.throwT = 0; Y.call = null; Y.menu = null; Y.press = null; Y.vet = null;
  if (Y.dig) digEnd(false); for (const o of yardDogs()) { o.dig = false; o.ball = null; o.waitBall = false; } // dig: 나갔다 오면 파던 것·물고 있던 것 내려놓음 (구멍은 그대로)
  const h = hourNow(); Y.bf = h >= 7 && h < 19 ? [{ x: 80 + Math.random() * 200, y: 360 + Math.random() * 100, t: Math.random() * 6, col: '#fff0a0' }, { x: 80 + Math.random() * 200, y: 420 + Math.random() * 100, t: Math.random() * 6, col: '#ffb8d8' }] : [];
  // 응가: 옛 저장 좌표(180 판)는 ×2 로 옮겨 새 땅에
  const v = save.v5; v.응가 = (v.응가 || []).map(g => g.n ? g : (([x, y]) => ({ x, y, n: 1 }))(clampPlay((g.x | 0) * 2, (g.y | 0) * 2))).slice(0, POOP_MAX);
  // 응가 남은 시간만큼 다 같이 기분 ↓ (옛 배갱신)
  const now = Date.now(), hrs = v.응가.length && v.응가마지막본 ? Math.max(0, (now - v.응가마지막본) / 3600000) : 0;
  if (hrs > 0) for (const d of save.dogs) d.mood = Math.max(0, d.mood - hrs * POOP_MOOD * Math.min(v.응가.length, POOP_MAX));
  v.응가마지막본 = now; rainUpdate(); weatherFetch();
  // 집에서 쉬는 강아지 (옛 집쉼)
  for (const o of yardDogs()) { const end = v.집쉼[o.ref.id]; if (!end) continue; if (end > now && houseBought()) { o.inHouse = true; if (o.lead) G.dog.hidden = true; }
    else { delete v.집쉼[o.ref.id]; o.ref.mood = Math.min(100, o.ref.mood + 5); } }
  // 자람 · 숨은 능력 알림
  const msgs = [];
  for (const d of save.dogs) { const g = growth(d); if (!d.growSeen) d.growSeen = typeof d.o.자란기록 === 'string' ? d.o.자란기록 : g;
    if (d.growSeen !== g) { d.growSeen = g; msgs.push(dogLabel(d) + ' — ' + (g === '어른' ? LG('다 자랐어요!', 'All grown up!') : LG('제법 컸어요', 'Growing up!'))); VIB([50, 30, 80]); } }
  const hid = save.dogs.find(d => hiddenOpen(d) && !d.o.숨은봄);
  if (hid) { hid.o.숨은봄 = true; msgs.push(dogLabel(hid) + ' — ' + LG('숨은 능력이 깨어났어요! ', 'Hidden gift awakened! ') + LG(HIDDEN[hid.breed][0], HIDDEN[hid.breed][1])); sfx.win(); VIB([60, 40, 90]); }
  if (msgs.length) say(msgs.join(' · '), 4.5);
  const greet = s => { if (!msgs.length) say(s, 3.5); };
  // 반겨주기 (떠나 있던 시간 · 단짝)
  if (!G.sleepy) { const away = AWAY_H; AWAY_H = 0; const ds = yardDogs().filter(o => !o.inHouse);
    if (away >= 6 && ds.length) { ds.forEach((o, i) => { goTo(o, 120 + Math.random() * 120, 500 + Math.random() * 40, true, 2); sayAt(o, '!', 1.5); o.ref.mood = Math.min(100, o.ref.mood + (away >= 24 ? 12 : 6)); });
      greet(away >= 24 ? LG('많이 기다렸어요! 달려옵니다', 'They missed you! Here they come') : LG('집 앞에서 기다리고 있었어요', 'They were waiting for you')); }
    else ds.filter(o => bondStep(o.ref) === '단짝').forEach((o, i) => { goTo(o, 150 + i * 30, 536 + (i % 2) * 14, true, 3); sayAt(o, '♥', 2); }); }
  writeSave(); badgeNotice();
}
// ---------- 비 · 날씨 (옛 비갱신·날씨보기) ----------
function rainUpdate() {
  const v = save.v5, now = Date.now(), hrs = Math.min(6, (now - (v.비마지막본 || now)) / 3600000); v.비마지막본 = now; if (hrs <= 0) return;
  const wetting = raining() && !houseBought();
  for (const d of save.dogs) { if (!(d.yard || d === save.dog)) continue; const o = d.o;
    if (wetting) { o.젖음 = Math.min(100, (o.젖음 || 0) + hrs * WET_H); if (o.젖음 >= 100 && !o.아픔 && progressLv() >= SICK_GRACE_LV) o.아픔 = now; }
    else o.젖음 = Math.max(0, (o.젖음 || 0) - hrs * DRY_H);
    if (o.아픔 && now - o.아픔 > SICK_AUTO_H * 3600000) { o.아픔 = 0; o.젖음 = 0; } }
}
function weatherFetch() {
  const v = save.v5; if (navigator.webdriver || params.has('비')) return; if (v.날씨 && Date.now() - v.날씨.본시각 < 30 * 60000) return;
  fetch(WEATHER_URL).then(r => r.json()).then(j => { const c = j.current || {}, k = c.weather_code | 0;
    const rain = (c.precipitation || 0) > 0 || (k >= 51 && k <= 67) || (k >= 80 && k <= 82) || k >= 95;
    rainUpdate(); v.날씨 = { 비: rain, 본시각: Date.now() }; writeSave(); if (rain && !houseBought() && G.mode === 'yard') say(LG('비가 와요! 집이 있으면 비를 피해요', 'Rain! A dog house keeps them dry'), 3.5); }).catch(() => {});
}
// ---------- 밥 먹은 뒤 응가 예약 (game.js 가 부름) ----------
function onFed(d) { d.o.응가예정 = Date.now() + POOP_AFTER * (d.days < 2 ? 0.55 : 1); }

// ---------- 갱신 (game.js updateYard 끝에서) ----------
function updateYard2(dt) {
  const Y = YP(), now = Date.now(), v = save.v5;
  for (const e of Y.fx) e.t += dt; Y.fx = Y.fx.filter(e => e.t < e.life);
  if (Y.banner > 0) Y.banner = Math.max(0, Y.banner - dt * 1.5);
  if (Y.throwT > 0 && !Y.charge) Y.throwT = Math.max(0, Y.throwT - dt);
  if (Y.charge) Y.charge.t += dt;
  if (Y.call) { Y.call.t += dt; if (Y.call.t > 1.1) Y.call = null; }
  if (Y.vet) { Y.vet.t += dt; if (!Y.vet.done && Y.vet.t > 1.4) { Y.vet.done = true; for (const d of save.dogs) if (d.o.아픔) { d.o.아픔 = 0; d.o.젖음 = 0; d.mood = Math.min(100, d.mood + 10); } writeSave(); sfx.win(); say(LG('다 나았어요!', 'All better!')); } if (Y.vet.t > 3) Y.vet = null; }
  for (const b of Y.bf) { b.t += dt; b.x = Math.max(28, Math.min(332, b.x + Math.cos(b.t * 0.9) * 48 * dt)); b.y = Math.max(312, Math.min(564, b.y + Math.sin(b.t * 1.7) * 32 * dt)); }
  if (raining()) { while (Y.rain.length < 50) Y.rain.push({ x: Math.random() * VW, y: Math.random() * VH, w: Math.random() * 6 });
    const sn = winter(); for (const r of Y.rain) { r.y += (sn ? 80 : 440) * dt; r.x -= (sn ? 12 : 60) * dt; if (sn) r.w += dt * 2; if (r.y > 600) { r.y = -8; r.x = Math.random() * (VW + 60); } } } else Y.rain.length = 0;
  Y.rainT = (Y.rainT || 0) + dt; if (Y.rainT > 60) { Y.rainT = 0; rainUpdate(); weatherFetch(); writeSave(); }
  // 강아지마다
  for (const o of yardDogs()) {
    if (o.sayT > 0) { o.sayT -= dt; if (o.sayT <= 0) o.say = ''; } if (o.heart > 0) o.heart -= dt; if (o.shiver > 0) o.shiver -= dt; if (o.snackT > 0) o.snackT -= dt; if (o.petT > 0) o.petT -= dt;
    if (o.callT > 0) { o.callT -= dt; if (o.callT <= 0 && o.callTo) { goTo(o, o.callTo.x, o.callTo.y, o.callTo.fast, 2.2); if (o.callTo.say) sayAt(o, o.callTo.say, 2.2); o.callTo = null; } }
    if (o.inHouse) { const end = v.집쉼[o.ref.id]; if (!end || end <= now) { o.inHouse = false; delete v.집쉼[o.ref.id]; o.ref.mood = Math.min(100, o.ref.mood + 5); o.heart = 1.2;
        const dx = DOGH_SPOT.x, dy = DOGH_SPOT.y + 4; if (o.lead) { G.dog.hidden = false; G.dog.x = dx; G.dog.y = dy; } else { o.x = dx; o.y = dy; } goTo(o, 80 + Math.random() * 100, 420 + Math.random() * 60, false, 2); writeSave(); } continue; }
    if (o.toHouse) { const dx = DOGH_SPOT.x, dy = DOGH_SPOT.y, dd = Math.hypot(ox(o) - dx, oy(o) - dy); o.houseT = (o.houseT || 0) + dt;
      if (o.houseT % 1.5 < dt) goTo(o, dx, dy, false, 1); // 다른 일이 길을 바꿔도 다시 집으로
      if (dd < 10 || (o.houseT > 5 && dd < 40)) { o.houseT = 0; o.toHouse = false; o.inHouse = true; v.집쉼[o.ref.id] = now + HOUSE_REST * 1000; if (o.lead) G.dog.hidden = true; fx('dust', dx, dy); writeSave(); }
      else if (o.lead ? G.ai.tx == null : o.tx == null) goTo(o, dx, dy, false, 1); }
    // 응가
    if (o.ref.o.응가예정 && now >= o.ref.o.응가예정) { o.ref.o.응가예정 = 0; if (v.응가.length < POOP_MAX) { const [px, py] = clampPlay(ox(o) + 10, oy(o)); v.응가.push({ x: Math.round(px), y: Math.round(py), n: 1 }); writeSave(); } }
    // 물웅덩이 첨벙
    if (raining()) for (const w of PUDDLES) if (Math.hypot(ox(o) - w.x, oy(o) - w.y) < 14 && Math.random() < dt * 4) { fx('drop', ox(o), oy(o) - 4); sfx.splash(); NA(o.ref, 'clean', -4); }
  }
  updateBall(dt); updateDig(dt); // dig: 🕳 굴 파기
  // 나비 쫓기 (활발·장난꾸러기) · 단짝은 스스로 와서 앉음
  if (Y.bf.length && !Y.ball && !raining() && !G.sleepy && Math.random() < dt * 0.3) { const b = Y.bf[Math.floor(Math.random() * Y.bf.length)];
    const o = yardDogs().find(q => !busy(q) && !q.callTo && ['활발', '장난꾸러기'].includes(q.ref.personality)); if (o) { goTo(o, b.x, b.y + 20, true, 1.2); sayAt(o, '🦋', 1.5); } }
  if (!Y.ball && !G.sleepy && !G.pop && Math.random() < dt * 0.12) { const o = yardDogs().find(q => !busy(q) && bondStep(q.ref) === '단짝' && oy(q) < 500); if (o) { goTo(o, 160 + Math.random() * 40, 540, false, 6); sayAt(o, '♥', 4); } }
  // 쓰담 톡톡 진동 (문지르는 빠르기만큼)
  const P = Y.press; if (P && P.over && performance.now() - P.at < 120 && P.speed > 25) { P.vibT = (P.vibT || 0) - dt; if (P.vibT <= 0) { VIB(P.head ? 14 : 8); P.vibT = Math.min(0.25, Math.max(1 / 12, 18 / P.speed)); } }
  if (P && !P.menuDone && P.dog && P.t != null) { P.t += dt; if (P.t > 0.6 && P.dist < 12) { P.menuDone = true; Y.menu = { o: P.dog }; sfx.click(); VIB(15); } }
}
// ---------- ⚾ 공 ----------
function throwTarget() { const k = YP().charge, pw = Math.min(1, k.t / 1.2); let dx = k.x - BALL_HAND.x, dy = k.y - BALL_HAND.y; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
  if (dy > -0.25) { dy = -0.25; const n = Math.hypot(dx, dy); dx /= n; dy /= n; } const dist = 60 + pw * 300; return clampPlay(BALL_HAND.x + dx * dist, BALL_HAND.y + dy * dist); }
function throwBall(tx, ty) {
  const Y = YP(); for (const o of yardDogs()) if (o.waitBall) { o.waitBall = false; }
  const T = 0.9; Y.ball = { x: BALL_HAND.x, y: BALL_HAND.y - 30, vx: (tx - BALL_HAND.x) / T, vy: ((ty - (BALL_HAND.y - 30)) - 0.5 * 400 * T * T) / T, ground: ty, st: 'fly', who: null, t: 0 };
  Y.throwT = 0; sfx.click();
}
function updateBall(dt) {
  const Y = YP(), b = Y.ball; if (!b) return;
  if (b.kind === 'disc') { updateDisc(dt); return; } // dig: 🥏 원반
  if (b.st === 'fly') { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 400 * dt; if (b.vy > 0 && b.y >= b.ground) { b.y = b.ground; b.st = 'down'; } return; }
  if (b.st === 'down') {
    const can = yardDogs().filter(o => !busy(o) && !(o.noPick > 0) && o.ref.personality !== '겁많음' && !(o.lead && G.sleepy));
    if (!can.length) { Y.ball = null; say(LG('다들 겁이 나서 못 뛰어요', 'Too shy to chase it')); return; }
    can.sort((a, c) => Math.hypot(ox(a) - b.x, oy(a) - b.y) - Math.hypot(ox(c) - b.x, oy(c) - b.y));
    const run = [can[0]]; if (can[1] && ['활발', '장난꾸러기'].includes(can[1].ref.personality)) run.push(can[1]); // 경쟁
    run.forEach((o, i) => { o.ball = 'go'; goTo(o, b.x + (i ? 16 : 0), b.y, true, 9); }); b.st = 'chase'; return;
  }
  for (const o of yardDogs()) if (o.noPick > 0) o.noPick -= dt;
  if (b.st === 'chase') { const got = yardDogs().find(o => o.ball === 'go' && Math.hypot(ox(o) - b.x, oy(o) - b.y) < 14);
    if (got) { for (const o of yardDogs()) if (o.ball === 'go' && o !== got) { o.ball = null; goTo(o, ox(o), oy(o), false, 1.4); }
      got.ball = 'carry'; b.who = got; b.st = 'carry'; goTo(got, BALL_HAND.x, BALL_HAND.y, true, 9); sfx.pen(); }
    else if (!yardDogs().some(o => o.ball === 'go')) Y.ball = null; return; }
  if (b.st === 'carry') { const o = b.who; if (!o) { Y.ball = null; return; }
    const face = o.lead ? G.dog.face : o.face; b.x = ox(o) + (face < 0 ? 18 : -18); b.y = oy(o) - 26;
    if (o.ref.days < 2) { o.dropT = (o.dropT || 0) + dt; if (o.dropT > 1.1) { o.dropT = 0; if (Math.random() < 0.35) { // 아기는 가끔 놓침
      b.st = 'down'; b.who = null; [b.x, b.y] = clampPlay(ox(o) + (face < 0 ? 24 : -24), oy(o)); o.ball = null; sayAt(o, '?', 0.9); o.noPick = 1.4; goTo(o, ox(o), oy(o), false, 0.9); return; } } }
    if (Math.hypot(ox(o) - BALL_HAND.x, oy(o) - BALL_HAND.y) < 12) { b.st = 'drop'; b.t = 0; b.x = ox(o) + 6; b.y = oy(o) + 2; o.ball = null; o.waitBall = true; goTo(o, ox(o), oy(o), false, 12); o.heart = 1.2; o.snackT = 3.5;
      const d = o.ref, n = playOf(d); recAdd('공'); NA(d, 'play', 15); NA(d, 'energy', -5);
      if ((n.ball | 0) < BALL_DAY) { n.ball = (n.ball | 0) + 1; d.mood = Math.min(100, d.mood + 10); dogPlayed(d, 1); bondGive(d, 3); fx('num', ox(o), oy(o) - 48, '+1'); fx('heart', ox(o) - 12, oy(o) - 40); sfx.pen(); }
      else hearts(ox(o), oy(o) - 40, 2);
      if (!save.v5.처음.공) { save.v5.처음.공 = true; say(dogLabel(d) + ' — ' + LG('처음으로 공을 물어왔어요!', 'Fetched the ball for the first time!')); }
      writeSave(); }
    return; }
  if (b.st === 'drop') { b.t += dt; const o = b.who;
    if (b.t > 3 && !b.nudged) { b.nudged = true; b.x += 8; if (o) { sayAt(o, '⚽', 2); if (o.lead) G.dog.barkT = 0.45; } sfx.bark(); } // 안 던지면 코로 툭
    if (b.t > 10) { if (o) o.waitBall = false; Y.ball = null; } }
}
// ---------- 입력 (game.js 의 포인터에서) ----------
const YARD_ICONS = () => [['⚾', 'ball'], ['🦴', 'snack'], ['🚶', 'walk'], ['🗺', 'map'], ['🏅', 'badges'], ['📋', 'missions'], ['🎁', 'gacha']];
function dogAt(x, y) { for (const o of yardDogs()) { if (o.inHouse) continue; if (Math.hypot(x - ox(o), y - (oy(o) - 20)) < 28) return o; } return null; }
function yardDown(x, y) { // true = 먹음
  const Y = YP(), v = save.v5;
  if (Y.menu) { Y.menu = null; return false; }
  // 머리 위 아이콘 (간식·목욕·수의사)
  for (const o of yardDogs()) { if (o.inHouse) continue; const hx = ox(o), hy = oy(o) - 70; if (Math.abs(x - hx) > 20 || Math.abs(y - hy) > 18) continue;
    if (o.snackT > 0) { o.snackT = 0; recAdd('간식'); o.ref.mood = Math.min(100, o.ref.mood + 6); o.ref.hunger = Math.min(100, hungerOf(o.ref) + 5); o.ref.fedAt = Date.now(); o.heart = 1.2; VIB(12); fx('heart', hx, hy + 20); sfx.click(); return true; }
    if (o.ref.o.아픔) { if (Y.vet) return true; if (save.coins < VET_COST) { say(LG('코인이 모자라요 (수의사 💰15)', 'Need 💰15 for the vet')); return true; } save.coins -= VET_COST; writeSave(); Y.vet = { t: 0 }; sfx.click(); return true; }
    if ((o.ref.o.젖음 || 0) >= 30) { NA(o.ref, 'clean', 10); o.ref.o.젖음 = 0; o.ref.mood = Math.min(100, o.ref.mood + 5); o.heart = 1; bondGive(o.ref, 2); writeSave(); sfx.splash(); fx('drop', hx, hy + 10); say(LG('뽀송뽀송해졌어요', 'Nice and dry!')); return true; }
  }
  if (Y.throwT > 0 && y > PLAY.y0 - 20 && y < 560) { Y.charge = { x, y, t: 0 }; return true; }
  const pi = v.응가.findIndex(g => Math.hypot(g.x - x, g.y - y) < 24);
  const hl = holeAt(x, y); if (hl) { holeTap(hl); return true; } // dig: 🕳 구멍 톡 → 메우기
  if (pi >= 0) { v.응가.splice(pi, 1); save.coins += POOP_COIN; recAdd('응가'); sfx.pen(); fx('num', x, y - 12, '+' + POOP_COIN); if (!v.처음.응가) { v.처음.응가 = true; say(LG('깨끗해졌어요! 응가를 치우면 코인이 생겨요', 'All clean! Cleaning up earns coins')); } writeSave(); return true; }
  if (y >= 236 && y < 270 && x > 66 && x < 352) { tapBanner(); return true; }
  const o = dogAt(x, y);
  Y.press = { x, y, dist: 0, at: performance.now(), speed: 0, dog: o, t: o ? 0 : null, rub: 0 };
  return false;
}
function yardMove(x, y) {
  const Y = YP(); if (Y.charge) { Y.charge.x = x; Y.charge.y = y; return; }
  const P = Y.press; if (!P) return;
  const m = Math.hypot(x - P.x, y - P.y), now = performance.now(), gap = Math.max(8, now - P.at);
  P.speed = P.speed * 0.6 + m / (gap / 1000) * 0.4; P.at = now; P.dist += m; P.x = x; P.y = y;
  if (P.dist > 12 && Y.menu) Y.menu = null;
  const o = P.dist > 12 ? dogAt(x, y) : null; P.over = o; if (o) { P.head = y < oy(o) - 26; o.petT = 0.45; }
  if (o) { P.rub += m; if (P.rub > 80) { P.rub = 0; petTick(o); } }
}
function petTick(o) { // 옛 쓰담: 40px(×2) 문지를 때마다. 하루 5번까지 💰+1 · 기분+5 · 마음+2
  const d = o.ref, n = playOf(d); recAdd('쓰담'); save.v5.쓰담해봄 = true; NA(d, 'play', 3);
  if ((n.pet | 0) < PET_DAY) { n.pet = (n.pet | 0) + 1; d.mood = Math.min(100, d.mood + 5); dogPlayed(d, 1); bondGive(d, 2); VIB(30); fx('num', ox(o), oy(o) - 52, '+1'); }
  else if (!(o.heart > 0)) say(LG('오늘은 충분히 놀았어요', 'That\'s enough play for today'));
  o.heart = 1; fx('heart', ox(o) + (Math.random() - 0.5) * 28, oy(o) - 48); if (o.lead) G.dog.idleT = 2; writeSave();
}
function yardUp() {
  const Y = YP();
  if (Y.charge) { const [tx, ty] = throwTarget(), pw = Math.min(1, Y.charge.t / 1.2); Y.charge = null; if (Y.toy === 'disc' && daytime()) throwDisc(tx, ty, pw); else throwBall(tx, ty); return; }
  const P = Y.press; Y.press = null; if (!P || P.menuDone) return;
  if (P.dist < 8 && !P.dog && !G.panel && !G.pop) callDogs(P.x, P.y);
}
function callDogs(x, y) { // 옛 부르기
  if (y < PLAY.y0 - 10 || y > 566 || inPen(x, y) || G.sleepy) return false;
  const list = yardDogs().filter(o => !busy(o) && !o.toHouse); if (!list.length) return false;
  YP().call = { x, y, t: 0 }; sfx.click();
  list.forEach((o, i) => { const d = o.ref, st = bondStep(d), p = d.personality || '느긋';
    const fast = p === '활발' || p === '장난꾸러기' || st === '단짝';
    let late = p === '겁많음' ? 0.8 : p === '차분' ? 0.45 : 0.15; if (st === '익숙') late += 0.5; else if (st === '단짝') late = 0;
    const shy = st === '낯선', odd = d.days < 2 ? 28 : 0; if (shy) late += 0.7;
    const tx = shy ? ox(o) + (x - ox(o)) * 0.45 : x, ty = shy ? oy(o) + (y - oy(o)) * 0.45 : y;
    o.callTo = { x: tx + (i - (list.length - 1) / 2) * 30 + (Math.random() - 0.5) * odd, y: ty + (i % 2) * 18 + (Math.random() - 0.5) * odd, fast, say: shy ? '?' : st === '단짝' ? '♥' : '' };
    o.callT = late + i * 0.1 + 0.01;
    const n = playOf(d); if ((n.call | 0) < CALL_DAY) { n.call = (n.call | 0) + 1; d.mood = Math.min(100, d.mood + 2); o.heart = 1; bondGive(d, 1); } });
  writeSave(); return true;
}
function sendHome(o) { YP().menu = null; if (!houseBought()) { say(LG('강아지 집을 사면 들어가 쉴 수 있어요', 'Buy a dog house so they can rest inside')); return; } o.toHouse = true; o.heart = 0.8; goTo(o, DOGH_SPOT.x, DOGH_SPOT.y, false, 1); sfx.click(); }
function tapBanner() { const Y = YP();
  if (bannerMove()) { sfx.click(); openScr('move'); return; }
  Y.banner = 1; sfx.win(); VIB(15); for (let i = 0; i < 4; i++) fx('heart', 80 + i * 70 + Math.random() * 20, 250);
  for (let i = 0; i < 14; i++) fx('paper', 80 + Math.random() * 260, 244 + Math.random() * 10, '', ['#ff8aa0', '#ffd23f', '#8fd0ff', '#a8e070', '#ffffff'][i % 5]); }
function bannerMove() { try { return !APP_NATIVE && today() < MOVE_END && ((save.v5.최고탄 | 0) > 0 || save.dogs.length > 1) && !localStorage.getItem('양몰이_이사코드'); } catch (e) { return false; } }
function yardIcon(k) {
  const Y = YP();
  if (k === 'ball') { if (Y.ball) { if (Y.ball.st === 'drop') Y.ball = null; else return; } if (!yardDogs().length) return;
    if (Y.throwT > 0) { toyToggle(); return; } // dig: 던질 준비 중에 한 번 더 = ⚾ ↔ 🥏
    Y.throwT = 15; if (!save.v5.처음.공던짐) { save.v5.처음.공던짐 = true; writeSave(); } say(LG('화면을 꾹 눌렀다 떼면 던져요 · 꾹 누를수록 멀리', 'Press and release to throw · hold longer to throw farther'), 4); }
  else if (k === 'snack') { if (save.bones < 1) { say(LG('뼈다귀가 모자라요 🦴', 'Not enough bones 🦴')); return; }
    const L = yardDogs().filter(o => !o.inHouse); if (!L.length) return; const o = L.reduce((a, q) => Math.hypot(ox(q) - 30, oy(q) - 570) < Math.hypot(ox(a) - 30, oy(a) - 570) ? q : a);
    save.bones -= 1; recAdd('간식'); const d = o.ref; d.mood = Math.min(100, d.mood + 10); d.hunger = Math.min(100, hungerOf(d) + 6); d.fedAt = Date.now(); o.heart = 1.5; bondGive(d, 2); VIB(15);
    fx('heart', ox(o), oy(o) - 48); fx('heart', ox(o) + 12, oy(o) - 40); fx('num', 90, 556, '🦴-1', '#ffe9a0'); writeSave(); if (!save.v5.처음.간식버튼) { save.v5.처음.간식버튼 = true; say(LG('냠냠! 간식을 줬어요', 'Yum! A treat')); } }
  else if (k === 'walk') { walkEnter(); openScr('walk'); }
  else if (k === 'map') openScr('map');
  else if (k === 'badges') openBadges();
  else if (k === 'missions') popPush({ k: 'mission' });
  else if (k === 'gacha') openGacha();
}
// ---------- 🕳 굴 파기 · 🥏 원반 (1/1 형 「낮에 대회 말고도 강아지랑 할 거리」) — 낮에만 · 바쁜 개는 안 함 · 잃는 것 없음 ----------
// 구멍: 마당 시간 60~120초마다 (열린 구멍 2개까지, 빈 땅에만) 강아지가 스스로 가서 팜 → 톡 3번 = 메움 (하루 5번 💰+1) · 4번에 1번 보물 (🦴 또는 💰 하나, 늘 좋은 것만)
// 원반: ⚾ 단추를 던질 준비 중에 한 번 더 누르면 🥏 (단추 줄이 360 에 꽉 차서 바꿈 단추로) · 꾹 눌렀다 떼면 둥실 날아감 → 대표 강아지가 달려가 점프해서 받음
const DIG_MIN = 60, DIG_MAX = 120, HOLE_MAX = 2, HOLE_COIN_DAY = 5, DISC_COIN_DAY = 5, DIG_T = 2.6, JUMP_T = 0.6, HOLE_R = [0, 9, 13, 17];
const DIG_AUTO = !navigator.webdriver || params.get('dig') === '1'; // 옛 시험(웹드라이버)엔 저절로 안 팜 (?dig=1 · __game.digTry 로만)
function daytime() { const h = hourNow(); return h >= 5 && h < 19 && !G.sleepy; }
function dayCount(k) { const v = save.v5; if (!v[k] || v[k].날 !== today()) v[k] = { 날: today(), n: 0 }; return v[k]; }
function holeSpotOk(x, y) { // 빈 땅: 흙길·우리·개집·밥그릇·물통·던지는 손·단추 줄·나무 밑·꽃·응가·웅덩이·다른 구멍에서 떨어진 곳
  const far = (px, py, r) => Math.hypot(x - px, y - py) > r;
  if (x < 26 || x > 240 || y < 440 || y > 512 || (x > 50 && x < 154) || inPen(x, y - 16)) return false;
  if (!far(DOGH_SPOT.x, DOGH_SPOT.y, 48) || !far(YD.bowl.x + 12, YD.bowl.y + 10, 40) || !far(YD.trough.x + 14, YD.trough.y + 8, 40) || !far(BALL_HAND.x, BALL_HAND.y, 44)) return false;
  for (const h of YP().holes) if (!far(h.x, h.y, 46)) return false;
  for (const g of save.v5.응가 || []) if (!far(g.x, g.y, 34)) return false;
  for (const w of PUDDLES) if (!far(w.x, w.y, 30)) return false;
  for (const f of G.flats || []) if (!far(f.x + 8, f.y + 10, 16)) return false;
  for (const o of G.obst || []) if (!far(o.x, o.y, (o.r || 10) + 24)) return false;
  return true;
}
const openHoles = () => YP().holes.filter(h => h.st !== 'flat').length;
function digReady() { const Y = YP(); return daytime() && !raining() && G.mode === 'yard' && !G.panel && !G.pop && !Y.dig && !Y.ball && !Y.charge && !(Y.throwT > 0) && !Y.menu && openHoles() < HOLE_MAX; }
function digTry(o) { // o = { x, y, tr: 'bone'|'coin'|null } (시험용으로 고를 수 있음). 못 파면 false
  o = o || {}; const Y = YP(); if (!digReady()) return false;
  const L = yardDogs().filter(q => !busy(q) && !q.callTo && !q.toHouse && !q.waitBall && !(q.lead && G.dog.hidden)); if (!L.length) return false;
  let spot = o.x != null && holeSpotOk(o.x, o.y) ? [o.x, o.y] : null;
  for (let i = 0; i < 80 && !spot; i++) { const left = Math.random() < 0.2, x = Math.round(left ? 28 + Math.random() * 22 : 156 + Math.random() * 84), y = Math.round(440 + Math.random() * 72); if (holeSpotOk(x, y)) spot = [x, y]; }
  if (!spot) return false;
  const dog = L[Math.floor(Math.random() * L.length)], tr = o.tr !== undefined ? o.tr : Math.random() < 0.25 ? (Math.random() < 0.5 ? 'bone' : 'coin') : null;
  Y.dig = { o: dog, x: spot[0], y: spot[1], st: 'walk', t: 0, pt: 0, tr }; dog.dig = true;
  goTo(dog, spot[0] + 24, spot[1] + 2, false, 9); sayAt(dog, '👃', 1.6); return true;
}
function digEnd(done) {
  const Y = YP(), D = Y.dig; if (!D) return; Y.dig = null; const o = D.o; o.dig = false;
  if (D.hole) { D.hole.st = 'open'; if (done) D.hole.sz = 3; }
  if (o.lead) G.ai.t = 1.5; else o.t = 1.5;
  if (done) { NA(o.ref, 'play', 10); NA(o.ref, 'clean', -15); NA(o.ref, 'energy', -6); sayAt(o, '♪', 1.6); if (!save.v5.처음.구멍) { save.v5.처음.구멍 = true; writeSave(); say(LG('땅을 팠어요! 구멍을 톡톡톡 세 번 눌러 메워 주세요', 'A hole! Tap it 3 times to fill it in'), 4); } }
}
function dirtFx(x, y, up, back) { const a = Math.random() < (back == null ? 0.5 : back) ? 1 : -1; // back = 뒤(오른쪽)로 튈 몫
  YP().fx.push({ kind: 'dirt', x, y, vx: a * (18 + Math.random() * 70), vy: -(50 + Math.random() * 90) * up, r: 1.8 + Math.random() * 2, col: Math.random() < 0.5 ? '#7a5230' : '#a57c4c', t: 0, life: 0.5 + Math.random() * 0.25 }); }
function updateDig(dt) {
  const Y = YP(), D = Y.dig;
  for (const h of Y.holes) h.t += dt; if (Y.holes.some(h => h.st === 'flat' && h.t >= 3)) Y.holes = Y.holes.filter(h => h.st !== 'flat' || h.t < 3);
  for (const o of yardDogs()) if (o.wagT > 0) { o.wagT -= dt; if (o.lead) G.dog.bob = Math.max(G.dog.bob || 0, Math.round(Math.abs(Math.sin(o.wagT * 14)) * 3)); else if (!(o.hop > 0)) o.hop = 0.3; } // 메우면 꼬리 살랑 (폴짝)
  if (D) { const o = D.o; D.t += dt;
    if (!yardDogs().includes(o) || o.inHouse || o.ball || o.toHouse || (o.lead && (G.ai.feed || G.dog.hidden)) || o.ref.o.아픔 || !daytime()) digEnd(false);
    else if (D.st === 'walk') { const d = Math.hypot(ox(o) - (D.x + 24), oy(o) - (D.y + 2));
      if (d < 7 || (D.t > 6 && d < 30)) { D.st = 'dig'; D.t = 0; D.hole = { x: D.x, y: D.y, sz: 1, st: 'dig', tr: D.tr, t: 0, by: o }; Y.holes.push(D.hole); }
      else if (D.t > 10) digEnd(false);
      else if (o.lead ? G.ai.tx == null : o.tx == null) goTo(o, D.x + 24, D.y + 2, false, 9); }
    else { // 파는 중: 제자리에서 앞발로 콩콩 (몸 위아래) + 흙이 뒤로 튐
      if (o.lead) { G.ai.tx = null; G.ai.t = Math.max(G.ai.t, 0.5); G.dog.face = 1; G.dog.idleT = 0; G.dog.bob = Math.floor(D.t * 9) % 2 * 2; }
      else { o.tx = null; o.t = Math.max(o.t, 0.5); o.face = 1; o.mode = 'idle'; if (!(o.hop > 0)) o.hop = 0.22; }
      D.hole.sz = Math.min(3, 1 + Math.floor(D.t / (DIG_T / 3)));
      D.pt -= dt; if (D.pt <= 0) { D.pt = 0.07; dirtFx(D.x + 4, D.y - 2, 1, 0.75); dirtFx(D.x, D.y - 1, 0.8, 0.75); }
      if (D.t % 0.55 < dt) sfx.pop();
      if (D.t >= DIG_T) digEnd(true); } }
  if (Y.digNext == null) Y.digNext = DIG_MIN + Math.random() * (DIG_MAX - DIG_MIN);
  if (DIG_AUTO && !Y.dig && digReady()) { Y.digNext -= dt; if (Y.digNext <= 0) Y.digNext = digTry() ? DIG_MIN + Math.random() * (DIG_MAX - DIG_MIN) : 10; }
}
function holeAt(x, y) { return YP().holes.find(h => h.st === 'open' && Math.hypot(x - h.x, (y - h.y) * 1.2) < Math.max(24, HOLE_R[h.sz] + 12)); }
function holeTap(h) {
  const v = save.v5; h.sz -= 1; sfx.pop(); VIB(10); for (let i = 0; i < 7; i++) dirtFx(h.x + (Math.random() - 0.5) * 16, h.y - 1, 0.5);
  if (h.sz > 0) return; // 톡마다 구멍이 작아짐 (모양으로 앎)
  h.st = 'flat'; h.t = 0; recAdd('구멍'); const n = dayCount('구멍하루');
  if (n.n < HOLE_COIN_DAY) { n.n++; save.coins += 1; fx('num', h.x, h.y - 14, '💰+1'); } else fx('num', h.x, h.y - 14, '✓');
  const o = h.by; if (o && yardDogs().includes(o) && !o.inHouse) { NA(o.ref, 'play', 5); o.heart = 1.4; o.wagT = 0.8; fx('heart', ox(o), oy(o) - 44); }
  if (h.tr) { if (h.tr === 'bone') save.bones += 1; else save.coins += 1; YP().fx.push({ kind: 'gem', x: h.x, y: h.y - 12, s: h.tr === 'bone' ? '🦴' : '💰', t: 0, life: 1.8 }); sfx.win(); VIB([20, 30, 40]);
    say(h.tr === 'bone' ? LG('보물이다! 뼈다귀를 찾았어요 🦴+1', 'Treasure! A bone 🦴+1') : LG('보물이다! 반짝 코인을 찾았어요 💰+1', 'Treasure! A shiny coin 💰+1'), 3); }
  else if (!v.처음.구멍메움) { v.처음.구멍메움 = true; say(LG('다 메웠어요! 마당이 다시 평평해요', 'All filled! The yard is smooth again'), 3); }
  writeSave();
}
// ---- 🥏 원반 ----
function toyToggle() { const Y = YP();
  if (!daytime()) { Y.toy = 'ball'; say(LG('원반은 낮에 해요 ☀️', 'Frisbee is for daytime ☀️')); return; }
  Y.toy = Y.toy === 'disc' ? 'ball' : 'disc'; Y.throwT = 15; sfx.pop(); VIB(10);
  say(Y.toy === 'disc' ? LG('🥏 원반! 꾹 눌렀다 떼면 둥실 날아가요', '🥏 Frisbee! Press and release to throw') : LG('⚾ 공으로 바꿨어요', 'Switched to ⚾ ball'), 3); }
function throwDisc(tx, ty, pw) {
  const Y = YP(); for (const o of yardDogs()) o.waitBall = false;
  const sx = BALL_HAND.x, sy = BALL_HAND.y, L = Math.hypot(tx - sx, ty - sy) || 1;
  const b = Y.ball = { kind: 'disc', st: 'fly', sx, sy, tx, ty, L, T: 1.5 + L / 320, H: 34 + (pw == null ? 0.5 : pw) * 22, cv: (Math.random() < 0.5 ? -1 : 1) * (14 + Math.random() * 14), t: 0, age: 0, x: sx, y: sy, z: 30, who: null };
  Y.throwT = 0; sfx.click();
  const ok = q => !busy(q) && !(q.noPick > 0) && !q.toHouse && !(q.lead && (G.sleepy || G.dog.hidden)), L2 = yardDogs().filter(ok);
  const o = L2.find(q => q.lead) || L2.filter(q => q.ref.personality !== '겁많음')[0]; // 대표 강아지 먼저
  if (o) { b.who = o; o.ball = 'go'; goTo(o, tx, ty, true, 9); sayAt(o, '!', 0.8); }
  return b;
}
function discAt(b, s) { // 둥실: 가운데서 느려짐 (u) · 옆으로 살짝 휨 (cv) · 높이 z
  const u = s + 0.07 * Math.sin(Math.PI * 2 * s), nx = -(b.ty - b.sy) / b.L, ny = (b.tx - b.sx) / b.L, c = b.cv * Math.sin(Math.PI * u);
  return [b.sx + (b.tx - b.sx) * u + nx * c, b.sy + (b.ty - b.sy) * u + ny * c, 30 * (1 - u) + b.H * Math.sin(Math.PI * u)]; }
const jumpOff = o => o.lead ? (G.dog.bob || 0) : (o.hop > 0 ? Math.round(Math.sin(o.hop / 0.45 * Math.PI) * 6) : 0);
function mouthOf(o) { const face = o.lead ? G.dog.face : o.face; return [ox(o) + (face < 0 ? 16 : -16), oy(o) - 28 - jumpOff(o)]; }
function discDone() { const Y = YP(); for (const o of yardDogs()) if (o.ball) o.ball = null; Y.ball = null; }
function discCatch(o) {
  const Y = YP(), d = o.ref, n = dayCount('원반하루'); Y.discRow = (Y.discRow || 0) + 1;
  recAdd('원반'); NA(d, 'play', 15); NA(d, 'energy', -5); sayAt(o, LG('잡았다! ✨', 'Got it! ✨'), 1.8); // ♥ 는 떠오르는 하트로 (머리 위 ♥ 가 있으면 말풍선이 가려짐) d.mood = Math.min(100, d.mood + 8); dogPlayed(d, 0); bondGive(d, 3); VIB([20, 30, 40]);
  fx('heart', ox(o) - 10, oy(o) - 50); fx('heart', ox(o) + 10, oy(o) - 44); Y.fx.push({ kind: 'gem', x: ox(o), y: oy(o) - 56, s: '✨', t: 0, life: 1, small: true });
  if (n.n < DISC_COIN_DAY) { n.n++; save.coins += 1; fx('num', ox(o) + 28, oy(o) - 24, '💰+1'); }
  if (Y.discRow >= 2) say(LG(Y.discRow + '번 연달아 받았어요! 👏', Y.discRow + ' catches in a row! 👏'), 2.5);
  else if (!save.v5.처음.원반) { save.v5.처음.원반 = true; say(dogLabel(d) + ' — ' + LG('원반을 공중에서 받았어요!', 'Caught the frisbee in mid-air!'), 3); }
  writeSave();
}
function updateDisc(dt) {
  const Y = YP(), b = Y.ball; let o = b.who; b.age += dt;
  if (b.age > 30) { discDone(); return; }
  const there = (q, x, y) => q.lead ? G.ai.tx == null : q.tx == null;
  if (b.st === 'fly') { b.t += dt; const s = Math.min(1, b.t / b.T); [b.x, b.y, b.z] = discAt(b, s);
    if (o && o.ball === 'go' && s > 0.2 && b.z < 62 && Math.hypot(ox(o) - b.x, oy(o) - b.y) < 30) { // 🐕 폴짝 — 공중에서 받기
      b.st = 'jump'; b.jt = 0; b.from = [b.x, b.y - b.z]; o.ball = 'carry'; if (o.lead) { G.dog.face = b.x > ox(o) ? -1 : 1; G.dog.barkT = 0.3; } else o.face = b.x > ox(o) ? -1 : 1;
      goTo(o, ox(o), oy(o), false, 9); sfx.bark(); discCatch(o); return; }
    if (s >= 1) { b.st = 'down'; b.z = 0; Y.discRow = 0; sfx.pop(); fx('dust', b.x, b.y); } return; }
  if (b.st === 'jump') { b.jt += dt; const k = Math.sin(Math.min(1, b.jt / JUMP_T) * Math.PI);
    if (o.lead) G.dog.bob = Math.round(k * 24); else if (b.jt < 0.1) o.hop = 0.45;
    if (b.jt >= JUMP_T) { b.st = 'carry'; goTo(o, BALL_HAND.x, BALL_HAND.y, true, 9); } return; }
  if (b.st === 'down') {
    if (!o || o.ball !== 'go') { const L = yardDogs().filter(q => !busy(q) && !(q.noPick > 0) && !q.toHouse && !(q.lead && (G.sleepy || G.dog.hidden)));
      if (!L.length) { discDone(); say(LG('다들 바빠서 못 가요', 'Everyone is busy right now')); return; }
      L.sort((a, c) => Math.hypot(ox(a) - b.x, oy(a) - b.y) - Math.hypot(ox(c) - b.x, oy(c) - b.y)); o = b.who = L[0]; o.ball = 'go'; goTo(o, b.x, b.y, true, 9); return; }
    if (Math.hypot(ox(o) - b.x, oy(o) - b.y) < 14) { o.ball = 'carry'; b.st = 'carry'; b.fetched = true; goTo(o, BALL_HAND.x, BALL_HAND.y, true, 9); sfx.pen(); }
    else if (there(o)) goTo(o, b.x, b.y, true, 9); return; }
  if (b.st === 'carry') { if (!o || o.ball !== 'carry') { discDone(); return; } [b.x, b.y] = mouthOf(o); b.z = 0;
    if (Math.hypot(ox(o) - BALL_HAND.x, oy(o) - BALL_HAND.y) < 12) { b.st = 'drop'; b.t = 0; b.x = ox(o) + 6; b.y = oy(o) + 2; o.ball = null; o.waitBall = true; goTo(o, ox(o), oy(o), false, 12); o.heart = 1.2;
      if (b.fetched) { const d = o.ref; NA(d, 'play', 8); NA(d, 'energy', -3); d.mood = Math.min(100, d.mood + 5); bondGive(d, 1); fx('heart', ox(o), oy(o) - 40); } writeSave(); }
    else if (there(o)) goTo(o, BALL_HAND.x, BALL_HAND.y, true, 9); return; }
  if (b.st === 'drop') { b.t += dt;
    if (b.t > 3 && !b.nudged) { b.nudged = true; b.x += 8; if (o) { sayAt(o, '🥏', 2); if (o.lead) G.dog.barkT = 0.45; } sfx.bark(); } // 또 던져 달라고 코로 툭
    if (b.t > 10) { if (o) o.waitBall = false; Y.ball = null; } }
}
// ---------- 그리기 ----------
function drawYardGround(cx, cy) { // 땅에 붙은 것 (Y 정렬 전)
  const v = save.v5;
  if (raining()) for (const w of PUDDLES) { ctx.fillStyle = 'rgba(111,147,196,0.5)'; ctx.beginPath(); ctx.ellipse(w.x, w.y, 18, 6, 0, 0, Math.PI * 2); ctx.fill(); }
  for (const g of v.응가 || []) { if (!g.n) continue; const x = Math.round(g.x), y = Math.round(g.y);
    ctx.fillStyle = '#5a3a20'; ctx.fillRect(x - 6, y - 4, 14, 4); ctx.fillStyle = '#7a5230'; ctx.fillRect(x - 4, y - 8, 10, 4); ctx.fillStyle = '#8a6a3c'; ctx.fillRect(x - 2, y - 12, 6, 4);
    const f = G.time * 3 + g.x; softDot(x + Math.cos(f) * 10 + 1, y - 15 + Math.sin(f * 1.7) * 6, 1.3, '#2a2a2a'); }
  for (const h of YP().holes || []) drawHole(h); // dig: 🕳
  const Y = YP(); if (Y.call) { const k = Y.call, a = Math.max(0, 1 - k.t / 1.1); ctx.save(); ctx.globalAlpha = a * 0.85; ctx.strokeStyle = '#f0e0a0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(k.x, k.y, 8 + k.t * 32, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); }
}
// ---- 🕳 · 🥏 그리기 (부드럽게: 둥근 타원만 · hd 그림 img/hd/마당/구덩이_1~3·원반 이 생기면 그것을, 없으면 이 그림) ----
const hdYardPic = n => typeof HD !== 'undefined' && HD.ok && !!IMG['hd/마당/' + n];
function oval(x, y, rx, ry, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); }
function drawHole(h) {
  const x = Math.round(h.x), y = Math.round(h.y);
  if (h.st === 'flat') { ctx.save(); ctx.globalAlpha = Math.max(0, 1 - h.t / 3); // 메운 자리: 살짝 봉긋한 흙 → 3초에 걸쳐 풀로 사라짐
    if (hdYardPic('메운자리') && hdPutW('마당/메운자리', x, y + 6, 34)) { ctx.restore(); return; } // tama: 이음 그림 (없으면 아래 코드 그림)
    oval(x, y + 0.5, 15, 5.6, '#8a6a44'); oval(x - 1, y - 0.6, 12, 4, '#a9875c'); oval(x - 3, y - 1.6, 6, 1.6, 'rgba(255,240,210,0.45)'); softDot(x + 8, y + 1, 1.3, '#7a5a38'); ctx.restore(); return; }
  if (hdYardPic('구덩이_' + h.sz) && hdPutW('마당/구덩이_' + h.sz, x - 4, y + 8, HOLE_R[h.sz] * 2 + 20, true)) return; // tama: 흙 둔덕이 왼쪽에 오게 뒤집음 (개는 오른쪽에 서서 팜)
  const r = HOLE_R[h.sz], ry = r * 0.46, mr = 4 + h.sz * 2.2, mx = x - r - mr + 1; // 흙 둔덕은 왼쪽 옆 (개는 오른쪽에 서서 팜)
  oval(mx, y + 1.2, mr + 1.2, mr * 0.55 + 1.2, '#6e4a2a'); oval(mx, y, mr, mr * 0.55, '#946638'); oval(mx - 1, y - mr * 0.22, mr * 0.55, mr * 0.24, '#b48550');
  oval(x, y, r + 3, ry + 2.2, '#8a6440'); oval(x, y + 0.5, r, ry, '#3a2616'); oval(x + 0.5, y + ry * 0.35, r * 0.68, ry * 0.55, '#22160c');
  oval(x - r * 0.3, y - ry - 0.8, r * 0.45, 1.2, 'rgba(255,235,200,0.35)'); softDot(x + r + 3, y + 2, 1.4, '#6e4a2a'); softDot(x + 3, y + ry + 2.6, 1.2, '#8a6440');
}
function drawDisc(x, y, rot, sc, flat) { // tama: 이음 파랑 원반 그림 — 날 때 기울기·크기(sc) · 바닥에선 납작하게(flat). 없으면 코드 그림
  x = Math.round(x); y = Math.round(y);
  const im = hdYardPic('원반') && IMG['hd/마당/원반'];
  if (im) { const w = 24 * (sc || 1), h = w * im.height / im.width * (flat ? 0.78 : 1), p = hdSmooth(true); ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0); ctx.drawImage(im, -w / 2, -h / 2, w, h); ctx.restore(); ctx.imageSmoothingEnabled = p; return; }
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0);
  oval(0, 1.7, 11, 4.5, '#24476e');                       // 아래 테 (두께)
  oval(0, 0, 11, 4.2, '#5ab0f0');                         // 윗면
  ctx.strokeStyle = '#2f6aa0'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.ellipse(0, 0, 7, 2.5, 0, 0, Math.PI * 2); ctx.stroke(); // 안쪽 고리 (모양으로 원반)
  oval(-4, -1.5, 3.4, 1.1, 'rgba(255,255,255,0.8)');      // 반짝
  ctx.restore();
}
function drawDiscFly(b) {
  let x = b.x, y = b.y - (b.z || 0), rot = 0;
  if (b.st === 'fly') { const sh = Math.max(4, 9 - b.z / 12); ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(b.x, b.y + 0.5, sh, sh * 0.33, 0, 0, Math.PI * 2); ctx.fill(); rot = Math.sin(b.t * 5) * 0.12 + b.cv * 0.006; }
  else if (b.st === 'jump' && b.who) { const [mx, my] = mouthOf(b.who), k = Math.min(1, b.jt / 0.2); x = b.from[0] + (mx - b.from[0]) * k; y = b.from[1] + (my - b.from[1]) * k; }
  drawDisc(x, y, rot, b.st === 'fly' ? 1 + Math.min(0.35, (b.z || 0) / 160) : 1, b.st === 'down' || b.st === 'drop'); // tama: 높이 날수록 살짝 크게 · 바닥이면 납작
}
function drawGem(e) { // 보물 톡 (🦴·💰) · 잡았다 ✨ — 커졌다 살짝 줄며 떠오름
  const k = Math.min(1, e.t / 0.25), pop = (e.small ? 0.6 : 1) * (k < 1 ? k * 1.25 : 1.25 - Math.min(0.25, (e.t - 0.25) * 1.5)), yy = Math.round(e.y - 22 * Math.min(1, e.t / 0.6));
  ctx.globalAlpha = Math.max(0, Math.min(1, (e.life - e.t) / 0.5));
  if (!e.small) { softDot(e.x, yy, 17 * pop, 'rgba(255,248,220,0.9)'); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + e.t * 1.5; softDot(e.x + Math.cos(a) * 24 * pop, yy + Math.sin(a) * 24 * pop, 2.2, '#fff3b0'); } }
  ltxt(e.s, e.x, yy - Math.round(12 * pop), Math.max(8, Math.round(22 * pop)), '#000', 'center');
}
function bubble(x, y, s) { ctx.font = 'bold 16px sans-serif'; const w = Math.max(30, Math.ceil(ctx.measureText(s).width) + 14); box(Math.round(x - w / 2), y - 30, w, 30, '#fdf6e4'); ctx.fillStyle = '#fdf6e4'; ctx.beginPath(); ctx.moveTo(x - 4, y - 3); ctx.lineTo(x, y + 3); ctx.lineTo(x + 4, y - 3); ctx.closePath(); ctx.fill(); ltxt(s, x, y - 24, 15, '#000', 'center'); }
function drawYardExtras() {
  const Y = YP(), sn = winter();
  // 감사 현수막 (톡 → 하트·꽃종이 / 이사 안내)
  { const L = 70, Rr = 350, top = 240, bump = Y.banner > 0 ? Math.round(Math.sin(Y.banner * 18) * Y.banner * 4) : 0;
    ctx.fillStyle = '#5a3a20'; ctx.fillRect(L - 4, top - 8, 6, 40); ctx.fillRect(Rr - 2, top - 8, 6, 40);
    for (let x = L + 2; x < Rr - 2; x += 4) { const k = (x - L) / (Rr - L), w = Math.round(Math.sin(k * Math.PI) * 5 + Math.sin(G.time * 2.2 + x * 0.035) * 2) + bump;
      ctx.fillStyle = '#7a5230'; ctx.fillRect(x, top + w - 2, 4, 2); ctx.fillStyle = (x >> 4) % 2 ? '#fff1c8' : '#ffe7a8'; ctx.fillRect(x, top + w, 4, 22); ctx.fillStyle = '#c98b3a'; ctx.fillRect(x, top + w + 22, 4, 2); }
    ltxt(bannerMove() ? LG('📦 새 앱 곧 나와요! 톡 → 이사 코드', '📦 New app soon! Tap for a move code') : LG('설치해 주셔서 감사해요! 🐑', 'Thanks for playing! 🐑'), 210, top + 8, 12, '#7a3a1a', 'center'); }
  // 강아지 머리 위: 간식·수의사·목욕·말풍선·눈 쌓임
  for (const o of yardDogs()) { if (o.inHouse) continue; const x = Math.round(ox(o)), y = Math.round(oy(o)), d = o.ref;
    if (sn && (o.lead ? (G.dog.mode === 'sit' || G.dog.mode === 'idle') : o.mode !== 'walk')) { const hh = typeof hdHeadOf === 'function' && hdHeadOf(d); if (hh) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(hh[0], hh[1] + 1, Math.max(4, hh[2] * 0.28), 2.2, 0, Math.PI, 0); ctx.fill(); } else { ctx.fillStyle = '#fff'; ctx.fillRect(x - 8, y - (dogFSOf(d) === 48 ? 44 : 30), 16, 2); } } // hd.js: 눈은 그린 머리 위에
    if (o.snackT > 0) bubble(x, y - 56, '🦴'); else if (d.o.아픔) bubble(x, y - 56, '💊'); else if ((d.o.젖음 || 0) >= 30) bubble(x, y - 56, '🛁');
    else if (o.heart > 0) txt('♥', x, Math.round(y - 74 - (1 - Math.min(1, o.heart)) * 18), 18, '#f06080', 'center');
    else if (o.say === 'z') txt(Math.floor(G.time * 1.5) % 2 ? 'z' : 'Z', x + 14, Math.round(y - 70 - (G.time * 6 % 6) * 2), 14, '#c8d8ff', 'center');
    else if (o.say) bubble(x, y - 56, o.say);
    if (Y.ball && Y.ball.who === o && Y.ball.st === 'carry') { /* 공은 아래에서 그림 */ } }
  if (houseBought() && yardDogs().some(o => o.inHouse)) { const n = yardDogs().filter(o => o.inHouse).length, x = DOGH_SPOT.x, y = YD.dogh.y + 10;
    ctx.save(); ctx.globalAlpha = 0.22 + 0.08 * Math.sin(G.time * 2); ctx.fillStyle = '#ffd87a'; ctx.beginPath(); ctx.arc(x, y + 14, 26, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    txt('💤' + (n > 1 ? '×' + n : ''), x + 20, Math.round(y - 16 - (G.time * 8) % 10), 14, '#c8d8ff', 'center'); }
  // 나비
  for (const b of Y.bf) { const s = Math.floor(b.t * 9) % 2 ? 4 : 6, x = b.x + 1, y = b.y; // softfx: 둥근 날개 (팔랑 = 날개 폭이 바뀜)
    ctx.fillStyle = b.col; ctx.strokeStyle = 'rgba(42,30,22,0.45)'; ctx.lineWidth = 1; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.ellipse(x + sx * (1 + s / 2), y - 0.6, s / 2 + 0.4, 2.4, sx * 0.35, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    ctx.strokeStyle = '#5a4a30'; ctx.lineWidth = 1.8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y - 2.5); ctx.lineTo(x, y + 2.5); ctx.stroke(); }
  // 공
  if (Y.ball && Y.ball.kind === 'disc') drawDiscFly(Y.ball); // dig: 🥏
  else if (Y.ball) { const b = Y.ball; ctx.fillStyle = 'rgba(0,0,0,0.25)'; if (b.st === 'fly') { ctx.beginPath(); ctx.ellipse(b.x, b.ground + 0.5, 5, 1.6, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#5a2a1a'; ctx.beginPath(); ctx.arc(Math.round(b.x), Math.round(b.y) + 2, 7, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#e04848'; ctx.beginPath(); ctx.arc(Math.round(b.x), Math.round(b.y), 6, 0, Math.PI * 2); ctx.fill(); softDot(Math.round(b.x) - 2, Math.round(b.y) - 2, 1.5, '#ffb0a0'); }
  if (Y.throwT > 0) { ctx.fillStyle = 'rgba(255,233,160,0.10)'; ctx.fillRect(0, PLAY.y0 - 20, VW, 270); const up = Math.floor(G.time * 3) % 2;
    if (Y.toy === 'disc' && daytime()) drawDisc(BALL_HAND.x, BALL_HAND.y - 30 - up, Math.sin(G.time * 3) * 0.1); else { // dig: 🥏 손에 든 원반
    ctx.fillStyle = '#5a2a1a'; ctx.beginPath(); ctx.arc(BALL_HAND.x, BALL_HAND.y - 30 - up, 8, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#e04848'; ctx.beginPath(); ctx.arc(BALL_HAND.x, BALL_HAND.y - 31 - up, 7, 0, Math.PI * 2); ctx.fill(); }
    txt(LG('꾹 눌렀다 떼면 던져요', 'Press and release to throw'), VW / 2, 300, 14, '#ffe9a0', 'center');
    if (daytime()) txt(Y.toy === 'disc' ? LG('🥏 원반 · 단추 한 번 더 → ⚾ 공', '🥏 Frisbee · tap button again → ⚾ ball') : LG('⚾ 공 · 단추 한 번 더 → 🥏 원반', '⚾ Ball · tap button again → 🥏 frisbee'), VW / 2, 318, 12, '#fff8e8', 'center');
    if (daytime() && Y.toy === 'disc' && typeof openDisc === 'function') uiBtn(VW / 2 - 70, 342, 140, 34, '🥏', LG('원반 놀이', 'Disc game'), () => openDisc(), { small: true, name: 'yard-discgame', col: '#bfe3f7' }); } // disc.js: 크게 하는 한 판
  if (typeof openTunnel === 'function' && daytime() && !Y.menu && !(Y.throwT > 0) && !Y.charge) { const h = Y.holes.find(q => q.st === 'open'); // tunnel.js: 강아지가 판 🕳 구멍 밑에 「땅굴 파기」 (구멍 톡 메우기는 그대로)
    if (h) uiBtn(Math.round(Math.max(4, Math.min(VW - 124, h.x - 60))), Math.round(h.y + 22), 120, 30, '🕳', LG('땅굴 파기', 'Dig tunnel'), () => openTunnel(), { small: true, name: 'yard-tunnel', col: '#e8c89a' }); }
  if (Y.charge) { const k = Y.charge, pw = Math.min(1, k.t / 1.2), [tx, ty] = throwTarget();
    rrFill(Math.round(k.x) - 30, Math.round(k.y) + 24, 60, 12, 6, '#3a2a1a'); if (pw > 0.02) rrFill(Math.round(k.x) - 28, Math.round(k.y) + 26, Math.max(8, Math.round(56 * pw)), 8, 4, pw >= 1 ? '#ff8a60' : '#ffe9a0');
    ctx.strokeStyle = '#ffe9a0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(tx, ty, 8, 0, Math.PI * 2); ctx.stroke(); }
  // 비 · 눈
  if (Y.rain.length) { if (sn) { ctx.fillStyle = 'rgba(200,220,255,0.18)'; ctx.fillRect(0, 0, VW, 600); for (const r of Y.rain) softDot(r.x + Math.sin(r.w) * 6 + 2, r.y + 2, 2.2, 'rgba(255,255,255,0.9)'); } // softfx: 둥근 눈송이
    else { ctx.fillStyle = 'rgba(20,30,60,0.28)'; ctx.fillRect(0, 0, VW, 600); ctx.save(); ctx.strokeStyle = 'rgba(180,210,255,0.7)'; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.beginPath(); for (const r of Y.rain) { ctx.moveTo(r.x + 1, r.y + 1); ctx.lineTo(r.x + 1, r.y + 9); } ctx.stroke(); ctx.restore(); } } // softfx: 둥근 끝 빗줄기
  if (Y.vet) { const x = VW + 40 - Math.min(1, Y.vet.t / 1.2) * 180; txt('🚑', Math.round(x), 300, 28, '#fff', 'center'); if (Y.vet.t > 1.2) txt(LG('수의사', 'Vet'), Math.round(x), 276, 13, '#fff', 'center'); }
  // 떠오르는 것
  for (const e of Y.fx) { const p = e.t / e.life, a = 1 - p; ctx.save(); ctx.globalAlpha = Math.max(0, a);
    if (e.kind === 'num') txt(e.s, Math.round(e.x), Math.round(e.y - 44 * p), 16, e.col || '#ffe680', 'center');
    else if (e.kind === 'heart') txt('♥', Math.round(e.x + Math.sin(p * 6) * 10), Math.round(e.y - 52 * p), 16 + p * 6, '#ff8aa0', 'center');
    else if (e.kind === 'paper') softFx(e.x + Math.sin(p * 8 + e.w) * 8 + 2, e.y - 36 * p + p * p * 80 + 2, 5, e.col, e.w * 7 % 3 < 1 ? 'dot' : 'rect', e.w + p * 9, 1, undefined, 1.6); // softfx: 둥근 꽃종이 (흐려짐은 위 a)
    else if (e.kind === 'dirt') softDot(e.x + e.vx * e.t, e.y + e.vy * e.t + 170 * e.t * e.t, e.r, e.col); // dig: 흙 튐
    else if (e.kind === 'gem') drawGem(e); // dig: 보물 · 잡았다 반짝
    else if (e.kind === 'dust') { ctx.fillStyle = '#c9b48a'; ctx.beginPath(); ctx.arc(e.x, e.y - p * 8, 2 + p * 4, 0, Math.PI * 2); ctx.fill(); }
    else { ctx.fillStyle = '#a8cdf0'; ctx.beginPath(); ctx.arc(e.x + (p - 0.5) * 20, e.y - 12 * p, 3, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore(); }
  // 놀이 단추 줄
  const ic = YARD_ICONS(), ready = { badges: badgesReady() > 0, missions: missionReady(), ball: Y.throwT > 0 };
  ic.forEach(([e, k], i) => { const x = 6 + i * 50; if (k === 'ball' && Y.toy === 'disc' && daytime()) e = '🥏'; uiBtn(x, 560, 46, 38, e, '', () => yardIcon(k), { col: ready[k] ? '#f0d08a' : '#eae0c8', name: 'yard-' + k, off: k === 'snack' && save.bones < 1, offFn: () => say(LG('뼈다귀가 모자라요 🦴', 'Not enough bones 🦴')) });
    if (ready[k] && k !== 'ball') { softDot(x + 38, 566, 5, '#fff8e8'); softDot(x + 38, 566, 3.6, '#e05a4a'); }
    if (k === 'ball' && daytime()) { softDot(x + 38, 569, 7.5, 'rgba(110,70,30,0.35)'); softDot(x + 38, 569, 6.5, '#fff8e8'); ltxt(Y.toy === 'disc' ? '⚾' : '🥏', x + 38, 563, 9, '#000', 'center'); } }); // dig: 작은 바꿈 표 (다음 장난감) // softfx: 둥근 알림 점 (있음/없음 = 점이 있는지)
  // 꾹 놀이 말풍선
  if (Y.menu) { const o = Y.menu.o, x = Math.round(Math.max(80, Math.min(VW - 80, ox(o)))), top = Math.max(110, Math.round(oy(o)) - (typeof openTunnel === 'function' ? 288 : 244)); // tunnel: 5칸이면 44 더 위로
    box(x - 76, top, 152, typeof openTunnel === 'function' ? 228 : 184, '#fdf6e4');
    uiBtn(x - 70, top + 6, 140, 40, '💪', LG('터그', 'Tug'), () => { Y.menu = null; startTug(o.ref); }, { small: true, name: 'menu-tug' });
    uiBtn(x - 70, top + 50, 140, 40, '🔍', LG('쓰담 크게', 'Close-up'), () => { Y.menu = null; startCare('pet', null, o.ref); }, { small: true, name: 'menu-face' });
    uiBtn(x - 70, top + 94, 140, 40, '🏠', LG('집에 들어가', 'Go inside'), () => sendHome(o), { small: true, name: 'menu-house', off: !houseBought() || G.sleepy, offFn: () => sendHome(o) });
    if (typeof openDisc === 'function') uiBtn(x - 70, top + 138, 140, 40, '🥏', LG('원반 놀이', 'Disc game'), () => openDisc(), { small: true, name: 'menu-disc', off: !o.lead, offFn: () => say(LG('원반 놀이는 대표 강아지랑 해요', 'The disc game is with your main dog')) }); // disc.js: 🥏 원반 받기 한 판
    if (typeof openTunnel === 'function') uiBtn(x - 70, top + 182, 140, 40, '🕳', LG('땅굴 파기', 'Dig tunnel'), () => openTunnel(), { small: true, name: 'menu-tunnel', off: !o.lead, offFn: () => say(LG('땅굴 파기는 대표 강아지랑 해요', 'Tunnel digging is with your main dog')) }); } // tunnel.js: 🕳 직접 뼈다귀·동전 찾기
}
if (navigator.webdriver) window.__game.forceDig = o => digTry(o); // 시험 기계에서만: 바로 파게 (낮·빈 땅·안 바쁜 개 규칙은 그대로)
Object.assign(window.__game, { holes: () => YP().holes, digState: () => YP().dig, daytime, throwDisc, toyToggle, yardDogs, callDogs, throwBall, yardIcon, petTick, sendHome, rainUpdate, onFed, playOf, YP, yardEnter, wander, houseBought, raining });
