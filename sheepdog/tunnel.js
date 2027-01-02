// tunnel.js — 1/1 형 「직접 뼈다귀·동전 찾기」 🕳 땅굴 파기 — 뼈다귀·동전 찾기 / Dig for Treasure (마당 놀이 한 판, disc.js 와 같은 꼴)
//  · 들어가기: 마당에서 강아지 꾹 → 놀이 말풍선 「🕳 땅굴 파기」 · 또는 마당에 강아지가 판 🕳 구멍 밑에 뜨는 「🕳 땅굴 파기」 단추
//  · 마당의 옛 🕳 굴 파기(강아지가 스스로 파고 톡톡톡 메움·보물)는 그대로 둠 (yard2.js). 이건 그 옆에 직접 하는 한 판
//  · 옆에서 본 땅속. 8칸 × 9줄. 강아지는 잔디 위에서 시작 → ← → ↓ (밀기·톡·화살표 키)로 옆 흙을 팜. 깊을수록 여러 번 (1·2·3번) · 돌은 못 팜 · 판 길로는 ↑ 도 감
//  · 발 힘 🐾 36번 (시간 제한 없음 · 잃는 것 없음 · 연속 보상 없음). 다 쓰거나 다 찾으면 한 판 끝
//  · 찾으면 바로: 🦴 뼈다귀 +1 (하루 3개까지, '땅굴뼈하루') · 동전 💰+1 · 보물상자 💰+2 (둘이 합쳐 하루 4개까지, '땅굴하루') · 공 = 🎾 놀이 +8
//  · 한 판 끝 (또는 중간에 나감, 한 번이라도 팠으면): 🎾 놀이 +8~40 · 💤 기운 조금 ↓ (2~8) · 🛁 깨끗 -5 · 기록 땅굴 += 찾은 수 · save.tunnel {best, n, finds, …}
//  · 그림: img/hd/땅굴 (이음 1230 그림을 줄임 · 흙 3장은 3×3 이음매 없음 확인). 강아지는 대표 강아지(견종·털색·꾸미기·아기) 그림 그대로 — 파는 몸짓은 걷기 그림을 숙여서
'use strict';
const TN_COLS = 8, TN_ROWS = 9, TN_CELL = 44, TN_X0 = (VW - TN_COLS * TN_CELL) / 2, TN_Y0 = 168, TN_PAWS = 36, TN_COIN_DAY = 4, TN_BONE_DAY = 3;
const TN_ART = ['흙_겉', '흙_중간', '흙_깊은', '파낸자리', '작은돌', '큰바위', '뼈다귀', '동전', '보물상자', '공', '흙튀김_작은', '흙튀김_중간', '흙튀김_큰', '잔디띠'].map(n => '땅굴/' + n)
  .concat(['마당/나무_활엽', '마당/덤불', '마당/꽃1', '마당/꽃2']);
const TN_FIND = { bone: '뼈다귀', coin: '동전', chest: '보물상자', ball: '공' };
const TN = { st: 'title', grid: [], dog: { c: 3, r: -1, px: 0, py: 0, face: -1, digT: 0, digDir: null, bump: 0, happy: 0, cd: 0, t: 0 }, paws: TN_PAWS, used: 0, dugN: 0,
  found: { bone: 0, coin: 0, chest: 0, ball: 0 }, got: { bones: 0, coins: 0 }, total: 0, pops: [], parts: [], scenery: [], ptr: null, queue: null, endT: 0, allFound: false, newBest: false, rewarded: false, play: 0, upHint: false, time: 0 };
function tnRec() { let r = save.tunnel; if (!r || typeof r !== 'object') r = save.tunnel = {};
  for (const k of ['best', 'n', 'finds', 'bones', 'coins', 'chests', 'balls']) r[k] = Math.max(0, r[k] | 0); return r; }
function tnArt() { if (typeof hdImg !== 'function') return; for (const n of TN_ART) if (!IMG['hd/' + n] && !TN['req' + n]) { TN['req' + n] = 1; hdImg(n); } }
const tnRnd = (a, b) => a + Math.random() * (b - a), tnClamp = (v, a, b) => Math.max(a, Math.min(b, v));
const tnHp = r => r < 3 ? 1 : r < 6 ? 2 : 3; // 겉흙 1번 · 중간 2번 · 깊은 흙 3번
const tnSoil = r => r < 3 ? '흙_겉' : r < 6 ? '흙_중간' : '흙_깊은';
const tnCX = c => TN_X0 + c * TN_CELL + TN_CELL / 2, tnFY = r => r < 0 ? TN_Y0 - 4 : TN_Y0 + r * TN_CELL + TN_CELL - 5; // 칸 가운데 x · 발 y

// ---------- 땅 만들기 ----------
function tnMake() {
  for (let tries = 0; tries < 60; tries++) {
    const g = []; for (let r = 0; r < TN_ROWS; r++) { g.push([]); for (let c = 0; c < TN_COLS; c++) g[r].push({ k: 'soil', hp: tnHp(r), max: tnHp(r), find: null, rock: 0 }); }
    const free = (r0, r1) => { const L = []; for (let r = r0; r <= r1; r++) for (let c = 0; c < TN_COLS; c++) if (g[r][c].k === 'soil' && !g[r][c].find) L.push(g[r][c]); return L; };
    const pick = (r0, r1) => { const L = free(r0, r1); return L[Math.floor(Math.random() * L.length)]; };
    for (let i = 0; i < 9; i++) { const q = pick(1, 8); q.k = 'rock'; q.rock = Math.random() < 0.5 ? 1 : 2; }
    for (let i = 0; i < 3; i++) pick(1, 5).find = 'bone';
    for (let i = 0; i < 3; i++) pick(2, 8).find = 'coin';
    if (Math.random() < 0.3) pick(6, 8).find = 'chest';
    if (Math.random() < 0.35) pick(2, 5).find = 'ball';
    // 다 닿을 수 있나: 잔디에서 ↓ · 옆으로 ← → (위로는 못 팜)
    const seen = new Set(), Q = []; for (let c = 0; c < TN_COLS; c++) if (g[0][c].k !== 'rock') { seen.add('0,' + c); Q.push([0, c]); }
    while (Q.length) { const [r, c] = Q.shift(); for (const [dr, dc] of [[1, 0], [0, 1], [0, -1]]) { const R = r + dr, C = c + dc, id = R + ',' + C;
      if (R < TN_ROWS && C >= 0 && C < TN_COLS && !seen.has(id) && g[R][C].k !== 'rock') { seen.add(id); Q.push([R, C]); } } }
    let ok = true; for (let r = 0; r < TN_ROWS; r++) for (let c = 0; c < TN_COLS; c++) if (g[r][c].find && !seen.has(r + ',' + c)) ok = false;
    if (ok) { TN.grid = g; TN.total = g.flat().filter(q => q.find).length; return; }
  }
}
function tnScenery() {
  const S = TN.scenery = [];
  S.push({ k: '마당/나무_활엽', x: 30 + tnRnd(0, 20), y: TN_Y0 - 30, h: 104 });
  S.push({ k: '마당/덤불', x: VW - 44 + tnRnd(-10, 10), y: TN_Y0 - 30, h: 34 });
  for (let i = 0; i < 4; i++) S.push({ k: '마당/꽃' + (1 + (i % 2)), x: 90 + i * 60 + tnRnd(-14, 14), y: TN_Y0 - 22 + tnRnd(-3, 3), h: 13 });
}

// ---------- 한 판 ----------
function tnReset() {
  tnMake(); tnScenery();
  Object.assign(TN, { paws: TN_PAWS, used: 0, dugN: 0, found: { bone: 0, coin: 0, chest: 0, ball: 0 }, got: { bones: 0, coins: 0 }, pops: [], parts: [], ptr: null, queue: null, endT: 0, allFound: false, newBest: false, rewarded: false, play: 0 });
  const D = TN.dog; Object.assign(D, { c: 3, r: -1, face: -1, digT: 0, digDir: null, bump: 0, happy: 0, cd: 0 }); D.px = tnCX(D.c); D.py = tnFY(D.r);
}
function tnStart() { tnArt(); TN.st = 'play'; tnReset(); sfx.click(); }
function tnAct(dx, dy) { // 한 번 = 한 걸음 또는 한 번 파기
  const D = TN.dog; if (TN.st !== 'play' || TN.endT > 0) return false;
  if (D.cd > 0) { TN.queue = [dx, dy]; return false; }
  if (dx) D.face = dx;
  const c = D.c + dx, r = D.r + dy;
  if (c < 0 || c >= TN_COLS || r < -1 || r >= TN_ROWS || (r === -1 && dy > 0)) { D.bump = 0.25; D.cd = 0.12; return false; }
  if (r === -1) { if (D.r === -1 || dy < 0) { D.c = c; D.r = r; D.cd = 0.13; return true; } return false; } // 잔디 위 · 판 길에서 위로 나옴
  const q = TN.grid[r][c];
  if (q.k === 'dug') { D.c = c; D.r = r; D.cd = 0.13; return true; }
  if (q.k === 'rock') { D.bump = 0.35; D.cd = 0.2; sfx.tug(); TN.pops.push({ x: tnCX(c), y: tnFY(r) - 30, t: 0, txt: LG('돌은 못 파요', "Can't dig rock"), soft: true }); return false; }
  if (dy < 0) { D.bump = 0.25; D.cd = 0.15; if (!TN.upHint) { TN.upHint = true; TN.pops.push({ x: tnCX(c), y: tnFY(r) - 10, t: 0, txt: LG('위로는 못 파요 · 옆이나 아래로!', 'No digging up · go sideways or down!'), soft: true }); } return false; }
  if (TN.paws <= 0) return false;
  TN.paws--; TN.used++; q.hp--; D.digT = 0.26; D.digDir = [dx, dy]; D.cd = 0.18; sfx.pop(); VIB(8);
  for (let i = 0; i < 6; i++) TN.parts.push({ kind: 'dirt', x: tnCX(c) - dx * 14 + tnRnd(-8, 8), y: tnFY(r) - (dy ? 30 : 14), vx: (dx ? -dx : (Math.random() < 0.5 ? -1 : 1)) * tnRnd(30, 110), vy: -tnRnd(80, 170), t: 0, life: tnRnd(0.45, 0.7), s: tnRnd(2, 4), g: 420, col: Math.random() < 0.5 ? '#7a5230' : '#a57c4c' });
  TN.parts.push({ kind: 'spray', x: tnCX(c) - dx * 6, y: tnFY(r) - (dy ? TN_CELL - 8 : 4), t: 0, life: 0.36, flip: dx > 0 });
  if (q.hp <= 0) { q.k = 'dug'; TN.dugN++; D.c = c; D.r = r; if (q.find) tnFound(q, c, r); }
  if (TN.paws <= 0 && TN.endT <= 0) TN.endT = 1.1;
  return true;
}
function tnFound(q, c, r) {
  const k = q.find; q.find = null; q.gotK = k; TN.found[k]++; const D = TN.dog; D.happy = 1.0;
  let txt = '';
  if (k === 'bone') { const n = dayCount('땅굴뼈하루'); if (n.n < TN_BONE_DAY) { n.n++; save.bones = (save.bones || 0) + 1; TN.got.bones++; txt = '🦴+1'; } else txt = LG('뼈다귀!', 'Bone!'); sfx.bark(); }
  else if (k === 'coin' || k === 'chest') { const n = dayCount('땅굴하루'), add = Math.min(k === 'chest' ? 2 : 1, TN_COIN_DAY - n.n);
    if (add > 0) { n.n += add; save.coins += add; TN.got.coins += add; txt = '💰+' + add; } else txt = k === 'chest' ? LG('보물상자!', 'Treasure chest!') : LG('동전!', 'Coin!');
    if (k === 'chest') sfx.win(); else sfx.coin(); }
  else { NA(save.dog, 'play', 8); txt = LG('공! 🎾+8', 'Ball! 🎾+8'); sfx.ding(); }
  TN.pops.push({ x: tnCX(c), y: tnFY(r) - 44, t: 0, txt, big: k === 'chest', item: k });
  for (let i = 0; i < (k === 'chest' ? 16 : 9); i++) { const a = tnRnd(0, 6.28), v = tnRnd(50, 140); TN.parts.push({ kind: 'star', x: tnCX(c), y: tnFY(r) - 20, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: tnRnd(0.5, 0.9), s: tnRnd(3, 7), g: 60 }); }
  VIB(k === 'chest' ? [20, 30, 40] : 15);
  writeSave();
  if (TN.found.bone + TN.found.coin + TN.found.chest + TN.found.ball >= TN.total && TN.endT <= 0) { TN.allFound = true; TN.endT = 1.4; }
}
const tnFinds = () => TN.found.bone + TN.found.coin + TN.found.chest + TN.found.ball;
function tnReward() { // 한 판 끝 (또는 중간에 나감): 한 번만
  if (TN.rewarded || TN.used <= 0) return; TN.rewarded = true;
  const d = save.dog, r = tnRec(), f = tnFinds(); r.n++; r.finds += f; r.bones += TN.found.bone; r.coins += TN.found.coin; r.chests += TN.found.chest; r.balls += TN.found.ball;
  TN.newBest = f > r.best; if (TN.newBest) r.best = f;
  TN.play = Math.min(40, 8 + f * 5 + TN.dugN); NA(d, 'play', TN.play); NA(d, 'energy', -Math.min(8, 2 + Math.round(TN.used / 8))); NA(d, 'clean', -5);
  d.mood = Math.min(100, (d.mood || 0) + 4 + Math.min(10, f * 2)); dogPlayed(d, 0);
  if (f > 0) { bondGive(d, 2); recAdd('땅굴', f); }
  writeSave();
}
function tnOver() { TN.st = 'over'; TN.ptr = null; TN.queue = null; tnReward(); if (TN.newBest) setTimeout(() => sfx.win(), 150); sparkle(VW / 2, 250, TN.newBest ? 14 : 6); }
function tnExit() { if (TN.st === 'play') tnReward(); TN.st = 'title'; TN.ptr = null; TN.queue = null; toYard(); }
function openTunnel() { const Y = YP(); Y.menu = null; Y.throwT = 0; Y.charge = null; tnArt(); tnReset(); TN.st = 'title'; TN.pops = []; TN.parts = []; sfx.click(); openScr('tunnel'); }
function tnUpdate(dt) {
  const D = TN.dog; TN.time += dt; D.t += dt;
  for (const p of TN.parts) { p.t += dt; p.x += (p.vx || 0) * dt; p.y += (p.vy || 0) * dt; p.vy = (p.vy || 0) + (p.g || 0) * dt; } TN.parts = TN.parts.filter(p => p.t < p.life);
  for (const p of TN.pops) p.t += dt; TN.pops = TN.pops.filter(p => p.t < 1.4);
  const tx = tnCX(D.c), ty = tnFY(D.r), k = Math.min(1, dt * 16); D.px += (tx - D.px) * k; D.py += (ty - D.py) * k;
  D.digT = Math.max(0, D.digT - dt); D.bump = Math.max(0, D.bump - dt); D.happy = Math.max(0, D.happy - dt);
  if (TN.st !== 'play') return;
  D.cd = Math.max(0, D.cd - dt); if (D.cd <= 0 && TN.queue) { const q = TN.queue; TN.queue = null; tnAct(q[0], q[1]); }
  if (TN.endT > 0) { TN.endT -= dt; if (TN.endT <= 0) tnOver(); }
}

// ---------- 그리기 ----------
function tnImg(k, x, y, w, h, alpha) { const im = IMG['hd/땅굴/' + k]; if (!im) return false; const p = hdSmooth(true); if (alpha != null) ctx.globalAlpha = alpha; ctx.drawImage(im, x, y, w, h); ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = p; return true; }
function tnBg() {
  const W = VW, sky = ctx.createLinearGradient(0, 0, 0, TN_Y0); sky.addColorStop(0, '#9fd3f2'); sky.addColorStop(1, '#e4f4fb'); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, TN_Y0);
  softDot(W - 50, 104, 18, 'rgba(255,240,170,0.9)');
  ctx.fillStyle = '#b5dc9a'; ctx.beginPath(); ctx.moveTo(0, TN_Y0 - 30); for (let x = 0; x <= W + 20; x += 20) ctx.lineTo(x, TN_Y0 - 40 - Math.sin(x / 80) * 10); ctx.lineTo(W, TN_Y0); ctx.lineTo(0, TN_Y0); ctx.fill();
  for (const o of TN.scenery) if (typeof dImg === 'function') dImg(o.k, o.x, o.y, o.h);
  // 땅 (아래 남는 곳까지 깊은 흙)
  ctx.fillStyle = '#5a3520'; ctx.fillRect(0, TN_Y0, W, VH - TN_Y0);
  { const deep = IMG['hd/땅굴/흙_깊은'], yb = TN_Y0 + TN_ROWS * TN_CELL; if (deep) { const p = hdSmooth(true); for (let y = yb; y < VH; y += TN_CELL) for (let x = TN_X0 - TN_CELL; x < W; x += TN_CELL) ctx.drawImage(deep, x, y, TN_CELL + 0.5, TN_CELL + 0.5); ctx.imageSmoothingEnabled = p; }
    ctx.fillStyle = 'rgba(20,12,6,0.55)'; ctx.fillRect(0, yb, W, VH - yb); } // 아래 (단추 자리) = 더 깊은 흙, 어둡게
  const g = TN.grid, C = TN_CELL;
  for (let r = 0; r < TN_ROWS; r++) { const y = TN_Y0 + r * C, tile = IMG['hd/땅굴/' + tnSoil(r)];
    if (tile) { const p = hdSmooth(true); for (let x = TN_X0 - C; x < W; x += C) ctx.drawImage(tile, x, y, C + 0.5, C + 0.5); ctx.imageSmoothingEnabled = p; }
    else { ctx.fillStyle = ['#c98f55', '#8a5529', '#573420'][Math.floor(r / 3)]; ctx.fillRect(0, y, W, C + 0.5); } }
  // 판 길: 어두운 흙 (이웃 판 칸과 이어짐) + 파낸자리 그림을 살짝
  ctx.save(); ctx.beginPath();
  for (let r = 0; r < TN_ROWS; r++) for (let c = 0; c < TN_COLS; c++) if (g[r] && g[r][c].k === 'dug') { const x = TN_X0 + c * C, y = TN_Y0 + r * C, i = 5;
    tnRR(x + i, y + i, C - 2 * i, C - 2 * i, 12); // (rrPath 는 beginPath 를 해서 못 씀 → 길이 하나로 이어지게)
    if (c + 1 < TN_COLS && g[r][c + 1].k === 'dug') ctx.rect(x + C / 2, y + i + 3, C, C - 2 * i - 6);
    if (r + 1 < TN_ROWS && g[r + 1][c].k === 'dug') ctx.rect(x + i + 3, y + C / 2, C - 2 * i - 6, C);
    if (r === 0) ctx.rect(x + i + 3, TN_Y0 - 6, C - 2 * i - 6, C / 2 + 6); }
  ctx.fillStyle = 'rgba(46,26,12,0.74)'; ctx.fill('nonzero'); ctx.clip();
  for (let r = 0; r < TN_ROWS; r++) for (let c = 0; c < TN_COLS; c++) if (g[r] && g[r][c].k === 'dug') tnImg('파낸자리', TN_X0 + c * C - 4, TN_Y0 + r * C - 4, C + 8, C + 8, 0.45);
  const sh = ctx.createLinearGradient(0, TN_Y0, 0, TN_Y0 + TN_ROWS * C); sh.addColorStop(0, 'rgba(255,220,160,0.10)'); sh.addColorStop(1, 'rgba(0,0,0,0.18)'); ctx.fillStyle = sh; ctx.fillRect(0, TN_Y0 - 10, VW, TN_ROWS * C + 20);
  ctx.restore();
  // 돌 · 반쯤 판 흙 (금 = 모양으로) · 냄새 반짝 (강아지 옆 칸에 뭔가 있으면)
  const D = TN.dog;
  for (let r = 0; r < TN_ROWS; r++) for (let c = 0; c < TN_COLS; c++) { const q = g[r] && g[r][c]; if (!q) continue; const x = TN_X0 + c * C, y = TN_Y0 + r * C;
    if (q.k === 'rock') { if (!tnImg(q.rock === 2 ? '큰바위' : '작은돌', x + 1, y + 1, C - 2, C - 2)) { ctx.fillStyle = '#8d96a0'; ctx.beginPath(); ctx.ellipse(x + C / 2, y + C / 2 + 3, C / 2 - 4, C / 2 - 9, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#3d444c'; ctx.lineWidth = 3; ctx.stroke(); } }
    else if (q.k === 'soil' && q.hp < q.max) { ctx.strokeStyle = 'rgba(40,22,10,0.75)'; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.beginPath();
      const n = q.max - q.hp; for (let i = 0; i < n; i++) { const cx = x + C / 2 + (i - (n - 1) / 2) * 10; ctx.moveTo(cx - 6, y + 10); ctx.lineTo(cx + 1, y + 20); ctx.lineTo(cx - 4, y + 27); ctx.lineTo(cx + 5, y + 35); } ctx.stroke();
      ctx.fillStyle = 'rgba(40,22,10,0.22)'; ctx.fillRect(x + 2, y + 2, C - 4, C - 4); }
    if (q.k === 'soil' && q.find && TN.st === 'play' && Math.abs(c - D.c) + Math.abs(r - D.r) === 1) { const a = 0.55 + 0.45 * Math.sin(TN.time * 6 + c);
      ctx.globalAlpha = a; ctx.fillStyle = '#fff3a8'; tnStar(x + C * 0.72, y + C * 0.3, 7); ctx.fillStyle = '#fff'; tnStar(x + C * 0.72, y + C * 0.3, 3); tnStar(x + C * 0.3, y + C * 0.66, 3.5); ctx.globalAlpha = 1; } }
  // 잔디 띠 (아래 끝은 그림에서 흐리게 만들어 둠)
  const gs = IMG['hd/땅굴/잔디띠'];
  if (gs) { const h = 54, w = gs.width * h / gs.height, p = hdSmooth(true); for (let x = 0; x < W; x += w - 1) ctx.drawImage(gs, x, TN_Y0 - 40, w, h); ctx.imageSmoothingEnabled = p; }
  else { ctx.fillStyle = '#7cc25a'; ctx.fillRect(0, TN_Y0 - 14, W, 16); }
  // 잔디에 뚫린 입구 (0줄을 판 곳)
  for (let c = 0; c < TN_COLS; c++) if (g[0] && g[0][c].k === 'dug') { ctx.fillStyle = 'rgba(38,20,8,0.88)'; ctx.beginPath(); ctx.ellipse(tnCX(c), TN_Y0 - 1, 15, 7, 0, 0, 7); ctx.fill(); }
}
function tnRR(x, y, w, h, r) { ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function tnStar(x, y, s) { ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? s * 0.38 : s; ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } ctx.closePath(); ctx.fill(); }
function tnDrawDog() {
  const D = TN.dog, d = save.dog, moving = Math.hypot(D.px - tnCX(D.c), D.py - tnFY(D.r)) > 2;
  let row, fi, tilt = 0, bob = 0;
  if (D.digT > 0) { row = DOG_ROWS.walk[0]; fi = Math.floor(D.t * 14) % 2 ? 0 : 2; const dn = D.digDir && D.digDir[1] > 0; tilt = (dn ? 0.42 : 0.14) * (D.face > 0 ? 1 : -1); bob = Math.abs(Math.sin(D.t * 28)) * 2; }
  else if (D.happy > 0) { row = DOG_ROWS.bark[0]; fi = Math.floor(D.t * 6) % 2; bob = Math.abs(Math.sin(D.t * 12)) * 3; }
  else if (moving) { row = DOG_ROWS.walk[0]; fi = Math.floor(D.t * 10) % 4; }
  else if (TN.st === 'over' || (TN.st === 'play' && TN.paws <= 0)) { row = DOG_ROWS.sit[0]; fi = 0; }
  else { row = DOG_ROWS.idle[0]; fi = Math.floor(D.t * 1.6) % 2; }
  const shake = D.bump > 0 ? Math.sin(D.bump * 60) * 2 : 0, x = D.px + shake, y = D.py - bob;
  ctx.fillStyle = 'rgba(20,10,4,0.28)'; ctx.beginPath(); ctx.ellipse(D.px, D.py + 1, 16, 4, 0, 0, 7); ctx.fill();
  ctx.save(); ctx.translate(x, y); if (tilt) ctx.rotate(tilt);
  try { drawDogAt(d, row, fi, 0, 0, 0.95, D.face > 0); } catch (e) {}
  ctx.restore();
}
function tnDrawParts() {
  for (const p of TN.parts) { const a = tnClamp(1 - p.t / p.life, 0, 1); ctx.globalAlpha = a;
    if (p.kind === 'dirt') softDot(p.x, p.y, p.s, p.col);
    else if (p.kind === 'star') { ctx.fillStyle = '#fff3a8'; tnStar(p.x, p.y, p.s); ctx.fillStyle = '#fff'; tnStar(p.x, p.y, p.s * 0.45); }
    else if (p.kind === 'spray') { const u = p.t / p.life, k = u < 0.33 ? '흙튀김_작은' : u < 0.66 ? '흙튀김_중간' : '흙튀김_큰', im = IMG['hd/땅굴/' + k];
      if (im) { const w = 30 + u * 22, h = w * im.height / im.width, pr = hdSmooth(true); ctx.save(); ctx.translate(p.x, p.y); if (p.flip) ctx.scale(-1, 1); ctx.drawImage(im, -w / 2, -h, w, h); ctx.restore(); ctx.imageSmoothingEnabled = pr; } } }
  ctx.globalAlpha = 1;
}
function tnItemIcon(k, x, y, s) { if (!tnImg(TN_FIND[k], x - s / 2, y - s / 2, s, s)) ltxt({ bone: '🦴', coin: '💰', chest: '🎁', ball: '🎾' }[k], x, y - s / 2, s * 0.8, '#000', 'center'); }
function tnHud() {
  const y = 42; rrFill(8, y, VW - 16, 62, 14, 'rgba(255,253,240,0.86)');
  ltxt('🐾', 16, y + 7, 16, '#000'); ltxt(LG('발 힘 ', 'Paws ') + TN.paws, 40, y + 8, 14, '#3a2a1e');
  const bw = 100, bx = 40; rrFill(bx, y + 29, bw, 10, 5, '#7a5a40'); const fw = (bw - 2) * TN.paws / TN_PAWS; if (fw > 1) rrFill(bx + 1, y + 30, Math.max(6, fw), 8, 4, '#ffb84a');
  const ks = ['bone', 'coin', 'chest', 'ball']; let x = 160;
  for (const k of ks) { if ((k === 'chest' || k === 'ball') && !TN.found[k]) continue; tnItemIcon(k, x + 12, y + 22, 26); ltxt('×' + TN.found[k], x + 26, y + 14, 14, '#3a2a1e'); x += 48; }
  ltxt(LG('찾음 ', 'Found ') + tnFinds() + '/' + TN.total, VW - 20, y + 42, 12, '#2f4a22', 'right');
  for (const p of TN.pops) { const a = p.t > 0.9 ? 1 - (p.t - 0.9) / 0.5 : 1, e = Math.min(1, p.t / 0.18), py = p.y - p.t * 26; ctx.globalAlpha = tnClamp(a, 0, 1);
    if (p.item) tnItemIcon(p.item, tnClamp(p.x, 40, VW - 40), py + 10 - Math.min(1, p.t * 3) * 14, 34 * (0.6 + 0.4 * e));
    if (typeof dTxt === 'function') dTxt(p.txt, tnClamp(p.x, 90, VW - 90), py - (p.item ? 20 : 0), (p.big ? 22 : p.soft ? 14 : 18) * (0.7 + 0.3 * e), p.soft ? '#6a6a80' : p.big ? '#c26a00' : '#2f6cad');
    else ltxt(p.txt, p.x, py, 14, '#fff', 'center'); }
  ctx.globalAlpha = 1;
}
function tnPad() {
  const on = TN.st === 'play' && TN.endT <= 0, o = { small: true, col: '#f0d8a8' }, D = TN.dog;
  const upOk = D.r >= 0 && (D.r === 0 || TN.grid[D.r - 1][D.c].k === 'dug');
  uiBtn(VW / 2 - 40, 576, 80, 44, '↑', '', () => tnAct(0, -1), Object.assign({}, o, { name: 'tunnel-up', off: !on || !upOk, offFn: () => {} }));
  uiBtn(18, 626, 100, 58, '←', '', () => tnAct(-1, 0), Object.assign({}, o, { name: 'tunnel-left', off: !on, offFn: () => {} }));
  uiBtn(VW / 2 - 50, 626, 100, 58, '↓', '', () => tnAct(0, 1), Object.assign({}, o, { name: 'tunnel-down', off: !on, offFn: () => {} }));
  uiBtn(VW - 118, 626, 100, 58, '→', '', () => tnAct(1, 0), Object.assign({}, o, { name: 'tunnel-right', off: !on, offFn: () => {} }));
  if (TN.used < 3) ltxt(LG('밀거나 톡 · 화살표로 파요', 'Swipe, tap or use arrows to dig'), VW / 2, 697, 12, '#fff8e8', 'center');
}
SCR.tunnel = {
  update(dt) { tnUpdate(dt); },
  draw() {
    tnBg(); tnDrawDog(); tnDrawParts(); topBar();
    if (TN.st === 'play') { tnHud(); tnPad(); }
    if (TN.st === 'title') { const r = tnRec();
      box(30, 110, VW - 60, 318, 'rgba(255,253,245,0.96)');
      ltxt(LG('🕳 땅굴 파기', '🕳 Dig for Treasure'), VW / 2, 126, 22, '#3a2a1e', 'center');
      ltxt(LG('뼈다귀·동전 찾기', 'Find bones and coins'), VW / 2, 156, 14, '#6b5040', 'center');
      ltxt(dogLabel(save.dog) + LG('랑 같이 파요', ' digs with you'), VW / 2, 176, 13, '#6b5040', 'center');
      [LG('• ← → ↓ 로 밀거나 톡 하면 흙을 파요', '• Swipe or tap ← → ↓ to dig'), LG('• 깊은 흙은 여러 번 · 돌은 못 파요', '• Deep soil takes more digs · rocks stop you'), LG('• 반짝이면 옆 칸에 뭔가 있어요', '• Sparkles mean something is next door'), LG('• 발 힘 🐾 ' + TN_PAWS + '번 · 급할 것 없어요', '• ' + TN_PAWS + ' paw digs 🐾 · no hurry')]
        .forEach((s, i) => ltxt(s, 46, 204 + i * 22, 13, '#3a2a1e'));
      ['bone', 'coin', 'chest', 'ball'].forEach((k, i) => tnItemIcon(k, VW / 2 + (i - 1.5) * 52, 312, 36));
      ltxt(LG('최고 ', 'Best ') + r.best + LG('개 · 모두 ', ' · total ') + r.finds + LG('개', ''), VW / 2, 338, 13, '#3a2a1e', 'center');
      ltxt(LG('🦴 하루 3개 · 💰 하루 4개까지 · 🎾 놀이가 차요', '🦴 3 a day · 💰 4 a day · fills 🎾 play'), VW / 2, 358, 11, '#6b5040', 'center');
      uiBtn(VW / 2 - 90, 378, 180, 44, '🕳', LG('시작', 'Start'), tnStart, { name: 'tunnel-start' }); }
    if (TN.st === 'over') { const r = tnRec(), f = tnFinds();
      box(30, 110, VW - 60, 300, 'rgba(255,253,245,0.96)');
      ltxt(TN.allFound ? LG('다 찾았어요!', 'Found them all!') : LG('잘 팠어요!', 'Nice digging!'), VW / 2, 124, 18, '#3a2a1e', 'center');
      ltxt(String(f), VW / 2, 150, 40, '#3a2a1e', 'center');
      let x = VW / 2 - 100; for (const k of ['bone', 'coin', 'chest', 'ball']) { tnItemIcon(k, x + 14, 216, 28); ltxt('×' + TN.found[k], x + 30, 208, 14, '#3a2a1e'); x += 52; }
      ltxt(TN.newBest ? LG('✨ 새 최고 기록!', '✨ New best!') : LG('최고 ', 'Best ') + r.best, VW / 2, 240, 15, TN.newBest ? '#b26a00' : '#3a2a1e', 'center');
      const g = []; if (TN.got.bones) g.push('🦴+' + TN.got.bones); if (TN.got.coins) g.push('💰+' + TN.got.coins); g.push(LG('🎾 놀이 +', '🎾 Play +') + TN.play);
      ltxt(g.join('   '), VW / 2, 266, 14, '#3a2a1e', 'center');
      if ((TN.found.bone > TN.got.bones) || (TN.found.coin + TN.found.chest * 2 > TN.got.coins)) ltxt(LG('오늘 받을 건 다 받았어요 · 파기는 계속 돼요', 'Done for today · dig as much as you like'), VW / 2, 288, 11, '#6b5040', 'center');
      uiBtn(VW / 2 - 90, 322, 180, 52, '🕳', LG('한 번 더', 'Dig again'), tnStart, { name: 'tunnel-again' }); }
    backBtn(tnExit);
  },
};
// ---------- 누르기: 밀기 = 그 방향 · 톡 = 강아지에서 누른 곳 쪽 (단추 위는 게임이 먼저 봄) ----------
const tnOn = () => G.mode === 'scr' && G.scr === 'tunnel' && !G.locked;
const tnOnUI = (x, y) => G.ui.some(b => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h + 3);
window.addEventListener('pointerdown', e => { if (!tnOn() || TN.st !== 'play') return; const [x, y] = toLogical(e); if (tnOnUI(x, y)) return; TN.ptr = { id: e.pointerId, x0: x, y0: y }; });
window.addEventListener('pointerup', e => {
  const p = TN.ptr; if (!p || p.id !== e.pointerId) return; TN.ptr = null; if (!tnOn() || TN.st !== 'play') return;
  const [x, y] = toLogical(e), dx = x - p.x0, dy = y - p.y0;
  if (Math.hypot(dx, dy) > 22) { if (Math.abs(dx) > Math.abs(dy)) tnAct(dx > 0 ? 1 : -1, 0); else tnAct(0, dy > 0 ? 1 : -1); return; } // 밀기
  if (y < TN_Y0 - 60 || y > TN_Y0 + TN_ROWS * TN_CELL + 4) return; // 톡: 땅·잔디 위에서만
  const D = TN.dog, ex = x - D.px, ey = y - (D.py - TN_CELL / 2);
  if (Math.abs(ex) < TN_CELL / 2 && Math.abs(ey) < TN_CELL / 2) return;
  if (Math.abs(ex) > Math.abs(ey)) tnAct(ex > 0 ? 1 : -1, 0); else tnAct(0, ey > 0 ? 1 : -1);
});
window.addEventListener('pointercancel', () => { TN.ptr = null; });
window.addEventListener('keydown', e => {
  if (!tnOn()) return; const k = e.key;
  if (k === 'Escape') { tnExit(); e.preventDefault(); return; }
  const M = { ArrowLeft: [-1, 0], a: [-1, 0], A: [-1, 0], ArrowRight: [1, 0], d: [1, 0], D: [1, 0], ArrowDown: [0, 1], s: [0, 1], S: [0, 1], ArrowUp: [0, -1], w: [0, -1], W: [0, -1] }[k];
  if (M) { if (TN.st === 'play') tnAct(M[0], M[1]); e.preventDefault(); return; }
  if ((k === ' ' || k === 'Enter') && !e.repeat && TN.st !== 'play') { tnStart(); e.preventDefault(); }
});
// 안드로이드 뒤로: disc.js 의 backButton 이 tnOn() 도 봄 (듣는 곳 하나 = 두 번 안 감)

// 시험용 (봇·사진)
Object.assign(window.__game, { openTunnel, tnStart, tnExit, tnAct, tnRec, TN, tunnelBot: () => ({ state: TN.st, paws: TN.paws, used: TN.used, dug: TN.dugN, total: TN.total, finds: tnFinds(), found: Object.assign({}, TN.found), got: Object.assign({}, TN.got), endT: TN.endT,
  dog: { c: TN.dog.c, r: TN.dog.r, cd: TN.dog.cd }, cols: TN_COLS, rows: TN_ROWS, cell: TN_CELL, x0: TN_X0, y0: TN_Y0,
  grid: TN.grid.map(R => R.map(q => q.k === 'rock' ? 'R' : q.k === 'dug' ? '.' : q.find ? { bone: 'b', coin: 'c', chest: 'T', ball: 'o' }[q.find] : String(q.hp))) }) });
