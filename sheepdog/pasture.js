// pasture.js — 🌼 「호루라기가 새 풀밭을 열어요」 (재미 순간 #4, 1/1). 맨 뒤(ghost.js 다음)에 읽힘.
// 형 규칙: 즐김이지 중독 아님 — 「그만두고도 기분 좋은가」. 잃는 것 없음·기다림 재촉 없음·돈·광고와 무관. 겉모습만 바뀜 (양 수·시간·늑대 규칙 그대로)
//  · 풀밭 4곳: 🌿 초록 풀밭(처음) · 🌼 꽃 풀밭(5판) · 💧 개울가(10판) · ⛰ 언덕(15판). 열림 = 이미 있는 판 진행(최고 판) 그대로 — 새 셈 없음
//  · 그 판을 처음 깨면: 이야기 상자 뒤 2~3초 — 강아지가 호루라기 → 울타리 문이 열림 → 꽃종이 → 「새 풀밭이 열렸어요!」 (한 번만, save.pasture.seen)
//  · 🗺 지도 아래: 열린 풀밭 = 이름 + ✓ (누르면 그 풀밭에서 함), 잠긴 풀밭 = 🔒 + 「N판 깨면 열려요」
//  · 바뀌는 것: 바닥 빛깔·개울·언덕 그림자·꽃 양·나무 종류(같은 자리·같은 크기). 바위·나무 부딪힘(G.obst)·우리·양 수·별 시간은 그대로
'use strict';
const PASTURES = [
  { id: 'basic', ko: '초록 풀밭', en: 'Green Meadow', icon: '🌿', at: 0, col: '#d8f0b8' },
  { id: 'flower', ko: '꽃 풀밭', en: 'Flower Meadow', icon: '🌼', at: 5, col: '#ffe0ec', tint: 'rgba(255,214,170,0.13)' },
  { id: 'brook', ko: '개울가', en: 'Brookside', icon: '💧', at: 10, col: '#cfeaf6', tint: 'rgba(120,200,235,0.12)' },
  { id: 'hill', ko: '언덕', en: 'Rolling Hills', icon: '⛰', at: 15, col: '#f0e0b0', tint: 'rgba(214,176,90,0.15)' },
];
const PA_POP = !navigator.webdriver || params.get('pasture') === '1'; // 옛 시험(웹드라이버)엔 순간·자동 고르기 없이 조용히 열림
const paById = id => PASTURES.find(p => p.id === id) || PASTURES[0];
const paName = p => LG(p.ko, p.en);
const paTop = () => Math.max(save.bestRound | 0, (save.v5 && save.v5.최고탄) | 0);
const paOpen = p => p.at <= 0 || paTop() >= p.at || !!window.__owner;
if (!save.pasture || typeof save.pasture !== 'object') save.pasture = { pick: 'basic', seen: {}, pend: '' };
save.pasture.seen = save.pasture.seen || {};
for (const p of PASTURES) if (p.at > 0 && paTop() >= p.at) save.pasture.seen[p.id] = true; // 옛 판에서 이미 지난 풀밭은 조용히 열림 (순간 없음)
const paPick = () => { const p = paById(save.pasture.pick); return paOpen(p) ? p : PASTURES[0]; };

// ---------- 판을 깼을 때: 새로 열린 풀밭 ----------
const _paRoundClear = roundClear;
roundClear = function () {
  _paRoundClear();
  if (G.herdKind || G.mode !== 'field') return;
  let got = null;
  for (const p of PASTURES) if (p.at > 0 && paTop() >= p.at && !save.pasture.seen[p.id]) { save.pasture.seen[p.id] = true; got = p; }
  if (got && PA_POP) { save.pasture.pend = got.id; save.pasture.pick = got.id; } // 다음 판부터 새 풀밭 (지도에서 언제든 바꿈)
  if (got) writeSave();
};
const _paContinue = continueStory;
continueStory = function () {
  if (G.paFx) return;
  if (G.state === 'story' && G.stateT > 0.4 && save.pasture.pend && PA_POP) { paStart(() => _paContinue()); return; }
  return _paContinue();
};
function paStart(then) {
  const p = paById(save.pasture.pend); hideButtons(); input.down = false;
  G.paFx = { p, t0: performance.now(), then, done: false, sfx: 0 };
}
function paFinish() {
  const f = G.paFx; if (!f || f.done) return; f.done = true;
  save.pasture.pend = ''; writeSave(); G.paFx = null; if (f.then) f.then();
}

// ---------- 들판 차리기 뒤: 겉모습만 바꿈 ----------
const _paStartRound = startRound;
startRound = function (n) {
  _paStartRound(n);
  paApply(n);
};
function paApply(n) {
  G.pasture = 'basic'; G.paDeco = null;
  if (G.mode !== 'field' || G.herdKind) return;
  const p = paPick(); G.pasture = p.id; if (p.id === 'basic') return;
  const r = mulberry(n * 131 + p.at * 977 + 3), pens = [G.pen].concat(G.colorPens || []);
  const inPen = (x, y, m) => pens.some(P => x > P.L - m && x < P.R + m && y > P.T - m - 20 && y < P.B + m + 30);
  const nearObst = (x, y, m) => G.obst.some(o => Math.hypot(x - o.x, y - o.y) < o.r + m);
  const flower = () => (r() < 0.55 ? '꽃_데이지' : '꽃_튤립');
  const D = G.paDeco = { tint: p.tint, stream: null, hills: [], pebbles: [], ponds: [] };
  const swapTrees = (from, to, k) => { for (const o of G.props) if (o.kind === from && r() < k) o.kind = to; }; // 같은 크기 그림 (PROP_KIND 둘 다 64×96, 발 92) — 부딪힘은 G.obst 그대로
  if (p.id === 'flower') {
    swapTrees('나무_침엽', '나무_활엽', 1);
    for (const f of G.flats) if (f.kind === '풀무더기') f.kind = flower();
    for (let c = 0, tries = 0; c < 16 && tries < 200; tries++) { // 꽃 무더기 16곳
      const cx = 40 + r() * (WW - 80), cy = 60 + r() * (WH - 100); if (inPen(cx, cy, 40)) continue; c++;
      const k = 5 + Math.floor(r() * 4), kind = flower();
      for (let i = 0; i < k; i++) { const x = cx + (r() - 0.5) * 70, y = cy + (r() - 0.5) * 50; if (!inPen(x, y, 20)) G.flats.push({ kind: r() < 0.75 ? kind : flower(), x: Math.round(x - 8), y: Math.round(y - 14) }); }
    }
  } else if (p.id === 'brook') {
    // 개울: 우리·양 무리·강아지 자리를 비켜 가는 가로 물줄기 (그림만 · 얕은 개울이라 그냥 건넘)
    const far = y => Math.min(...pens.map(P => Math.min(Math.abs(y - P.T), Math.abs(y - P.B))), Math.abs(y - G.def.flock.y), Math.abs(y - G.def.dog.y));
    let best = WH / 2, bd = -1; for (let y = 160; y <= WH - 160; y += 20) { const d = far(y); if (d > bd) { bd = d; best = y; } }
    const ph = r() * 6.28, pts = []; for (let x = -40; x <= WW + 40; x += 30) pts.push([x, best + Math.sin(x / 160 + ph) * 34 + Math.sin(x / 61 + ph * 2) * 8]);
    D.stream = pts;
    const wet = (x, y) => pts.some(q => Math.hypot(x - q[0], y - q[1]) < 34);
    G.flats = G.flats.filter((f, i) => !wet(f.x + 8, f.y + 14) && (f.kind === '풀무더기' || i % 2 === 0)); // 꽃은 반만
    for (const q of pts) for (let s = -1; s <= 1; s += 2) if (r() < 0.7) D.pebbles.push([q[0] + (r() - 0.5) * 26, q[1] + s * (24 + r() * 8), 3 + r() * 3]); // 물가 조약돌
    for (let i = 0, tries = 0; i < 4 && tries < 80; tries++) { const x = 80 + r() * (WW - 160), y = 120 + r() * (WH - 240); if (inPen(x, y, 60) || nearObst(x, y, 40) || wet(x, y)) continue; D.ponds.push([x, y, 26 + r() * 14]); i++; } // 작은 웅덩이
  } else if (p.id === 'hill') {
    swapTrees('나무_활엽', '나무_침엽', 0.7);
    G.flats = G.flats.filter((f, i) => f.kind === '풀무더기' || i % 3 === 0); // 꽃은 조금만, 풀무더기는 그대로
    for (let i = 0; i < 9; i++) D.hills.push([60 + r() * (WW - 120), 80 + r() * (WH - 160), 150 + r() * 120, 70 + r() * 40]);
    for (let i = 0; i < 40; i++) { const x = 30 + r() * (WW - 60), y = 40 + r() * (WH - 80); if (!inPen(x, y, 20)) D.pebbles.push([x, y, 2.5 + r() * 3]); }
  }
}
// 바닥 위 (꽃·나무보다 아래) 그림: 빛깔 · 언덕 · 개울 · 조약돌
const _paDrawGround = drawGround;
drawGround = function (cv0, sx, sy) {
  _paDrawGround(cv0, sx, sy);
  const D = G.paDeco; if (!D || G.mode !== 'field' || G.herdKind) return;
  const sm = ctx.imageSmoothingEnabled; ctx.save(); ctx.imageSmoothingEnabled = true;
  if (D.tint) { ctx.fillStyle = D.tint; ctx.fillRect(0, 0, VW, VH); }
  const vis = (x, y, m) => x > sx - m && x < sx + VW + m && y > sy - m && y < sy + VH + m;
  for (const [x, y, w, h] of D.hills) { if (!vis(x, y, w)) continue; // 둥근 언덕: 아래 그림자 + 위 밝은 등
    ctx.fillStyle = 'rgba(60,80,30,0.10)'; ctx.beginPath(); ctx.ellipse(x - sx, y - sy + h * 0.28, w, h, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,240,170,0.16)'; ctx.beginPath(); ctx.ellipse(x - sx, y - sy - h * 0.12, w * 0.86, h * 0.72, 0, 0, Math.PI * 2); ctx.fill(); }
  for (const [x, y, rr] of D.ponds) { if (!vis(x, y, rr * 2)) continue;
    ctx.fillStyle = 'rgba(70,110,60,0.35)'; ctx.beginPath(); ctx.ellipse(x - sx, y - sy, rr * 1.5 + 5, rr + 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8fd0e8'; ctx.beginPath(); ctx.ellipse(x - sx, y - sy, rr * 1.5, rr, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.ellipse(x - sx - rr * 0.4, y - sy - rr * 0.3, rr * 0.5, rr * 0.18, -0.2, 0, Math.PI * 2); ctx.fill(); }
  if (D.stream) { const P = D.stream, path = () => { ctx.beginPath(); P.forEach(([x, y], i) => i ? ctx.lineTo(x - sx, y - sy) : ctx.moveTo(x - sx, y - sy)); };
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    path(); ctx.strokeStyle = 'rgba(150,130,80,0.45)'; ctx.lineWidth = 50; ctx.stroke(); // 물가 모래
    path(); ctx.strokeStyle = '#86c8e2'; ctx.lineWidth = 36; ctx.stroke();
    path(); ctx.strokeStyle = '#a8dcef'; ctx.lineWidth = 20; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2; const w = (G.time * 18) % 60; // 잔물결 (천천히)
    for (let i = 1; i < P.length; i += 2) { const [x, y] = P[i]; if (!vis(x, y, 40)) continue; ctx.beginPath(); ctx.moveTo(x - sx - 10 + w * 0.2, y - sy - 4); ctx.lineTo(x - sx + 4 + w * 0.2, y - sy - 4); ctx.stroke(); } }
  for (const [x, y, rr] of D.pebbles) { if (!vis(x, y, 10)) continue;
    ctx.fillStyle = '#9a9488'; ctx.beginPath(); ctx.ellipse(x - sx, y - sy, rr * 1.3, rr, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.ellipse(x - sx - rr * 0.3, y - sy - rr * 0.3, rr * 0.5, rr * 0.3, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore(); ctx.imageSmoothingEnabled = sm;
};

// ---------- 🗺 지도: 풀밭 고르기 ----------
const _paMapDraw = SCR.map.draw;
SCR.map.draw = function () {
  _paMapDraw.call(this);
  if (G.paMsg && G.scrT < G.paMsg.t) G.paMsg = null; // 화면을 새로 열면 옛 말은 지움
  const cur = paPick(), y = 676, w = 78, h = 46;
  PASTURES.forEach((p, i) => { const nd = G.paMsg && G.paMsg.id === p.id ? G.scrT - G.paMsg.t : 9, x = 12 + i * 84 + (nd < 0.4 ? Math.round(Math.sin(nd * 40) * 3 * (1 - nd / 0.4)) : 0), open = paOpen(p), on = open && p.id === cur.id; // 잠긴 칸: 살짝 도리도리
    uiBtn(x, y, w, h, '', '', () => { if (save.pasture.pick !== p.id) { save.pasture.pick = p.id; writeSave(); sparkle(x + w / 2, y + 12, 8); } paSay(p.icon + ' ' + paName(p) + LG('에서 해요', ' it is!'), ''); },
      { off: !open, sel: on, col: p.col, name: 'pasture ' + p.id, offFn: () => paSay('🔒 ' + LG(p.at + '판 깨면 열려요', 'Clear stage ' + p.at + ' to open'), p.id) });
    const ink = open ? '#3a2a1e' : '#6b5f50';
    ltxt((open ? p.icon : '🔒') + ' ' + paName(p), x + w / 2, y + 7, LANG === 'ko' ? 11 : 9, ink, 'center');
    ltxt(open ? (on ? LG('✓ 여기서 해요', '✓ Playing') : '✓') : LG(p.at + '판 깨면 열려요', 'Clear ' + p.at + ' to open'), x + w / 2, y + 26, open ? 11 : 9, open ? (on ? '#2f6a2a' : ink) : ink, 'center'); });
  const m = G.paMsg; if (m && G.scrT - m.t < 2) { rrFill(14, 640, VW - 28, 30, 12, 'rgba(30,22,16,0.88)'); ltxt(m.s, VW / 2, 647, 13, '#fff', 'center'); } // 풀밭 칸을 안 가리게 위에
};
function paSay(s, id) { G.toast = ''; G.toastT = 0; G.paMsg = { s, id, t: G.scrT }; }

// ---------- 순간: 호루라기 → 문이 열림 → 꽃종이 (2.8초, 1초 뒤부터 톡 하면 넘어감) ----------
const PA_LEN = 2.8;
function paScene(p, x, y, w, h, t) { // 문 너머 새 풀밭
  ctx.save(); rrPath(x, y, w, h, 14); ctx.clip();
  const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#cfe9f5'); g.addColorStop(0.42, '#eef7ff'); g.addColorStop(0.43, p.id === 'hill' ? '#b8c870' : '#9fd27a'); g.addColorStop(1, p.id === 'flower' ? '#b6dc86' : '#86c063');
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  const gy = y + h * 0.43;
  if (p.id === 'hill') { [['#a8c060', 0.3, 60], ['#c2d47a', 0.75, 46]].forEach(([c, fx, R]) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x + w * fx, gy + 14, R * 1.8, R, 0, Math.PI, 0); ctx.fill(); }); }
  if (p.id === 'brook') { ctx.strokeStyle = '#86c8e2'; ctx.lineWidth = 14; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x - 10, gy + 30); ctx.bezierCurveTo(x + w * 0.3, gy + 10, x + w * 0.6, gy + 56, x + w + 10, gy + 34); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + w * 0.35, gy + 26); ctx.lineTo(x + w * 0.45, gy + 28); ctx.stroke(); }
  const fl = (fx, fy, c, s) => { ctx.fillStyle = c; for (let k = 0; k < 5; k++) { const a = k * 1.2566 + t; ctx.beginPath(); ctx.arc(fx + Math.cos(a) * s, fy + Math.sin(a) * s, s * 0.8, 0, 6.29); ctx.fill(); } ctx.fillStyle = '#ffd040'; ctx.beginPath(); ctx.arc(fx, fy, s * 0.7, 0, 6.29); ctx.fill(); };
  const n = p.id === 'flower' ? 14 : p.id === 'basic' ? 5 : 4;
  for (let i = 0; i < n; i++) fl(x + 14 + ((i * 47) % (w - 28)), gy + 16 + ((i * 29) % (h * 0.5)), i % 2 ? '#ffffff' : '#ffa8c8', 3.2);
  if (p.id !== 'flower') { ctx.fillStyle = '#5f9a48'; for (let i = 0; i < 2; i++) { const tx = x + w * (0.18 + i * 0.64); ctx.beginPath(); ctx.arc(tx, gy - 6, 18, 0, 6.29); ctx.fill(); ctx.fillStyle = '#8a6a44'; ctx.fillRect(tx - 3, gy + 8, 6, 12); ctx.fillStyle = '#5f9a48'; } }
  ctx.restore();
}
function paFence(x, y, w, t) { // 울타리 + 가운데 문 (왼쪽 경첩으로 열림)
  const wood = '#d4a96c', edge = 'rgba(110,70,30,0.55)', gx = x + w / 2 - 40, gw = 80;
  const post = px => { rrFill(px - 5, y - 6, 10, 52, 4, wood); ctx.lineWidth = 1.5; ctx.strokeStyle = edge; rrPath(px - 5, y - 6, 10, 52, 4); ctx.stroke(); };
  const rail = (x0, x1, yy) => { rrFill(x0, yy, x1 - x0, 9, 4, wood); ctx.lineWidth = 1.2; ctx.strokeStyle = edge; rrPath(x0, yy, x1 - x0, 9, 4); ctx.stroke(); };
  rail(x, gx, y + 6); rail(x, gx, y + 26); rail(gx + gw, x + w, y + 6); rail(gx + gw, x + w, y + 26);
  for (let px = x + 8; px < gx; px += 36) post(px); for (let px = x + w - 8; px > gx + gw; px -= 36) post(px);
  // 문: 0~0.6초 닫힘 · 0.6~1.4초 열림 (조금 넘쳤다 돌아옴) — 너비가 cos 로 줄어 앞쪽으로 열리는 모양
  const u = Math.max(0, Math.min(1, (t - 0.6) / 0.8)), ease = 1 + 2.2 * Math.pow(u - 1, 3) + 1.2 * Math.pow(u - 1, 2), ang = Math.min(1.5, ease * 1.32);
  const pw = Math.max(6, gw * Math.cos(ang)), lift = Math.sin(ang) * 10;
  if (u > 0) { const gl = ctx.createRadialGradient(gx + gw / 2, y + 18, 4, gx + gw / 2, y + 18, 70); gl.addColorStop(0, 'rgba(255,240,170,' + (0.75 * u) + ')'); gl.addColorStop(1, 'rgba(255,240,170,0)'); ctx.fillStyle = gl; ctx.fillRect(gx - 40, y - 50, gw + 80, 120); }
  ctx.save(); ctx.translate(gx, y + lift * 0.3);
  rrFill(0, -2, pw, 42, 5, '#e6bf84'); ctx.lineWidth = 1.5; ctx.strokeStyle = edge; rrPath(0, -2, pw, 42, 5); ctx.stroke();
  ctx.strokeStyle = 'rgba(120,80,40,0.6)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(3, 36); ctx.lineTo(pw - 3, 2); ctx.stroke(); // 빗장
  ctx.fillStyle = '#8a6a44'; ctx.beginPath(); ctx.arc(pw - 8, 19, 2.5, 0, 6.29); ctx.fill();
  ctx.restore(); post(gx); post(gx + gw);
}
function paDraw() {
  const f = G.paFx; if (!f) return;
  const t = (performance.now() - f.t0) / 1000;
  if (t >= PA_LEN) { paFinish(); return; }
  if (f.sfx === 0 && t > 0.1) { f.sfx = 1; try { sfx.whistle(); } catch (e) {} }
  if (f.sfx === 1 && t > 1.1) { f.sfx = 2; try { sfx.ding(); } catch (e) {} }
  const p = f.p, a = Math.min(1, t / 0.25);
  ctx.save(); ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0); ctx.imageSmoothingEnabled = true;
  ctx.globalAlpha = a; ctx.fillStyle = 'rgba(18,26,20,0.6)'; ctx.fillRect(0, 0, VW, VH);
  const X = 22, Y = 196, W = VW - 44, H = 388, pop = t < 0.3 ? 0.9 + 0.1 * (t / 0.3) : 1;
  ctx.translate(VW / 2, Y + H / 2); ctx.scale(pop, pop); ctx.translate(-VW / 2, -(Y + H / 2));
  softShadow(X, Y, W, H, 18, true); rrFill(X, Y, W, H, 18, '#fff8e8'); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(110,70,30,0.35)'; rrPath(X + 1, Y + 1, W - 2, H - 2, 18); ctx.stroke();
  const sx = X + 16, sy = Y + 16, sw = W - 32, sh = 210;
  paScene(p, sx, sy, sw, sh, t * 0.5);
  paFence(sx + 4, sy + sh - 64, sw - 8, t);
  // 강아지 (문 앞 왼쪽): 처음엔 호루라기(짖기 줄), 문이 열리면 기뻐 콩콩
  const d = save.dog, hop = t > 1.2 ? Math.abs(Math.sin((t - 1.2) * 9)) * 8 : 0, k = dogFSOf(d) === 48 ? 1 : 2;
  try { drawDogAt(d, t < 1.2 ? DOG_ROWS.bark[0] : DOG_ROWS.idle[0], Math.floor(t * 6), sx + 62, sy + sh + 4 - hop, k, false); } catch (e) {}
  if (t > 0.1 && t < 1.6) for (let i = 0; i < 3; i++) { const u = (t - 0.1 - i * 0.22); if (u < 0 || u > 1) continue; // ♪ 음표가 강아지 입에서 둥실
    ctx.globalAlpha = a * (1 - u); ltxt(i % 2 ? '♫' : '♪', sx + 88 + u * 34 + i * 6, sy + sh - 66 - u * 46, 18, '#3c7a3a', 'center'); }
  ctx.globalAlpha = a;
  // 꽃종이 (문에서 위로 퐁 → 살살 내려옴). 동그라미·꽃잎·네모 — 모양이 여러 가지
  if (t > 1.05) { const u = t - 1.05, cx0 = VW / 2, cy0 = sy + sh - 50, C = ['#ffb3c8', '#ffe27a', '#b8e6a0', '#a8d8f0', '#ffffff', '#ffc890'];
    for (let i = 0; i < 34; i++) { const ang = -Math.PI / 2 + ((i * 37) % 100 / 100 - 0.5) * 2.6, sp = 150 + (i * 53) % 120, vx = Math.cos(ang) * sp, vy = Math.sin(ang) * sp;
      const px = cx0 + vx * u * 0.9 + Math.sin(u * 4 + i) * 6, py = cy0 + vy * u + 150 * u * u, rot = u * (2 + i % 3) + i;
      ctx.globalAlpha = a * Math.max(0, Math.min(1, (PA_LEN - 1.05 - u) / 0.5)); ctx.fillStyle = C[i % C.length];
      ctx.save(); ctx.translate(px, py); ctx.rotate(rot); const sh2 = i % 3;
      if (sh2 === 0) { ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, 6.29); ctx.fill(); } else if (sh2 === 1) { ctx.beginPath(); ctx.ellipse(0, 0, 5, 2.6, 0, 0, 6.29); ctx.fill(); } else rrFill(-3.5, -2.5, 7, 5, 1.5, C[i % C.length]);
      ctx.restore(); } ctx.globalAlpha = a; }
  // 글
  const ty = sy + sh + 22, tin = Math.min(1, Math.max(0, (t - 0.9) / 0.3));
  ctx.globalAlpha = a * tin;
  ltxt(LG('새 풀밭이 열렸어요!', 'A new pasture opened!'), VW / 2, ty, 21, '#b0452a', 'center');
  ltxt(p.icon + ' ' + paName(p), VW / 2, ty + 34, 19, '#3a2a1e', 'center');
  ltxt(LG('다음 판부터 여기서 해요 · 🗺 지도에서 바꿔요', 'Next stages play here · change it on the 🗺 map'), VW / 2, ty + 68, 11, '#6b5a44', 'center');
  ctx.restore();
  G.ui.push({ x: 0, y: 0, w: VW, h: VH, fn: () => { if ((performance.now() - f.t0) / 1000 > 1.0) paFinish(); }, label: 'pasture-moment', off: false });
}
// 그리는 차례: 들판·대회는 HUD 다음(drawFieldOverlay 뒤), 나머지는 render 뒤
const _paOverlay = drawFieldOverlay;
drawFieldOverlay = function () { _paOverlay(); if (G.paFx) paDraw(); };
const _paRender = render;
render = function () {
  _paRender();
  if (!G.paFx && save.pasture.pend && PA_POP && !G.locked && (G.mode === 'yard' || G.mode === 'scr')) paStart(null); // 이야기 상자 대신 마당·지도로 갔으면 거기서
  if (G.paFx && !(G.mode === 'field' || G.mode === 'trial') && !G.locked) paDraw();
};
Object.assign(window.__game, { startRound, PASTURES, paPick, paApply, paStart, paFinish, paOpen });
