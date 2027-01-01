// field2.js — port2 (12/31) 들판 판에 옛 판 것 더하기 (넓은 들판·카메라는 그대로, 뒤 판에서 하나씩):
//  🗺 판 지도(30판, 별·10/20/30 보스) · 시작 팝업 · 색깔 양 → 같은 색 우리 (8판~, 모양 ●▲■ 으로도 구분) · 🦊 여우(10) · 🐺 늑대(15~, 20 보스) · 👑 늑대 대장(30)
//  · 📯 호루라기(15판에 처음 배움) · 보조견 대형(30판~, 마당 강아지) · ⏸ 일시정지(앱 숨기면 자동) · 이어하기(🦴10 / 광고) · 판 보상(옛 값) · 광고 코인 ×2 · 30판 끝 장면
// 옛 판: 규칙_생성기.js · 게임.js 늑대등장·쫓기·호루라기·대형자리·이어하기 · 화면.js S4·S5·S7·S8.
'use strict';
const SHEEP_COL = [{ ko: '흰', en: 'White', c: '#f4f0e6', shape: '●' }, { ko: '검은', en: 'Black', c: '#3a3a40', shape: '▲' }, { ko: '갈색', en: 'Brown', c: '#a5743e', shape: '■' }];
const MAP_N = 30, HELPER_LV = 30, WOLF_FLEE_R = 150;
function stageRule(n) { // 옛 규칙_생성기 값 (늑대는 새 들판에 맞춰 빠르기만)
  const r = { colors: n < 8 ? 1 : n < 30 ? 2 : 3, wolf: n >= 15 || n === 10, rate: 0, max: 2, allow: 3, boss: '' };
  if (n >= 15) r.rate = Math.min(n * 0.005, 0.25);
  if (n % 10 === 0 && n >= 10) { r.boss = n === 30 ? '늑대대장' : n % 20 === 0 ? '늑대' : '여우'; r.rate = Math.min(Math.max(r.rate, 0.05) * 1.4, 0.35); r.wolf = true; }
  if (n === 10) { r.rate = 0.03; r.max = 1; r.allow = 4.5; }
  else if (n >= 15 && n < 25) { r.rate = Math.round(r.rate * (0.55 + 0.45 * (n - 15) / 10) * 1000) / 1000; if (n < 18) r.max = 1; }
  r.helpers = n >= HELPER_LV; r.whistleTut = n === 15;
  return r;
}
const unlockedTo = () => Math.min(MAP_N, Math.max(save.bestRound | 0, save.v5.최고탄 | 0) + 1);
// ---------- 🗺 판 지도 ----------
SCR.map = {
  draw() {
    topBar(); ltxt(LG('🗺 양몰이 판', '🗺 Herding stages'), VW / 2, 44, 18, '#fff', 'center');
    ltxt(LG('돌아온 양 ', 'Sheep home ') + (save.v5.돌아온양 | 0) + LG('마리 · 🦊10 🐺20 👑30', ' · 🦊10 🐺20 👑30'), VW / 2, 68, 12, '#e8dcc4', 'center');
    const top = unlockedTo();
    for (let n = 1; n <= MAP_N; n++) { const i = n - 1, x = 12 + (i % 5) * 68, y = 92 + Math.floor(i / 5) * 98, open = n <= top || window.__owner, st = save.stars[n] | 0;
      const boss = n === 30 ? '👑' : n === 20 ? '🐺' : n === 10 ? '🦊' : '';
      uiBtn(x, y, 62, 90, '', '', () => { if (open) startRound(n); }, { off: !open, col: boss ? '#f0c890' : st ? '#fff3c0' : '#fff8e8', name: 'stage ' + n, offFn: () => toast(LG('앞 판을 먼저 깨요', 'Clear the stage before first')) });
      ltxt(open ? String(n) : '🔒', x + 31, y + 10, open ? 20 : 16, '#3a2a1e', 'center');
      if (boss) ltxt(boss, x + 31, y + 36, 16, '#000', 'center'); else if (n >= 8) ltxt(n >= 30 ? '●▲■' : '●▲', x + 31, y + 40, 11, '#5a4a38', 'center');
      ctx.save(); ctx.translate(x + 4, y + 66); for (let k = 0; k < 3; k++) drawStar(k * 19, 0, k < st); ctx.restore(); }
    backBtn();
  },
};
// ---------- 판 차리기 뒤 (game.js setupField 끝·startRound 에서) ----------
function penWalls(L, T, pieces, gapPieces, gateBottom) { // makePen 과 같은 모양, G.pen 은 그대로
  const W = pieces * 32, H = 96, R = L + W, B = T + H, g0 = Math.floor((pieces - gapPieces) / 2), gx0 = L + g0 * 32, gx1 = gx0 + gapPieces * 32;
  const P = { L, T, R, B, W, H, pieces, g0, gapPieces, gx0, gx1, gateBottom, gcx: (gx0 + gx1) / 2, gy: gateBottom ? B + 13 : T + 13, in: { x0: L + 6, x1: R - 6, y0: T + 18, y1: B + 8 } };
  const row = (yT, gap) => { if (!gap) { G.walls.push({ x: L - 6, y: yT + 8, w: W + 12, h: 10 }); return; } G.walls.push({ x: L - 6, y: yT + 8, w: gx0 - L + 6, h: 10 }, { x: gx1, y: yT + 8, w: R + 6 - gx1, h: 10 }); };
  row(T, !gateBottom); row(B, gateBottom); G.walls.push({ x: L - 6, y: T + 8, w: 12, h: H + 10 }, { x: R - 6, y: T + 8, w: 12, h: H + 10 });
  return P;
}
function addColorPens(def, n) { // setupField 안, 소품 놓기 전에
  G.colorPens = []; G.wolves = []; G.lost = 0; G.lostSheep = []; G.helpers = []; G.whistleCd = 0; G.wolfWarn = 0; G.wolfPend = []; G.wolfHint = 0; G.safeFx = null; G.warnKind = ''; G.contUsed = false; G.paused = false; G.fail = null; G.reward = null;
  G.rule = (!G.herdKind && G.mode === 'field' && n >= 2) ? stageRule(n) : null; if (!G.rule) return;
  const k = G.rule.colors; if (k < 2) return;
  const P = G.pen; P.col = 0;
  for (let i = 1; i < k; i++) { let L = WW - P.L - P.W + (i === 2 ? 0 : 0); if (Math.abs(L - P.L) < 300) L = P.L + (P.L < WW / 2 ? 420 : -420);
    let T = P.T; if (i === 2) { T = P.T < WH / 2 ? P.T + 520 : P.T - 520; L = Math.round(WW / 2 - P.W / 2); }
    L = Math.max(60, Math.min(WW - 60 - P.W, L)); T = Math.max(140, Math.min(WH - 260, T));
    const Q = penWalls(L, T, P.pieces, P.gapPieces, T < WH / 2); Q.col = i; G.colorPens.push(Q);
    const out = o => !(o.x > Q.L - 70 && o.x < Q.R + 40 && o.y > Q.T - 100 && o.y < Q.B + 80); // 새 우리 자리의 나무·바위는 치움
    G.props = G.props.filter(o => o.kind === 'fence' || o.kind === 'post' || out(o)); G.obst = G.obst.filter(out); G.flats = G.flats.filter(out);
    penProps(Q); }
}
function afterSetup(n) {
  const r = G.rule; if (!r) return;
  const k = r.colors, list = G.sheep.map((s, i) => i); for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  if (k >= 2) { list.forEach((si, i) => { G.sheep[si].col = i % k; }); if (typeof dexSee === 'function') for (let c = 1; c < k; c++) dexSee('sheep:' + c); } // 📖 도감: 만난 색깔 양
  if (r.helpers) save.dogs.filter(d => d.yard && d !== save.dog).slice(0, 4).forEach((ref, i) => G.helpers.push({ ref, x: G.dog.x + (i % 2 ? 36 : -36), y: G.dog.y + (i < 2 ? 32 : 64), face: 1, mode: 'idle', anim: 0, tagT: 0, hop: 0 }));
  G.formation = G.formation || 0;
  G.startPop = { n }; // 시작 팝업 (옛 S5)
}
const allPens = () => [G.pen].concat(G.colorPens || []);
// ---------- 양: 색깔 우리 (updateSheep 에서 부름) ----------
function penFor(s) { if (!G.colorPens || !G.colorPens.length) return null; for (const P of allPens()) { const I = P.in; if (s.x > I.x0 + 2 && s.x < I.x1 - 2 && s.y > I.y0 + 4 && s.y < I.y1 - 4) return P; } return null; }
function colorPenCheck(s) { // true = 이 양은 처리했음
  if (!G.colorPens || !G.colorPens.length) return false;
  const P = penFor(s); if (!P) return true;
  if ((P.col | 0) === (s.col | 0)) { s.penned = true; s.penP = P; s.hop = 0.45; s.fear = 0; G.penned++; save.v5.돌아온양 = (save.v5.돌아온양 | 0) + 1; sfx.pen(); addText(s.x, s.y - 30, '+1'); burst(s.x, s.y - 12, 10, 50);
    if (G.time - (s.barkAt == null ? -99 : s.barkAt) < PF_WIN) perfect(s); // ✨ game.js 완벽한 짖기
    if (G.penned >= G.sheep.length) roundClear(); }
  else { const ny = P.gateBottom ? 1 : -1; s.y = P.gy + ny * 30; s.vy = ny * 140; s.vx = (Math.random() - 0.5) * 80; s.fear = 0.6; s.scaredT = 0.4; addText(s.x, s.y - 30, '✕'); sfx.baa(); }
  return true;
}
function gateSuck(s) { return !G.colorPens || !G.colorPens.length || (s.col | 0) === 0; } // 문 앞 빨려 들어감은 제 색만
// ---------- 늑대 · 여우 · 호루라기 ----------
// wolfwarn (1/1): 늑대·여우는 바로 안 나오고 1.3초 앞서 「!」 말풍선 + 발자국 + 작은 「으르릉」 → 그다음 그 자리에서 들어옴
const WOLF_WARN_T = 1.3;
function wolfSpawn(now) {
  const r = G.rule, first = !G.wolves.length && !(G.wolfPend || []).length && !G.wolfSeen, kind = r.boss === '여우' ? '여우' : '늑대', chief = r.boss === '늑대대장' && first;
  let x, y, t = 0; do { const e = Math.floor(Math.random() * 4); x = e === 0 ? 20 : e === 1 ? WW - 20 : 40 + Math.random() * (WW - 80); y = e === 2 ? 30 : e === 3 ? WH - 30 : 60 + Math.random() * (WH - 120); t++; } while (Math.hypot(x - G.dog.x, y - G.dog.y) < 420 && t < 20);
  G.wolfSeen = true; G.warnKind = kind;
  if (now === true) { wolfEnter({ x, y, kind, chief }); return; }
  G.wolfPend = G.wolfPend || []; G.wolfPend.push({ x, y, kind, chief, t: WOLF_WARN_T, T: WOLF_WARN_T });
  G.wolfWarn = WOLF_WARN_T + 0.5; wolfGrr(); VIB(30);
  if (!save.v5.처음.늑대예고) { save.v5.처음.늑대예고 = true; G.wolfHint = 3.2; writeSave(); } // 글 도움말은 처음 한 번만
}
function wolfEnter(p) {
  G.wolves.push({ x: p.x, y: p.y, kind: p.kind, chief: p.chief, hp: p.chief ? 2 : 1, st: 'go', tgt: null, t: 0, timer: 0, face: 1, vx: 0, vy: 0, blink: 0 });
  VIB(40); if (typeof dexSee === 'function') dexSee(p.chief ? 'chief' : p.kind === '여우' ? 'fox' : 'wolf'); // 📖 도감
  if ((G.rule.whistleTut || !save.v5.처음.호루라기) && !G.tutDone) { G.whistleTut = true; } // 처음 보는 늑대: 멈추고 호루라기 배우기
}
function wolfGrr() { // 만화 같은 낮은 「그르르」: 사인파 + 빠른 떨림, 작게 (무섭지 않게) · 소리 끄기 따름
  if (!AC || !MASTER || !SOUND_ON || !sfxOn()) return; const t = AC.currentTime;
  try { const o = AC.createOscillator(), g = AC.createGain(), lf = AC.createOscillator(), lg = AC.createGain(), f = AC.createBiquadFilter();
    o.type = 'triangle'; o.frequency.setValueAtTime(150, t); o.frequency.linearRampToValueAtTime(175, t + 0.18); o.frequency.linearRampToValueAtTime(130, t + 0.5);
    f.type = 'lowpass'; f.frequency.value = 700; lf.frequency.value = 24; lg.gain.value = 0.035; lf.connect(lg); lg.connect(g.gain);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05, t + 0.06); g.gain.linearRampToValueAtTime(0.04, t + 0.38); g.gain.linearRampToValueAtTime(0.0001, t + 0.55);
    o.connect(f); f.connect(g); g.connect(MASTER); o.start(t); lf.start(t); o.stop(t + 0.6); lf.stop(t + 0.6); sfx.n++; } catch (e) {}
}
function wolfSafe(w) { // 휴~ 지켰다! — 이 늑대가 양을 못 데려가고 물러감 · 늑대마다 한 번만
  if (w.safe || w.caught || G.mode !== 'field' || !G.rule) return; w.safe = true;
  const d = G.dog; G.safeFx = { t: 0, x: d.x, y: d.y - 70 };
  save.coins += 1; recAdd('지킴'); // 📒 기록 「🐺 지켜낸 횟수」 (저장도 함)
  for (const s of G.sheep) if (!s.penned && Math.hypot(s.x - d.x, s.y - d.y) < 420) s.hop = Math.max(s.hop, 0.45); // 양들 작게 폴짝 (안심)
  sparkle(d.x, d.y - 40, 10);
  tone(523, 523, 0.16, 'sine', 0.08, 0); tone(659, 640, 0.3, 'sine', 0.07, 0.14); // 부드러운 「휴~」
}
function chase(w) { if (w.st === 'flee') return; w.hp--; w.timer = 0; addText(w.x, w.y - 40, '!'); sparkle(w.x, w.y - 20, 8);
  if (w.hp > 0) { const dx = w.x - G.dog.x, dy = w.y - G.dog.y, L = Math.hypot(dx, dy) || 1; w.x += dx / L * 80; w.y += dy / L * 80; w.tgt = null; return; }
  w.st = 'flee'; recAdd('늑대'); wolfSafe(w); }
function whistle() {
  if (G.whistleCd > 0 || !G.wolves) return; G.whistleCd = 4; VIB(50);
  sfx.whistle();
  for (const w of G.wolves) { w.blink = 1.5; chase(w); }
  if (G.whistleTut) { G.whistleTut = false; G.tutDone = true; save.v5.처음.호루라기 = true; writeSave(); }
}
function wolvesOn() { return !!(G.rule && G.rule.wolf); }
function updateField2(dt) { // update 안 (field · 판이 놀 때)
  if (G.safeFx && (G.safeFx.t += dt) >= 1) G.safeFx = null;
  if (G.mode !== 'field' || !G.rule || G.state !== 'play') return;
  const r = G.rule; G.whistleCd = Math.max(0, G.whistleCd - dt); G.wolfWarn = Math.max(0, G.wolfWarn - dt); G.wolfHint = Math.max(0, (G.wolfHint || 0) - dt);
  if (G.wolfPend && G.wolfPend.length) { for (const p of G.wolfPend) p.t -= dt; const go = G.wolfPend.filter(p => p.t <= 0); G.wolfPend = G.wolfPend.filter(p => p.t > 0); go.forEach(wolfEnter); if (go.length && G.whistleTut) return; }
  const free = G.sheep.filter(s => !s.penned);
  if (r.wolf && free.length && G.wolves.filter(w => w.st !== 'flee').length + (G.wolfPend || []).length < r.max && Math.random() < r.rate * dt) wolfSpawn();
  const legend = BREED[save.dog.breed].grade === '전설', sap = save.dog.breed === '삽살개' && hiddenOpen(save.dog);
  for (const w of G.wolves) {
    w.t += dt; w.blink = Math.max(0, w.blink - dt);
    if (w.st === 'flee') { const dx = w.x - G.dog.x, dy = w.y - G.dog.y, L = Math.hypot(dx, dy) || 1; w.x += dx / L * 150 * dt; w.y += dy / L * 150 * dt; w.face = dx < 0 ? 1 : -1; continue; }
    if (!free.length) { w.st = 'flee'; continue; }
    if (!w.tgt || w.tgt.penned || !G.sheep.includes(w.tgt)) w.tgt = free.reduce((a, b) => Math.hypot(a.x - w.x, a.y - w.y) < Math.hypot(b.x - w.x, b.y - w.y) ? a : b);
    const dx = w.tgt.x - w.x, dy = w.tgt.y - w.y, L = Math.hypot(dx, dy) || 1, v = (w.kind === '여우' ? 84 : 70) * (w.chief ? 1.15 : 1) * dt, dd = Math.hypot(G.dog.x - w.x, G.dog.y - w.y);
    if (legend && dd < 70) { w.x -= (G.dog.x - w.x) / dd * v; w.y -= (G.dog.y - w.y) / dd * v; w.timer = 0; } // 셰퍼드(전설): 늑대가 못 옴
    else if (L > 12) { w.x += dx / L * v; w.y += dy / L * v; w.face = dx < 0 ? 1 : -1; w.timer = 0; }
    else { w.timer += dt; if (w.timer >= r.allow * (w.kind === '여우' ? 1.3 : 1)) { // 양을 데려감
      const s = w.tgt; G.sheep.splice(G.sheep.indexOf(s), 1); G.lost++; G.lostSheep.push(s); addText(w.x, w.y - 40, '-1'); sfx.lose(); VIB(120); w.st = 'flee'; w.caught = true;
      if (G.lost > Math.floor((G.sheep.length + G.lost) * 0.3)) { G.fail = { t: 0 }; G.state = 'fail'; input.down = false; return; }
      if (G.penned >= G.sheep.length) { roundClear(); return; } } }
    collide(w, 9, true);
  }
  G.wolves = G.wolves.filter(w => !(w.st === 'flee' && (w.x < -40 || w.x > WW + 40 || w.y < -40 || w.y > WH + 40 || w.t > 30 && Math.hypot(w.x - G.dog.x, w.y - G.dog.y) > 900)));
  // 양은 늑대를 피함
  for (const s of free) for (const w of G.wolves) { if (w.st === 'flee') continue; const dx = s.x - w.x, dy = s.y - w.y, L = Math.hypot(dx, dy) || 1; if (L < 70) { s.vx += dx / L * 300 * dt; s.vy += dy / L * 300 * dt; s.fear = Math.max(s.fear, 0.3); } }
  // 보조견 대형
  if (G.helpers.length) { const d = G.dog, tbl = [[[-52, -12], [52, -12], [-80, 28], [80, 28]], [[-48, 36], [48, 36], [-92, 68], [92, 68]], [[-52, 0], [52, 0], [-52, 56], [52, 56]], [[-60, 0], [60, 0], [-120, 0], [120, 0]]][G.formation];
    G.helpers.forEach((h, i) => { const tx = d.x + tbl[i][0], ty = d.y + tbl[i][1], dx = tx - h.x, dy = ty - h.y, L = Math.hypot(dx, dy), sp = 160 * dt;
      if (L > 3) { const m = Math.min(sp, L); h.x += dx / L * m; h.y += dy / L * m; h.face = dx < 0 ? -1 : 1; h.mode = 'walk'; } else h.mode = d.barkT > 0 ? 'idle' : 'sit'; h.anim += dt * (h.mode === 'walk' ? 8 : 3); collide(h, 9, true);
      for (const s of free) { const sx = s.x - h.x, sy = s.y - h.y, sl = Math.hypot(sx, sy) || 1; if (sl < 80) { const f = (1 - sl / 80) * 220; s.vx += sx / sl * f * dt; s.vy += sy / sl * f * dt; s.fear = Math.max(s.fear, 0.3); } } }); }
}
function barkWolves() { if (!G.wolves) return; const d = G.dog, sap = save.dog.breed === '삽살개' && hiddenOpen(save.dog);
  for (const w of G.wolves) { if (w.st === 'flee') continue; const L = Math.hypot(w.x - d.x, w.y - d.y); if (L > WOLF_FLEE_R) continue; if (sap) { w.st = 'flee'; recAdd('늑대'); addText(w.x, w.y - 40, '!'); wolfSafe(w); } else w.timer = 0; } }
// ---------- 그리기 ----------
const TINT_CACHE = {};
function tintSheet(im, col) { const key = im.src + col; if (TINT_CACHE[key]) return TINT_CACHE[key];
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0);
  try { const dd = g.getImageData(0, 0, c.width, c.height), p = dd.data, k = col === 1 ? [0.32, 0.32, 0.36] : [0.72, 0.5, 0.3];
    for (let i = 0; i < p.length; i += 4) { if (p[i + 3] < 10) continue; const l = (p[i] + p[i + 1] + p[i + 2]) / 765; if (l > 0.55) { p[i] *= k[0]; p[i + 1] *= k[1]; p[i + 2] *= k[2]; } } g.putImageData(dd, 0, 0); } catch (e) {}
  return (TINT_CACHE[key] = c); }
function shapeMark(x, y, col, big) { // 모양 표: ● 흰 · ▲ 검 · ■ 갈 (색약이라도 모양으로 앎)
  const k = big ? 2 : 1, c = SHEEP_COL[col], R2 = (a, b, w, h, f) => { ctx.fillStyle = f; ctx.fillRect(x + a * k, y + b * k, w * k, h * k); };
  const ink = '#2a1e16', fill = c.c;
  if (col === 0) { R2(-3, -5, 6, 1, ink); R2(-4, -4, 8, 8, ink); R2(-3, 4, 6, 1, ink); R2(-5, -3, 10, 6, ink); R2(-3, -4, 6, 8, fill); R2(-4, -3, 8, 6, fill); }
  else if (col === 1) { for (let j = 0; j < 8; j++) { R2(-j / 2 - 1.5, -4 + j, j + 3, 1, ink); } for (let j = 1; j < 7; j++) R2(-j / 2 - 0.5, -4 + j, j + 1, 1, '#f4f0e6'); }
  else { R2(-5, -5, 10, 10, ink); R2(-3, -3, 6, 6, fill); }
}
function drawSheepCol(s, x, y, row, f, hop, limpBob) { // drawSheep 대신 (색깔 양)
  const im = sheepSheet(s.ref); blit(s.col ? tintSheet(im, s.col) : im, f * 32, row[0] * 32, 32, 32, x - 16, y - 30 - hop + limpBob, 32, 32, s.face < 0);
  if (!s.penned) shapeMark(x, y - 40 - hop, s.col | 0, false);
}
function drawField2(cx, cy) { // 판 위 (Y 정렬 뒤)
  if (G.mode !== 'field' || !G.rule) return;
  for (const P of G.colorPens.length ? allPens() : []) { const x = Math.round(P.gcx) - cx, y = Math.round(P.gateBottom ? P.T - 28 : P.B + 30) - cy;
    box(x - 26, y - 20, 52, 40, '#fff8e8'); shapeMark(x, y, P.col | 0, true); }
  for (const w of G.wolves) { const im = IMG[w.kind] || IMG['늑대'], fr = w.st === 'flee' ? 4 + Math.floor(w.t * 8) % 2 : Math.floor(w.t * 8) % 4, k = w.chief ? 2 : 1, S = 32 * k;
    const x = Math.round(w.x) - cx, y = Math.round(w.y) - cy; if (x < -60 || x > VW + 60 || y < -60 || y > VH + 60) { if (w.st !== 'flee') edgeArrow(w.x, w.y - 12, cx, cy, ARROW_PEN); continue; }
    if (w.blink > 0 && Math.floor(w.blink * 10) % 2) continue; shadow(x, y, 20 * k);
    if (!(typeof hdWolf === 'function' && hdWolf(w, x, y, k))) blit(im, (fr % 4) * 32, (fr >= 4 ? 1 : 0) * 32, 32, 32, x - S / 2, y - S + 3, S, S, w.face < 0); // hd3: 매끈한 그림 (없으면 옛 픽셀)
    if (w.chief) txt('👑', x, y - S - 14, 14, '#000', 'center'); if (w.timer > 0) rrFill(x - 14, y - S - 4, Math.max(4, Math.round(28 * Math.min(1, w.timer / G.rule.allow))), 4, 2, '#e04848'); }
  if (G.wolfWarn > 0 && Math.floor(G.time * 4) % 2) txt(LG('⚠ 조심! ', '⚠ Watch out! ') + ((G.warnKind || (G.wolves.length && G.wolves[G.wolves.length - 1].kind)) === '여우' ? LG('여우', 'Fox') : LG('늑대', 'Wolf')), VW / 2, 66, 16, '#ff9a7a', 'center');
}
function wolfWarnPos(p) { // 늑대가 들어올 곳: 화면 안이면 그 자리, 밖이면 그쪽 화면 가장자리
  const m = 34, top = 96, bot = VH - 150, sx = p.x - G.cam.x, sy = p.y - G.cam.y, inside = sx > m && sx < VW - m && sy > top && sy < bot;
  let x = sx, y = sy, side;
  if (!inside) { const mx = VW / 2, my = (top + bot) / 2, dx = sx - mx, dy = sy - my, kx = (VW / 2 - m) / Math.abs(dx || 1e-6), ky = ((bot - top) / 2) / Math.abs(dy || 1e-6), k = Math.min(kx, ky); x = mx + dx * k; y = my + dy * k;
    side = kx <= ky ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'top' : 'bottom'); } // 먼저 닿는 가장자리
  else side = [[x, 'left'], [VW - x, 'right'], [y - top, 'top'], [bot - y, 'bottom']].sort((a, b) => a[0] - b[0])[0][1];
  return { x, y, side, inside };
}
function drawPaw(x, y, a, rot) { ctx.save(); ctx.globalAlpha *= a; ctx.translate(x, y); ctx.rotate(rot); ctx.scale(1.3, 1.3); softDot(0, -0.6, 7, 'rgba(255,248,232,0.55)'); // 연한 받침 → 풀·바위 위에서도 보임
  ctx.fillStyle = '#5a3a26'; ctx.beginPath(); ctx.ellipse(0, 2, 3.6, 3, 0, 0, Math.PI * 2); ctx.fill(); [[-3.6, -2.6], [-1.2, -4.4], [1.2, -4.4], [3.6, -2.6]].forEach(([a2, b2]) => softDot(a2, b2, 1.4, '#5a3a26')); ctx.restore(); }
function drawWolfWarn() { // 「!」 말풍선 (통통 커졌다 작아짐) + 안쪽으로 찍히는 발자국 셋 — 색이 아니라 모양·움직임으로 앎
  for (const p of G.wolfPend || []) { const q = wolfWarnPos(p), u = 1 - p.t / p.T, mx = VW / 2, my = VH / 2, dx = mx - q.x, dy = my - q.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, rot = Math.atan2(uy, ux) + Math.PI / 2;
    for (let i = 0; i < 3; i++) { if (u < i * 0.22) break; const side = i % 2 ? 6 : -6, d = 30 + i * 19; drawPaw(q.x + ux * d - uy * side, q.y + uy * d + ux * side, 0.85, rot); }
    const R = 15 * (1 + 0.12 * Math.sin(G.time * 10)), x = Math.round(q.x), y = Math.round(q.y);
    ctx.save(); ctx.lineJoin = 'round'; ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2);
    ctx.lineWidth = 2.6; ctx.strokeStyle = '#2a1e16'; ctx.fillStyle = '#fff8e8'; ctx.stroke(); ctx.fill(); ctx.restore();
    ltxt('!', x, y - 11, 20, '#2a1e16', 'center'); }
  if (G.wolfHint > 0) { const a = Math.min(1, G.wolfHint / 0.4); ctx.save(); ctx.globalAlpha = a; rrFill(30, 86, VW - 60, 34, 14, 'rgba(255,248,232,0.94)');
    ltxt(G.warnKind === '여우' ? LG('🦊 여우가 와요! 양 곁으로 달려가요', 'A fox is coming! Run to the sheep') : LG('🐺 늑대가 와요! 양 곁으로 달려가요', 'A wolf is coming! Run to the sheep'), VW / 2, 95, 14, '#3a2a1e', 'center'); ctx.restore(); }
}
function drawSafeFx() { const f = G.safeFx; if (!f || f.t >= 1) return; const t = f.t, k = t < 0.12 ? 0.7 + t / 0.12 * 0.3 : 1, x = Math.round(f.x - G.cam.x), y = Math.round(f.y - G.cam.y - t * 24);
  ctx.globalAlpha = t > 0.8 ? (1 - t) / 0.2 : 1; txt(LG('휴~ 지켰다!', 'Phew, safe!'), x, y, Math.round(22 * k), '#fff', 'center'); txt('💰 +1', x, y + 26, 15, '#ffe680', 'center'); ctx.globalAlpha = 1; }
function drawFieldHUD2() { // render 끝 (field · 판)
  if (G.mode !== 'field' || !G.rule) return; drawSafeFx(); if (G.state !== 'play') return;
  drawWolfWarn();
  if (G.lost) txt(LG('잃음 ', 'Lost ') + G.lost, 12, 44, 12, '#ffb0a0');
  if (wolvesOn()) { const x = VW - 34, y = VH - 104, rd = G.whistleCd <= 0; rrFill(x - 24, y - 22, 48, 44, 14, 'rgba(30,22,16,0.45)');
    uiBtn(x - 22, y - 20, 44, 40, '📯', '', whistle, { col: rd ? '#ffd76a' : '#cfc6b4', name: 'whistle' }); if (!rd) ltxt(String(Math.ceil(G.whistleCd)), x, y - 36, 12, '#fff', 'center'); }
  if (G.helpers.length) uiBtn(60, VH - 50, 120, 40, '⬡', [LG('흩어짐', 'Spread'), LG('삼각', 'Triangle'), LG('사각', 'Square'), LG('한 줄', 'Line')][G.formation], () => { G.formation = (G.formation + 1) % 4; }, { small: true, col: '#a0c8e0', name: 'formation' });
}
function pauseBtn() { if ((G.mode === 'field' || G.mode === 'trial') && G.state === 'play' && !G.startPop && !G.paused) uiBtn(VW - 52, 50, 44, 36, '⏸', '', () => { G.paused = true; }, { col: '#fff8e8', name: 'pause' }); }
// ---------- 겹쳐 그리는 창: 시작 팝업 · 일시정지 · 이어하기 · 판 보상 (frame 에서 render 뒤) ----------
function drawFieldOverlay() {
  if (G.mode !== 'field' && G.mode !== 'trial') return;
  pauseBtn();
  if (G.mode === 'field' && G.state === 'story' && G.reward && !G.herdKind) { const Y = cardY(), w = G.reward;
    txt('💰+' + w.coins + (w.bones ? '  🦴+' + w.bones : '') + (w.doubled ? '  ×2!' : ''), VW / 2, Y + 64 + (G.round >= 2 ? 0 : -20), 15, '#ffe680', 'center');
    if (!w.doubled && w.coins > 0) uiBtn(VW / 2 - 110, Y + 262, 220, 40, '▶', LG('광고 보고 코인 ×2', 'Watch an ad: coins ×2'), async () => { const ok = await AD.코인두배(); if (ok) { save.coins += w.coins; w.coins *= 2; w.doubled = true; writeSave(); sfx.win(); } else AD.광고없음알림(); }, { small: true, col: '#f0a0b8', name: 'coin-double' }); }
  if (G.whistleTut && G.state === 'play') { G.ui.length = 0; ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(0, 0, VW, VH);
    box(30, 250, VW - 60, 160, '#fff8e8'); ltxt(LG('늑대가 왔어요! 🐺', 'A wolf is coming! 🐺'), VW / 2, 268, 18, '#3a2a1e', 'center');
    ltxt(LG('📯 호루라기를 누르면 도망가요', 'Blow the 📯 whistle to chase it off'), VW / 2, 302, 14, '#3a2a1e', 'center');
    const x = VW - 34, y = VH - 104; uiBtn(x - 22, y - 20, 44, 40, '📯', '', whistle, { name: 'whistle' }); pulseBox(x - 22, y - 20, 44, 43);
    if (Math.floor(G.time * 3) % 2) ltxt('👉', x - 60, y - 14, 20, '#000'); return; }
  if (G.startPop) { G.ui.length = 0; const n = G.startPop.n, r = G.rule, par = G.def.par; ctx.fillStyle = 'rgba(15,12,10,0.55)'; ctx.fillRect(0, 0, VW, VH);
    box(26, 180, VW - 52, 360, '#fff8e8'); ltxt(T.round(n) + (r && r.boss ? '  ' + (r.boss === '여우' ? '🦊' : r.boss === '늑대' ? '🐺' : '👑') : ''), VW / 2, 198, 22, '#3a2a1e', 'center');
    ltxt('🐑 ×' + G.sheep.length, VW / 2, 236, 16, '#3a2a1e', 'center');
    const L = [[1, LG('모두 우리에', 'All sheep in')], [2, LG(Math.round(par * 1.8) + '초 안에', 'Within ' + Math.round(par * 1.8) + 's')], [3, LG(par + '초 안에', 'Within ' + par + 's')]];
    L.forEach(([k, s], i) => { for (let j = 0; j < 3; j++) drawStar(70 + j * 20, 268 + i * 28, j < k); ltxt(s, 140, 270 + i * 28, 13, '#3a2a1e'); });
    let y = 360; const tip = s => { ltxt(s, VW / 2, y, 13, '#7a3a1a', 'center'); y += 22; };
    if (r && r.colors >= 2) tip(LG('같은 모양 우리에 넣어요 ', 'Match the pen shape ') + SHEEP_COL.slice(0, r.colors).map(c => c.shape).join(' '));
    if (r && r.wolf) tip(LG('늑대·여우가 오면 📯 호루라기!', 'Wolves or foxes? Blow the 📯 whistle!'));
    if (r && r.helpers && G.helpers.length) tip(LG('마당 친구들이 같이 몰아요 · ⬡ 대형', 'Yard friends help · ⬡ formation'));
    uiBtn(VW / 2 - 90, 466, 180, 56, '▶', LG('시작', 'Start'), () => { G.startPop = null; G.stateT = 0; }, { name: 'start-go' }); return; }
  if (G.paused) { G.ui.length = 0; ctx.fillStyle = 'rgba(15,12,10,0.6)'; ctx.fillRect(0, 0, VW, VH); box(50, 220, VW - 100, 330, '#fff8e8');
    ltxt(LG('⏸ 잠깐 멈춤', '⏸ Paused'), VW / 2, 238, 20, '#3a2a1e', 'center');
    uiBtn(76, 280, VW - 152, 52, '▶', LG('계속', 'Resume'), () => { G.paused = false; }, { name: 'pause-resume' });
    uiBtn(76, 340, VW - 152, 52, '↺', LG('다시', 'Restart'), () => { G.paused = false; if (G.mode === 'trial') startTrial(); else if (G.herdKind) startHerd(G.herdKind); else startRound(G.round); }, { name: 'pause-restart' });
    uiBtn(76, 400, VW - 152, 52, SOUND_ON ? '🔊' : '🔇', LG('소리', 'Sound'), () => { setSound(!SOUND_ON); if (SOUND_ON) audioOn(); }, { name: 'pause-sound' });
    uiBtn(76, 460, VW - 152, 52, G.herdKind || G.mode === 'trial' ? '🏠' : '🗺', G.herdKind || G.mode === 'trial' ? LG('마당', 'Yard') : LG('지도', 'Map'), () => { G.paused = false; if (G.herdKind || G.mode === 'trial') toYard(); else { toYard(); openScr('map'); } }, { name: 'pause-map' }); return; }
  if (G.state === 'fail') { G.ui.length = 0; ctx.fillStyle = 'rgba(15,12,10,0.6)'; ctx.fillRect(0, 0, VW, VH); box(36, 200, VW - 72, 380, '#fff8e8');
    ltxt(LG('양을 너무 많이 잃었어요', 'Too many sheep were lost'), VW / 2, 220, 17, '#3a2a1e', 'center'); ltxt('🐺 -' + G.lost, VW / 2, 252, 16, '#b0452a', 'center');
    const back = () => { const k = Math.max(1, Math.ceil((G.sheep.length + G.lost) * 0.15)); for (let i = 0; i < k && G.lostSheep.length; i++) { const s = G.lostSheep.pop(); s.x = G.dog.x + (Math.random() - 0.5) * 80; s.y = G.dog.y - 60; s.vx = s.vy = 0; s.fear = 0; G.sheep.push(s); G.lost--; }
      for (const w of G.wolves) w.st = 'flee'; G.contUsed = true; G.state = 'play'; G.fail = null; };
    uiBtn(60, 286, VW - 120, 52, '🦴', LG('뼈다귀 10개로 이어하기', 'Continue for 🦴10'), () => { if (save.bones < 10) { toast(LG('뼈다귀가 모자라요 🦴', 'Not enough bones 🦴')); return; } save.bones -= 10; writeSave(); back(); }, { off: G.contUsed || save.bones < 10, offFn: () => toast(G.contUsed ? LG('한 판에 한 번만', 'Once per stage') : LG('뼈다귀가 모자라요 🦴', 'Not enough bones 🦴')), name: 'cont-bone' });
    uiBtn(60, 346, VW - 120, 52, '▶', LG('광고 보고 이어하기', 'Watch an ad to continue'), async () => { const ok = await AD.이어하기(); if (ok) back(); else AD.광고없음알림(); }, { col: '#f0a0b8', off: G.contUsed, name: 'cont-ad' });
    uiBtn(60, 406, VW - 120, 52, '↺', LG('다시 하기', 'Try again'), () => startRound(G.round), { name: 'fail-retry' });
    uiBtn(60, 466, VW - 120, 52, '🏠', LG('마당으로', 'Back to yard'), () => toYard(), { col: '#e8dcc4', name: 'fail-yard' });
    if (G.toastT > 0) { rrFill(14, 600, VW - 28, 34, 14, 'rgba(30,22,16,0.88)'); ltxt(G.toast, VW / 2, 609, 14, '#fff', 'center'); } }
}
function fieldFrozen() { return (G.mode === 'field' || G.mode === 'trial') && (G.paused || G.startPop || G.whistleTut || G.state === 'fail'); }
// 판 보상 (옛 규칙_생성기 보상: 처음 2+min(3,n/10) · 다시 1 · 새 별마다 1 · 별 3개 처음 🦴1 · 보스 처음 🦴3)
function stageReward(prev) {
  if (G.herdKind || G.mode !== 'field' || G.round < 2) return; const n = G.round, st = G.stars | 0, gain = Math.max(0, st - prev);
  if (G.lost > 0 && st > 2) G.stars = 2;
  const w = { coins: (prev === 0 ? 2 + Math.min(3, Math.floor(n / 10)) : 1) + gain, bones: (st === 3 && prev < 3 ? 1 : 0) + (n % 10 === 0 && prev === 0 ? 3 : 0) };
  save.coins += w.coins; save.bones += w.bones; G.reward = w;
  const d = save.dog; d.exp = (d.exp || 0) + 10 + st * 5; while (d.exp >= expNeed(d.level) && d.level < LEVEL_MAX) { d.exp -= expNeed(d.level); d.level++; }
  if (n === 30 && prev === 0) G.finale = true;
}
document.addEventListener('visibilitychange', () => { if (document.hidden && (G.mode === 'field' || G.mode === 'trial') && G.state === 'play' && !G.startPop) G.paused = true; });
Object.assign(window.__game, { stageRule, whistle, wolfSpawn, wolfEnter, wolfSafe, wolfWarnPos, barkWolves, chase, colorPenCheck, allPens, unlockedTo, drawFieldOverlay, fieldFrozen });
