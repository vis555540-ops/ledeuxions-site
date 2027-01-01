// garden.js — 1/1 형 「밭도 추가하자」 🌱 밭 가꾸기: 마당 오른쪽 위 작은 울타리 밭 + 나무팻말 → 톡 = 밭 화면
//  · 밭 3칸: 빈 밭 톡 → 씨앗 고르기 (🥕 당근 · 무 · 🍓 딸기, 공짜) → 싹 · 하루 한 번 물뿌리개 (톡 → 촤아) · 물 준 다음 날 한 단계 (싹 → 중간 → 다 자람)
//  · 물을 안 주면 그냥 안 자람 — 시들지도 죽지도 않음 (형 규칙: 벌 없음). 날은 진짜 날짜 today() (?date= 시험 그대로)
//  · 다 자라면 톡 → 쏙 뽑혀 바구니 save.garden.basket. 마당에서 양에게 주면 그 양 털 뽀송 +10 · 당근은 강아지 배 +20
//  · 그림 img/hd/밭/ (hd_prep.py --tama) · 없으면 코드 그림
'use strict';
const CROPS = { carrot: { img: '당근', can: '캔당근', ko: '당근', en: 'Carrot', em: '🥕' }, turnip: { img: '무', can: '캔무', ko: '무', en: 'Turnip', em: '⚪' }, berry: { img: '딸기', can: '캔딸기', ko: '딸기', en: 'Strawberry', em: '🍓' } };
const CROP_ORDER = ['carrot', 'turnip', 'berry'], CROP_STAGE = ['싹', '중간', '다자람'];
const GP = { x0: 194, y0: 190, x1: 262, y1: 228, sx: 281, sy: 233, hit: [188, 182, 304, 236] }; // 마당 밭 자리 (집 오른쪽 · 현수막 위 · 나무 밑: 비어 있는 풀밭)
const GS = 0.24; // 밭 화면: 그림 원래 1px → 0.24 게임 px (묶음 안 크기 차이 그대로)
function garden() {
  let g = save.garden; if (!g || typeof g !== 'object') g = save.garden = {};
  if (!Array.isArray(g.plots) || g.plots.length !== 3) g.plots = [0, 1, 2].map(() => ({ c: '', st: 0, w: '', pd: '' }));
  if (!g.basket || typeof g.basket !== 'object') g.basket = {}; for (const k of CROP_ORDER) g.basket[k] = g.basket[k] | 0;
  return g;
}
function gardenGrow() { const g = garden(), t = today(); let ch = 0; for (const p of g.plots) if (p.c && p.st < 2 && p.w && p.w < t) { p.st++; p.w = ''; ch++; } if (ch) writeSave(); return ch; }
const gPlotNeedsWater = p => p.c && p.st < 2 && !(p.w && p.w >= today());
const gReady = () => garden().plots.some(p => p.c && p.st >= 2);
const gThirsty = () => garden().plots.some(gPlotNeedsWater);
const cropName = c => LG(CROPS[c].ko, CROPS[c].en);
const gpic = n => typeof HD !== 'undefined' && HD.ok && HD.J && HD.J.hd3 && HD.J.hd3['밭/' + n] && IMG['hd/밭/' + n] ? HD.J.hd3['밭/' + n] : null;
function gPut(n, cx, by, s, rot) { // 원래 크기 × s, 아래 가운데 (cx, by)
  const e = gpic(n); if (!e) return false; const im = IMG['hd/밭/' + n], w = e.w / e.k * s, h = e.h / e.k * s, p = hdSmooth(true);
  ctx.save(); ctx.translate(cx, by); if (rot) ctx.rotate(rot); ctx.drawImage(im, -w / 2, -h, w, h); ctx.restore(); ctx.imageSmoothingEnabled = p; return true;
}
function gPutW(n, cx, by, w) { const e = gpic(n); return !!e && gPut(n, cx, by, w / (e.w / e.k)); }
// ---- 코드 그림 (그림이 없을 때) ----
function fbPlot(cx, by, w, wet) { const h = w * 0.42; rrFill(cx - w / 2, by - h, w, h, 6, '#6a4424'); rrFill(cx - w / 2 + 4, by - h + 4, w - 8, h - 8, 4, wet ? '#5a3a1e' : '#8a5a34');
  ctx.fillStyle = 'rgba(58,36,18,0.55)'; for (let i = 1; i < 4; i++) ctx.fillRect(cx - w / 2 + 8, by - h + i * (h / 4) - 1, w - 16, 2); }
const FB_COL = { carrot: '#f08a30', turnip: '#f4f2e6', berry: '#e0404a' };
function fbCrop(c, st, cx, by, k) { // k = 크기 배
  ctx.save(); ctx.translate(cx, by); ctx.scale(k, k); ctx.strokeStyle = '#3f8a3a'; ctx.lineCap = 'round';
  const h = [10, 22, 32][st]; ctx.lineWidth = 2.4; for (const a of [-0.5, 0, 0.5]) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.sin(a) * h * 0.6, -h); ctx.stroke(); }
  softDot(0, -h, 3 + st, '#5aa84a');
  if (st >= 1) { const r = st === 2 ? 7 : 4; if (c === 'berry') { softDot(-7, -8, r * 0.7, FB_COL.berry); softDot(6, -12, r * 0.7, FB_COL.berry); } else softDot(0, -2, r, FB_COL[c]); }
  ctx.restore();
}
function fbVeg(c, cx, by, w) { ctx.save(); ctx.translate(cx, by - w / 2); const r = w / 3;
  if (c === 'carrot') { ctx.fillStyle = FB_COL.carrot; ctx.beginPath(); ctx.moveTo(-r, -r * 0.6); ctx.lineTo(r, -r * 0.6); ctx.lineTo(0, r * 1.4); ctx.closePath(); ctx.fill(); }
  else if (c === 'turnip') { softDot(0, r * 0.2, r, '#7a7060'); softDot(0, r * 0.2, r - 1.2, FB_COL.turnip); }
  else { softDot(-r * 0.5, r * 0.2, r * 0.7, FB_COL.berry); softDot(r * 0.5, r * 0.3, r * 0.7, FB_COL.berry); }
  softDot(-r * 0.3, -r * 0.9, r * 0.35, '#5aa84a'); softDot(r * 0.3, -r * 0.9, r * 0.35, '#5aa84a'); ctx.restore(); }
function drawVeg(c, cx, by, w) { if (!gPutW(CROPS[c].can, cx, by, w)) fbVeg(c, cx, by, w); }
function drawCrop(p, cx, by, s) { if (!p.c) return; if (!gPut(CROPS[p.c].img + '_' + CROP_STAGE[p.st], cx, by, s)) fbCrop(p.c, p.st, cx, by, s / GS * 1.8); }

// ---------- 마당: 작은 밭 + 팻말 (땅에 붙여 그림) ----------
function drawYardGarden() {
  const g = garden(), { x0, y0, x1, y1 } = GP;
  rrFill(x0 - 1, y0 + 1, x1 - x0 + 2, y1 - y0, 6, 'rgba(40,24,10,0.18)'); rrFill(x0, y0, x1 - x0, y1 - y0, 6, '#7a5230'); rrFill(x0 + 2, y0 + 2, x1 - x0 - 4, y1 - y0 - 5, 5, '#946238');
  g.plots.forEach((p, i) => { const cx = x0 + 12 + i * 22, by = y1 - 6;
    ctx.fillStyle = p.w && p.w >= today() ? '#5e3c20' : '#7a5030'; ctx.beginPath(); ctx.ellipse(cx, by - 3, 9, 3.2, 0, 0, Math.PI * 2); ctx.fill(); drawCrop(p, cx, by, 0.055); });
  ctx.fillStyle = '#8a5a2c'; for (let x = x0 - 2; x <= x1; x += 11) { rrFill(x, y1 - 14, 3, 15, 1.2, '#6a4422'); } ctx.fillRect(x0 - 2, y1 - 10, x1 - x0 + 4, 2); ctx.fillRect(x0 - 2, y1 - 5, x1 - x0 + 4, 2); // 앞 울타리
  if (!(typeof HD !== 'undefined' && HD.ok && IMG['hd/마당/나무팻말'] && hdPutW('마당/나무팻말', GP.sx, GP.sy, 30))) { // 코드 팻말
    rrFill(GP.sx - 2, GP.sy - 26, 5, 26, 2, '#6a4422'); rrFill(GP.sx - 14, GP.sy - 40, 28, 17, 4, '#6a4422'); rrFill(GP.sx - 12.5, GP.sy - 38.5, 25, 14, 3, '#b07a44'); }
  ltxt(LG('밭', 'Farm'), GP.sx, GP.sy - 35, 10, '#4a2a10', 'center');
  const tag = gReady() ? '✨' : gThirsty() ? '💧' : ''; if (tag && Math.floor(G.time * 1.5) % 3 !== 2) { softDot(GP.sx + 15, GP.sy - 41, 8, '#fff8e8'); ltxt(tag, GP.sx + 15, GP.sy - 47, 11, '#000', 'center'); }
}
function openGarden() { gardenGrow(); G.gpick = null; G.gw = null; G.gpop = null; sfx.click(); openScr('garden'); }

// ---------- 밭 화면 ----------
const PLOT_X = i => 64 + i * 116, PLOT_BY = 330;
function gStatus(p) {
  if (!p.c) return [LG('빈 밭', 'Empty'), LG('톡 → 씨앗', 'Tap to plant')];
  if (p.st >= 2) return [LG('✨ 다 자랐어요!', '✨ Ready!'), LG('톡 → 거두기', 'Tap to pick')];
  if (gPlotNeedsWater(p)) return [LG('💧 물 주세요', '💧 Needs water'), LG('톡 → 물 주기', 'Tap to water')];
  return [LG('✓ 물 줬어요', '✓ Watered'), LG('내일 자라요', 'Grows tomorrow')];
}
function gTap(i) {
  const g = garden(), p = g.plots[i];
  if (G.gw || G.gpop) return;
  if (!p.c) { G.gpick = i; sfx.click(); return; }
  if (p.st >= 2) { // 거두기
    const c = p.c; g.basket[c] = (g.basket[c] | 0) + 1; p.c = ''; p.st = 0; p.w = ''; p.pd = '';
    G.gpop = { c, t: 0, x: PLOT_X(i), y: PLOT_BY - 60 }; recAdd('수확'); sfx.win(); VIB([20, 30, 40]); sparkle(PLOT_X(i), PLOT_BY - 50, 12); writeSave();
    toast(save.v5.처음.수확 ? LG(cropName(c) + ' 하나 거뒀어요! 🧺', 'Picked a ' + cropName(c).toLowerCase() + '! 🧺') : LG('첫 수확! 바구니에 담았어요 — 양이나 강아지에게 줘 봐요', 'First harvest! Give it to a sheep or your dog'));
    save.v5.처음.수확 = true; writeSave(); return; }
  if (gPlotNeedsWater(p)) { p.w = today(); G.gw = { i, t: 0 }; sfx.splash(); VIB(12); writeSave(); if (!save.v5.처음.물) { save.v5.처음.물 = true; toast(LG('촤아~ 내일 쑥 자라요!', 'Splash! It grows tomorrow')); writeSave(); } return; }
  toast(LG('오늘은 물을 줬어요 · 내일 자라요', 'Watered today · grows tomorrow'));
}
function gPlant(i, c) { const p = garden().plots[i]; if (p.c) return; p.c = c; p.st = 0; p.w = ''; p.pd = today(); G.gpick = null; sfx.pop(); VIB(10); sparkle(PLOT_X(i), PLOT_BY - 30, 8); writeSave();
  toast(LG(cropName(c) + ' 씨앗을 심었어요! 물뿌리개로 물을 주세요 💧', 'Planted ' + cropName(c).toLowerCase() + '! Now water it 💧')); }
SCR.garden = {
  update(dt) { if (G.gw && (G.gw.t += dt) > 1.2) G.gw = null; if (G.gpop && (G.gpop.t += dt) > 0.9) G.gpop = null; },
  draw() {
    const g = garden(); topBar();
    ltxt(LG('🌱 밭 가꾸기', '🌱 Garden'), VW / 2, 42, 18, '#fff', 'center');
    ltxt(LG('심기 → 하루 한 번 물 → 다음 날 쑥! (안 줘도 안 시들어요)', 'Plant → water once a day → grows next day (never wilts)'), VW / 2, 68, 11, '#e8dcc4', 'center');
    box(10, 88, VW - 20, 300, '#d8eab8');
    for (let i = 0; i < 3; i++) { const p = g.plots[i], cx = PLOT_X(i), wet = p.w && p.w >= today();
      if (!gPut('빈밭', cx, PLOT_BY, GS)) fbPlot(cx, PLOT_BY, 96, wet);
      if (wet) { ctx.save(); ctx.globalAlpha = 0.28; ctx.fillStyle = '#2a1a0c'; ctx.beginPath(); ctx.ellipse(cx, PLOT_BY - 30, 38, 14, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); } // 젖은 흙 (어둡게)
      drawCrop(p, cx, PLOT_BY - 22, GS);
      const [a, b] = gStatus(p); ltxt(a, cx, PLOT_BY + 8, 12, '#3a2a1e', 'center'); ltxt(b, cx, PLOT_BY + 24, 11, '#5a4a30', 'center');
      if (p.c) for (let s = 0; s < 3; s++) { softDot(cx - 14 + s * 14, PLOT_BY + 44, 5, '#5a3a1e'); softDot(cx - 14 + s * 14, PLOT_BY + 44, 3.6, s <= p.st ? '#8ad06a' : '#fff8e8'); } // 자란 단계: 찬 동그라미 (모양)
      G.ui.push({ x: cx - 56, y: 130, w: 112, h: 250, fn: () => gTap(i), label: 'plot ' + i }); }
    // 물뿌리개
    const W = G.gw;
    if (W) { const cx = PLOT_X(W.i), k = Math.min(1, W.t / 0.25), tilt = -0.15 - 0.45 * k;
      if (!gPut('물뿌리개', cx + 36, 196, 0.16, tilt)) { ctx.save(); ctx.translate(cx + 36, 196); ctx.rotate(tilt); rrFill(-20, -30, 34, 28, 8, '#7a8ea0'); ctx.fillStyle = '#7a8ea0'; ctx.fillRect(12, -24, 18, 5); ctx.restore(); }
      if (W.t > 0.2) for (let j = 0; j < 9; j++) { const ph = ((W.t * 2.2 + j / 9) % 1), dx = cx + 2 - j * 3 + Math.sin(j * 7) * 4, dy = 192 + ph * 90; softDot(dx, dy, 2.2, 'rgba(120,180,235,0.9)'); }
      if (W.t > 0.5 && W.t % 0.3 < 0.05) sfx.splash();
    } else if (!gPut('물뿌리개', 40, 130, 0.13)) ltxt('🚿', 40, 104, 20, '#000', 'center'); // 쉬는 물뿌리개 (왼쪽 위)
    // 거둔 채소가 바구니로 쏙
    if (G.gpop) { const u = G.gpop.t / 0.9, x = G.gpop.x + (60 - G.gpop.x) * u, y = G.gpop.y - Math.sin(u * Math.PI) * 60 + (470 - G.gpop.y) * u; drawVeg(G.gpop.c, x, y, 40 * (1.2 - u * 0.4)); }
    // 🧺 바구니
    box(10, 398, VW - 20, 206, '#fff8e8');
    ltxt(LG('🧺 바구니', '🧺 Basket'), 24, 408, 14, '#3a2a1e');
    ltxt(LG('양에게 = 털 뽀송 +10 · 🥕 당근은 강아지도 냠', 'Sheep: fluffy +10 · 🥕 carrots for your dog too'), VW - 22, 411, 10, '#6b5040', 'right');
    CROP_ORDER.forEach((c, j) => { const cx = 66 + j * 114, n = g.basket[c] | 0;
      drawVeg(c, cx - 18, 488, 44); ltxt('×' + n, cx + 14, 462, 16, '#3a2a1e'); ltxt(cropName(c), cx + 14, 482, 11, '#6b5040');
      uiBtn(cx - 48, 502, 96, 36, '', LG('주러 가기', 'Give'), () => gardenGive(c), { small: true, off: n < 1, name: 'give ' + c, offFn: () => toast(LG('밭에서 거두면 생겨요', 'Harvest some first')) });
      uiBtn(cx - 48, 544, 96, 34, '💰', LG('팔기 +', 'Sell +') + CROP_PRICE[c], () => gardenSell(c), { small: true, off: n < 1, name: 'sell ' + c, col: '#f0d08a', offFn: () => toast(LG('밭에서 거두면 생겨요', 'Harvest some first')) }); });
    ltxt(LG('🐑 마당에서 양이나 🐶 강아지를 톡 하면 줘요', 'In the yard, tap a 🐑 sheep or 🐶 your dog'), VW / 2, 584, 11, '#6b5040', 'center');
    // 씨앗 고르기
    if (G.gpick != null) { const i = G.gpick;
      ctx.fillStyle = 'rgba(15,12,10,0.55)'; ctx.fillRect(0, 0, VW, VH); G.ui.push({ x: 0, y: 0, w: VW, h: VH, fn: () => { G.gpick = null; }, label: 'pick-bg' });
      box(24, 170, VW - 48, 356, '#fff8e8'); ltxt(LG('어떤 씨앗을 심을까요?', 'Which seeds?'), VW / 2, 184, 16, '#3a2a1e', 'center');
      CROP_ORDER.forEach((c, j) => { const y = 214 + j * 84;
        uiBtn(40, y, VW - 80, 74, '', '', () => gPlant(i, c), { name: 'seed ' + c, col: '#ffe9a8' });
        if (!gPut('씨봉투', 74, y + 66, 0.2)) ltxt('🌰', 74, y + 22, 26, '#000', 'center');
        ltxt(CROPS[c].em + ' ' + cropName(c), 112, y + 18, 16, '#3a2a1e'); ltxt(LG('공짜 씨앗 · 💰0', 'Free seeds · 💰0'), 112, y + 42, 12, '#6b5040');
        drawVeg(c, VW - 80, y + 66, 50); });
      uiBtn(VW / 2 - 60, 470, 120, 40, '', LG('닫기', 'Close'), () => { G.gpick = null; }, { col: '#e8dcc4', name: 'pick-close' }); }
    backBtn();
  },
};
// ---------- 마당에서 나눠 주기 ----------
function gardenGive(c) { if ((garden().basket[c] | 0) < 1) return; toYard(); const Y = YP(); Y.give = c;
  say(G.sheep.length ? LG('주고 싶은 양이나 강아지를 톡!', 'Tap a sheep or your dog') : LG('양들은 풀밭에 나가 있어요 · 강아지에게 🥕 당근을 줄 수 있어요', 'Sheep are out · your dog loves 🥕 carrots'), 4); }
// 형 1/1 「야채 팔면 돈 나오는 게 낫지 않아?」 → 바구니에서 팔기 (게임 동전만). 주기도 그대로
const CROP_PRICE = { carrot: 2, turnip: 2, berry: 3 };
function gardenSell(c) { const g = garden(); if ((g.basket[c] | 0) < 1) return; g.basket[c] -= 1; const v = CROP_PRICE[c] || 2; save.coins += v; recAdd('채소팜'); sfx.pop(); VIB(15); sparkle(66 + CROP_ORDER.indexOf(c) * 114, 520, 10); toast(LG(cropName(c) + ' 팔았어요! 💰+' + v, 'Sold ' + cropName(c).toLowerCase() + '! 💰+' + v)); writeSave(); }
function giveDone(c) { const g = garden(); g.basket[c] = Math.max(0, (g.basket[c] | 0) - 1); recAdd('채소줌'); YP().give = null; writeSave(); }
function giveSheep(s, c) {
  const r = s.ref; r.clean = Math.min(100, (r.clean | 0) + 10); r.mood = Math.min(100, (r.mood | 0) + 5); s.hop = 0.45; sfx.baa(); VIB(15);
  hearts(s.x, s.y - 30, 3); fx('num', s.x, s.y - 34, LG('뽀송 +10', 'Fluffy +10'), '#fff8e8');
  giveDone(c); say(LG(r.name + '이(가) ' + cropName(c) + '을(를) 냠냠! 털이 뽀송해졌어요', r.name + ' munches the ' + cropName(c).toLowerCase() + '. Fluffier wool!'), 3);
}
function giveDog(c) {
  if (c !== 'carrot') { say(LG('강아지는 🥕 당근만 먹어요', 'Dogs only eat 🥕 carrots'), 2.5); return; }
  needAdd(save.dog, 'food', 20); const o = G.dogW; hearts(G.dog.x, G.dog.y - 40, 4); sfx.bark(); G.dog.barkT = 0.4; if (o) { o.wagT = 0.8; sayAt(o, LG('냠냠!', 'Yum!'), 1.8); }
  fx('num', G.dog.x, G.dog.y - 50, '🍖+20'); giveDone(c);
}
if (typeof TAMA_OK !== 'undefined' && TAMA_OK) { // 옛 판 비교 시험에서는 안 붙임
const _gDown = yardDown;
yardDown = function (x, y) {
  const Y = YP(), c = Y.give;
  if (c) {
    const s = G.sheep.find(q => Math.hypot(x - q.x, y - (q.y - 14)) < 22); if (s) { giveSheep(s, c); return true; }
    if (G.dog && !G.dog.hidden && Math.hypot(x - G.dog.x, y - (G.dog.y - 18)) < 34) { giveDog(c); return true; }
    if (!(x >= GP.hit[0] && x < GP.hit[2] && y >= GP.hit[1] && y < GP.hit[3])) { say(G.sheep.length ? LG('양이나 강아지를 톡 해요 · 그만하려면 ✕', 'Tap a sheep or your dog · ✕ to stop') : LG('양들이 풀밭에 있어요 · 강아지를 톡 (🥕)', 'Sheep are out · tap your dog (🥕)'), 2.5); return true; }
  }
  if (x >= GP.hit[0] && x < GP.hit[2] && y >= GP.hit[1] && y < GP.hit[3]) { Y.give = null; openGarden(); return true; }
  return _gDown(x, y);
};
const _gGround = drawYardGround;
drawYardGround = function (cx, cy) { _gGround(cx, cy); drawYardGarden(); };
const _gDX = drawYardExtras;
drawYardExtras = function () { _gDX(); const c = YP().give; if (!c) return;
  uiBtn(VW / 2 - 118, 116, 236, 38, '', LG(cropName(c) + ' 주는 중 · ✕ 그만', 'Giving ' + cropName(c).toLowerCase() + ' · ✕ stop'), () => { YP().give = null; }, { small: true, col: '#fff8e8', name: 'give-cancel' });
  drawVeg(c, VW / 2 - 96, 150, 28); };
const _gYE = yardEnter;
yardEnter = function () { YP().give = null; _gYE(); gardenGrow(); };
}
Object.assign(window.__game, { garden, gardenGrow, openGarden, gTap, gPlant, gardenGive, GP, gReady, gThirsty });
