// save.js — 양몰이 새판 저장 (port1, 12/31). game.js 보다 먼저 읽힘. 전역 스크립트끼리 const/let 을 같이 씀 (빌드 없음).
// 형 규칙 「예전에 할 수 있는 거 없애면 안 돼」 → 옛 저장(양몰이_v5)의 칸을 하나도 버리지 않는다.
//  · 새 칸으로 옮기는 것: 코인(그대로, 나누지 않음) · 뼈다귀 · 개[] 모든 속성 · 선택개 · 집 · 가진집 · 집안.가짐 · 놀이시간 · 비밀코드 · 설정 · 언어
//  · 새판에 아직 자리가 없는 것(별·최고탄·돌아온양·출석·훈장·기록·대회·미션·산책·처음…): save.v5 에 통째로 보관 → 기록 화면에서 보임, 나중 판에서 씀
//  · 다시 맞추기: 옛 키가 바뀌면(이사 코드 등) 켤 때 다시 합침. 수는 큰 값·목록은 합집합, 코인·뼈다귀는 「옛 키에서 늘어난 만큼」만 더함(두 번 안 셈)
//  · 거울: 대표 강아지·지금 집을 옛 키의 선택개·집에만 적음(옛 키가 이미 있고, 그 개/집이 옛 키에도 있을 때만) → ar/ar.js 가 지금 강아지를 보여 줌
'use strict';
const VW = 360, VH = 780;
let WW = 1080, WH = 1560; // 들판 1080×1560 · 대회장 1080×1690
const SAVE_KEY = '양몰이_새판';
const OLD_KEY = '양몰이_v5';
const params = new URLSearchParams(location.search);
if (params.has('new')) { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} }
const readJSON = k => { try { const v = JSON.parse(localStorage.getItem(k)); return v && typeof v === 'object' ? v : null; } catch (e) { return null; } };

// ---------- 글 (언어: 새 저장 → 옛 저장 → 기기) ----------
const LANG = (() => { const s = readJSON(SAVE_KEY), o = readJSON(OLD_KEY);
  const v = (s && s.lang) || (o && o.언어) || ((navigator.language || 'ko').toLowerCase().startsWith('ko') ? 'ko' : 'en');
  return v === 'en' ? 'en' : 'ko'; })();
const T = {
  ko: { round: n => n + '판', done: '잘했어요!', nameQ: '이 강아지 이름 지어 줄래?', ok: '좋아', ph: '예: 콩이',
        defName: '콩이', tap: '눌러서 계속', time: '시간',
        story: ['', '저 언덕 너머에 양 다섯 마리가 기다려요.', '바람이 불어요. 이번엔 여덟 마리!', '양들이 또 멀리 놀러 나갔어요.'] },
  en: { round: n => 'Round ' + n, done: 'Well done!', nameQ: 'Want to name this puppy?', ok: 'OK', ph: 'e.g. Bingo',
        defName: 'Buddy', tap: 'Tap to continue', time: 'Time',
        story: ['', 'Five sheep are waiting over the hill.', 'The wind is up. Eight sheep this time!', 'The sheep wandered far off again.'] },
}[LANG];
document.documentElement.lang = LANG;
const LG = (ko, en) => LANG === 'ko' ? ko : en;

// ---------- 날짜 (기기 시계 · 시험용 ?date=YYYY-MM-DD · ?hour=19) ----------
const pad2 = n => (n < 10 ? '0' : '') + n;
function today() { const q = params.get('date'); if (q && /^\d{4}-\d{2}-\d{2}$/.test(q)) return q; const t = new Date(); return t.getFullYear() + '-' + pad2(t.getMonth() + 1) + '-' + pad2(t.getDate()); }
function dayNum(s) { const a = s.split('-').map(Number); return Math.round(Date.UTC(a[0], a[1] - 1, a[2]) / 86400000); }
function hourNow() { const q = parseInt(params.get('hour'), 10); return q >= 0 && q < 24 ? q : new Date().getHours(); }

// ---------- 견종 · 성격 (옛 자료.js 그대로) ----------
const DOG_BREEDS = ['보더콜리', '진도견', '삽살개', '코기', '골든리트리버', '저먼셰퍼드'];
const BREED_ORDER = ['보더콜리', '코기', '골든리트리버', '진도견', '삽살개', '저먼셰퍼드']; // 옛 견종순서 (개집 칸 차례)
const PERSONALITIES = ['활발', '겁많음', '느긋', '장난꾸러기', '차분'];
function personalityOf(id) { let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 100000; return PERSONALITIES[h % PERSONALITIES.length]; } // 옛 성격정하기
const SHEEP_NAMES = { ko: ['솜이', '몽실이', '구름이', '뭉치', '보리', '콩떡이', '방울이', '포근이'], en: ['Fluffy', 'Cloud', 'Cotton', 'Puff', 'Maple', 'Biscuit', 'Button', 'Honey'] };
function newDog(breed, coat) { coat = coat | 0; const id = breed + '_' + coat;
  return { id, breed, coat, name: '', days: 1, hunger: 80, fedAt: Date.now(), mood: 60, level: 1, exp: 0, bond: 22, personality: personalityOf(id),
    yard: true, born: today(), feeds: 0, plays: 0, lastDay: '', tugWins: 0, play: { date: '', pet: 0, tug: 0, feed: 0 }, o: {} }; }
function newFlock() { const W = [82, 60, 45, 76, 35, 58], C = [55, 80, 45, 70, 90, 40];
  return W.map((w, i) => ({ id: i, name: SHEEP_NAMES[LANG][i], wool: w, clean: C[i], mood: 70, deco: '', limp: false })); }
function defSave() { return { v: 3, name: '', bestRound: 0, stars: {}, trialBest: null, onboarded: false, coins: 0, wool: 0, bones: 0,
  dogs: [newDog('보더콜리', 0)], dogId: '보더콜리_0', flock: newFlock(), owned: {}, lastDate: '', day: null, trialOpen: false, trialDay: null, migrated: '',
  doghouse: undefined, houses: [], furniture: [], playLimit: { 분: 0, 날: '', 초: 0, 더: 0, 끝낸날: '' }, codes: {},
  settings: { 효과음: true, 배경음: true, 진동: true, 조작: '' }, lang: '', doneDays: 0, v5: {}, oldSeen: null, unknownDogs: [], disc: { best: 0, n: 0 }, tunnel: { best: 0, n: 0, finds: 0, bones: 0, coins: 0, chests: 0, balls: 0 } }; } // tunnel: 🕳 땅굴 파기 최고(한 판에 찾은 수)·판 수·모두 찾은 수 (1/1, 옛 저장엔 없음 → 켤 때 채움) // disc: 🥏 원반 받기 최고 점수·판 수 (1/1, 옛 저장엔 없음 → 켤 때 채움)

// ---------- 옛 개 ↔ 새 개 ----------
// 옛 개{아이디,이름,견종,털색,특별,레벨,경험,기분,성격,놀이,마당,배,먹은시각,함께{밥,놀이,날,마지막날},마음,태어난날,젖음,아픔,숨은봄,자란기록,…}
const OLD_DOG_MAPPED = ['아이디', '이름', '견종', '털색', '레벨', '경험', '기분', '성격', '마당', '배', '먹은시각', '함께', '마음', '태어난날'];
function dogFromOld(g) {
  const d = newDog(g.견종, g.털색 | 0); d.id = String(g.아이디 || d.id);
  d.name = String(g.이름 || '').slice(0, 10); d.level = Math.max(1, g.레벨 | 0); d.exp = Math.max(0, +g.경험 || 0);
  if (typeof g.기분 === 'number') d.mood = Math.max(0, Math.min(100, g.기분));
  if (typeof g.배 === 'number') d.hunger = Math.max(0, Math.min(100, g.배));
  if (g.먹은시각) d.fedAt = +g.먹은시각 || d.fedAt;
  d.personality = PERSONALITIES.includes(g.성격) ? g.성격 : personalityOf(d.id);
  d.yard = !!g.마당; d.bond = Math.max(0, +g.마음 || 0); if (g.태어난날) d.born = String(g.태어난날);
  const f = g.함께 || {}; d.days = Math.max(1, f.날 | 0); d.feeds = f.밥 | 0; d.plays = f.놀이 | 0; d.lastDay = String(f.마지막날 || '');
  d.o = {}; for (const k in g) if (!OLD_DOG_MAPPED.includes(k)) d.o[k] = g[k]; // 특별·놀이·젖음·아픔·숨은봄·자란기록·모르는 칸 그대로
  return d;
}
function mergeDog(d, n) { // d = 새 저장의 개, n = 옛 키에서 막 읽은 개. 늘어난 것만 받음 (줄지 않음)
  d.level = Math.max(d.level, n.level); d.exp = Math.max(d.exp || 0, n.exp); d.days = Math.max(d.days, n.days);
  d.bond = Math.max(d.bond || 0, n.bond); d.feeds = Math.max(d.feeds || 0, n.feeds); d.plays = Math.max(d.plays || 0, n.plays);
  if (n.lastDay > (d.lastDay || '')) d.lastDay = n.lastDay;
  if (!d.name && n.name) d.name = n.name;
  if (n.fedAt > (d.fedAt || 0)) { d.fedAt = n.fedAt; d.hunger = n.hunger; }
  if (n.yard) d.yard = true;
  if (!d.personality) d.personality = n.personality;
  d.o = Object.assign({}, n.o, d.o || {});
}
const sigOf = s => { let x = 0x811c9dc5; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 0x01000193) >>> 0; } return s.length + ':' + x.toString(36); };
const num = v => (typeof v === 'number' && isFinite(v) ? v : 0);

// save.v5 = 새판에 아직 제 칸이 없는 옛 값 통째. 합칠 때 규칙 (수 = 큰 값, 목록·표 = 합집합)
function mergeV5(v, o) {
  const MAPPED = ['코인', '뼈다귀', '개', '선택개', '집', '가진집', '집안', '놀이시간', '비밀코드', '설정', '언어'];
  for (const k in o) {
    if (MAPPED.includes(k)) continue;
    const a = v[k], b = o[k];
    if (a === undefined) { v[k] = JSON.parse(JSON.stringify(b)); continue; }
    if (k === '별' && Array.isArray(a) && Array.isArray(b)) { for (let i = 0; i < b.length; i++) a[i] = Math.max(num(a[i]), num(b[i])); continue; }
    if (['최고탄', '돌아온양', '뽑기횟수', '마지막접속', '판'].includes(k)) { v[k] = Math.max(num(a), num(b)); continue; }
    if (k === '훈장' && b && b.받음) { a.받음 = a.받음 || {}; for (const c in b.받음) if (!a.받음[c]) a.받음[c] = b.받음[c]; continue; }
    if (k === '기록' && b) { for (const c in b) a[c] = Math.max(num(a[c]), num(b[c])); continue; }
    if (k === '대회' && b) { a.최고 = a.최고 || {}; for (const c in (b.최고 || {})) a.최고[c] = Math.max(num(a.최고[c]), num(b.최고[c]));
      if (b.도전) { a.도전 = a.도전 || {}; for (const c in b.도전) a.도전[c] = Math.max(num(a.도전[c]), num(b.도전[c])); } continue; }
    if (k === '출석' && b) { if ((b.마지막 || '') > (a.마지막 || '')) { a.마지막 = b.마지막; a.연속 = b.연속; } a.최고 = Math.max(num(a.최고), num(b.최고), num(b.연속)); continue; }
    if (k === '처음' && b) { for (const c in b) if (b[c]) a[c] = b[c]; continue; }
    if (typeof b === 'boolean') { v[k] = a || b; continue; }
    if (typeof b === 'number') { v[k] = Math.max(num(a), b); continue; }
    v[k] = JSON.parse(JSON.stringify(b)); // 하루 값(광고·미션·산책·날씨…)은 옛 쪽 새 값
  }
}
const SND_KEY = '양몰이_새판_소리';
// 옛 키 → 새 저장으로 합침. first = 이 저장이 옛 키를 처음 봄
function syncOld(s, o, raw) {
  const seen = s.oldSeen || {};
  const first = !s.oldSeen;
  const fresh = !!s.__fresh;
  // 개
  const olds = (Array.isArray(o.개) ? o.개 : []).filter(g => g && typeof g === 'object');
  if (fresh && olds.some(g => DOG_BREEDS.includes(g.견종))) s.dogs = [];
  for (const g of olds) {
    if (!DOG_BREEDS.includes(g.견종)) { if (!s.unknownDogs.some(u => u.아이디 === g.아이디)) s.unknownDogs.push(JSON.parse(JSON.stringify(g))); continue; } // 모르는 견종도 버리지 않고 보관
    const n = dogFromOld(g);
    const d = s.dogs.find(x => x.id === n.id || (x.oldId && x.oldId === n.id));
    if (d) { d.id = n.id; delete d.oldId; mergeDog(d, n); } else s.dogs.push(n);
  }
  if (!s.dogs.length) s.dogs = [newDog('보더콜리', 0)];
  // 대표 강아지: 처음이거나 옛 쪽에서 바뀌었으면 옛 선택개
  if (typeof o.선택개 === 'string' && (first || o.선택개 !== seen.sel) && s.dogs.some(d => d.id === o.선택개)) s.dogId = o.선택개;
  // 코인·뼈다귀: 옛 키에서 늘어난 만큼만 (처음이면 전부)
  const oc = num(o.코인), ob = num(o.뼈다귀);
  let baseC = first ? 0 : num(seen.coins), baseB = first ? 0 : num(seen.bones);
  if (first && s.migrated === OLD_KEY) { // 2단계(v2) 이어받기는 코인을 /10 (최대 99) 했었다 → 진짜 코인으로 되돌리고 새판에서 번 몫은 그대로
    const was = Math.min(99, Math.floor(oc / 10)); s.coins = Math.max(0, s.coins - was);
  }
  s.coins += Math.max(0, oc - baseC); s.bones = (s.bones || 0) + Math.max(0, ob - baseB);
  // 집
  const houses = Array.isArray(o.가진집) ? o.가진집.slice() : [];
  if (typeof o.집 === 'string' && o.집 && !houses.includes(o.집)) houses.push(o.집); // 옛 저장.js 처럼
  for (const h of houses) if (!s.houses.includes(h)) s.houses.push(h);
  if (typeof o.집 === 'string' && o.집 && (first || o.집 !== seen.house)) s.doghouse = o.집;
  const fur = (o.집안 && Array.isArray(o.집안.가짐)) ? o.집안.가짐 : [];
  for (const f of fur) if (!s.furniture.includes(f)) s.furniture.push(f);
  // 놀이 시간(부모): 처음이거나 옛 쪽에서 바뀌었으면 옛 값. 같은 날 쓴 시간은 큰 값 (제한이 풀리지 않게)
  const L = o.놀이시간;
  if (L && typeof L === 'object') {
    const lj = JSON.stringify({ 분: L.분, 더: L.더, 끝낸날: L.끝낸날 });
    if (first || lj !== seen.limit) { s.playLimit.분 = num(L.분); s.playLimit.더 = num(L.더); s.playLimit.끝낸날 = String(L.끝낸날 || ''); }
    if (L.날 && L.날 === s.playLimit.날) s.playLimit.초 = Math.max(s.playLimit.초, num(L.초));
    else if (L.날 && L.날 > (s.playLimit.날 || '')) { s.playLimit.날 = L.날; s.playLimit.초 = num(L.초); }
    seen.limit = lj;
  }
  // 비밀 코드: 합집합 (두 번 못 받게)
  if (o.비밀코드 && typeof o.비밀코드 === 'object') for (const k in o.비밀코드) if (!s.codes[k]) s.codes[k] = o.비밀코드[k];
  // 설정 · 언어: 처음이거나 옛 쪽에서 바뀌었으면
  if (o.설정 && typeof o.설정 === 'object') { const sj = JSON.stringify(o.설정);
    if (first || sj !== seen.settings) { Object.assign(s.settings, o.설정);
      try { if (first && localStorage.getItem(SND_KEY) === null && o.설정.효과음 === false && o.설정.배경음 === false) localStorage.setItem(SND_KEY, 'off'); } catch (e) {} }
    seen.settings = sj; }
  if ((o.언어 === 'ko' || o.언어 === 'en') && (first || o.언어 !== seen.lang)) { if (first ? !s.lang : true) s.lang = o.언어; seen.lang = o.언어; }
  // 나머지 전부
  mergeV5(s.v5, o);
  seen.sig = sigOf(raw); seen.coins = oc; seen.bones = ob; seen.sel = o.선택개; seen.house = o.집;
  s.oldSeen = seen; if (!s.migrated) s.migrated = OLD_KEY; s.syncedAt = Date.now();
  if (fresh) s.name = (s.dogs.find(d => d.id === s.dogId) || s.dogs[0]).name || '';
  return true;
}
function upgradeV2(s) { // 2단계 저장 {dog, dogs(나머지)} → {dogs(전부), dogId}
  const all = [];
  const fix = d => { if (!d || !DOG_BREEDS.includes(d.breed)) return null; const n = newDog(d.breed, d.coat | 0); const id = d.oldId || n.id; Object.assign(n, d); n.id = id; if (!n.o) n.o = {}; return n; };
  const cur = fix(s.dog); if (cur) all.push(cur);
  for (const d of (Array.isArray(s.dogs) ? s.dogs : [])) { const n = fix(d); if (n && !all.some(x => x.id === n.id)) { n.yard = false; all.push(n); } }
  if (cur) cur.yard = true;
  s.dogs = all.length ? all : [newDog('보더콜리', 0)]; s.dogId = s.dogs[0].id;
  for (const d of s.dogs) delete d.oldId;
  delete s.dog;
  if (s.doghouse && !Array.isArray(s.houses)) s.houses = [s.doghouse]; // 2단계에서 옛 집을 그림으로만 받았던 것 → 산 집
  s.v = 3;
}
// v4 키 「양몰이」 {탄, 별, 소리, 개} → 옛 v5 모양 (옛 저장.js 마이그레이션_v4 그대로). 옛 v5 키가 없을 때 한 번만
function fromV4() {
  const v = readJSON('양몰이'); if (!v) return null;
  const OPEN = { 보더콜리: 1, 코기: 3, 골든리트리버: 5, 진도견: 6, 삽살개: 8, 저먼셰퍼드: 9 };
  const 별 = []; const sv = v.별 || {};
  const ks = Array.isArray(sv) ? sv.map((x, i) => [i + 1, x]) : Object.entries(sv);
  for (const [k, val] of ks) { const n = parseInt(k) || 0; if (n > 0) { while (별.length < n) 별.push(0); 별[n - 1] = Math.min(3, val | 0); } }
  const 최고탄 = Math.max(Math.max(0, (v.탄 | 0) - 1), 별.filter(x => x > 0).length);
  const mk = b => ({ 아이디: b + '_0', 이름: '', 견종: b, 털색: 0, 레벨: 1, 경험: 0, 기분: 50, 마당: false, 함께: { 밥: 0, 놀이: 0, 날: 0, 마지막날: '' } });
  const 개 = [mk('보더콜리')]; 개[0].마당 = true;
  BREED_ORDER.forEach(b => { if (최고탄 >= OPEN[b] && !개.some(x => x.견종 === b)) 개.push(mk(b)); });
  let 선택개 = '보더콜리_0';
  if (typeof v.개 === 'string' && DOG_BREEDS.includes(v.개)) { if (!개.some(x => x.견종 === v.개)) 개.push(mk(v.개)); 선택개 = v.개 + '_0'; }
  const 소리 = v.소리 !== false;
  return { 코인: 0, 뼈다귀: 0, 별, 최고탄, 개, 선택개, 설정: { 효과음: 소리, 배경음: 소리 }, 인트로봄: true };
}
function loadSave() {
  let s = readJSON(SAVE_KEY);
  if (!s) { s = defSave(); s.__fresh = true; }
  if (s.v === 1 || s.v === undefined) { s.onboarded = !!s.name; s.v = 2; } // 1단계 저장
  if (s.v === 2) upgradeV2(s);
  const d = defSave(); for (const k in d) if (s[k] === undefined) s[k] = d[k];
  if (!Array.isArray(s.dogs) || !s.dogs.length) s.dogs = d.dogs;
  s.dogs = s.dogs.filter(x => x && DOG_BREEDS.includes(x.breed)); if (!s.dogs.length) s.dogs = d.dogs;
  const dd = newDog('보더콜리', 0); for (const x of s.dogs) for (const k in dd) if (x[k] === undefined) x[k] = k === 'id' ? x.breed + '_' + (x.coat | 0) : JSON.parse(JSON.stringify(dd[k]));
  if (!s.dogs.some(x => x.id === s.dogId)) s.dogId = s.dogs[0].id;
  if (!Array.isArray(s.flock) || !s.flock.length) s.flock = d.flock;
  for (const k of ['playLimit', 'settings']) s[k] = Object.assign(d[k], s[k] || {});
  // 옛 키 합치기 (처음 · 또는 옛 키가 바뀌었을 때)
  const raw = (() => { try { return localStorage.getItem(OLD_KEY); } catch (e) { return null; } })();
  const o = raw ? readJSON(OLD_KEY) : null;
  if (o && (!s.oldSeen || s.oldSeen.sig !== sigOf(raw))) syncOld(s, o, raw);
  else if (!raw && !s.oldSeen && !s.v4Done) { const o4 = fromV4(); if (o4) { const r4 = JSON.stringify(o4); syncOld(s, o4, r4); s.oldSeen = null; s.migrated = 'v4'; s.v4Done = 1; } }
  if (s.doghouse && !s.houses.includes(s.doghouse)) s.houses.push(s.doghouse);
  delete s.__fresh;
  return s;
}
function attachDog(s) { // save.dog = 대표 강아지 (저장에는 dogId 만 씀)
  Object.defineProperty(s, 'dog', { configurable: true, enumerable: false, get() { return this.dogs.find(x => x.id === this.dogId) || this.dogs[0]; } });
  return s;
}
let mirrorKey = '';
function mirrorOld() { // 옛 키 선택개·집만 (AR 이 지금 강아지·집을 보게). 옛 키가 없으면 만들지 않음 (이사 묻기가 깨지지 않게)
  const k = save.dogId + '|' + (save.doghouse || ''); if (k === mirrorKey) return; mirrorKey = k;
  try {
    const raw = localStorage.getItem(OLD_KEY); if (!raw) return;
    const o = JSON.parse(raw); if (!o || typeof o !== 'object') return;
    let ch = false;
    if (Array.isArray(o.개) && o.개.some(g => g && g.아이디 === save.dogId) && o.선택개 !== save.dogId) { o.선택개 = save.dogId; ch = true; }
    const owned = (Array.isArray(o.가진집) ? o.가진집 : []).concat(typeof o.집 === 'string' ? [o.집] : []);
    if (save.doghouse && owned.includes(save.doghouse) && o.집 !== save.doghouse) { o.집 = save.doghouse; ch = true; }
    if (!ch) return;
    const s2 = JSON.stringify(o); localStorage.setItem(OLD_KEY, s2);
    if (save.oldSeen) { save.oldSeen.sig = sigOf(s2); save.oldSeen.sel = o.선택개; save.oldSeen.house = o.집; }
  } catch (e) {}
}
function writeSave() { try { mirrorOld(); localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} }
const save = attachDog(loadSave());
function resyncOld() { // 다른 탭·이사로 옛 키가 바뀌었을 때 (보일 때마다 확인)
  try { const raw = localStorage.getItem(OLD_KEY); if (!raw) return false; if (save.oldSeen && save.oldSeen.sig === sigOf(raw)) return false;
    const o = JSON.parse(raw); if (!o || typeof o !== 'object') return false; syncOld(save, o, raw); writeSave(); return true; } catch (e) { return false; }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && resyncOld() && typeof onResync === 'function') onResync(); });
