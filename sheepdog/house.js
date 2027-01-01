// house.js — 강아지 집 가게(11채) · 산 집 바꿔 쓰기 · 💐 정원 있는 집(딸 소원, 코드 그림) · 집 안 꾸미기(가구 6) · 액자
// 옛 판: 자료.js 집목록·가구목록·액자그림, 화면.js 집가게(1836~1852, 1911~1918) · S16(1406~1484) · 가구그리기(1592~1626) · 집그리기 정원있는(1752~1768)
'use strict';
const HOUSES = [ // 옛 집목록 (값·열림 그대로)
  { code: 'box', ko: '박스 집', en: 'Box house', price: 5 },
  { code: 'basic', ko: '나무 집', en: 'Wooden house', price: 20 },
  { code: 'red', ko: '빨간지붕 집', en: 'Red roof', price: 45, open: { 탄: 3 } },
  { code: '예쁜', ko: '동화 속 집', en: 'Fairy-tale house', price: 80, open: { 탄: 5 } },
  { code: 'log', ko: '통나무 집', en: 'Log cabin', price: 120, open: { 탄: 8 } },
  { code: '별빛', ko: '다락방 집', en: 'Loft house', price: 170, open: { 탄: 10 } },
  { code: 'garden', ko: '테라스 집', en: 'Terrace house', price: 230, open: { 탄: 12 } },
  { code: 'glass', ko: '유리 집', en: 'Glass villa', price: 290, open: { 탄: 15 } },
  { code: 'castle', ko: '작은 성', en: 'Little castle', price: 380, open: { 탄: 18 } },
  { code: '별의집', ko: '궁전 집', en: 'Palace', price: 480, open: { 탄: 20, 레벨: 5 } },
  { code: '정원있는', ko: '정원 있는 집', en: 'House with garden', price: 600, open: { 탄: 20, 훈장: 10 } }, // 형 딸 소원 (2026-09-25)
];
const FURN = [ // 옛 가구목록
  { code: '방석', ko: '방석', en: 'Cushion', price: 15 }, { code: '밥그릇', ko: '밥그릇', en: 'Bowl', price: 5 },
  { code: '장난감', ko: '장난감', en: 'Toy', price: 10 }, { code: '액자', ko: '액자', en: 'Picture', price: 20 },
  { code: '러그', ko: '러그', en: 'Rug', price: 25, open: { 훈장: 3 } }, { code: '램프', ko: '램프', en: 'Lamp', price: 30, open: { 탄: 10 } },
];
// 액자 속 그림: 형 딸 그림을 넣을 자리. 파일을 img/ 에 두고 'img/frame.png' 처럼 적으면 그 그림이 들어감 (null = 기본 그림: 해·언덕·양)
const FRAME_PIC = null;
const framePic = FRAME_PIC ? Object.assign(new Image(), { src: FRAME_PIC }) : null;

// 열림 조건 — 「탄」 = 옛 판 깬 최고 탄과 새판 진행(1분 판 + 하루 다 한 날) 중 큰 것. 훈장 = 옛 판에서 받은 훈장 수
function progressLv() { return Math.max(+(save.v5 && save.v5.최고탄) || 0, (save.bestRound || 0) + (save.doneDays || 0)); }
function badgeCount() { const r = (save.v5 && save.v5.훈장 && save.v5.훈장.받음) || {}; return Object.keys(r).filter(k => r[k]).length; }
function isOpen(c) { if (!c) return true;
  if (c.탄 && progressLv() < c.탄) return false;
  if (c.레벨 && Math.max(1, ...save.dogs.map(g => g.level || 1)) < c.레벨) return false;
  if (c.훈장 && badgeCount() < c.훈장) return false; return true; }
function openTxt(c) { const L = [];
  if (LANG === 'en') { if (c.탄) L.push('Clear stage ' + c.탄); if (c.레벨) L.push('Dog level ' + c.레벨); if (c.훈장) L.push(c.훈장 + ' medals'); return L.map((t, i) => i < L.length - 1 ? t + ' +' : t + ' to open'); }
  if (c.탄) L.push([c.탄 + '탄 깨고', c.탄 + '탄 깨면']); if (c.레벨) L.push(['강아지 레벨 ' + c.레벨 + ' 되고', '강아지 레벨 ' + c.레벨 + ' 되면']); if (c.훈장) L.push(['훈장 ' + c.훈장 + '개 모으고', '훈장 ' + c.훈장 + '개 모으면']);
  return L.map((t, i) => i < L.length - 1 ? t[0] : t[1] + ' 열려요'); }

// ---------- 💐 정원 있는 집: 옛 화면.js 집그리기("정원있는") 를 64×64 칸에 그대로 (배 1, 바닥 y62, 가운데 x32) ----------
function gardenHouseCanvas() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d');
  const X = 32, B = 62, N = (dx, dy, w, h, f) => { g.fillStyle = f; g.fillRect(X + dx, B + dy, w, h); };
  const spark = (dx, dy, col) => { N(dx, dy - 1, 1, 3, col); N(dx - 1, dy, 3, 1, col); };
  N(-28, -3, 56, 3, '#6aa84a');                                        // 잔디 바닥
  N(-26, -24, 26, 24, '#f4ead2'); N(-26, -2, 26, 2, '#d8ccb0');           // 작은 집 벽
  N(-29, -27, 32, 4, '#d05848'); N(-26, -31, 26, 4, '#e0685a'); N(-22, -35, 18, 4, '#d05848'); N(-17, -39, 8, 4, '#e0685a'); // 빨간 지붕
  N(-19, -16, 10, 16, '#6a4428'); N(-11, -9, 1, 1, '#f2c14e');            // 문 + 손잡이
  N(-15, -21, 2, 2, '#f06080');                                        // 문 위 하트
  N(-7, -20, 5, 5, '#a8d8f0'); N(-5, -20, 1, 5, '#f4ead2');               // 창문
  N(2, -13, 26, 11, '#5f9a3c');                                        // 꽃밭
  N(18, -27, 10, 11, '#4e8030'); N(20, -29, 6, 3, '#5f9a3c'); N(22, -17, 2, 4, '#6a4428'); // 작은 나무
  N(20, -24, 2, 2, '#e04848'); N(25, -21, 2, 2, '#e04848');               // 사과
  [[5, '#f06080'], [9, '#f2c14e'], [13, '#e04848'], [17, '#b07ad8'], [24, '#fff6f0']].forEach(([fx, fc], i) => {
    N(fx, -16 + (i % 2), 1, 5, '#3e6a24'); N(fx - 1, -19 + (i % 2), 3, 3, fc); N(fx, -18 + (i % 2), 1, 1, '#f2c14e'); });
  for (let i = 0; i < 6; i++) N(2 + i * 5, -11, 2, 11, '#f8f4ea');        // 울타리 기둥
  N(2, -9, 27, 1, '#e0d8c8'); N(2, -4, 27, 1, '#e0d8c8');                 // 울타리 가로대
  spark(10, -24, '#fff0a0'); spark(-24, -33, '#fff6c8');
  return c;
}
function buildPort1() { IMG['개집/g_garden'] = gardenHouseCanvas(); }
function houseImg(code) { const h = DOGH_LIST.find(x => x.code === code) || DOGH_LIST[1]; return { im: IMG['개집/' + h.img], flip: h.flip }; }

// ---------- 집 가게 (4채씩 3쪽) ----------
SCR.houses = {
  draw() {
    topBar();
    ltxt(LG('🏡 강아지 집 가게', '🏡 Dog house shop'), VW / 2, 44, 18, '#fff', 'center');
    const pg = G.scrArg && G.scrArg.page || 0, pages = Math.ceil(HOUSES.length / 4);
    HOUSES.slice(pg * 4, pg * 4 + 4).forEach((h, j) => {
      const y = 74 + j * 136, mine = save.doghouse === h.code, owned = save.houses.includes(h.code), locked = !owned && !isOpen(h.open);
      const card = mine ? '#e8f4d8' : owned ? '#eef0f8' : locked ? '#e4dccb' : '#fff8e8';
      box(12, y, VW - 24, 128, card);
      rrFill(22, y + 12, 104, 104, 14, hexMix(card, locked ? '#8a8070' : '#7aa85a', 0.2)); // polish1: 납작한 진초록 칸 → 카드 색에 풀빛 살짝, 둥근 모서리
      rrFill(25, y + 15, 98, 98, 12, hexMix(card, locked ? '#a09888' : '#a8cc88', 0.16));
      const hi = houseImg(h.code);
      if (locked) ctx.globalAlpha = 0.3;
      if (!(typeof hdHousePrev === 'function' && hdHousePrev(h.code, 74, y + 96, hi.flip, { cy: y + 64, max: 84 }))) blit(hi.im, 0, 0, 64, 64, 42, y + 32, 64, 64, hi.flip); // hd4: 칸의 ~80% · hd3: 나무 집 = 파랑지붕
      ctx.globalAlpha = 1; if (locked) ltxt('🔒', 74, y + 50, 24, '#000', 'center');
      ltxt(LANG === 'ko' ? h.ko : h.en, 138, y + 14, 17, locked ? '#6a6050' : '#3a2a1e');
      if (h.code === '정원있는') ltxt('💐', VW - 40, y + 12, 18, '#000');
      if (locked) {
        openTxt(h.open).forEach((t, i) => ltxt(t, 138, y + 40 + i * 18, 13, '#8a4a2a'));
        ltxt('💰 ' + h.price, 138, y + 98, 14, '#8a8070');
        G.ui.push({ x: 12, y, w: VW - 24, h: 128, fn: () => toast('🔒 ' + openTxt(h.open).join(' ')), label: 'locked ' + h.code });
        return;
      }
      ltxt(owned ? LG('내 집', 'Owned') + (mine ? LG(' · 지금 쓰는 중', ' · in use') : '') : '💰 ' + h.price, 138, y + 42, 14, owned ? '#4a6a3a' : '#3a2a1e');
      uiBtn(VW - 130, y + 70, 108, 46, '', mine ? '✓' : owned ? LG('쓰기', 'Use') : LG('사기', 'Buy'), () => {
        if (owned) { save.doghouse = h.code; writeSave(); sfx.click(); toast(LG('집을 바꿨어요!', 'House changed!')); return; } // 산 집은 공짜로 바꿔 씀
        if (save.coins < h.price) { toast(LG('코인이 모자라요', 'Not enough coins')); return; }
        save.coins -= h.price; save.doghouse = h.code; save.houses.push(h.code); writeSave(); sfx.coin(); VIB([50, 30, 80]); sparkle(74, y + 60, 20);
        toast(LG('강아지 집이 생겼어요!', 'The dog house is ready!')); }, { off: mine, col: owned && !mine ? '#a8d890' : undefined, name: 'house ' + h.code });
    });
    if (pages > 1) {
      ltxt((pg + 1) + '/' + pages, VW / 2, 640, 14, '#fff', 'center');
      uiBtn(40, 626, 70, 44, '◀', '', () => { G.scrArg = { page: Math.max(0, pg - 1) }; }, { off: pg === 0, name: 'page-prev' });
      uiBtn(VW - 110, 626, 70, 44, '▶', '', () => { G.scrArg = { page: Math.min(pages - 1, pg + 1) }; }, { off: pg >= pages - 1, name: 'page-next' });
    }
    backBtn();
  },
};

// ---------- 집 안 꾸미기 (옛 S16: 180×390 좌표를 ×2 로 그대로) ----------
const ROOM = { spot: { 액자: { x: 90, y: 98 }, 램프: { x: 24, y: 212 }, 러그: { x: 90, y: 252 }, 방석: { x: 90, y: 250 }, 밥그릇: { x: 152, y: 276 }, 장난감: { x: 34, y: 278 } },
  slot: { 액자: { x: 64, y: 58, w: 52, h: 44 }, 램프: { x: 8, y: 134, w: 34, h: 80 }, 러그: { x: 34, y: 236, w: 112, h: 10 }, 방석: { x: 62, y: 236, w: 56, h: 18 }, 밥그릇: { x: 136, y: 262, w: 34, h: 20 }, 장난감: { x: 18, y: 264, w: 34, h: 20 } } };
const R2 = (x, y, w, h, f) => { ctx.fillStyle = f; ctx.fillRect(x, y, w, h); }; // ctx.scale(2) 안에서 옛 좌표로
function drawFurn(code, x, y, k, lit) { // 옛 가구그리기 (x,y = 가운데 바닥)
  const N = (dx, dy, w, h, f) => R2(Math.round(x + dx * k), Math.round(y + dy * k), Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k)), f);
  switch (code) {
    case '방석': N(-25, -10, 50, 10, '#b86ad0'); N(-23, -12, 46, 3, '#c88ae0'); N(-25, -1, 50, 1, '#8a4aa0'); N(-1, -7, 2, 2, '#8a4aa0'); N(-28, -8, 3, 3, '#f2c14e'); N(25, -8, 3, 3, '#f2c14e'); break;
    case '밥그릇': N(-9, -9, 18, 3, '#c98b3a'); N(-7, -10, 14, 1, '#e0a458'); N(-10, -7, 20, 7, '#4a8ad0'); N(-10, -7, 20, 1, '#6aa8e8'); N(-1, -4, 2, 2, '#ffffff'); break;
    case '장난감': N(-10, -6, 4, 3, '#e8dcc0'); N(-10, -2, 4, 3, '#e8dcc0'); N(-7, -4, 12, 3, '#f0e6d0'); N(4, -6, 4, 3, '#e8dcc0'); N(4, -2, 4, 3, '#e8dcc0'); N(-7, -2, 12, 1, '#b8a888');
      N(11, -8, 8, 8, '#e04848'); N(11, -5, 8, 2, '#ffffff'); break;
    case '액자': N(-24, -38, 48, 38, '#8a5a2a'); N(-22, -36, 44, 34, '#a8743a');
      if (framePic && framePic.complete && framePic.naturalWidth) ctx.drawImage(framePic, Math.round(x - 20 * k), Math.round(y - 34 * k), Math.round(40 * k), Math.round(30 * k));
      else { N(-20, -34, 40, 30, '#bfe4f8'); N(-20, -13, 40, 9, '#6aa84a'); N(8, -31, 6, 6, '#f2c14e'); N(-9, -19, 11, 6, '#ffffff'); N(1, -20, 4, 4, '#2b2b2b'); N(-8, -13, 1, 2, '#2b2b2b'); N(-1, -13, 1, 2, '#2b2b2b'); }
      break;
    case '러그': ctx.fillStyle = '#d86a5a'; ctx.beginPath(); ctx.ellipse(x, y - 6 * k, 56 * k, 13 * k, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f0b060'; ctx.beginPath(); ctx.ellipse(x, y - 6 * k, 44 * k, 9 * k, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#d86a5a'; ctx.beginPath(); ctx.ellipse(x, y - 6 * k, 30 * k, 5 * k, 0, 0, Math.PI * 2); ctx.fill(); break;
    case '램프': if (lit) { ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = '#ffe9a0'; ctx.beginPath(); ctx.arc(x, y - 66 * k, 16 * k, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
      N(-1, -60, 2, 56, '#5a4a3a'); N(-7, -4, 14, 4, '#5a4a3a'); N(-10, -72, 20, 12, lit ? '#ffe9a0' : '#f2d27a'); N(-8, -74, 16, 2, '#e8c060'); N(-10, -61, 20, 1, '#c8a040'); break;
  }
}
function roomSleepers() { return (G.sleepy || nightHour()) ? save.dogs.filter(d => d.yard || d === save.dog).slice(0, 5) : []; } // 밤엔 마당 강아지들이 집에 들어가 잠
function buyFurn(k) {
  const name = LANG === 'ko' ? k.ko : k.en;
  if (save.furniture.includes(k.code)) { toast(name); return; }
  if (!isOpen(k.open)) { toast('🔒 ' + openTxt(k.open).join(' ')); return; }
  if (save.coins < k.price) { toast(LG('코인이 모자라요', 'Not enough coins')); return; }
  save.coins -= k.price; save.furniture.push(k.code); writeSave(); sfx.coin(); VIB([40, 30, 60]);
  toast(name + ' — ' + LG('놓았어요!', 'Placed!')); G.roomFlash = { code: k.code, t: 0 };
}
SCR.room = {
  update(dt) { if (G.roomFlash) { G.roomFlash.t += dt; if (G.roomFlash.t > 1.2) G.roomFlash = null; } },
  draw() {
    const night = nightHour() || G.sleepy, has = c => save.furniture.includes(c), sl = roomSleepers();
    ctx.fillStyle = '#2a1f18'; ctx.fillRect(0, 0, VW, VH);
    ctx.save(); ctx.scale(2, 2);
    R2(0, 22, 180, 190, '#f3e2c4'); for (let i = 6; i < 180; i += 12) R2(i, 22, 2, 190, '#ecd6b2'); // 벽지
    R2(0, 208, 180, 4, '#b08858'); R2(0, 212, 180, 78, '#c8955a'); for (let i = 0; i < 8; i++) R2(0, 220 + i * 10, 180, 1, '#b07e48'); // 나무 바닥
    R2(128, 112, 40, 34, '#8a5a2a'); R2(131, 115, 34, 28, night ? '#1c2540' : '#bfe4f8');           // 창문 (밤이면 달·별)
    if (night) { R2(154, 118, 5, 5, '#f6e7b0'); R2(138, 124, 1, 1, '#fff8e0'); R2(146, 134, 1, 1, '#fff8e0'); }
    R2(147, 115, 2, 28, '#8a5a2a'); R2(131, 128, 34, 2, '#8a5a2a');
    for (const code of ['액자', '램프', '러그', '방석', '밥그릇', '장난감']) {
      const p = ROOM.spot[code], own = has(code), k = FURN.find(f => f.code === code);
      ctx.save(); if (!own) ctx.globalAlpha = 0.28; drawFurn(code, p.x, p.y, 1, night); ctx.restore();
      if (code === '방석' && sl.length) { ctx.restore(); // 방석 위에 자는 강아지 (그림은 새판 크기 그대로)
        const cush = has('방석'), n = sl.length;
        sl.forEach((d, i) => { const x = cush ? 90 + (i - (n - 1) / 2) * Math.min(16, n > 1 ? 44 / (n - 1) : 16) : 62 + i * 16, y = cush ? 243 : 262;
          drawDogAt(d, 4, 0, x * 2, y * 2, 1, i % 2 === 1);
          if (Math.floor(G.time * 1.2 + i * 0.5) % 2 === 0) txt(i % 2 ? 'z' : 'Z', x * 2 + 14, Math.round(y * 2 - 72 - ((G.time * 5 + i * 3) % 6) * 2), 14, '#c8d8ff', 'center'); });
        ctx.save(); ctx.scale(2, 2); }
      if (!own) { const t = ROOM.slot[code];
        ctx.save(); ctx.setLineDash([2, 2]); ctx.strokeStyle = 'rgba(90,58,26,0.55)'; ctx.lineWidth = 1; ctx.strokeRect(t.x + 0.5, t.y + 0.5, t.w - 1, t.h - 1); ctx.restore();
        if (code !== '러그') ltxt(k.open && !isOpen(k.open) ? '🔒' : '💰' + k.price, t.x + t.w / 2, t.y + t.h / 2 - 5, 8, '#3a2a1e', 'center'); }
      if (G.roomFlash && G.roomFlash.code === code) { const t = ROOM.slot[code], a = 1 - G.roomFlash.t / 1.2; ctx.save(); ctx.globalAlpha = Math.max(0, a);
        for (let i = 0; i < 4; i++) ltxt('✦', t.x + t.w / 2 + Math.cos(i * 1.6 + G.roomFlash.t * 3) * (t.w / 2 + 4), t.y + t.h / 2 - 4 + Math.sin(i * 1.6 + G.roomFlash.t * 3) * 10, 8, '#f2c14e', 'center'); ctx.restore(); }
    }
    if (night && !has('램프')) R2(0, 22, 180, 268, 'rgba(20,24,50,0.30)');
    else if (night) { ctx.save(); ctx.globalAlpha = 0.2; ctx.fillStyle = '#ffd87a'; ctx.beginPath(); ctx.arc(24, 150, 60, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
    ctx.restore();
    txt(sl.length ? LG('쿨쿨 자고 있어요', 'Sleeping soundly') : LG('강아지들은 마당에서 놀아요', 'The dogs are out in the yard'), VW / 2, 372, 15, sl.length ? '#c8d8ff' : '#ffe9a0', 'center');
    txt(LG('집 안', 'Inside'), VW / 2, 50, 18, '#ffe9a0', 'center');
    topBar();
    // 칸 자체도 눌러서 삼 (옛 판처럼)
    for (const code in ROOM.slot) if (!has(code)) { const t = ROOM.slot[code]; G.ui.push({ x: t.x * 2, y: t.y * 2, w: t.w * 2, h: t.h * 2, fn: () => buyFurn(FURN.find(f => f.code === code)), label: 'slot ' + code }); }
    // 꾸미기 가게
    box(6, 584, VW - 12, 136, '#f6ead0');
    ltxt(LG('꾸미기 가게', 'Decor shop'), VW / 2, 592, 14, '#3a2a1e', 'center');
    FURN.forEach((k, i) => {
      const x = 14 + (i % 3) * 112, y = 612 + Math.floor(i / 3) * 52, own = has(k.code), lock = !own && !isOpen(k.open);
      uiBtn(x, y, 106, 48, '', '', () => buyFurn(k), { col: own ? '#e8f4d8' : lock ? '#e4dccb' : '#fff8e8', name: 'furn ' + k.code });
      ltxt((own ? '✓ ' : lock ? '🔒 ' : '') + (LANG === 'ko' ? k.ko : k.en), x + 53, y + 8, 13, own ? '#4a6a3a' : '#3a2a1e', 'center');
      ltxt(own ? LG('놓았어요', 'Placed') : lock ? (k.open.탄 ? LG(k.open.탄 + '탄 깨면', 'Stage ' + k.open.탄) : LG('훈장 ' + k.open.훈장 + '개', k.open.훈장 + ' medals')) : '💰 ' + k.price, x + 53, y + 27, 12, lock ? '#8a4a2a' : save.coins < k.price && !own ? '#b04a3a' : '#6b5040', 'center');
    });
    backBtn(() => toYard(), LG('← 마당', '← Yard'));
  },
};
// 마당에서 개집을 누르면: 집 안 / 집 가게 (옛: 집=집 안, 팻말=집 가게)
function houseMenuRows() {
  const rows = [];
  if (save.doghouse) rows.push(['🛋', LG('집 안 꾸미기', 'Decorate inside'), () => openScr('room'), LG('가구 ' + save.furniture.length + '/6', save.furniture.length + '/6 things')]);
  rows.push(['🏡', LG('강아지 집 가게', 'Dog house shop'), () => openScr('houses', { page: 0 }), save.houses.length ? LG('산 집 ' + save.houses.length + '채 · 바꿔 쓰기', save.houses.length + ' owned · switch') : LG('집을 사면 비도 피해요', 'Buy a house for your dog')]);
  return rows;
}
