// port3.js — port3 (12/31): 견종별 판 실력·숨은 능력 판 효과 · 띵동 분양 · 타이틀 1초 · 새 앱 이사 묻기 · 쓰담 털 움직임
//  · 📮 주인장에게 쪽지 (고른 말 + 게임 그림판, 어른 확인) · 우편함·편지 · 👪 보호자 코너 · 🎁 선물 코드 강아지
// 옛 판: 자료.js 견종표·계수()·숨은능력표·차분도() · 게임.js 짖기() · 화면.js S0/S1(165~200)·S15(1212~1258)·쓰담(725~768) · 이사.js 시작()
// 전역 이름은 herdK · bootStart · PARENT_MAIL · P3* · p3* 만 씀 (다른 파일과 안 겹치게)
'use strict';

// =====================================================================
// A. 견종별 판 실력 (옛 계수: 속도·겁·짖기범위) + 숨은 능력 판 효과
// =====================================================================
// 옛 판: 속도 = 견종×(1+(레벨-1)×0.03)×기분(≥70 ×1.1)×숨은. 새판 들판은 넓고 빨라서 레벨 몫은 절반(0.015)·0.78~1.5 로 묶음.
// 겁 = 양이 이 개를 무서워하는 거리 (옛 도주반경 = 38×겁). 짖기범위 = 짖는 거리. 짖음 높은 개(코기·골든·삽살)는 쉼이 짧음(옛 0.8 vs 1.1).
// 대회장은 옛 「도전 대회는 모두 같은 실력」(11/27 형) 처럼 보더콜리 기준.
const P3_HID_FX = { 보더콜리: { bark: 1.3 }, 코기: { calm: 0.3 }, 골든리트리버: { cd: 0.5 }, 진도견: { run: 1.2 }, 삽살개: {}, 저먼셰퍼드: { run: 1.1, bark: 1.1 } }; // 삽살개 「쫓기」는 field2.js barkWolves
const P3_FAST_BARK = { 코기: 1, 골든리트리버: 1, 삽살개: 1 };
const P3_HK0 = Object.freeze({ run: 1, bark: 1, fear: 1, cd: 1, jit: 0.5 });
const p3clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function herdK() {
  if (G.mode !== 'field' || !save.dog) return P3_HK0;
  const d = save.dog, b = BREED[d.breed] || BREED.보더콜리, h = hiddenOpen(d) ? (P3_HID_FX[d.breed] || {}) : {};
  const lv = Math.min(LEVEL_MAX, Math.max(1, d.level | 0)), calm = (Math.min(15, lv) - 1) / 14 + (h.calm || 0); // 옛 차분도()
  return {
    run: p3clamp(b.속도 * (1 + (lv - 1) * 0.015) * (d.mood >= 70 ? 1.05 : 1) * (h.run || 1), 0.78, 1.5),
    bark: p3clamp(b.짖기범위 * (h.bark || 1), 0.8, 1.65),
    fear: p3clamp(b.겁, 0.8, 1.3),
    cd: (P3_FAST_BARK[d.breed] ? 0.75 : 1) * (h.cd || 1),
    jit: 0.5 * (1 - 0.5 * Math.min(1.3, calm)), // 차분할수록 달려도 덜 흩어짐 (옛 코기 「느긋」 +0.3)
  };
}
const P3_HID_DESC = { 보더콜리: ['짖는 거리 ×1.3', 'Bark reach ×1.3'], 코기: ['양이 덜 흩어져요', 'Sheep scatter less'], 골든리트리버: ['짖기 쉼 절반', 'Bark rest halved'],
  진도견: ['빠르기 ×1.2', 'Speed ×1.2'], 삽살개: ['짖으면 늑대가 물러가요', 'Barking drives wolves off'], 저먼셰퍼드: ['빠르기·짖기 ×1.1', 'Speed & bark ×1.1'] };

// =====================================================================
// 저장 (따로 키: 우편함 번호·보낸 쪽지·받은 편지·선물 코드)
// =====================================================================
const P3_KEY = '양몰이_새판_우편', P3_ART_KEY = '양몰이_새판_선물그림';
if (params.has('new')) { try { localStorage.removeItem(P3_KEY); localStorage.removeItem(P3_ART_KEY); } catch (e) {} }
const P3 = (() => { const d = { box: '', sent: [], letters: {}, lastPoll: 0, gifts: {}, draft: { s: 0, png: '' }, ding: '' };
  const v = readJSON(P3_KEY) || {}; for (const k in d) if (v[k] === undefined) v[k] = d[k]; return v; })();
function p3Write() { try { localStorage.setItem(P3_KEY, JSON.stringify(P3)); } catch (e) { try { P3.draft.png = ''; localStorage.setItem(P3_KEY, JSON.stringify(P3)); } catch (e2) {} } }
function p3Box() { // 설치마다 아무 뜻 없는 우편함 번호 (이름·기기 정보 X)
  if (!/^[a-z0-9]{16}$/.test(P3.box)) { const a = 'abcdefghijkmnpqrstuvwxyz23456789', b = new Uint8Array(16); crypto.getRandomValues(b); P3.box = Array.from(b, x => a[x % a.length]).join(''); p3Write(); }
  return P3.box;
}
const P3_API = params.get('noteapi') || 'https://api.ledeuxions.com';
const P3_GIFT_BASE = params.get('giftbase') || 'https://ledeuxions.com';
const PARENT_MAIL = 'TODO@ledeuxions.com'; // 형이 아직 안 고름 — 정하면 여기만 바꿈
const P3_TITLE = !navigator.webdriver || params.get('title') === '1';
const P3_DING = !navigator.webdriver || params.get('ding') === '1'; // 띵동도 시험 기계에선 ?ding=1 일 때만 (옛 시험의 첫 팝업 = 출석)
const P3_DAY_MS = 86400000;

// 글 줄 나누기 (캔버스)
function p3wrap(s, maxW, size) {
  ctx.font = 'bold ' + size + 'px -apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif'; const out = [];
  for (const para of String(s || '').split('\n')) { let line = '';
    for (const ch of Array.from(para)) { const t = line + ch;
      if (ctx.measureText(t).width > maxW && line) { const sp = line.lastIndexOf(' ');
        if (sp > 0 && line.length - sp < 12) { out.push(line.slice(0, sp)); line = line.slice(sp + 1) + ch; } else { out.push(line); line = ch; } }
      else line = t; }
    out.push(line); }
  return out;
}
function p3para(s, x, y, maxW, size, col, lh, align) { const L = p3wrap(s, maxW, size); L.forEach((t, i) => ltxt(t, align === 'center' ? x + maxW / 2 : x, y + i * (lh || size + 6), size, col, align)); return y + L.length * (lh || size + 6); }
function p3date(t) { const d = new Date(t); return LANG === 'ko' ? (d.getMonth() + 1) + '월 ' + d.getDate() + '일' : (d.getMonth() + 1) + '/' + d.getDate(); }
function p3jingle(kind) { try { if (kind === 'ding') sfx.ding(); else sfx.mail(); } catch (e) {} } // softui: 옛 세모파 → 부드러운 파일 소리

// =====================================================================
// 타이틀 1초 · 새 앱 첫 켬 「이사 오셨나요?」 · 처음이면 바로 1판
// =====================================================================
function p3MoveAskNeeded() {
  if (!(APP_NATIVE || params.get('newapp') === '1')) return false;
  let inst = {}; try { inst = JSON.parse(localStorage.getItem('양몰이_이사') || '{}') || {}; } catch (e) {}
  if (window.__P3_FRESH && !inst.빈시작) { inst.빈시작 = 1; try { localStorage.setItem('양몰이_이사', JSON.stringify(inst)); } catch (e) {} } // 고르기 전에 꺼도 다음에 또 물음 (옛 이사.시작)
  return !!inst.빈시작 && !inst.물음 && today() < MOVE_END;
}
function bootStart() {
  if (p3MoveAskNeeded()) { openScr('p3move'); return; }
  if (!save.onboarded) { startRound(1); return; } // 처음 온 사람은 지금처럼 바로 들판
  if (P3_TITLE) { openScr('p3title'); return; }
  toYard();
}
SCR.p3title = {
  update() { if (G.scrT > 1.0) toYard(); },
  draw() {
    G.ui.push({ x: 0, y: 0, w: VW, h: VH, fn: () => toYard(), label: 'title-skip' });
    ctx.fillStyle = 'rgba(28,37,64,0.55)'; ctx.fillRect(0, 0, VW, VH);
    ctx.fillStyle = '#f6e7b0'; ctx.beginPath(); ctx.arc(276, 150, 30, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = 'rgba(28,37,64,0.9)'; ctx.beginPath(); ctx.arc(290, 140, 26, 0, Math.PI * 2); ctx.fill();
    const up = Math.round(Math.sin(G.scrT * 5) * 3);
    ltxt(LG('양몰이', 'Sheepdog'), VW / 2, 250 + up, 46, '#fff8e8', 'center');
    ltxt(LG('달빛 목장', 'Moonlight Farm'), VW / 2, 310, 20, '#ffe9a0', 'center');
    shadow(VW / 2, 470, 40); drawDogAt(save.dog, 0, Math.floor(G.time * 3), VW / 2, 472, dogFSOf(save.dog) === 48 ? 2 : 3, false);
    ltxt(LG('톡 하면 바로 시작', 'Tap to start'), VW / 2, 540, 14, '#e8dcc4', 'center');
    ctx.fillStyle = '#ffe9a0'; ctx.fillRect(VW / 2 - 60, 572, Math.round(120 * Math.min(1, G.scrT / 1.0)), 4);
  },
};
SCR.p3move = { // 옛 이사.넣기창(true): 새 앱을 처음 켰고 저장이 비었을 때 한 번
  draw() {
    topBar(); box(20, 70, VW - 40, 560, '#fff8e8');
    ltxt(LG('📦 이사 오셨나요?', '📦 Moving in?'), VW / 2, 92, 20, '#3a2a1e', 'center');
    if (MOVE.st === 'done') {
      p3para(LG('이사 끝! 강아지랑 진행이 그대로 왔어요. 🦴50 감사 선물도 넣었어요.', 'Move complete! Your dogs and progress are here, plus a 🦴50 thank-you gift.'), 40, 150, VW - 80, 15, '#3a2a1e', 22);
      uiBtn(50, 520, VW - 100, 60, '🏠', LG('마당으로', 'To the yard'), () => toYard(), { name: 'move-ask-yard' }); return;
    }
    let y = p3para(LG('예전 앱이나 크롬에서 양몰이를 했다면, 그때 받은 6글자 이사 코드를 넣어 주세요. 강아지랑 진행이 그대로 와요.', 'If you played in the old app or in Chrome, enter the 6-letter move code you got there. Your dogs and progress come with you.'), 40, 140, VW - 80, 14, '#3a2a1e', 22);
    uiBtn(50, y + 20, VW - 100, 60, '⌨', MOVE.busy ? LG('가져오는 중…', 'Loading…') : LG('이사 코드 넣기', 'Enter move code'), () => { if (!MOVE.busy) askText(LG('이사 코드 6글자', '6-letter move code'), '', 6, v => { if (v) movePut(v); }); }, { name: 'move-ask-put' });
    if (MOVE.err) p3para(MOVE.err, 40, y + 96, VW - 80, 12, '#b03a2e', 18);
    uiBtn(50, 470, VW - 100, 60, '🐣', LG('처음 시작할래요', "I'm new — start fresh"), () => p3FreshStart(), { col: '#e8dcc4', sub: LG('감사 선물 🦴100', 'Thank-you gift 🦴100'), name: 'move-ask-fresh' });
    ltxt(LG('코드는 나중에 ⚙ 설정 → 📦 에서도 넣을 수 있어요', 'You can also enter a code later in ⚙ → 📦'), VW / 2, 560, 11, '#7a6a58', 'center');
  },
};
function p3FreshStart() { // 옛 이사.처음시작: 감사 선물 50 + 뽑기 5번 몫 50 (설치마다 한 번)
  let inst = {}; try { inst = JSON.parse(localStorage.getItem('양몰이_이사') || '{}') || {}; } catch (e) {}
  inst.물음 = 1; let gift = 0; if (!inst.선물) { gift = 100; save.bones = (save.bones || 0) + gift; inst.선물 = 1; writeSave(); }
  try { localStorage.setItem('양몰이_이사', JSON.stringify(inst)); } catch (e) {}
  if (gift) { sfx.win(); P3.freshGift = gift; }
  if (save.onboarded) toYard(); else startRound(1);
}

// =====================================================================
// 띵동 분양 (옛 S15): 처음 마당에 오면 문 앞 상자 → 톡 → 강아지가 「우리 식구」
// =====================================================================
const p3_toYard = toYard;
toYard = function (msg) {
  p3_toYard(msg);
  const v = save.v5 || {};
  if (AUTO_POP && P3_DING && !P3.ding && !v.분양봄 && !(+v.최고탄 > 0) && save.dogs.length === 1) {
    if (G.pop) { (G.popQ = G.popQ || []).unshift(G.pop); } G.pop = { k: 'p3ding', t0: G.time, open: 0 }; p3jingle('ding');
  }
  if (P3.freshGift) { say(LG('🎁 감사 선물 🦴' + P3.freshGift + ' 받았어요!', '🎁 Thank-you gift: 🦴' + P3.freshGift), 4); P3.freshGift = 0; }
  p3LettersOnYard();
};
const p3_drawPop = drawPop;
drawPop = function () {
  const p = G.pop;
  if (p && p.k === 'p3ding') { p3DrawDing(p); return; }
  if (p && p.k === 'p3letter') { p3DrawLetterPop(p); return; }
  p3_drawPop();
};
function p3DrawDing(p) {
  G.ui.length = 0; ctx.fillStyle = 'rgba(15,12,10,0.66)'; ctx.fillRect(0, 0, VW, VH);
  box(30, 170, VW - 60, 420, '#fff8e8');
  // 문
  ctx.fillStyle = '#7a5230'; ctx.fillRect(110, 214, 140, 190); ctx.fillStyle = '#a8763e'; ctx.fillRect(118, 222, 124, 182); ctx.fillStyle = '#ffd76a'; ctx.fillRect(226, 312, 8, 8);
  ctx.fillStyle = '#5a3a20'; ctx.fillRect(96, 404, 168, 8);
  const t = G.time - p.t0;
  if (!p.open) {
    ltxt(LG('🔔 띵동!', '🔔 Ding-dong!'), VW / 2, 186, 20, '#3a2a1e', 'center');
    const sh = Math.floor(t * 8) % 4 === 0 ? 2 : 0; // 상자가 들썩
    ctx.fillStyle = '#2a1e16'; ctx.fillRect(128 + sh, 340, 104, 66); ctx.fillStyle = '#d8a860'; ctx.fillRect(131 + sh, 343, 98, 60); ctx.fillStyle = '#b88848'; ctx.fillRect(131 + sh, 343, 98, 12); ctx.fillStyle = '#e8c890'; ctx.fillRect(176 + sh, 343, 8, 60);
    ltxt('?', 180 + sh, 368, 18, '#5a3a20', 'center');
    ltxt(LG('문 앞에 상자가 있어요. 톡 열어 봐요!', 'A box at the door. Tap to open!'), VW / 2, 430, 14, '#3a2a1e', 'center');
    if (Math.floor(t * 3) % 2 === 0) ltxt('👆', 236, 380, 22, '#000');
    uiBtn(60, 500, VW - 120, 60, '📦', LG('상자 열기', 'Open the box'), () => { p.open = 1; p.t1 = G.time; sfx.bark(); VIB([30, 40, 60]); hearts(180, 340, 8); sparkle(180, 360, 16); }, { name: 'ding-open' });
    return;
  }
  const u = Math.min(1, (G.time - p.t1) / 0.5), hop = Math.round(Math.sin(Math.min(1, u) * Math.PI) * 26);
  ctx.fillStyle = '#2a1e16'; ctx.fillRect(128, 360, 104, 46); ctx.fillStyle = '#d8a860'; ctx.fillRect(131, 363, 98, 40);
  ctx.fillStyle = '#b88848'; ctx.fillRect(110, 352, 26, 10); ctx.fillRect(224, 352, 26, 10); // 열린 날개
  drawDogAt(save.dog, u >= 1 ? 5 : 0, Math.floor(G.time * 4), VW / 2, 372 - hop, dogFSOf(save.dog) === 48 ? 2 : 3, false);
  ltxt(LG('🐶 강아지가 왔어요!', '🐶 A puppy arrived!'), VW / 2, 186, 20, '#3a2a1e', 'center');
  p3para(LG(dogName() + '이(가) 오늘부터 우리 식구예요. 잘 부탁해요!', dogName() + ' is part of the family now. Take good care!'), 50, 424, VW - 100, 14, '#3a2a1e', 20, 'center');
  uiBtn(60, 500, VW - 120, 60, '♥', LG('좋아요!', 'Yay!'), () => { P3.ding = today(); p3Write(); save.v5.분양봄 = true; writeSave(); popNext(); }, { name: 'ding-ok' });
}

// =====================================================================
// 쓰담 털 움직임 (옛 부위별 털·기댐): 머리 · 턱 · 몸 — 문지르는 쪽으로 기대고 털이 날림
// =====================================================================
const P3_FUR = { 보더콜리: '#f4f0e6', 코기: '#e0a458', 골든리트리버: '#e6b85c', 진도견: '#f2e6c8', 삽살개: '#8a7b6a', 저먼셰퍼드: '#6a5038' };
const p3_yardMove = yardMove;
yardMove = function (x, y) {
  p3_yardMove(x, y);
  const P = YP().press; if (!P || !P.over) return; const o = P.over, cx = ox(o), cy = oy(o);
  const part = y < cy - 30 ? 'head' : (y < cy - 20 && Math.abs(x - cx) < 14) ? 'chin' : 'body';
  o.lean = p3clamp(Math.round((x - cx) / 7), -3, 3); o.leanT = 0.35; o.rubPart = part;
  o.furAcc = (o.furAcc || 0) + 1;
  if (o.furAcc % 3 === 0) { const col = (o.ref.coat | 0) === 1 ? '#5a4030' : P3_FUR[o.ref.breed] || '#e8dcc4';
    spawn(x + (Math.random() - 0.5) * 8, y, (Math.random() - 0.5) * 40, part === 'chin' ? 10 : -25 - Math.random() * 20, 0.6, { g: 50, c: col, s: 2 }); }
  if (o.furAcc % 14 === 0) addText(cx + (part === 'head' ? -10 : 12), cy - (part === 'head' ? 64 : 50), part === 'head' ? '♪' : part === 'chin' ? '♥' : '~');
};
const p3_updateYard = updateYard;
updateYard = function (dt) { p3_updateYard(dt); for (const o of yardDogs()) if (o.leanT > 0) o.leanT -= dt; P3M.t += dt; if (P3M.fly) P3M.fly.t += dt; };

// =====================================================================
// 📮 우편함 (마당 왼쪽, 사람 집 아래) · 편지 오는 모습
// =====================================================================
const P3M = { x: 22, y: 254, t: 0, fly: null }; // 우편함 그림 왼쪽 위
const P3_MAILBOX = (() => { // 12×22 칸 ×2 · 두 칸: 깃발 내림 / 올림 (색이 아니라 모양으로 「편지 옴」)
  const rows = f => ['..XXXXXXXX' + (f ? 'RR' : '..'), '.XBBBBBBBBX' + (f ? 'R' : '.'), 'XBBBBBBBBBBX', 'XBBKKKKKKBBX', 'XBBBBBBBBBBX', 'XBBBBBBBBBBX', 'XBBBBBBBBBB' + (f ? 'X' : 'R'), 'XBBBBBBBBBB' + (f ? 'X' : 'R'), 'XXXXXXXXXXXX',
    '....XWWX....', '....XWWX....', '....XWWX....', '....XWWX....', '....XWWX....', '....XWWX....', '....XWWX....', '....XWWX....', '....XWWX....', '....XWWX....', '...XXWWXX...', '..GGGGGGGG..', '.GGGGGGGGGG.'];
  const pal = { X: '#2a1e16', B: '#4a7ab8', K: '#1c2a40', W: '#8a5a30', R: '#e04848', G: '#4f8531' };
  const a = pixCanvas(rows(0), pal, 2), b = pixCanvas(rows(1), pal, 2), c = document.createElement('canvas'); c.width = 48; c.height = 44;
  const g = c.getContext('2d'); g.drawImage(a, 0, 0); g.drawImage(b, 24, 0); return c; })();
const P3_ENV = hiCanvas(20, 12, 4, g => { g.lineJoin = 'round'; g.lineCap = 'round'; g.beginPath(); g.moveTo(3, 1); g.arcTo(19, 1, 19, 11, 2); g.arcTo(19, 11, 1, 11, 2); g.arcTo(1, 11, 1, 1, 2); g.arcTo(1, 1, 19, 1, 2); g.closePath(); // softfx: 매끈한 편지 봉투 (옛 20×12 자리)
  g.fillStyle = '#fff8e8'; g.fill(); g.lineWidth = 1.8; g.strokeStyle = '#2a1e16'; g.stroke(); g.lineWidth = 1.4; g.beginPath(); g.moveTo(2.6, 2.4); g.lineTo(10, 7.6); g.lineTo(17.4, 2.4); g.stroke(); });
function p3Unread() { return Object.values(P3.letters).filter(l => !l.read).length; }
const p3_drawYardExtras = drawYardExtras;
drawYardExtras = function () {
  p3_drawYardExtras();
  const flag = p3Unread() > 0 && !(P3M.fly && P3M.fly.t < 1.6), bounce = P3M.fly && P3M.fly.t >= 1.6 && P3M.fly.t < 2.1 ? Math.round(Math.sin((P3M.fly.t - 1.6) / 0.5 * Math.PI) * 4) : 0;
  if (!(typeof hdMailbox === 'function' && hdMailbox(flag, P3M.x, P3M.y - bounce))) ctx.drawImage(P3_MAILBOX, flag ? 24 : 0, 0, 24, 44, P3M.x, P3M.y - bounce, 24, 44); // hd3: 매끈한 우편함 (없으면 옛 픽셀)
  if (flag && Math.floor(G.time * 2) % 2 === 0) bubble(P3M.x + 12, P3M.y - 8, '✉');
  if (P3M.fly && P3M.fly.t < 1.6) { const k = P3M.fly.t / 1.6, sx = VW + 20, sy = 80, ex = P3M.x + 2, ey = P3M.y + 4, x = sx + (ex - sx) * k, y = sy + (ey - sy) * k - Math.sin(k * Math.PI) * 70;
    smoothDraw(P3_ENV, 0, 0, P3_ENV.width, P3_ENV.height, Math.round(x), Math.round(y), 20, 12); if (Math.floor(G.time * 10) % 2) softFx(Math.round(x) + 23.5, Math.round(y) + 5.5, 5, '#ffe9a0', 'star4', 0, 1, false); }
  if (P3M.fly && P3M.fly.t > 2.4) P3M.fly = null;
};
const p3_yardDown = yardDown;
yardDown = function (x, y) {
  if (x >= P3M.x - 8 && x < P3M.x + 32 && y >= P3M.y - 14 && y < P3M.y + 46) { sfx.click(); openScr('p3mail'); return true; }
  return p3_yardDown(x, y);
};
function p3LettersOnYard() { // 마당에 올 때: 안 본 편지가 막 왔으면 날아오는 모습, 가끔 새 편지 확인
  const fresh = Object.values(P3.letters).filter(l => !l.read && !l.shown);
  if (fresh.length) { fresh.forEach(l => { l.shown = 1; }); p3Write(); P3M.fly = { t: 0 }; p3jingle('mail'); say(LG('📮 주인장에게서 편지가 왔어요!', '📮 A letter from the ranch keeper!'), 4); }
  p3Poll(false);
}

// ---------- 서버: 편지 가져오기 ----------
async function p3Poll(force) {
  if (!P3.box || !P3.sent.length) return 0; // 쪽지를 한 번도 안 보냈으면 묻지 않음
  if (!force && Date.now() - P3.lastPoll < 20 * 60000) return 0;
  P3.lastPoll = Date.now(); p3Write();
  try {
    const r = await fetch(P3_API + '/sheepdog/letters?box=' + encodeURIComponent(P3.box), { cache: 'no-store' }); if (!r.ok) return -1;
    const j = await r.json(); let n = 0;
    for (const l of (j.letters || [])) { if (!l || !l.id || P3.letters[l.id]) continue;
      P3.letters[l.id] = { text: String(l.text || '').slice(0, 600), gift: l.gift && typeof l.gift === 'object' ? { bones: Math.min(20, l.gift.bones | 0), coins: Math.min(50, l.gift.coins | 0) } : null, at: +l.at || Date.now(), read: false, claimed: false }; n++; }
    const cut = Date.now() - 30 * P3_DAY_MS; for (const k in P3.letters) if (P3.letters[k].at < cut) delete P3.letters[k]; // 30일 지나면 기기에서도 지움
    p3Write();
    if (n && G.mode === 'yard') p3LettersOnYard();
    return n;
  } catch (e) { return -1; }
}

// =====================================================================
// ✉ 쪽지: 고른 말 (자유 글 없음) + 게임 그림판 (사진·카메라 없음)
// =====================================================================
const P3_SENTENCES = [ // id = 자리 + 1. 서버 sheepdog_note.js 와 같은 차례 (바꾸면 둘 다)
  ['우리 강아지 최고예요 🐶', 'My dog is the best 🐶'], ['대회 1등 했어요! 🏆', 'I won first place! 🏆'], ['양 이름 지어 주세요 🐑', 'Please name a sheep 🐑'],
  ['강아지가 너무 귀여워요 💕', 'The dogs are so cute 💕'], ['재미있어요! 고마워요 😊', "It's fun! Thank you 😊"], ['주인장님 안녕하세요 👋', 'Hello, ranch keeper 👋'],
  ['제 그림 봐 주세요 🎨', 'Please look at my drawing 🎨'], ['늑대가 무서워요 🐺', 'The wolves are scary 🐺'], ['양들이 말을 안 들어요 😅', "The sheep won't listen 😅"],
  ['30판 다 깼어요! ⭐', 'I cleared all 30 stages! ⭐'], ['새 강아지 만들어 주세요 🐕', 'Please make a new dog 🐕'], ['새 판 더 만들어 주세요 🗺', 'Please make more stages 🗺'],
  ['강아지 집이 예뻐요 🏠', 'The dog houses are pretty 🏠'], ['오늘도 산책했어요 🚶', 'I went for a walk today 🚶'], ['공 놀이가 제일 좋아요 ⚾', 'Fetch is my favorite ⚾'],
  ['양 꾸미기 재미있어요 🎀', 'Dressing up sheep is fun 🎀'], ['밤에 강아지가 자요 🌙', 'My dog sleeps at night 🌙'], ['비 오는 날 목욕시켰어요 🛁', 'I gave a bath on a rainy day 🛁'],
  ['고양이도 나오면 좋겠어요 🐱', 'I wish there were cats too 🐱'], ['새해 복 많이 받으세요 🎍', 'Happy New Year 🎍'], ['메리 크리스마스! 🎄', 'Merry Christmas! 🎄'], ['사랑해요 ❤', 'Love you ❤']];
const P3C = { pg: 0, st: '', err: '', adult: null, busy: false };
SCR.p3mail = {
  draw() {
    topBar(); ltxt(LG('📮 우편함', '📮 Mailbox'), VW / 2, 44, 18, '#fff', 'center');
    const L = Object.entries(P3.letters).sort((a, b) => b[1].at - a[1].at).slice(0, 6);
    box(16, 72, VW - 32, 470, '#fff8e8');
    if (!L.length) { ltxt('✉', VW / 2, 150, 40, '#000', 'center'); p3para(LG('아직 편지가 없어요. 주인장에게 쪽지를 보내 볼까요? 답장은 며칠 걸릴 수 있어요.', 'No letters yet. Send the ranch keeper a note? Replies can take a few days.'), 40, 220, VW - 80, 14, '#3a2a1e', 22, 'center'); }
    L.forEach(([id, l], i) => uiBtn(28, 86 + i * 74, VW - 56, 66, l.read ? '📄' : '💌', p3wrap(l.text, 220, 14)[0] + (p3wrap(l.text, 220, 14).length > 1 ? '…' : ''), () => openScr('p3letter', id),
      { small: true, sub: p3date(l.at) + (l.read ? '' : LG(' · 새 편지', ' · new')) + (l.gift && !l.claimed && (l.gift.bones || l.gift.coins) ? ' 🎁' : ''), col: l.read ? '#efe6d2' : '#ffe9a8', name: 'letter ' + id }));
    ltxt(LG('보낸 쪽지 ', 'Notes sent ') + P3.sent.length + LG('장 · 편지는 30일 뒤 지워져요', ' · letters vanish after 30 days'), VW / 2, 516, 11, '#7a6a58', 'center');
    uiBtn(24, 556, VW - 48, 60, '✉', LG('주인장에게 쪽지 쓰기', 'Write to the ranch keeper'), () => { P3C.st = ''; P3C.err = ''; openScr('p3compose'); }, { name: 'mail-write' });
    uiBtn(24, 626, 150, 46, '🔄', LG('편지 확인', 'Check mail'), async () => { const n = await p3Poll(true); toast(n > 0 ? LG('새 편지 ' + n + '장!', n + ' new!') : n < 0 ? LG('인터넷이 안 되나 봐요', 'Looks like you are offline') : P3.sent.length ? LG('아직 새 편지가 없어요', 'No new letters yet') : LG('쪽지를 먼저 보내 봐요', 'Send a note first')); }, { small: true, name: 'mail-check' });
    uiBtn(186, 626, 150, 46, '🗑', LG('내 쪽지 지우기', 'Delete my notes'), () => { P3C.forget = adultNew(); }, { small: true, col: '#e8dcc4', name: 'mail-forget', off: !P3.sent.length, offFn: () => toast(LG('보낸 쪽지가 없어요', 'No notes sent')) });
    backBtn();
    if (P3C.forget) drawAdult(P3C.forget, () => { P3C.forget = null; p3Forget(); }, () => { P3C.forget = null; });
  },
};
SCR.p3letter = {
  draw() {
    const id = G.scrArg, l = P3.letters[id]; if (!l) { openScr('p3mail'); return; }
    if (!l.read) { l.read = true; l.shown = 1; p3Write(); }
    topBar(); box(20, 52, VW - 40, 600, '#fffaf0');
    for (let y = 145; y < 570; y += 26) { ctx.fillStyle = '#efe2c8'; ctx.fillRect(36, y, VW - 72, 1); }
    ltxt(LG('💌 주인장이 보낸 편지', '💌 From the ranch keeper'), VW / 2, 70, 17, '#7a3a1a', 'center');
    ltxt(p3date(l.at), VW / 2, 96, 12, '#8a6a4a', 'center');
    p3para(l.text, 40, 124, VW - 80, 15, '#3a2a1e', 26);
    const g = l.gift, has = g && (g.bones || g.coins);
    if (has) {
      const t = (g.bones ? '🦴' + g.bones + ' ' : '') + (g.coins ? '💰' + g.coins : '');
      if (l.claimed) ltxt(LG('🎁 받았어요 ✓ ', '🎁 Received ✓ ') + t, VW / 2, 596, 14, '#3a2a1e', 'center');
      else uiBtn(60, 584, VW - 120, 54, '🎁', LG('선물 받기 ', 'Open gift ') + t, () => { if (l.claimed) return; l.claimed = true; save.bones = (save.bones || 0) + (g.bones | 0); save.coins += g.coins | 0; writeSave(); p3Write(); sfx.win(); VIB([40, 30, 60]); sparkle(VW / 2, 560, 18); hearts(VW / 2, 560, 5); }, { name: 'letter-gift' });
    }
    backBtn(() => openScr('p3mail'), LG('우편함으로', 'Back to mailbox'));
  },
};
SCR.p3compose = {
  draw() {
    topBar(); ltxt(LG('✉ 주인장에게 쪽지', '✉ Note to the ranch keeper'), VW / 2, 42, 18, '#fff', 'center');
    ltxt(LG('하고 싶은 말을 하나 골라요', 'Pick one thing to say'), VW / 2, 66, 12, '#e8dcc4', 'center');
    const per = 7, pages = Math.ceil(P3_SENTENCES.length / per), pg = Math.min(P3C.pg, pages - 1);
    P3_SENTENCES.slice(pg * per, pg * per + per).forEach((s, i) => { const id = pg * per + i + 1, on = P3.draft.s === id;
      uiBtn(20, 88 + i * 52, VW - 40, 46, on ? '✓' : '', LG(s[0], s[1]), () => { P3.draft.s = on ? 0 : id; p3Write(); }, { small: true, sel: on, col: on ? '#ffe9a8' : '#fff8e8', name: 'sent ' + id }); });
    uiBtn(20, 456, 100, 40, '◀', '', () => { P3C.pg = Math.max(0, pg - 1); }, { small: true, off: pg === 0, name: 'sent-prev' });
    ltxt((pg + 1) + ' / ' + pages, VW / 2, 468, 14, '#fff', 'center');
    uiBtn(VW - 120, 456, 100, 40, '▶', '', () => { P3C.pg = Math.min(pages - 1, pg + 1); }, { small: true, off: pg >= pages - 1, name: 'sent-next' });
    // 그림 (골라도 되고 안 해도 됨)
    ctx.fillStyle = '#2a1e16'; ctx.fillRect(20, 508, 86, 106); ctx.fillStyle = '#fff'; ctx.fillRect(23, 511, 80, 100);
    const im = p3DraftImg(); if (im) { ctx.imageSmoothingEnabled = false; ctx.drawImage(im, 23, 511, 80, 100); } else ltxt('🎨', 63, 548, 22, '#000', 'center');
    uiBtn(116, 508, VW - 136, 52, '🎨', im ? LG('그림 고치기', 'Edit drawing') : LG('그림도 그릴래요', 'Add a drawing'), () => openScr('p3draw'), { small: true, sub: LG('안 그려도 돼요', 'Optional'), name: 'compose-draw' });
    if (im) uiBtn(116, 568, VW - 136, 42, '✕', LG('그림 빼기', 'Remove drawing'), () => { P3.draft.png = ''; P3D.cv = null; p3Write(); }, { small: true, col: '#e8dcc4', name: 'compose-nodraw' });
    const sel = P3.draft.s ? LG(P3_SENTENCES[P3.draft.s - 1][0], P3_SENTENCES[P3.draft.s - 1][1]) : '';
    uiBtn(20, 630, VW - 40, 60, '📮', LG('보내기', 'Send'), () => { P3C.st = ''; P3C.err = ''; openScr('p3send'); }, { off: !P3.draft.s, offFn: () => toast(LG('말을 먼저 골라요', 'Pick something to say first')), sub: sel || LG('말을 골라 주세요', 'Pick a line'), name: 'compose-send' });
    backBtn(() => openScr('p3mail'), LG('우편함으로', 'Back to mailbox'));
  },
};
SCR.p3send = { // 보내기 전에: 안전 알림 + 어른 확인 (놀이 시간 제한과 같은 숫자판)
  draw() {
    topBar(); box(16, 48, VW - 32, 632, '#fff8e8');
    if (P3C.st === 'sent') {
      ltxt('📮', VW / 2, 110, 44, '#000', 'center');
      ltxt(LG('보냈어요!', 'Sent!'), VW / 2, 180, 22, '#3a2a1e', 'center');
      p3para(LG('주인장이 읽고 게임 안 우편함으로 답장을 보낼 수도 있어요. 며칠 걸릴 수 있어요. 쪽지는 30일 뒤 저절로 지워져요.', 'The ranch keeper may write back to your in-game mailbox. It can take a few days. Notes are deleted after 30 days.'), 40, 230, VW - 80, 14, '#3a2a1e', 22, 'center');
      uiBtn(50, 560, VW - 100, 60, '🏠', LG('마당으로', 'To the yard'), () => toYard(), { name: 'send-done' }); return;
    }
    ltxt(LG('보내기 전에 같이 읽어요 👀', 'Read this together first 👀'), VW / 2, 64, 17, '#3a2a1e', 'center');
    const rules = LG('🧒 어른과 같이 보내요.\n🙈 그림에 이름·학교·주소·전화번호를 쓰지 않아요.\n🐶 사람 얼굴 말고 강아지·양을 그려요.\n👀 쪽지는 주인장만 봐요. 다른 친구에게는 안 보여요.\n🗑 쪽지와 그림은 30일 뒤 저절로 지워져요.\n📵 사진·카메라·글자 쓰기는 없어요. 고른 말과 그림만 가요.',
      '🧒 Send this with a grown-up.\n🙈 No names, schools, addresses or phone numbers in drawings.\n🐶 Draw dogs and sheep, not people\'s faces.\n👀 Only the ranch keeper sees notes. Other players never do.\n🗑 Notes and drawings are deleted after 30 days.\n📵 No photos, camera or typing — only your chosen line and drawing.');
    let y = 100; for (const r of rules.split('\n')) y = p3para(r, 34, y, VW - 68, 13, '#3a2a1e', 20) + 8;
    const sel = P3.draft.s ? LG(P3_SENTENCES[P3.draft.s - 1][0], P3_SENTENCES[P3.draft.s - 1][1]) : '';
    box(34, y + 4, VW - 68, 44, '#ffffff'); ltxt('“' + sel + '”', VW / 2, y + 18, 14, '#3a2a1e', 'center');
    const im = p3DraftImg(); if (im) { ctx.imageSmoothingEnabled = false; ctx.drawImage(im, VW / 2 - 32, y + 56, 64, 80); }
    if (P3C.err) p3para(P3C.err, 34, 530, VW - 68, 12, '#b03a2e', 18, 'center');
    uiBtn(40, 580, VW - 80, 60, '🔒', P3C.busy ? LG('보내는 중…', 'Sending…') : LG('어른 확인하고 보내기', 'Grown-up check & send'), () => { if (!P3C.busy) P3C.adult = adultNew(); }, { name: 'send-adult' });
    backBtn(() => openScr('p3compose'), LG('쪽지로', 'Back'));
    if (P3C.adult) drawAdult(P3C.adult, () => { P3C.adult = null; p3Send(); }, () => { P3C.adult = null; });
  },
};
async function p3Send() {
  if (P3C.busy || !P3.draft.s) return; P3C.busy = true; P3C.err = '';
  const png = P3.draft.png ? P3.draft.png.replace(/^data:image\/png;base64,/, '') : '';
  try {
    const r = await fetch(P3_API + '/sheepdog/note', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ box: p3Box(), sentenceId: P3.draft.s, drawing: png || null, lang: LANG, v: 1 }) });
    const j = await r.json().catch(() => ({}));
    if (r.status === 429) P3C.err = LG('오늘은 쪽지를 다 보냈어요 (하루 3장). 내일 또 보내요!', "That's all the notes for today (3 a day). Try tomorrow!");
    else if (!r.ok || !j.id) P3C.err = LG('잠깐 안 됐어요. 조금 뒤에 다시 눌러 주세요.', "Couldn't send. Please try again in a bit.");
    else { P3.sent.push({ id: j.id, s: P3.draft.s, at: Date.now(), pic: !!png }); P3.draft = { s: 0, png: '' }; P3D.cv = null; P3.lastPoll = 0; p3Write(); P3C.st = 'sent'; sfx.win(); VIB([40, 30, 60]); }
  } catch (e) { P3C.err = LG('인터넷이 안 되나 봐요. 연결하고 다시 보내 주세요. 쓴 쪽지는 그대로 있어요.', "Looks like you're offline. Your note is kept — try again when connected."); }
  P3C.busy = false;
}
async function p3Forget() { // 지우기 요청: 이 우편함의 쪽지·편지를 서버와 기기에서
  try { const r = await fetch(P3_API + '/sheepdog/forget', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ box: P3.box }) });
    if (!r.ok) throw new Error('x'); P3.sent = []; P3.letters = {}; P3.box = ''; p3Write(); toast(LG('다 지웠어요 ✓', 'All deleted ✓')); }
  catch (e) { toast(LG('인터넷이 연결되면 다시 눌러 주세요', 'Please try again when online')); }
}

// ---------- 🎨 그림판 (옛 draw.html 줄인 것: 160×200 칸, 색 8 · 굵기 3 · 지우개 · 강아지 도장 · 되돌리기 · 다 지우기) ----------
const P3_PAL = ['#2a1e16', '#ffffff', '#e04848', '#ff9a3a', '#ffd23f', '#57c27d', '#4f8fd0', '#a5743e'];
const P3_PAL_NAME = ['검정', '하양', '빨강', '주황', '노랑', '초록', '파랑', '갈색'];
const P3D = { cv: null, col: 0, size: 2, tool: 'pen', down: false, lx: 0, ly: 0, undo: null, R: { x: 20, y: 44, k: 2, w: 160, h: 200 } };
let p3DraftCache = null, p3DraftSrc = '';
function p3DraftImg() { if (P3D.cv) return P3D.cv; if (!P3.draft.png) return null; if (p3DraftSrc !== P3.draft.png) { p3DraftSrc = P3.draft.png; p3DraftCache = new Image(); p3DraftCache.src = P3.draft.png; } return p3DraftCache.complete ? p3DraftCache : null; }
function p3Canvas() {
  if (P3D.cv) return P3D.cv; const c = document.createElement('canvas'); c.width = P3D.R.w; c.height = P3D.R.h; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); const im = p3DraftImg(); if (im) g.drawImage(im, 0, 0);
  P3D.cv = c; return c;
}
function p3Snap() { const c = p3Canvas(); P3D.undo = c.getContext('2d').getImageData(0, 0, c.width, c.height); }
function p3Paint(x0, y0, x1, y1) { const g = p3Canvas().getContext('2d'); g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = P3D.tool === 'eraser' ? '#ffffff' : P3_PAL[P3D.col]; g.lineWidth = P3D.tool === 'eraser' ? P3D.size * 3 + 3 : [1, 3, 6][P3D.size - 1] || 3;
  g.beginPath(); g.moveTo(x0 + 0.5, y0 + 0.5); g.lineTo(x1 + 0.5 + (x0 === x1 && y0 === y1 ? 0.01 : 0), y1 + 0.5); g.stroke(); }
function p3Stamp(x, y) { const g = p3Canvas().getContext('2d'), d = save.dog, FS = dogFSOf(d); g.imageSmoothingEnabled = false; g.drawImage(dogImg(d), 0, DOG_ROWS.sit[0] * FS, FS, FS, Math.round(x - FS / 2), Math.round(y - FS / 2), FS, FS); }
function p3SaveDraft() { if (!P3D.cv) return; P3.draft.png = P3D.cv.toDataURL('image/png'); p3Write(); }
function p3InPad(x, y) { const R = P3D.R; return x >= R.x && x < R.x + R.w * R.k && y >= R.y && y < R.y + R.h * R.k; }
function p3PadXY(x, y) { const R = P3D.R; return [Math.floor((x - R.x) / R.k), Math.floor((y - R.y) / R.k)]; }
window.addEventListener('pointerdown', e => { if (G.mode !== 'scr' || G.scr !== 'p3draw' || G.locked) return; const [x, y] = toLogical(e); if (!p3InPad(x, y)) return;
  const [px, py] = p3PadXY(x, y); p3Snap();
  if (P3D.tool === 'stamp') { p3Stamp(px, py); sfx.bark(); p3SaveDraft(); return; }
  P3D.down = true; P3D.lx = px; P3D.ly = py; p3Paint(px, py, px, py); });
window.addEventListener('pointermove', e => { if (!P3D.down || G.scr !== 'p3draw') return; const [x, y] = toLogical(e); const [px, py] = p3PadXY(x, y); p3Paint(P3D.lx, P3D.ly, px, py); P3D.lx = px; P3D.ly = py; });
const p3Up = () => { if (P3D.down) { P3D.down = false; p3SaveDraft(); } };
window.addEventListener('pointerup', p3Up); window.addEventListener('pointercancel', p3Up);
SCR.p3draw = {
  draw() {
    const R = P3D.R, c = p3Canvas();
    ltxt(LG('🎨 그림판', '🎨 Drawing'), VW / 2, 14, 16, '#fff', 'center');
    ctx.fillStyle = '#2a1e16'; ctx.fillRect(R.x - 3, R.y - 3, R.w * R.k + 6, R.h * R.k + 6);
    ctx.imageSmoothingEnabled = false; ctx.drawImage(c, R.x, R.y, R.w * R.k, R.h * R.k);
    P3_PAL.forEach((col, i) => { const x = 20 + i * 40, y = 456, on = P3D.col === i && P3D.tool !== 'eraser';
      uiBtn(x, y, 36, 40, '', '', () => { P3D.col = i; if (P3D.tool !== 'pen') P3D.tool = 'pen'; }, { col, sel: on, name: 'pal ' + i + ' ' + P3_PAL_NAME[i] });
      if (on) { ctx.fillStyle = i === 0 ? '#fff' : '#2a1e16'; ctx.fillRect(x + 14, y + 14, 8, 8); } }); // 고른 색 = 가운데 네모 (색만으로 안 보이게)
    const tools = [['•', () => { P3D.size = 1; P3D.tool = 'pen'; }, P3D.tool === 'pen' && P3D.size === 1, 'size1'], ['●', () => { P3D.size = 2; P3D.tool = 'pen'; }, P3D.tool === 'pen' && P3D.size === 2, 'size2'],
      ['⬤', () => { P3D.size = 3; P3D.tool = 'pen'; }, P3D.tool === 'pen' && P3D.size === 3, 'size3'], ['🧽', () => { P3D.tool = 'eraser'; }, P3D.tool === 'eraser', 'eraser'],
      ['🐶', () => { P3D.tool = 'stamp'; }, P3D.tool === 'stamp', 'stamp'], ['↩', () => { if (P3D.undo) { p3Canvas().getContext('2d').putImageData(P3D.undo, 0, 0); P3D.undo = null; p3SaveDraft(); } }, false, 'undo'],
      ['🗑', () => { p3Snap(); const g = p3Canvas().getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, R.w, R.h); p3SaveDraft(); }, false, 'clear']];
    tools.forEach(([ic, fn, on, nm], i) => uiBtn(20 + i * 46, 506, 42, 46, ic, '', fn, { sel: on, col: on ? '#ffe9a8' : '#fff8e8', name: 'tool-' + nm }));
    ltxt(P3D.tool === 'stamp' ? LG('그림판을 톡 하면 강아지 도장 쾅!', 'Tap the pad to stamp your dog!') : P3D.tool === 'eraser' ? LG('지우개', 'Eraser') : LG('손가락으로 그려요', 'Draw with your finger'), VW / 2, 562, 12, '#e8dcc4', 'center');
    ltxt(LG('이름·얼굴·학교는 그리지 않아요', 'No names, faces or schools'), VW / 2, 582, 12, '#ffe9a0', 'center');
    uiBtn(20, 620, VW - 40, 60, '✓', LG('다 그렸어요', 'Done'), () => { p3SaveDraft(); openScr('p3compose'); }, { name: 'draw-done' });
    backBtn(() => { p3SaveDraft(); openScr('p3compose'); }, LG('쪽지로', 'Back'));
  },
};

// =====================================================================
// 👪 보호자 코너 (어른 확인 뒤) — 어른은 메일로만. 앱 안에서 사진 안 받음
// =====================================================================
const P3P = { ok: false, adult: null };
SCR.p3parent = {
  draw() {
    if (!P3P.ok) { topBar(); if (!P3P.adult) P3P.adult = adultNew(); drawAdult(P3P.adult, () => { P3P.ok = true; P3P.adult = null; sfx.win(); }, () => { P3P.adult = null; openScr('settings'); }); return; }
    topBar(); box(14, 40, VW - 28, 676, '#fff8e8');
    ltxt(LG('🌈 보호자 코너', '🌈 For grown-ups'), VW / 2, 54, 18, '#3a2a1e', 'center');
    let y = p3para(LG('무지개 다리를 건넌 우리 강아지를 게임 속 강아지로 그려 드려요.', 'Has your dog crossed the rainbow bridge? We can draw them as a dog in the game.'), 30, 86, VW - 60, 14, '#7a3a1a', 21);
    const L = LG(['📧 아래 주소로 메일을 보내 주세요:', '  · 강아지 사진 1~3장', '  · 강아지 이름', '  · 견종 (몰라도 괜찮아요)', '🎨 그림은 AI로 그리고 사람이 다듬어요.', '🗑 받은 사진은 그림을 다 만든 뒤 지워요.', '⏳ 하루에 3마리까지, 메일 온 차례대로 만들어요. 며칠 걸릴 수 있어요.', '🎁 다 되면 메일로 6글자 선물 코드를 보내 드려요. ⚙ 설정 → 🔑 비밀 코드에 넣으면 강아지가 와요.', '🙏 사람 얼굴(특히 아이 얼굴)이 나온 사진은 보내지 말아 주세요.', '📵 게임 안에서는 사진을 받지 않아요. 메일로만 받아요.'],
      ['📧 Email us at the address below with:', '  · 1–3 photos of your dog', "  · your dog's name", "  · the breed (fine if you don't know)", '🎨 The picture is drawn with AI, then touched up by a person.', '🗑 We delete your photos once the picture is made.', '⏳ Up to 3 dogs a day, in the order emails arrive. It may take a few days.', "🎁 When it's ready we email you a 6-letter gift code. Enter it in ⚙ Settings → 🔑 Secret code.", "🙏 Please don't send photos showing people's faces (especially children).", '📵 The app never takes photos — email only.']);
    for (const s of L) y = p3para(s, 30, y + 6, VW - 60, 12, '#3a2a1e', 18);
    box(30, y + 12, VW - 60, 40, '#ffffff'); ltxt(PARENT_MAIL, VW / 2, y + 24, 15, '#3a2a1e', 'center');
    uiBtn(30, Math.min(y + 62, 600), VW - 60, 54, '✉', LG('메일 쓰기', 'Write an email'), () => p3MailTo(), { name: 'parent-mail' });
    backBtn(() => { P3P.ok = false; openScr('settings'); }, LG('설정으로', 'Back'));
  },
};
function p3MailTo() {
  const sub = LG('[양몰이] 우리 강아지를 그려 주세요', '[Sheepdog] Please draw our dog'), body = LG('강아지 이름:\n견종:\n(사진 1~3장을 붙여 주세요. 사람 얼굴은 빼 주세요.)\n', "Dog's name:\nBreed:\n(Attach 1-3 photos. Please leave out people's faces.)\n");
  const u = 'mailto:' + PARENT_MAIL + '?subject=' + encodeURIComponent(sub) + '&body=' + encodeURIComponent(body); (window.__p3mail = window.__p3mail || []).push(u);
  if (!navigator.webdriver) { try { location.href = u; } catch (e) {} }
}
const p3_settingsRowsExtra = settingsRowsExtra;
settingsRowsExtra = function (st) {
  const rows = p3_settingsRowsExtra(st);
  rows.push(['📮', LG('우편함 · 주인장에게 쪽지', 'Mailbox · note to us'), () => openScr('p3mail'), LG('고른 말 + 그림', 'Pick a line + drawing'), 'mail']);
  rows.push(['🌈', LG('보호자 코너', 'For grown-ups'), () => { P3P.ok = false; P3P.adult = null; openScr('p3parent'); }, LG('우리 강아지를 게임 속으로', 'Your dog, in the game'), 'parent']);
  return rows;
};

// =====================================================================
// 🎁 선물 코드 (설정 → 🔑 비밀 코드에 6글자) — ledeuxions.com/sheepdog/gift/<CODE>.json 에서 그 강아지를 받음
// =====================================================================
const P3_ART = readJSON(P3_ART_KEY) || {};
function p3LoadArt(code) { const a = P3_ART[code]; if (!a) return;
  if (a.sheet && !IMG['gift/' + code]) { const im = new Image(); im.src = a.sheet; IMG['gift/' + code] = im; }
  if (a.big && !IMG['giftbig/' + code]) { const im = new Image(); im.src = a.big; IMG['giftbig/' + code] = im; } }
for (const c in P3_ART) p3LoadArt(c);
const p3_dogKeyOf = dogKeyOf;
dogKeyOf = function (d) { return d && d.gift && IMG['gift/' + d.gift] ? 'gift/' + d.gift : p3_dogKeyOf(d); };
const p3_enterCode = enterCode;
enterCode = function (t) {
  const raw = String(t || '').trim();
  if (SECRET_CODES.some(k => k.hash === codeHash(raw))) return p3_enterCode(raw);
  const c = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (/^[A-Z0-9]{6}$/.test(c)) { p3Gift(c); return true; }
  return p3_enterCode(raw);
};
function p3ImgFrom(url) { return new Promise((ok, no) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => ok(im); im.onerror = () => no(new Error('img')); im.src = url; }); }
function p3Reencode(im, maxW) { const k = Math.min(1, maxW / im.width), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); // 다시 그려 저장 → 메타데이터 없음
  const g = c.getContext('2d'); g.imageSmoothingEnabled = k < 1; g.drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/png'); }
const P3G = { busy: false };
async function p3Gift(code) {
  if (P3.gifts[code] || save.dogs.some(d => d.gift === code)) { toast(LG('이미 받은 선물이에요', 'Already received')); return; }
  if (P3G.busy) return; P3G.busy = true; toast(LG('선물을 찾는 중… 🎁', 'Looking for your gift… 🎁'));
  try {
    const url = P3_GIFT_BASE + '/sheepdog/gift/' + code + '.json';
    let r; try { r = await fetch(url, { cache: 'no-store' }); } catch (e) { throw new Error('offline'); }
    if (r.status === 404 || r.status === 410) throw new Error('nf'); if (!r.ok) throw new Error('offline');
    const j = await r.json().catch(() => null);
    if (!j || String(j.code).toUpperCase() !== code || !DOG_BREEDS.includes(j.base) || !j.sheet) throw new Error('bad');
    const sheet = await p3ImgFrom(new URL(j.sheet, url).href);
    if (sheet.width !== 192 || sheet.height !== 288) throw new Error('bad'); // 지금 강아지 그림과 같은 칸 (48×48, 4×6)
    let big = ''; if (j.big) { try { big = p3Reencode(await p3ImgFrom(new URL(j.big, url).href), 256); } catch (e) {} }
    P3_ART[code] = { sheet: p3Reencode(sheet, 192), big }; try { localStorage.setItem(P3_ART_KEY, JSON.stringify(P3_ART)); } catch (e) { throw new Error('full'); }
    p3LoadArt(code);
    const d = newDog(j.base, 0); d.id = 'gift_' + code; d.gift = code; d.name = String(j.name || '').slice(0, 10) || LG('선물이', 'Gift'); d.days = PUPPY_DAYS; d.bond = 100;
    d.o.선물 = { msg: j.msg && typeof j.msg === 'object' ? { ko: String(j.msg.ko || '').slice(0, 120), en: String(j.msg.en || j.msg.ko || '').slice(0, 120) } : null, at: today() };
    d.yard = yardCount() < YARD_MAX; save.dogs.push(d); P3.gifts[code] = Date.now(); writeSave(); p3Write();
    sfx.win(); VIB([50, 30, 80]); openScr('p3gift', d);
  } catch (e) {
    const m = e && e.message;
    toast(m === 'nf' ? LG('그 선물 코드는 없어요. 글자를 다시 봐 주세요', "That gift code wasn't found. Check the letters") : m === 'bad' ? LG('선물 그림이 아직 준비 중이에요. 나중에 다시 넣어 주세요', "The gift isn't ready yet. Please try later") : m === 'full' ? LG('저장할 곳이 모자라요', 'Not enough storage') : LG('인터넷이 연결되면 다시 넣어 주세요', 'Please try again when online'));
  }
  P3G.busy = false;
}
SCR.p3gift = {
  draw() {
    const d = G.scrArg; topBar(); box(20, 50, VW - 40, 620, '#fff8e8');
    ltxt(LG('🎁 선물 강아지가 왔어요!', '🎁 A gift dog arrived!'), VW / 2, 66, 18, '#3a2a1e', 'center');
    const big = IMG['giftbig/' + d.gift];
    if (big && big.complete && big.width) { const k = Math.min(220 / big.width, 220 / big.height); ctx.imageSmoothingEnabled = false; ctx.drawImage(big, Math.round(VW / 2 - big.width * k / 2), 100, Math.round(big.width * k), Math.round(big.height * k)); }
    else { shadow(VW / 2, 300, 40); drawDogAt(d, 0, Math.floor(G.time * 3), VW / 2, 302, 3, false); }
    shadow(VW / 2, 384, 26); drawDogAt(d, Math.floor(G.scrT) % 3 === 2 ? 5 : 0, Math.floor(G.time * 3), VW / 2, 386, 1, false);
    ltxt(d.name, VW / 2, 398, 20, '#3a2a1e', 'center');
    const m = d.o.선물 && d.o.선물.msg; if (m) p3para(LG(m.ko, m.en), 40, 430, VW - 80, 13, '#7a3a1a', 20, 'center');
    uiBtn(40, 520, VW - 80, 56, '★', LG('대표로 고르기', 'Make leader'), () => { setRep(d); toYard(); }, { name: 'gift-rep' });
    uiBtn(40, 586, VW - 80, 50, '🐾', LG('개집에서 보기', 'See in kennel'), () => openScr('dog', d), { small: true, col: '#e8dcc4', name: 'gift-kennel' });
    if (G.scrT < 0.1) { sparkle(VW / 2, 200, 20); hearts(VW / 2, 260, 6); }
  },
};
// 개집: 선물 강아지는 18칸 밖이라 ✨ 칸으로
const p3_kennelDraw = SCR.kennel.draw;
SCR.kennel.draw = function () {
  p3_kennelDraw.call(this);
  const gs = save.dogs.filter(d => d.gift); if (!gs.length) return;
  uiBtn(VW - 92, 38, 84, 26, '', '✨ ' + gs.length, () => openScr('p3special'), { small: true, col: '#ffe9a8', name: 'kennel-special' });
};
SCR.p3special = {
  draw() {
    topBar(); ltxt(LG('✨ 특별한 친구', '✨ Special friends'), VW / 2, 44, 18, '#fff', 'center');
    save.dogs.filter(d => d.gift).slice(0, 9).forEach((d, i) => { const x = 10 + (i % 3) * 115, y = 80 + Math.floor(i / 3) * 120, rep = d === save.dog;
      uiBtn(x, y, 109, 112, '', '', () => openScr('dog', d), { col: rep ? '#ffe9a8' : '#fff8e8', sel: rep, name: 'special ' + d.id });
      drawDogAt(d, 0, Math.floor(G.time * 2 + i) % 2, x + 54, y + 80, 1, false); ltxt(d.name.length > 6 ? d.name.slice(0, 6) + '…' : d.name, x + 54, y + 88, 12, '#3a2a1e', 'center'); if (rep) ltxt('★', x + 92, y + 6, 14, '#3a2a1e'); });
    backBtn(() => openScr('kennel'), LG('개집으로', 'Back to kennel'));
  },
};
// 강아지 상세: 선물 강아지는 큰 그림 + 받은 말 · 숨은 능력엔 판 효과 한 줄
const p3_dogDraw = SCR.dog.draw;
SCR.dog.draw = function () {
  p3_dogDraw.call(this);
  const d = G.scrArg; if (!d) return;
  if (hiddenOpen(d) && P3_HID_DESC[d.breed]) ltxt('· ' + LG(P3_HID_DESC[d.breed][0], P3_HID_DESC[d.breed][1]), 130, 351, 10, '#b07a00');
  if (!d.gift) return;
  const big = IMG['giftbig/' + d.gift]; if (big && big.complete && big.width) { const k = Math.min(96 / big.width, 112 / big.height); ctx.imageSmoothingEnabled = false; ctx.drawImage(big, 34, 104, Math.round(big.width * k), Math.round(big.height * k)); }
  const m = d.o.선물 && d.o.선물.msg; if (m) { ctx.fillStyle = '#fff8e8'; ctx.fillRect(18, 226, VW - 36, 20); const t = LG(m.ko, m.en); ltxt(t.length > 26 ? t.slice(0, 26) + '…' : t, VW / 2, 228, 13, '#7a3a1a', 'center'); }
};

// =====================================================================
// PWA (새 이름 sw-saepan.js · 새 캐시 이름 — 옛 sw.js 와 안 겹침)
// =====================================================================
if ('serviceWorker' in navigator && !APP_NATIVE && (!navigator.webdriver || params.get('sw') === '1')) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw-saepan.js', { updateViaCache: 'none' }).catch(() => {}); });
}

Object.assign(window.__game, { toYard, enterCode, herdK, P3C, P3P, P3, P3_SENTENCES, p3Poll, p3Send, p3Gift, p3Box, p3MoveAskNeeded, bootStart, P3D, PARENT_MAIL, p3Write, P3M }); // 시험용 손잡이 (port3)
