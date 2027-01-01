// 양몰이 새판 — 1단계 (넓은 들판 + 카메라 + 첫 1분 + 양 무리 손맛) · 2단계 대회장 · 3단계 앞마당·목장 하루·강아지 키우기
// 화면 360×780 게임 픽셀, 그림 1px = 게임 1px, 정수 배율만.
'use strict';
// 저장·글·날짜·견종은 save.js (먼저 읽힘). 강아지 여럿·개집은 dogs.js, 집·가구는 house.js, 설정·놀이 시간·비밀 코드는 settings.js
// 옛 집 코드(옛 자료.js 집목록) → 옛 제미나이 그림. flip = 옛 화면.js 처럼 (뒤집기 없는 집은 뒤집어 그려 문이 오른쪽)
const DOGH_LIST = [
  { code: 'box', img: 'g_box', flip: true }, { code: 'basic', img: 'g_wood', flip: true }, { code: 'red', img: 'g_red', flip: true },
  { code: '예쁜', img: 'g_fairy', flip: true }, { code: 'log', img: 'g_log', flip: false }, { code: '별빛', img: 'g_loft', flip: true },
  { code: 'garden', img: 'g_terrace', flip: false }, { code: 'glass', img: 'g_glass', flip: false }, { code: 'castle', img: 'g_castle', flip: false },
  { code: '별의집', img: 'g_palace', flip: true }, { code: '정원있는', img: 'g_garden', flip: false, drawn: true }]; // 💐 정원 있는 집: 옛 판처럼 코드로 그림 (house.js gardenHouseCanvas)
function doghouse() { return DOGH_LIST.find(h => h.code === save.doghouse) || DOGH_LIST[1]; } // 기본 = 나무 집

// ---------- 난수 (씨앗) ----------
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------- 그림 ----------
const IMG = {};
// ?dog=진도견 · ?dog=코기_아기 (시험용 견종 바꾸기)
const DOG_DEBUG = (() => { const q = params.get('dog') || ''; const base = q.replace(/_아기$/, ''); return DOG_BREEDS.includes(base) ? q : ''; })();
const PUPPY_DAYS = 5; // 함께한 날 5일부터 어른 (옛 게임 v5.70 과 같음)
function dogKeyOf(d) { return '개/' + ((d === save.dog && DOG_DEBUG) || (d.breed + (d.days < PUPPY_DAYS ? '_아기' : ''))); }
function dogKey() { return dogKeyOf(save.dog); }
function dogFSOf(d) { return dogKeyOf(d).endsWith('_아기') ? 32 : 48; }
function dogFS() { return dogFSOf(save.dog); } // 칸 크기
function dogImg(d) { d = d || save.dog; return coatSheet(dogKeyOf(d), d.coat | 0); } // 털색 (dogs.js)
const IMG_NAMES = [...DOG_BREEDS.map(b => '개/' + b), ...DOG_BREEDS.map(b => '개/' + b + '_아기'), '양_동작', '풀A', '풀B', '풀C', '흙', '진한풀',
  '가장자리_북', '가장자리_남', '가장자리_동', '가장자리_서', '가장자리_북동', '가장자리_북서', '가장자리_남동', '가장자리_남서',
  '나무_활엽', '나무_침엽', '덤불_둥근', '덤불_뾰족', '바위_24x20', '바위_40x28', '꽃_데이지', '꽃_튤립', '풀무더기', '울타리_가로',
  '대회장/관중_A', '대회장/관중_B', '대회장/관중_C', '대회장/깃대_네모', '대회장/깃대_삼각', '대회장/심판깃발', '대회장/우리입구',
  '대회장/울타리_기둥', '대회장/울타리_세로', '대회장/주인', '대회장/화살표_양',
  '양/양_털긴', '양/양_털보통', '양/양_털깎은', '양/오버레이_얼룩', '양/오버레이_리본', '양/오버레이_모자', '양/오버레이_화관', '양/오버레이_목걸이', '양/오버레이_깃발목줄',
  '양/털뭉치', '양/빗', '양/솔', '마당/통나무집', '마당/옛집', ...DOGH_LIST.filter(h => !h.drawn).map(h => '개집/' + h.img), '마당/개집', '마당/밥그릇', '마당/물통', '마당/나무_큰활엽', '마당/나무_활엽', '마당/나무_침엽',
  '얼굴/보더콜리', '얼굴/코기', '얼굴/골든리트리버', '얼굴/진도견', '늑대', '여우']; // port2: 옛 얼굴 4장 · 늑대·여우
function loadImages() {
  return Promise.all(IMG_NAMES.map(n => new Promise((res, rej) => {
    const im = new Image(); im.onload = () => { IMG[n] = im; res(); }; im.onerror = () => rej(new Error('img ' + n)); im.src = 'img/' + n + '.png';
  }))).then(loadHeadJson);
}
// 3단계 그림 (이음 12/30): 양 세 벌·오버레이는 양_동작과 같은 5×6 칸 → 같은 칸으로 겹쳐 그림. 머리점 json 은 따로 놓는 것용
let HEAD_JSON = null;
function loadHeadJson() { return fetch('img/양/양_머리점.json').then(r => r.json()).then(j => { HEAD_JSON = j; }).catch(() => {}); }
// 개 시트 48×48: 0가만(2) 1걷기(4) 2달리기(4) 3하품(4) 4앉기(2) 5짖기(2). 머리가 왼쪽.
const DOG_ROWS = { idle: [0, 2], walk: [1, 4], run: [2, 4], yawn: [3, 4], sit: [4, 2], bark: [5, 2] };
// 양 시트 32×32: 0가만(2) 1걷기(4) 2먹기(5) 3앉기(2) 4잠(2) 5놀람(2). 머리가 왼쪽. 달리기 줄은 없음 → 걷기를 빠르게.
const SHEEP_ROWS = { idle: [0, 2], walk: [1, 4], eat: [2, 5], sit: [3, 2], sleep: [4, 2], scared: [5, 2] };

// ---------- 화면 ----------
const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
let SCALE = 1;
function resize() {
  const dpr = window.devicePixelRatio || 1;
  const pw = window.innerWidth * dpr, ph = window.innerHeight * dpr;
  const fit = Math.min(pw / VW, ph / VH);
  SCALE = Math.max(1, Math.floor(fit));
  cv.width = VW * SCALE; cv.height = VH * SCALE;
  let cssW = VW * SCALE / dpr, cssH = VH * SCALE / dpr;
  if (fit < 1) { cssW = VW * fit / dpr; cssH = VH * fit / dpr; } // 너무 작은 창: CSS로만 줄임
  cv.style.width = cssW + 'px'; cv.style.height = cssH + 'px';
  ctx.imageSmoothingEnabled = false;
}
window.addEventListener('resize', resize);
resize();

// ---------- 소리 (형 12/31 「짖는 소리가 옛날 비트 게임 소리」 → 옛 게임 진짜 소리 파일 snd/*.mp3 을 WebAudio로) ----------
let AC = null, MASTER = null, AUDIO_UNLOCKED = false;
let SOUND_ON = (() => { try { return localStorage.getItem(SND_KEY) !== 'off'; } catch (e) { return true; } })();
// 파일: 옛 ledeuxions-site/sheepdog/소리/ 에서 복사만 함 (옛 것은 안 고침)
// softui 12/31: 8비트 「띠리리」 → 부드러운 CC0 소리 (출처·라이선스 snd/CREDITS.md, 옛 파일은 snd/_old/)
const SND_FILES = [...DOG_BREEDS.map(b => '짖기_' + b), '짖기', '양', '들임', '이김', '짐', '누름', '레벨업', '코인', '털', '솔', '반짝', '편지', '첨벙', '당김', '배경_목장', '배경_첫화면'];
const SND_RAW = {}, BUF = {}, SND_STAT = { total: SND_FILES.length, fetched: 0, ok: 0, fail: [] };
SND_FILES.forEach(n => fetch('snd/' + n + '.mp3?v=snd2').then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
  .then(ab => { SND_RAW[n] = ab; SND_STAT.fetched++; if (AC) decodeOne(n); }).catch(e => SND_STAT.fail.push(n + ':' + e.message)));
function decodeOne(n) { // 옛 사파리는 콜백 꼴만 됨 → 둘 다
  const ab = SND_RAW[n]; if (!ab || !AC) return; delete SND_RAW[n];
  const done = b => { if (!BUF[n]) { BUF[n] = b; SND_STAT.ok++; } }, bad = e => { if (!BUF[n]) SND_STAT.fail.push(n + ':decode'); };
  try { const p = AC.decodeAudioData(ab, done, bad); if (p && p.then) p.then(done, () => {}); } catch (e) { bad(e); }
}
// 형 12/31 「소리는 못들음」: 안드로이드 크롬은 손가락 '떼기'(pointerup/touchend)에서만 소리를 허락함 → 누를 때·뗄 때 다 깨움
function audioOn() {
  const ua = navigator.userActivation;
  if (!AC) {
    if (ua && !ua.isActive && !ua.hasBeenActive) return; // 아직 허락 전: 만들면 멈춘 채로 생김 → 떼기 때 만듦
    try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = null; return; }
    MASTER = AC.createGain(); MASTER.gain.value = SOUND_ON ? 1 : 0;
    const comp = AC.createDynamicsCompressor ? AC.createDynamicsCompressor() : null; // 여러 소리 겹쳐도 안 깨지게
    if (comp) { MASTER.connect(comp); comp.connect(AC.destination); } else MASTER.connect(AC.destination);
    Object.keys(SND_RAW).forEach(decodeOne);
  }
  if (AC.state !== 'running' && !document.hidden) { try { const pr = AC.resume(); pr && pr.catch && pr.catch(() => {}); } catch (e) {} }
  if (!AUDIO_UNLOCKED || AC.state !== 'running') { // 아무 소리 없는 아주 짧은 소리 한 번 (옛 폰·사파리 깨우기)
    try { const b = AC.createBuffer(1, 1, 22050), src = AC.createBufferSource(); src.buffer = b; src.connect(AC.destination); src.start(0); AUDIO_UNLOCKED = true; } catch (e) {}
  }
}
['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'click', 'keydown'].forEach(ev => window.addEventListener(ev, audioOn, { capture: true, passive: true }));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (AC && AC.state === 'running') { try { AC.suspend(); } catch (e) {} } return; } // 다른 앱 가면 배경 음악도 멈춤
  if (AC && AC.state !== 'running' && navigator.userActivation && navigator.userActivation.hasBeenActive) audioOn(); });
function setSound(on) { SOUND_ON = on; try { localStorage.setItem(SND_KEY, on ? 'on' : 'off'); } catch (e) {} if (MASTER) MASTER.gain.value = on ? 1 : 0; }
function tone(f0, f1, dur, type, vol, delay) {
  if (!AC || !MASTER || !SOUND_ON || !sfxOn()) return; const t = AC.currentTime + (delay || 0);
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(MASTER); o.start(t); o.stop(t + dur + 0.03);
  sfx.n++;
}
function playBuf(n, vol, rate) { // 파일 소리. 없으면 false → 합성음으로
  if (!AC || !MASTER || !SOUND_ON || !sfxOn()) return true; const b = BUF[n]; if (!b) return false;
  try { const s = AC.createBufferSource(), g = AC.createGain(); s.buffer = b; if (rate) s.playbackRate.value = rate;
    g.gain.value = vol; s.connect(g); g.connect(MASTER); s.start(); sfx.n++; return true; } catch (e) { return false; }
}
const SFX_LAST = {}; // 같은 소리가 너무 촘촘히 겹치지 않게 (솔질·첨벙)
function sfxGap(n, sec) { const t = performance.now(); if (t - (SFX_LAST[n] || 0) < sec * 1000) return false; SFX_LAST[n] = t; return true; }
const sfx = { n: 0, // softui: 파일 소리는 옛 크기보다 작게 만듦(평균 -17~-24dB, 꼭대기 -3dB). 파일이 없을 때만 부드러운 사인 합성음
  pop() { playBuf('털', 0.7, 0.92 + Math.random() * 0.16) || tone(620, 980, 0.08, 'sine', 0.15); },   // 털뭉치·작은 일
  click() { playBuf('누름', 0.7) || tone(600, 700, 0.04, 'sine', 0.12); },  // 단추 (말랑한 「뽁」)
  pen() { playBuf('들임', 0.8) || sfx.pop(); },                      // 양이 우리에 들어감 · 대회 문 통과
  bark() { const b = save && save.dog && save.dog.breed; playBuf('짖기_' + b, 0.85) || playBuf('짖기', 0.85) || (tone(430, 220, 0.1, 'sine', 0.15), tone(380, 200, 0.09, 'sine', 0.13, 0.13)); },
  win() { playBuf('이김', 0.75) || [523, 659, 784, 1047].forEach((f, i) => tone(f, f * 1.01, 0.2, 'sine', 0.18, i * 0.11)); },
  lose() { playBuf('짐', 0.7) || tone(300, 150, 0.3, 'sine', 0.15); },
  levelup() { playBuf('레벨업', 0.75) || sfx.win(); },                // 강아지 레벨업
  coin() { playBuf('코인', 0.75) || sfx.win(); },                     // 사기 (코인 짤랑)
  baa() { playBuf('양', 0.75, 0.94 + Math.random() * 0.12) || tone(340, 300, 0.32, 'sine', 0.15); },
  tug() { playBuf('당김', 0.6, 0.9 + Math.random() * 0.2) || tone(180, 120, 0.05, 'sine', 0.12); }, // 터그 줄 (폭신 「툭」)
  brush() { if (sfxGap('솔', 0.12)) playBuf('솔', 0.55, 0.9 + Math.random() * 0.2) || tone(1900, 1500, 0.04, 'sine', 0.02); }, // 빗질 사각사각
  fluff() { playBuf('털', 0.45, 1.05 + Math.random() * 0.2) || tone(1300, 900, 0.05, 'sine', 0.025); },       // 털깎기: 털뭉치 「뽁」
  splash() { if (sfxGap('첨벙', 0.35)) playBuf('첨벙', 0.5, 0.9 + Math.random() * 0.25); },   // 물웅덩이·목욕
  ding() { if (!playBuf('반짝', 0.7, 0.85)) { tone(988, 988, 0.22, 'sine', 0.14, 0); tone(784, 784, 0.35, 'sine', 0.14, 0.24); } else setTimeout(() => playBuf('반짝', 0.6, 0.67), 230); }, // 띵~동 (선물 상자)
  mail() { playBuf('편지', 0.7) || (tone(660, 990, 0.18, 'sine', 0.1, 0), tone(990, 1320, 0.2, 'sine', 0.08, 0.16)); },
  whistle() { // 호루라기: 옛 사각파(삐익) → 부드러운 사인 + 살짝 떨림 (CC0 호루라기 파일을 못 찾아 합성으로 둠)
    if (!AC || !MASTER || !SOUND_ON || !sfxOn()) return; const t = AC.currentTime;
    [[0, 0.24, 1500, 1900], [0.24, 0.34, 1900, 1600]].forEach(([d, len, f0, f1]) => { const o = AC.createOscillator(), g = AC.createGain(), lf = AC.createOscillator(), lg = AC.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(f0, t + d); o.frequency.exponentialRampToValueAtTime(f1, t + d + len); lf.frequency.value = 18; lg.gain.value = 40; lf.connect(lg); lg.connect(o.frequency);
      g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.1, t + d + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + d + len);
      o.connect(g); g.connect(MASTER); o.start(t + d); lf.start(t + d); o.stop(t + d + len + 0.03); lf.stop(t + d + len + 0.03); });
    sfx.n++; },
  perfect() { playBuf('양', 0.7, 1.3); playBuf('반짝', 0.55) || (tone(1046, 1568, 0.12, 'sine', 0.1, 0.06), tone(1318, 2093, 0.14, 'sine', 0.08, 0.16)); }, // ✨ 완벽한 짖기: 신난 「매~」 + 반짝
};
// 배경 음악: 마당·풀밭·돌보기·터그에서 「배경_목장」 작게 되풀이. 🔊/🔇 하나로 같이 꺼짐 (MASTER 뒤)
let BGM = null;
function bgmTick() {
  const want = SOUND_ON && bgmOn() && AC && AC.state === 'running' && BUF['배경_목장'] && G.mode && G.mode !== 'trial' && !G.locked;
  if (want && !BGM) { try { const s = AC.createBufferSource(), g = AC.createGain(); s.buffer = BUF['배경_목장']; s.loop = true;
      g.gain.setValueAtTime(0.0001, AC.currentTime); g.gain.exponentialRampToValueAtTime(0.2, AC.currentTime + 1.5); // 살살 커짐
      s.connect(g); g.connect(MASTER); s.start(); BGM = { s, g }; } catch (e) {} }
  else if (!want && BGM) { try { BGM.s.stop(); } catch (e) {} BGM = null; }
}

// ---------- 화살표 그림 (코드로 그린 픽셀 화살표, 8방향) ----------
function makeArrow(dir8, fill, edge, square) { // softfx: 옛 15칸 화살 모양 그대로, 매끈한 선으로 6배 미리 그림
  const a = dir8 * Math.PI / 4, ux = Math.cos(a), uy = Math.sin(a), px = -uy, py = ux, P = (al, sd) => [7.5 + ux * al + px * sd, 7.5 + uy * al + py * sd];
  return hiCanvas(15, 15, 6, g => { const tw = square ? 3.2 : 1.6, t0 = square ? -6.5 : -5.5;
    const pts = [P(6.5, 0), P(-1, 6), P(-1, tw), P(t0, tw), P(t0, -tw), P(-1, -tw), P(-1, -6)];
    g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath();
    g.lineJoin = 'round'; g.lineWidth = 2; g.strokeStyle = edge; g.stroke(); g.fillStyle = fill; g.fill(); });
}
const ARROW_SHEEP = [], ARROW_PEN = [];
for (let i = 0; i < 8; i++) { ARROW_SHEEP.push(makeArrow(i, '#fffaf0', '#3a2a1e', false)); ARROW_PEN.push(makeArrow(i, '#c8925a', '#3a2a1e', true)); }

// 손가락 힌트 (픽셀 손)
const HAND = [
  '....XX.......',
  '...XooX......',
  '...XooX......',
  '...XooX......',
  '...XooXXX....',
  '...XooXooXX..',
  '.XXXooXooXoX.',
  'XooXooooooooX',
  'XoooooooooooX',
  '.XoooooooooX.',
  '..XooooooooX.',
  '...XoooooooX.',
  '....XXXXXXX..',
];
// softfx: 옛 13칸 픽셀 손 모양 그대로, 매끈한 선으로 8배 미리 그림 (손가락 하나 세운 손)
const handCv = hiCanvas(15, 15, 8, g => { g.translate(1, 1); // 둘레 1칸 여유 (테두리 안 잘림) · 검지 세운 손 = 「여기 눌러요」
  const rr = (x, y, w, h, r) => { g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  const shapes = [() => rr(3.2, 0.2, 3.4, 8.6, 1.7), () => rr(5.8, 4.6, 2.9, 3.6, 1.4), () => rr(8, 5.2, 2.7, 3.4, 1.3), () => rr(10.1, 5.9, 2.5, 3.2, 1.2),
    () => { g.save(); g.translate(1.9, 8.4); g.rotate(-0.75); rr(-1.5, -2.6, 3, 5.2, 1.5); g.restore(); }, () => rr(1.6, 7, 11, 5.8, 2.8)];
  g.lineJoin = 'round'; g.lineWidth = 1.8; g.strokeStyle = '#2a1e16'; g.beginPath(); shapes.forEach(f => f()); g.stroke();
  g.fillStyle = '#fff4e0'; for (const f of shapes) { g.beginPath(); f(); g.fill(); }
  g.lineCap = 'round'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(6.6, 5.4); g.lineTo(6.6, 6.6); g.moveTo(8.6, 6); g.lineTo(8.6, 7.1); g.moveTo(10.6, 6.7); g.lineTo(10.6, 7.7); g.stroke(); });

// ---------- 바닥 (한 번 미리 그림) ----------
let groundCv = null;
let groundField = null, groundTrial = null;
function buildGround() {
  const r = mulberry(20261230);
  groundCv = groundField = document.createElement('canvas'); groundCv.width = WW; groundCv.height = WH;
  const g = groundCv.getContext('2d'); g.imageSmoothingEnabled = false;
  const TX = Math.ceil(WW / 32), TY = Math.ceil(WH / 32);
  const map = new Array(TX * TY).fill(0); // 0 풀, 1 흙
  const dirtRect = (x0, y0, w, h) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (x >= 0 && y >= 0 && x < TX && y < TY) map[y * TX + x] = 1; };
  // 흙길 하나(가로) + 흙 자리 몇 개 (모두 네모 → 가장자리 8방향 타일이 딱 맞음)
  dirtRect(2, 27, TX - 4, 3);
  dirtRect(4, 8, 4, 3); dirtRect(24, 14, 3, 3); dirtRect(6, 40, 5, 3); dirtRect(25, 41, 4, 4);
  const isD = (x, y) => x >= 0 && y >= 0 && x < TX && y < TY && map[y * TX + x] === 1;
  // 진한 풀 덩어리
  const dark = new Set();
  for (let k = 0; k < 14; k++) { const cx = Math.floor(r() * TX), cy = Math.floor(r() * TY), n = 2 + Math.floor(r() * 4); for (let i = 0; i < n; i++) dark.add((cy + Math.floor(r() * 2)) * TX + cx + Math.floor(r() * 3)); }
  for (let y = 0; y < TY; y++) for (let x = 0; x < TX; x++) {
    let name;
    if (isD(x, y)) {
      const n = !isD(x, y - 1), s = !isD(x, y + 1), w = !isD(x - 1, y), e = !isD(x + 1, y);
      name = n && w ? '가장자리_북서' : n && e ? '가장자리_북동' : s && w ? '가장자리_남서' : s && e ? '가장자리_남동' : n ? '가장자리_북' : s ? '가장자리_남' : w ? '가장자리_서' : e ? '가장자리_동' : '흙';
    } else if (dark.has(y * TX + x)) name = '진한풀';
    else { const v = r(); name = v < 0.45 ? '풀A' : v < 0.8 ? '풀B' : '풀C'; }
    g.drawImage(IMG[name], x * 32, y * 32);
  }
}

// ---------- 세계 ----------
const G = {
  state: 'load', round: 1, time: 0, roundTime: 0, stateT: 0,
  cam: { x: 0, y: 0 }, dog: null, sheep: [], props: [], flats: [], obst: [], walls: [], gateWall: null, pen: null,
  touched: false, penned: 0, stars: 0, texts: [], parts: [], story: '', ui: [], herdKind: '', panel: '', msg: '', msgT: 0,
};
const input = { down: false, sx: 0, sy: 0, keys: new Set(), lastDown: 0, lastX: 0, lastY: 0 };

// 텍스트·입자 풀 (매 프레임 새로 만들지 않음)
for (let i = 0; i < 24; i++) G.texts.push({ on: false, x: 0, y: 0, t: 0, s: '' });
for (let i = 0; i < 260; i++) G.parts.push({ on: false, x: 0, y: 0, vx: 0, vy: 0, t: 0, c: '#fff', s: 4, g: 120, img: null, k: 1, sh: 'dot', rot: 0, spin: 0 });
function addText(x, y, s) { const o = G.texts.find(o => !o.on); if (o) { o.on = true; o.x = x; o.y = y; o.t = 0; o.s = s; } }
const CONF = ['#ffd76a', '#ff8fa3', '#8fd3ff', '#b6f08a', '#ffffff', '#c89bff'];
const CONF_SH = ['rect', 'dot', 'heart', 'rect', 'star5', 'dot', 'rect'];
function burst(x, y, n, spread) {
  for (let i = 0; i < n; i++) { const p = G.parts.find(p => !p.on); if (!p) return;
    const a = Math.random() * Math.PI * 2, v = spread * (0.4 + Math.random() * 0.6);
    p.on = true; p.x = x; p.y = y; p.vx = Math.cos(a) * v; p.vy = Math.sin(a) * v - spread * 0.6; p.t = 1.6 + Math.random() * 0.9; p.c = CONF[i % CONF.length]; p.s = 4 + Math.floor(Math.random() * 3); p.g = 120; p.img = null;
    p.sh = CONF_SH[i % CONF_SH.length]; if (p.sh === 'heart' || p.sh === 'star5') p.s += 3; p.rot = Math.random() * Math.PI * 2; p.spin = (Math.random() - 0.5) * 8; } // softfx: 둥근 네모·동그라미·하트·별 꽃종이
}

// ---------- 판 만들기 ----------
function makePen(L, T, pieces, gapPieces, gateBottom) {
  const W = pieces * 32, H = 96, R = L + W, B = T + H;
  const g0 = Math.floor((pieces - gapPieces) / 2), gx0 = L + g0 * 32, gx1 = gx0 + gapPieces * 32;
  const pen = { L, T, R, B, W, H, pieces, g0, gapPieces, gx0, gx1, gateBottom, gcx: (gx0 + gx1) / 2, gy: gateBottom ? B + 13 : T + 13,
                in: { x0: L + 6, x1: R - 6, y0: T + 18, y1: B + 8 } };
  const walls = [];
  const rowRects = (yTop, withGap) => {
    if (!withGap) { walls.push({ x: L - 6, y: yTop + 8, w: W + 12, h: 10 }); return; }
    walls.push({ x: L - 6, y: yTop + 8, w: gx0 - L + 6, h: 10 }); walls.push({ x: gx1, y: yTop + 8, w: R + 6 - gx1, h: 10 });
  };
  rowRects(T, !gateBottom); rowRects(B, gateBottom);
  walls.push({ x: L - 6, y: T + 8, w: 12, h: H + 10 }); walls.push({ x: R - 6, y: T + 8, w: 12, h: H + 10 });
  G.gateWall = { x: gx0, y: (gateBottom ? B : T) + 8, w: gx1 - gx0, h: 10 };
  G.walls = walls; G.pen = pen;
}

function roundDef(n) {
  if (n === 1) return { count: 3, pen: { L: 460, T: 640, pieces: 5, gap: 3, bottom: true }, flock: { x: 540, y: 950 }, dog: { x: 540, y: 1100 }, obstacles: 0, par: 32 }; // 우리 문 ~200px
  const r = mulberry(n * 7919 + 13);
  const count = n === 2 ? 5 : n === 3 ? 8 : Math.min(12, 8 + (n - 3));
  const pieces = n === 2 ? 5 : 4, gap = n === 2 ? 3 : 2;
  const W = pieces * 32;
  const L = Math.round(100 + r() * (WW - 200 - W)), Tp = Math.round(160 + r() * (WH - 420));
  const bottom = Tp < WH / 2 ? true : false;
  const gcx = L + W / 2, gy = bottom ? Tp + 96 + 13 : Tp + 13, ny = bottom ? 1 : -1;
  const D = n === 2 ? 430 : n === 3 ? 560 : 620;
  let fx, fy, tries = 0;
  do { const ang = (r() < 0.5 ? -1 : 1) * (0.6 + r() * 0.45); // 곧은 줄이 아니게 35~60도 돌림
       fx = gcx + Math.sin(ang) * D; fy = gy + ny * Math.cos(ang) * D; tries++; }
  while ((fx < 90 || fx > WW - 90 || fy < 90 || fy > WH - 90) && tries < 40);
  fx = Math.max(90, Math.min(WW - 90, fx)); fy = Math.max(90, Math.min(WH - 90, fy));
  const ax = fx - gcx, ay = fy - gy, al = Math.hypot(ax, ay) || 1;
  const dx = Math.max(40, Math.min(WW - 40, fx + ax / al * 150 - ay / al * 60)), dy = Math.max(60, Math.min(WH - 40, fy + ay / al * 150 + ax / al * 60));
  const dist = Math.hypot(fx - gcx, fy - gy);
  return { count, pen: { L, T: Tp, pieces, gap, bottom }, flock: { x: fx, y: fy }, dog: { x: dx, y: dy }, obstacles: Math.min(8, 2 + n), par: Math.round(15 + count * 5 + dist / 20) };
}

const PROP_KIND = {
  '나무_활엽': { w: 64, h: 96, foot: 92, r: 10 }, '나무_침엽': { w: 64, h: 96, foot: 92, r: 9 },
  '덤불_둥근': { w: 32, h: 24, foot: 21, r: 11 }, '덤불_뾰족': { w: 32, h: 24, foot: 21, r: 11 },
  '바위_24x20': { w: 24, h: 20, foot: 17, r: 9 }, '바위_40x28': { w: 40, h: 28, foot: 24, r: 15 },
};

function startRound(n) { G.herdKind = ''; setupField(roundDef(n), n, null); }
// 들판 판 차리기 (1단계 판 · 3단계 목장 하루 둘 다). refs = 저장된 양 (이름·털·꾸미기)
function setupField(def, n, refs) {
  G.mode = 'field'; WW = 1080; WH = 1560; groundCv = groundField; hideButtons(); G.panel = '';
  G.round = n; G.def = def; G.roundTime = 0; G.penned = 0; G.stars = 0;
  for (const o of G.texts) o.on = false; for (const p of G.parts) p.on = false; G.pf = null; G.combo = 0; // ✨ 콤보는 판마다 새로
  makePen(def.pen.L, def.pen.T, def.pen.pieces, def.pen.gap, def.pen.bottom);
  const P = G.pen;
  if (def.closedPen) G.walls.push(G.gateWall); // 아픈 양 찾기: 집 우리 문은 닫혀 있음
  // 강아지
  G.dog = { x: def.dog.x, y: def.dog.y, vx: 0, vy: 0, face: 1, mode: 'idle', anim: 0, idleT: 0, barkT: 0, barkCd: 0, yawned: false };
  // 양
  const seed = def.seed || n;
  const r = mulberry(seed * 31 + 5);
  G.sheep.length = 0;
  const count = refs ? refs.length : def.count;
  for (let i = 0; i < count; i++) {
    const a = i / count * Math.PI * 2 + r(), d = 10 + r() * (12 + count * 3);
    G.sheep.push({ x: def.flock.x + Math.cos(a) * d, y: def.flock.y + Math.sin(a) * d, vx: 0, vy: 0, fear: 0, fearN: 0, face: r() < 0.5 ? 1 : -1,
                   anim: r() * 5, wa: r() * 6.28, graze: r() * 3, penned: false, hop: 0, scaredT: 0, act: 'idle', ref: refs ? refs[i] : null,
                   limp: !!(refs && refs[i].limp), odd: !!(refs && refs[i].limp), wf: refs ? woolFrac(refs[i].wool) : 0 }); // 털 길이 (0 깎음 ~ 1 가득) — 들판에서만 느려짐
  }
  // 털 긴 양(70%↑)이 있으면 하루 한 번 살짝 알려 줌 (벌 아님)
  G.woolHint = false;
  if (refs && G.sheep.some(s => s.wf > 0.7) && save.woolHintDay !== today()) { G.woolHint = true; save.woolHintDay = today(); writeSave(); }
  // 소품 (씨앗으로 흩뿌림, 우리·양·개 자리 피함)
  G.props.length = 0; G.flats.length = 0; G.obst.length = 0;
  const DP = def.decor ? addDecorPen(def.decor) : null;
  const pr = mulberry(seed * 1000 + 7);
  const goal = def.goal || { x: P.gcx, y: P.gy };
  const avoid = (x, y, m) => {
    if (x > P.L - 50 - m && x < P.R + 50 + m && y > P.T - 40 - m && y < P.B + 70 + m) return true;
    if (DP && x > DP.L - 50 - m && x < DP.R + 50 + m && y > DP.T - 40 - m && y < DP.B + 70 + m) return true;
    if (def.goal && Math.hypot(x - goal.x, y - goal.y) < 140 + m) return true;
    if (Math.hypot(x - def.flock.x, y - def.flock.y) < 80 + m) return true;
    if (Math.hypot(x - def.dog.x, y - def.dog.y) < 50 + m) return true;
    if (n === 1 && x > 370 && x < 710 && y > 560 && y < 1200) return true; // 첫 판은 길을 비움
    // 양 → 우리 사이 길목은 큰 것을 두지 않음 (장애물은 따로 몇 개만)
    const gx = goal.x, gy = goal.y, ax = def.flock.x - gx, ay = def.flock.y - gy, L2 = ax * ax + ay * ay;
    const t = Math.max(0, Math.min(1, ((x - gx) * ax + (y - gy) * ay) / L2)), qx = gx + ax * t, qy = gy + ay * t;
    if (Math.hypot(x - qx, y - qy) < 70 + m) return true;
    for (const o of G.obst) if (Math.hypot(x - o.x, y - o.y) < o.r + 26) return true;
    return false;
  };
  const place = (kind, count, solid) => {
    for (let i = 0, tries = 0; i < count && tries < count * 30; tries++) {
      const x = 30 + pr() * (WW - 60), y = 40 + pr() * (WH - 60);
      if (avoid(x, y, solid ? 10 : -30)) continue;
      addProp(kind, x, y, solid); i++;
    }
  };
  place('나무_활엽', 12, true); place('나무_침엽', 12, true);
  place('덤불_둥근', 10, true); place('덤불_뾰족', 8, true);
  place('바위_40x28', 6, true); place('바위_24x20', 8, true);
  place('꽃_데이지', 40, false); place('꽃_튤립', 30, false); place('풀무더기', 50, false);
  // 길목 장애물 (2판부터)
  if (def.obstacles) {
    const gx = goal.x, gy = goal.y, ax = def.flock.x - gx, ay = def.flock.y - gy, al = Math.hypot(ax, ay);
    const kinds = ['바위_40x28', '덤불_둥근', '바위_24x20', '덤불_뾰족'];
    for (let i = 0; i < def.obstacles; i++) {
      const t = 0.28 + pr() * 0.45, side = (pr() < 0.5 ? -1 : 1) * (34 + pr() * 46);
      const x = gx + ax * t - ay / al * side, y = gy + ay * t + ax / al * side;
      let ok = true; for (const o of G.obst) if (Math.hypot(x - o.x, y - o.y) < 50) ok = false;
      if (ok) addProp(kinds[i % 4], x, y, true);
    }
  }
  addColorPens(def, n); // field2.js: 8판~ 색깔 우리 · 늑대 준비
  penProps(P);
  if (def.closedPen) G.props.push({ kind: 'spr', img: '대회장/우리입구', sx: 64, sy: 0, w: 64, h: 40, x: P.gx0 + ((P.gx1 - P.gx0 - 64) >> 1), y: (P.gateBottom ? P.B : P.T) - 16, sortY: (P.gateBottom ? P.B : P.T) + 19, flip: false });
  // 카메라 바로 강아지 쪽
  { const [fx, fy] = camFocus(); G.cam.x = clampCamX(fx - VW / 2); G.cam.y = clampCamY(fy - VH / 2); }
  G.state = 'play'; G.stateT = 0;
  afterSetup(n); // field2.js: 양 색 · 보조견 · 시작 팝업
}
// 우리 울타리 조각 (Y 정렬용)
function penProps(P) {
  for (let i = 0; i < P.pieces; i++) {
    const x = P.L + i * 32, inGap = i >= P.g0 && i < P.g0 + P.gapPieces;
    if (!(inGap && !P.gateBottom)) G.props.push({ kind: 'fence', x, y: P.T, sortY: P.T + 19 });
    if (!(inGap && P.gateBottom)) G.props.push({ kind: 'fence', x, y: P.B, sortY: P.B + 19 });
  }
  for (let y = P.T; y <= P.B; y += 12) { G.props.push({ kind: 'post', x: P.L - 6, y, sortY: y + 19 }); G.props.push({ kind: 'post', x: P.R - 7, y, sortY: y + 19 }); }
}
// 닫힌 우리 (그림 + 벽, 문까지 막힘) — 목장 하루에서 '다른 쪽' 우리
function addDecorPen(d) {
  const L = d.L, T = d.T, W = d.pieces * 32, H = 96, R = L + W, B = T + H;
  G.walls.push({ x: L - 6, y: T + 8, w: W + 12, h: 10 }, { x: L - 6, y: B + 8, w: W + 12, h: 10 }, { x: L - 6, y: T + 8, w: 12, h: H + 10 }, { x: R - 6, y: T + 8, w: 12, h: H + 10 });
  for (let i = 0; i < d.pieces; i++) { G.props.push({ kind: 'fence', x: L + i * 32, y: T, sortY: T + 19 }); G.props.push({ kind: 'fence', x: L + i * 32, y: B, sortY: B + 19 }); }
  for (let y = T; y <= B; y += 12) { G.props.push({ kind: 'post', x: L - 6, y, sortY: y + 19 }); G.props.push({ kind: 'post', x: R - 7, y, sortY: y + 19 }); }
  return { L, T, R, B };
}
function addProp(kind, x, y, solid) {
  x = Math.round(x); y = Math.round(y);
  const k = PROP_KIND[kind];
  if (k) { G.props.push({ kind, x: x - (k.w >> 1), y: y - k.foot, sortY: y }); if (solid) G.obst.push({ x, y: y - 2, r: k.r }); }
  else G.flats.push({ kind, x: x - 8, y: y - 14 });
}
const clampCamX = x => Math.max(0, Math.min(WW - VW, x));
const clampCamY = y => Math.max(0, Math.min(WH - VH, y));

// ---------- 충돌 ----------
function pushOutRect(o, r, w) {
  const cx = Math.max(w.x, Math.min(o.x, w.x + w.w)), cy = Math.max(w.y, Math.min(o.y, w.y + w.h));
  let dx = o.x - cx, dy = o.y - cy, d2 = dx * dx + dy * dy;
  if (d2 >= r * r) return;
  if (d2 < 1e-6) { // 가운데가 안에 들어옴 → 가장 가까운 면으로
    const l = o.x - w.x, rr = w.x + w.w - o.x, t = o.y - w.y, b = w.y + w.h - o.y, m = Math.min(l, rr, t, b);
    if (m === l) o.x = w.x - r; else if (m === rr) o.x = w.x + w.w + r; else if (m === t) o.y = w.y - r; else o.y = w.y + w.h + r;
    return;
  }
  const d = Math.sqrt(d2), k = (r - d) / d; o.x += dx * k; o.y += dy * k;
  if (Math.abs(dx) > Math.abs(dy)) o.vx *= 0.3; else o.vy *= 0.3;
}
function collide(o, r, gate) {
  for (let i = 0; i < G.obst.length; i++) { const c = G.obst[i], dx = o.x - c.x, dy = o.y - c.y, rr = r + c.r, d2 = dx * dx + dy * dy;
    if (d2 < rr * rr && d2 > 1e-6) { const d = Math.sqrt(d2), k = (rr - d) / d; o.x += dx * k; o.y += dy * k; } }
  for (let i = 0; i < G.walls.length; i++) pushOutRect(o, r, G.walls[i]);
  if (gate) pushOutRect(o, r, G.gateWall);
  o.x = Math.max(r, Math.min(WW - r, o.x)); o.y = Math.max(r + 6, Math.min(WH - r, o.y));
}

// ---------- 갱신 ----------
const DOG_RUN = 165, DOG_WALK = 62;
function updateDog(dt) {
  const d = G.dog;
  let tvx = 0, tvy = 0, want = 'stop';
  if (G.mode === 'yard' && G.ai && G.ai.tx != null) { // 마당: 혼자 어슬렁
    const dx = G.ai.tx - d.x, dy = G.ai.ty - d.y, l = Math.hypot(dx, dy);
    if (l > 5) { const sp = G.ai.run ? DOG_RUN * 0.55 : DOG_WALK * 0.75; tvx = dx / l * sp; tvy = dy / l * sp; want = 'walk'; } else G.ai.tx = null;
  }
  if (G.state === 'play') {
    const hk = herdK(), DOG_RUN_ = DOG_RUN * hk.run, DOG_WALK_ = DOG_WALK * hk.run; // port3: 견종·레벨·숨은 능력 빠르기 (port3.js herdK)
    if (input.down && joyOn()) { // extras.js: 조이스틱 (누른 곳 기준으로 민 만큼)
      const dx = input.sx - input.jx, dy = input.sy - input.jy, l = Math.hypot(dx, dy);
      if (l > 40) { tvx = dx / l * DOG_RUN_; tvy = dy / l * DOG_RUN_; want = 'run'; }
      else if (l > 8) { const sp = DOG_WALK_ * Math.min(1, l / 30 + 0.3); tvx = dx / l * sp; tvy = dy / l * sp; want = 'walk'; }
    } else if (input.down) {
      const wx = G.cam.x + input.sx, wy = G.cam.y + input.sy, dx = wx - d.x, dy = wy - (d.y - 14), l = Math.hypot(dx, dy);
      if (l > 100) { tvx = dx / l * DOG_RUN_; tvy = dy / l * DOG_RUN_; want = 'run'; }
      else if (l > 14) { const sp = DOG_WALK_ * Math.min(1, (l - 14) / 20 + 0.4); tvx = dx / l * sp; tvy = dy / l * sp; want = 'walk'; }
    } else {
      let kx = 0, ky = 0; const K = input.keys;
      if (K.has('ArrowLeft') || K.has('KeyA')) kx -= 1; if (K.has('ArrowRight') || K.has('KeyD')) kx += 1;
      if (K.has('ArrowUp') || K.has('KeyW')) ky -= 1; if (K.has('ArrowDown') || K.has('KeyS')) ky += 1;
      if (kx || ky) { const l = Math.hypot(kx, ky), sp = (K.has('ShiftLeft') || K.has('ShiftRight')) ? DOG_WALK_ : DOG_RUN_; tvx = kx / l * sp; tvy = ky / l * sp; want = sp === DOG_RUN_ ? 'run' : 'walk'; }
    }
  }
  const k = 1 - Math.exp(-dt * (want === 'stop' ? 5 : 9));
  d.vx += (tvx - d.vx) * k; d.vy += (tvy - d.vy) * k;
  d.x += d.vx * dt; d.y += d.vy * dt;
  collide(d, 9, true);
  const sp = Math.hypot(d.vx, d.vy);
  if (Math.abs(d.vx) > 6) d.face = d.vx > 0 ? -1 : 1; // 그림은 왼쪽을 봄 → 오른쪽으로 가면 뒤집기
  d.barkT = Math.max(0, d.barkT - dt); d.barkCd = Math.max(0, d.barkCd - dt);
  let mode;
  if (d.barkT > 0) mode = 'bark';
  else if (sp > 100) mode = 'run';
  else if (sp > 8) mode = 'walk';
  else mode = 'idle';
  d.running = sp > 100;
  if (mode === 'idle') { d.idleT += dt; if (d.idleT > 1.5) mode = (d.idleT > 7 && d.idleT < 7.7 && !d.yawned) ? 'yawn' : 'sit'; if (d.idleT > 7.7) d.yawned = true; }
  else { d.idleT = 0; d.yawned = false; }
  if (mode !== d.mode) { d.mode = mode; d.anim = 0; }
  d.anim += dt * (mode === 'run' ? 12 : mode === 'walk' ? 8 : mode === 'bark' ? 8 : 3);
  d.speed = sp;
}
function bark() {
  const d = G.dog; if (d.barkCd > 0 || G.state !== 'play') return;
  const hk = herdK(); d.barkT = 0.45; d.barkCd = 2 * hk.cd; sfx.bark(); barkWolves(); // port3: 견종 짖기 범위·쉼
  for (const s of G.sheep) { if (s.penned) continue; const dx = s.x - d.x, dy = s.y - d.y, l = Math.hypot(dx, dy) || 1;
    if (l < 120 * hk.bark) { const f = 150 * (1 - l / (140 * hk.bark)); s.vx += dx / l * f; s.vy += dy / l * f; s.fear = 1; s.scaredT = 0.35; s.barkAt = G.time; } }
  if ((G.mode === 'field' || G.mode === 'trial') && !gateLocked()) { const s = G.sheep.find(s => !s.penned && s.barkAt === G.time && pfZone(s)); if (s) perfect(s); }
}
// ---------- ✨ 완벽한 짖기 (형 12/31 「끝내고도 기분 좋은가」): 짖어서 양이 문 바로 앞(양 한 마리 길이)이거나 짖고 1.4초 안에 문을 지나면
// 양 폴짝 · 문에 별 · 「완벽해요!」 1초 · 기쁜 소리 · 💰+1 (대회는 점수 +1, 누구나 같은 조건). 1.5초에 한 번만. 놓쳐도 잃는 것 없음
const PF_CD = 1.5, PF_WIN = 1.4, PF_LEN = 34;
function pfPen(s) { return G.colorPens && G.colorPens.length ? allPens().find(P => (P.col | 0) === (s.col | 0)) || null : G.pen; } // 색깔 판은 제 색 우리만
function pfZone(s) { const P = pfPen(s); if (!P) return false; const ny = P.gateBottom ? 1 : -1, rel = (s.y - P.gy) * ny;
  return rel > -8 && rel < PF_LEN && Math.abs(s.x - P.gcx) < (P.gx1 - P.gx0) / 2 + 4; }
function perfect(s) {
  if ((G.mode !== 'field' && G.mode !== 'trial') || G.time - (G.pfLast == null ? -99 : G.pfLast) < PF_CD) return false;
  G.pfLast = G.time; s.barkAt = -99; s.phop = 0.3;
  const P = pfPen(s) || G.pen, trial = G.mode === 'trial';
  G.combo = (G.combo | 0) + 1; const cb = Math.min(G.combo, PF_CMAX); // ✨ 콤보: 한 판 안에서 이어진 완벽 (실수해도 안 끊김 · 판이 끝나야 0) — 보상은 그대로 +1
  G.pf = { t: 0, x: P.gcx, y: P.gy, c: G.combo, gift: trial ? LG('점수 +1', 'Score +1') : '💰 +1' };
  if (trial) G.tr.perfect = (G.tr.perfect | 0) + 1; else save.coins += 1;
  sparkle(P.gcx, P.gy - 6, 12 + (cb - 1) * 4); sfx.perfect(); VIB(18);
  const rc = save.v5.기록; if (G.combo > (rc.최고콤보 | 0)) rc.최고콤보 = G.combo; // 📒 「✨ 최고 콤보 N」
  recAdd('완벽'); // 📒 기록 「완벽한 짖기 N번」 (저장도 함)
  return true;
}
const PF_CMAX = 5; // 콤보 글은 x5 까지
function pfLabel(c) { c = c == null ? (G.pf ? G.pf.c : 1) : c; return LG('완벽해요!', 'Perfect!') + (c >= 2 ? ' ✨x' + Math.min(c, PF_CMAX) : ''); }
function drawPerfect(cx, cy) {
  const p = G.pf; if (!p) return; const t = p.t, x = Math.round(p.x) - cx, y = Math.round(p.y) - cy, cb = Math.min(p.c | 0 || 1, PF_CMAX), n = 6 + (cb - 1) * 2;
  if (t < 0.8) for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 - Math.PI / 2, r = 8 + Math.sqrt(t / 0.8) * (40 + (cb - 1) * 6); // 콤보가 높을수록 별이 조금 더 많이·넓게 // 꽉 찬 별 6개가 문에서 동그랗게 퍼짐 (모양·움직임)
    if (t < 0.6 || Math.floor(t * 20) % 2 === 0) drawStar(Math.round(x + Math.cos(a) * r) - 9, Math.round(y - 12 + Math.sin(a) * r * 0.75) - 7, true); }
  if (t < 1) { const k = t < 0.12 ? 0.7 + t / 0.12 * 0.3 : 1, yy = Math.round(y - 92 - t * 24);
    ctx.globalAlpha = t > 0.8 ? (1 - t) / 0.2 : 1;
    const lb = pfLabel(p.c), fs = Math.round(24 * k); ctx.font = 'bold ' + fs + 'px -apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif'; const hw = ctx.measureText(lb).width / 2 + 8, tx = Math.max(hw, Math.min(VW - hw, x)); // 화면 가장자리에서 안 잘림 (✨x5 가 길어짐)
    txt(lb, tx, yy, fs, '#fff', 'center');
    txt(p.gift, tx, yy + 28, 15, '#ffe680', 'center'); ctx.globalAlpha = 1; }
}

function updateSheep(dt) {
  const d = G.dog, P = G.pen, S = G.sheep, n = S.length;
  const hk = herdK(), dogR = (d.running ? 135 : d.speed > 8 ? 90 : 55) * hk.fear; // port3: 견종 겁 (양이 무서워하는 거리)
  const dogF = d.running ? 1 : d.speed > 8 ? (G.mode === 'trial' ? 0.6 : 0.42) : 0.18; // 대회장: 살살 걸어도 무리가 잘 걸어감 (먼 거리)
  for (let i = 0; i < n; i++) S[i].fearN = S[i].fear;
  const trial = G.mode === 'trial', locked = gateLocked();
  const ring = trial ? (G.tr.phase === 3 ? TR.ring : null) : G.herdKind === 'limp' ? G.limpRing : null;
  const shedOn = !!ring && ((!trial && G.herdKind === 'limp') || Math.hypot(S[0].x - ring.x, S[0].y - ring.y) < ring.r); // 형 1/1: 마당 아픈 양은 처음부터 무리에 덜 붙음 (느려서 절로 뒤처짐) // 동그라미 안에서만 깃발 양(아픈 양)이 덜 붙음
  const wind = trial ? G.tr.wind : 0;
  const spK = trial ? TRIAL_SHEEP_SPEED : 1;
  for (let i = 0; i < n; i++) {
    const s = S[i];
    let ax = 0, ay = 0;
    if (s.penned && G.sleepy && G.mode === 'yard') { s.vx *= Math.exp(-dt * 8); s.vy *= Math.exp(-dt * 8); } // 밤: 우리 안에서 잠
    else if (s.penned) {
      // 우리 안: 천천히 돌아다님
      s.wa += (Math.random() - 0.5) * dt * 2; ax += Math.cos(s.wa) * 6; ay += Math.sin(s.wa) * 6;
      const PP = s.penP || P, cx = (PP.L + PP.R) / 2, cy = (PP.T + PP.B) / 2 + 8; ax += (cx - s.x) * 0.15; ay += (cy - s.y) * 0.15;
      for (let j = 0; j < n; j++) { if (j === i || !S[j].penned) continue; const o = S[j], dx = s.x - o.x, dy = s.y - o.y, l2 = dx * dx + dy * dy;
        if (l2 < 256 && l2 > 0.01) { const l = Math.sqrt(l2); ax += dx / l * 200 * (1 - l / 16); ay += dy / l * 200 * (1 - l / 16); } }
      s.vx += ax * dt; s.vy += ay * dt; s.vx *= Math.exp(-dt * 3); s.vy *= Math.exp(-dt * 3);
      const sp = Math.hypot(s.vx, s.vy); if (sp > 18) { s.vx *= 18 / sp; s.vy *= 18 / sp; }
    } else {
      // 개에게서 달아남
      const dx = s.x - d.x, dy = s.y - d.y, dl = Math.hypot(dx, dy) || 1;
      let direct = 0;
      if (dl < dogR) direct = (1 - dl / dogR) * dogF;
      // 옆 양이 놀라면 같이 놀람
      let fearNb = 0, cx = 0, cy = 0, cn = 0, avx = 0, avy = 0, an = 0;
      for (let j = 0; j < n; j++) {
        if (j === i) continue; const o = S[j]; if (o.penned) continue;
        const ox = o.x - s.x, oy = o.y - s.y, l2 = ox * ox + oy * oy;
        const loose = shedOn && (s.odd || o.odd); // 가려내기 땐 깃발 양은 무리에 덜 붙음
        if (l2 < 90 * 90 && !loose) { cx += o.x; cy += o.y; cn++; }
        if (l2 < 50 * 50 && !loose) { avx += o.vx; avy += o.vy; an++; if (o.fearN > fearNb) fearNb = o.fearN; }
        if (l2 < 17 * 17 && l2 > 0.01) { const l = Math.sqrt(l2), f = 320 * (1 - l / 17) * (d.running ? 1.3 : 1); ax -= ox / l * f; ay -= oy / l * f; }
      }
      s.fear = Math.max(s.fear - dt * 0.7, direct, fearNb * 0.72);
      if (direct > 0.55 && s.scaredT <= 0 && s.fearN < 0.4) { s.scaredT = 0.3; }
      // 달아나는 힘: 직접 보이면 세게, 옆에서 옮은 놀람이면 약하게 (방향은 개 반대쪽)
      const flee = Math.max(direct, s.fear * 0.5);
      if (flee > 0.01) {
        let fx = dx / dl, fy = dy / dl;
        if (d.running) { const j = Math.sin(G.time * 3 + i * 1.7) * hk.jit; const tx = fx - fy * j, ty = fy + fx * j; fx = tx; fy = ty; } // 달리면 흩어짐
        const F = d.running ? 520 : 260; ax += fx * F * flee; ay += fy * F * flee;
      }
      // 무리: 모임 + 따라 걷기
      if (cn) { const coh = d.running ? 10 : 28 + s.fear * 30; ax += (cx / cn - s.x) * coh * 0.02 * 3; ay += (cy / cn - s.y) * coh * 0.02 * 3; }
      if (an) { const k = 1.6; ax += (avx / an - s.vx) * k; ay += (avy / an - s.vy) * k; }
      // 혼자 어슬렁 (안 놀랐을 때)
      if (s.fear < 0.1) { s.wa += (Math.random() - 0.5) * dt * 3; s.graze -= dt; if (s.graze < 0) { s.graze = 2 + Math.random() * 4; } if (s.graze > 1.2) { ax += Math.cos(s.wa) * 10; ay += Math.sin(s.wa) * 10; } }
      // 우리 문 앞: 살짝 빨려 들어감
      const ny = P.gateBottom ? 1 : -1, rel = (s.y - P.gy) * ny, half = (P.gx1 - P.gx0) / 2;
      if (!locked && gateSuck(s) && rel > -6 && rel < 70 && Math.abs(s.x - P.gcx) < half + 30) {
        const tx = P.gcx, ty = P.gy - ny * 30, tl = Math.hypot(tx - s.x, ty - s.y) || 1, f = 40 + 60 * (1 - Math.max(0, rel) / 70);
        ax += (tx - s.x) / tl * f; ay += (ty - s.y) / tl * f;
      }
      ax += wind;
      s.vx += ax * dt; s.vy += ay * dt;
      const fr = Math.exp(-dt * (s.fear > 0.2 ? 1.6 : 2.6)); s.vx *= fr; s.vy *= fr;
      const maxS = (22 + 26 * Math.min(1, s.fear * 2) + (d.running ? 52 * s.fear : 0)) * spK * (s.limp ? 0.6 : 1);
      const sp = Math.hypot(s.vx, s.vy); if (sp > maxS) { s.vx *= maxS / sp; s.vy *= maxS / sp; }
    }
    const wk = !s.penned && s.wf && G.mode === 'field' ? 1 - WOOL_SLOW * s.wf : 1; // 털이 길면 느릿느릿 (대회·마당은 그대로)
    s.x += s.vx * dt * wk; s.y += s.vy * dt * wk;
    collide(s, 7, s.penned || locked);
    // 우리에 들어갔나
    if (!s.penned && !locked && G.state === 'play' && !colorPenCheck(s)) {
      const I = P.in;
      if (s.x > I.x0 + 2 && s.x < I.x1 - 2 && s.y > I.y0 + (P.gateBottom ? 6 : 3) && s.y < I.y1 - (P.gateBottom ? 3 : 6)) { // 문 쪽은 문턱만 넘으면 들어간 것
        s.penned = true; s.hop = 0.45; s.fear = 0; G.penned++; save.v5.돌아온양 = (save.v5.돌아온양 | 0) + 1; sfx.pen(); addText(s.x, s.y - 30, '+1'); burst(s.x, s.y - 12, 10, 50);
        if (G.time - (s.barkAt == null ? -99 : s.barkAt) < PF_WIN) perfect(s); // ✨ 짖고 1.4초 안에 문 통과
        if (G.penned >= S.length) { if (trial) trialPenned(); else roundClear(); }
      }
    }
    s.hop = Math.max(0, s.hop - dt); s.scaredT = Math.max(0, s.scaredT - dt); if (s.phop) s.phop = Math.max(0, s.phop - dt);
    // 그림 동작
    const sp = Math.hypot(s.vx, s.vy);
    if (Math.abs(s.vx) > 4) s.face = s.vx > 0 ? -1 : 1;
    const act = s.penned && G.sleepy && G.mode === 'yard' && s.hop <= 0 ? 'sleep' : s.scaredT > 0 ? 'scared' : sp > 5 ? 'walk' : (!s.penned && s.fear < 0.05 && s.graze < 1.2) ? 'eat' : 'idle';
    if (act !== s.act) { s.act = act; s.anim = 0; }
    s.anim += dt * (act === 'walk' ? Math.min(14, 4 + sp * 0.16) * (s.limp ? 0.6 : 1) * (G.mode === 'field' && s.wf ? 1 - 0.4 * s.wf : 1) : act === 'eat' ? 5 : act === 'sleep' ? 0.8 : 3);
  }
}

function roundClear() {
  G.state = 'clear'; G.stateT = 0; sfx.win();
  if (G.herdKind) herdReward();
  G.cardTop = (G.dog.y - G.cam.y) > VH * 0.5; // 이야기 상자는 강아지 반대쪽 (위/아래)
  const t = G.roundTime, par = G.def.par;
  G.stars = t <= par ? 3 : t <= par * 1.8 ? 2 : 1;
  if (G.lost > 0 && G.stars > 2) G.stars = 2; // 옛 별: 잃은 양 없어야 별 하나 더
  const prevSt = save.stars[G.round] || 0; stageReward(prevSt); // field2.js: 옛 판 보상
  save.bestRound = Math.max(save.bestRound, G.round);
  save.stars[G.round] = Math.max(save.stars[G.round] || 0, G.stars);
  writeSave();
  burst(G.pen.gcx, G.pen.T + 30, 60, 120);
  onRoundClear(); // meta.js (port2): 미션·별·훈장·3탄 🦴10
}

// 카메라가 볼 곳: 강아지 + 움직이는 쪽 조금 앞 + 아직 밖에 있는 양 무리 쪽으로 살짝
function camFocus() {
  const d = G.dog;
  if (G.mode === 'trial' && G.state !== 'play') return [G.pen.gcx - 50, WH]; // 끝: 닫힌 우리가 결과 카드 아래 보이게
  if (G.mode === 'trial' && G.tr.t < 2.2 && G.tr.phase === 0 && d.speed < 10 && !input.down) return [VW / 2, d.y - 20]; // 시작: 관중 쪽 먼저 보여줌
  const outrun = G.mode === 'trial' && G.tr.phase === 0;
  const la = outrun ? 0.85 : 0.45, lmax = outrun ? 140 : 70, pk = outrun ? 0.12 : 0.3, pmax = outrun ? 50 : 120; // 달려 나가기: 앞을 더 보여줌 (배율은 그대로)
  let lx = d.vx * la, ly = d.vy * la; const ll = Math.hypot(lx, ly); if (ll > lmax) { lx *= lmax / ll; ly *= lmax / ll; }
  let sx = 0, sy = 0, n = 0; for (const s of G.sheep) if (!s.penned) { sx += s.x; sy += s.y; n++; }
  let px = 0, py = 0;
  if (n) { px = (sx / n - d.x) * pk; py = (sy / n - d.y) * pk; const pl = Math.hypot(px, py); if (pl > pmax) { px *= pmax / pl; py *= pmax / pl; } }
  return [d.x + lx + px, d.y - 20 + ly + py];
}
function updateCamera(dt) {
  const d = G.dog, [fx, fy] = camFocus();
  const tx = clampCamX(fx - VW / 2), ty = clampCamY(fy - VH / 2);
  const k = 1 - Math.exp(-dt * (G.mode === 'trial' ? 3.2 : 4));
  G.cam.x += (tx - G.cam.x) * k; G.cam.y += (ty - G.cam.y) * k;
}

function update(dt) {
  G.time += dt; G.stateT += dt; G.msgT = Math.max(0, (G.msgT || 0) - dt);
  if (G.mode === 'care' || G.mode === 'tug') { updateCloseup(dt); updateFx(dt); return; }
  if (G.mode === 'scr') { updateScr(dt); updateFx(dt); return; }
  if (fieldFrozen()) { updateFx(dt); return; } // field2.js: 멈춤·시작 팝업·호루라기 배우기·이어하기
  if (G.state === 'play') G.roundTime += dt;
  if (G.mode === 'yard') { updateYard(dt); updatePals(dt); }
  updateDog(dt); updateSheep(dt); updateField2(dt); if (G.mode === 'trial') updateTrial(dt); if (G.herdKind === 'limp') updateLimp(dt); updateCamera(dt);
  if (G.state === 'clear') {
    if (G.stateT % 0.5 < dt) { for (const s of G.sheep) if (Math.random() < 0.6) s.hop = 0.4; burst(G.pen.gcx + (Math.random() - 0.5) * 120, G.pen.T + 20, 14, 90); }
    if (G.stateT > 2.6) {
      if (G.round === 1 && !save.name && !G.herdKind) showName();
      else toStory();
    }
  }
  updateFx(dt);
}
function updateFx(dt) {
  if (G.pf && (G.pf.t += dt) > 1.2) G.pf = null;
  for (const o of G.texts) if (o.on) { o.t += dt; if (o.t > 1) o.on = false; }
  for (const p of G.parts) if (p.on) { p.t -= dt; p.vy += p.g * dt; p.vx *= Math.exp(-dt * 1.2); p.x += p.vx * dt; p.y += p.vy * dt; if (p.t <= 0) p.on = false; }
}

// ---------- 대회장 (2단계: 양몰이 대회 5단계) ----------
const TRIAL_SHEEP_SPEED = 1.25; // 먼 거리라 양 걸음을 조금 빠르게
const TRIAL_H = 1690;
const TR = {
  limit: 180,                           // 3분 (형 12/30 「조금만 짧게」 4분 → 3분)
  shep: { x: 540, y: 1520 },             // 주인 (발 위치)
  flag: { x: 590, y: 1526 },             // 심판 깃발 (발 위치)
  dog: { x: 498, y: 1500 },
  flock: { x: 540, y: 270 },             // 양 출발 (주인에게서 ~1250px, 예전 1840의 70%)
  gates: [                               // 깃대 두 개 사이 선분을 지나가야 함
    { img: '대회장/깃대_삼각', ax: 250, ay: 1110, bx: 370, by: 1110 }, // ▲ 왼쪽, 위로 지남
    { img: '대회장/깃대_네모', ax: 730, ay: 900, bx: 730, by: 1020 },   // ■ 오른쪽, 옆으로 지남
  ],
  ring: { x: 560, y: 1120, r: 110 },
  pen: { L: 744, T: 1340 },
  fence: 460,                            // 관중 울타리 시작 y
};
const PH = [
  { ko: '달려 나가기', en: 'Outrun', max: 20, hk: '크게 돌아서 양 뒤로!', he: 'Run wide, get behind the sheep!' },
  { ko: '데려오기', en: 'Fetch', max: 20, hk: '주인에게 똑바로 데려와요 (살살 걷기)', he: 'Walk them straight to the shepherd' },
  { ko: '깃발 문', en: 'Drive', max: 25, hk: '▲ 문 → ■ 문 사이로 지나가요', he: 'Through the ▲ gate, then the ■ gate' },
  { ko: '한 마리 가려내기', en: 'Shed', max: 15, hk: '깃발 단 양만 동그라미 안에 떼어 놓기', he: 'Split off the flag sheep inside the ring' },
  { ko: '우리', en: 'Pen', max: 20, hk: '모두 우리에 넣어요', he: 'Put them all in the pen' },
];
const clamp01 = v => Math.max(0, Math.min(1, v));
function gateLocked() { return G.mode === 'yard' || (G.mode === 'field' && G.herdKind === 'limp') || (G.mode === 'trial' && (G.tr.phase !== 4 || G.penned >= G.sheep.length)); }

// 대회장 그림 조각 (코드로 그린 것: 잔디, 목걸이 깃발, 동그라미, ✓)
let ringCv = null, flagCv = null, flagCvL = null, checkCv = null;
function pixCanvas(rows, pal, k) {
  const c = document.createElement('canvas'); c.width = rows[0].length * k; c.height = rows.length * k; const g = c.getContext('2d');
  rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (pal[r[x]]) { g.fillStyle = pal[r[x]]; g.fillRect(x * k, y * k, k, k); } });
  return c;
}
function buildTrialArt() {
  // 깎은 잔디: 고른 타일 + 64px 줄무늬 (밝은 줄/어두운 줄 번갈아)
  groundTrial = document.createElement('canvas'); groundTrial.width = 1080; groundTrial.height = TRIAL_H;
  const g = groundTrial.getContext('2d'), r = mulberry(1231);
  for (let y = 0; y < TRIAL_H; y += 32) for (let x = 0; x < 1080; x += 32) g.drawImage(IMG[r() < 0.7 ? '풀A' : '풀B'], x, y);
  for (let x = 0; x < 1080; x += 128) { g.fillStyle = 'rgba(255,255,230,0.07)'; g.fillRect(x, 0, 64, TRIAL_H); g.fillStyle = 'rgba(0,30,0,0.06)'; g.fillRect(x + 64, 0, 64, TRIAL_H); }
  // 관중 자리 (울타리 왼쪽): 흙 띠
  for (let y = TR.fence + 10; y < TRIAL_H; y += 32) for (let x = 0; x < 96; x += 32) g.drawImage(IMG[x === 64 ? '가장자리_동' : '흙'], x, y);
  // 목걸이 깃발 (막대 끝 세모 깃발, 모양으로 구분 — 리본·방울·모자는 나중 꾸미기용이라 안 씀)
  flagCv = pixCanvas([
    'XX.......',
    'XWXX.....',
    'XWWWXX...',
    'XWWWWWXX.',
    'XWWWWWWWX',
    'XWWWWWXX.',
    'XWWWXX...',
    'XWXX.....',
    'XX.......',
    'X........',
    'X........',
    'X........',
    'X........',
    'X........',
    'X........',
    'X........',
    'X........',
    'X........',
    'X........',
    'X........',
    'XX.......',
  ], { X: '#2a1e16', W: '#fff3c4' }, 1); // 22px: 목(y-20)에서 등 위로 솟음
  flagCvL = document.createElement('canvas'); flagCvL.width = flagCv.width; flagCvL.height = flagCv.height;
  { const g2 = flagCvL.getContext('2d'); g2.translate(flagCv.width, 0); g2.scale(-1, 1); g2.drawImage(flagCv, 0, 0); }
  // ✓
  checkCv = pixCanvas([
    '.........XXX',
    '........XWWX',
    '.......XWWX.',
    'XXX...XWWX..',
    'XWWX.XWWX...',
    '.XWWXWWX....',
    '..XWWWX.....',
    '...XWX......',
    '....X.......',
  ], { X: '#2a1e16', W: '#ffffff' }, 2);
  // 가려내기 동그라미: 점선 + 네 귀퉁이 꺾쇠 (색 말고 모양)
  const R0 = TR.ring.r, S = R0 * 2 + 24, c0 = S / 2; // softfx: 매끈한 점선 동그라미 + 둥근 꺾쇠 (2배로 미리 그림, 자리·크기 그대로)
  ringCv = hiCanvas(S, S, 2, rg => { rg.lineCap = 'round'; rg.lineJoin = 'round';
    const seg = Math.PI * 2 / 36; for (let k = 0; k < 36; k += 2) { rg.beginPath(); rg.arc(c0, c0, R0 + 0.5, k * seg - Math.PI + 0.04, (k + 1) * seg - Math.PI - 0.04);
      rg.strokeStyle = 'rgba(42,30,22,0.8)'; rg.lineWidth = 4.2; rg.stroke(); rg.strokeStyle = '#ffffff'; rg.lineWidth = 2.1; rg.stroke(); }
    const L = 16, cr = (x, y, sx, sy) => { rg.beginPath(); rg.moveTo(x + sx * L, y + 1); rg.lineTo(x + 1, y + 1); rg.lineTo(x + 1, y + sy * L);
      rg.strokeStyle = '#2a1e16'; rg.lineWidth = 4; rg.stroke(); rg.strokeStyle = '#ffffff'; rg.lineWidth = 2; rg.stroke(); };
    cr(4, 4, 1, 1); cr(S - 6, 4, -1, 1); cr(4, S - 6, 1, -1); cr(S - 6, S - 6, -1, -1); });
}
function drawTrialGround(cx, cy) {
  const R = G.tr, rc = TR.ring, h = ringCv.lw >> 1;
  // 깃발 문 사이 바닥 점선 (지나갈 자리)
  TR.gates.forEach((gt, i) => {
    if (R.gatePassed[i]) return;
    const L = Math.hypot(gt.bx - gt.ax, gt.by - gt.ay), ux = (gt.bx - gt.ax) / L, uy = (gt.by - gt.ay) / L;
    for (let t = 10; t < L - 10; t += 12) { const x = Math.round(gt.ax + ux * t) - cx, y = Math.round(gt.ay + uy * t) - cy;
      rrFill(x - 1, y - 1, uy ? 4 : 8, uy ? 8 : 4, 2, 'rgba(42,30,22,0.5)'); rrFill(x, y, uy ? 2 : 6, uy ? 6 : 2, 1, 'rgba(255,255,255,0.75)'); }
  });
  if (R.phase <= 3) { // 가려내기 동그라미 (그 단계 전엔 흐리게)
    ctx.globalAlpha = R.phase === 3 ? 1 : 0.22; smoothDraw(ringCv, 0, 0, ringCv.width, ringCv.height, rc.x - h - cx, rc.y - h - cy, ringCv.lw, ringCv.lh); ctx.globalAlpha = 1;
  }
}
function drawTrialMarks(cx, cy) {
  const R = G.tr;
  // 깃발 문: ✓ 또는 지난 마릿수
  TR.gates.forEach((gt, i) => {
    const mx = Math.round((gt.ax + gt.bx) / 2) - cx, my = Math.round(Math.min(gt.ay, gt.by)) - 58 - cy;
    if (R.gatePassed[i]) { const b = Math.floor(R.gateT[i] * 6) % 2 && R.gateT[i] < 1 ? -2 : 0; drawCheck(mx - 12, my - 10 + b, 24, 18); }
    else if (R.phase === 2 && R.gi === i) txt(R.gateN[i] + '/' + G.sheep.length, mx, my - 4, 12, '#fff', 'center');
  });
  // 깃발 양 표시는 drawSheep에서. 가려내기 진행 막대
  if (R.phase === 3 && R.shedHold > 0) {
    const b = G.sheep[0], x = Math.round(b.x) - cx - 16, y = Math.round(b.y) - cy - 58, w = Math.round(32 * Math.min(1, R.shedHold / 1.2));
    softBar(x, y, 32, 4, w / 32, '#fff');
  }
}
function sprProp(img, fw, fh, x, y, sortY, extra) { const o = Object.assign({ kind: 'spr', img, sx: 0, sy: 0, w: fw, h: fh, x: Math.round(x), y: Math.round(y), sortY, flip: false }, extra || {}); G.props.push(o); return o; }

function startTrial() {
  G.mode = 'trial'; WW = 1080; WH = TRIAL_H; groundCv = groundTrial; hideButtons(); G.woolHint = false; // 대회: 털은 판에 안 섞임 (공평)
  G.round = 0; G.def = { par: 0 }; G.roundTime = 0; G.penned = 0; G.stars = 0;
  G.rule = null; G.startPop = null; G.paused = false; G.wolves = []; G.colorPens = []; G.helpers = []; G.lost = 0; G.reward = null; // field2.js
  G.props.length = 0; G.flats.length = 0; G.obst.length = 0;
  for (const o of G.texts) o.on = false; for (const p of G.parts) p.on = false; G.pf = null; G.combo = 0; // ✨ 콤보는 판마다 새로
  const r = mulberry(4242);
  // 우리 (주인 오른쪽, 문은 위)
  makePen(TR.pen.L, TR.pen.T, 4, 2, false);
  const P = G.pen;
  penProps(P);
  G.penGate = sprProp('대회장/우리입구', 64, 40, P.gx0, P.T - 16, P.T + 19, { sx: 64 }); // 처음엔 닫힘
  // 관중 울타리 (세로) + 벽
  const FX = 100;
  G.walls.push({ x: FX - 2, y: TR.fence, w: 14, h: WH - TR.fence });
  for (let y = TR.fence, i = 0; y < WH; y += 32, i++) {
    sprProp('대회장/울타리_세로', 12, 32, FX, y, y + 30);
    if (i % 3 === 0) sprProp('대회장/울타리_기둥', 12, 24, FX, y - 6, y + 17);
  }
  // 관중 (polish1: 크게·적게 — 두 줄 번갈아 한 사람씩, 56px 마다 → 같은 줄은 112px 떨어져 안 겹침. 울타리 왼쪽 흙 띠 안, 울타리보다 먼저 그려짐)
  G.fans = [];
  const kinds = ['대회장/관중_A', '대회장/관중_B', '대회장/관중_C'];
  for (let y = TR.fence + 40; y < WH - 30; y += 46) for (let c = 0; c < 2; c++) { if (r() < 0.22) continue; r(); r(); r(); r(); r(); } // 옛 자리 뽑기만큼 r 을 씀 → 뒤의 나무·양 자리 그대로
  const fr = mulberry(4243);
  for (let y = TR.fence + 86, i = 0; y < WH - 20; y += 56, i++) {
    const c = i % 2, x = 12 + c * 42 + Math.floor(fr() * 5) - 2, yy = y + Math.floor(fr() * 10) - 5;
    G.fans.push(sprProp(kinds[i % 3], 24, 32, x, yy - 30, yy, { flip: fr() < 0.4, delay: fr() * 0.6, fan: (i + (i >> 2)) % 4 }));
  }
  // 주인 + 심판 깃발
  G.shep = sprProp('대회장/주인', 32, 48, TR.shep.x - 16, TR.shep.y - 46, TR.shep.y);
  G.obst.push({ x: TR.shep.x, y: TR.shep.y - 3, r: 11 });
  G.judge = sprProp('대회장/심판깃발', 16, 32, TR.flag.x - 8, TR.flag.y - 31, TR.flag.y);
  // 깃발 문
  for (const gt of TR.gates) for (const [px, py] of [[gt.ax, gt.ay], [gt.bx, gt.by]]) {
    sprProp(gt.img, 12, 40, px - 6, py - 38, py, { flip: px > (gt.ax + gt.bx) / 2 }); G.obst.push({ x: px, y: py - 2, r: 5 });
  }
  // 둘레 나무 (위쪽·오른쪽 가장자리만)
  const tree = (kind, x, y) => addProp(kind, x, y, true);
  for (let x = 40; x < WW; x += 70 + Math.floor(r() * 50)) tree(r() < 0.5 ? '나무_활엽' : '나무_침엽', x, 100 + Math.floor(r() * 20));
  for (let y = 260; y < WH - 200; y += 160 + Math.floor(r() * 90)) tree(r() < 0.5 ? '나무_활엽' : '나무_침엽', WW - 30 - Math.floor(r() * 10), y);
  for (let y = 260; y < TR.fence - 40; y += 150 + Math.floor(r() * 60)) tree(r() < 0.5 ? '나무_활엽' : '나무_침엽', 30 + Math.floor(r() * 10), y);
  // 강아지
  G.dog = { x: TR.dog.x, y: TR.dog.y, vx: 0, vy: 0, face: -1, mode: 'idle', anim: 0, idleT: 0, barkT: 0, barkCd: 0, yawned: false };
  // 오늘의 대회: 날짜 씨앗으로 양 수(4~6)·바람. 내 양들이 나감 (꾸미기 보임), 0번 = 깃발 양
  const td = trialOfDay();
  G.sheep.length = 0;
  const refs = save.flock.filter(x => !x.limp).slice(0, td.count);
  for (let i = 0; i < refs.length; i++) {
    const a = i / refs.length * Math.PI * 2 + r(), d = 10 + r() * 22;
    G.sheep.push({ x: TR.flock.x + Math.cos(a) * d, y: TR.flock.y + Math.sin(a) * d, vx: 0, vy: 0, fear: 0, fearN: 0, face: r() < 0.5 ? 1 : -1,
                   anim: r() * 5, wa: r() * 6.28, graze: r() * 3, penned: false, hop: 0, scaredT: 0, act: 'eat', flag: i === 0, odd: i === 0, ref: refs[i], lx: 0, ly: 0, gc: [false, false] });
  }
  for (const s of G.sheep) { s.lx = s.x; s.ly = s.y; }
  G.tr = { phase: 0, t: 0, phaseT: 0, pts: [0, 0, 0, 0, 0], arcGood: 0, arcTot: 0, frontT: 0, lineSum: 0, lineT: 0, scatterT: 0,
           gi: 0, gateN: [0, 0], gatePassed: [false, false], gateT: [0, 0], shedHold: 0, cheerT: 0, waveT: 0, hintT: 5, timeUp: false, bonus: 0, total: 0, best: false,
           fx: TR.flock.x, fy: TR.flock.y, wind: td.wind };
  G.touched = true;
  { const [fx, fy] = camFocus(); G.cam.x = 0; G.cam.y = clampCamY(fy - VH / 2); } // 처음 2초는 관중·주인, 그다음 강아지로 흘러감
  G.tr.cheerT = 2.4; // 관중 환영
  G.state = 'play'; G.stateT = 0;
}
function trialTarget() {
  const R = G.tr;
  if (R.phase === 1) return [TR.shep.x, TR.shep.y - 20];
  if (R.phase === 2) { const gt = TR.gates[R.gi]; return [(gt.ax + gt.bx) / 2, (gt.ay + gt.by) / 2 - 20]; }
  if (R.phase === 3) return [TR.ring.x, TR.ring.y];
  if (R.phase === 4) return [G.pen.gcx, G.pen.T + 40];
  return null;
}
function phaseDone(pts) {
  const R = G.tr; pts = Math.max(0, Math.min(PH[R.phase].max, Math.round(pts)));
  R.pts[R.phase] = pts; R.phase++; R.phaseT = 0; R.cheerT = 2.6; R.waveT = 2.2; R.hintT = 5;
  sfx.win(); addText(G.dog.x, G.dog.y - 60, '+' + pts);
  const c = trialTarget() || [G.dog.x, G.dog.y]; burst(G.dog.x, G.dog.y - 30, 40, 100);
  if (R.phase >= PH.length) finishTrial(false);
}
function trialPenned() {
  const R = G.tr; if (R.phase !== 4) return;
  G.penGate.sx = 64; G.judge.sx = 16; // 문 닫힘 + 심판 깃발 내림
  burst(G.pen.gcx, G.pen.T + 30, 70, 130);
  phaseDone(20 * (0.4 + 0.6 * clamp01(1 - (R.phaseT - 20) / 60)));
}
function finishTrial(timeUp) {
  const R = G.tr; R.timeUp = timeUp;
  R.bonus = timeUp ? 0 : Math.round(10 * clamp01((165 - R.t) / 90)); // 1:15 안 +10 → 2:45부터 0
  const sum = R.pts.reduce((a, b) => a + b, 0);
  R.total = Math.min(100, sum + R.bonus + (R.perfect | 0)); // ✨ 완벽한 짖기 +1씩
  G.stars = R.total >= 80 ? 3 : R.total >= 55 ? 2 : R.total > 0 ? 1 : 0;
  const prev = save.trialBest || { score: 0, stars: 0, time: 0 };
  R.best = R.total > prev.score;
  if (R.best) save.trialBest = { score: R.total, stars: G.stars, time: Math.round(R.t) };
  // 오늘의 대회 기록 (날마다 새로) · 그날 첫 판만 코인
  const t = today(), dd = save.trialDay && save.trialDay.date === t ? save.trialDay : { date: t, best: 0, plays: 0 };
  R.coin = dd.plays === 0 ? Math.floor(R.total / 10) : 0; save.coins += R.coin;
  R.dayBest = R.total > dd.best; dd.best = Math.max(dd.best, R.total); dd.plays++; save.trialDay = dd;
  writeSave(); if (timeUp) sfx.lose(); onTrialFinish(R);
  G.state = 'trialEnd'; G.stateT = 0; input.down = false;
  setTimeout(() => { if (G.state === 'trialEnd') placeBtn(fieldBtn, 648); }, 1200);
}
function updateTrial(dt) {
  const R = G.tr, S = G.sheep, n = S.length, d = G.dog;
  R.cheerT = Math.max(0, R.cheerT - dt); R.waveT = Math.max(0, R.waveT - dt); R.hintT = Math.max(0, R.hintT - dt);
  R.gateT[0] += dt; R.gateT[1] += dt;
  // 관중 환호 · 주인 손짓
  for (const f of G.fans) f.sx = (R.cheerT > 0 || G.state === 'trialEnd') && Math.floor((G.time + f.delay) * 5) % 2 === 0 ? 24 : 0;
  G.shep.sx = (R.waveT > 0 || G.state === 'trialEnd') && Math.floor(G.time * 3) % 2 === 0 ? 32 : 0;
  if (G.state === 'trialEnd') {
    if (G.stateT % 0.7 < dt && !R.timeUp) burst(G.pen.gcx + (Math.random() - 0.5) * 100, G.pen.T + 10, 16, 100);
    return;
  }
  if (G.state !== 'play') return;
  R.t += dt; R.phaseT += dt;
  if (R.phase === 4 && G.penGate.sx !== 0 && G.penned < n) G.penGate.sx = 0; // 우리 단계: 문 열림
  let cx = 0, cy = 0, m = 0; for (const s of S) if (!s.penned) { cx += s.x; cy += s.y; m++; } if (m) { cx /= m; cy /= m; }
  let near = 1e9; for (const s of S) if (!s.penned) near = Math.min(near, Math.hypot(s.x - d.x, s.y - d.y));
  if (R.phase === 0) { // 달려 나가기
    const ax = R.fx - TR.shep.x, ay = R.fy - TR.shep.y, L2 = ax * ax + ay * ay, L = Math.sqrt(L2);
    const t = ((d.x - TR.shep.x) * ax + (d.y - TR.shep.y) * ay) / L2, perp = Math.abs((d.x - TR.shep.x) * ay - (d.y - TR.shep.y) * ax) / L;
    if (t > 0.1 && t < 0.88 && d.speed > 20) { R.arcTot += dt; if (perp > 150) R.arcGood += dt; }
    const fd = Math.hypot(d.x - cx, d.y - cy);
    if (fd < 140 && d.y > cy - 10) R.frontT += dt;       // 앞(주인 쪽)에서 들이받음
    if (d.running && near < 90) R.frontT += dt * 0.5;     // 뛰어서 덮침
    if (fd < 200 && d.y < cy - 25) phaseDone(12 * (R.arcTot > 0.5 ? R.arcGood / R.arcTot : 0) + 8 * clamp01(1 - R.frontT / 1.5));
  } else if (R.phase === 1) { // 데려오기
    R.lineSum += Math.abs(cx - TR.shep.x) * dt; R.lineT += dt;
    if (d.running && near < 120) R.scatterT += dt;
    if (Math.hypot(cx - TR.shep.x, cy - TR.shep.y) < 230) {
      const avg = R.lineSum / Math.max(0.1, R.lineT);
      phaseDone(14 * clamp01(1 - (avg - 60) / 240) + 6 * clamp01(1 - R.scatterT / 4)); // 가운데 줄에서 평균 60px 안 = 만점
    }
  } else if (R.phase === 2) { // 깃발 문
    for (let g = 0; g <= R.gi && g < 2; g++) {
      const gt = TR.gates[g], ex = gt.bx - gt.ax, ey = gt.by - gt.ay, E2 = ex * ex + ey * ey;
      for (const s of S) {
        if (s.gc[g]) continue;
        const s0 = ex * (s.ly - gt.ay) - ey * (s.lx - gt.ax), s1 = ex * (s.y - gt.ay) - ey * (s.x - gt.ax);
        if ((s0 < 0) !== (s1 < 0)) { const u = ((s.x - gt.ax) * ex + (s.y - gt.ay) * ey) / E2; if (u > 0 && u < 1) { s.gc[g] = true; R.gateN[g]++; } }
      }
    }
    const need = Math.ceil(n * 0.8);
    if (R.gi < 2 && R.gateN[R.gi] >= need) {
      R.gatePassed[R.gi] = true; R.gateT[R.gi] = 0; R.cheerT = 1.6; sfx.pen();
      const gt = TR.gates[R.gi]; burst((gt.ax + gt.bx) / 2, (gt.ay + gt.by) / 2 - 30, 24, 80); R.gi++;
      if (R.gi === 2) phaseDone(12.5 * R.gateN[0] / n + 12.5 * R.gateN[1] / n);
    }
  } else if (R.phase === 3) { // 가려내기
    const b = S[0]; let mo = 1e9; for (let i = 1; i < n; i++) mo = Math.min(mo, Math.hypot(S[i].x - b.x, S[i].y - b.y));
    let ox = 0, oy = 0; for (let i = 1; i < n; i++) { ox += S[i].x; oy += S[i].y; } ox /= n - 1; oy /= n - 1;
    const inRing = Math.hypot(b.x - TR.ring.x, b.y - TR.ring.y) < TR.ring.r;
    const flockNear = Math.hypot(ox - TR.ring.x, oy - TR.ring.y) < TR.ring.r + 70; // 나머지도 동그라미 가까이 있어야 (멀리 두고 떼기 X)
    if (inRing && flockNear && mo > 80) R.shedHold += dt; else R.shedHold = Math.max(0, R.shedHold - dt * 2);
    if (R.shedHold >= 1.2) phaseDone(15 * (0.4 + 0.6 * clamp01(1 - (R.phaseT - 20) / 60)));
  }
  for (const s of S) { s.lx = s.x; s.ly = s.y; }
  if (G.state === 'play' && R.t >= TR.limit) finishTrial(true);
}
function fmtT(t) { t = Math.max(0, Math.floor(t)); const m = Math.floor(t / 60), s = t % 60; return m + ':' + (s < 10 ? '0' : '') + s; }
function drawTrialHUD() {
  const R = G.tr, ph = Math.min(R.phase, 4);
  // 위 띠: 단계 번호 + 이름(한/영) + 남은 시간, 아래 칸 5개 (끝남=✓, 지금=굵은 테두리, 앞으로=흐림)
  rrFill(6, 6, VW - 12, 50, 14, 'rgba(30,22,16,0.62)');
  const name = PH[ph].ko + ' · ' + PH[ph].en;
  txt((ph + 1) + '/5  ' + name, 14, 11, 14, '#fff');
  const left = TR.limit - R.t;
  txt(fmtT(left), VW - 14, 11, 14, left < 30 ? '#ffb0a0' : '#fff', 'right');
  for (let i = 0; i < 5; i++) {
    const x = 14 + i * 22, y = 34;
    // softfx: 둥근 칸 — 끝남 = 흰 칸+✓ · 지금 = 흰 고리+가운데 동그라미 · 앞으로 = 흐린 빈 칸 (모양으로 셋이 다름)
    if (i < R.phase) { rrFill(x, y, 16, 16, 5, '#2a1e16'); rrFill(x + 1.6, y + 1.6, 12.8, 12.8, 3.6, '#fff'); drawCheck(x + 2, y + 3, 12, 9); }
    else if (i === R.phase) { rrFill(x - 0.5, y - 0.5, 17, 17, 5.5, '#fff'); rrFill(x + 2.6, y + 2.6, 10.8, 10.8, 3.4, '#2a1e16'); softDot(x + 8, y + 8, 3.3, '#ffd76a'); }
    else { ctx.save(); ctx.lineWidth = 1.4; ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.fillStyle = 'rgba(255,255,255,0.14)'; rrPath(x + 2, y + 2, 12, 12, 3.5); ctx.fill(); ctx.stroke(); ctx.restore(); }
  }
  const sum = R.pts.reduce((a, b) => a + b, 0);
  txt((LANG === 'ko' ? '점수 ' : 'Score ') + (sum + (R.perfect | 0)), VW - 14, 34, 13, '#ffe680', 'right');
  if (R.wind) txt(LG('바람 ', 'Wind ') + (R.wind > 0 ? '→' : '←'), VW / 2 + 10, 34, 13, '#dff3ff', 'center');
  if (R.hintT > 0 && G.state === 'play') txt(LANG === 'ko' ? PH[ph].hk : PH[ph].he, VW / 2, 64, 13, '#fff', 'center');
  if (G.state === 'trialEnd') drawTrialCard();
}
function drawTrialCard() {
  const R = G.tr, X = 24, Y = 66, W = VW - 48, H = 348;
  ctx.fillStyle = '#fff8e8'; ctx.fillRect(X, Y, W, H);
  ctx.fillStyle = '#3a2a1e'; ctx.fillRect(X, Y, W, 3); ctx.fillRect(X, Y + H - 3, W, 3); ctx.fillRect(X, Y, 3, H); ctx.fillRect(X + W - 3, Y, 3, H);
  const F = sz => 'bold ' + sz + 'px -apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif';
  const line = (s, x, y, sz, al, col) => { ctx.font = F(sz); ctx.textAlign = al; ctx.textBaseline = 'top'; ctx.fillStyle = col || '#3a2a1e'; ctx.fillText(s, x, y); };
  line(R.timeUp ? (LANG === 'ko' ? '시간 끝! · Time\'s up' : 'Time\'s up!') : (LANG === 'ko' ? '대회 끝! · Trial done' : 'Trial complete!'), VW / 2, Y + 16, 20, 'center');
  for (let i = 0; i < 5; i++) {
    const y = Y + 50 + i * 26;
    line((i + 1) + '. ' + (LANG === 'ko' ? PH[i].ko : PH[i].en), X + 20, y, 15, 'left');
    line((i < R.phase ? R.pts[i] : '–') + ' / ' + PH[i].max, X + W - 20, y, 15, 'right');
    ctx.fillStyle = 'rgba(58,42,30,0.18)'; ctx.fillRect(X + 16, y + 21, W - 32, 1);
  }
  const y2 = Y + 50 + 5 * 26;
  line((LANG === 'ko' ? '시간 보너스 ' : 'Time bonus ') + '(' + fmtT(R.t) + ')', X + 20, y2, 15, 'left');
  line('+' + R.bonus + (R.perfect ? '  ✨+' + R.perfect : ''), X + W - 20, y2, 15, 'right');
  ctx.fillStyle = '#3a2a1e'; ctx.fillRect(X + 16, y2 + 25, W - 32, 2);
  line(LANG === 'ko' ? '합계' : 'Total', X + 20, y2 + 33, 22, 'left');
  line(R.total + ' / 100', X + W - 20, y2 + 33, 22, 'right');
  for (let i = 0; i < 3; i++) drawStar(VW / 2 - 34 + i * 24, y2 + 68, i < G.stars);
  const best = save.trialBest ? save.trialBest.score : 0;
  line((R.best ? (LANG === 'ko' ? '새 최고 기록! ' : 'New best! ') : (LANG === 'ko' ? '최고 기록 ' : 'Best ')) + best + LG('  ·  오늘 ', '  ·  Today ') + (save.trialDay ? save.trialDay.best : 0) + (R.coin ? '  ·  💰+' + R.coin : ''), VW / 2, y2 + 92, 14, 'center', R.best ? '#b0452a' : '#3a2a1e');
  if (G.stateT > 1.2 && Math.floor(G.time * 2) % 2 === 0) txt(LANG === 'ko' ? '빈 곳을 눌러 다시 하기' : 'Tap anywhere to try again', VW / 2, 618, 13, '#fff', 'center');
}

// 짖기 단추: 말풍선 + 다시 짖을 때까지 도는 고리 (픽셀) + 준비되면 「!」
const BARK_UI = { x: VW - 34, y: VH - 40 };
const BUBBLE = pixCanvas([
  '..XXXXXXXXX..',
  '.XWWWWWWWWWX.',
  'XWWWWWWWWWWWX',
  'XWWXWWXWWXWWX',
  'XWWXWWXWWXWWX',
  'XWWWWWWWWWWWX',
  '.XWWWWWWWWWX.',
  '..XXXWWXXXX..',
  '....XWX......',
  '....XX.......',
], { X: '#2a1e16', W: '#fff8e8' }, 1);
const RING_PX = []; // [dx, dy, 각도 0..1 (12시부터 시계방향)]
for (let y = -19; y <= 19; y++) for (let x = -19; x <= 19; x++) { const d = Math.hypot(x + 0.5, y + 0.5); if (d >= 14 && d < 19) RING_PX.push([x, y, ((Math.atan2(x + 0.5, -(y + 0.5)) / (Math.PI * 2)) + 1) % 1, d < 15 || d >= 18]); } // 흰 고리 3px
function drawBarkUI() { // softui: 픽셀 고리 → 매끈한 동그라미 + 다시 짖을 때까지 차오르는 흰 호 + 말풍선
  if (G.state !== 'play') return;
  const d = G.dog, prog = Math.max(0, Math.min(1, 1 - d.barkCd / 2)), ready = d.barkCd <= 0, { x, y } = BARK_UI, A0 = -Math.PI / 2;
  ctx.save();
  ctx.fillStyle = 'rgba(40,24,10,0.18)'; ctx.beginPath(); ctx.arc(x, y + 2, 20, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(30,22,16,0.5)'; ctx.beginPath(); ctx.arc(x, y, 19, 0, 7); ctx.fill();
  ctx.lineCap = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = '#6b5a4a'; ctx.beginPath(); ctx.arc(x, y, 16, 0, 7); ctx.stroke();
  ctx.strokeStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x, y, 16, A0, A0 + Math.PI * 2 * (ready ? 1 : prog)); ctx.stroke();
  rrFill(x - 12, y - 9, 24, 15, 7, '#fff8e8'); ctx.beginPath(); ctx.moveTo(x - 5, y + 5); ctx.lineTo(x - 7, y + 10); ctx.lineTo(x, y + 5); ctx.fill();
  ctx.lineWidth = 1.4; ctx.strokeStyle = '#2a1e16'; rrPath(x - 12, y - 9, 24, 15, 7); ctx.stroke();
  ctx.fillStyle = '#2a1e16'; for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.arc(x + i * 6, y - 1.5, 1.6, 0, 7); ctx.fill(); }
  ctx.restore();
  if (ready) txt('!', x + 17, y - 33, 14, '#ffe680', 'center');
}

// ---------- 이름 짓기 · 이야기 한 줄 ----------
const nameBox = document.getElementById('nameBox'), nameIn = document.getElementById('nameIn'), nameOk = document.getElementById('nameOk');
function restoreNameBox() { document.getElementById('nameQ').textContent = T.nameQ; nameOk.textContent = T.ok; nameIn.placeholder = T.ph; nameIn.maxLength = 10; }
restoreNameBox();
const nameQ = document.getElementById('nameQ');
function showName() { G.state = 'name'; nameBox.style.display = 'block'; setTimeout(() => nameIn.focus(), 50); }
function submitName() {
  if (G.askCb) { const cb = G.askCb, v = (nameIn.value || '').trim(); G.askCb = null; nameBox.style.display = 'none'; nameIn.blur(); restoreNameBox(); cb(v); return; }
  if (G.state !== 'name') return;
  save.name = (nameIn.value || '').trim().slice(0, 10) || T.defName; save.dog.name = save.name; writeSave();
  nameBox.style.display = 'none'; nameIn.blur(); G.nameTagT = 4; toStory();
}
nameOk.addEventListener('click', submitName);
nameIn.addEventListener('keydown', e => { if (e.key === 'Enter') submitName(); e.stopPropagation(); });
nameBox.addEventListener('pointerdown', e => e.stopPropagation());
function toStory() { G.state = 'story'; G.stateT = 0;
  if (G.herdKind) { G.story = G.herdMsg || ''; return; }
  if (G.round === 1 && !params.get('r')) { G.story = LG('우리 목장에 온 걸 환영해요!', 'Welcome to our little ranch!'); return; }
  const i = Math.min(G.round, T.story.length - 1); G.story = T.story[i]; if (G.round >= 3) showTrialBtn(); }
function continueStory() { if (G.state !== 'story' || G.stateT <= 0.4) return; AD.전면_시도(progressLv()); if (G.finale) { G.finale = false; openCut('finale'); return; } if (G.herdKind || (G.round === 1 && !params.get('r'))) toYard(); else startRound(G.round + 1); }
const trialBtn = document.getElementById('trialBtn'), fieldBtn = document.getElementById('fieldBtn');
trialBtn.textContent = '🏆 대회 / Trial'; fieldBtn.textContent = LG('🏠 마당으로', '🏠 Back to yard');
function placeBtn(el, ly) { const r = cv.getBoundingClientRect(); el.style.display = 'block'; el.style.top = Math.round(r.top + ly * r.height / VH) + 'px'; }
function cardY() { return G.cardTop ? 90 : 450; } // 카드 맨 위 줄 (논리 좌표)
function showTrialBtn() { placeBtn(trialBtn, cardY() + 196); }
function hideButtons() { trialBtn.style.display = 'none'; fieldBtn.style.display = 'none'; }
for (const el of [trialBtn, fieldBtn]) el.addEventListener('pointerdown', e => e.stopPropagation());
trialBtn.addEventListener('click', () => { audioOn(); startTrial(); });
fieldBtn.addEventListener('click', () => { audioOn(); toYard(); });

// ---------- 입력 ----------
function toLogical(e) { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * VW / r.width, (e.clientY - r.top) * VH / r.height]; }
window.addEventListener('pointerdown', e => {
  audioOn();
  { const [x, y] = toLogical(e); if (hitUI(x, y)) return;
    if (G.locked || G.mode === 'scr') return;
    if (G.mode === 'care' || G.mode === 'tug') { input.down = true; input.sx = x; input.sy = y; input.px = x; input.py = y; if (G.mode === 'tug') tugTap(); return; }
    if (G.mode === 'yard') { if (!G.pop && !G.panel && yardDown(x, y)) return; yardTap(x, y); return; } }
  if (fieldFrozen()) return;
  if (G.state === 'story') { continueStory(); return; }
  if (G.state === 'trialEnd') { if (G.stateT > 1.2) startTrial(); return; }
  if (G.state !== 'play' && G.state !== 'clear') return;
  const [x, y] = toLogical(e); const now = performance.now();
  if (Math.hypot(x - BARK_UI.x, y - BARK_UI.y) < 24) { bark(); return; } // 짖기 단추
  if (now - input.lastDown < 300 && Math.hypot(x - input.lastX, y - input.lastY) < 40) bark();
  input.lastDown = now; input.lastX = x; input.lastY = y;
  input.down = true; input.sx = x; input.sy = y; input.jx = x; input.jy = y; G.touched = true;
  try { cv.setPointerCapture && e.target === cv && cv.setPointerCapture(e.pointerId); } catch (er) {}
});
window.addEventListener('pointermove', e => { const [x, y] = toLogical(e); input.hx = x; input.hy = y; if (G.mode === 'yard' && !G.locked) yardMove(x, y); if (!input.down) return; input.sx = x; input.sy = y;
  if (G.mode === 'care' || G.mode === 'tug') { closeRub(input.px, input.py, x, y); input.px = x; input.py = y; } });
const up = () => { input.down = false; if (G.mode === 'yard' && !G.locked) yardUp(); };
window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
window.addEventListener('blur', () => { input.down = false; input.keys.clear(); });
const GAME_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyD', 'KeyW', 'KeyS', 'ShiftLeft', 'ShiftRight'];
window.addEventListener('keydown', e => {
  if (G.state === 'name' || G.locked || G.mode === 'scr' || nameBox.style.display === 'block') return;
  audioOn();
  if (G.state === 'story' && (e.code === 'Space' || e.code === 'Enter')) { continueStory(); e.preventDefault(); return; }
  if (G.state === 'trialEnd' && (e.code === 'Space' || e.code === 'Enter')) { if (G.stateT > 1.2) startTrial(); e.preventDefault(); return; }
  if (e.code === 'Space' || e.code === 'KeyB') { bark(); e.preventDefault(); return; }
  if (GAME_KEYS.includes(e.code)) { input.keys.add(e.code); G.touched = true; e.preventDefault(); }
});
window.addEventListener('keyup', e => { input.keys.delete(e.code); });
document.addEventListener('contextmenu', e => e.preventDefault());

// ---------- 그리기 ----------
const DL = []; for (let i = 0; i < 400; i++) DL.push({ y: 0, t: 0, o: null });
let dlN = 0;
function dlPush(y, t, o) { if (dlN >= DL.length) DL.push({ y: 0, t: 0, o: null }); const e = DL[dlN++]; e.y = y; e.t = t; e.o = o; }
const dlCmp = (a, b) => a.y - b.y;
const DLV = []; // 보이는 것만 정렬 (재사용)

function shadow(x, y, w) { ctx.fillStyle = 'rgba(20,40,25,0.28)'; ctx.beginPath(); ctx.ellipse(x, y + 0.5, w / 2, 2.2, 0, 0, Math.PI * 2); ctx.fill(); } // softfx: 둥근 그림자
function drawSprite(im, sx, sy, sw, sh, dx, dy, flip) {
  if (!flip) { ctx.drawImage(im, sx, sy, sw, sh, dx, dy, sw, sh); return; }
  ctx.save(); ctx.translate(dx + sw, dy); ctx.scale(-1, 1); ctx.drawImage(im, sx, sy, sw, sh, 0, 0, sw, sh); ctx.restore();
}
function drawSpriteS(im, sw, sh, dx, dy, k, flip) { // 정수 배로 키워 그림 (흐리지 않게)
  if (!flip) { ctx.drawImage(im, 0, 0, sw, sh, dx, dy, sw * k, sh * k); return; }
  ctx.save(); ctx.translate(dx + sw * k, dy); ctx.scale(-1, 1); ctx.drawImage(im, 0, 0, sw, sh, 0, 0, sw * k, sh * k); ctx.restore();
}
function drawDog(cx, cy) {
  const d = G.dog, row = DOG_ROWS[d.mode] || DOG_ROWS.idle;
  let f = Math.floor(d.anim) % row[1];
  if (d.mode === 'yawn') f = Math.min(3, Math.floor(d.anim * 1.8));
  const x = Math.round(d.x) - cx + (G.mode === 'yard' && G.dogW && G.dogW.leanT > 0 ? G.dogW.lean | 0 : 0), y = Math.round(d.y) - cy; // port3: 쓰담 기댐
  const FS = dogFS(); shadow(x, y, FS === 48 ? 26 : 18);
  drawSprite(dogImg(), f * FS, row[0] * FS, FS, FS, x - (FS >> 1), y - FS + 3 - (d.bob || 0), d.face < 0);
}
function drawSheep(s, cx, cy) {
  const row = SHEEP_ROWS[s.act] || SHEEP_ROWS.idle, f = Math.floor(s.anim) % row[1];
  const hop = (s.hop > 0 ? Math.round(Math.sin((s.hop / 0.45) * Math.PI) * 7) : 0) + (s.phop > 0 ? Math.round(Math.sin((s.phop / 0.3) * Math.PI) * 14) : 0); // ✨ 완벽: 높이 폴짝
  const x = Math.round(s.x) - cx, y = Math.round(s.y) - cy;
  const limpBob = s.limp && s.act === 'walk' ? (Math.floor(s.anim) % 2) * 2 : 0; // 절뚝: 한 걸음마다 털썩
  shadow(x, y, 18);
  const wad = G.mode === 'field' && s.wf > 0.35 && s.act === 'walk' && !s.penned ? Math.sin(s.anim * Math.PI) * s.wf : 0; // 털 긴 양: 뒤뚱뒤뚱 (모양으로 보임)
  if (wad) { ctx.save(); ctx.translate(x + Math.round(wad * 1.5), y); ctx.rotate(wad * 0.1); ctx.translate(-x, -y); }
  if (s.col != null && G.mode === 'field') drawSheepCol(s, x, y, row, f, hop, limpBob); else
  drawSheepSpr(s.ref, row[0], f, x - 16, y - 30 - hop + limpBob, s.face < 0, 1, s.flag);
  if (wad) ctx.restore();
  s.bangY = y - 30 - hop + limpBob + cy; s.bangRow = row[0]; s.bangF = f; s.bangOn = true;
}
function txt(s, x, y, size, color, align) {
  ctx.font = 'bold ' + size + 'px -apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif';
  ctx.textAlign = align || 'left'; ctx.textBaseline = 'top';
  ctx.lineJoin = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = '#2a1e16'; ctx.strokeText(s, x, y);
  ctx.fillStyle = color || '#fff'; ctx.fillText(s, x, y);
}
function drawStar(x, y, on) { // softfx: 매끈한 별 (옛 18×14 칸 자리 그대로 · 켜짐=꽉 찬 노란 별, 꺼짐=속 빈 별 — 모양으로 구분)
  ctx.save(); ctx.translate(x + 9, y + 8); ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? 3.7 : 8.4; ctx.lineTo(Math.cos(a) * q * 1.04, Math.sin(a) * q); } ctx.closePath();
  ctx.lineJoin = 'round'; ctx.lineWidth = 2; ctx.strokeStyle = '#2a1e16'; ctx.fillStyle = on ? '#ffd76a' : 'rgba(255,255,255,0.25)'; ctx.stroke(); ctx.fill();
  if (on) { ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.ellipse(-2.2, -2.4, 1.6, 1.1, -0.5, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}
function edgeArrow(wx, wy, cx, cy, set) {
  const sx = wx - cx, sy = wy - cy;
  if (sx > -4 && sx < VW + 4 && sy > -10 && sy < VH + 4) return false;
  const mx = VW / 2, my = VH / 2, dx = sx - mx, dy = sy - my;
  const top = G.mode === 'trial' && dy < 0 ? 62 : 30; // 대회장: 위 띠 밑으로
  const m = 22, kx = (mx - m) / Math.abs(dx || 1e-6), ky = (my - m - top) / Math.abs(dy || 1e-6), k = Math.min(kx, ky);
  const ax = Math.round(mx + dx * k), ay = Math.round(my + dy * k);
  const dir = ((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) % 8) + 8) % 8;
  if (set === ARROW_SHEEP && dir === 6) { ctx.drawImage(IMG['대회장/화살표_양'], 0, 0, 16, 16, ax - 16, ay - 12, 32, 32); return true; } // 위쪽: 이음의 양 얼굴 화살표
  smoothDraw(set[dir], 0, 0, set[dir].width, set[dir].height, ax - 15, ay - 15, 30, 30); // 2배 (softfx: 매끈하게 줄여 씀)
  return true;
}
function render() {
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0); ctx.imageSmoothingEnabled = false;
  G.ui.length = 0;
  if (G.state === 'load') { ctx.fillStyle = '#1b2420'; ctx.fillRect(0, 0, VW, VH); return; }
  if (G.mode === 'care' || G.mode === 'tug') { renderCloseup(); return; }
  if (G.mode === 'scr') { renderScr(); return; }
  const cx = Math.round(G.cam.x), cy = Math.round(G.cam.y);
  if (typeof drawGround === 'function') drawGround(groundCv, cx, cy); else ctx.drawImage(groundCv, cx, cy, VW, VH, 0, 0, VW, VH);
  if (G.mode === 'trial') drawTrialGround(cx, cy);
  // 납작한 것 (꽃·풀)
  for (const f of G.flats) { const x = f.x - cx, y = f.y - cy; if (x > -16 && x < VW && y > -16 && y < VH && !(typeof HD !== 'undefined' && HD.ok && hdFlat(f, x, y))) ctx.drawImage(IMG[f.kind], x, y); }
  if (G.mode === 'yard') drawYardGround(cx, cy); // yard2.js: 응가·웅덩이·부른 곳
  // Y 정렬
  dlN = 0;
  for (const p of G.props) { const x = p.x - cx, y = p.y - cy; if (x > -70 && x < VW + 10 && y > -100 && y < VH + 10) dlPush(p.sortY, 0, p); }
  for (const s of G.sheep) { const x = s.x - cx, y = s.y - cy; if (x > -20 && x < VW + 20 && y > -10 && y < VH + 40) dlPush(s.y, 1, s); }
  if (!G.dog.hidden) dlPush(G.dog.y, 2, G.dog);
  if (G.mode === 'yard' && G.pals) for (const p of G.pals) dlPush(p.y, 3, p);
  if (G.mode === 'yard' && G.lamb) dlPush(G.lamb.y, 4, G.lamb); // lamb.js: 아기양 (엄마 곁)
  DLV.length = dlN; for (let i = 0; i < dlN; i++) DLV[i] = DL[i];
  DLV.sort(dlCmp);
  const fence = IMG['울타리_가로'];
  for (let i = 0; i < dlN; i++) {
    const e = DLV[i], o = e.o;
    if (e.t === 0) {
      if (typeof HD !== 'undefined' && HD.ok && hdProp(o, cx, cy)) {} // hd.js
      else if (o.kind === 'fence') ctx.drawImage(fence, o.x - cx, o.y - cy);
      else if (o.kind === 'post') ctx.drawImage(fence, 10, 0, 13, 24, o.x - cx, o.y - cy, 13, 24);
      else if (o.kind === 'spr') { if (o.s) drawSpriteS(IMG[o.img], o.w, o.h, o.x - cx, o.y - cy, o.s, o.flip); else drawSprite(IMG[o.img], o.sx, o.sy, o.w, o.h, o.x - cx, o.y - cy, o.flip); }
      else ctx.drawImage(IMG[o.kind], o.x - cx, o.y - cy);
    } else if (e.t === 1) drawSheep(o, cx, cy);
    else if (e.t === 3) drawPal(o, cx, cy);
    else if (e.t === 4) drawLamb(o, cx, cy);
    else drawDog(cx, cy);
  }
  if (G.mode === 'trial') drawTrialMarks(cx, cy);
  drawField2(cx, cy); // field2.js: 우리 모양 표·늑대·보조견
  for (const s of G.sheep) { if (!s.bangOn) continue; s.bangOn = false; // 깃발목줄(대회)은 무리 속에서도 보이게 한 번 더 위에
    if (s.flag && !(typeof HD !== 'undefined' && HD.ok && hdFlagTop(s, Math.round(s.x) - cx - 16, s.bangY - cy))) blit(IMG['양/오버레이_깃발목줄'], s.bangF * 32, s.bangRow * 32, 32, 32, Math.round(s.x) - cx - 16, s.bangY - cy, 32, 32, s.face < 0);
    if (s.limp) drawBang(s, Math.round(s.x) - cx, s.bangY - cy, s.face < 0, s.bangRow, s.bangF); } // 아픈 양 「!」는 맨 위에
  // 입자·글
  drawParts(cx, cy);
  for (const p of []) if (p.on) { const h = p.s >> 1; ctx.fillStyle = '#2a1e16'; ctx.fillRect(Math.round(p.x) - cx - h - 1, Math.round(p.y) - cy - h - 1, p.s + 2, p.s + 2); ctx.fillStyle = p.c; ctx.fillRect(Math.round(p.x) - cx - h, Math.round(p.y) - cy - h, p.s, p.s); }
  for (const o of G.texts) if (o.on) txt(o.s, Math.round(o.x) - cx, Math.round(o.y - o.t * 24) - cy, 16, '#ffe680', 'center');
  drawPerfect(cx, cy);
  // 이름표
  if (save.name && (G.nameTagT > 0 || G.dog.mode === 'sit')) txt(dogName(), Math.round(G.dog.x) - cx, Math.round(G.dog.y) - cy - 62, 12, '#fff', 'center');
  if (G.herdKind === 'evening') { ctx.fillStyle = 'rgba(255,130,50,0.13)'; ctx.fillRect(0, 0, VW, VH); ctx.fillStyle = 'rgba(50,25,95,0.16)'; ctx.fillRect(0, 0, VW, VH); } // 해 질녘
  else if (G.mode === 'yard' ? nightTint() : (G.herdKind && nightHour())) drawNight(); // 밤
  if (G.mode === 'yard') { drawYardHUD(); return; }
  if (G.herdKind === 'limp') drawLimpMarks(cx, cy);
  // 화면 밖 양·우리 화살표
  if (G.state === 'play' && G.mode === 'trial') {
    for (const s of G.sheep) if (!s.penned) edgeArrow(s.x, s.y - 12, cx, cy, ARROW_SHEEP);
    const tg = trialTarget(); if (tg) edgeArrow(tg[0], tg[1], cx, cy, ARROW_PEN);
  } else if (G.state === 'play') {
    for (const s of G.sheep) if (!s.penned) edgeArrow(s.x, s.y - 12, cx, cy, ARROW_SHEEP);
    if (G.herdKind === 'limp') edgeArrow(G.limpRing.x, G.limpRing.y, cx, cy, ARROW_PEN); else edgeArrow(G.pen.gcx, (G.pen.T + G.pen.B) / 2, cx, cy, ARROW_PEN);
  }
  // 손가락 힌트 (처음 만지기 전까지)
  if (!G.touched && G.state === 'play') {
    const s0 = G.sheep[0], dx = Math.round(G.dog.x) - cx, dy = Math.round(G.dog.y) - cy;
    const tx = (s0 ? Math.round(s0.x) - cx : dx), ty = (s0 ? Math.round(s0.y) - cy : dy - 80);
    const ph = (G.time % 1.6) / 1.6, k = Math.min(1, ph * 1.4);
    const hx = Math.round(dx + (tx - dx) * k * 0.55) + 4, hy = Math.round(dy + 10 + (ty - dy) * k * 0.55);
    const pulse = Math.floor(G.time * 4) % 2;
    if (ph < 0.85) drawHand(hx, hy, 2 + pulse);
  }
  drawBarkUI();
  if (G.mode === 'trial') { drawTrialHUD(); if (G.state === 'play') homeBtn(); return; }
  if (G.herdKind && G.state === 'play') homeBtn();
  // HUD
  const P = G.sheep.length;
  rrFill(6, 8, 84, 30, 12, 'rgba(30,22,16,0.55)');
  drawSheepSpr(null, 0, 0, 6, 6, false, 1, false);
  txt(G.penned + '/' + P, 40, 14, 16, '#fff');
  txt(G.herdKind ? herdTitle() : T.round(G.round), VW - 10, 14, 14, '#fff', 'right');
  if (G.round >= 2 && G.def && !G.herdKind) { const t = Math.floor(G.roundTime), m = Math.floor(t / 60), s = t % 60; txt(m + ':' + (s < 10 ? '0' : '') + s, VW - 10, 34, 12, '#e8f0d8', 'right'); }
  if (save.name) txt(dogName(), VW / 2, 14, 12, '#fff', 'center');
  if (G.herdKind && G.state === 'play' && G.stateT < 5) txt(herdHint(), VW / 2, 48, 13, '#fff', 'center');
  if (G.woolHint && G.state === 'play' && G.stateT < 6) { const m = LG('털이 길면 양이 느려요 · 양 돌보기에서 털 깎기', 'Long wool makes sheep slow · shear them in Sheep care');
    ctx.font = 'bold 12px sans-serif'; const mw = Math.min(VW - 16, ctx.measureText(m).width + 24); rrFill((VW - mw) / 2, 68, mw, 24, 12, 'rgba(30,22,16,0.55)'); txt(m, VW / 2, 73, 12, '#fff', 'center'); }
  // 판 끝
  if (G.state === 'clear' || G.state === 'story' || G.state === 'name') {
    if (G.state !== 'clear') { ctx.fillStyle = 'rgba(15,20,18,0.45)'; ctx.fillRect(0, 0, VW, VH); }
    const Y = cardY();
    txt(T.done, VW / 2, Y, 28, '#ffe680', 'center');
    if (G.round >= 2 && !G.herdKind) { for (let i = 0; i < 3; i++) drawStar(VW / 2 - 34 + i * 24, Y + 46, i < G.stars); }
  }
  if (G.state === 'story') {
    const Y = cardY() + 80;
    ctx.fillStyle = '#fff8e8'; ctx.fillRect(20, Y, VW - 40, 70); ctx.fillStyle = '#3a2a1e'; ctx.fillRect(20, Y, VW - 40, 3); ctx.fillRect(20, Y + 67, VW - 40, 3); ctx.fillRect(20, Y, 3, 70); ctx.fillRect(VW - 23, Y, 3, 70);
    ctx.font = 'bold 15px -apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillStyle = '#3a2a1e';
    ctx.fillText(G.story, VW / 2, Y + 24);
    if (Math.floor(G.time * 2) % 2 === 0) txt(T.tap, VW / 2, Y + 86, 13, '#fff', 'center');
  }
}
function drawHand(x, y, s) { smoothDraw(handCv, 0, 0, handCv.width, handCv.height, x - s, y - s, 15 * s, 15 * s); }

// ======================= 3단계: 앞마당 · 목장 하루 · 양 돌보기 · 강아지 키우기 =======================
const LONG = 70, SHORN = 25, WOOL_DAY = 22, WOOL_SLOW = 0.3;   // 털 70 넘으면 '긴 털' (깎기 됨), 25 밑이면 '깎은 털'. 하루에 22씩 자람 · 털 가득이면 들판에서 30% 느림
function woolFrac(w) { return Math.max(0, Math.min(1, ((w == null ? 8 : w) - 8) / 92)); } // 8 = 갓 깎음 · 100 = 가득
const DECOS = [
  { id: 'ribbon', ko: '리본', en: 'Ribbon', wool: 2, coin: 10 }, // port2 값 맞춤: 옛 코인 경제 (옛 가구 10~40)
  { id: 'crown', ko: '꽃 화관', en: 'Flowers', wool: 4, coin: 15, open: { 탄: 3 } }, // port3: 옛 「연결 통로」처럼 차례로 열림 (house.js isOpen)
  { id: 'necklace', ko: '목걸이', en: 'Necklace', wool: 5, coin: 20, open: { 탄: 6 } },
  { id: 'hat', ko: '모자', en: 'Hat', wool: 7, coin: 30, open: { 탄: 10 } },
];
const SHEET_OVR = { ribbon: '양/오버레이_리본', hat: '양/오버레이_모자', crown: '양/오버레이_화관', necklace: '양/오버레이_목걸이' };
const CARE_NAME = { brush: ['빗질', 'Brushing'], shear: ['털 깎기', 'Shearing'], limp: ['아픈 양', 'Sore foot'] };
const careLabel = k => LG(CARE_NAME[k][0], CARE_NAME[k][1]);

// ---- 하루 넘어가기 (진짜 날짜) ----
function careKind(dn) { return ['brush', 'shear', 'limp'][((dn % 3) + 3) % 3]; }
function dailyUpdate() {
  const t = today(), dn = dayNum(t);
  if (save.lastDate === t && save.day && save.day.date === t) return false;
  const gap = save.lastDate ? Math.max(1, Math.min(14, dn - dayNum(save.lastDate))) : 0;
  for (const sh of save.flock) { sh.wool = Math.min(100, sh.wool + WOOL_DAY * gap); sh.clean = Math.min(100, sh.clean + 6 * gap); sh.limp = false; }
  if (save.lastDate) { G.newDay = true; for (const g of save.dogs) if ((g.yard || g === save.dog) && g.lastDay !== t) { g.days += 1; g.bond = (g.bond || 0) + 5; g.lastDay = t; } } // 옛 하루갱신: 마당 개는 함께한 날 +1 · 마음 +5 → 5일째부터 어른
  let kind = careKind(dn);
  if (kind === 'shear' && !save.flock.some(s => s.wool >= LONG)) kind = 'brush';
  save.day = { date: t, morning: false, care: false, evening: false, kind, limpId: -1 };
  if (kind === 'limp') { const r = mulberry(dn * 13 + 7), sh = save.flock[Math.floor(r() * save.flock.length)]; sh.limp = true; save.day.limpId = sh.id; }
  save.lastDate = t;
  return true;
}
function hungerNow() { return hungerOf(save.dog); } // 한 시간에 4 (옛 게임 배_시간당) · tama: dogs.js hungerOf 하나로 (떠나 있을 땐 40 밑으로 안 내려감)
function dogPlay() { const d = save.dog; if (!d.play || d.play.date !== today()) d.play = { date: today(), pet: 0, tug: 0, feed: 0 }; return d.play; }
function dogName() { return save.dog.name || (save.dogs.length === 1 && save.name) || (save.dogs.length > 1 ? breedName(save.dog.breed) : T.defName); }
function trialOfDay() {
  const r = mulberry(dayNum(today()) * 7 + 3);
  let count = 4 + Math.floor(r() * 3); const wv = r(); let wind = wv < 0.34 ? 0 : wv < 0.67 ? 7 : -7;
  if (params.get('sheep')) count = Math.max(3, Math.min(6, +params.get('sheep')));
  if (params.has('wind')) wind = +params.get('wind') || 0;
  return { count, wind };
}

// ---- 그리기 조각 ----
function blit(im, sx, sy, sw, sh, dx, dy, dw, dh, flip) {
  if (!flip) { ctx.drawImage(im, sx, sy, sw, sh, dx, dy, dw, dh); return; }
  ctx.save(); ctx.translate(dx + dw, dy); ctx.scale(-1, 1); ctx.drawImage(im, sx, sy, sw, sh, 0, 0, dw, dh); ctx.restore();
}
function sheepSheet(ref) { const w = ref ? ref.wool : 50; return IMG[w >= LONG ? '양/양_털긴' : w < SHORN ? '양/양_털깎은' : '양/양_털보통']; }
function drawSheepSpr(ref, row, f, dx, dy, flip, k, flag) {
  const S = 32 * k, sx = f * 32, sy = row * 32;
  blit(sheepSheet(ref), sx, sy, 32, 32, dx, dy, S, S, flip);
  if (ref && ref.clean < 92) { ctx.globalAlpha = Math.min(1, (92 - ref.clean) / 55); blit(IMG['양/오버레이_얼룩'], sx, sy, 32, 32, dx, dy, S, S, flip); ctx.globalAlpha = 1; }
  if (ref && SHEET_OVR[ref.deco]) blit(IMG[SHEET_OVR[ref.deco]], sx, sy, 32, 32, dx, dy, S, S, flip);
  if (flag) blit(IMG['양/오버레이_깃발목줄'], sx, sy, 32, 32, dx, dy, S, S, flip);
}
// ---- softfx (12/31): 코드로 그린 작은 효과도 매끈하게 — 네모 픽셀 대신 둥근 꽃종이·하트·반짝 별 (흐린 갈색 테두리 + 끝에 스르르 사라짐) ----
// 색약 형: 모양이 다름 (동그라미·둥근 네모·하트·별) — 색만으로 가르지 않음
const FX_EDGE = 'rgba(42,30,22,0.62)';
function fxPath(sh, s) { // (0,0) 가운데, 크기 s 쯤
  const g = ctx; g.beginPath();
  if (sh === 'rect') { const w = s, h = s * 0.62, r = h * 0.45; g.moveTo(-w / 2 + r, -h / 2); g.arcTo(w / 2, -h / 2, w / 2, h / 2, r); g.arcTo(w / 2, h / 2, -w / 2, h / 2, r); g.arcTo(-w / 2, h / 2, -w / 2, -h / 2, r); g.arcTo(-w / 2, -h / 2, w / 2, -h / 2, r); g.closePath(); }
  else if (sh === 'heart') { const k = s / 14; g.moveTo(0, 5 * k); g.bezierCurveTo(-1.5 * k, 3.6 * k, -7 * k, 0.4 * k, -7 * k, -2.4 * k); g.bezierCurveTo(-7 * k, -5.4 * k, -3.2 * k, -6.6 * k, 0, -3.4 * k); g.bezierCurveTo(3.2 * k, -6.6 * k, 7 * k, -5.4 * k, 7 * k, -2.4 * k); g.bezierCurveTo(7 * k, 0.4 * k, 1.5 * k, 3.6 * k, 0, 5 * k); g.closePath(); }
  else if (sh === 'star4') { const R = s * 0.75, r = s * 0.2; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, q = i % 2 ? r : R; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); }
  else if (sh === 'star5') { const R = s / 2, r = R * 0.47; for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r : R; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); }
  else g.arc(0, 0, s / 2, 0, Math.PI * 2);
}
function softFx(x, y, s, col, sh, rot, a, edge, lw) { // 꽃종이 하나: 테두리 먼저(바깥만 보이게) → 속
  if (a <= 0) return; ctx.save(); ctx.globalAlpha *= Math.min(1, a); ctx.translate(x, y); if (rot) ctx.rotate(rot);
  fxPath(sh, s); ctx.lineJoin = 'round';
  if (edge !== false) { ctx.lineWidth = lw || (s >= 10 ? 2.6 : 2); ctx.strokeStyle = edge || FX_EDGE; ctx.stroke(); }
  ctx.fillStyle = col; ctx.fill(); ctx.restore();
}
function softDot(x, y, r, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); } // 별빛·눈송이·작은 점
function smoothDraw(im, sx, sy, sw, sh, dx, dy, dw, dh) { const p = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(im, sx, sy, sw, sh, dx, dy, dw, dh); ctx.imageSmoothingEnabled = p; }
function hiCanvas(w, h, k, fn) { const c = document.createElement('canvas'); c.width = Math.ceil(w * k); c.height = Math.ceil(h * k); c.lw = w; c.lh = h; const g = c.getContext('2d'); g.scale(k, k); fn(g); return c; } // 작은 그림을 k배로 미리 그림 (매끈하게 줄여 씀)
function softBar(x, y, w, h, v, fill, back) { // 작은 진행 막대: 둥근 테두리 + 둥근 채움 (숫자·길이로 앎)
  const r = (h + 2) / 2; rrFill(x - 1, y - 1, w + 2, h + 2, r, '#2a1e16'); if (back) rrFill(x, y, w, h, h / 2, back);
  const f = Math.max(0, Math.min(w, w * v)); if (f > 0.5) rrFill(x, y, Math.max(f, Math.min(w, h)), h, h / 2, fill || '#fff'); }
function drawBangAt(x, y) { // 아픈 양 「!」 말풍선 14×16 칸 안
  ctx.save(); ctx.lineJoin = 'round';
  rrPath(x + 0.8, y + 0.8, 12.4, 11.6, 4); ctx.moveTo(x + 5, y + 12); ctx.lineTo(x + 7, y + 15.4); ctx.lineTo(x + 9, y + 12);
  ctx.lineWidth = 1.6; ctx.strokeStyle = '#2a1e16'; ctx.fillStyle = '#fff8e8'; ctx.stroke(); ctx.fill();
  ctx.lineCap = 'round'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(x + 7, y + 3.4); ctx.lineTo(x + 7, y + 7.4); ctx.stroke();
  ctx.fillStyle = '#2a1e16'; ctx.beginPath(); ctx.arc(x + 7, y + 9.8, 1.25, 0, Math.PI * 2); ctx.fill(); ctx.restore();
}
function drawCheck(x, y, w, h) { // ✓ (옛 24×18 칸 그림 자리 그대로): 진한 테두리 + 흰 속
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath();
  ctx.moveTo(x + w * 0.14, y + h * 0.5); ctx.lineTo(x + w * 0.4, y + h * 0.8); ctx.lineTo(x + w * 0.88, y + h * 0.16);
  ctx.strokeStyle = '#2a1e16'; ctx.lineWidth = Math.max(2.6, h * 0.34); ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1.3, h * 0.17); ctx.stroke(); ctx.restore();
}
function headPt(row, f) { const c = HEAD_JSON && HEAD_JSON.칸 && HEAD_JSON.칸[row + '_' + f]; return c && c.머리 ? c.머리 : [10, 1]; }
function drawBang(s, x, y, flip, row, f) { const h = headPt(row, f), hx = flip ? 32 - h[0] : h[0]; drawBangAt(x - 16 + hx - 7, y + h[1] - 22 - (Math.floor(G.time * 3) % 2) * 2); }
function drawParts(cx, cy) {
  for (const p of G.parts) if (p.on) {
    const x = p.x - cx, y = p.y - cy;
    if (p.img) { const w = p.img.width * p.k, h = p.img.height * p.k; ctx.globalAlpha = Math.min(1, p.t * 2); ctx.imageSmoothingEnabled = p.k < 1; ctx.drawImage(p.img, 0, 0, p.img.width, p.img.height, Math.round(x) - (w >> 1), Math.round(y) - (h >> 1), w, h); ctx.imageSmoothingEnabled = false; ctx.globalAlpha = 1; continue; }
    softFx(x, y, p.s, p.c, p.sh, p.rot + p.t * p.spin, Math.min(1, p.t * 2.5), p.sh === 'heart' ? 'rgba(90,30,40,0.75)' : undefined);
  }
}
function spawn(x, y, vx, vy, t, opt) { const p = G.parts.find(p => !p.on); if (!p) return; p.on = true; p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.t = t;
  p.g = opt.g != null ? opt.g : 120; p.img = opt.img || null; p.k = opt.k || 1; p.c = opt.c || '#fff'; p.s = opt.s || 3; p.sh = opt.sh || 'dot'; p.rot = opt.rot || 0; p.spin = opt.spin || 0; }
function sparkle(x, y, n) { for (let i = 0; i < n; i++) spawn(x + (Math.random() - 0.5) * 30, y + (Math.random() - 0.5) * 24, (Math.random() - 0.5) * 30, -20 - Math.random() * 30, 0.6 + Math.random() * 0.4, { g: 0, c: i % 2 ? '#ffffff' : '#ffe680', s: 4 + (i % 2) * 1.5, sh: 'star4', rot: Math.random() * 0.4 - 0.2, spin: (Math.random() - 0.5) * 2 }); }
function hearts(x, y, n) { for (let i = 0; i < n; i++) spawn(x + (Math.random() - 0.5) * 40, y, (Math.random() - 0.5) * 20, -40 - Math.random() * 30, 1 + Math.random() * 0.5, { g: 0, c: '#ff7a9a', s: 14, sh: 'heart', rot: (Math.random() - 0.5) * 0.5 }); }
function ltxt(s, x, y, size, col, align) { ctx.font = 'bold ' + size + 'px -apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif'; ctx.textAlign = align || 'left'; ctx.textBaseline = 'top'; ctx.fillStyle = col || '#3a2a1e'; ctx.fillText(s, x, y); }
// ---- softui (12/31): 매끈한 그림에 맞춘 둥근 단추·창. 모든 단추·창은 여기 box()/uiBtn() 한 곳에서 그림 ----
// 색약 형: 색만으로 상태 안 가름 — 고른 단추 = 안쪽 둥근 테두리, 잠긴 단추 = 회색 + 🔒/글, 눌림 = 0.96배로 작아짐(모양)
function rrPath(x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function rrFill(x, y, w, h, r, col) { ctx.fillStyle = col; rrPath(x, y, w, h, r); ctx.fill(); }
function hexMix(c, t, k) { // c 를 t 쪽으로 k 만큼 (#rgb/#rrggbb 만, 아니면 그대로)
  const P = v => { if (typeof v !== 'string' || v[0] !== '#') return null; if (v.length === 4) v = '#' + v[1] + v[1] + v[2] + v[2] + v[3] + v[3]; const n = parseInt(v.slice(1, 7), 16); return isNaN(n) ? null : [n >> 16, (n >> 8) & 255, n & 255]; };
  const A = P(c), B = P(t); if (!A || !B) return c; return 'rgb(' + A.map((v, i) => Math.round(v + (B[i] - v) * k)).join(',') + ')'; }
function softShadow(x, y, w, h, r, big) { // 블러 없이 겹친 반투명 → 폰에서도 가벼움
  rrFill(x - 1, y + (big ? 7 : 4), w + 2, h, r + 1, 'rgba(40,24,10,0.13)'); rrFill(x, y + (big ? 4 : 2), w, h, r, 'rgba(40,24,10,0.16)'); }
function box(x, y, w, h, fill, edge) {
  const r = Math.min(16, Math.max(6, Math.min(w, h) / 3));
  softShadow(x, y, w, h, r, w > 120 && h > 80);
  rrFill(x, y, w, h, r, edge ? hexMix(edge, '#fff8e8', edge === '#3a2a1e' ? 0.55 : 0) : '#c9a983'); // 옛 굵은 검은 테 → 얇은 따뜻한 갈색 테
  rrFill(x + 2, y + 2, w - 4, h - 4, r - 1.5, fill);
}
const PRESS = { x: -99, y: -99, t: 0, down: false };
['pointerdown', 'pointermove'].forEach(ev => window.addEventListener(ev, e => { if (ev === 'pointermove' && !PRESS.down) return; try { const [x, y] = toLogical(e); PRESS.x = x; PRESS.y = y; if (ev === 'pointerdown') { PRESS.down = true; PRESS.t = performance.now(); } } catch (er) {} }, { capture: true, passive: true }));
['pointerup', 'pointercancel'].forEach(ev => window.addEventListener(ev, () => { PRESS.down = false; PRESS.t = performance.now(); }, { capture: true, passive: true }));
function pressedOn(x, y, w, h) { return (PRESS.down || performance.now() - PRESS.t < 140) && PRESS.x >= x && PRESS.x < x + w && PRESS.y >= y && PRESS.y < y + h + 3; }
// 캔버스 단추 (아이콘 + 글, 크게, 몇 개만). 그린 차례대로 G.ui 에 쌓이고 누르면 위에서부터 찾음. 누르는 칸(x,y,w,h+3)은 옛것과 같음
function uiBtn(x, y, w, h, icon, label, fn, o) {
  o = o || {};
  const src = o.col || '#ffd76a', base = o.off ? '#dcd6cb' : hexMix(src, '#ffffff', 0.14), r = Math.min(14, h / 2);
  const prs = !o.off && pressedOn(x, y, w, h);
  ctx.save();
  if (prs) { const cx = x + w / 2, cy = y + h / 2; ctx.translate(cx, cy + 1.5); ctx.scale(0.96, 0.96); ctx.translate(-cx, -cy); }
  if (!prs) softShadow(x, y, w, h, r, false);
  rrFill(x, y + (prs ? 1 : 3), w, h, r, o.off ? '#bdb5a6' : hexMix(src, '#8a5a2a', 0.3)); // 아래 도톰한 턱
  rrFill(x, y, w, h, r, base);
  const hl = ctx.createLinearGradient(0, y, 0, y + h * 0.6); hl.addColorStop(0, 'rgba(255,255,255,0.55)'); hl.addColorStop(1, 'rgba(255,255,255,0)');
  rrFill(x + 2, y + 2, w - 4, h * 0.55, r - 2, hl);
  ctx.lineWidth = 1.5; ctx.strokeStyle = o.off ? 'rgba(90,80,64,0.35)' : 'rgba(110,70,30,0.35)'; rrPath(x + 0.75, y + 0.75, w - 1.5, h - 1.5, r); ctx.stroke();
  if (o.sel) { ctx.lineWidth = 2.5; ctx.strokeStyle = '#5a3a1e'; rrPath(x + 5, y + 5, w - 10, h - 10, Math.max(4, r - 4)); ctx.stroke(); }
  const isz = h >= 56 ? 24 : 17, col = o.off ? '#6b5f50' : '#3a2a1e';
  let tx = x + w / 2, al = 'center';
  if (icon && label) { ltxt(icon, x + 12, y + ((h - isz) >> 1), isz, '#000'); tx = x + 12 + isz + 10; al = 'left'; }
  else if (icon) ltxt(icon, x + w / 2, y + ((h - isz) >> 1), isz, '#000', 'center');
  if (label) {
    const ls = o.small ? 14 : 16;
    if (o.sub) { ltxt(label, tx, y + (h >> 1) - ls - 1, ls, col, al); ltxt(o.sub, tx, y + (h >> 1) + 3, 12, col, al); }
    else ltxt(label, tx, y + ((h - ls) >> 1), ls, col, al);
  }
  ctx.restore();
  G.ui.push({ x, y, w, h, fn, label: o.name || ((icon || '') + (label || '')), off: !!o.off, offFn: o.offFn });
}
function hitUI(x, y) {
  for (let i = G.ui.length - 1; i >= 0; i--) { const b = G.ui[i];
    if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h + 3) { if (b.off) { b.offFn && b.offFn(); } else { sfx.click(); b.fn(); } return true; } }
  return false;
}
function homeBtn() { uiBtn(8, VH - 50, 46, 40, '🏠', '', () => toYard()); }
function say(s, t) { G.msg = s; G.msgT = t || 3; }

// ---- 목장 하루: 아침 풀밭 · 저녁 데려오기 · 아픈 양 찾기 (들판 몰이를 그대로 씀) ----
function startHerd(kind) {
  if (!['morning', 'evening', 'limp'].includes(kind)) kind = 'morning';
  dailyUpdate();
  const dn = dayNum(today()), pr = mulberry(dn * 31 + 11); // 날마다 풀밭 자리가 다름
  const home = { L: 460, T: 1180, pieces: 5, gap: 3, bottom: false };
  const past = { L: Math.round(120 + pr() * (1080 - 240 - 192)), T: Math.round(480 + pr() * 160), pieces: 6, gap: 3, bottom: true };
  const hg = { x: home.L + 80, y: home.T + 13 }, pg = { x: past.L + 96, y: past.T + 109 };
  let def, refs = save.flock.slice(), ring = null;
  if (kind === 'morning') def = { pen: past, decor: home, flock: { x: hg.x, y: home.T - 70 }, dog: { x: hg.x + 170, y: home.T - 30 } };
  else if (kind === 'evening') def = { pen: home, decor: past, flock: { x: pg.x, y: pg.y + 80 }, dog: { x: pg.x + (pg.x < 540 ? -170 : 170), y: pg.y + 40 } };
  else {
    ring = { x: 540, y: 1010, r: TR.ring.r };
    const fx = 300 + pr() * 480, fy = 560 + pr() * 120;
    def = { pen: home, closedPen: true, goal: ring, flock: { x: fx, y: fy }, dog: { x: fx + (fx < 540 ? -150 : 150), y: fy + 60 } };
    refs.sort((a, b) => (b.limp ? 1 : 0) - (a.limp ? 1 : 0)); // 아픈 양이 0번 (가려내기 셈을 그대로 씀)
    if (!refs[0].limp) { refs[0].limp = true; save.day.limpId = refs[0].id; }
  }
  def.obstacles = 3; def.par = 60; def.seed = dn * 3 + (kind === 'morning' ? 1 : kind === 'evening' ? 2 : 3);
  G.herdKind = kind; G.limpRing = ring; G.shedHold = 0;
  setupField(def, 0, refs);
  G.touched = true;
}
function herdTitle() { return G.herdKind === 'morning' ? LG('🌾 아침 풀밭', '🌾 Morning') : G.herdKind === 'evening' ? LG('🌙 해 질녘', '🌙 Dusk') : LG('🤕 아픈 양', '🤕 Sore foot'); }
function herdHint() { return G.herdKind === 'morning' ? LG('양들을 오늘의 풀밭 우리로!', 'Take the flock to today\'s pasture!') : G.herdKind === 'evening' ? LG('해가 져요. 모두 집 우리로!', 'Sunset! Bring everyone home.') : LG('절뚝이는 양(!)만 동그라미로 떼어 와요', 'Bring only the limping sheep (!) to the ring'); }
function herdReward() {
  const d = save.day, k = G.herdKind; let m;
  if (k === 'morning') {
    if (!d.morning) { d.morning = true; save.coins += 3; save.trialOpen = true;
      for (const sh of save.flock) sh.clean = Math.max(0, Math.round(sh.clean - 18 - Math.random() * 18)); // 풀밭에서 놀면 털에 풀·흙
      m = LG('양들이 풀을 냠냠! 털에 풀이 묻었어요.  💰+3', 'Yum, fresh grass! Their wool got grassy.  💰+3'); }
    else m = LG('양들이 또 풀을 먹으러 왔어요.', 'Back for more grass!');
  } else {
    if (!d.evening) { d.evening = true; save.coins += 3; save.doneDays = (save.doneDays || 0) + 1; m = LG('모두 집에 왔어요. 잘 자, 양들아!  💰+3', 'Everyone is home. Good night!  💰+3'); }
    else m = LG('모두 집에 있어요.', 'Everyone is home.');
  }
  G.herdMsg = m; writeSave();
}
function updateLimp(dt) {
  const S = G.sheep, b = S[0], rg = G.limpRing;
  if (G.state === 'limpDone') { if (G.stateT > 1.3) startCare('heal', [b.ref]); return; }
  if (G.state !== 'play') return;
  let mo = 1e9; for (let i = 1; i < S.length; i++) mo = Math.min(mo, Math.hypot(S[i].x - b.x, S[i].y - b.y));
  // 형 1/1 「양 한 마리 떼는 건 원래 이렇게 어려워?」 → 마당 아픈 양 찾기만 쉽게 (대회 가려내기는 그대로)
  const inR = Math.hypot(b.x - rg.x, b.y - rg.y) < rg.r;
  if (inR) for (let i = 1; i < S.length; i++) { const o = S[i], dx = o.x - rg.x, dy = o.y - rg.y, l = Math.hypot(dx, dy) || 1; // 아픈 양이 동그라미에 들면 다른 양은 살살 비켜 줌
    if (l < rg.r + 40) { o.vx += dx / l * 90 * dt; o.vy += dy / l * 90 * dt; } }
  if (inR && mo > 45) G.shedHold += dt; else G.shedHold = Math.max(0, G.shedHold - dt * 0.8);
  if (G.shedHold >= 0.8) { G.state = 'limpDone'; G.stateT = 0; sfx.win(); burst(b.x, b.y - 20, 30, 80); addText(b.x, b.y - 50, LG('찾았다!', 'Got it!')); }
}
function drawLimpMarks(cx, cy) {
  const rg = G.limpRing, h = ringCv.lw >> 1; smoothDraw(ringCv, 0, 0, ringCv.width, ringCv.height, rg.x - h - cx, rg.y - h - cy, ringCv.lw, ringCv.lh);
  if (G.shedHold > 0) { const b = G.sheep[0], x = Math.round(b.x) - cx - 16, y = Math.round(b.y) - cy - 58, w = Math.round(32 * Math.min(1, G.shedHold / 0.8));
    softBar(x, y, 32, 4, w / 32, '#fff'); }
}

// ---- 앞마당 (360×780 한 화면) ----
const YD = { pen: { L: 190, T: 290 }, bowl: { x: 136, y: 370 }, trough: { x: 166, y: 424 }, house: { x: 58, y: 120 }, dogh: { x: 12, y: 330 } };
let groundYard = null;
function buildYard() {
  groundYard = document.createElement('canvas'); groundYard.width = VW; groundYard.height = VH;
  const g = groundYard.getContext('2d'), r = mulberry(1230), TX = 12, TY = 25;
  const isD = (x, y) => x >= 2 && x <= 3 && y >= 7 && y <= 17; // 집 앞 흙길
  for (let y = 0; y < TY; y++) for (let x = 0; x < TX; x++) {
    let name;
    if (isD(x, y)) { const n = !isD(x, y - 1), s = !isD(x, y + 1), w = !isD(x - 1, y), e = !isD(x + 1, y);
      name = n && w ? '가장자리_북서' : n && e ? '가장자리_북동' : s && w ? '가장자리_남서' : s && e ? '가장자리_남동' : n ? '가장자리_북' : s ? '가장자리_남' : w ? '가장자리_서' : e ? '가장자리_동' : '흙'; }
    else { const v = r(); name = v < 0.45 ? '풀A' : v < 0.8 ? '풀B' : '풀C'; }
    g.drawImage(IMG[name], x * 32, y * 32);
  }
}
// ---- 하루 끝 · 밤 (형 12/31 「밤에 뭐해야 할지 모름」) ----
function dayDone() { return !!(save.day && save.day.evening); }       // 저녁에 데려오면 오늘 할 일 끝
function nightHour() { const h = hourNow(); return h >= 20 || h < 5; } // 진짜 밤 (막지 않고 어둡게만)
function restTime() { return dayDone() && hourNow() >= 18; } // 형 1/1 「낮 시간 길게」: 할 일 끝나도 18시 전엔 낮 그대로
function nightTint() { return restTime() || nightHour(); }
function nextTodo() { const d = save.day; return !d.morning ? 0 : !d.care ? 1 : !d.evening ? 2 : -1; }
const DOGH_SPOT = { x: YD.dogh.x + 26, y: YD.dogh.y + 68 }; // 개집 바로 앞
function drawNight() { // 밤빛: 푸르게 어둡게 + 별 몇 개 반짝 (모양으로도 밤인 걸 앎)
  ctx.fillStyle = 'rgba(16,22,68,0.48)'; ctx.fillRect(0, 0, VW, VH);
  const r = mulberry(99); for (let i = 0; i < 14; i++) { const x = Math.floor(r() * VW), y = 110 + Math.floor(r() * 460), on = Math.floor(G.time * 1.5 + i * 0.7) % 3 !== 0;
    if (on) softDot(x + 1, y + 1, 1.2, 'rgba(255,250,210,0.75)'); }
}
function pulseBox(x, y, w, h) { // 다음 할 일: 둥근 테두리가 숨 쉬듯 커졌다 작아짐 (색이 아니라 모양)
  const k = 1 + (Math.sin(G.time * 6) + 1) * 1.5, r = Math.min(16, h / 2 + k + 2);
  ctx.save(); ctx.lineWidth = 3.5; ctx.strokeStyle = '#fff'; rrPath(x - k - 2, y - k - 2, w + 2 * k + 4, h + 2 * k + 4, r); ctx.stroke();
  ctx.lineWidth = 2; ctx.strokeStyle = '#5a3a1e'; rrPath(x - k + 0.5, y - k + 0.5, w + 2 * k - 1, h + 2 * k - 1, r - 2); ctx.stroke(); ctx.restore();
}
function soundBtn(x, y) { uiBtn(x, y, 40, 34, SOUND_ON ? '🔊' : '🔇', '', () => { setSound(!SOUND_ON); if (SOUND_ON) { audioOn(); sfx.click(); } }, { name: SOUND_ON ? 'sound-on' : 'sound-off', col: '#fff8e8' }); }
function drawNightCard() {
  const d = save.dog, tb = save.trialDay && save.trialDay.date === today() ? save.trialDay.best : 0, grown = d.days + 1 >= PUPPY_DAYS && d.days < PUPPY_DAYS;
  const X = 20, Y = 116, W = VW - 40, H = 470;
  box(X, Y, W, H, '#fff8e8');
  const zz = restTime() || nightHour();
  ltxt(zz ? LG('오늘 할 일 끝! 🌙', 'Today\'s jobs done! 🌙') : LG('오늘 할 일 끝! ☀️', 'Today\'s jobs done! ☀️'), VW / 2, Y + 16, 20, '#3a2a1e', 'center');
  ltxt(zz ? LG('양들이 잠들었어요.', 'The sheep are asleep.') : LG('아직 낮이에요. 더 놀아도 돼요!', 'Still daytime. Keep playing!'), VW / 2, Y + 46, 14, '#3a2a1e', 'center');
  ltxt(LG('내일 아침에 털이 자라 있을 거예요', 'Their wool will grow by morning'), VW / 2, Y + 66, 14, '#3a2a1e', 'center');
  ctx.fillStyle = '#e8dcc4'; ctx.fillRect(X + 14, Y + 92, W - 28, 76);
  ltxt(LG('내일은', 'Tomorrow'), X + 24, Y + 98, 12, '#6b5040');
  ltxt(LG('🧶 털이 자라요 · 새 풀밭 · 새 대회', '🧶 Wool grows · new pasture · new trial'), X + 24, Y + 116, 13, '#3a2a1e');
  ltxt(LG('🐶 ' + dogName() + ' 함께 ' + (d.days + 1) + '일째' + (grown ? ' (어른 개가 돼요!)' : ''), '🐶 ' + dogName() + ': day ' + (d.days + 1) + (grown ? ' (all grown up!)' : '')), X + 24, Y + 134, 13, '#3a2a1e');
  ltxt(LG('🏆 오늘 대회 최고: ', '🏆 Today\'s best: ') + (tb ? tb + LG('점', ' pts') : LG('아직 안 했어요', 'not yet')), X + 24, Y + 152, 13, '#3a2a1e');
  ltxt(LG('아직 더 놀 수 있어요 👇', 'Still more to do 👇'), VW / 2, Y + 180, 14, '#b0452a', 'center');
  const rows = [];
  if (!save.day.care) rows.push(['⭐', LG('오늘 돌보기: ', 'Today: ') + careLabel(save.day.kind), () => { G.panel = 'care'; }]);
  if (save.trialOpen) rows.push(['🏆', LG('대회 또 하기', 'Trial again'), () => { G.panel = ''; startTrial(); }]);
  rows.push(['🎀', LG('양 꾸미기', 'Dress up sheep'), () => startCare('shop')]);
  rows.push(['✋', LG(dogName() + ' 쓰담쓰담', 'Pet ' + dogName()), () => startCare('pet')]);
  const bh = rows.length > 3 ? 44 : 52;
  rows.forEach((r, i) => { const by = Y + 204 + i * (bh + 6); uiBtn(X + 20, by, W - 40, bh, r[0], r[1], r[2], { small: true }); if (i === 0) pulseBox(X + 20, by, W - 40, bh + 3); });
  uiBtn(VW / 2 - 60, Y + H - 52, 120, 40, '', LG('좋아', 'OK'), () => { G.panel = ''; }, { col: '#e8dcc4' });
}
function toYard(msg) {
  dailyUpdate();
  save.onboarded = true; if (save.name && !save.dog.name) save.dog.name = save.name;
  writeSave(); hideButtons(); nameBox.style.display = 'none'; input.down = false;
  G.mode = 'yard'; G.state = 'yard'; G.herdKind = ''; G.panel = ''; G.setSub = null; G.stateT = 0; G.round = 0;
  WW = VW; WH = VH; groundCv = groundYard; G.cam.x = 0; G.cam.y = 0;
  G.props.length = 0; G.flats.length = 0; G.obst.length = 0;
  for (const o of G.texts) o.on = false; for (const p of G.parts) p.on = false;
  makePen(YD.pen.L, YD.pen.T, 5, 2, true); G.walls.push(G.gateWall); penProps(G.pen);
  const P = G.pen;
  G.props.push({ kind: 'spr', img: '대회장/우리입구', sx: 64, sy: 0, w: 64, h: 40, x: P.gx0, y: P.B - 16, sortY: P.B + 19, flip: false });
  sprProp('마당/나무_침엽', 64, 96, 4, 52, 146); G.obst.push({ x: 36, y: 142, r: 8 });
  sprProp('마당/나무_활엽', 64, 96, 284, 66, 160); G.obst.push({ x: 316, y: 156, r: 8 });
  // 형 12/31 「강아지 집이랑 진짜 집은 전보다 못한 기분」 → 옛 게임 그림으로: 사람 집 = 옛 마당(yard.png) 오두막을 오려 낮빛으로 (63×54, ×2)
  //  강아지 집 = 옛 제미나이 집 64×64 (산 집이 있으면 그 집, 없으면 나무 집). 문이 마당 가운데(오른쪽)를 보게 옛 게임처럼 뒤집음
  sprProp('마당/옛집', 63, 54, YD.house.x, YD.house.y, YD.house.y + 104, { s: 2 }); G.walls.push({ x: YD.house.x + 8, y: YD.house.y + 52, w: 116, h: 54 });
  { const h = doghouse(); sprProp('개집/' + h.img, 64, 64, YD.dogh.x - 8, YD.dogh.y + 40 - 64, YD.dogh.y + 38, { flip: h.flip }); } G.obst.push({ x: YD.dogh.x + 24, y: YD.dogh.y + 30, r: 18 });
  G.bowl = sprProp('마당/밥그릇', 24, 16, YD.bowl.x, YD.bowl.y, YD.bowl.y + 14);
  sprProp('마당/물통', 24, 16, YD.trough.x, YD.trough.y, YD.trough.y + 14, { sx: 24 });
  sprProp('마당/나무_큰활엽', 96, 140, 262, 440, 578); G.obst.push({ x: 310, y: 574, r: 12 });
  const fr = mulberry(77);
  for (let i = 0; i < 16; i++) { const x = 10 + fr() * 340, y = 260 + fr() * 330; if (x > 56 && x < 134) continue; if (x > 180 && y < 420) continue; G.flats.push({ kind: ['꽃_데이지', '꽃_튤립', '풀무더기'][i % 3], x: Math.round(x), y: Math.round(y) }); }
  // 양: 아침에 나갔고 저녁에 아직 안 왔으면 우리가 빔
  const out = save.day.morning && !save.day.evening;
  G.sheep.length = 0;
  if (!out) save.flock.forEach((ref, i) => G.sheep.push({ x: P.L + 24 + (i % 3) * 50 + fr() * 10, y: P.T + (save.flock.length > 6 ? 30 : 34) + Math.floor(i / 3) * (save.flock.length > 6 ? 24 : 34), vx: 0, vy: 0, fear: 0, fearN: 0, face: fr() < 0.5 ? 1 : -1,
    anim: fr() * 5, wa: fr() * 6.28, graze: fr() * 3, penned: true, hop: 0, scaredT: 0, act: 'idle', ref, limp: ref.limp }));
  G.penned = G.sheep.length;
  G.sleepy = restTime();
  G.dog = { x: G.sleepy ? DOGH_SPOT.x : 120, y: G.sleepy ? DOGH_SPOT.y : 470, vx: 0, vy: 0, face: -1, mode: 'idle', anim: 0, idleT: G.sleepy ? 2 : 0, barkT: 0, barkCd: 0, yawned: false, speed: 0 };
  G.ai = { t: 1.5, tx: null, ty: null, feed: 0, eatT: 0, zT: 0 };
  spawnPals();
  if (G.sleepy) for (const s of G.sheep) { s.act = 'sleep'; s.anim = fr() * 2; }
  if (dayDone() && !save.day.nightSeen) { save.day.nightSeen = true; writeSave(); G.panel = 'night'; G.nightT = 0; }
  if (msg) say(msg, 3.5);
  else if (!G.sleepy && nightHour()) say(LG('밤이에요 🌙 그래도 양몰이 할 수 있어요!', 'It\'s night 🌙 You can still play!'), 3.5);
  else if (G.newDay) { G.newDay = false; say(LG('새 아침이에요! 양털이 자랐어요.', 'New morning! The wool grew.'), 3.5); }
  else if (hungerNow() < 30) say(LG(dogName() + '이(가) 배고파요!', dogName() + ' is hungry!'), 3);
  yardEnter(); yardPopups(); // yard2.js · meta.js (port2)
}
function updateYard(dt) {
  const a = G.ai, d = G.dog; a.t -= dt; d.bob = 0;
  if (G.sleepy) { a.zT -= dt; G.nightT = (G.nightT || 0) + dt;
    if (a.zT <= 0) { a.zT = 0.9; const sl = G.sheep[Math.floor(Math.random() * G.sheep.length)]; if (sl) addText(sl.x + 8, sl.y - 34, 'z');
      if (d.mode === 'sit' && a.feed === 0) addText(d.x + 12, d.y - 52, 'Zz'); } }
  if (a.feed === 1) { a.tx = YD.bowl.x + 36; a.ty = YD.bowl.y + 16; a.run = true;
    if (Math.hypot(d.x - a.tx, d.y - a.ty) < 8) { a.feed = 2; a.eatT = 0; a.tx = null; a.t = 1; } }
  else if (a.feed === 2) { d.face = 1; a.eatT += dt; d.bob = Math.floor(a.eatT * 6) % 2;
    if (a.eatT % 0.5 < dt) addText(d.x - 20, d.y - 40, LG('냠', 'nom'));
    if (a.eatT > 2.2) { a.feed = 0; G.bowl.sx = 0; save.dog.hunger = 100; save.dog.fedAt = Date.now(); save.dog.mood = Math.min(100, save.dog.mood + 10); dogPlay().feed++; save.dog.feeds = (save.dog.feeds || 0) + 1; bondGive(save.dog, 3); onFed(save.dog); writeSave(); hearts(d.x, d.y - 40, 5); say(LG('배불러요! 고마워요.', 'So full! Thank you.')); } }
  else if (G.sleepy) { // 밤: 개집 앞으로 가서 앉아 졸음
    if (Math.hypot(d.x - DOGH_SPOT.x, d.y - DOGH_SPOT.y) > 6) { if (a.tx == null && a.t <= 0) { a.tx = DOGH_SPOT.x; a.ty = DOGH_SPOT.y; a.run = false; a.t = 3; } }
    else { a.tx = null; d.face = -1; }
  }
  else if (a.t <= 0 && a.tx == null && !G.dog.hidden && !(G.dogW && (G.dogW.ball || G.dogW.toHouse || G.dogW.callTo))) wander(G.dogW); // yard2.js: 성격 걸음
  updateYard2(dt);
}
function yardTap(x, y) {
  if (G.pop) return;
  if (G.panel) { G.panel = ''; return; }
  if (palTap(x, y)) return;
  if (x >= YD.dogh.x - 8 && x < YD.dogh.x + 56 && y >= YD.dogh.y - 24 && y < YD.dogh.y + 40 && Math.hypot(x - G.dog.x, y - (G.dog.y - 18)) > 30) { sfx.click(); G.panel = 'house'; return; } // 개집 → 집 안 / 집 가게
  const d = G.dog; if (!d.hidden && Math.hypot(x - d.x, y - (d.y - 18)) < 34) { hearts(d.x, d.y - 40, 3); sfx.bark(); d.barkT = 0.45; save.dog.mood = Math.min(100, save.dog.mood + 1); }
  for (const s of G.sheep) if (Math.hypot(x - s.x, y - (s.y - 14)) < 18) { s.hop = 0.45; sfx.baa(); addText(s.x, s.y - 40, s.ref.name); }
}
function drawYardHUD() {
  const day = save.day, dog = save.dog;
  // 위 띠: 이름 · 함께한 날 · 배 · 코인 · 털
  rrFill(4, 4, VW - 8, 36, 12, 'rgba(30,22,16,0.62)');
  txt(dogName(), 12, 7, 14, '#fff');
  ctx.font = 'bold 14px -apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif'; const nw = Math.ceil(ctx.measureText(dogName()).width);
  txt(LG(' · 함께 ' + dog.days + '일째', ' · day ' + dog.days), 12 + nw, 9, 11, '#e8f0d8');
  if (typeof tamaStrip === 'function') tamaStrip(12, 22); else { // tama.js: 🍖 배 · 🎾 놀이 · 🛁 깨끗 · 💤 기운 한 줄 (옛 배 점 다섯은 그 안의 🍖 로 합침 · 없으면 옛 점)
  const hu = hungerNow(); txt(LG('배', 'Food'), 12, 24, 10, '#fff');
  for (let i = 0; i < 5; i++) { const x = 40 + i * 11, on = hu > i * 20 + 5; ctx.fillStyle = '#2a1e16'; ctx.beginPath(); ctx.arc(x + 4.5, 29.5, 4.5, 0, 7); ctx.fill(); ctx.fillStyle = on ? '#ffd76a' : 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.arc(x + 4.5, 29.5, 3.4, 0, 7); ctx.fill(); if (!on) { ctx.fillStyle = '#2a1e16'; ctx.beginPath(); ctx.arc(x + 4.5, 29.5, 1.3, 0, 7); ctx.fill(); } } } // 빈 칸 = 가운데 점 (모양)
  txt('💰 ' + save.coins + '  🦴 ' + (save.bones || 0), VW - 12, 7, 13, '#ffe680', 'right'); txt('🧶 ' + save.wool, VW - 12, 23, 12, '#fff', 'right');
  // 오늘 할 일 3개 (✓ 모양으로)
  const items = [[LG('아침 풀밭', 'Morning'), day.morning], [LG('낮 ', 'Day: ') + careLabel(day.kind), day.care], [LG('저녁 우리', 'Evening'), day.evening]];
  items.forEach(([s, ok], i) => { const x = 4 + i * 118, y = 44;
    rrFill(x, y, 114, 24, 12, ok ? 'rgba(255,248,232,0.94)' : 'rgba(30,22,16,0.55)');
    rrFill(x + 5, y + 5, 14, 14, 4, '#5a3a1e'); rrFill(x + 6.5, y + 6.5, 11, 11, 3, '#fff');
    if (ok) drawCheck(x + 4, y + 5, 16, 12);
    ltxt(s, x + 24, y + 6, 12, ok ? '#3a2a1e' : '#fff'); });
  const nx = nextTodo();
  if (nx >= 0 && !G.panel) { pulseBox(4 + nx * 118, 44, 114, 24); if (!G.sleepy && Math.floor(G.time * 3) % 2 === 0) ltxt('👆', 4 + nx * 118 + 92, 70, 14, '#000'); }
  if (dayDone()) uiBtn(64, 76, 232, 34, G.sleepy ? '🌙' : '☀️', LG('오늘 끝! 이제 뭐 할까?', 'Day done! What now?'), () => { G.panel = 'night'; }, { small: true, col: '#fff8e8' });
  soundBtn(VW - 46, 76); uiBtn(VW - 92, 76, 40, 34, '⚙', '', () => openScr('settings'), { name: 'settings', col: '#fff8e8' });
  // 아픈 양 하루: 우리 위에 알림 / 양이 나가 있으면 표지
  const out = day.morning && !day.evening;
  if (out) txt(LG('🌾 풀밭에 나가 있어요', '🌾 Out in the pasture'), G.pen.L + 80, G.pen.T + 38, 12, '#fff', 'center');
  if (hungerNow() < 30 && G.ai.feed === 0 && Math.floor(G.time * 2) % 2 === 0) txt('🍖?', Math.round(G.dog.x), Math.round(G.dog.y) - 66, 14, '#fff', 'center');
  if (G.msgT > 0) { ctx.font = 'bold 13px sans-serif'; const mw = Math.min(VW - 20, ctx.measureText(G.msg).width + 24); rrFill((VW - mw) / 2, 524, mw, 28, 14, 'rgba(30,22,16,0.7)'); txt(G.msg, VW / 2, 530, 13, '#fff', 'center'); }
  // 큰 단추 4개
  ctx.fillStyle = 'rgba(30,22,16,0.35)'; ctx.fillRect(0, 604, VW, VH - 604);
  if (!day.morning) uiBtn(10, 612, 166, 76, '🌾', LG('풀밭으로', 'To pasture'), () => startHerd('morning'), { sub: LG('아침', 'Morning') });
  else if (!day.evening) uiBtn(10, 612, 166, 76, '🌙', LG('데려오기', 'Bring home'), () => startHerd('evening'), { sub: LG('해 질녘', 'Dusk') });
  else uiBtn(10, 612, 166, 76, '🌾', LG('또 몰기', 'Herd again'), () => startHerd('morning'), { sub: LG('오늘 끝! ✓', 'Day done ✓') });
  uiBtn(184, 612, 166, 76, '🐑', LG('양 돌보기', 'Sheep care'), () => { G.panel = 'care'; }, { sub: LG('오늘: ', 'Today: ') + careLabel(day.kind) + (day.care ? ' ✓' : '') });
  const tb = save.trialDay && save.trialDay.date === today() ? save.trialDay.best : 0;
  uiBtn(10, 696, 166, 76, save.trialOpen ? '🏆' : '🔒', LG('대회', 'Trial'), () => { audioOn(); startTrial(); },
    { sub: save.trialOpen ? LG('오늘 최고 ', 'Best today ') + tb : LG('아침 풀밭 뒤에', 'After morning'), off: !save.trialOpen, offFn: () => say(LG('아침 풀밭을 다녀오면 열려요!', 'Opens after the morning herd!')) });
  uiBtn(184, 696, 166, 76, '🐶', dogName(), () => { G.panel = 'dog'; }, { sub: LG('밥·쓰담·터그', 'Feed·Pet·Tug') });
  if (nx >= 0 && !G.panel) { if (nx === 1) pulseBox(184, 612, 166, 79); else pulseBox(10, 612, 166, 79); } // 다음 할 일 단추도
  if (!G.panel && !G.pop) drawYardExtras(); // yard2.js (port2): 마당 놀이 단추·현수막·공·응가…
  if (G.panel) drawPanel();
  drawPop(); // meta.js (port2): 출석·오프라인·미션·첫 뽑기
}
function drawPanel() {
  ctx.fillStyle = 'rgba(15,12,10,0.55)'; ctx.fillRect(0, 0, VW, VH);
  G.ui.length = 0; // 창이 떠 있으면 뒤 단추는 안 눌림
  if (G.panel === 'night') { drawNightCard(); return; }
  const rows = [];
  if (G.panel === 'care') {
    const k = save.day.kind, long = save.flock.filter(s => s.wool >= LONG).length;
    const todayFn = k === 'limp' ? () => { const sh = save.flock.find(s => s.limp); if (sh) startHerd('limp'); else say(LG('모두 건강해요!', 'Everyone is healthy!')); } : () => startCare(k);
    rows.push(['⭐', LG('오늘: ', 'Today: ') + careLabel(k) + (save.day.care ? ' ✓' : ''), todayFn, k === 'limp' ? LG('절뚝이는 양을 찾아요', 'Find the limping sheep') : k === 'brush' ? LG('흙 묻은 털을 솔로 쓱쓱', 'Brush off the dirt') : LG('긴 털을 쓱쓱 깎아요', 'Rub off the long wool')]);
    if (k !== 'shear') rows.push(['✂️', careLabel('shear'), () => startCare('shear'), long ? LG('털 긴 양 ' + long + '마리', long + ' woolly sheep') : LG('아직 털이 짧아요', 'Wool is still short'), !long]);
    if (k !== 'brush') rows.push(['✨', careLabel('brush'), () => startCare('brush'), LG('뽀송할수록 털이 더 나와요', 'Clean wool = more wool')]);
    rows.push(['🎀', LG('꾸미기', 'Dress up'), () => startCare('shop'), LG('🧶나 💰로 사요', 'Buy with 🧶 or 💰')]);
  } else if (G.panel === 'house') {
    rows.push(...houseMenuRows());
  } else {
    rows.push(['🍖', LG('밥 주기', 'Feed'), () => { G.panel = ''; if (hungerNow() > 90) { say(LG('아직 배불러요!', 'Still full!')); return; } G.bowl.sx = 24; G.ai.feed = 1; }, LG('밥그릇을 채워요', 'Fill the bowl')]);
    rows.push(['✋', LG('쓰다듬기', 'Pet'), () => startCare('pet'), LG('살살 문질러요', 'Rub gently')]);
    rows.push(['💪', LG('터그 놀이', 'Tug'), () => startTug(), tugHint()]);
    rows.push(['🐾', LG('개집 · 강아지 ' + save.dogs.length + '마리', 'Kennel · ' + save.dogs.length + ' dogs'), () => openScr('kennel'), LG('대표 고르기 · 마당에 내보내기', 'Pick leader · send to yard')]);
  }
  const H = 64, top = 250 - rows.length * 20;
  box(16, top - 44, VW - 32, rows.length * (H + 8) + 104, '#fff8e8');
  ltxt(G.panel === 'care' ? LG('양 돌보기', 'Sheep care') : G.panel === 'house' ? LG('🏠 강아지 집', '🏠 Dog house') : dogName(), VW / 2, top - 30, 18, '#3a2a1e', 'center');
  rows.forEach((r, i) => uiBtn(28, top + i * (H + 8), VW - 56, H, r[0], r[1], r[2], { sub: r[3], off: r[4], offFn: () => say(r[3]) }));
  uiBtn(VW / 2 - 60, top + rows.length * (H + 8) + 6, 120, 40, '', LG('닫기', 'Close'), () => { G.panel = ''; }, { col: '#e8dcc4' });
}

// ---- 가까이 보기: 빗질 · 털 깎기 · 아픈 양 쓰다듬기 · 강아지 쓰다듬기 · 꾸미기 ----
const CU = { x: 132, y: 196, k: 3 }; // 양 32px × 3 (정수 배율)
function careDog() { return (G.care && G.care.pdog) || save.dog; }
function startCare(kind, list, pdog) {
  G.panel = '';
  if (!list) {
    if (kind === 'shear') list = save.flock.filter(s => s.wool >= LONG).sort((a, b) => b.wool - a.wool);
    else if (kind === 'brush') list = save.flock.slice().sort((a, b) => a.clean - b.clean);
    else list = save.flock.slice();
  }
  if (kind === 'shear' && !list.length) { say(LG('아직 털이 짧아요. 내일 또 자라요!', 'Wool is short. It grows tomorrow!')); return; }
  G.mode = 'care'; G.state = 'care'; G.stateT = 0; input.down = false; hideButtons();
  for (const o of G.texts) o.on = false; for (const p of G.parts) p.on = false;
  G.care = { kind, list, idx: 0, prog: 0, done: false, acc: 0, removed: 0, gain: 0, hop: 0, pdog: pdog || null, t0: G.time };
}
function careRef() { const c = G.care; return c.list[c.idx]; }
function careNext(dir) { const c = G.care; c.idx = (c.idx + dir + c.list.length) % c.list.length; c.prog = 0; c.done = false; c.acc = 0; c.removed = 0; c.gain = 0; }
function careRect() { const c = G.care; if (c.kind === 'pet') { return [84, 100, 192, 200]; } return [CU.x - 8, CU.y - 4, 112, 104]; }
function closeRub(x0, y0, x1, y1) {
  if (G.mode === 'tug') { G.tug.pull += Math.min(80, Math.hypot(x1 - x0, y1 - y0)); return; } // 형 12/31 「터그 어려움」→ 어느 쪽으로 문질러도 당김
  const c = G.care; if (!c || c.done || c.kind === 'shop') return;
  const [rx, ry, rw, rh] = careRect(); if (x1 < rx || x1 > rx + rw || y1 < ry || y1 > ry + rh) return;
  const dist = Math.min(60, Math.hypot(x1 - x0, y1 - y0)); c.acc += dist;
  const ref = c.kind === 'pet' ? null : careRef();
  if (c.kind === 'brush') {
    ref.clean = Math.min(100, ref.clean + dist * 0.13);
    if (c.acc > 22) { c.acc = 0; sparkle(x1, y1, 2); sfx.brush(); }
    if (ref.clean >= 100) { c.done = true; ref.mood = Math.min(100, ref.mood + 10); sfx.win(); sparkle(180, 240, 24); c.hop = 0.45;
      if (save.day.kind === 'brush') save.day.care = true; writeSave(); }
  } else if (c.kind === 'shear') {
    const before = ref.wool; ref.wool = Math.max(8, ref.wool - dist * 0.11); c.removed += before - ref.wool;
    if (c.acc > 26) { c.acc = 0; spawn(x1, y1 - 6, (Math.random() - 0.5) * 120, -90 - Math.random() * 60, 1.2, { img: IMG[(typeof HD !== 'undefined' && HD.ok) ? 'hd/꾸미기/털뭉치' : '양/털뭉치'], k: (typeof HD !== 'undefined' && HD.ok) ? 0.22 : 2, g: 260 }); sfx.fluff(); }
    if (ref.wool <= 12) { c.done = true; ref.wool = 8; c.gain = Math.max(1, Math.round(c.removed / 12 * (0.5 + ref.clean / 100))); // 뽀송할수록 털 더
      save.wool += c.gain; sfx.win(); burst(180, 230, 20, 70); c.hop = 0.45; addText(180, 188, LG('가벼워졌어요!', 'So light!')); if (save.day.kind === 'shear') save.day.care = true; writeSave(); }
  } else if (c.kind === 'heal' || c.kind === 'pet') {
    c.prog = Math.min(100, c.prog + dist * 0.15);
    if (c.acc > 30) { c.acc = 0; hearts(x1, y1 - 10, 1); }
    if (c.prog >= 100) { c.done = true; sfx.win(); hearts(180, 220, 8); c.hop = 0.45;
      if (c.kind === 'heal') { ref.limp = false; ref.mood = Math.min(100, ref.mood + 15); if (save.day.kind === 'limp') save.day.care = true; }
      else { const cd = careDog(); cd.mood = Math.min(100, cd.mood + 15); const pp = playOf(cd); pp.pet++; recAdd('쓰담'); dogPlayed(cd, pp.pet <= 5 ? 1 : 0); bondGive(cd, 2); }
      writeSave(); }
  }
}
function updateCloseup(dt) {
  if (G.mode === 'tug') { updateTug(dt); return; }
  const c = G.care; c.hop = Math.max(0, c.hop - dt);
}
// 양 이름 짓기 — 이름은 이 기기 저장(save.flock[].name)에만. 서버·위젯 링크로 안 나감 (시험/naming.js)
const SHEEP_NAME_MAX = 8;
function sheepRename(ref) {
  askText(LG('이 양의 이름은?', 'Name this sheep'), ref.name, SHEEP_NAME_MAX, v => {
    v = Array.from(String(v || '').trim()).slice(0, SHEEP_NAME_MAX).join('').trim(); if (!v) return; // 비우면 옛 이름 그대로
    ref.name = v; writeSave(); if (G.care) G.care.hop = 0.45; });
}
function careTitle() {
  const c = G.care, n = c.kind === 'pet' ? (careDog() === save.dog ? dogName() : dogLabel(careDog())) : careRef().name;
  return n + ' · ' + ({ brush: LG('빗질', 'Brushing'), shear: LG('털 깎기', 'Shearing'), heal: LG('발 살피기', 'Sore foot'), pet: LG('쓰다듬기', 'Petting'), shop: LG('꾸미기', 'Dress up') })[c.kind];
}
function careHint() {
  const c = G.care;
  if (c.done) return ({ brush: LG('뽀송뽀송!', 'So fluffy!'), shear: LG('시원해요! 🧶+' + c.gain, 'Nice and cool! 🧶+' + c.gain), heal: LG('다 나았어요! 고마워요.', 'All better! Thank you.'), pet: LG('좋아해요!', 'Loves it!') })[c.kind];
  return ({ brush: LG('솔로 쓱쓱 문질러요', 'Rub with the brush'), shear: LG('털을 쓱쓱 문질러 깎아요', 'Rub to take off the wool'), heal: LG('살살 쓰다듬어 줘요', 'Pet gently'), pet: LG('살살 문질러요', 'Rub gently'), shop: LG('하나 골라 입혀 줘요', 'Pick something to wear') })[c.kind];
}
function renderCloseup() {
  ctx.imageSmoothingEnabled = true; ctx.drawImage(groundYard, 0, 0, VW, VH); ctx.imageSmoothingEnabled = false; ctx.fillStyle = 'rgba(20,16,12,0.55)'; ctx.fillRect(0, 0, VW, VH);
  if (G.mode === 'tug') { renderTug(); return; }
  const c = G.care;
  box(18, 96, VW - 36, 470, '#fff8e8');
  ltxt(careTitle(), VW / 2, 110, 18, '#3a2a1e', 'center');
  ltxt(careHint(), VW / 2, 136, 14, c.done ? '#b0452a' : '#6b5040', 'center');
  // 받침 (나무판)
  ctx.fillStyle = 'rgba(90,60,30,0.22)'; ctx.beginPath(); ctx.ellipse(180, 296, 76, 8, 0, 0, 7); ctx.fill(); // softui: 나무판 → 둥근 그림자
  const hop = c.hop > 0 ? Math.round(Math.sin((c.hop / 0.45) * Math.PI) * 12) : 0;
  if (c.kind === 'pet') {
    const cd = careDog(), face = cd.gift ? null : IMG['얼굴/' + cd.breed]; // port3: 선물 강아지는 제 몸 그림
    if (typeof HD !== 'undefined' && HD.ok && hdPetFace(cd, c, hop)) {} // hd.js: 매끈한 얼굴 (6견종 모두)
    else if (face) { // 옛 쓰담 창: 얼굴이 가까이 옴 (48칸 ×2→×3→×4, 0 보통 · 1 기쁨 · 2 눈 감음) — 털색도 같이
      const on = Math.min(1, (G.time - (c.t0 || 0)) / 0.28), k = on < 0.34 ? 2 : on < 0.67 ? 3 : 4, S = 48 * k, blink = ((G.time + cd.id.length * 0.7) % 3.4) < 0.16;
      const fr = c.done || input.down ? 1 : blink ? 2 : 0, breathe = Math.round(Math.sin(G.time * 2.2)) * 2;
      blit(coatSheet('얼굴/' + cd.breed, cd.coat | 0), fr * 48, 0, 48, 48, 180 - S / 2, 296 - S + 6 - hop + breathe, S, S, false);
    } else {
      const FS = dogFSOf(cd), S = FS * 3, f = Math.floor(G.time * 3) % 2, row = c.done ? DOG_ROWS.bark : input.down ? DOG_ROWS.sit : DOG_ROWS.idle;
      blit(dogImg(cd), f * FS, row[0] * FS, FS, FS, 180 - S / 2, 296 - S + 9 - hop, S, S, false);
    }
  } else {
    const ref = careRef(), f = Math.floor(G.time * 2) % 2;
    drawSheepSpr(ref, 0, f, CU.x, CU.y - hop, false, CU.k, false);
    if (ref.limp) drawBangAt(CU.x + 22, CU.y - 30 - hop);
    uiBtn(VW - 116, 154, 92, 40, '✏️', LG('이름', 'Name'), () => sheepRename(ref), { small: true, col: '#fff3d6', name: 'sheep-name' });
    if (c.list.length > 1 && c.kind !== 'heal') { uiBtn(30, 222, 46, 46, '◀', '', () => careNext(-1)); uiBtn(VW - 76, 222, 46, 46, '▶', '', () => careNext(1)); }
  }
  // 막대 (모양+숫자로)
  if (c.kind !== 'shop') {
    const ref = c.kind === 'pet' ? null : careRef();
    const v = c.kind === 'brush' ? ref.clean : c.kind === 'shear' ? 100 - ref.wool : c.prog;
    const lab = c.kind === 'brush' ? LG('뽀송', 'Clean') : c.kind === 'shear' ? LG('깎음', 'Shorn') : '♥';
    ltxt(lab, 40, 322, 13); rrFill(90, 320, 200, 18, 7, '#3a2a1e'); rrFill(93, 323, 194, 12, 4.5, '#fff');
    ctx.save(); rrPath(93, 323, 194, 12, 4.5); ctx.clip(); ctx.fillStyle = '#ffd76a'; ctx.fillRect(93, 323, Math.round(194 * Math.min(100, v) / 100), 12);
    for (let i = 1; i < 5; i++) { ctx.fillStyle = 'rgba(58,42,30,0.7)'; ctx.fillRect(93 + i * 39 - 0.5, 323, 1, 12); } ctx.restore();
    ltxt(Math.round(Math.min(100, v)) + '%', 300, 322, 13);
    if (ref) ltxt(LG('털 ', 'Wool ') + Math.round(ref.wool) + '  ·  ' + LG('뽀송 ', 'Clean ') + Math.round(ref.clean), VW / 2, 350, 12, '#6b5040', 'center');
  } else drawShop();
  ltxt('🧶 ' + save.wool + '    💰 ' + save.coins, VW / 2, 378, 14, '#3a2a1e', 'center');
  if (c.done && c.kind !== 'shop') {
    const more = c.kind === 'brush' ? c.list.some(s => s.clean < 92 && s !== careRef()) : c.kind === 'shear' ? c.list.some(s => s.wool >= LONG) : false;
    if (more) uiBtn(VW / 2 - 90, 470, 180, 52, '', LG('다음 양 ▶', 'Next sheep ▶'), () => { const L0 = c.list.length; for (let i = 1; i <= L0; i++) { const s = c.list[(c.idx + i) % L0]; if (c.kind === 'brush' ? s.clean < 92 : s.wool >= LONG) { c.idx = (c.idx + i) % L0; break; } } c.prog = 0; c.done = false; c.removed = 0; c.gain = 0; });
  }
  drawParts(0, 0);
  for (const o of G.texts) if (o.on) txt(o.s, Math.round(o.x), Math.round(o.y - o.t * 24), 16, '#ffe680', 'center');
  // 손에 든 도구 (손가락보다 조금 위)
  if (input.down && (c.kind === 'brush' || c.kind === 'shear')) { const im = IMG[c.kind === 'brush' ? '양/솔' : '양/빗']; if (!(typeof HD !== 'undefined' && HD.ok && hdTool(c.kind, input.sx, input.sy))) ctx.drawImage(im, 0, 0, 16, 16, Math.round(input.sx) - 16, Math.round(input.sy) - 44, 32, 32); }
  uiBtn(VW / 2 - 100, 600, 200, 56, '🏠', LG('마당으로', 'Back to yard'), () => toYard());
}
function drawShop() {
  const ref = careRef();
  DECOS.forEach((it, i) => {
    const x = 19 + i * 83, y = 396, w = 74, h = 116, owned = !!save.owned[it.id], on = ref.deco === it.id, lock = !owned && it.open && !isOpen(it.open);
    uiBtn(x, y, w, h, '', '', () => {
      if (on) { ref.deco = ''; writeSave(); return; }
      if (lock) { addText(x + 37, y - 10, '🔒 ' + openTxt(it.open).join(' ')); return; }
      if (!owned) {
        if (save.wool >= it.wool) save.wool -= it.wool; else if (save.coins >= it.coin) save.coins -= it.coin;
        else { addText(x + 37, y - 10, LG('🧶가 모자라요', 'Need more 🧶')); return; }
        save.owned[it.id] = true; sfx.coin();
      }
      ref.deco = it.id; sparkle(180, 220, 14); G.care.hop = 0.45; writeSave();
    }, { sel: on, col: on ? '#ffe9a8' : '#fff3d6', name: it.id + ' ' + it.ko });
    drawSheepSpr({ wool: 50, clean: 100, deco: it.id }, 0, 0, x + 5, y + 4, false, 2, false);
    ltxt(LANG === 'ko' ? it.ko : it.en, x + w / 2, y + 72, 12, '#3a2a1e', 'center');
    ltxt(on ? LG('입었어요 ✓', 'On ✓') : owned ? LG('입히기', 'Wear') : lock ? '🔒 ' + LG(it.open.탄 + '탄', 'St.' + it.open.탄) : '🧶' + it.wool + ' / 💰' + it.coin, x + w / 2, y + 92, 11, '#6b5040', 'center');
  });
}

// ---- 터그 놀이: 견종마다 당기는 힘·박자가 다름 ----
const TUG_STYLE = {
  보더콜리: ['고르게 당겨요. 박자를 맞춰요!', 'Steady pulls. Keep the rhythm!'],
  진도견: ['고집쟁이! 길게 버텨요. 쉴 때 당겨요!', 'Stubborn! Long holds - pull when it rests!'],
  코기: ['짧게 확확! 빨리빨리 당겨요', 'Short quick tugs!'],
  골든리트리버: ['느긋해요. 살살 당겨도 돼요', 'Relaxed - easy does it'],
  저먼셰퍼드: ['힘이 세요! 쉬지 말고 당겨요', 'Strong! Keep pulling!'],
  삽살개: ['장난꾸러기! 언제 당길지 몰라요', 'Playful - who knows when it pulls!'],
};
function tugDog() { return (G.tug && G.tug.ref) || save.dog; }
function tugHint() { const s = TUG_STYLE[tugDog().breed] || TUG_STYLE.보더콜리; return LG(s[0], s[1]); }
function startTug(ref) {
  G.panel = ''; G.mode = 'tug'; G.state = 'tug'; G.stateT = 0; input.down = false;
  for (const o of G.texts) o.on = false; for (const p of G.parts) p.on = false;
  G.tug = { p: 0.5, pf: 0, pull: 0, t: 0, st: 'play', endT: 0, segT: 0, segF: 0.5, dogF: 0, tapT: 0, rubbed: 0, sndT: 0, ref: ref || null };
}
function tugDogForce(b, t, g, dt) {
  switch (b) {
    case '진도견': return (t % 3.0) < 2.2 ? 0.78 : 0.12;                // 길게 버팀 → 잠깐 쉼
    case '코기': return (t % 0.6) < 0.18 ? 1.1 : 0.22;                   // 짧게 확확
    case '골든리트리버': return 0.28 + 0.1 * Math.sin(t * 1.3);           // 느긋
    case '저먼셰퍼드': return 0.62 + 0.12 * Math.sin(t * 1.9);            // 셈
    case '삽살개': g.segT -= dt; if (g.segT <= 0) { g.segT = 0.3 + Math.random() * 0.7; g.segF = Math.random() < 0.2 ? 0 : 0.1 + Math.random() * 0.9; } return g.segF; // 제멋대로
    default: return 0.45 + 0.2 * Math.sin(t * 2.6);                      // 보더: 고르게
  }
}
const TUG = { div: 330, cap: 1.15, tap: 0.38, k: 0.17 }; // 문지른 빠르기 330px/s = 힘 1 · 한 번 톡 = 힘 +0.38 · 줄 움직임 빠르기
function tugTap() { const g = G.tug; if (!g || g.st !== 'play') return; g.pf = Math.min(TUG.cap, g.pf + TUG.tap); g.tapT = 0.12; g.rubbed += 40; sfx.tug(); } // 막 두드려도 당겨짐
function updateTug(dt) {
  const g = G.tug; g.t += dt; g.tapT = Math.max(0, g.tapT - dt); g.sndT -= dt;
  g.rubbed += g.pull;
  const inst = g.pull / Math.max(dt, 1e-3) / TUG.div; g.pull = 0;
  const tgt = Math.min(TUG.cap, inst);
  g.pf += (tgt - g.pf) * (1 - Math.exp(-dt * (tgt > g.pf ? 6 : 2.5))); // 손 힘: 문지르면 바로 오르고, 멈추면 천천히 식음
  if (g.st === 'play' && inst > 0.5 && g.sndT <= 0) { g.sndT = 0.22; sfx.tug(); }
  if (g.st !== 'play') { g.endT += dt; if (g.st === 'lose' && g.endT > 1.6) { g.st = 'play'; g.p = 0.5; } return; }
  const td = tugDog(); g.dogF = tugDogForce(td.breed, g.t, g, dt) * (td.days < PUPPY_DAYS ? 0.6 : 0.75);
  g.p = Math.max(0, Math.min(1, g.p + (g.pf - g.dogF) * TUG.k * dt));
  if (g.p >= 1) { g.st = 'win'; g.endT = 0; sfx.win(); VIB([40, 30, 60]); hearts(110, 220, 8); const td = tugDog(), pl = playOf(td); td.tugWins = (td.tugWins || 0) + 1; td.mood = Math.min(100, td.mood + 10); NA(td, 'play', 25); NA(td, 'energy', -6); // tama
    g.coin = pl.tug < 2 ? 1 : 0; pl.tug++; save.coins += g.coin; dogPlayed(td); bondGive(td, 2); writeSave(); }
  else if (g.p <= 0) { g.st = 'lose'; g.endT = 0; sfx.lose(); }
}
function renderTug() {
  const g = G.tug, FS = dogFSOf(tugDog()), S = FS * 2, ry = 330;
  box(18, 96, VW - 36, 470, '#fff8e8');
  ltxt(LG('터그 놀이', 'Tug of war'), VW / 2, 110, 18, '#3a2a1e', 'center');
  ltxt(tugHint(), VW / 2, 136, 13, '#6b5040', 'center');
  const dx = Math.round(34 + g.p * 80), pulling = g.st === 'play' && g.dogF > 0.7;
  const row = g.st === 'win' ? DOG_ROWS.bark : g.st === 'lose' ? DOG_ROWS.run : pulling ? DOG_ROWS.walk : DOG_ROWS.idle;
  const f = Math.floor(G.time * (pulling ? 8 : 3)) % row[1], jit = pulling ? (Math.floor(G.time * 16) % 2) : 0;
  const dy = ry - S + 14 - (g.st === 'win' ? (Math.floor(G.time * 6) % 2) * 6 : 0);
  const hm = typeof hdTugDog === 'function' ? hdTugDog(tugDog(), g, dx - jit, ry, S) : null; // hd.js: 뼈를 문 그림 → 줄은 뼈 끝에서
  if (!hm) { ctx.fillStyle = 'rgba(20,40,25,0.25)'; ctx.beginPath(); ctx.ellipse(dx + S / 2, ry + 12, S / 2 - 10, 2.6, 0, 0, Math.PI * 2); ctx.fill(); blit(dogImg(tugDog()), f * FS, row[0] * FS, FS, FS, dx - jit, dy, S, S, true); }
  // 밧줄 (입에서 손까지)
  const mx = hm ? hm[0] : dx + S - 10 - jit, my = hm ? hm[1] : ry - Math.round(S * 0.42), hx = Math.round(244 + g.p * 56 + (g.tapT > 0 ? 6 : 0) + Math.min(4, g.pf * 4));
  if (g.st !== 'win' && hx > mx) { ctx.save(); ctx.beginPath(); // softfx: 매끈한 밧줄 (진한 테두리 + 꼬인 줄무늬)
    for (let x = mx; x <= hx; x += 2) { const t = (x - mx) / (hx - mx), y = my + (ry - 12 - my) * t + Math.sin(t * Math.PI) * 4 + 0.5; if (x === mx) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#2a1e16'; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = '#c9963f'; ctx.lineWidth = 3; ctx.stroke();
    ctx.setLineDash([3, 4]); ctx.lineDashOffset = -mx; ctx.lineCap = 'butt'; ctx.strokeStyle = '#e8c27a'; ctx.lineWidth = 2.4; ctx.stroke(); ctx.restore(); }
  drawHand(hx - 6, ry - 30, 3);
  // 힘 막대: 왼쪽 끝 = 강아지 이김, 오른쪽 끝 = 내가 이김
  const bx = 50, bw = 260, by = 400;
  rrFill(bx - 3, by - 3, bw + 6, 20, 10, '#3a2a1e'); rrFill(bx, by, bw, 14, 7, '#fff');
  ctx.fillStyle = '#3a2a1e'; ctx.fillRect(bx + (bw >> 1), by, 1, 14);
  const kx = bx + Math.round(g.p * bw); rrFill(kx - 6, by - 6, 12, 26, 6, '#2a1e16'); rrFill(kx - 4, by - 4, 8, 22, 4, '#ffd76a'); rrFill(kx - 2.5, by - 2, 2, 12, 1, 'rgba(255,255,255,0.55)'); // softfx: 둥근 손잡이
  ltxt('🐶', bx - 28, by - 2, 16, '#000'); ltxt('✋', bx + bw + 8, by - 2, 16, '#000');
  if (g.st === 'play') { // 누가 이기는 중인지: 화살표 모양 (색만 X)
    const win = g.pf > g.dogF + 0.05, lose = g.pf < g.dogF - 0.05, n = Math.floor(G.time * 6) % 3;
    if (win) for (let i = 0; i < 3; i++) ltxt('▶', kx + 10 + i * 12, by - 22, 12, i <= n ? '#3a2a1e' : '#c8b8a0');
    else if (lose) for (let i = 0; i < 3; i++) ltxt('◀', kx - 22 - i * 12, by - 22, 12, i <= n ? '#3a2a1e' : '#c8b8a0');
  }
  // 처음 2초(또는 아직 안 문질렀으면): 큰 손이 좌우로 쓱쓱
  if (g.st === 'play' && (g.t < 2.2 || (g.rubbed < 60 && g.t < 8))) {
    const k = Math.sin(G.time * 9), hx2 = Math.round(VW / 2 - 26 + k * 62), hy2 = 160; // lamb 판: 손을 조금 작게 → 글씨가 상자 안, 손과 안 겹침
    rrFill(38, 152, VW - 76, 98, 14, '#3a2a1e'); rrFill(41, 155, VW - 82, 92, 11.5, '#fffdf6');
    ltxt('◀', 50, hy2 + 16, 22, '#3a2a1e'); ltxt('▶', VW - 72, hy2 + 16, 22, '#3a2a1e');
    drawHand(hx2, hy2, 4);
    ltxt(LG('쓱쓱 문질러요! (톡톡 두드려도 돼요)', 'Rub fast! (or tap tap tap)'), VW / 2, 224, 13, '#b0452a', 'center');
  }
  const msg = g.st === 'win' ? LG('이겼다! 신나요!', 'You win! So fun!') + (g.coin ? '  💰+1' : '') : g.st === 'lose' ? LG('멍! 내가 이겼지~ 한 번 더!', 'Woof! I win~ again!') : LG('화면을 막 문질러서 당겨요!', 'Rub the screen fast to pull!');
  ltxt(msg, VW / 2, 436, 15, g.st === 'win' ? '#b0452a' : '#3a2a1e', 'center');
  if (g.st === 'win') uiBtn(VW / 2 - 90, 478, 180, 52, '💪', LG('한 번 더', 'Again'), () => startTug());
  drawParts(0, 0);
  uiBtn(VW / 2 - 100, 600, 200, 56, '🏠', LG('마당으로', 'Back to yard'), () => toYard());
}

// ---------- 돌리기 ----------
let last = 0;
function frame(t) {
  const dt = Math.min(0.05, Math.max(0, (t - last) / 1000)); last = t;
  if (document.readyState === 'loading') { requestAnimationFrame(frame); return; } // port2: 뒤 파일(yard2·field2·extras…)이 다 읽힌 뒤에 돈다
  if (G.state !== 'load' && !G.locked) { update(dt); if (G.nameTagT > 0) G.nameTagT -= dt; }
  if (G.locked) { G.time += dt; G.toastT = Math.max(0, (G.toastT || 0) - dt); }
  if (typeof limitTick === 'function') limitTick(dt); // settings.js 가 아직 안 읽혔을 수 있음
  bgmTick();
  render(); if (!G.locked && (G.mode === 'field' || G.mode === 'trial')) { drawJoy(); drawFieldHUD2(); drawFieldOverlay(); }
  if (G.locked) drawLock();
  requestAnimationFrame(frame);
}
loadImages().then(() => new Promise(r => document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', r, { once: true }) : r())).then(() => typeof hdLoad === 'function' ? hdLoad() : null).then(() => { // hd.js: 매끈한 그림 먼저 받음
  buildGround(); buildTrialArt(); buildYard(); buildPort1(); mergeARTime();
  dailyUpdate(); writeSave();
  const r = parseInt(params.get('r'), 10);
  if (params.get('trial') === '1') startTrial();
  else if (r > 0) startRound(r);
  else if (params.get('herd')) startHerd(params.get('herd'));
  else if (typeof bootStart === 'function') bootStart(); // port3.js: 타이틀 1초 · 새 앱 이사 묻기 · 처음이면 바로 1판
  else if (save.onboarded) toYard();
  else startRound(1);
}).catch(e => { console.error(e); });
requestAnimationFrame(t => { last = t; frame(t); });

// ---------- 시험용 손잡이 ----------
window.__game = {
  G, input, save, startRound, startTrial, bark, TR, toYard, startHerd, startCare, startTug, today, dailyUpdate, dogKey, writeSave,
  TUG, tugTap, sfx, audio: () => AC ? AC.state : 'none', setSound, sound: () => SOUND_ON, snd: () => ({ ...SND_STAT, bufs: Object.keys(BUF).length, bgm: !!BGM }),
  step: dt => update(dt), perfect, pfZone, pfLabel, closeRub, woolFrac,
  sheepRename, SHEEP_NAME_MAX,
  ui: () => G.ui.map(b => ({ label: b.label, x: b.x + b.w / 2, y: b.y + b.h / 2, off: !!b.off })),
  // 그리지 않고 빠르게 돌림. bot(G,input)을 매 걸음 부름. 판이 끝나면 그 판 시간을 돌려줌.
  sim(maxSec, bot, stop) {
    const dt = 1 / 60; let t = 0; const r0 = G.round;
    while (t < maxSec && G.state === 'play' && G.round === r0 && !(stop && stop(G))) { bot && bot(G, input); update(dt); t += dt; }
    input.down = false;
    return { done: G.state !== 'play', roundTime: G.roundTime, penned: G.penned, total: G.sheep.length };
  },
};
