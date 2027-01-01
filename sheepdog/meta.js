// meta.js — port2 (12/31): 🎁 뽑기 · 📅 출석 · 📋 일일 미션 · 💤 오프라인 코인 · 🏅 훈장 34개 주기 · 🔑 주인장 열쇠 · 3탄 첫 뽑기 🦴10
// 옛 판: 화면.js 124~160(뽑기)·1060~1127(S10)·1542(미션표)·1850~1930(팝업) · 저장.js 출석·미션·오프라인·주인장열기 · 자료.js 훈장표.
// 옛 값은 옛 저장 칸 그대로 save.v5 (별·최고탄·돌아온양·출석·훈장·기록·미션·뽑기횟수·마지막접속·처음) 에 씀 → 이어받은 셈이 이어짐.
// 「탄」 = house.js progressLv() (옛 최고탄 과 새판 진행(판+하루 끝낸 날) 중 큰 것) — port1 과 같은 잣대.
'use strict';
const GACHA_COST = 10, GRADE_PCT = { 일반: 60, 희귀: 30, 전설: 10 }, GRADE_COL = { 일반: '#9aa5b1', 희귀: '#5aa0e0', 전설: '#e6b422' };
const FIRST_GACHA_LV = 3, OFF_PER_H = 1, OFF_MAX_H = 8;
const MISSIONS = [ // 옛 미션표 (값 그대로). 새판 행동: 0 = 판 깨기(들판·아침·저녁·아픈 양·대회) · 1 = 개와 놀기(쓰담·터그·공·산책) · 2 = 뽑기
  { ko: '양몰이 2판 깨기', en: 'Clear 2 stages', goal: 2, coins: 5, bones: 0 },
  { ko: '개와 5번 놀기', en: 'Play with dogs 5 times', goal: 5, coins: 5, bones: 0 },
  { ko: '뽑기 1번', en: 'Adopt once', goal: 1, coins: 0, bones: 1 },
];
// ---------- save.v5 칸 채우기 (옛 저장.js 불러오기와 같은 기본값) ----------
(function v5Fill() {
  const v = save.v5;
  if (!v.기록 || typeof v.기록 !== 'object') v.기록 = {};
  // 기록 칸은 처음 셀 때 생김 (옛 저장을 그대로 두려고 미리 안 채움 · RC 가 없으면 0)
  if (!v.출석 || typeof v.출석 !== 'object') v.출석 = { 연속: 0, 마지막: '', 최고: 0 };
  if (!v.훈장 || !v.훈장.받음) v.훈장 = { 받음: {} };
  if (!Array.isArray(v.별)) v.별 = [];
  if (!v.처음 || typeof v.처음 !== 'object') v.처음 = {};
  if (!Array.isArray(v.응가)) v.응가 = [];
  if (!v.집쉼 || typeof v.집쉼 !== 'object') v.집쉼 = {};
  v.뽑기횟수 = v.뽑기횟수 | 0; v.돌아온양 = v.돌아온양 | 0; v.최고탄 = v.최고탄 | 0;
  if (!save.herdStars || typeof save.herdStars !== 'object') save.herdStars = {};
})();
function note(s) { if (G.mode === 'scr') toast(s); else say(s, 3); }
function recAdd(k, n) { const r = save.v5.기록; r[k] = (r[k] || 0) + (n || 1); writeSave(); badgeNotice(); } // 옛 저장.기록더
function missionDay() { const v = save.v5; if (!v.미션 || v.미션.날 !== today()) v.미션 = { 날: today(), 진행: [0, 0, 0], 받음: [false, false, false] }; return v.미션; }
function missionAdd(i, n) { missionDay().진행[i] += (n || 1); writeSave(); }
function missionReady() { const m = missionDay(); return MISSIONS.some((k, i) => !m.받음[i] && m.진행[i] >= k.goal); }
function bondStep(d) { const v = d.bond || 0; return v >= 250 ? '단짝' : v >= 100 ? '친한' : v >= 30 ? '익숙' : '낯선'; }
function bondGive(d, n) { // 옛 마음주기: 단계가 바뀌면 알림 + 진동
  const a = bondStep(d); d.bond = (d.bond || 0) + n; const b = bondStep(d);
  if (a !== b) { sfx.win(); VIB([40, 30, 60]); note(dogLabel(d) + ' — ' + bondTxt(d)); } return b;
}
function dogPlayed(d, coin) { d = d || save.dog; d.plays = (d.plays || 0) + 1; missionAdd(1); if (coin) save.coins += coin; }
const dayStr = n => { const t = new Date(n * 86400000); return t.getUTCFullYear() + '-' + pad2(t.getUTCMonth() + 1) + '-' + pad2(t.getUTCDate()); };
function starSum() { const a = (save.v5.별 || []).reduce((s, x) => s + (x | 0), 0); let b = 0; for (const k in save.stars) b += save.stars[k] | 0; for (const k in save.herdStars) b += save.herdStars[k] | 0; return a + b; }

// ---------- 🏅 훈장 35개: 옛 조건 → 새판 행동 ----------
const RC = k => (save.v5.기록[k] || 0);
const maxOf = f => Math.max(0, ...save.dogs.map(f));
const BADGE_RULE = { // 코드: [값, 목표, 🦴, 💰, 힌트]
  첫양: [() => save.v5.돌아온양, 10, 1, 0, ['양 10마리 데려오기', 'Bring back 10 sheep']],
  백양: [() => save.v5.돌아온양, 100, 3, 10, ['양 100마리 데려오기', 'Bring back 100 sheep']],
  탄10: [() => progressLv(), 10, 2, 0, ['10탄 깨기 (판·하루)', 'Clear stage 10']],
  탄20: [() => progressLv(), 20, 3, 0, ['20탄 깨기', 'Clear stage 20']],
  탄30: [() => progressLv(), 30, 5, 10, ['30탄 깨기', 'Clear stage 30']],
  별열: [starSum, 10, 1, 0, ['별 10개', 'Earn 10 stars']],
  별삼십: [starSum, 30, 2, 0, ['별 30개', 'Earn 30 stars']],
  색양: [() => RC('색양'), 1, 1, 0, ['색깔 양을 제 우리에 넣어 깨기', 'Win a colored-sheep stage']],
  늑대10: [() => RC('늑대'), 10, 1, 0, ['늑대 10번 쫓기', 'Chase wolves 10 times']],
  늑대50: [() => RC('늑대'), 50, 3, 0, ['늑대 50번 쫓기', 'Chase wolves 50 times']],
  대회: [() => RC('대회'), 1, 3, 0, ['대회에서 별 2개 이상', 'Get 2+ stars in a trial']],
  도전5: [() => Math.max((save.v5.대회 && save.v5.대회.도전 && save.v5.대회.도전.최고단계) | 0, RC('새대회')), 5, 2, 0, ['대회 5번 끝까지 하기', 'Finish 5 trials']],
  도전10: [() => Math.max((save.v5.대회 && save.v5.대회.도전 && save.v5.대회.도전.최고단계) | 0, RC('새대회')), 10, 4, 0, ['대회 10번 끝까지 하기', 'Finish 10 trials']],
  쓰담50: [() => RC('쓰담'), 50, 1, 0, ['강아지 50번 쓰다듬기', 'Pet dogs 50 times']],
  쓰담200: [() => RC('쓰담'), 200, 2, 0, ['강아지 200번 쓰다듬기', 'Pet dogs 200 times']],
  공10: [() => RC('공'), 10, 1, 0, ['공 10번 물어오기', 'Fetch the ball 10 times']],
  공50: [() => RC('공'), 50, 2, 0, ['공 50번 물어오기', 'Fetch the ball 50 times']],
  간식20: [() => RC('간식'), 20, 2, 0, ['간식 20번 주기', 'Give 20 treats']],
  밥백: [() => save.dogs.reduce((s, d) => s + (d.feeds || 0), 0), 50, 2, 0, ['밥 50번 주기', 'Feed 50 times']],
  놀백: [() => save.dogs.reduce((s, d) => s + (d.plays || 0), 0), 100, 2, 0, ['100번 놀아주기', 'Play 100 times']],
  응가30: [() => RC('응가'), 30, 1, 0, ['응가 30번 치우기', 'Clean up poop 30 times']],
  첫산책: [() => RC('산책'), 1, 2, 0, ['진짜로 걸어서 산책 한 번', 'Finish a real walk']],
  산책10: [() => RC('산책'), 10, 3, 0, ['산책 10번', 'Finish 10 walks']],
  AR산책: [() => RC('AR'), 1, 1, 0, ['AR 산책 해 보기', 'Try the AR walk']],
  개세: [() => save.dogs.length, 3, 1, 0, ['강아지 3마리', 'Have 3 dogs']],
  뽑기5: [() => save.v5.뽑기횟수, 5, 2, 0, ['뽑기 5번', 'Adopt 5 times']],
  집주인: [() => (save.doghouse ? 1 : 0), 1, 1, 0, ['강아지 집 사기', 'Buy a dog house']],
  꾸미기3: [() => save.furniture.length, 3, 1, 0, ['집 안에 3개 놓기', 'Place 3 things at home']],
  꾸미기6: [() => save.furniture.length, 6, 3, 0, ['집 안 6칸 다 채우기', 'Fill all 6 spots']],
  정원집: [() => (save.houses.includes('정원있는') ? 1 : 0), 1, 5, 0, ['정원 있는 집 사기', 'Buy the house with garden']],
  연속3: [() => Math.max(save.v5.출석.연속 | 0, save.v5.출석.최고 | 0), 3, 1, 0, ['3일 이어서 오기', 'Visit 3 days in a row']],
  일주일: [() => Math.max(save.v5.출석.연속 | 0, save.v5.출석.최고 | 0), 7, 3, 0, ['7일 이어서 오기', 'Visit 7 days in a row']],
  다자람: [() => maxOf(d => d.days), 5, 3, 0, ['한 마리를 5일 키우기', 'Raise a dog for 5 days']],
  단짝: [() => maxOf(d => d.bond || 0), 250, 5, 10, ['마음을 250까지', 'Reach 250 bond']],
  완벽10: [() => RC('완벽'), 10, 1, 0, ['완벽한 짖기 10번', 'Do 10 perfect barks']],
  첫아기양: [() => RC('아기양'), 1, 1, 0, ['양들을 잘 돌보면 아기양이 와요', 'Care for the flock and a lamb arrives']], // lamb.js
  구멍10: [() => RC('구멍'), 10, 1, 0, ['구멍 10번 메우기', 'Fill 10 holes']], // dig: 🕳 강아지가 판 구멍
  원반10: [() => RC('원반'), 10, 1, 0, ['원반 10번 받기', 'Catch the frisbee 10 times']], // dig: 🥏 공중에서 받기
  행복10: [() => RC('행복'), 10, 1, 0, ['강아지를 10번 행복하게 (🍖🎾🛁💤 모두 가득)', 'Make your dog happy 10 times (all 4 full)']], // tama
  수확10: [() => RC('수확'), 10, 1, 0, ['밭에서 채소 10개 거두기', 'Harvest 10 veggies']], // tama: 🌱 밭
};
const badgeGot = () => save.v5.훈장.받음;
function badgeVal(c) { const r = BADGE_RULE[c]; try { return Math.min(r[0]() | 0, r[1]); } catch (e) { return 0; } }
function badgeReady(c) { return !badgeGot()[c] && badgeVal(c) >= BADGE_RULE[c][1]; }
function badgesReady() { return BADGES.filter(b => badgeReady(b[0])).length; }
function claimBadge(c) {
  if (!badgeReady(c)) return false; const r = BADGE_RULE[c];
  badgeGot()[c] = true; save.bones += r[2]; save.coins += r[3]; writeSave(); sfx.win(); VIB([40, 30, 60]); return true;
}
let badgeSeen = -1;
function badgeNotice() { const n = badgesReady(); if (n > badgeSeen && badgeSeen >= 0 && n > 0) note(LG('🏅 받을 훈장이 생겼어요!', '🏅 A new medal is ready!')); badgeSeen = n; }

// ---------- 🎁 뽑기 (옛 뽑기 그대로) ----------
function gachaPool() { const cnt = {}; for (const b of BREED_ORDER) cnt[BREED[b].grade] = (cnt[BREED[b].grade] || 0) + 1;
  const pool = []; for (const b of BREED_ORDER) { const g = BREED[b].grade; for (let c = 0; c < 3; c++) pool.push({ breed: b, coat: c, w: GRADE_PCT[g] / (cnt[g] * 3) }); } return pool; }
function gachaOdds() { // 표에 적는 값 = 뽑기 풀에서 계산한 진짜 값 (옛 실제확률은 풀과 다른 셈이라 54.5/40.9/4.5 로 잘못 보였음)
  const pool = gachaPool(), tot = pool.reduce((a, p) => a + p.w, 0), r = {};
  for (const p of pool) { const g = BREED[p.breed].grade; r[g] = r[g] || { grade: 0, one: 0 }; r[g].grade += p.w / tot * 100; r[g].one = p.w / tot * 100; } return r; }
function gachaRoll(free) {
  if (!free && save.bones < GACHA_COST) return { ok: false };
  if (!free) save.bones -= GACHA_COST; const v = save.v5; v.뽑기횟수++; missionAdd(2);
  let cand = gachaPool();
  if (v.뽑기횟수 <= 3) { const no = cand.filter(p => !save.dogs.some(d => d.breed === p.breed && (d.coat | 0) === p.coat)); if (no.length) cand = no; } // 처음 3번은 안 가진 것
  const tot = cand.reduce((a, p) => a + p.w, 0); let r = Math.random() * tot, pick = cand[0];
  for (const p of cand) { r -= p.w; if (r <= 0) { pick = p; break; } }
  let d = save.dogs.find(x => x.breed === pick.breed && (x.coat | 0) === pick.coat), isNew = false;
  if (d) { d.exp = (d.exp || 0) + 50; while (d.exp >= expNeed(d.level) && d.level < LEVEL_MAX) { d.exp -= expNeed(d.level); d.level++; } }
  else { d = newDog(pick.breed, pick.coat); d.days = 0; d.mood = 50; d.hunger = 70; d.bond = 22; d.yard = yardCount() < YARD_MAX; save.dogs.push(d); isNew = true; } // 옛 새개: 함께 0일·기분 50·배 70
  writeSave(); badgeNotice(); return { ok: true, dog: d, isNew };
}
function gachaStart(r) { const g = G.gacha = G.gacha || {}; g.anim = { t: 0, dog: r.dog, isNew: r.isNew }; sfx.click();
  setTimeout(() => sfx.pen(), 550); setTimeout(() => { if (r.isNew) sfx.win(); (playBuf('짖기_' + r.dog.breed, 0.85) || sfx.bark()); VIB(r.isNew ? [50, 30, 80] : 40); }, 1100); }
function chest(cx, floor, dx, lidDy, lidA) { // 옛 뽑기상자 (180 좌표 → ctx.scale 2)
  const ox = cx - 32 + dx, oy = floor - 40, P = (x, y, w, h, f) => { ctx.fillStyle = f; ctx.fillRect(ox + x, oy + y, w, h); };
  ctx.fillStyle = '#0e1226'; ctx.fillRect(cx - 30, floor, 60, 3);
  P(0, 0, 64, 40, '#3a2414'); P(1, 1, 62, 38, '#a5683a'); P(1, 1, 62, 2, '#c4884e');
  [13, 26].forEach(y => { P(1, y, 62, 1, '#7a4a26'); P(1, y + 1, 62, 1, '#b87a46'); }); P(1, 36, 62, 3, '#7a4a26');
  [[1, 5], [58, 58]].forEach(([x, e]) => { P(x, 1, 5, 38, '#e6b422'); P(e, 1, 1, 38, '#a07020'); [6, 19, 32].forEach(y => P(x + 2, y, 1, 1, '#fff2a0')); });
  [[14, 20], [44, 20]].forEach(([x, y]) => { P(x, y + 2, 4, 3, '#f3e3c3'); P(x - 1, y, 1, 1, '#f3e3c3'); P(x + 1, y - 1, 2, 1, '#f3e3c3'); P(x + 4, y, 1, 1, '#f3e3c3'); });
  P(28, 1, 8, 38, '#f06080'); P(29, 1, 2, 38, '#ff9ab8'); P(35, 1, 1, 38, '#b83a5a');
  if (lidA <= 0) { P(1, 0, 62, 2, '#1a0e08'); return; }
  ctx.save(); ctx.globalAlpha = lidA;
  const lx = cx - 35 + dx, ly = oy - 15 + lidDy, L = (x, y, w, h, f) => { ctx.fillStyle = f; ctx.fillRect(lx + x, ly + y, w, h); };
  L(0, 0, 70, 15, '#3a2414'); L(1, 1, 68, 13, '#b87840'); L(1, 1, 68, 2, '#d49a5c'); L(1, 11, 68, 3, '#e6b422'); L(1, 13, 68, 1, '#a07020');
  L(1, 1, 5, 10, '#e6b422'); L(64, 1, 5, 10, '#e6b422'); L(31, 1, 8, 13, '#f06080'); L(32, 1, 2, 13, '#ff9ab8');
  [[19, 24], [37, 41]].forEach(([x, h]) => { L(x, -9, 14, 10, '#7a2440'); L(x + 1, -8, 12, 8, '#f06080'); L(h, -5, 5, 3, '#b83a5a'); L(x + 2, -7, 4, 1, '#ff9ab8'); });
  L(31, -7, 8, 8, '#7a2440'); L(32, -6, 6, 6, '#ff7a9a'); L(33, -5, 2, 2, '#ffc0d0');
  ctx.restore();
}
const gradeTxt = g => LG(g, GRADE_TXT[g][1]);
SCR.gacha = {
  update(dt) { const g = G.gacha; if (g && g.anim) g.anim.t += dt; },
  draw() {
    const g = G.gacha = G.gacha || {}, A = g.anim, t = A ? A.t : 0, busy = A && t < 1.5;
    topBar(); ltxt(LG('🎁 뽑기', '🎁 Adopt'), VW / 2, 44, 18, '#fff', 'center');
    const col = A && A.dog ? GRADE_COL[BREED[A.dog.breed].grade] : '#ffd23f';
    ctx.save(); ctx.scale(2, 2);
    const cx = 90, fl = 146;
    if (!A) { const w = G.scrT % 2.4, sh = w < 0.4 ? Math.round(Math.sin(w * 40)) : 0, hop = w < 0.4 && w > 0.1 ? -2 : 0;
      [[46, 98], [136, 104], [40, 134], [142, 138], [90, 66], [118, 78], [62, 80]].forEach(([x, y], i) => { const ph = (G.scrT * 1.6 + i * 0.37) % 1; if (ph < 0.5) softFx(x + 0.5, y + 0.5, 2.4, '#fff6c0', 'star4', 0, 1 - Math.max(0, ph - 0.35) / 0.15, false); }); // softfx: 반짝 별
      chest(cx, fl, sh, hop, 1);
    } else if (t < 0.55) { chest(cx, fl, Math.round(Math.sin(t * 70) * Math.min(2, 1 + t * 3)), -(Math.floor(t * 20) % 2), 1); }
    else { const u = t - 0.55;
      ctx.save(); ctx.globalAlpha = Math.min(0.55, u * 3); ctx.fillStyle = col; const len = Math.min(80, 20 + u * 160);
      for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + G.scrT * 0.6; ctx.beginPath(); ctx.moveTo(cx, fl - 40); ctx.lineTo(cx + Math.cos(a - 0.12) * len, fl - 40 + Math.sin(a - 0.12) * len); ctx.lineTo(cx + Math.cos(a + 0.12) * len, fl - 40 + Math.sin(a + 0.12) * len); ctx.fill(); }
      ctx.restore();
      chest(cx, fl, 0, Math.round(-u * 150), Math.max(0, 1 - u * 2.2));
      if (u < 0.9) for (let i = 0; i < 14; i++) { const a = -Math.PI * (0.1 + 0.8 * ((i * 37) % 14) / 14), v = 60 + ((i * 53) % 5) * 14; softFx(cx + Math.cos(a) * v * u + 1, fl - 40 + Math.sin(a) * v * u + 90 * u * u + 1, 2.6, [col, '#f06080', '#ffd23f', '#ffffff'][i % 4], ['rect', 'dot', 'star4', 'rect'][i % 4], i + u * 8, Math.min(1, (0.9 - u) / 0.25), undefined, 0.8); } // softfx: 둥근 꽃종이 (×2 안이라 작게)
    }
    ctx.restore();
    if (A && A.dog && t >= 0.65) { const up = Math.min(1, Math.max(0, (t - 0.65) / 0.45)), d = A.dog; drawDogAt(d, t > 1.1 ? 5 : 1, Math.floor(G.scrT * 6), VW / 2, Math.round(286 - up * 68), dogFSOf(d) === 48 ? 2 : 3, false); }
    if (A && t < 0.7 && t > 0.55) { ctx.fillStyle = 'rgba(255,255,255,' + ((0.7 - t) / 0.15 * 0.7).toFixed(2) + ')'; ctx.fillRect(0, 0, VW, VH); }
    if (A && A.dog && t >= 1.15) { const d = A.dog, gr = BREED[d.breed].grade;
      box(40, 316, VW - 80, 92, '#fff8e8'); rrFill(46, 320, VW - 92, 5, 2.5, GRADE_COL[gr]);
      if (A.isNew) { rrFill(VW - 110, 300, 64, 24, 12, '#e04848'); ltxt('NEW', VW - 78, 304, 14, '#fff', 'center'); }
      ltxt(A.isNew ? LG('새 친구가 왔어요!', 'A new friend!') : LG('또 만났어요! 경험 +50', 'Met again! EXP +50'), VW / 2, 336, 16, '#3a2a1e', 'center');
      ltxt(breedName(d.breed) + ' · ' + LG(COAT_TXT[d.coat | 0][0], COAT_TXT[d.coat | 0][1]) + ' · ' + gradeTxt(gr) + (gr === '전설' ? ' ★' : gr === '희귀' ? ' ◆' : ' ●'), VW / 2, 366, 14, '#3a2a1e', 'center');
      ltxt(LG('개집에서 볼 수 있어요', 'See them in the kennel'), VW / 2, 388, 11, '#7a6a58', 'center'); }
    const ad = adDay(), short = save.bones < GACHA_COST;
    uiBtn(40, 432, VW - 80, 56, '🎁', LG('뽑기', 'Adopt'), () => { const r = gachaRoll(false); if (!r.ok) { toast(LG('뼈다귀가 모자라요 🦴', 'Not enough bones 🦴')); return; } gachaStart(r); },
      { sub: '🦴 ' + GACHA_COST, off: short || busy, offFn: () => { if (!busy) toast(LG('뼈다귀가 모자라요 🦴', 'Not enough bones 🦴')); }, name: 'gacha-roll' });
    uiBtn(40, 496, VW - 80, 44, '▶', LG('광고 보고 한 번 더 ', 'Watch an ad: one more ') + (ad.뽑기 || 0) + '/' + AD_GACHA_MAX, async () => {
      const a = await AD.뽑기한번더(); if (!a.됨) { if (a.이유 === '다봄') toast(LG('오늘은 다 봤어요', 'Done for today')); return; }
      const r = gachaRoll(true); if (r.ok && G.scr === 'gacha') gachaStart(r); }, { small: true, col: '#f0a0b8', off: busy || (ad.뽑기 || 0) >= AD_GACHA_MAX, name: 'gacha-ad' });
    uiBtn(40, 546, VW - 80, 40, '▶', LG('광고 보고 🦴 하나 ', 'Watch an ad: 🦴 +1 ') + ad.횟수 + '/' + AD_DAY_MAX, async () => {
      const r = await AD.뼈다귀(); if (!r.됨) toast(r.이유 === '다봄' ? LG('오늘은 다 봤어요', 'Done for today') : LG('지금은 광고가 없어요', 'No ads right now')); else sfx.pen(); },
      { small: true, col: AD.준비됨확인() ? '#7fb0e0' : '#9aa5b1', name: 'gacha-adbone' });
    uiBtn(40, 592, 136, 40, '', LG('확률표', 'Odds'), () => { g.odds = true; }, { small: true, col: '#c8c0a8', name: 'gacha-odds' });
    uiBtn(184, 592, 136, 40, '', '🦴 ' + LG('팩', 'Pack'), () => {}, { small: true, col: '#9aa5b1', off: !AD.결제준비됨, offFn: () => toast(LG('아직 준비 중이에요', 'Coming later')), name: 'gacha-pack' });
    if (!AD.준비됨확인()) ltxt(LG('광고는 아직 준비 중이에요', 'Ads are not ready yet'), VW / 2, 640, 11, '#c8c0a8', 'center');
    backBtn(g.back === 'kennel' ? () => openScr('kennel') : null, g.back === 'kennel' ? LG('개집으로', 'Back to kennel') : null);
    if (g.odds) { G.ui.length = 0; ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, VW, VH);
      box(28, 180, VW - 56, 300, '#fff8e8'); ltxt(LG('확률표', 'Odds'), VW / 2, 196, 18, '#3a2a1e', 'center');
      const o = gachaOdds(), mark = { 일반: '●', 희귀: '◆', 전설: '★' };
      ['일반', '희귀', '전설'].forEach((gr, i) => { const y = 236 + i * 34;
        ltxt(mark[gr] + ' ' + gradeTxt(gr), 52, y, 15, GRADE_COL[gr] === '#9aa5b1' ? '#5a6470' : GRADE_COL[gr]);
        ltxt(o[gr].grade.toFixed(1) + '%', 220, y, 15, '#3a2a1e', 'right'); ltxt(LG('1종당 ', 'each ') + o[gr].one.toFixed(1) + '%', 310, y + 2, 11, '#5a5a6a', 'right'); });
      ltxt(LG('처음 3번은 안 가진 강아지가 먼저 나와요', 'First 3 adopts: dogs you don\'t have first'), VW / 2, 352, 12, '#3a2a1e', 'center');
      ltxt(BREED_ORDER.map(b => LG(BREED[b].short, BREED[b].en.split(' ').pop())).join(' '), VW / 2, 378, 12, '#3a2a1e', 'center');
      ltxt('×3 ' + COAT_TXT.map(c => LG(c[0], c[1])).join('/'), VW / 2, 400, 12, '#3a2a1e', 'center');
      uiBtn(VW / 2 - 60, 424, 120, 40, '', LG('닫기', 'Close'), () => { g.odds = false; }, { col: '#c8c0a8', name: 'odds-close' }); }
  },
};
function openGacha(back) { G.gacha = { back: back || '' }; openScr('gacha'); }

// ---------- 📅 출석 · 💤 오프라인 코인 (옛 저장.js 출석확인·출석받기·오프라인계산) ----------
function attendDay() { const a = save.v5.출석, t = today(); if (a.마지막 === t) return 0;
  const st = a.마지막 === dayStr(dayNum(t) - 1) ? (a.연속 | 0) + 1 : 1; return ((st - 1) % 7) + 1; }
function attendClaim() { const a = save.v5.출석, day = attendDay(); if (!day) return null;
  a.연속 = a.마지막 === dayStr(dayNum(today()) - 1) ? (a.연속 | 0) + 1 : 1; a.마지막 = today(); a.최고 = Math.max(a.최고 | 0, a.연속);
  const r = day === 7 ? { coins: 15, bones: 3 } : { coins: 5, bones: 0 }; save.coins += r.coins; save.bones += r.bones; writeSave(); badgeNotice(); return Object.assign({ day }, r); }
function offlineCalc(last) { if (!last) return 0; const h = Math.min(OFF_MAX_H, (Date.now() - last) / 3600000); if (h < 0.25) return 0;
  const n = Math.min(3, save.dogs.filter(d => d.yard || d === save.dog).length); return Math.floor(h * OFF_PER_H * Math.max(1, n) / 2); }
let OFFLINE = 0, AWAY_H = 0;
// 마지막 접속: 옛 칸(v5.마지막접속)은 그대로 두고 새 판은 작은 칸 하나에만 씀 (숨길 때 저장 전체를 다시 쓰지 않게)
const SEEN_KEY = '양몰이_새판_접속';
function lastSeen() { let k = 0; try { k = +localStorage.getItem(SEEN_KEY) || 0; } catch (e) {} return Math.max(+save.v5.마지막접속 || 0, k); }
function markSeen() { try { localStorage.setItem(SEEN_KEY, String(Date.now())); } catch (e) {} }
function awayStart() { const last = lastSeen(); OFFLINE += offlineCalc(last); AWAY_H = last ? (Date.now() - last) / 3600000 : 0; markSeen(); }
setInterval(markSeen, 60000);
awayStart();
document.addEventListener('visibilitychange', () => { if (document.hidden) markSeen(); else { awayStart(); if (G.mode === 'yard' && !G.pop) yardPopups(); } });
window.addEventListener('pagehide', markSeen);
// 자동 팝업(오프라인·출석·3탄 선물): 시험 기계(webdriver)에선 ?pop=1 일 때만 — 옛 시험들이 팝업 없이 마당을 누르게. 사람에겐 늘 뜸
const AUTO_POP = !navigator.webdriver || params.get('pop') === '1';

// ---------- 팝업 (마당 위, 옛 팝업 차례: 오프라인 → 출석) ----------
function popPush(p) { (G.popQ = G.popQ || []).push(p); if (!G.pop) G.pop = G.popQ.shift(); }
function popNext() { G.pop = (G.popQ && G.popQ.shift()) || null; }
function yardPopups() {
  if (!AUTO_POP) { firstGachaCheck(); return; }
  if (OFFLINE > 0) { popPush({ k: 'offline', coins: OFFLINE }); OFFLINE = 0; }
  const day = attendDay(); if (day && !(G.pop && G.pop.k === 'attend') && !(G.popQ || []).some(p => p.k === 'attend')) popPush({ k: 'attend', day });
  firstGachaCheck();
}
function firstGachaCheck() { const v = save.v5; if (v.처음.첫뽑기보상 || (v.최고탄 | 0) >= FIRST_GACHA_LV || progressLv() < FIRST_GACHA_LV) return; // 옛 판에서 3탄을 깼으면 옛 판이 이미 줬음
  v.처음.첫뽑기보상 = today(); save.bones += 10; writeSave(); sfx.win(); if (G.mode === 'yard' && AUTO_POP) popPush({ k: 'first' }); else note(LG('🎁 3탄 깼어요! 🦴10 — 첫 뽑기 공짜', '🎁 Stage 3 cleared! 🦴10 for a free adopt')); }
function drawPop() {
  const p = G.pop; if (!p) return;
  G.ui.length = 0; ctx.fillStyle = 'rgba(15,12,10,0.6)'; ctx.fillRect(0, 0, VW, VH);
  if (p.k === 'attend') {
    box(30, 190, VW - 60, 330, '#fff8e8'); ltxt(LG('📅 출석', '📅 Daily visit'), VW / 2, 206, 19, '#3a2a1e', 'center');
    for (let i = 1; i <= 7; i++) { const x = 46 + ((i - 1) % 4) * 70, y = 246 + Math.floor((i - 1) / 4) * 84, on = i === p.day, b = on && Math.floor(G.time * 3) % 2 ? 2 : 0;
      box(x - b, y - b, 60 + b * 2, 72 + b * 2, i < p.day ? '#c8c0a8' : on ? '#ffd76a' : '#e8dcc0');
      ltxt(LG(i + '일', 'Day ' + i), x + 30, y + 8, 12, '#3a2a1e', 'center');
      ltxt(i === 7 ? '🦴3' : '💰5', x + 30, y + 30, 15, '#000', 'center'); if (i === 7) ltxt('💰15', x + 30, y + 50, 11, '#3a2a1e', 'center');
      if (i < p.day) ltxt('✓', x + 50, y + 4, 14, '#3a2a1e', 'center'); }
    uiBtn(VW / 2 - 80, 430, 160, 52, '', LG('받기', 'Claim'), () => { const r = attendClaim(); if (r) { sfx.pen(); addText(VW / 2, 420, '💰+' + r.coins + (r.bones ? ' 🦴+' + r.bones : '')); hearts(VW / 2, 420, 4); } popNext(); }, { name: 'attend-claim' });
  } else if (p.k === 'offline') {
    box(40, 250, VW - 80, 230, '#fff8e8'); ltxt(LG('기다리는 동안 모았어요!', 'They saved this while you were away!'), VW / 2, 266, 15, '#3a2a1e', 'center');
    shadow(130, 380, 30); drawDogAt(save.dog, 4, 0, 130, 382, dogFSOf(save.dog) === 48 ? 2 : 3, false);
    if (Math.floor(G.time * 1.2) % 2 === 0) txt('z', 156, 300, 16, '#c8d8ff', 'center');
    ltxt('💰 +' + p.coins, 230, 330, 22, '#3a2a1e', 'center');
    uiBtn(VW / 2 - 80, 410, 160, 52, '', LG('받기', 'Claim'), () => { save.coins += p.coins; writeSave(); sfx.pen(); hearts(VW / 2, 400, 4); popNext(); }, { name: 'offline-claim' });
  } else if (p.k === 'first') {
    box(30, 250, VW - 60, 240, '#fff8e8'); ltxt(LG('🎉 3탄 깼어요!', '🎉 Stage 3 cleared!'), VW / 2, 268, 19, '#3a2a1e', 'center');
    ltxt(LG('선물: 🦴 뼈다귀 10개', 'Gift: 🦴 10 bones'), VW / 2, 306, 15, '#3a2a1e', 'center');
    ltxt(LG('뽑기 한 번 공짜로 할 수 있어요', 'That is one free adopt'), VW / 2, 330, 13, '#6b5040', 'center');
    uiBtn(50, 364, VW - 100, 52, '🎁', LG('뽑기 하러 가기', 'Go adopt'), () => { popNext(); openGacha(); }, { name: 'first-gacha' });
    uiBtn(VW / 2 - 60, 428, 120, 40, '', LG('나중에', 'Later'), () => popNext(), { col: '#c8c0a8', name: 'first-later' });
  } else if (p.k === 'mission') {
    const m = missionDay(); box(16, 180, VW - 32, 340, '#fff8e8'); ltxt(LG('📋 오늘 미션', '📋 Daily missions'), VW / 2, 196, 18, '#3a2a1e', 'center');
    MISSIONS.forEach((k, i) => { const y = 230 + i * 80, done = m.진행[i] >= k.goal;
      box(28, y, VW - 56, 72, m.받음[i] ? '#d8d0bc' : '#fffdf4');
      ltxt(LG(k.ko, k.en), 42, y + 10, 14, '#3a2a1e'); bar(42, y + 38, 140, m.진행[i] / k.goal); ltxt(Math.min(m.진행[i], k.goal) + '/' + k.goal, 192, y + 37, 12, '#5a5a6a');
      ltxt(k.coins ? '💰' + k.coins : '🦴' + k.bones, 246, y + 10, 13, '#3a2a1e');
      if (m.받음[i]) ltxt('✓', 290, y + 32, 18, '#3a2a1e', 'center');
      else uiBtn(244, y + 30, 82, 34, '', LG('받기', 'Claim'), () => { m.받음[i] = true; save.coins += k.coins; save.bones += k.bones; writeSave(); sfx.pen(); }, { small: true, off: !done, name: 'mission-claim ' + i }); });
    uiBtn(VW / 2 - 60, 470, 120, 40, '', LG('닫기', 'Close'), () => popNext(), { col: '#c8c0a8', name: 'pop-close' });
  } else if (p.k === 'info') {
    box(30, 280, VW - 60, 170, '#fff8e8'); (p.lines || []).forEach((s, i) => ltxt(s, VW / 2, 300 + i * 26, i ? 13 : 17, '#3a2a1e', 'center'));
    uiBtn(VW / 2 - 60, 396, 120, 40, '', LG('좋아', 'OK'), () => popNext(), { col: '#e8dcc4', name: 'pop-close' });
  }
}

// ---------- 🏅 훈장 받기 화면 (한 쪽 7개, 못 받은 건 ？？？ + 힌트) ----------
SCR.badges = {
  draw() {
    const got = badgeGot(), per = 7, pages = Math.ceil(BADGES.length / per), pg = Math.min(G.badgePg || 0, pages - 1);
    topBar(); box(10, 40, VW - 20, 680, '#fff8e8');
    ltxt(LG('🏅 훈장', '🏅 Medals'), VW / 2, 52, 18, '#3a2a1e', 'center'); ltxt(badgeCount() + ' / ' + BADGES.length, VW - 26, 56, 13, '#7a5230', 'right');
    BADGES.slice(pg * per, pg * per + per).forEach((b, i) => {
      const c = b[0], r = BADGE_RULE[c], y = 84 + i * 80, have = !!got[c], ok = badgeReady(c), v = badgeVal(c);
      box(20, y, VW - 40, 74, have ? '#e8f4d8' : ok ? '#fff3c0' : '#e4dccb');
      ltxt(have || ok ? '★' : '?', 44, y + 22, 22, have || ok ? '#b07a10' : '#6a6050', 'center');
      ltxt(have || ok ? LG(b[1], b[2]) : '？？？', 68, y + 8, 14, '#3a2a1e');
      ltxt(LG(r[4][0], r[4][1]), 68, y + 28, 11, '#5a5a6a');
      bar(68, y + 50, 120, v / r[1]); ltxt(v + '/' + r[1], 196, y + 49, 11, '#5a5a6a');
      if (have) ltxt('✓', VW - 52, y + 24, 22, '#3a7a2a', 'center');
      else { ltxt((r[2] ? '🦴' + r[2] : '') + (r[3] ? ' 💰' + r[3] : ''), VW - 32, y + 8, 12, '#3a2a1e', 'right');
        uiBtn(VW - 104, y + 32, 76, 34, '', LG('받기', 'Claim'), () => { if (claimBadge(c)) { sparkle(VW - 66, y + 40, 14); toast(LG('훈장을 받았어요!', 'Medal claimed!')); } }, { small: true, off: !ok, name: 'badge ' + c }); }
    });
    if (pages > 1) { ltxt((pg + 1) + '/' + pages, VW / 2, 662, 13, '#3a2a1e', 'center');
      uiBtn(24, 652, 70, 36, '◀', '', () => { G.badgePg = Math.max(0, pg - 1); }, { off: pg === 0, name: 'badge-prev' });
      uiBtn(VW - 94, 652, 70, 36, '▶', '', () => { G.badgePg = Math.min(pages - 1, pg + 1); }, { off: pg >= pages - 1, name: 'badge-next' }); }
    backBtn(G.badgeBack ? () => openScr(G.badgeBack) : null, G.badgeBack ? LG('뒤로', 'Back') : null);
  },
};
function openBadges(back) { G.badgeBack = back || ''; G.badgePg = 0; openScr('badges'); }

// ---------- 판이 끝날 때 (game.js 에서 부름) ----------
function onRoundClear() {
  missionAdd(0);
  if (G.herdKind) { const k = today() + '_' + G.herdKind; save.herdStars[k] = Math.max(save.herdStars[k] | 0, G.stars | 0); }
  if (G.colorPens && G.colorPens.length) recAdd('색양');
  writeSave(); firstGachaCheck(); badgeNotice();
}
function onTrialFinish(R) { if (!R.timeUp) { missionAdd(0); recAdd('새대회'); } if (G.stars >= 2) recAdd('대회'); writeSave(); }

// ---------- 🔑 주인장 열쇠 ?주인장=달빛 (옛 저장.주인장열기 그대로 + 새판 칸) ----------
(function ownerOpen() {
  try { if (!decodeURIComponent(location.search).includes('주인장=달빛')) return; } catch (e) { return; }
  const v = save.v5;
  save.coins = 9999; save.bones = 999; v.인트로봄 = true; v.최고탄 = 30; save.doghouse = '별의집'; if (!save.houses.includes('별의집')) save.houses.push('별의집');
  v.돌아온양 = Math.max(v.돌아온양 | 0, 100); for (let i = 0; i < 30; i++) v.별[i] = 3;
  for (const b of BREED_ORDER) for (let c = 0; c < 3; c++) if (!save.dogs.some(d => d.breed === b && (d.coat | 0) === c)) save.dogs.push(newDog(b, c));
  save.dogs.forEach((d, i) => { d.level = 20; d.mood = 100; d.hunger = 100; d.fedAt = Date.now(); d.yard = i < YARD_MAX; d.days = Math.max(d.days, 10); });
  save.dogId = save.dogs[0].id; save.onboarded = true; save.trialOpen = true; save.bestRound = Math.max(save.bestRound, 30); v.처음.첫뽑기보상 = v.처음.첫뽑기보상 || 'owner';
  writeSave(); window.__owner = true;
})();
Object.assign(window.__game, { gachaRoll, gachaOdds, gachaPool, openGacha, attendDay, attendClaim, offlineCalc, missionDay, missionAdd, MISSIONS, BADGE_RULE, badgeVal, badgeReady, claimBadge, starSum,
  recAdd, popPush, firstGachaCheck, AD, adDay, yardPopups, openBadges, bondGive, awayStart, get OFFLINE() { return OFFLINE; } });
