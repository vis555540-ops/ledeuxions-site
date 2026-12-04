// 컴퓨터 상대. 사람처럼 반응 지연이 있고, 막기 자세를 미리 잡았다가 헛친 걸 응징한다.
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; }; }

// pGuard 막기 자세 비율 · react 반응(프레임) · pAA 대공 · pPunish 응징 · poke 견제 · throw 잡기 · combo 캔슬
export const STYLES = {
  rusher:  { range: 70,  react: 16, pGuard: 0.45, pAA: 0.35, pPunish: 0.7,  poke: 0.07,  jump: 0.006, combo: 0.45, special: 0.008, back: 0.05, dash: 0.02, mashOut: 0.3, throw: 0.03, pokes: ['LP', 'LP', 'LK', 'cLK', 'HP'] },
  speedy:  { range: 110, react: 16, pGuard: 0.42, pAA: 0.35, pPunish: 0.52, poke: 0.06,  jump: 0.006, combo: 0.5,  special: 0.015, back: 0.14, dash: 0.03, mashOut: 0.45, throw: 0.02, pokes: ['LP', 'LK', 'cLK'] },
  turtle:  { range: 120, react: 17, pGuard: 0.58, pAA: 0.35, pPunish: 0.6,  poke: 0.022, jump: 0.001, combo: 0.45, special: 0.006, back: 0.2,  dash: 0.0,  mashOut: 0.55, throw: 0.015, pokes: ['LK', 'cLK', 'HP'] },
  counter: { range: 150, react: 14, pGuard: 0.6,  pAA: 0.55, pPunish: 0.8,  poke: 0.015, jump: 0.003, combo: 0.6,  special: 0.012, back: 0.3,  dash: 0.01, mashOut: 0.6, throw: 0.015, pokes: ['LK', 'cLK', 'HK'] },
  boss:    { range: 105, react: 14, pGuard: 0.5,  pAA: 0.5,  pPunish: 0.85,  poke: 0.035, jump: 0.002, combo: 0.65, special: 0.012, back: 0.1,  dash: 0.01, mashOut: 0.5, throw: 0.025, pokes: ['HP', 'HK', 'LK', 'cHK'] },
  skilled: { range: 95,  react: 11, pGuard: 0.72,  pAA: 0.75, pPunish: 0.92, poke: 0.03,  jump: 0.004, combo: 0.9,  special: 0.008, back: 0.1,  dash: 0.01, smart: 0.2, gc: 0.08, ex: 0.3, mashOut: 0.55, throw: 0.04, pokes: ['LK', 'cLK', 'LP', 'HP', 'cLK'] },
};

const REACH = { LP: 92, HP: 108, LK: 104, HK: 112, cLP: 88, cLK: 108, cHK: 118, cHP: 80 };
const CKEY = { eL_n: ['sp'], eL_f: ['sp', 'fwd'], eL_d: ['sp', 'd'], eK_n: ['sk'], eK_f: ['sk', 'fwd'], eK_d: ['sk', 'd'] };
const BTN = { LP: ['lp'], HP: ['hp'], LK: ['lk'], HK: ['hk'], cLP: ['lp', 'd'], cHP: ['hp', 'd'], cLK: ['lk', 'd'], cHK: ['hk', 'd'] };

// 리그가 올라갈수록 컴퓨터가 조금씩 더 날카로워진다(반응 빨라지고, 막기·응징·콤보↑).
// 부품 성능이 아니라 '실력'을 올리는 쪽이라 막누르기는 2단계부터 응징당한다. 판정 창(막기·받아치기)은 그대로.
// 리그 손 조절표 (12/2 균형: design/balance_20261202.md). 숫자만 고치면 됨.
//  lv     : 리그 기본 날카로움 · boss: 보스 덧셈. 상대마다 data.js CAREER 의 sharp 를 더함(그 상대만 더 날카롭게/무디게)
//  off    : lv 1 마다 공격 버릇이 느는 비율 — 견제·필살·잡기를 더 자주 (사람이 「더 세다」고 느끼는 건 막기보다 이쪽)
//  readLv : 이 lv 부터 헛손질 읽기(막누르기를 막고 기다렸다 응징 — 탑 6층과 같은 것)
//  proLv  : 이 lv 부터 고수 버릇(막기 자세 반대로 치기 smart · 막고 밀치기 gc · 강화 필살 ex)을 lv 1 에 걸쳐 섞음
export const TIER_TUNE = { lv: { t1: 0, t2: 0.6, t3: 1.2, t4: 1.8 }, boss: 0.3, off: { poke: 0.25, special: 0.6, throw: 0.3 }, readLv: 0.85, proLv: 1.5, pro: { smart: 0.25, gc: 0.12, ex: 0.45 } };
export function tierOver(styleName, tier, boss, sharp = 0) {
  const b = STYLES[styleName] || STYLES.rusher, U = TIER_TUNE;
  const base = (U.lv[tier] || 0) + (boss ? U.boss : 0), lv = base + sharp;
  if (lv <= 0 && !sharp) return {};
  // 리그가 오를수록 '막기·응징'에 최소 기준선이 생긴다. 공격형(speedy·rusher)도 2단계부터는
  // 막누르기를 막고 헛친 걸 응징하게 됨 → 막누르기는 2단계부터 진다. (판정 창·부품 성능은 그대로 = 실력>스탯)
  const gFloor = { t2: 0.47, t3: 0.53, t4: 0.58 }[tier] || 0;
  const pFloor = { t2: 0.57, t3: 0.63, t4: 0.69 }[tier] || 0;
  const o = {
    react: Math.max(8, Math.round(b.react - lv * 1.6)),
    pGuard: Math.max(0.1, Math.min(0.9, Math.max(gFloor, b.pGuard + lv * 0.05))),
    pPunish: Math.max(0.15, Math.min(0.96, Math.max(pFloor, b.pPunish + lv * 0.05))),
    pAA: Math.max(0.05, Math.min(0.85, b.pAA + lv * 0.05)),
    combo: Math.max(0.1, Math.min(0.95, b.combo + lv * 0.06)),
    mashOut: Math.max(0.1, Math.min(0.8, b.mashOut + lv * 0.04)),
  };
  // 도망 성향이 큰 상대(speedy·counter)는 상위 리그에서 덜 도망쳐 코너 몰이를 당하지 않음
  if (tier !== 't1') o.back = Math.min(b.back, tier === 't2' ? 0.15 : 0.1);
  if (lv > 0) for (const [k, v] of Object.entries(U.off)) o[k] = b[k] * (1 + v * lv);
  if (base >= U.readLv) o.read = 1; // 리그 기준으로 켬 (그 상대만 무디게 해도 막누르기는 안 통함)
  if (lv > U.proLv) { const t = Math.min(1, lv - U.proLv); for (const [k, v] of Object.entries(U.pro)) { const cur = b[k] ?? 0; if (v > cur) o[k] = cur + (v - cur) * t; } }
  return o;
}

// 탑(design/tower.md 1절): 층이 오를수록 컴퓨터의 손만 날카로워진다. 부품 숫자는 안 부풀림, 막기·받아치기 창도 그대로.
// lv: 1층 0.3 → 30층 2.1(세계 챔피언 보스와 같음) → 60층 3.0 에서 멈춤. 층지기는 +0.5(3.2 까지).
// 반응은 8프레임 밑으로 안 내려감(사람이 받아칠 수 있는 한계).
export const KEEPER_LV = 0.5; // 층지기는 그 층보다 이만큼 더 날카롭고(12/2: 0.3 → 0.5, 다만 3.2 를 넘지 않음), 체력이 40% 밑으로 내려가면 「진심」(견제·필살이 잦아짐)
export const floorLv = (floor, keeper) => Math.min(3.2, Math.min(3.0, 0.3 + (Math.max(1, floor) - 1) * 0.062) + (keeper ? KEEPER_LV : 0));
export const FLOOR_TUNE = { dull: [4, 0.12, 0.25, 0.2], e0: 1.5, sharp: { pGuard: 0.85, pAA: 0.85, pPunish: 0.96, combo: 0.95, mashOut: 0.8, custom: 0.8 }, smart: 0.42, gc: 0.2, ex: 0.5 };
export function floorOver(styleName, floor, keeper = false) {
  const b = STYLES[styleName] || STYLES.rusher, lv = floorLv(floor, keeper), U = FLOOR_TUNE;
  // 바닥선: tierOver 의 t2(lv 0.6)·t3(1.2)·t4(1.8) 값을 lv 로 이은 것. 6층부터 막누르기를 막고 응징
  const gFloor = lv >= 0.6 ? Math.min(0.7, 0.41 + 0.1 * lv) : 0, pFloor = lv >= 0.6 ? Math.min(0.82, 0.51 + 0.1 * lv) : 0;
  const o = {
    react: Math.max(8, Math.round(b.react - lv * 1.6)),
    pGuard: Math.min(0.9, Math.max(gFloor, b.pGuard + lv * 0.05)),
    pPunish: Math.min(0.96, Math.max(pFloor, b.pPunish + lv * 0.05)),
    pAA: Math.min(0.85, b.pAA + lv * 0.05),
    combo: Math.min(0.95, b.combo + lv * 0.06),
    mashOut: Math.min(0.8, b.mashOut + lv * 0.04),
    back: lv >= 1.2 ? Math.min(b.back, 0.1) : lv >= 0.6 ? Math.min(b.back, 0.15) : b.back,
  };
  // 1~5층은 손이 무디다(첫 묶음은 배우는 곳): 반응 느리고 덜 막고 덜 응징. 1층에서 가장 무디고 6층에서 0
  if (lv < 0.6) { const d = (0.6 - lv) / 0.3, [dr, dg, dp, dc] = U.dull; o.react = Math.round(o.react + dr * d); o.pGuard = Math.max(0.1, o.pGuard - dg * d); o.pPunish = Math.max(0.15, o.pPunish - dp * d); o.combo = Math.max(0.1, o.combo - dc * d); }
  // 6층부터: 헛손질 읽기(막누르기가 안 통함)
  else o.read = 1;
  // 25층쯤부터 44층까지: 어느 성향이든 막기·대공·응징·콤보가 고수 위로 조금씩 올라감(성향의 거리·견제 버릇은 그대로)
  const e = Math.max(0, Math.min(1, (lv - U.e0) / (3 - U.e0)));
  if (e > 0) for (const [k, v] of Object.entries(U.sharp)) { const cur = o[k] ?? b[k] ?? 0.5; if (v > cur) o[k] = cur + (v - cur) * e; }
  // 40층부터 고수(skilled)의 읽기(smart)·막고 받아치기(gc)·강화 필살(ex)을 섞음
  if (keeper) o.rage = { at: 0.4, ai: { poke: b.poke * 1.6, special: b.special * 2.2 } };
  if (lv > 2.4) { const t = Math.min(1, (lv - 2.4) / 0.6); o.smart = (b.smart || 0) + (U.smart - (b.smart || 0)) * t; o.gc = (b.gc ?? 0.02) + (U.gc - (b.gc ?? 0.02)) * t; o.ex = (b.ex ?? 0.2) + (U.ex - (b.ex ?? 0.2)) * t; }
  return o;
}
// 올린 사람이 고르는 성향 기울기: 각 -1·0·1 → STYLES 값 ±20% (손의 날카로움은 못 건드림)
export function biasOver(styleName, bias = {}) {
  const b = STYLES[styleName] || STYLES.rusher, o = {};
  for (const k of ['jump', 'throw', 'special']) if (bias[k]) o[k] = b[k] * (1 + 0.2 * Math.sign(bias[k]));
  return o;
}

// 리그 상대 실력 = 리그 기준(tierOver) + 그 상대의 sharp + 처음 상대 봐주기(CAREER.easy.ai, 1단계 앞쪽만) + 그 상대만의 버릇(CAREER.ai) + 보스 「진심」(CAREER.rage)
export function careerOver(c) { return { ...tierOver(c.style, c.tier, c.boss, c.sharp || 0), ...((c.easy && c.easy.ai) || {}), ...(c.ai || {}), ...(c.rage ? { rage: c.rage } : {}) }; }
// 체력·위력 배율 → Fight 상대 cfg 에 넣음. 처음 상대 봐주기(easy: 1 보다 작음) / 보스 몸집(tough: 1 보다 큼, 보스만)
export function careerCfg(c) { const m = c.easy || c.tough; return m ? { hpMul: m.hp, dmgMul: m.dmg } : {}; }

export function makeAI(styleName, seed = 3, over = {}) {
  const SB = { ...(STYLES[styleName] || STYLES.rusher), ...over }, R = rng(seed);
  // 막누르기를 읽었을 때의 손버릇: 거북이처럼 (막기·응징은 read 만큼, 거리 두기, 섣불리 안 뜀·안 달림·안 지름)
  const SM = SB.read ? { ...SB, pGuard: Math.max(SB.pGuard, SB.read), pPunish: Math.max(SB.pPunish, SB.read), poke: Math.min(SB.poke, 0.025), range: Math.max(SB.range, 125), back: Math.max(SB.back, 0.2),
    jump: Math.min(SB.jump, 0.001), dash: 0, special: Math.min(SB.special, 0.006), mashOut: Math.max(SB.mashOut ?? 0.4, 0.55), throw: Math.min(SB.throw, 0.015) } : SB;
  const m = { q: [], uid: 0, seen: 0, react: false, nextStance: 0, guard: false, low: false, pun: 0, aaFor: null, atks: 2, lows: 1, wasBlock: false };
  const press = (keys, hold = 2, after = 0) => { for (let i = 0; i < hold; i++) m.q.push(keys); for (let i = 0; i < after; i++) m.q.push([]); };
  // 직접 만든 기술(기술 공방): L·; 칸(eL_*·eK_*)과 ↓↓ 칸에 넣은 것도 고른다. (LP·HP·LK·HK 자리는 견제로 저절로 나감)
  // 닿는 거리·준비 프레임은 balance() 가 낸 값(mv.info)을 그대로 읽음. 직접 만든 기술이 없는 로봇은 난수를 한 번도 더 안 씀 → 예전 싸움과 똑같음.
  const customs = me => {
    if (m.cmSrc !== me.customMoves) {
      m.cmSrc = me.customMoves;
      m.cm = Object.entries(me.customMoves || {}).filter(([s]) => CKEY[s] || s === '22P' || s === '22K').map(([slot, mv]) => ({
        slot, mv, key: CKEY[slot], range: mv.info.reach + (mv.info.travelHit || 0) + (mv.limb[0] === 'l' ? 18 : 12) + ((me.st.reach && me.st.reach[mv.limb]) || 0),
        startup: Math.ceil(mv.info.startup * ((me.st[mv.limb] || {}).spd || 1)) + (CKEY[slot] ? 0 : 5), fast: mv.info.startup * ((me.st[mv.limb] || {}).spd || 1) <= 9.5,
      }));
    }
    return m.cm;
  };
  const useC = c => { m.q = []; if (c.key) press(c.key, 2); else { press(['d'], 2); press([], 2); press(['d', c.slot === '22P' ? 'lp' : 'lk'], 2); } };
  const pc = SB.custom ?? 0.5;
  // 보스 「진심」: 체력이 rage.at(0~1) 밑으로 내려가면 그 판 끝까지 rage.ai 손으로 바뀜 (한 번 알림 → 화면에 한 줄)
  const SR = SB.rage ? { ...SB, ...SB.rage.ai } : null;
  return (fight, me, opp) => {
    let S = SB;
    if (SR && fight.phase === 'fight' && me.hp > 0 && me.hp <= me.st.maxHp * SB.rage.at) { S = SR; if (m.rageRound !== fight.round) { m.rageRound = fight.round; fight.emit({ t: 'rage', who: me.idx }); } }
    const out = {};
    const fk = me.f > 0 ? 'r' : 'l', bk = me.f > 0 ? 'l' : 'r';
    const set = keys => { for (const k of keys) { if (typeof k === 'object') Object.assign(out, k); else out[k === 'fwd' ? fk : k === 'back' ? bk : k] = true; } return out; };
    const pickSp = (tags, allowSu = false) => { const L = me.specials.map((e, i) => ({ e, i })).filter(({ e }) => (!tags || tags.includes(e.tag)) && (e.su ? allowSu && me.meter >= 100 : true)); return L.length ? L[(R() * L.length) | 0].i : -1; };
    const aim = (idx) => { const ex = me.meter >= 33 && R() < (S.ex ?? 0.2) && !me.specials[idx].su; m.q.push([{ aim: idx, aimEx: ex }], [{ aim: idx, aimEx: ex }], []); };
    if (fight.phase !== 'fight') { m.q = []; return out; }
    const F = fight.frame, dist = Math.abs(opp.x - me.x);
    // 맞힌 기술은 필살로 캔슬
    if (me.state === 'attack' && me.confirm && me.mv.cancel && !me.mv.sp && !m.comboTried) {
      m.comboTried = true;
      const cc = me.mv.custom ? [] : customs(me).filter(c => c.key && dist < c.range);
      if (cc.length && R() < pc * S.combo) { useC(cc[(R() * cc.length) | 0]); return set(m.q.shift()); }
      if (R() < S.combo) { const i = pickSp(['lunge', 'multi', 'blast', 'slide', 'spin', 'stun', 'rise', 'armor'], R() < 0.4); if (i >= 0) { m.q = []; aim(i); } }
    }
    if (me.state !== 'attack') m.comboTried = false;
    if (m.q.length) return set(m.q.shift());
    // 읽기(S.read, 탑 층에서만): 상대가 헛손질을 자꾸 하면(안 닿는 기술을 5초 안에 2번) 막누르기로 보고
    // 막기 자세를 굳히고 잡기 거리 밖에서 기다렸다가 응징한다. 닿을 때만 치는 상대에게는 켜지지 않음.
    if (S.read) {
      if (opp.state === 'attack') { if (opp.moveUid !== m.auid) { if (m.auid && !m.aok) (m.at = m.at || []).push(F); m.auid = opp.moveUid; m.aok = false; } if (opp.confirm) m.aok = true; }
      else if (m.auid) { if (!m.aok) (m.at = m.at || []).push(F); m.auid = 0; }
      if (m.at && m.at.length > 3) m.at.shift();
    }
    const mash = S.read && m.at && m.at.length >= 2 && F - m.at[m.at.length - 2] < 300;
    if (mash) S = SM;
    const threat = opp.state === 'attack' && !opp.recovering() && dist < 270;
    if (threat && opp.moveUid !== m.uid) { m.uid = opp.moveUid; m.seen = F; m.react = R() < S.pGuard + 0.15; m.atks++; if (opp.mv.lvl === 'low') m.lows++; }
    if (threat && opp.mv.su && opp.moveUid !== m.suUid) { m.suUid = opp.moveUid; m.react = R() < S.pGuard + 0.3; m.seen = F - S.react; }
    const reacted = threat && F - m.seen >= S.react;
    const height = () => { if (reacted) { const l = opp.mv.lvl; if (l === 'low') return true; if (l === 'over') return false; } if (opp.air) return false; return m.low; };
    if (me.state === 'block') { m.wasBlock = true; if (me.meter >= 50 && R() < (S.gc ?? 0.02)) return set(['hp', 'hk']); return set(height() ? ['back', 'd'] : ['back']); }
    if (!me.canAct()) return out;

    // 헛친 것 응징
    if (opp.state === 'attack' && opp.recovering()) {
      if (opp.moveUid !== m.pun) { m.pun = opp.moveUid; m.willPunish = R() < S.pPunish; m.punSeen = F; }
      const left = opp.tl.total - opp.mf;
      if (m.wasBlock) { m.punSeen = -99; m.willPunish = m.willPunish || R() < S.pPunish; }
      if (m.willPunish && F - m.punSeen >= Math.min(S.react, 7) && left > 3) {
        m.wasBlock = false;
        m.willPunish = false;
        const cp = customs(me).filter(c => dist < c.range && c.startup + 1 <= left);
        if (cp.length && R() < pc) { useC(cp.reduce((a, b) => b.mv.dmg > a.mv.dmg ? b : a)); return set(m.q.shift()); }
        if (me.meter >= 100 && me.st.canSuper && R() < 0.5 && dist < 150) { const i = pickSp(['multi', 'blast', 'grab', 'lunge'], true); if (i >= 0 && me.specials[i].su) { aim(i); return set(m.q.shift()); } }
        if (R() < 0.35 && dist < 140) { const i = pickSp(['lunge', 'blast', 'multi', 'slide']); if (i >= 0) { aim(i); return set(m.q.shift()); } }
        if (dist < 64 && R() < 0.3) { press(['fwd', 'hp'], 2); return set(m.q.shift()); }
        if (left >= 10 && dist < REACH.HP + 4) { press(BTN.HP, 2); return set(m.q.shift()); }
        if (left >= 6 && dist < REACH.LK + 4) { press(BTN.LK, 2); return set(m.q.shift()); }
        if (dist < REACH.cLK + 4) { press(BTN.cLK, 2); return set(m.q.shift()); }
        if (left >= 12 && dist < 190) { const i = pickSp(['lunge', 'slide', 'dive', 'multi']); if (i >= 0) { aim(i); return set(m.q.shift()); } }
        if (left >= 18 && dist < 230 && !mash) { press(['fwd'], 1); press([], 1); press(['fwd'], 1); press([], 5); press(BTN.HP, 2); return set(m.q.shift()); }
      }
    }
    // 막고 나서 바로 짧게 끊어치기
    if (m.wasBlock) { m.wasBlock = false; if (dist < 100 && R() < (S.mashOut ?? 0.4)) { press(m.lows / m.atks > 0.4 ? BTN.cLP : BTN.LP, 2); return set(m.q.shift()); } }
    // 대공
    if (opp.air && !me.air && dist < 220 && opp.state !== 'fall') {
      if (m.aaFor !== opp.jumpId) { m.aaFor = opp.jumpId; m.aa = R() < S.pAA; m.aaSeen = F; }
      if (m.aa && F - m.aaSeen >= S.react && dist < 135) {
        m.aa = false;
        const i = pickSp(['rise']);
        if (i >= 0 && R() < 0.6) aim(i); else press(BTN.cHP, 2);
        return set(m.q.shift());
      }
      if (F - m.aaSeen >= S.react && R() < S.pGuard) return set(['back']);
    }
    // 막기 자세
    if (F >= m.nextStance) { m.nextStance = F + 10 + (R() * 22 | 0); m.guard = R() < S.pGuard; m.low = R() < Math.min(0.85, Math.max(0.15, m.lows / m.atks + 0.1)); }
    if (threat && (m.guard || (m.react && reacted))) return set(height() ? ['back', 'd'] : ['back']);
    const proj = fight.projs.find(q => q.owner !== me.idx && Math.abs(q.x - me.x) < 300 && Math.sign(me.x - q.x) === Math.sign(q.vx));
    if (proj) {
      if (proj !== m.lastProj) { m.lastProj = proj; m.pb = R() < S.pGuard + 0.25; m.ps = F; }
      if (m.pb && F - m.ps >= S.react * 0.6) return set(['back']);
    }
    // 고수: 상대 막기 자세를 보고 반대로 친다 (서서 막으면 아래, 앉아 막으면 점프·잡기)
    if (S.smart && opp.blocking && R() < S.smart) {
      if (dist < 62) { press(['fwd', 'hp'], 2); return set(m.q.shift()); }
      const crouching = opp.held && opp.held.down;
      if (!crouching && dist < REACH.cLK) { press(BTN.cLK, 2); return set(m.q.shift()); }
      if (crouching && dist > 110 && dist < 260) { press(['u', 'fwd'], 3); m.jumpIn = true; return set(m.q.shift()); }
      if (crouching && dist < 110) return set(['fwd']);
    }
    // 공격
    if (dist < 64 && ['block', 'idle', 'crouch', 'walk'].includes(opp.state) && R() < S.throw) { press(['fwd', 'hp'], 2); return set(m.q.shift()); }
    if (me.meter >= 100 && me.st.canSuper && R() < 0.01) { const i = pickSp(dist < 120 ? null : ['proj', 'lunge', 'multi'], true); if (i >= 0 && me.specials[i].su) { aim(i); return set(m.q.shift()); } }
    if (dist > 260 && R() < S.special * 2.5) { const i = pickSp(['proj', 'quake', 'dive']); if (i >= 0) { aim(i); return set(m.q.shift()); } }
    if (dist < 70 && ['block', 'crouch'].includes(opp.state) && R() < S.special * 2) { const i = pickSp(['grab']); if (i >= 0) { aim(i); return set(m.q.shift()); } }
    if (dist < 170 && R() < S.special) { const i = pickSp(['lunge', 'hop', 'slide', 'armor', 'spin', 'stun', 'blast', 'multi', 'proj', 'quake', 'dive']); if (i >= 0) { aim(i); return set(m.q.shift()); } }
    if (dist < 130 && opp.state === 'walk' && R() < S.special * 0.3) { const i = pickSp(['counter']); if (i >= 0) { aim(i); return set(m.q.shift()); } }
    if (R() < S.jump && dist < 300 && dist > 130) { press(['u', 'fwd'], 3); m.jumpIn = true; return set(m.q.shift()); }
    if (me.air && m.jumpIn && dist < 120) { m.jumpIn = false; press(R() < 0.5 ? ['hk'] : ['hp'], 2); return set(m.q.shift()); }
    const cn = customs(me);
    // 견제로는 빠른 기술(준비 9프레임 이하)을 주로. 느리고 큰 기술은 응징 때 쓰고, 견제로는 가끔만(4번에 1번)
    if (cn.length && dist < 190 && R() < S.poke * pc * 1.6) { const c = cn[(R() * cn.length) | 0]; if (dist < c.range + 4 && (c.fast || R() < 0.25)) { useC(c); return set(m.q.shift()); } }
    if (dist < 170 && R() < S.poke) {
      const c = S.pokes[(R() * S.pokes.length) | 0];
      if (dist < (REACH[c] || 100) + 8) { press(BTN[c], 2); return set(m.q.shift()); }
    }
    if (m.guard && dist < 150) return set(m.low ? ['back', 'd'] : ['back']);
    if (dist > S.range + 25) {
      if (R() < S.dash && dist > 220) { press(['fwd'], 1); press([], 1); press(['fwd'], 1); return set(m.q.shift()); }
      return set(['fwd']);
    }
    if (dist < S.range - 30 && R() < S.back + 0.3) return set(['back']);
    return out;
  };
}

export function makeMasher(seed = 5) {
  const R = rng(seed); let cur = {}, hold = 0;
  return (fight, me) => {
    if (hold-- > 0) return cur;
    cur = {}; hold = 2 + (R() * 4 | 0);
    if (R() < 0.55) cur[['lp', 'hp', 'lk', 'hk'][(R() * 4) | 0]] = true;
    if (R() < 0.5) cur[me.f > 0 ? 'r' : 'l'] = true;
    if (R() < 0.06) cur.u = true;
    if (R() < 0.12) cur.d = true;
    if (R() < 0.05) cur.sp = true;
    if (R() < 0.03) cur.sk = true;
    return cur;
  };
}
