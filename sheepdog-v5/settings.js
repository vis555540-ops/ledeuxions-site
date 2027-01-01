// settings.js — ⚙ 설정 · 🔑 비밀 코드 · 🔒 놀이 시간 제한(부모) · 🐕 폰 강아지 창 · 📒 기록·훈장(옛 저장 보기)
// 옛 판: 화면.js S12(1142~1211) · S17(1485~1509) · 비밀코드표(1513~1527) · 놀이시간(1546~1590). 값·문구 그대로.
'use strict';
// ---------- 🔑 비밀 코드 (원문 대신 해시) ----------
const SECRET_CODES = [
  { hash: 'b5bwiv', name: '딸특전', bones: 100 },
  { hash: '1jnu5gr', name: '9탄복구', stage: 9, msg: ['9탄까지 열렸어요! 🐑', 'Stages 1-9 unlocked! 🐑'] },
];
function codeHash(t) { t = String(t || '').normalize('NFC').replace(/\s+/g, ''); let x = 0x811c9dc5; for (let i = 0; i < t.length; i++) { x ^= t.charCodeAt(i); x = Math.imul(x, 0x01000193) >>> 0; } return x.toString(36); }
function enterCode(t) {
  const k = SECRET_CODES.find(k => k.hash === codeHash(t));
  if (!k) { toast(LG('코드가 달라요', "That code doesn't match")); return false; }
  if (save.codes[k.name]) { toast(LG('이미 받았어요', 'Already claimed')); return false; }
  save.codes[k.name] = Date.now(); save.coins += k.coins || 0; save.bones = (save.bones || 0) + (k.bones || 0);
  if (k.stage) { const v = save.v5; if (!Array.isArray(v.별)) v.별 = []; for (let n = 1; n <= k.stage; n++) { while (v.별.length < n) v.별.push(0); v.별[n - 1] = Math.max(v.별[n - 1] | 0, 1); } v.최고탄 = Math.max(+v.최고탄 || 0, k.stage); }
  writeSave(); sfx.win(); VIB([50, 30, 80]);
  toast(k.msg ? LG(k.msg[0], k.msg[1]) : LG('특전 받았어요! 🦴', 'Bonus received! 🦴')); return true;
}

// ---------- 🔒 놀이 시간 (끄기·20·30·60분, 앱이 보이는 동안 하루 단위로 더함. 넘으면 잠금 → 어른 확인(두 자리 덧셈) → 10분 더 / 오늘 끝) ----------
const LIMIT_CHOICES = [0, 20, 30, 60];
const limitTxt = m => m === 0 ? LG('끄기', 'Off') : m === 60 ? LG('1시간', '1 hour') : m + LG('분', ' min');
let limitSaveAcc = 0;
function limitTick(dt) {
  const n = save.playLimit; if (!n || !n.분 || G.state === 'load' || document.hidden) return;
  const t = today(); if (n.날 !== t) { n.날 = t; n.초 = 0; n.더 = 0; }
  if (G.locked) return;
  n.초 += dt; limitSaveAcc += dt; if (limitSaveAcc > 10) { limitSaveAcc = 0; writeSave(); }
  if (n.끝낸날 === t || n.초 >= (n.분 + n.더) * 60) lockNow();
}
function lockNow() {
  if (G.locked) return;
  G.locked = { adult: null, open: false, dom: [nameBox, trialBtn, fieldBtn].map(el => el.style.display) };
  for (const el of [nameBox, trialBtn, fieldBtn]) el.style.display = 'none';
  input.down = false; input.keys.clear(); writeSave();
}
function unlock() {
  const L = G.locked; if (!L) return; G.locked = null;
  [nameBox, trialBtn, fieldBtn].forEach((el, i) => { el.style.display = L.dom[i]; });
}
function adultNew() { return { a: 11 + Math.floor(Math.random() * 39), b: 11 + Math.floor(Math.random() * 39), in: '' }; }
function drawAdult(k, onOk, onClose) { // 캔버스 숫자판 (옛 어른판)
  G.ui.length = 0; ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(0, 0, VW, VH);
  box(36, 168, VW - 72, 504, '#fff8e8');
  ltxt(LG('어른 확인', 'Grown-ups only'), VW / 2, 184, 20, '#3a2a1e', 'center');
  ltxt(k.a + ' + ' + k.b + ' = ?', VW / 2, 220, 24, '#3a2a1e', 'center');
  box(100, 260, 160, 44, '#fffdf4'); ltxt(k.in || '', VW / 2, 270, 22, '#3a2a1e', 'center');
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', 'OK'].forEach((t, i) => {
    uiBtn(54 + (i % 3) * 88, 316 + Math.floor(i / 3) * 64, 80, 56, '', t, () => {
      if (t === '⌫') k.in = k.in.slice(0, -1);
      else if (t === 'OK') { if (+k.in === k.a + k.b) onOk(); else { toast(LG('다시 해 보세요', 'Try again')); Object.assign(k, adultNew()); } }
      else if (k.in.length < 3) k.in += t;
    }, { col: t === 'OK' ? '#a8d890' : t === '⌫' ? '#c8c0a8' : undefined, name: 'key ' + t });
  });
  uiBtn(VW / 2 - 70, 576 + 6, 140, 44, '', LG('닫기', 'Close'), onClose, { col: '#c8c0a8', name: 'adult-close' });
}
function drawLock() { // 옛 S17: 강아지가 자는 밤 화면
  const L = G.locked, n = save.playLimit, done = n.끝낸날 === today();
  G.ui.length = 0;
  ctx.fillStyle = '#1c2540'; ctx.fillRect(0, 0, VW, VH); ctx.fillStyle = '#2b3660'; ctx.fillRect(0, 120, VW, 400);
  ctx.fillStyle = '#f6e7b0'; ctx.beginPath(); ctx.arc(280, 180, 28, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#2b3660'; ctx.beginPath(); ctx.arc(294, 170, 24, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 22; i++) { const x = (i * 67 + (i * i * 11) % 53) * 2 % VW, y = 60 + ((i * 31 + (i * i * 5) % 37) % 150) * 2; if (Math.floor(G.time * 1.5 + i) % 5) { const s = i % 4 ? 2 : 3; if (s === 3) softFx(x + 1.5, y + 1.5, 5, '#fff8e0', 'star4', 0, 1, false); else softDot(x + 1, y + 1, 1.2, '#fff8e0'); } } // softfx: 둥근 별빛 · 큰 별은 반짝 모양
  ctx.fillStyle = '#3f6e2e'; ctx.fillRect(0, 500, VW, VH - 500); ctx.fillStyle = '#4f8531'; ctx.fillRect(0, 500, VW, 6);
  const dogs = save.dogs.filter(g => g.yard || g === save.dog).slice(0, 3);
  dogs.forEach((g, i) => { const x = VW / 2 + (i - (dogs.length - 1) / 2) * 76; shadow(x, 524, 26); drawDogAt(g, 4, 0, x, 527, 1, i % 2 === 1);
    if (Math.floor(G.time * 1.2 + i * 0.6) % 2 === 0) txt(i % 2 ? 'z' : 'Z', x + 16, Math.round(444 - ((G.time * 5 + i * 3) % 8) * 2), 18, '#c8d8ff', 'center'); });
  txt(LG('오늘 놀이 시간 끝~', "Today's play time is over~"), VW / 2, 300, 22, '#ffe9a0', 'center');
  txt(LG('강아지들 잘 시간이에요 💤', "Time for the dogs to sleep 💤"), VW / 2, 340, 16, '#fff', 'center');
  if (done) txt(LG('내일 또 만나요!', 'See you tomorrow!'), VW / 2, 600, 18, '#ffe9a0', 'center');
  if (L.open) {
    uiBtn(32, 640, 140, 60, '', LG('10분 더', '10 more min'), () => { n.끝낸날 = ''; n.더 = Math.max(n.더, Math.ceil(n.초 / 60) - n.분) + 10; writeSave(); unlock(); }, { name: 'limit-more' });
    uiBtn(188, 640, 140, 60, '', LG('오늘 끝', 'Done for today'), () => { n.끝낸날 = today(); writeSave(); L.open = false; }, { col: '#c8c0a8', name: 'limit-end' });
  } else uiBtn(VW / 2 - 90, 680, 180, 50, '🔒', LG('어른 확인', 'Grown-ups only'), () => { L.adult = adultNew(); }, { col: '#8a90a8', name: 'limit-adult' });
  if (L.adult) drawAdult(L.adult, () => { L.adult = null; L.open = true; sfx.win(); }, () => { L.adult = null; });
  if (G.toastT > 0) { ctx.fillStyle = 'rgba(30,22,16,0.88)'; ctx.fillRect(14, 120, VW - 28, 34); ltxt(G.toast, VW / 2, 129, 14, '#fff', 'center'); }
}
// AR 산책(옛 ar.html)에서 보낸 시간도 놀이 시간에 (같은 출처일 때). sheepdog_ar_play {날, 초}
function mergeARTime() { try {
  const r = JSON.parse(localStorage.getItem('sheepdog_ar_play') || 'null'); if (!r) return;
  localStorage.removeItem('sheepdog_ar_play');
  const n = save.playLimit, t = today(); if (n.날 !== t) { n.날 = t; n.초 = 0; n.더 = 0; }
  if (r.초 > 0) { const v = save.v5; v.기록 = v.기록 || {}; v.기록.AR = (+v.기록.AR || 0) + 1; }
  if (r.날 === t && r.초 > 0) n.초 += r.초; writeSave(); } catch (e) {} }
window.addEventListener('pageshow', mergeARTime);
document.addEventListener('visibilitychange', () => { if (!document.hidden) mergeARTime(); });

// ---------- ⚙ 설정 ----------
SCR.settings = {
  draw() {
    const st = save.settings, sub = G.setSub;
    topBar();
    ltxt(LG('⚙ 설정', '⚙ Settings'), VW / 2, 44, 18, '#fff', 'center');
    const rows = [
      ['🔑', LG('비밀 코드', 'Secret code'), () => askText(LG('비밀 코드', 'Secret code'), '', 20, v => { if (v) enterCode(v); }), '', 'code'],
      [SOUND_ON ? '🔊' : '🔇', LG('소리 모두  ', 'All sound  ') + (SOUND_ON ? LG('켜짐', 'On') : LG('꺼짐', 'Off')), () => { setSound(!SOUND_ON); if (SOUND_ON) { st.효과음 = st.배경음 = true; audioOn(); } writeSave(); }, '', 'sound'],
      ...settingsRowsExtra(st), // extras.js (port2): 효과음 · 배경음 · 조작 · 이야기 · 개인정보 · 이사
      ['📳', LG('진동  ', 'Vibration  ') + (st.진동 !== false ? LG('켜짐', 'On') : LG('꺼짐', 'Off')), () => { st.진동 = st.진동 === false; writeSave(); VIB(30); }, '', 'vib'],
      ['🌐', LG('언어  한국어', 'Language  English'), () => { save.lang = LANG === 'ko' ? 'en' : 'ko'; writeSave(); location.reload(); }, LG('누르면 English', 'Tap for 한국어'), 'lang'],
      ['🔒', LG('놀이 시간  ', 'Play time  ') + limitTxt(save.playLimit.분), () => { G.setSub = { adult: adultNew() }; }, LG('어른 확인 뒤 바꿔요', 'Grown-ups change this'), 'limit'],
    ];
    if (appVer() >= 3) rows.push(['🐕', LG('폰 화면에 강아지', 'Dog on your phone'), () => { G.setSub = { phone: true }; }, LG('위젯 · 움직이는 배경화면', 'Widget · live wallpaper'), 'phone']);
    rows.push(['📒', LG('기록 · 훈장', 'Records · medals'), () => openScr('records'), LG('옛 판 별·훈장·출석', 'Stars, medals, visits'), 'records']);
    rows.push(['🗑', LG('데이터 지우기', 'Reset data'), () => { G.setSub = { reset: G.time, sure: false }; }, LG('처음부터 다시 · 두 번 확인', 'Start over · asks twice'), 'reset']); // 옛 S12 초기화 (두 번 확인·1초 잠금)
    const ORDER = ['code', 'sound', 'sfx', 'bgm', 'vib', 'lang', 'limit', 'phone', 'records', 'joy', 'ghost', 'intro', 'privacy', 'move', 'mail', 'parent', 'reset']; rows.sort((a, b) => ORDER.indexOf(a[4]) - ORDER.indexOf(b[4])); // port3: 📮 우편함 · 🌈 보호자 코너 (맨 뒤)
    const pg = G.setPg | 0, per = 9, pages = Math.ceil(rows.length / per);
    rows.slice(pg * per, pg * per + per).forEach((r, i) => uiBtn(24, 72 + i * 60, VW - 48, 54, r[0], r[1], r[2], { sub: r[3] || undefined, small: true, name: 'set-' + r[4] }));
    if (pages > 1) { uiBtn(24, 624, 140, 44, '◀', LG('앞', 'Prev'), () => { G.setPg = Math.max(0, pg - 1); }, { small: true, off: pg === 0, name: 'set-prev' }); uiBtn(VW - 164, 624, 140, 44, '▶', LG('다음', 'Next'), () => { G.setPg = Math.min(pages - 1, pg + 1); }, { small: true, off: pg >= pages - 1, name: 'set-next' }); ltxt((pg + 1) + '/' + pages, VW / 2, 636, 14, '#fff', 'center'); }
    ltxt('양몰이 새판 · LeDeuxions', VW / 2, 700, 11, '#c8c0a8', 'center');
    backBtn();
    if (!sub) return;
    if (sub.adult) { drawAdult(sub.adult, () => { G.setSub = { pick: true }; sfx.win(); }, () => { G.setSub = null; }); return; }
    G.ui.length = 0; ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, VW, VH);
    if (sub.pick) {
      box(48, 200, VW - 96, 360, '#fff8e8'); ltxt(LG('놀이 시간 고르기', 'Choose play time'), VW / 2, 216, 18, '#3a2a1e', 'center');
      LIMIT_CHOICES.forEach((m, i) => { const on = save.playLimit.분 === m;
        uiBtn(80, 256 + i * 66, VW - 160, 56, '', (on ? '✓ ' : '') + limitTxt(m), () => { const n = save.playLimit; n.분 = m; n.더 = 0; n.끝낸날 = ''; writeSave(); G.setSub = null; }, { col: on ? '#a8d890' : undefined, name: 'limit ' + m }); });
    } else if (sub.reset) { // 옛 화면.js 초기화: 두 번 확인 · 1초 잠금. 새 키·옛 키(v5·v4) 다 지워야 다시 안 합쳐짐
      box(40, 240, VW - 80, 260, '#fff8e8');
      ltxt(sub.sure ? LG('정말 지울까요? 되돌릴 수 없어요', 'Really? This cannot be undone') : LG('강아지·코인·집이 다 없어져요', 'Dogs, coins and houses will be gone'), VW / 2, 270, 15, '#b03a2a', 'center');
      ltxt(LG('어른과 같이 정하세요', 'Decide with a grown-up'), VW / 2, 300, 13, '#3a2a1e', 'center');
      const lock = G.time - sub.reset < 1;
      uiBtn(64, 340, VW - 128, 56, '🗑', sub.sure ? LG('네, 지워요', 'Yes, reset') : LG('지우기', 'Reset'), () => {
        if (!sub.sure) { G.setSub = { reset: G.time, sure: true }; return; }
        try { for (const k of [SAVE_KEY, OLD_KEY, '양몰이', SND_KEY]) localStorage.removeItem(k); } catch (e) {}
        location.href = location.pathname; }, { small: true, off: lock, col: '#f4c0b0', name: 'reset-yes' });
      uiBtn(VW / 2 - 70, 420, 140, 44, '', LG('닫기', 'Close'), () => { G.setSub = null; }, { col: '#c8c0a8', name: 'reset-no' });
    } else if (sub.phone) { // 옛 「🐕 폰 강아지」 창
      box(40, 220, VW - 80, 300, '#fff8e8'); ltxt('🐕 ' + LG('폰 화면에 강아지', 'Dog on your phone'), VW / 2, 238, 18, '#3a2a1e', 'center');
      ltxt(LG('지금 고른 강아지가 나와요', 'Shows the dog you picked'), VW / 2, 268, 14, '#3a2a1e', 'center');
      uiBtn(64, 300, VW - 128, 56, '🏠', LG('홈 화면 위젯', 'Home screen widget'), () => { G.setSub = null; openPetLink('widget'); }, { small: true, name: 'phone-widget' });
      uiBtn(64, 364, VW - 128, 56, '🖼', LG('움직이는 배경화면', 'Live wallpaper'), () => { G.setSub = null; openPetLink('wallpaper'); }, { small: true, name: 'phone-wallpaper' });
      uiBtn(VW / 2 - 70, 448, 140, 44, '', LG('닫기', 'Close'), () => { G.setSub = null; }, { col: '#c8c0a8', name: 'phone-close' });
    }
  },
};

// ---------- 📒 기록 · 훈장 (옛 저장을 버리지 않고 보여 줌) ----------
const BADGES = [['첫양', '첫 양 몰이', 'First herd'], ['백양', '목장 주인', 'Rancher'], ['탄10', '들판 대장', 'Field captain'], ['탄20', '언덕 대장', 'Hill captain'], ['탄30', '목장의 별', 'Ranch star'],
  ['별열', '별 모으기', 'Star collector'], ['별삼십', '별 부자', 'Star rich'], ['색양', '색깔 박사', 'Color expert'], ['늑대10', '늑대 쫓기', 'Wolf chaser'], ['늑대50', '용감한 목동', 'Brave herder'],
  ['대회', '첫 우승', 'First win'], ['도전5', '도전자', 'Challenger'], ['도전10', '대회의 별', 'Trial star'], ['쓰담50', '쓰담쓰담', 'Gentle hands'], ['쓰담200', '쓰담 박사', 'Petting pro'],
  ['공10', '공 놀이', 'Fetch fun'], ['공50', '공 선수', 'Fetch champ'], ['간식20', '간식 요정', 'Treat fairy'], ['밥백', '밥은 사랑', 'Food is love'], ['놀백', '단짝', 'Best friends'],
  ['응가30', '깨끗한 마당', 'Tidy yard'], ['첫산책', '첫 산책', 'First walk'], ['산책10', '산책 친구', 'Walk buddy'], ['AR산책', '요술 산책', 'Magic walk'], ['개세', '한 식구', 'Family'],
  ['뽑기5', '새 친구', 'New friends'], ['집주인', '집 짓기', 'Home sweet home'], ['꾸미기3', '아늑한 방', 'Cozy room'], ['꾸미기6', '꿈의 방', 'Dream room'], ['정원집', '정원 있는 집', 'Garden home'],
  ['연속3', '또 왔어요', 'Back again'], ['일주일', '일주일 개근', 'Seven days'], ['다자람', '다 자랐어요', 'All grown up'], ['단짝', '영원한 단짝', 'Best buddy'], ['완벽10', '완벽한 짖기', 'Perfect barker'], ['첫아기양', '첫 아기양', 'First lamb'], ['구멍10', '구멍 메우기', 'Filled 10 holes'], ['원반10', '원반 받기', '10 frisbee catches'], ['행복10', '행복한 강아지 10번', 'Happy dog 10 times'], ['수확10', '채소 10개 거두기', 'Harvest 10 veggies']];
SCR.records = {
  draw() {
    const v = save.v5 || {}, stars = Array.isArray(v.별) ? v.별 : [], got = (v.훈장 && v.훈장.받음) || {}, at = v.출석 || {}, rec = v.기록 || {}, con = v.대회 || {};
    topBar();
    box(10, 40, VW - 20, 680, '#fff8e8');
    ltxt(LG('📒 기록 · 훈장', '📒 Records · medals'), VW / 2 - 40, 52, 17, '#3a2a1e', 'center');
    uiBtn(VW - 116, 46, 96, 32, '', LG('📖 도감', '📖 Book'), () => openScr('dex'), { small: true, name: 'dex' }); // 📖 도감 (빈칸 채우기 · 보상 없음)
    const L = [
      LG('⭐ 옛 판 별 ', '⭐ Old stars ') + stars.reduce((a, b) => a + (b | 0), 0) + LG(' · 최고 ', ' · best stage ') + (v.최고탄 | 0) + LG('탄 · 데려온 양 ', ' · sheep home ') + (v.돌아온양 | 0),
      LG('🏆 대회 최고 마을 ', '🏆 Trials: village ') + ((con.최고 || {}).마을 | 0) + LG(' · 지역 ', ' · region ') + ((con.최고 || {}).지역 | 0) + LG(' · 전국 ', ' · national ') + ((con.최고 || {}).전국 | 0),
      LG('🎯 도전 최고 ', '🎯 Challenge best ') + ((con.도전 || {}).최고단계 | 0) + LG('단계 · 새판 대회 ', ' · new trial ') + ((save.trialBest && save.trialBest.score) | 0) + LG('점', ' pts'),
      LG('📅 출석 연속 ', '📅 Visits streak ') + (at.연속 | 0) + LG('일 · 최고 ', ' · best ') + (at.최고 | 0) + LG('일', ''),
      LG('🦴 뼈다귀 ', '🦴 Bones ') + (save.bones || 0) + LG(' · 뽑기 ', ' · adopts ') + (v.뽑기횟수 | 0) + LG('번 · 강아지 ', ' · dogs ') + save.dogs.length + LG('마리', ''),
      LG('✋ 쓰담 ', '✋ Pets ') + (rec.쓰담 | 0) + LG(' · 공 ', ' · fetch ') + (rec.공 | 0) + LG(' · 간식 ', ' · treats ') + (rec.간식 | 0) + LG(' · 응가 ', ' · poop ') + (rec.응가 | 0),
      LG('🐺 늑대 ', '🐺 Wolves ') + (rec.늑대 | 0) + LG(' · 산책 ', ' · walks ') + (rec.산책 | 0) + ' · AR ' + (rec.AR | 0) + LG(' · 색양 ', ' · color ') + (rec.색양 | 0),
      LG('✨ 완벽한 짖기 ', '✨ Perfect ') + (rec.완벽 | 0) + LG('번 · 최고 콤보 ', ' · best combo ') + (rec.최고콤보 | 0) + LG(' · 🐺 지켜낸 횟수 ', ' · 🐺 Kept safe ') + (rec.지킴 | 0) + LG('번', ''),
      LG('🐑 태어난 아기양 ', '🐑 Lambs born ') + (rec.아기양 | 0) + LG('마리 · 🕳 구멍 ', ' · 🕳 Holes ') + (rec.구멍 | 0) + LG(' · 🥏 원반 ', ' · 🥏 Frisbee ') + (rec.원반 | 0),
      LG('🐶 행복했던 때 ', '🐶 Happy times ') + (rec.행복 | 0) + LG('번 · 🌱 거둔 채소 ', ' · 🌱 Veggies harvested ') + (rec.수확 | 0) + LG('개 · 나눠 준 채소 ', ' · shared ') + (rec.채소줌 | 0), // tama
      LG('🏡 산 집 ', '🏡 Houses ') + save.houses.length + LG('채 · 가구 ', ' · furniture ') + save.furniture.length + '/6' + LG(' · 비밀 코드 ', ' · codes ') + Object.keys(save.codes).length,
    ];
    L.forEach((s, i) => ltxt(s, 22, 76 + i * (L.length > 10 ? 16 : 17.5), 12, '#3a2a1e')); // tama: 11줄 → 줄 사이 16 // 10줄 (✨ 완벽한 짖기 · 🐑 태어난 아기양 더함)
    const n = BADGES.filter(b => got[b[0]]).length;
    ltxt(LG('🎖 훈장 ', '🎖 Medals ') + n + '/' + BADGES.length, VW / 2, 254, 15, '#3a2a1e', 'center');
    const rh = BADGES.length > 38 ? 22 : BADGES.length > 36 ? 23 : 24; // tama: 40개 → 22 (20줄) // dig: 훈장 38개 → 한 줄 1px 줄여 상자 안에 (19줄)
    BADGES.forEach((b, i) => { const x = 20 + (i % 2) * 162, y = 276 + Math.floor(i / 2) * rh, on = !!got[b[0]];
      ctx.fillStyle = on ? '#ffe9a8' : '#ece2cc'; ctx.fillRect(x, y, 156, rh - 2);
      ltxt((on ? '🎖 ' : '· ') + LG(b[1], b[2]), x + 6, y + 4, 12, on ? '#3a2a1e' : '#9a8c78'); });
    backBtn(() => openScr('settings'), LG('설정으로', 'Back'));
  },
};
// ---------- 📖 도감 「빈칸」 (형 규칙: 즐김이지 중독 아님 — 다 찾아도 보상 없음, 기쁨만 · 잃는 것 없음 · 이 기기 save.dex 에만) ----------
// 본 것 = 그림 + 이름 · 못 본 것 = 같은 그림의 흐린 그림자 + 「???」 (색 말고 글로도 앎). 이미 한 일(강아지·최고 판·아기양·늑대 기록)에서도 채움
if (!save.dex || typeof save.dex !== 'object') save.dex = {};
const DEX_TOP = () => Math.max(save.bestRound | 0, (save.v5 && save.v5.최고탄) | 0);
let DEX_L = null;
const dexList = () => DEX_L || (DEX_L = [
  ...BREED_ORDER.map(b => ({ id: 'dog:' + b, sec: 0, name: () => LG(BREED[b].short, BREED[b].en.split(' ').pop()), has: () => save.dogs.some(d => d.breed === b && !d.gift), kind: 'dog', b })),
  { id: 'sheep:0', sec: 1, name: () => LG('흰 양', 'White'), has: () => true, kind: 'sheep', col: 0 },
  { id: 'sheep:1', sec: 1, name: () => LG('검은 양', 'Black'), has: () => DEX_TOP() >= 8, kind: 'sheep', col: 1 },
  { id: 'sheep:2', sec: 1, name: () => LG('갈색 양', 'Brown'), has: () => DEX_TOP() >= 30, kind: 'sheep', col: 2 },
  { id: 'lamb', sec: 1, name: () => LG('아기양', 'Lamb'), has: () => !!save.lamb || (save.v5.기록.아기양 | 0) > 0, kind: 'lamb' },
  ...(typeof PASTURES !== 'undefined' ? PASTURES : []).map(p => ({ id: 'pa:' + p.id, sec: 2, name: () => LG(p.ko, p.en), has: () => p.at <= 0 || DEX_TOP() >= p.at, kind: 'pa', p })),
  { id: 'fox', sec: 3, name: () => LG('여우', 'Fox'), has: () => DEX_TOP() >= 10, kind: 'wolf', w: '여우' },
  { id: 'wolf', sec: 3, name: () => LG('늑대', 'Wolf'), has: () => DEX_TOP() >= 15 || (save.v5.기록.늑대 | 0) > 0, kind: 'wolf', w: '늑대' },
  { id: 'chief', sec: 3, name: () => LG('늑대 대장', 'Wolf chief'), has: () => DEX_TOP() >= 30, kind: 'wolf', w: '늑대', chief: true },
]); // 처음 쓸 때 만듦 (풀밭 표 PASTURES 는 pasture.js 에서 나중에 읽힘)
const DEX_SEC = [['🐕 강아지', '🐕 Dogs'], ['🐑 양', '🐑 Sheep'], ['🌿 풀밭', '🌿 Meadows'], ['🐺 늑대 · 여우', '🐺 Wolves & foxes']];
function dexSee(id) { if (!id || save.dex[id]) return false; save.dex[id] = 1; writeSave(); return true; } // 처음 만났을 때 한 번 (조용히)
function dexSync() { let ch = false; for (const e of dexList()) if (!save.dex[e.id]) { let h = false; try { h = e.has(); } catch (er) {} if (h) { save.dex[e.id] = 1; ch = true; } } if (ch) writeSave(); return ch; }
function dexCount() { return dexList().filter(e => save.dex[e.id]).length; }
function dexPic(e, cx, by) { // 그림 한 칸 (바닥 가운데 cx,by). 본 것·못 본 것 모두 같은 그림
  ctx.save();
  if (e.kind === 'dog') drawDogAt({ breed: e.b, coat: 0, days: 99, id: -1, level: 1 }, 0, 0, cx, by, 1, false);
  else if (e.kind === 'sheep') { const k = 1.6; ctx.translate(cx, by); ctx.scale(k, k); ctx.translate(-cx, -by); drawSheepCol({ ref: { wool: 50, clean: 100, deco: '', id: 0 }, col: e.col, face: 1, penned: true }, cx, by, [0], 0, 0, 0); }
  else if (e.kind === 'lamb') { const k = 1.6; ctx.translate(cx, by); ctx.scale(k, k); ctx.translate(-cx, -by); drawSheepSpr({ wool: 20, clean: 100, deco: '', id: 0, lamb: true }, 0, 0, cx - 16, by - 30, false, 1, false); }
  else if (e.kind === 'wolf') { const k = e.chief ? 1.9 : 1.45, w = { kind: e.w, chief: !!e.chief, st: 'go', t: 9, timer: 0, face: 1 }; ctx.translate(cx, by); ctx.scale(k, k); ctx.translate(-cx, -by);
    if (!(typeof hdWolf === 'function' && hdWolf(w, cx, by, 1))) blit(IMG[e.w] || IMG['늑대'], 0, 0, 32, 32, cx - 16, by - 29, 32, 32, false); }
  else if (e.kind === 'pa') { rrFill(cx - 26, by - 46, 52, 42, 12, e.p.col || '#d8f0b8'); ltxt(e.p.icon, cx, by - 39, 26, '#000', 'center'); }
  ctx.restore();
}
const DEX_FILTER = (() => { try { return 'filter' in ctx; } catch (e) { return false; } })();
SCR.dex = {
  draw() {
    dexSync(); // 이미 한 일로 채움 (바뀔 때만 저장)
    topBar(); box(10, 40, VW - 20, 680, '#fff8e8');
    const DEX = dexList(), n = dexCount(), all = DEX.length;
    ltxt(LG('📖 도감', '📖 Sheepdog book'), VW / 2, 52, 18, '#3a2a1e', 'center');
    ltxt(LG(n + '/' + all + ' 찾았어요', 'Found ' + n + '/' + all), VW / 2, 76, 14, '#6b5040', 'center');
    const W = 76, H = 90, GAP = 6, X0 = Math.round((VW - (4 * W + 3 * GAP)) / 2);
    let y = 100;
    DEX_SEC.forEach((sc, si) => {
      const L = DEX.filter(e => e.sec === si); ltxt(LG(sc[0], sc[1]), 22, y, 13, '#3a2a1e'); y += 20;
      L.forEach((e, i) => { const x = X0 + (i % 4) * (W + GAP), yy = y + Math.floor(i / 4) * (H + 6), on = !!save.dex[e.id], cx = x + W / 2, by = yy + 62;
        rrFill(x, yy, W, H, 12, on ? '#ffe9a8' : '#ece2cc');
        ctx.save(); ctx.beginPath(); ctx.rect(x, yy, W, H); ctx.clip();
        if (!on) { if (DEX_FILTER) ctx.filter = 'brightness(0) opacity(0.22)'; else ctx.globalAlpha = 0.14; } // 흐린 그림자
        dexPic(e, cx, by);
        ctx.restore(); ctx.filter = 'none'; ctx.globalAlpha = 1;
        if (on && e.kind === 'sheep' && typeof shapeMark === 'function') shapeMark(x + W - 13, yy + 13, e.col, false); // ●▲■ 모양 표 (색약)
        const nm = on ? e.name() : '???'; ltxt(nm, cx, yy + 70, nm.length > 7 ? 10 : 12, on ? '#3a2a1e' : '#9a8c78', 'center');
        G.ui.push({ x, y: yy, w: W, h: H, fn: () => {}, label: 'dex ' + e.id + (on ? ' seen' : ' unseen') }); });
      y += Math.ceil(L.length / 4) * (H + 6) + 4;
    });
    if (n >= all) { const b = Math.sin(G.time * 3) * 2; ltxt(LG('다 찾았어요! 🎉', 'You found them all! 🎉'), VW / 2, Math.min(y + 2, 694) + b, 16, '#3a2a1e', 'center'); }
    backBtn(() => openScr('records'), LG('기록으로', 'Back'));
  },
};
Object.assign(window.__game, { dexSee, dexSync, dexCount, dexList, openScr, enterCode, codeHash, petLink, openPetLink, appVer, lockNow, unlock, setRep, coatSheet, resyncOld, syncOld, progressLv, badgeCount, isOpen, limitTick, HOUSES, FURN, spawnPals }); // 시험용 손잡이 (port1)
