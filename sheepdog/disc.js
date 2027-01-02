// disc.js — 1/1 형 「원반 게임은 양몰이에 넣는 게 좋겠다」 🥏 원반 받기 (~/원반받기 한 화면 놀이를 마당 놀이로 옮김)
//  · 들어가기: 마당에서 강아지 꾹 → 놀이 말풍선 「🥏 원반 놀이」 · 또는 ⚾ 단추로 🥏 원반을 든 동안 뜨는 「🥏 원반 놀이」 단추
//  · 마당의 옛 🥏 원반(던지면 달려가 받음)은 그대로 둠 (yard2.js). 이건 그 옆에 크게 하는 한 판 놀이
//  · 대표 강아지(save.dog: 견종·털색·꾸미기·아기 크기)를 hd 그림으로. 그림은 img/hd 마당 그림 · 소리는 sfx (🔊/효과음 끄기 그대로) · 글은 LG (한/영)
//  · 원반 3개 놓치면 한 판 끝. 잃는 것 없음 · 연속 보상 없음 · 놓칠까 봐 X
//  · 한 판 끝 (1번 이상 받음) = 💰+1, 하루 3번까지 (dayCount '원반놀이하루') · 🎾 놀이 +10~40 · 기록 원반 += 받은 수 · 최고 점수 save.disc.best
'use strict';
const DISC_GAME_COIN_DAY = 3, DISC_G = 540, DISC_JH = 150, DISC_GRAV = 1500, DISC_JV = Math.sqrt(2 * DISC_GRAV * DISC_JH);
const DISC_ART = ['마당/나무_활엽', '마당/나무_침엽', '마당/덤불', '마당/꽃1', '마당/꽃2', '마당/꽃3', '마당/울타리_조각', '바닥/풀_짧은', '마당/원반', '대회/대회농부_서있기', '대회/대회농부_손뼉', '대회/관중_아이'];
const DC = { st: 'title', phase: 'wait', phaseT: 0, time: 0, score: 0, catches: 0, perfects: 0, misses: 0, throws: 0, lastMissed: false, newBest: false, coin: 0, play: 0,
  dog: { x: 200, y: 0, vy: 0, face: -1, tx: null, run: false, happy: 0, sad: 0, jumpBuf: 0, t: 0 }, disc: null, thrower: 'L', parts: [], pops: [],
  wind: { v: 0, now: 0 }, keys: { l: false, r: false }, ptr: new Map(), scenery: [], clouds: [], log: [] };
function discRec() { let r = save.disc; if (!r || typeof r !== 'object') r = save.disc = {}; r.best = Math.max(0, r.best | 0); r.n = Math.max(0, r.n | 0); return r; }
const dRnd = (a, b) => a + Math.random() * (b - a), dClamp = (v, a, b) => Math.max(a, Math.min(b, v)), dLerp = (a, b, t) => a + (b - a) * t;
function discArt() { if (typeof hdImg !== 'function') return; for (const n of DISC_ART) if (!IMG['hd/' + n] && !DC['req' + n]) { DC['req' + n] = 1; hdImg(n); } }
function discScenery() {
  const S = DC.scenery = [], W = VW, G = DISC_G;
  for (let i = 0; i < 2; i++) S.push({ k: i % 2 ? '마당/나무_침엽' : '마당/나무_활엽', x: (i + 0.5) * W / 2 + dRnd(-20, 20), y: G - 46, h: dRnd(110, 150), z: 0 });
  for (let i = 0; i < 3; i++) S.push({ k: '마당/덤불', x: dRnd(0, W), y: G - 38, h: dRnd(28, 40), z: 1 });
  for (let i = 0; i < 18; i++) S.push({ k: '마당/꽃' + (1 + (i % 3)), x: dRnd(0, W), y: dRnd(G + 20, 700), h: dRnd(12, 17), z: 2 });
  S.sort((a, b) => a.z - b.z || a.y - b.y);
  if (!DC.clouds.length) for (let i = 0; i < 5; i++) DC.clouds.push({ x: dRnd(0, 1), y: dRnd(0.12, 0.45), s: dRnd(0.7, 1.3), v: dRnd(0.004, 0.01) });
}
function dImg(k, x, by, h, flip, alpha) { const im = IMG['hd/' + k]; if (!im) return false; const w = im.width * h / im.height, p = hdSmooth(true);
  ctx.save(); ctx.globalAlpha = alpha == null ? 1 : alpha; ctx.translate(x, by); if (flip) ctx.scale(-1, 1); ctx.drawImage(im, -w / 2, -h, w, h); ctx.restore(); ctx.imageSmoothingEnabled = p; return true; }

// ---------- 강아지 (대표 강아지 hd 그림 · 없으면 옛 픽셀) ----------
function discDogHd() { const d = save.dog; return typeof hdDogOf === 'function' ? hdDogOf(d) : null; }
function discDogS(o) { return HD.J.dog[o.b].sc * 0.95 * (o.pup ? HD_PUP : 1); } // 그림 1px → 게임 px (원반받기 와 같은 크기)
function discMouth() {
  const D = DC.dog, o = discDogHd();
  if (!o) { const FS = dogFSOf(save.dog), k = 2; return { x: D.x + (D.face < 0 ? -1 : 1) * FS * k * 0.3, y: DISC_G - D.y - FS * k * 0.55 }; }
  const e = HD.J.dog[o.b].fr['가만1'], s = discDogS(o), mx = (e.hx - 0.22 * e.hw - e.w / 2) * s, my = (e.f - (e.hy + 0.72 * e.hw)) * s;
  return { x: D.x + (D.face < 0 ? mx : -mx), y: DISC_G - D.y - my };
}
function drawDiscDog() {
  const D = DC.dog, d = save.dog; let f, row, fi;
  if (D.y > 0) { f = D.vy > 0 ? '달리기1_펴기' : '달리기3_펴기'; row = 2; fi = D.vy > 0 ? 0 : 2; }
  else if (D.happy > 0) { fi = Math.floor(D.t * 6) % 2; f = fi ? '짖기1' : '짖기2'; row = 5; }
  else if (D.sad > 0) { f = '앉기1'; row = 4; fi = 0; }
  else if (D.run) { fi = Math.floor(D.t * 11) % 4; f = ['달리기1_펴기', '달리기2_모으기', '달리기3_펴기', '달리기4_모으기'][fi]; row = 2; }
  else { fi = Math.floor(D.t * 1.6) % 2; f = fi ? '가만2' : '가만1'; row = 0; }
  const sh = dClamp(1 - D.y / 260, 0.35, 1);
  ctx.fillStyle = 'rgba(40,70,30,' + (0.22 * sh) + ')'; ctx.beginPath(); ctx.ellipse(D.x, DISC_G + 2, 34 * sh, 7 * sh, 0, 0, Math.PI * 2); ctx.fill();
  const bob = D.happy > 0 ? Math.abs(Math.sin(D.t * 12)) * 3 : 0, fy = DISC_G - D.y - bob + 3, flip = D.face > 0, o = discDogHd();
  ctx.save(); ctx.translate(D.x, fy); if (D.y > 0) ctx.rotate((D.vy > 0 ? -0.12 : 0.1) * (flip ? -1 : 1));
  if (!(o && hdDrawDog(d, f, 0, 0, discDogS(o) / hdDogScale(o.b) / (o.pup ? HD_PUP : 1), flip))) drawDogAt(d, row, fi, 0, 0, 2, flip);
  ctx.restore();
}

// ---------- 한 판 ----------
const discSpeed = () => 250 * (0.8 + VW / 1800);
const discThrowerX = side => side === 'L' ? 34 : VW - 30;
function discReset() {
  Object.assign(DC, { score: 0, catches: 0, perfects: 0, misses: 0, throws: 0, lastMissed: false, newBest: false, coin: 0, play: 0, disc: null, parts: [], pops: [], thrower: 'L', log: [] });
  Object.assign(DC.dog, { x: VW * 0.55, y: 0, vy: 0, tx: null, happy: 0, sad: 0, face: -1, jumpBuf: 0 }); DC.wind.v = 0; DC.ptr.clear(); DC.keys.l = DC.keys.r = false;
  discPhase('wait');
}
function discPhase(p) { DC.phase = p; DC.phaseT = 0; if (p === 'wait') discPrep(); }
function discPrep() { const n = DC.catches; DC.thrower = n >= 14 && Math.random() < 0.4 ? 'R' : 'L'; DC.wind.v = n >= 10 ? dRnd(-1, 1) * Math.min(1, (n - 10) / 14) : 0; if (Math.abs(DC.wind.v) < 0.15) DC.wind.v = 0; }
function discLaunch() { // 난이도: 받은 수(n) 로 천천히 — 속도 · 흔들림 · 바람 · 반대편 던지기 (원반받기 그대로)
  const n = DC.catches, dir = DC.thrower === 'L' ? 1 : -1, W = VW, G = DISC_G, D = DC.dog, wk = 0.8 + W / 1800;
  const x0 = discThrowerX(DC.thrower) + dir * 14, x1 = dir > 0 ? W + 70 : -70;
  const T = (3.5 - Math.min(1.25, n * 0.042)) * wk * (DC.lastMissed ? 1.12 : 1), c = 0.32;
  const pOf = u => u + c * Math.sin(2 * Math.PI * u) / (2 * Math.PI);
  const uOf = p => { let a = 0, b = 1; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (pOf(m) < p) a = m; else b = m; } return (a + b) / 2; };
  let r = dRnd(0.35, 0.78), dipX = dClamp(dLerp(x0, x1, r), 50, W - 50);
  for (let i = 0; i < 3; i++) { r = (dipX - x0) / (x1 - x0); const tDip = T * uOf(r), reach = Math.max(50, discSpeed() * (tDip - 0.75) * 0.8);
    if (Math.abs(dipX - D.x) > reach) dipX = D.x + Math.sign(dipX - D.x) * reach; dipX = dClamp(dipX, 50, W - 50); }
  r = dClamp((dipX - x0) / (x1 - x0), 0.2, 0.85);
  const stand = G - discMouth().y - D.y, lo = n < 4 ? 0.72 : 0.74, hi = n < 4 ? 0.9 : 1.02;
  DC.disc = { x0, x1, dir, T, u: 0, pOf, pd: r, h0: 105, hd: stand + DISC_JH * dRnd(lo, hi), he: stand + DISC_JH + dRnd(90, 140), hp: stand + DISC_JH + dRnd(45, 85),
    wob: n >= 5 ? Math.min(20, (n - 5) * 1.8) : 0, wf: dRnd(1.5, 2.5), wp: dRnd(0, 6.28), wind: DC.wind.v * W * 0.16, x: x0, h: 105, spin: 0, caught: false, px: x0, ph: 105 };
  DC.throws++; sfx.click();
}
function discPos(d, u) {
  const p = d.pOf(u), pa = d.pd * 0.42; let h;
  if (p < pa) h = d.h0 + (d.hp - d.h0) * Math.sin(Math.PI / 2 * p / pa);
  else if (p < d.pd) h = d.hd + (d.hp - d.hd) * (1 + Math.cos(Math.PI * (p - pa) / (d.pd - pa))) / 2;
  else { const q = (p - d.pd) / (1 - d.pd); h = d.hd + (d.he - d.hd) * q * q; }
  h += d.wob * Math.sin(2 * Math.PI * d.wf * p + d.wp) * Math.sin(Math.PI * p);
  return { x: dLerp(d.x0, d.x1, p) + d.wind * u * u, h };
}
function discJump() {
  const D = DC.dog; if (DC.st !== 'play') return;
  if (D.y <= 0.01 && D.vy === 0 && D.happy <= 0.25) { D.vy = DISC_JV; D.jumpBuf = 0; } else D.jumpBuf = 0.12;
}
function discUpdate(dt) {
  const D = DC.dog, W = VW, G = DISC_G; DC.time += dt; DC.wind.now = dLerp(DC.wind.now, DC.wind.v, dt * 2);
  for (const p of DC.parts) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.g || 0) * dt; } DC.parts = DC.parts.filter(p => p.t < p.life);
  for (const p of DC.pops) p.t += dt; DC.pops = DC.pops.filter(p => p.t < 1.2);
  if (DC.wind.now && Math.random() < Math.abs(DC.wind.now) * dt * 6)
    DC.parts.push({ kind: 'leaf', x: DC.wind.now > 0 ? -10 : W + 10, y: dRnd(G * 0.3, G - 20), vx: DC.wind.now * dRnd(90, 150), vy: dRnd(-10, 10), t: 0, life: W / 90 + 2, r: dRnd(0, 6) });
  D.t += dt; if (DC.st !== 'play') return;
  DC.phaseT += dt;
  // 꾹 누르고 있으면 (0.2초) 그쪽으로 달림
  for (const p of DC.ptr.values()) { if (!p.second && !p.drag && performance.now() - p.t0 > 200) p.drag = true; if (p.drag && !p.second) D.tx = p.wx; }
  let mv = 0; const sp = discSpeed();
  if (DC.keys.l || DC.keys.r) { mv = (DC.keys.r ? 1 : 0) - (DC.keys.l ? 1 : 0); D.tx = null; }
  else if (D.tx != null) { const d = D.tx - D.x; if (Math.abs(d) < 4) D.tx = null; else mv = Math.sign(d) * Math.min(1, Math.abs(d) / 24); }
  if (D.happy > 0.25) mv = 0;
  D.x = dClamp(D.x + mv * sp * (D.y > 0 ? 0.85 : 1) * dt, 40, W - 40);
  D.run = Math.abs(mv) > 0.05 && D.y <= 0;
  if (Math.abs(mv) > 0.05) D.face = mv > 0 ? 1 : -1; else if (DC.disc && !DC.disc.caught && D.y <= 0) D.face = DC.disc.x > D.x ? 1 : -1;
  if (D.y > 0 || D.vy > 0) {
    D.vy -= DISC_GRAV * dt; D.y += D.vy * dt;
    if (D.y <= 0) { D.y = 0; D.vy = 0; for (let i = 0; i < 5; i++) DC.parts.push({ kind: 'dust', x: D.x + dRnd(-18, 18), y: G - 2, vx: dRnd(-30, 30), vy: dRnd(-30, -8), t: 0, life: 0.45 });
      if (D.jumpBuf > 0) { D.jumpBuf = 0; if (!D.happy) discJump(); } }
  }
  D.jumpBuf = Math.max(0, D.jumpBuf - dt); D.happy = Math.max(0, D.happy - dt); D.sad = Math.max(0, D.sad - dt);
  if (DC.phase === 'wait') { if (DC.phaseT > (DC.throws ? 0.85 : 1.2)) { discLaunch(); discPhase('fly'); } return; }
  const c = DC.disc;
  if (DC.phase === 'fly' && c) {
    c.u += dt / c.T; c.spin += dt * 14; c.px = c.x; c.ph = c.h;
    const p = discPos(c, c.u); c.x = p.x; c.h = p.h;
    const m = discMouth(), dx = c.x - m.x, dy = (G - c.h) - m.y, R = DC.catches < 6 ? 36 : 31;
    if (dx * dx + dy * dy < R * R) { discCatchIt(); return; }
    if (c.u >= 1 || c.x < -60 || c.x > W + 60) { discMissIt(); return; }
  }
  if (DC.phase === 'caught' && DC.phaseT > 1.25) { DC.disc = null; discPhase('wait'); }
  if (DC.phase === 'missed' && DC.phaseT > (DC.misses >= 3 ? 1.3 : 0.7)) { DC.disc = null; if (DC.misses >= 3) discOver(); else discPhase('wait'); }
}
function discCatchIt() {
  const D = DC.dog, c = DC.disc, perfect = Math.abs(D.vy) < DISC_JV * 0.42; // 점프 꼭대기 근처
  c.caught = true; DC.catches++; DC.lastMissed = false; const gain = perfect ? 3 : 1; DC.score += gain; if (perfect) DC.perfects++;
  DC.log.push({ perfect, y: Math.round(D.y), vy: Math.round(D.vy) });
  const m = discMouth(); sfx.bark(); if (perfect) setTimeout(() => { if (typeof playBuf === 'function') playBuf('반짝', 0.55) || sfx.ding(); }, 90);
  for (let i = 0; i < (perfect ? 16 : 8); i++) { const a = dRnd(0, 6.28), v = dRnd(60, perfect ? 190 : 120);
    DC.parts.push({ kind: 'star', x: m.x, y: m.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: dRnd(0.5, 0.9), s: dRnd(4, perfect ? 9 : 6), g: 80 }); }
  for (let i = 0; i < 3; i++) DC.parts.push({ kind: 'heart', x: m.x + dRnd(-14, 14), y: m.y - 10, vx: dRnd(-12, 12), vy: dRnd(-70, -45), t: 0, life: 1.1, s: dRnd(6, 9) });
  DC.pops.push({ x: m.x, y: m.y - 38, t: 0, txt: perfect ? LG('완벽해요!', 'Perfect!') + ' +' + gain : LG('잡았다!', 'Got it!') + ' +1', big: perfect });
  VIB(perfect ? [20, 30, 40] : 15); D.happy = 1.2; discPhase('caught');
}
function discMissIt() {
  DC.misses++; DC.lastMissed = true; sfx.pop();
  DC.pops.push({ x: dClamp(DC.disc.x, 60, VW - 60), y: DISC_G - 180, t: 0, txt: LG('아깝다~', 'So close~'), soft: true });
  DC.dog.sad = 0.8; discPhase('missed');
}
function discReward() { // 한 판 끝 (또는 중간에 나감): 작은 보상 한 번
  const d = save.dog, r = discRec(); r.n++; DC.newBest = DC.score > r.best && DC.score > 0; if (DC.newBest) r.best = DC.score;
  if (DC.catches > 0) { const c = dayCount('원반놀이하루'); if (c.n < DISC_GAME_COIN_DAY) { c.n++; save.coins += 1; DC.coin = 1; } else DC.coin = 0; }
  DC.play = Math.min(40, 10 + DC.catches * 4); NA(d, 'play', DC.play); NA(d, 'energy', -Math.min(12, 2 + DC.catches));
  d.mood = Math.min(100, (d.mood || 0) + 5 + Math.min(10, DC.catches)); dogPlayed(d, 0);
  if (DC.catches > 0) { bondGive(d, 2); recAdd('원반', DC.catches); }
  writeSave();
}
function discOver() {
  DC.st = 'over'; DC.ptr.clear(); discReward();
  if (DC.newBest) setTimeout(() => sfx.win(), 150); else sfx.lose();
  sparkle(VW / 2, 250, DC.newBest ? 14 : 6);
}
function discStart() { discArt(); if (!DC.scenery.length) discScenery(); DC.st = 'play'; discReset(); }
function discExit() { if (DC.st === 'play' && DC.catches > 0) discReward(); DC.st = 'title'; DC.disc = null; DC.ptr.clear(); DC.keys.l = DC.keys.r = false; toYard(); }
function openDisc() { const Y = YP(); Y.menu = null; Y.throwT = 0; Y.charge = null; discArt(); discScenery(); DC.st = 'title'; DC.disc = null; DC.parts = []; DC.pops = []; DC.dog.x = VW * 0.55; DC.dog.y = 0; DC.dog.vy = 0; sfx.click(); openScr('disc'); }

// ---------- 그리기 ----------
function discBg(dt) {
  const W = VW, G = DISC_G, sky = ctx.createLinearGradient(0, 0, 0, G);
  sky.addColorStop(0, '#9fd3f2'); sky.addColorStop(1, '#e4f4fb'); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, G + 2);
  softDot(W - 60, 110, 26, 'rgba(255,240,170,0.9)');
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (const c of DC.clouds) { c.x += c.v * dt * (1 + DC.wind.now * 3); if (c.x > 1.2) c.x = -0.2; if (c.x < -0.2) c.x = 1.2;
    const x = c.x * W, y = c.y * G, s = c.s * 22; ctx.beginPath(); ctx.arc(x, y, s, 0, 7); ctx.arc(x + s * 1.1, y + 4, s * 0.8, 0, 7); ctx.arc(x - s * 1.1, y + 5, s * 0.7, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#b5dc9a'; ctx.beginPath(); ctx.moveTo(0, G - 30);
  for (let x = 0; x <= W + 20; x += 20) ctx.lineTo(x, G - 38 - Math.sin(x / 90) * 14 - Math.sin(x / 37) * 4);
  ctx.lineTo(W, G); ctx.lineTo(0, G); ctx.fill();
  for (const o of DC.scenery) if (o.z < 2) dImg(o.k, o.x, o.y + 8, o.h);
  const f = IMG['hd/마당/울타리_조각'];
  if (f) { const fh = 30, fw = f.width * fh / f.height, p = hdSmooth(true); for (let x = -10; x < W + fw; x += fw - 1) ctx.drawImage(f, x, G - fh + 4, fw, fh); ctx.imageSmoothingEnabled = p; }
  ctx.fillStyle = '#8cc466'; ctx.fillRect(0, G, W, VH - G);
  const gi = IMG['hd/바닥/풀_짧은'];
  if (gi) { if (!DC.pat) DC.pat = ctx.createPattern(gi, 'repeat'); ctx.save(); ctx.translate(0, G); ctx.scale(0.5, 0.5); ctx.fillStyle = DC.pat; ctx.fillRect(0, 0, W * 2, (VH - G) * 2); ctx.restore(); }
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(0, G, W, 3);
  for (const o of DC.scenery) if (o.z === 2) dImg(o.k, o.x, o.y, o.h);
}
function discDrawDisc(x, y, w, rot, alpha) {
  const im = IMG['hd/마당/원반']; ctx.save(); ctx.globalAlpha = alpha == null ? 1 : alpha; ctx.translate(x, y); ctx.rotate(rot || 0);
  if (im) { const h = w * im.height / im.width, p = hdSmooth(true); ctx.drawImage(im, -w / 2, -h / 2, w, h); ctx.imageSmoothingEnabled = p; }
  else { ctx.fillStyle = '#3c7fd6'; ctx.beginPath(); ctx.ellipse(0, 0, w / 2, w / 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#2f6aa0'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.ellipse(0, 0, w / 4, w / 12, 0, 0, Math.PI * 2); ctx.stroke(); }
  ctx.restore();
}
function discDrawFly() {
  const c = DC.disc, D = DC.dog; if (!c) return; let x, y;
  if (c.caught) { if (DC.phase === 'caught' && DC.phaseT > 1.0) return; const m = discMouth(); x = m.x + D.face * 6; y = m.y + 4; }
  else if (DC.phase === 'wait') return;
  else { x = c.x; y = DISC_G - c.h; const sh = dClamp(1 - c.h / 320, 0.25, 0.9); // 땅 그림자 = 어디쯤 올지 보는 길잡이
    ctx.fillStyle = 'rgba(30,60,120,' + (0.28 * sh) + ')'; ctx.beginPath(); ctx.ellipse(dClamp(x, -20, VW + 20), DISC_G + 4, 20 * sh + 6, 5 * sh + 2, 0, 0, Math.PI * 2); ctx.fill(); }
  const tilt = c.caught ? 0.5 * D.face : dClamp((c.ph - c.h) * 0.03, -0.35, 0.35) * c.dir + Math.sin(c.spin) * 0.05;
  discDrawDisc(x, y, 46, tilt);
  if (!c.caught) { ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y - 2, 11, c.spin, c.spin + 1.4); ctx.stroke(); }
}
function discDrawThrower() {
  const x = discThrowerX(DC.thrower), flip = DC.thrower === 'R', clap = DC.phase === 'caught' && DC.st === 'play', G = DISC_G;
  if (DC.thrower === 'L' || DC.st !== 'play') dImg(clap && DC.thrower === 'L' ? '대회/대회농부_손뼉' : '대회/대회농부_서있기', discThrowerX('L'), G + 6, 100);
  if (DC.thrower === 'R' && DC.st === 'play') dImg('대회/관중_아이', x, G + 6 - (clap ? Math.abs(Math.sin(DC.time * 10)) * 5 : 0), 80, true);
  if (DC.st === 'play' && DC.phase === 'wait') discDrawDisc(x + (flip ? -16 : 16), G - 60 + Math.sin(DC.time * 9) * 2, 34, flip ? 0.4 : -0.4, Math.min(1, DC.phaseT / 0.6));
}
function dStar(x, y, s) { ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? s * 0.38 : s; ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } ctx.closePath(); ctx.fill(); }
function dHeart(x, y, s) { ctx.beginPath(); ctx.moveTo(x, y + s * 0.9); ctx.bezierCurveTo(x - s * 1.4, y - s * 0.1, x - s * 0.6, y - s * 1.1, x, y - s * 0.35); ctx.bezierCurveTo(x + s * 0.6, y - s * 1.1, x + s * 1.4, y - s * 0.1, x, y + s * 0.9); ctx.fill(); }
function discDrawParts() {
  for (const p of DC.parts) { ctx.globalAlpha = dClamp(1 - p.t / p.life, 0, 1);
    if (p.kind === 'star') { ctx.fillStyle = '#fff3a8'; dStar(p.x, p.y, p.s); ctx.fillStyle = '#ffffff'; dStar(p.x, p.y, p.s * 0.45); }
    else if (p.kind === 'heart') { ctx.fillStyle = '#ff8fa6'; dHeart(p.x, p.y, p.s); }
    else if (p.kind === 'dust') softDot(p.x, p.y, 4 + p.t * 10, 'rgba(200,190,150,0.7)');
    else if (p.kind === 'leaf') { ctx.globalAlpha = 0.85; ctx.fillStyle = '#6fae4a'; ctx.save(); ctx.translate(p.x, p.y + Math.sin(p.t * 4 + p.r) * 8); ctx.rotate(p.t * 3 + p.r); ctx.beginPath(); ctx.ellipse(0, 0, 6, 3, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); } }
  ctx.globalAlpha = 1;
}
function dTxt(s, x, y, size, col, align) { // 흰 테두리 글 (가운데 줄 기준)
  ctx.font = '800 ' + size + 'px -apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif'; ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 5); ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineJoin = 'round'; ctx.strokeText(s, x, y); ctx.fillStyle = col || '#3b3a36'; ctx.fillText(s, x, y);
}
function discHud() {
  const top = 44, best = discRec().best;
  dTxt(String(DC.score), 16, top + 16, 32, '#2b2a27', 'left'); dTxt(LG('최고 ', 'Best ') + Math.max(best, DC.score), 17, top + 44, 14, '#55544f', 'left');
  for (let i = 0; i < 3; i++) { const x = VW / 2 + (i - 1) * 38, y = top + 18; // 남은 원반 3개 (놓친 건 빈 점선 동그라미 — 색 말고 모양으로)
    if (i < 3 - DC.misses) discDrawDisc(x, y, 30, 0);
    else { ctx.save(); ctx.setLineDash([4, 3]); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(70,70,90,0.55)'; ctx.beginPath(); ctx.ellipse(x, y, 14, 8, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); } }
  if (DC.st === 'play' && DC.catches < 2 && DC.throws <= 3) { const s = LG('끌면 달리고 · 톡 하면 점프', 'Drag to run · Tap to jump'), y = DISC_G + 90;
    ctx.font = '800 15px -apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif'; const w = ctx.measureText(s).width + 28;
    rrFill(VW / 2 - w / 2, y - 16, w, 32, 16, 'rgba(255,253,240,0.85)'); ltxt(s, VW / 2, y - 8, 15, '#2f5a22', 'center'); }
  if (DC.wind.v && DC.st === 'play') dTxt(LG('바람 ', 'Wind ') + (DC.wind.v > 0 ? '→' : '←').repeat(Math.abs(DC.wind.v) > 0.6 ? 2 : 1), VW / 2, top + 48, 15, '#3d6b2f');
  for (const p of DC.pops) { const e = Math.min(1, p.t / 0.18), a = p.t > 0.8 ? 1 - (p.t - 0.8) / 0.4 : 1; ctx.globalAlpha = dClamp(a, 0, 1);
    dTxt(p.txt, dClamp(p.x, 70, VW - 70), p.y - p.t * 26, (p.big ? 30 : 24) * (0.7 + 0.3 * e), p.soft ? '#6a6a80' : p.big ? '#c26a00' : '#2f6cad'); }
  ctx.globalAlpha = 1;
}
SCR.disc = {
  update(dt) { discUpdate(dt); },
  draw() {
    const dt = Math.min(0.05, Math.max(0, (G.time - (DC.lastT || G.time)))); DC.lastT = G.time;
    discBg(dt); discDrawThrower(); drawDiscDog(); discDrawFly(); discDrawParts();
    topBar();
    if (DC.st === 'play') discHud();
    if (DC.st === 'title') { const r = discRec();
      box(30, 110, VW - 60, 300, 'rgba(255,253,245,0.95)');
      ltxt(LG('🥏 원반 받기', '🥏 Disc Catch'), VW / 2, 126, 24, '#3a2a1e', 'center');
      ltxt(dogLabel(save.dog) + LG('랑 원반 놀이', ' · frisbee time'), VW / 2, 160, 14, '#6b5040', 'center');
      [LG('• 꾹 누르거나 끌면 그쪽으로 달려요', '• Hold or drag to run there'), LG('• 톡 누르면 점프!', '• Tap to jump!'), LG('• 점프 꼭대기에서 받으면 완벽! +3', '• Catch at the top: Perfect! +3'), LG('• 원반 3개를 놓치면 한 판 끝', '• Miss 3 discs and the round ends')]
        .forEach((s, i) => ltxt(s, 50, 190 + i * 22, 13, '#3a2a1e'));
      ltxt(LG('최고 점수 ', 'Best score ') + r.best, VW / 2, 284, 14, '#3a2a1e', 'center');
      ltxt(LG('한 판 끝나면 💰+1 (하루 3번) · 🎾 놀이가 차요', 'Each round: 💰+1 (3 a day) · fills 🎾 play'), VW / 2, 306, 11, '#6b5040', 'center');
      uiBtn(VW / 2 - 90, 336, 180, 56, '🥏', LG('시작', 'Start'), discStart, { name: 'disc-start' }); }
    if (DC.st === 'over') { const r = discRec();
      box(30, 110, VW - 60, 270, 'rgba(255,253,245,0.95)');
      ltxt(LG('잘했어요!', 'Well done!'), VW / 2, 124, 18, '#3a2a1e', 'center');
      ltxt(String(DC.score), VW / 2, 152, 44, '#3a2a1e', 'center');
      ltxt(LG('받기 ' + DC.catches + '번 · 완벽 ' + DC.perfects + '번', 'Catches ' + DC.catches + ' · Perfect ' + DC.perfects), VW / 2, 208, 14, '#3a2a1e', 'center');
      ltxt(DC.newBest ? LG('✨ 새 최고 점수!', '✨ New best score!') : LG('최고 점수 ', 'Best ') + r.best, VW / 2, 232, 15, DC.newBest ? '#b26a00' : '#3a2a1e', 'center');
      ltxt(LG('🎾 놀이 +', '🎾 Play +') + DC.play + (DC.coin ? '   💰+1' : ''), VW / 2, 260, 14, '#3a2a1e', 'center');
      if (!DC.coin && DC.catches > 0) ltxt(LG('오늘 동전은 다 받았어요 · 놀이는 계속 돼요', 'Coins done for today · play as much as you like'), VW / 2, 282, 11, '#6b5040', 'center');
      uiBtn(VW / 2 - 90, 310, 180, 52, '🥏', LG('한 번 더', 'Play again'), discStart, { name: 'disc-again' });
    }
    backBtn(discExit);
  },
};
// ---------- 누르기 (게임의 pointerdown 이 단추를 먼저 봄 → 단추 위가 아니면 여기서) ----------
const discOn = () => G.mode === 'scr' && G.scr === 'disc' && !G.locked;
const discOnUI = (x, y) => G.ui.some(b => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h + 3);
window.addEventListener('pointerdown', e => {
  if (!discOn() || DC.st !== 'play') return; const [x, y] = toLogical(e); if (discOnUI(x, y)) return;
  if (DC.ptr.size > 0) { discJump(); DC.ptr.set(e.pointerId, { second: true }); return; } // 두 번째 손가락 = 점프
  DC.ptr.set(e.pointerId, { x0: x, t0: performance.now(), drag: false, wx: x });
});
window.addEventListener('pointermove', e => { const p = DC.ptr.get(e.pointerId); if (!p || p.second || !discOn()) return; const [x] = toLogical(e); p.wx = x; if (!p.drag && Math.abs(x - p.x0) > 10) p.drag = true; if (p.drag) DC.dog.tx = x; });
const discUp = e => { const p = DC.ptr.get(e.pointerId); if (!p) return; DC.ptr.delete(e.pointerId); if (!p.second && !p.drag && discOn() && DC.st === 'play') discJump(); }; // 톡 = 점프
window.addEventListener('pointerup', discUp); window.addEventListener('pointercancel', e => DC.ptr.delete(e.pointerId));
window.addEventListener('blur', () => { DC.keys.l = DC.keys.r = false; DC.ptr.clear(); });
window.addEventListener('keydown', e => {
  if (!discOn()) return; const k = e.key;
  if (k === 'Escape') { discExit(); e.preventDefault(); return; }
  if (k === 'ArrowLeft' || k === 'a' || k === 'A') DC.keys.l = true;
  else if (k === 'ArrowRight' || k === 'd' || k === 'D') DC.keys.r = true;
  else if (k === ' ' || k === 'ArrowUp' || k === 'w' || k === 'W' || k === 'Enter') { if (DC.st === 'play') { if (!e.repeat) discJump(); } else if (!e.repeat) discStart(); }
  else return;
  e.preventDefault();
});
window.addEventListener('keyup', e => { const k = e.key; if (k === 'ArrowLeft' || k === 'a' || k === 'A') DC.keys.l = false; if (k === 'ArrowRight' || k === 'd' || k === 'D') DC.keys.r = false; });
// 안드로이드 뒤로 (앱 안에서만): 원반 놀이면 마당으로. 다른 화면은 앱 기본과 같게 (뒤 기록이 있으면 뒤로, 없으면 앱 닫기)
try { const A = APP_NATIVE && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
  if (A && A.addListener) A.addListener('backButton', ev => { if (discOn()) { discExit(); return; } if (typeof tnOn === 'function' && tnOn()) { tnExit(); return; } /* tunnel.js: 땅굴 파기도 마당으로 */ if (ev && ev.canGoBack) history.back(); else if (A.exitApp) A.exitApp(); }); } catch (e) {}

// 시험용 (봇·사진): 원반받기 의 discCatch.get() 과 같은 꼴
Object.assign(window.__game, { openDisc, discStart, discExit, discRec, DC, discBot: () => ({ state: DC.st, phase: DC.phase, score: DC.score, catches: DC.catches, perfects: DC.perfects, misses: DC.misses, throws: DC.throws,
  W: VW, H: VH, G: DISC_G, JUMP_V: DISC_JV, GRAV: DISC_GRAV, dogSpeed: discSpeed(), dog: { x: DC.dog.x, y: DC.dog.y, vy: DC.dog.vy }, mouth: discMouth(),
  disc: DC.disc && !DC.disc.caught && DC.phase === 'fly' ? { x: DC.disc.x, h: DC.disc.h, u: DC.disc.u } : null,
  path: DC.disc && DC.phase === 'fly' && !DC.disc.caught ? Array.from({ length: 60 }, (_, i) => { const u = DC.disc.u + (1 - DC.disc.u) * i / 59, p = discPos(DC.disc, u); return { t: (u - DC.disc.u) * DC.disc.T, x: p.x, h: p.h }; }) : null }) });
