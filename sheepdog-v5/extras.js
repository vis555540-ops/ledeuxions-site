// extras.js — port2 (12/31): 🚶 진짜 산책(걸음 300) + 📷 AR 산책 · 📦 이사 코드 (2027-03-01 까지) · 🎬 이야기 다시 보기 · 30판 끝 장면
//  · 🕹 조이스틱 조작 · 효과음/배경음 따로. 옛 판: 화면.js S14(1259~1409) · S2(201~219) · 이사.js · S12.
'use strict';
const WALK_GOAL = 300, WALK_DAY = 3, WALK_COIN = 5, MOVE_END = '2027-03-01';
const MOVE_API = (() => { const q = params.get('moveapi'); return (q ? q : 'https://api.ledeuxions.com') + '/sheepdog/move'; })();
const joyOn = () => (save.settings || {}).조작 === '조이스틱';
const sfxOn = () => (save.settings || {}).효과음 !== false, bgmOn = () => (save.settings || {}).배경음 !== false;
function arRestSec() { try { return Math.max(0, Math.ceil((+(localStorage.getItem('sheepdog_ar_rest_until') || 0) - Date.now()) / 1000)); } catch (e) { return 0; } }
const mmss = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
// ---------- 🚶 진짜 산책 ----------
const WALK = { st: 'start', steps: 0, scroll: 0, dogs: [], sensor: null, got: 0, lp: null, base: null, up: false, last: -9999, paused: false, wake: null, rewarded: false, noteT: 0, now: () => performance.now() };
function walkDay() { const w = save.v5.산책 || (save.v5.산책 = {}); if (w.날 !== today()) { w.날 = today(); w.보상 = 0; } if (w.보상 == null) w.보상 = 0; w.걸음 = w.걸음 | 0; return w; }
function walkEnter() {
  Object.assign(WALK, { st: 'start', steps: 0, scroll: 0, paused: false, rewarded: false, noteT: 0 }); walkDay();
  const L = [save.dog, ...save.dogs.filter(d => d.yard && d !== save.dog)].slice(0, 3);
  WALK.dogs = L.map((d, i) => ({ d, x: [184, 116, 252][i], y: [612, 604, 618][i], ph: i * 0.83, heart: 0 }));
}
function walkSensorOff() { if (WALK.sensor) { window.removeEventListener('devicemotion', WALK.sensor); WALK.sensor = null; } }
async function walkWakeOn() { try { if (!navigator.wakeLock || WALK.wake || document.hidden) return; const w = await navigator.wakeLock.request('screen'); if (G.scr !== 'walk' || WALK.st !== 'walk') { w.release(); return; } WALK.wake = w; } catch (e) {} }
function walkWakeOff() { try { if (WALK.wake) WALK.wake.release(); } catch (e) {} WALK.wake = null; }
function walkLeave() { walkSensorOff(); walkWakeOff(); WALK.st = 'start'; }
function walkStart() { // iOS: 손가락 뗄 때 물어야 허락 창 → 단추는 누를 때라도 requestPermission 부름 (옛 판은 올림)
  Object.assign(WALK, { st: 'walk', steps: 0, paused: false, rewarded: false, got: 0, lp: null, base: null, up: false, last: -9999 }); walkWakeOn();
  if (WALK.sensor) return;
  const attach = () => { WALK.sensor = e => walkMotion(e); window.addEventListener('devicemotion', WALK.sensor);
    setTimeout(() => { if (G.scr === 'walk' && WALK.st === 'walk' && !WALK.got) walkNoSensor(); }, 2000); };
  try { if (typeof DeviceMotionEvent === 'undefined') return walkNoSensor();
    if (typeof DeviceMotionEvent.requestPermission === 'function') DeviceMotionEvent.requestPermission().then(attach, attach); else attach(); } catch (e) { walkNoSensor(); }
}
function walkNoSensor() { WALK.st = 'watch'; walkSensorOff(); toast(LG('이 기기는 걸음을 셀 수 없어요', "This device can't count steps")); }
function walkMotion(e) { // 옛 흔들림(): 크기 → 저역 0.35 → 기준 0.03 → 1.1 넘는 봉우리 하나 = 한 걸음 (250ms)
  if (G.mode !== 'scr' || G.scr !== 'walk') { walkLeave(); return; }
  const a = e.accelerationIncludingGravity; if (!a || a.x == null) return; WALK.got++;
  const m = Math.hypot(a.x || 0, a.y || 0, a.z || 0); if (WALK.lp == null) { WALK.lp = m; WALK.base = m; return; }
  WALK.lp += 0.35 * (m - WALK.lp); WALK.base += 0.03 * (m - WALK.base); const v = WALK.lp - WALK.base, t = WALK.now();
  if (!WALK.up && v > 1.1) { WALK.up = true; if (t - WALK.last >= 250) { WALK.last = t; walkStep(); } } else if (WALK.up && v < 0.3) WALK.up = false;
}
function walkStep() {
  if (WALK.st !== 'walk' || WALK.paused || document.hidden) return; const w = walkDay();
  WALK.steps++; w.걸음++; WALK.scroll += 4; if (WALK.steps >= WALK_GOAL) walkDone();
}
function walkDone() {
  const w = walkDay(); WALK.st = 'done'; recAdd('산책');
  if (w.보상 < WALK_DAY) { w.보상++; w.코인 = (w.코인 | 0) + WALK_COIN; save.coins += WALK_COIN; WALK.rewarded = true;
    for (const p of WALK.dogs) { p.d.mood = Math.min(100, p.d.mood + 15); p.heart = 2; p.d.plays = (p.d.plays || 0) + 1; bondGive(p.d, 3); }
    const f = WALK.dogs[0]; if (f) { f.d.hunger = Math.min(100, hungerOf(f.d) + 5); f.d.fedAt = Date.now(); }
    sfx.win(); VIB([40, 30, 60]); missionAdd(1); if (!save.v5.처음.산책) { save.v5.처음.산책 = true; toast(LG('처음 같이 산책했어요', 'Your first walk together')); } }
  else { sfx.click(); for (const p of WALK.dogs) p.heart = 1.2; }
  writeSave(); walkWakeOff(); badgeNotice();
}
document.addEventListener('visibilitychange', () => { if (G.mode !== 'scr' || G.scr !== 'walk') return; if (document.hidden) { if (WALK.st === 'walk') WALK.paused = true; walkWakeOff(); } else if (WALK.st === 'walk') { WALK.noteT = 3.5; walkWakeOn(); } });
SCR.walk = {
  update(dt) { if (WALK.noteT > 0) WALK.noteT -= dt;
    for (const p of WALK.dogs) if (p.heart > 0) p.heart -= dt;
    WALK.moving = WALK.st === 'watch' || (WALK.st === 'walk' && !WALK.paused && WALK.now() - WALK.last < 1500); if (WALK.moving) WALK.scroll = (WALK.scroll + dt * 68) % 720; },
  draw() {
    if (!WALK.dogs.length) walkEnter();
    const h = hourNow(), night = h >= 19 || h < 6, sc = WALK.scroll;
    ctx.fillStyle = night ? '#1c2540' : '#8fc7e8'; ctx.fillRect(0, 0, VW, VH);
    ctx.fillStyle = night ? '#fff8e0' : '#ffe9a0'; ctx.beginPath(); ctx.arc(292, 88, night ? 22 : 26, 0, Math.PI * 2); ctx.fill();
    if (night) for (let i = 0; i < 26; i++) softDot((i * 134 + (i * i * 22) % 106) % VW + 1, (i * 62 + (i * i * 10) % 74) % 236 + 1, 1.25, ctx.fillStyle); // softfx: 둥근 별빛
    ctx.fillStyle = night ? '#25324a' : '#7ab6d8'; for (let i = -1; i < 4; i++) { const x = Math.round(i * 180 - (sc * 0.25) % 180); ctx.beginPath(); ctx.ellipse(x + 90, 428, 124, 52, 0, Math.PI, 0); ctx.fill(); }
    ctx.fillStyle = night ? '#2a3a2a' : '#5f9a3c'; ctx.fillRect(0, 424, VW, VH - 424); ctx.fillStyle = night ? '#4a4238' : '#b09a70'; ctx.fillRect(0, 584, VW, 60);
    ctx.fillStyle = night ? '#5a5248' : '#c8b48a'; for (let i = -1; i < 14; i++) ctx.fillRect(Math.round(i * 60 - sc % 60), 612, 28, 6);
    for (let i = -1; i < 5; i++) { const x = Math.round(i * 168 - sc % 168); if (typeof HD !== 'undefined' && HD.ok && hdPutH('마당/나무_활엽', x + 52, 436, 94)) continue; if (IMG['나무_활엽']) ctx.drawImage(IMG['나무_활엽'], x + 20, 340); }
    for (const p of WALK.dogs) { const row = WALK.moving ? 1 : 4; drawDogAt(p.d, row, Math.floor((G.time + p.ph) * (WALK.moving ? 8 : 3)), p.x, p.y, 1, true);
      if (p.heart > 0) txt('♥', p.x, Math.round(p.y - 72 - (1 - Math.min(1, p.heart)) * 16), 18, '#ff8aa0', 'center'); }
    topBar(); const w = walkDay(), left = Math.max(0, WALK_DAY - w.보상);
    if (WALK.st === 'start') {
      box(20, 100, VW - 40, 300, '#fff8e8');
      ltxt(LG('진짜 산책 🚶', 'Real Walk 🚶'), VW / 2, 116, 20, '#3a2a1e', 'center');
      ltxt(LG('폰을 들고 300걸음 걸어요', 'Walk 300 steps holding your phone'), VW / 2, 150, 14, '#3a2a1e', 'center');
      ltxt(LG('다 걸으면 🦴 간식 + 코인 ' + WALK_COIN, 'Finish for a 🦴 treat + ' + WALK_COIN + ' coins'), VW / 2, 174, 13, '#5a4a38', 'center');
      box(36, 200, VW - 72, 62, '#fff1c8', '#e0a458'); ltxt(LG('엄마·아빠랑 같이 걸어요!', 'Walk with Mom or Dad!'), VW / 2, 210, 14, '#8a3a1a', 'center'); ltxt(LG('걸을 땐 앞을 보세요 👀', 'Look ahead while walking 👀'), VW / 2, 236, 14, '#8a3a1a', 'center');
      ltxt(LG('앱을 켜 둔 동안만 걸음을 세요', 'Steps count only while the app is open'), VW / 2, 272, 12, '#5a4a38', 'center');
      ltxt(LG('오늘 남은 횟수 ', 'Left today ') + left + '/' + WALK_DAY, VW / 2, 292, 12, '#5a4a38', 'center');
      uiBtn(80, 318, VW - 160, 50, '🚶', LG('출발!', "Let's go!"), walkStart, { name: 'walk-start' });
      const rest = arRestSec();
      uiBtn(80, 420, VW - 160, 44, rest > 0 ? '🔒' : '📷', rest > 0 ? 'AR ' + mmss(rest) : LG('AR 산책', 'AR walk'), () => { // 옛 판 그대로: 저장하고 ar.html 로 (5분 놀면 10분 쉼은 ar.js 가)
        const r = arRestSec(); if (r > 0) { toast(LG('쉬는 시간이에요 🐕💤 ', 'Rest time 🐕💤 ') + mmss(r)); return; } writeSave(); location.href = 'ar.html'; }, { small: true, col: rest > 0 ? '#b8b0a0' : '#a8d890', name: 'walk-ar' });
    } else if (WALK.st === 'walk') {
      box(20, 100, VW - 40, 172, '#fff8e8'); ltxt(LG('진짜 산책 🚶', 'Real Walk 🚶'), VW / 2, 112, 16, '#3a2a1e', 'center');
      ltxt(String(WALK.steps), VW / 2, 136, 56, '#3a2a1e', 'center'); ltxt(LG('걸음', 'steps'), VW / 2, 202, 14, '#3a2a1e', 'center');
      bar(44, 228, VW - 88, WALK.steps / WALK_GOAL); ltxt(WALK.steps + ' / ' + WALK_GOAL, VW / 2, 252, 12, '#3a2a1e', 'center');
      if (WALK.paused) { box(40, 290, VW - 80, 112, '#fff8e8'); ltxt(LG('잠깐 멈췄어요', 'Paused'), VW / 2, 302, 16, '#3a2a1e', 'center'); ltxt(LG('앱을 안 보는 동안은 걸음을 못 세요', "Steps aren't counted while the app is hidden"), VW / 2, 328, 11, '#3a2a1e', 'center');
        uiBtn(VW / 2 - 70, 350, 140, 40, '▶', LG('계속', 'Resume'), () => { WALK.paused = false; walkWakeOn(); }, { small: true, name: 'walk-resume' }); }
      else if (WALK.noteT > 0) txt(LG('앱을 안 보는 동안은 걸음을 못 세요', "Steps aren't counted while the app is hidden"), VW / 2, 300, 12, '#ffe9a0', 'center');
      txt(LG('걸을 땐 앞을 보세요 👀', 'Look ahead while walking 👀'), VW / 2, 680, 14, '#fff', 'center');
    } else if (WALK.st === 'done') {
      box(28, 110, VW - 56, 270, '#fff8e8'); ltxt(LG('산책 끝! ♥', 'Walk done! ♥'), VW / 2, 128, 22, '#3a2a1e', 'center'); ltxt(WALK.steps + LG(' 걸음', ' steps'), VW / 2, 166, 16, '#3a2a1e', 'center');
      if (WALK.rewarded) { ltxt('🦴 ' + LG('간식을 받았어요', 'Got a treat'), VW / 2, 200, 14, '#3a2a1e', 'center'); ltxt('💰 +' + WALK_COIN, VW / 2, 228, 18, '#3a2a1e', 'center'); }
      else ltxt(LG('오늘 선물은 다 받았어요', "All of today's gifts received"), VW / 2, 214, 14, '#3a2a1e', 'center');
      uiBtn(44, 292, 132, 50, '↺', LG('한 번 더', 'Again'), walkStart, { small: true, name: 'walk-again' });
      uiBtn(184, 292, 132, 50, '🏠', LG('마당', 'Yard'), () => { walkLeave(); toYard(); }, { small: true, col: '#a8d890', name: 'walk-yard' });
    } else { box(20, 100, VW - 40, 90, '#fff8e8'); ltxt(LG('산책', 'Walk'), VW / 2, 114, 18, '#3a2a1e', 'center'); ltxt(LG('이 기기는 걸음을 셀 수 없어요', "This device can't count steps"), VW / 2, 146, 13, '#8a3a1a', 'center');
      txt(LG('화면 속에서 같이 걸어요', 'Walking together on screen'), VW / 2, 680, 14, '#fff', 'center'); }
    backBtn(() => { walkLeave(); toYard(); });
  },
};
// ---------- 📦 이사 코드 ----------
const MOVE = { st: '', code: '', err: '', busy: false };
function moveOldRaw() { try { return localStorage.getItem('양몰이_v5'); } catch (e) { return null; } }
function moveSaveObj() { // 옛 저장 꼴(양몰이_v5)로 — 새 판에서 늘어난 코인·뼈다귀·고른 개도 같이
  const raw = moveOldRaw(); if (!raw) return null; let o; try { o = JSON.parse(raw); } catch (e) { return null; } if (!o || !Array.isArray(o.개)) return null;
  o.코인 = Math.max(o.코인 | 0, save.coins | 0); o.뼈다귀 = Math.max(o.뼈다귀 | 0, save.bones | 0); if (o.개.some(g => g && g.아이디 === save.dogId)) o.선택개 = save.dogId;
  for (const k of ['돌아온양', '최고탄', '출석', '훈장', '기록', '처음']) if (save.v5[k] != null) o[k] = save.v5[k];
  return o;
}
async function moveGet() {
  const s = moveSaveObj(); if (!s) { MOVE.err = LG('옮길 옛 진행이 없어요', 'No old progress to move'); return; }
  MOVE.busy = true; MOVE.err = '';
  try { writeSave(); const r = await fetch(MOVE_API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ save: s }) });
    const j = await r.json().catch(() => ({})); if (!r.ok || !j.code) throw new Error(j.error || r.status);
    try { localStorage.setItem('양몰이_이사코드', JSON.stringify({ 코드: j.code, 날: today() })); } catch (e) {}
    MOVE.code = j.code; MOVE.st = 'code'; sfx.win(); }
  catch (e) { MOVE.err = LG('인터넷이 안 되거나 잠깐 막혔어요. 조금 뒤에 다시 눌러 주세요.', 'No internet, or the server is busy. Please try again.'); }
  MOVE.busy = false;
}
async function movePut(code) {
  code = String(code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, ''); if (!/^[A-Z0-9]{6}$/.test(code)) { MOVE.err = LG('코드는 6글자예요.', 'The code is 6 letters.'); return; }
  MOVE.busy = true; MOVE.err = '';
  try { const r = await fetch(MOVE_API + '/' + code), j = await r.json().catch(() => ({}));
    if (r.status === 404) throw new Error(LG('코드를 못 찾았어요. 글자를 다시 봐 주세요.', 'Code not found. Please check the letters.'));
    if (r.status === 410) throw new Error(LG('이미 쓴 코드예요. 옛 앱에서 새로 받아 주세요.', 'That code was already used.'));
    if (!r.ok || !j.save || !Array.isArray(j.save.개) || !j.save.개.length) throw new Error(LG('코드를 열 수 없어요. 조금 뒤에 다시 해 주세요.', "Couldn't open that code."));
    const sv = j.save; let inst = {}; try { inst = JSON.parse(localStorage.getItem('양몰이_이사') || '{}') || {}; } catch (e) {}
    if (!inst.옮김선물) { sv.뼈다귀 = (sv.뼈다귀 | 0) + 50; inst.옮김선물 = 1; } sv.처음 = sv.처음 || {}; sv.처음.이사옴 = code; inst.물음 = 1; inst.이사옴 = code; inst.선물 = 1;
    localStorage.setItem('양몰이_이사', JSON.stringify(inst)); localStorage.setItem('양몰이_v5', JSON.stringify(sv));
    MOVE.st = 'done'; sfx.win(); if (!navigator.webdriver || params.get('movereload') === '1') setTimeout(() => location.reload(), 900); else { resyncOld(); writeSave(); } }
  catch (e) { MOVE.err = e && e.message && !/fetch|network|Failed/i.test(e.message) ? e.message : LG('인터넷이 안 되나 봐요. 연결하고 다시 눌러 주세요.', "Looks like you're offline."); }
  MOVE.busy = false;
}
SCR.move = {
  draw() {
    topBar(); ltxt(LG('📦 이사 코드', '📦 Move code'), VW / 2, 44, 18, '#fff', 'center');
    box(20, 80, VW - 40, 560, '#fff8e8');
    ltxt(LG(MOVE_END.slice(0, 4) + '년 3월 1일까지', 'Until March 1, ' + MOVE_END.slice(0, 4)), VW / 2, 96, 12, '#8a6a4a', 'center');
    if (MOVE.st === 'code') {
      ltxt(LG('이 코드를 새 앱 첫 화면에 넣으면', 'Enter this code in the new app'), VW / 2, 130, 14, '#3a2a1e', 'center'); ltxt(LG('강아지랑 진행이 그대로 와요 🐕', 'and your dogs come along 🐕'), VW / 2, 152, 14, '#3a2a1e', 'center');
      box(60, 186, VW - 120, 70, '#ffffff'); ltxt(MOVE.code, VW / 2, 202, 34, '#3a2a1e', 'center');
      uiBtn(80, 272, VW - 160, 48, '📋', LG('코드 복사', 'Copy code'), () => { try { navigator.clipboard.writeText(MOVE.code); toast(LG('복사됨 ✓', 'Copied ✓')); } catch (e) {} }, { small: true, name: 'move-copy' });
      ltxt(LG('코드는 30일 동안 써요. 다시 받아도 돼요.', 'The code works for 30 days.'), VW / 2, 336, 12, '#5a4a38', 'center');
      const dogs = (moveSaveObj() || { 개: [] }).개.map(g => g.이름 || g.견종).slice(0, 6).join(', ');
      ltxt(LG('옮길 강아지: ', 'Dogs moving: ') + dogs, VW / 2, 358, 12, '#5a4a38', 'center');
    } else if (MOVE.st === 'done') { ltxt(LG('이사 끝! 진행이 그대로 왔어요.', 'Move complete!'), VW / 2, 200, 16, '#3a2a1e', 'center'); ltxt('🎁 🦴50', VW / 2, 236, 18, '#3a2a1e', 'center'); }
    else {
      const has = !!moveSaveObj();
      ltxt(LG('양몰이가 새 앱으로 바뀌어요.', 'Sheepdog has a new app.'), VW / 2, 128, 14, '#3a2a1e', 'center');
      ltxt(LG('이사 코드를 받아 두면 강아지랑 진행이 그대로 와요.', 'Get a move code to bring your dogs.'), VW / 2, 150, 12, '#3a2a1e', 'center');
      uiBtn(60, 186, VW - 120, 54, '📦', MOVE.busy ? LG('맡기는 중…', 'Saving…') : LG('이사 코드 받기', 'Get move code'), () => { if (!MOVE.busy) moveGet(); }, { off: !has, offFn: () => toast(LG('옮길 옛 진행이 없어요', 'No old progress to move')), name: 'move-get' });
      ltxt(LG('새 앱이면: 받은 코드 6글자 넣기', 'On the new app: enter the 6-letter code'), VW / 2, 270, 12, '#5a4a38', 'center');
      uiBtn(60, 294, VW - 120, 54, '⌨', MOVE.busy ? LG('가져오는 중…', 'Loading…') : LG('이사 코드 넣기', 'Enter move code'), () => { if (!MOVE.busy) askText(LG('이사 코드 6글자', '6-letter move code'), '', 6, v => { if (v) movePut(v); }); }, { name: 'move-put' });
      ltxt(LG('지금 진행은 옮겨 온 것과 합쳐져요.', 'It merges with your current progress.'), VW / 2, 362, 12, '#8a3a1a', 'center');
    }
    if (MOVE.err) { ctx.font = 'bold 12px sans-serif'; ltxt(MOVE.err, VW / 2, 590, 12, '#b0452a', 'center'); }
    backBtn(() => { MOVE.st = ''; MOVE.err = ''; toYard(); });
  },
};
// ---------- 🎬 이야기 (옛 S2 네 장) · 30판 끝 장면 ----------
const CUTS = {
  intro: [['달빛목장의 밤. 양 100마리가 잠들어 있어요.', 'Night at Moonlight Farm. 100 sheep asleep.', 'night'], ['천둥!', 'Thunder!', 'thunder'],
    ['울타리가 부서지고 양들이 흩어졌어요.', 'The fence broke. The sheep scattered.', 'scatter'], ['개가 일어났어요. 다 데려와야 해요.', 'The dog is up. Bring them all home.', 'dog']],
};
function openCut(kind, back) { G.cut = { list: kind === 'finale' ? [['양 ' + (save.v5.돌아온양 | 0) + '마리가 돌아왔어요. 다음 목장을 준비하고 있어요', (save.v5.돌아온양 | 0) + ' sheep are home. The next farm is on its way', 'night']] : CUTS.intro, i: 0, kind, back: back || '' };
  if (kind === 'finale') recAdd('탄30끝'); openScr('cut'); }
function cutNext(skip) { const c = G.cut; c.i++; if (skip || c.i >= c.list.length) { if (c.kind === 'intro' && !save.v5.인트로봄) save.v5.인트로봄 = true; writeSave(); if (c.back === 'settings') openScr('settings'); else if (c.kind === 'finale') { toYard(); openScr('map'); } else toYard(); } }
SCR.cut = {
  draw() {
    const c = G.cut; if (!c) return; const [ko, en, pic] = c.list[c.i];
    ctx.fillStyle = pic === 'thunder' ? '#f4f0e6' : '#141a30'; ctx.fillRect(0, 0, VW, VH);
    box(20, 80, VW - 40, 440, '#fff8e8'); ctx.save(); ctx.beginPath(); ctx.rect(24, 84, VW - 48, 432); ctx.clip();
    ctx.fillStyle = pic === 'thunder' ? '#2a3055' : '#222a48'; ctx.fillRect(24, 84, VW - 48, 432);
    if (pic !== 'thunder') { ctx.fillStyle = '#fff8e0'; ctx.beginPath(); ctx.arc(280, 140, 24, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#222a48'; ctx.beginPath(); ctx.arc(290, 132, 20, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2f4a2a'; ctx.fillRect(24, 420, VW - 48, 100); }
    if (pic === 'night' || pic === 'scatter') for (let i = 0; i < 6; i++) { const x = pic === 'night' ? 60 + i * 44 : 40 + (i * 94) % 280, y = pic === 'night' ? 400 + (i % 2) * 28 : 340 + (i * 62) % 160;
      const row = pic === 'night' ? (SHEEP_ROWS.sleep || SHEEP_ROWS.idle) : (SHEEP_ROWS.scared || SHEEP_ROWS.idle); drawSheepSpr(null, row[0], Math.floor(G.time * 3 + i) % row[1], x - 32, y - 60, i % 2 === 0, 2, false); }
    if (pic === 'scatter') { ctx.fillStyle = '#7a5230'; ctx.fillRect(80, 380, 200, 12); ctx.fillRect(160, 360, 16, 60); }
    if (pic === 'thunder') { ctx.strokeStyle = '#ffe680'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(180, 100); ctx.lineTo(150, 220); ctx.lineTo(190, 230); ctx.lineTo(160, 360); ctx.stroke(); }
    if (pic === 'dog') drawDogAt(save.dog, 2, Math.floor(G.time * 6), 180, 460, 3, false);
    ctx.restore();
    box(20, 540, VW - 40, 120, '#fff8e8'); ltxt(LG(ko, en), VW / 2, 570, 15, '#3a2a1e', 'center');
    ltxt(LG('눌러서 계속', 'Tap to continue') + ' (' + (c.i + 1) + '/' + c.list.length + ')', VW / 2, 680, 13, '#8a90a8', 'center');
    G.ui.unshift({ x: 0, y: 0, w: VW, h: VH, label: '', name: 'cut-next', fn: () => cutNext(false) }); // 화면 아무 데나 (그리지 않는 칸)
    uiBtn(VW - 104, 20, 92, 40, '', LG('건너뛰기', 'Skip'), () => cutNext(true), { small: true, col: '#c8c0a8', name: 'cut-skip' });
  },
};
// ---------- ⚙ 설정 줄 (settings.js 가 부름) ----------
function settingsRowsExtra(st) {
  const onOff = b => b ? LG('켜짐', 'On') : LG('꺼짐', 'Off');
  const rows = [
    ['🔔', LG('효과음  ', 'Sound effects  ') + onOff(SOUND_ON && sfxOn()), () => { if (!SOUND_ON) { setSound(true); st.효과음 = true; } else st.효과음 = !sfxOn(); writeSave(); audioOn(); }, '', 'sfx'],
    ['🎵', LG('배경음  ', 'Music  ') + onOff(SOUND_ON && bgmOn()), () => { if (!SOUND_ON) { setSound(true); st.배경음 = true; } else st.배경음 = !bgmOn(); writeSave(); audioOn(); }, '', 'bgm'],
    ['🕹', LG('조작  ', 'Controls  ') + (joyOn() ? LG('조이스틱', 'Joystick') : LG('탭', 'Tap')), () => { st.조작 = joyOn() ? '탭' : '조이스틱'; writeSave(); }, LG('양몰이 판에서', 'In herding stages'), 'joy'],
    ['🎬', LG('이야기 다시 보기', 'Replay intro'), () => openCut('intro', 'settings'), '', 'intro'],
    ['🔏', LG('개인정보처리방침', 'Privacy policy'), () => { try { window.open('privacy/', '_blank'); } catch (e) {} }, '', 'privacy'],
  ];
  if (!APP_NATIVE && today() < MOVE_END) rows.push(['📦', LG('새 앱으로 이사', 'Move to new app'), () => { MOVE.st = ''; MOVE.err = ''; openScr('move'); }, LG('이사 코드', 'Move code'), 'move']);
  return rows;
}
// 조이스틱 그림 (양몰이 판 · 누르는 동안)
function drawJoy() { if (!joyOn() || !input.down || G.state !== 'play' || (G.mode !== 'field' && G.mode !== 'trial')) return;
  const x = input.jx, y = input.jy; let dx = input.sx - x, dy = input.sy - y; const L = Math.hypot(dx, dy); if (L > 44) { dx *= 44 / L; dy *= 44 / L; }
  ctx.save(); ctx.globalAlpha = 0.5; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 44, 0, Math.PI * 2); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + dx, y + dy, 16, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
Object.assign(window.__game, { WALK, walkEnter, walkStep, walkDone, walkStart, MOVE, moveGet, movePut, openCut, cutNext, joyOn, arRestSec, settingsRowsExtra });
