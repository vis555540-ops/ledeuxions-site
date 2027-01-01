// dogs.js — 여러 강아지 · 개집(도감) · 강아지 상세 · 대표 고르기 · 마당에 같이 노는 강아지 · 털색 · 폰 강아지(위젯·배경화면) 링크
// 옛 판: 자료.js 견종표·숨은능력표·털색회전, 화면.js S9(1020~1059)·폰강아지링크(109~118). 값은 옛 것 그대로.
'use strict';
const BREED = { // 옛 견종표 (속도·겁·짖기범위·위협) + 등급 + 이름·소개 (옛 문구_ko/en.json)
  보더콜리: { short: '보더콜리', grade: '일반', 속도: 1.0, 겁: 1.0, 짖기범위: 1.0, 위협: 0.4, en: 'Border Collie', intro: ['뭐든 잘하는 양치기', 'The all-round herder'] },
  코기: { short: '코기', grade: '일반', 속도: 0.8, 겁: 0.8, 짖기범위: 0.8, 위협: 0.2, en: 'Corgi', intro: ['느리지만 양이 안 놀라요', 'Slow, but sheep stay calm'] },
  골든리트리버: { short: '골든', grade: '희귀', 속도: 0.9, 겁: 0.85, 짖기범위: 1.3, 위협: 0.4, en: 'Golden Retriever', intro: ['짖기가 넓고 자주', 'Big, frequent bark'] },
  진도견: { short: '진도견', grade: '희귀', 속도: 1.25, 겁: 1.3, 짖기범위: 0.8, 위협: 0.6, en: 'Jindo', intro: ['제일 빠른 한국 개', "Korea's fastest"] },
  삽살개: { short: '삽살개', grade: '희귀', 속도: 0.85, 겁: 1.15, 짖기범위: 1.5, 위협: 0.8, en: 'Sapsali', intro: ['귀신도 쫓는 한국 개', 'Chases ghosts and wolves'] },
  저먼셰퍼드: { short: '셰퍼드', grade: '전설', 속도: 1.15, 겁: 1.1, 짖기범위: 1.2, 위협: 1.0, en: 'German Shepherd', intro: ['늑대가 못 오게 지켜요', 'Wolves keep away'] },
};
const GRADE_TXT = { 일반: ['일반', 'Common'], 희귀: ['희귀', 'Rare'], 전설: ['전설', 'Legend'] };
const COAT_TXT = [['기본', 'Classic'], ['진한 털', 'Dark coat'], ['밝은 털', 'Light coat']];
const PERS_TXT = { 활발: 'Lively', 겁많음: 'Timid', 느긋: 'Easy-going', 장난꾸러기: 'Playful', 차분: 'Calm' };
const HIDDEN = { 보더콜리: ['멀리 짖기', 'Far bark'], 코기: ['느긋한 눈', 'Calm eyes'], 골든리트리버: ['쉼 없이', 'Tireless'], 진도견: ['바람', 'Wind'], 삽살개: ['늑대 쫓기', 'Wolf chaser'], 저먼셰퍼드: ['든든함', 'Steadfast'] };
const BOND_STEPS = [[250, '단짝', 'Best friends'], [100, '친해졌어요', 'Good friends'], [30, '익숙해졌어요', 'Getting used to you'], [0, '낯설어해요', 'Still shy']];
const YARD_MAX = 5;      // 옛 마당최대
const LEVEL_MAX = 20;
const breedName = b => LG(b, (BREED[b] || {}).en || b);
const growth = d => (d.days < 2 ? '아기' : d.days < 5 ? '어린' : '어른'); // 옛 성장(): 함께한 날 2·5
const growthTxt = d => LG(growth(d), { 아기: 'Baby', 어린: 'Young', 어른: 'Grown' }[growth(d)]);
const hiddenOpen = d => d.days >= 7 && (d.feeds || 0) + (d.plays || 0) >= 50; // 옛 숨은열림
const levelCost = lv => Math.round(20 * Math.pow(lv, 1.5));
const expNeed = lv => 20 + lv * 10;
const statStars = b => { const k = BREED[b], s = v => Math.max(1, Math.min(5, Math.round((v - 0.6) * 6))); return [s(k.속도), s(k.짖기범위), s(2 - k.겁), s(k.위협 + 0.6)]; };
function bondTxt(d) { const v = d.bond || 0; for (const [n, ko, en] of BOND_STEPS) if (v >= n) return LG(ko, en); return ''; }
function hungerOf(d) { const v = Math.min(100, d.hunger); return Math.max(0, Math.min(v, Math.max(Math.min(v, 40), v - (Date.now() - d.fedAt) / 3600000 * 4))); } // 한 시간에 4 · tama: 떠나 있는 동안엔 40 밑으로 안 떨어짐 (밤새 자고 와도 「굶주림」 없음). 마당에 있을 땐 tama.js 가 조금씩 줄임
function dogLabel(d) { return d.name || breedName(d.breed); }
function yardCount() { return save.dogs.filter(d => d.yard || d === save.dog).length; }
const VIB = ms => { try { const ua = navigator.userActivation; if (ua && !ua.hasBeenActive) return; if (save.settings.진동 !== false && navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }; // port2: 손대기 전엔 안 떪 (크롬 경고 막음)

// ---------- 털색 (옛 털색회전 1 어둠 · 2 밝음, ar.js 털색칠과 같은 셈) ----------
const COAT_ROT = { 1: { h: -20, s: 1.1, l: 0.75 }, 2: { h: 25, s: 0.6, l: 1.25 } };
const COAT_CACHE = {};
function coatSheet(key, coat) {
  const im = IMG[key]; if (!im || !COAT_ROT[coat]) return im;
  const ck = key + '|' + coat; if (COAT_CACHE[ck]) return COAT_CACHE[ck];
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0);
  try { const r = COAT_ROT[coat], dd = g.getImageData(0, 0, c.width, c.height), p = dd.data;
    for (let i = 0; i < p.length; i += 4) {
      if (p[i + 3] < 10) continue; const R = p[i] / 255, Gg = p[i + 1] / 255, B = p[i + 2] / 255, mx = Math.max(R, Gg, B), mn = Math.min(R, Gg, B); let hh = 0, s = 0, l = (mx + mn) / 2;
      if (l < 0.18 || (l > 0.92 && mx - mn < 0.1)) continue;
      if (mx !== mn) { const q = mx - mn; s = l > 0.5 ? q / (2 - mx - mn) : q / (mx + mn); hh = mx === R ? ((Gg - B) / q + (Gg < B ? 6 : 0)) : mx === Gg ? ((B - R) / q + 2) : ((R - Gg) / q + 4); hh /= 6; }
      hh = (hh + r.h / 360 + 1) % 1; s = Math.min(1, s * r.s); l = Math.min(0.95, l * r.l);
      const q = l < 0.5 ? l * (1 + s) : l + s - l * s, pp = 2 * l - q, f = t => { t = (t + 1) % 1; return t < 1 / 6 ? pp + (q - pp) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? pp + (q - pp) * (2 / 3 - t) * 6 : pp; };
      p[i] = f(hh + 1 / 3) * 255; p[i + 1] = f(hh) * 255; p[i + 2] = f(hh - 1 / 3) * 255;
    } g.putImageData(dd, 0, 0); } catch (e) {}
  return (COAT_CACHE[ck] = c);
}
function drawDogAt(d, row, f, cx, by, k, flip) { // 바닥 가운데(cx,by) 에 정수 배 k 로
  const FS = dogFSOf(d), S = FS * k; blit(dogImg(d), (f % DOG_ROWS_N(row)) * FS, row * FS, FS, FS, Math.round(cx - S / 2), Math.round(by - S), S, S, flip);
}
const DOG_ROWS_N = row => [2, 4, 4, 4, 2, 2][row] || 2;

// ---------- 폰 강아지 (홈 화면 위젯 · 라이브 배경화면) — 옛 화면.js 109~118 그대로 ----------
const APP_NATIVE = (() => { try { return !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform()); } catch (e) { return false; } })();
function appVer() { try { if (APP_NATIVE) return 4; const m = /[?&]app=(\d+)/.exec(location.search); if (m) sessionStorage.setItem('양몰이_앱판', m[1]); return +(sessionStorage.getItem('양몰이_앱판') || 0); } catch (e) { return 0; } }
appVer();
function petLink(what) { // what = set | widget | wallpaper.  mood: 배<30 hungry · 기분≥70 happy · 아니면 ok.  baby = 성장 「아기」
  const d = save.dog, mood = hungerOf(d) < 30 ? 'hungry' : d.mood >= 70 ? 'happy' : 'ok';
  const q = 'breed=' + encodeURIComponent(d.breed) + '&baby=' + (growth(d) === '아기' ? 1 : 0) + '&mood=' + mood; // 견종 6개 모두 앱 Pet.normBreed 가 앎
  if (APP_NATIVE) return 'sheepdogpet://' + what + '?' + q;          // 앱 웹뷰는 intent:// 를 못 엶
  return 'intent://' + what + '?' + q + '#Intent;scheme=sheepdogpet;package=com.ledeuxions.sheepdog;end';
}
function openPetLink(what) { const u = petLink(what); (window.__petLinks = window.__petLinks || []).push(u); try { location.href = u; } catch (e) {} }

// ---------- 대표 고르기 ----------
function setRep(d) {
  if (save.dog === d) return;
  save.dogId = d.id; save.name = d.name || ''; d.yard = true; writeSave(); sfx.bark(); VIB(15);
  if (appVer() >= 3) openPetLink('set'); // 앱 안에서만: 위젯·배경화면도 새 대표로 (화면 없이 받고 닫히는 문)
}

// ---------- 마당에 같이 노는 강아지 (옛 「마당 내보내기」) ----------
function spawnPals() {
  G.pals = [];
  const list = save.dogs.filter(d => d.yard && d !== save.dog).slice(0, YARD_MAX - 1), r = mulberry(55);
  list.forEach((ref, i) => {
    const x = G.sleepy ? DOGH_SPOT.x + 26 + i * 18 : 40 + r() * 200, y = G.sleepy ? DOGH_SPOT.y + 6 + (i % 2) * 8 : 450 + r() * 120;
    G.pals.push({ ref, x, y, face: r() < 0.5 ? 1 : -1, mode: G.sleepy ? 'sit' : 'idle', anim: r() * 4, t: 0.5 + r() * 3, tx: null, ty: null, tagT: 0, hop: 0 });
  });
}
function updatePals(dt) {
  for (const p of G.pals || []) {
    p.anim += dt * (p.mode === 'walk' ? 7 : 3); p.t -= dt; p.tagT = Math.max(0, p.tagT - dt); p.hop = Math.max(0, p.hop - dt);
    if (G.sleepy) { p.mode = 'sit'; continue; }
    if (p.inHouse) continue;
    if (p.tx != null) {
      const dx = p.tx - p.x, dy = p.ty - p.y, L = Math.hypot(dx, dy), sp = (p.ref.days < 2 ? 32 : 50) * (p.fast ? 1.8 : 1); // port2: 달리기
      if (L < 3) { p.tx = null; p.fast = false; p.mode = Math.random() < 0.4 ? 'sit' : 'idle'; p.t = p.hold != null ? p.hold : 2 + Math.random() * 4; p.hold = null; }
      else { const st = Math.min(L, sp * dt); p.x += dx / L * st; p.y += dy / L * st; p.face = dx < 0 ? -1 : 1; p.mode = 'walk'; }
    } else if (p.t <= 0 && !p.ball && !p.callTo && !p.toHouse) wander(p); // yard2.js: 성격 5종 걸음
  }
}
function drawPal(p, cx, cy) {
  const d = p.ref, FS = dogFSOf(d), row = p.mode === 'walk' ? DOG_ROWS.walk : p.mode === 'sit' ? DOG_ROWS.sit : DOG_ROWS.idle;
  if (p.inHouse) return;
  const f = Math.floor(p.anim) % row[1], hop = p.hop > 0 ? Math.round(Math.sin(p.hop / 0.45 * Math.PI) * 6) : 0;
  const x = Math.round(p.x) - cx + (p.shiver > 0 ? (Math.floor(G.time * 12) % 2 ? 1 : -1) : 0) + (p.leanT > 0 ? p.lean | 0 : p.petT > 0 ? 2 : 0) + (p.ref.days < 2 && p.mode === 'walk' ? (Math.floor(G.time * 6) % 2 ? 1 : -1) : 0), y = Math.round(p.y) - cy;
  shadow(x, y, FS === 48 ? 26 : 18);
  drawSprite(dogImg(d), f * FS, row[0] * FS, FS, FS, x - (FS >> 1), y - FS + 3 - hop, p.face < 0);
  if (p.tagT > 0) { const n = dogLabel(d); txt(n.length > 4 ? n.slice(0, 4) + '…' : n, x, y - FS - 8, 11, '#fff', 'center'); } // 옛 머리 위 이름표 4자
  if (G.sleepy && Math.floor(G.time * 1.2 + p.anim) % 2 === 0) txt('z', x + 10, y - FS + 4 - Math.floor((G.time * 5) % 6), 11, '#c8d8ff', 'center');
}
function palTap(x, y) {
  for (const p of G.pals || []) if (Math.hypot(x - p.x, y - (p.y - 18)) < 28) { p.hop = 0.45; p.tagT = 2.5; hearts(p.x, p.y - 40, 2); sfx.bark(); p.ref.mood = Math.min(100, p.ref.mood + 1); return true; }
  return false;
}

// ---------- 화면 (개집 · 상세 · 집 가게 · 집 안 · 설정 · 기록): G.mode = 'scr' ----------
const SCR = {}; // 이름 → { draw(), tap?(x,y), update?(dt) }
function openScr(name, arg) {
  G.panel = ''; hideButtons(); input.down = false;
  if (G.mode !== 'scr') G.scrBack = null;
  G.mode = 'scr'; G.state = 'scr'; G.scr = name; G.scrArg = arg || null; G.scrT = 0; G.toast = ''; G.toastT = 0;
  for (const o of G.texts) o.on = false; for (const p of G.parts) p.on = false;
}
function updateScr(dt) { G.scrT += dt; G.toastT = Math.max(0, G.toastT - dt); const s = SCR[G.scr]; if (s && s.update) s.update(dt); }
function toast(s) { G.toast = s; G.toastT = 2.2; }
function renderScr() {
  ctx.imageSmoothingEnabled = true; ctx.drawImage(groundYard, 0, 0, VW, VH); ctx.imageSmoothingEnabled = false; ctx.fillStyle = 'rgba(20,16,12,0.62)'; ctx.fillRect(0, 0, VW, VH);
  const s = SCR[G.scr]; if (s) s.draw();
  drawParts(0, 0);
  if (G.toastT > 0) { rrFill(14, 690, VW - 28, 34, 14, 'rgba(30,22,16,0.88)'); ltxt(G.toast, VW / 2, 699, 14, '#fff', 'center'); }
}
function topBar() { // 위 띠: 코인 · 뼈다귀 · 털
  rrFill(4, 4, VW - 8, 30, 12, 'rgba(30,22,16,0.66)');
  txt('💰 ' + save.coins, 12, 11, 14, '#ffe680'); txt('🦴 ' + (save.bones || 0), 150, 11, 14, '#fff'); txt('🧶 ' + save.wool, VW - 12, 11, 14, '#fff', 'right');
}
function bar(x, y, w, v, label) { // 막대 (모양+숫자: 칸 다섯)
  rrFill(x, y, w, 12, 6, '#7a5a40'); rrFill(x + 1.5, y + 1.5, w - 3, 9, 4.5, '#fff'); // softui: 둥근 막대
  const fw = (w - 3) * Math.max(0, Math.min(1, v)); if (fw > 0.5) rrFill(x + 1.5, y + 1.5, Math.max(fw, 5), 9, 4.5, '#ffb84a');
  for (let i = 1; i < 5; i++) { ctx.fillStyle = 'rgba(58,42,30,0.45)'; ctx.fillRect(x + 1.5 + Math.round((w - 3) * i / 5), y + 2.5, 1, 7); } // 다섯 칸 (모양+숫자)
  if (label) ltxt(label, x + w + 6, y - 1, 11, '#6b5040');
}
function pips(x, y, n) { for (let i = 0; i < 5; i++) { const cx = x + i * 16 + 6.5, cy = y + 6.5; ctx.fillStyle = '#7a5a40'; ctx.beginPath(); ctx.arc(cx, cy, 6.5, 0, 7); ctx.fill(); ctx.fillStyle = i < n ? '#ffb84a' : '#fff'; ctx.beginPath(); ctx.arc(cx, cy, 5, 0, 7); ctx.fill(); if (i >= n) { ctx.fillStyle = '#7a5a40'; ctx.beginPath(); ctx.arc(cx, cy, 1.6, 0, 7); ctx.fill(); } } } // 빈 칸 = 가운데 점 (모양)
function backBtn(fn, label) { uiBtn(VW / 2 - 100, 726, 200, 46, '🏠', label || LG('마당으로', 'Back to yard'), fn || (() => toYard()), { small: true }); }

// S9 개집 (도감): 견종 6 × 털색 3 = 18 칸. 없는 칸은 「?」
SCR.kennel = {
  draw() {
    topBar();
    ltxt(LG('🐾 개집 ', '🐾 Kennel ') + save.dogs.filter(g => !g.gift).length + '/18', VW / 2, 42, 18, '#fff', 'center');
    ltxt(LG('눌러서 자세히 · ★ = 대표 · 🏠 = 마당', 'Tap for details · ★ = leader · 🏠 = in yard'), VW / 2, 66, 12, '#e8dcc4', 'center');
    let i = 0;
    for (const b of BREED_ORDER) for (let c = 0; c < 3; c++, i++) {
      const x = 10 + (i % 3) * 115, y = 86 + Math.floor(i / 3) * 104, w = 109, h = 98;
      const d = save.dogs.find(g => g.breed === b && (g.coat | 0) === c), rep = d && d === save.dog;
      if (d) {
        uiBtn(x, y, w, h, '', '', () => openScr('dog', d), { col: rep ? '#ffe9a8' : '#fff8e8', sel: rep, name: 'dog ' + d.id });
        const k = dogFSOf(d) === 48 ? 1 : 2, f = Math.floor(G.time * 2 + i) % 2;
        drawDogAt(d, 0, f, x + w / 2, y + 74, k, false);
        ltxt('Lv' + d.level, x + 8, y + 7, 11, '#3a2a1e');
        if (rep) ltxt('★', x + w - 20, y + 6, 14, '#3a2a1e'); else if (d.yard) ltxt('🏠', x + w - 22, y + 6, 12, '#000');
        if (growth(d) !== '어른') ltxt('♥', x + w / 2, y + 7, 11, '#d04a6a', 'center');
        const n = dogLabel(d); ltxt(n.length > 6 ? n.slice(0, 6) + '…' : n, x + w / 2, y + 78, 12, '#3a2a1e', 'center');
      } else {
        rrFill(x, y, w, h, 12, '#2a1e16'); rrFill(x + 2, y + 2, w - 4, h - 4, 10, '#3e3428');
        ltxt('?', x + w / 2, y + 22, 30, '#9a8c78', 'center');
        ltxt(LG(BREED[b].short, BREED[b].en.split(' ').pop()), x + w / 2, y + 62, 12, '#c8b8a0', 'center');
        ltxt(LG(COAT_TXT[c][0], COAT_TXT[c][1]), x + w / 2, y + 78, 10, '#9a8c78', 'center');
        G.ui.push({ x, y, w, h, fn: () => openGacha('kennel'), label: 'empty ' + b + '_' + c }); // port2: 빈 칸 → 뽑기
      }
    }
    backBtn();
  },
};
// 강아지 상세 (옛 S9 상세)
SCR.dog = {
  draw() {
    const d = G.scrArg, k = BREED[d.breed], rep = d === save.dog;
    topBar();
    box(12, 40, VW - 24, 680, '#fff8e8');
    ltxt((d.name ? d.name + ' · ' : '') + (d.gift ? LG('✨ 특별한 친구', '✨ Special friend') : breedName(d.breed) + ' · ' + LG(COAT_TXT[d.coat | 0][0], COAT_TXT[d.coat | 0][1])), VW / 2, 54, 16, '#3a2a1e', 'center');
    ltxt(growthTxt(d) + ' · ' + LG('함께 ' + d.days + '일차', 'Day ' + d.days) + ' · ' + LG(GRADE_TXT[k.grade][0], GRADE_TXT[k.grade][1]) + ' · ' + LG(d.personality, PERS_TXT[d.personality] || d.personality),
      VW / 2, 78, 13, '#7a4a2a', 'center');
    rrFill(28, 100, VW - 56, 120, 14, '#e8dcc0');
    const kk = dogFSOf(d) === 48 ? 2 : 3, row = Math.floor(G.scrT) % 4 === 3 ? 5 : 0;
    shadow(VW / 2, 208, 40); drawDogAt(d, row, Math.floor(G.time * 3), VW / 2, 214, kk, false);
    ltxt(LG(k.intro[0], k.intro[1]), VW / 2, 228, 13, '#3a2a1e', 'center');
    const st = statStars(d.breed), names = [['속도', 'Speed'], ['짖기', 'Bark'], ['진정', 'Calm'], ['위협', 'Guard']];
    names.forEach((n, i) => { ltxt(LG(n[0], n[1]), 36, 254 + i * 20, 13, '#3a2a1e'); pips(110, 254 + i * 20, st[i]); });
    if (rep && typeof tamaPanelBars === 'function') tamaPanelBars(d, 206, 252); // tama.js: 🍖🎾🛁💤 (대표 강아지만)
    const hid = hiddenOpen(d);
    ltxt(LG('숨은 능력', 'Hidden gift'), 36, 338, 13, '#3a2a1e'); ltxt(hid ? LG(HIDDEN[d.breed][0], HIDDEN[d.breed][1]) : '？？？', 130, 338, 13, hid ? '#b07a00' : '#8a90a8');
    ltxt(LG('레벨 ', 'Level ') + d.level, 36, 362, 13, '#3a2a1e'); bar(130, 363, 150, d.level >= LEVEL_MAX ? 1 : (d.exp || 0) / expNeed(d.level));
    ltxt(LG('기분', 'Mood'), 36, 384, 13, '#3a2a1e'); bar(130, 385, 150, d.mood / 100, Math.round(d.mood));
    ltxt(LG('배', 'Food'), 36, 406, 13, '#3a2a1e'); bar(130, 407, 150, hungerOf(d) / 100, Math.round(hungerOf(d)));
    ltxt(LG('마음', 'Bond'), 36, 428, 13, '#b0456a'); bar(130, 429, 150, Math.min(1, (d.bond || 0) / 250), Math.round(d.bond || 0));
    ltxt('♥ ' + bondTxt(d), 130, 446, 12, '#b0456a');
    const max = d.level >= LEVEL_MAX, cost = levelCost(d.level);
    uiBtn(28, 476, 148, 50, '⬆', max ? 'MAX' : LG('레벨업', 'Level up'), () => {
      if (max) return; if (save.coins < cost) { toast(LG('코인이 모자라요', 'Not enough coins')); return; }
      save.coins -= cost; d.level++; writeSave(); sfx.levelup(); VIB([40, 30, 60]); sparkle(VW / 2, 160, 18); }, { sub: max ? '' : '💰' + cost, off: max, small: true });
    uiBtn(184, 476, 148, 50, '🍪', LG('간식', 'Treat'), () => {
      if (save.coins < 2) { toast(LG('코인이 모자라요', 'Not enough coins')); return; }
      save.coins -= 2; d.exp = (d.exp || 0) + 5; d.mood = Math.min(100, d.mood + 3);
      while (d.exp >= expNeed(d.level) && d.level < LEVEL_MAX) { d.exp -= expNeed(d.level); d.level++; }
      writeSave(); hearts(VW / 2, 170, 3); }, { sub: '💰2', small: true });
    const inYard = d.yard || rep;
    uiBtn(28, 534, 196, 50, inYard ? '🏠' : '🌳', inYard ? LG('개집에 들이기', 'Bring indoors') : LG('마당에 내보내기', 'Out to the yard'), () => {
      if (rep) { toast(LG('대표 강아지는 늘 마당에 있어요', 'Your leader always stays in the yard')); return; }
      if (d.yard) d.yard = false; else { if (yardCount() >= YARD_MAX) { toast(LG('마당은 5마리까지', 'Up to 5 dogs in the yard')); return; } d.yard = true; }
      writeSave(); }, { small: true, name: inYard ? 'yard-in' : 'yard-out' });
    uiBtn(232, 534, 100, 50, '✏️', LG('이름', 'Name'), () => askText(LG('이 개의 이름은?', 'Name this dog'), d.name, 10, v => { d.name = v; if (rep) save.name = v; writeSave(); }), { small: true });
    uiBtn(28, 592, VW - 56, 56, rep ? '✓' : '★', rep ? LG('지금 대표 강아지', 'Current leader') : LG('대표로 고르기', 'Make leader'), () => { if (!rep) { setRep(d); toast(LG(dogLabel(d) + '이(가) 대표가 됐어요!', dogLabel(d) + ' is now your leader!')); } },
      { col: rep ? '#b8e0a0' : '#ffd76a', sub: LG('마당·들판·대회에 나가요', 'Goes to yard, field and trials'), name: rep ? 'rep-current' : 'rep-pick' });
    uiBtn(28, 656, VW - 56, 50, '◀', LG('개집으로', 'Back to kennel'), () => openScr('kennel'), { col: '#e8dcc4', small: true });
  },
};
// 텍스트 묻기 (이름·비밀 코드): index.html 의 nameBox 를 같이 씀
function askText(q, val, max, cb) {
  G.askCb = cb; nameQ.textContent = q; nameIn.value = val || ''; nameIn.maxLength = max || 10; nameIn.placeholder = '';
  nameOk.textContent = LG('확인', 'OK'); nameBox.style.display = 'block'; setTimeout(() => nameIn.focus(), 50);
}
function onResync() { if (G.mode === 'yard') toYard(); } // 옛 키가 바뀌어 다시 합친 뒤 마당 새로
