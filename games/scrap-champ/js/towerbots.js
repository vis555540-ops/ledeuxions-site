// 탑에 넣어 둔 로봇 (design/tower.md 4절, plan T3). 화면 코드 없음 → node 시험에서도 읽힘.
// 서버가 없거나 꺼져도 이 표로 끝없이 올라간다. 사람 로봇이 아니니 화면에 🌍 를 붙이지 않는다.
//   towerBlock(cls, block, seed) → 5층 묶음: 1~4층 = CAREER·NPCS 부품 조합 변주, 5층 = 층지기(손으로 만든 보스)
//   같은 씨앗이면 같은 묶음. 모든 로봇은 validateBuild 를 통과하고 그 체급 무게 띠 안.
import { CAREER, NPCS, PARTS, SLOTS, SLOT_TYPE } from './data.js';
import { P } from './rig.js';
import { exportBuild, validateBuild, buildWeight, classCap, PAINTS, botNameOf } from './ghost.js';

export function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; }; }
export function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) || 1; }
// 주 번호: 월요일 00시(UTC)에 바뀜
export const weekNo = (ms = Date.now()) => Math.floor((ms / 86400000 + 3) / 7);
// 사람마다 다르게, 한 주 동안은 같게 (3절)
export const blockSeed = (key, week, cls, block) => hash(`${key}|${week}|${cls}|${block}`);
export const BLOCK = 5;
export const floorOf = (block, i) => block * BLOCK + i + 1;      // 묶음 0 의 첫 층 = 1층
export const isKeeperFloor = f => f % BLOCK === 0;

// ── 우리가 만든 기술 (기술 공방에서 만들 수 있는 자세 그대로). 이름은 우리 글자라 화면에 나와도 됨.
const mv = (name, limb, ai, keys) => ({ name, limb, ai, keys: keys.map(([p, t]) => ({ p: P(p), t })) });
export const MOVE_LIB = {
  straight: mv(['고철 곧은 주먹', 'Scrap Straight'], 'aB', 1, [[{ aB: [0.1, 2.4], lean: -0.1 }, 7], [{ aB: [1.65, 0.05], lean: 0.4, dx: 10 }, 4], [{ aB: [1.2, 0.6], lean: 0.25, dx: 6 }, 5]]),
  hook: mv(['돌려치기', 'Round Hook'], 'aB', 1, [[{ lean: -0.15, aB: [1.0, 2.4], dx: -4 }, 6], [{ lean: 0.45, aB: [1.5, 0.9], dx: 10 }, 4], [{ lean: 0.2, aB: [1.0, 1.4] }, 5]]),
  hammer: mv(['내려찍기', 'Hammer Down'], 'aF', 1, [[{ lean: -0.35, aF: [2.9, 0.4], aB: [3.0, 0.3] }, 9], [{ lean: 0.55, aF: [1.2, 0.2], aB: [1.3, 0.2], dx: 12 }, 4], [{ lean: 0.3, aF: [0.9, 1.0] }, 6]]),
  upper: mv(['올려치기', 'Scoop Upper'], 'aB', 1, [[{ lean: 0.35, aB: [0.3, 1.0], dx: 4 }, 4], [{ lean: 0.05, aB: [2.75, 0.1] }, 4], [{ aB: [1.6, 1.0] }, 6]]),
  jab: mv(['톡톡 잽', 'Tap Jab'], 'aF', 1, [[{ aF: [0.45, 2.0] }, 3], [{ lean: 0.24, aF: [1.55, 0.02], dx: 5 }, 3], [{ aF: [1.0, 1.0] }, 3]]),
  slam: mv(['몸통 밀치기', 'Body Shove'], 'aF', 1, [[{ lean: -0.3, aF: [0.2, 2.2], aB: [-0.6, 1.6], dx: -6 }, 6], [{ lean: 0.6, dx: 18, aF: [1.3, 0.3], aB: [1.2, 0.4] }, 5], [{ lean: 0.3, dx: 8 }, 6]]),
  knee: mv(['무릎 펴 차기', 'Snap Kick'], 'lF', 1, [[{ lF: [1.6, -2.2], lean: -0.1 }, 5], [{ lF: [1.5, -0.1], lean: -0.2, dx: 8 }, 4], [{ lF: [0.8, -0.8] }, 5]]),
  high: mv(['높이 차기', 'High Kick'], 'lB', 1, [[{ lean: -0.1, lB: [0.5, -1.7] }, 7], [{ lean: -0.4, lF: [0.05, -0.05], lB: [2.05, -0.15] }, 4], [{ lB: [0.6, -0.8] }, 6]]),
  sweep: mv(['바닥 쓸기', 'Floor Sweep'], 'lF', 1, [[{ lean: 0.35, lF: [1.0, -1.2], lB: [0.35, -2.1], dx: 4 }, 4], [{ lean: 0.6, lF: [1.72, -0.05], lB: [0.35, -2.1], dx: 6 }, 4], [{ lean: 0.35, lF: [1.25, -2.15], lB: [0.35, -2.1] }, 6]]),
};
const use = (key, slot, name) => ({ ...MOVE_LIB[key], slot, name: name || MOVE_LIB[key].name });

// ── 층지기 6대 (5·10·15·20·25·30층, 그 위는 돌려 씀). 얼굴 = assets/faces/keeper1~6.webp (이음)
// 부품·덧붙인 고철·직접 만든 기술을 손으로 골랐다. 체급 1(13kg) 안에 들게 만들고, 체급 2·3 에서는 고철을 더 덧댄다(fitClass).
const TIN_SHIELD = { mat: 'tin', polys: [{ mat: 'tin', pts: [[0, -5], [14, -11], [30, -12], [36, 0], [30, 12], [14, 11], [0, 5]] }], cracks: 0 };
export const KEEPERS = [
  { id: 'k1', face: 'keeper1', style: 'turtle', paint: '#8d969b', owner: ['졸린 경비 아저씨', 'The Sleepy Guard'], robot: ['꾸벅이', 'Nodder'],
    parts: { head: 'visor_head', core: 'drum_core', armF: 'pipe_arm', armB: 'iron_arm', legs: 'cart_legs', batt: 'car_batt' },
    attach: [{ type: 'shoulder', seg: 'torso', t: 0.7 }, { type: 'pipe', seg: 'faB', t: 0.8 }],
    custom: [use('straight', 'eL_n', ['손전등 찌르기', 'Flashlight Poke']), use('knee', 'eK_n', ['졸다 깬 발차기', 'Startled Kick'])],
    pre: ['경비 아저씨: "하암… 여긴 5층이야. 올라가려면 나부터…"', 'Guard: "Yaaawn… this is my floor. Up means through me…"'],
    win: ['경비 아저씨: "…잠이 확 깼네. 올라가 봐."', 'Guard: "…Well, I\'m awake now. Go on up."'],
    lose: ['경비 아저씨: "밤 근무 삼십 년이야. 다시 와."', 'Guard: "Thirty years of night shifts. Come back."'] },
  { id: 'k2', face: 'keeper2', style: 'counter', paint: '#3ab07a', owner: ['초록 보자기 할머니', 'Granny Green-Kerchief'], robot: ['장바구니', 'Market Basket'],
    parts: { head: 'kettle_head', core: 'washer_core', armF: 'ladle_arm', armB: 'ladle_arm', legs: 'cart_legs', batt: 'moto_batt' },
    attach: [{ type: 'tin', seg: 'head', t: 0.6 }, { type: 'plate', seg: 'torso', t: 0.5 }],
    custom: [use('upper', 'eL_n', ['국자 올려치기', 'Ladle Lift']), use('hook', 'eL_f', ['고무장갑 따귀', 'Rubber-Glove Slap']), use('sweep', 'eK_d', ['마당 쓸기', 'Yard Sweep'])],
    pre: ['할머니: "밥은 먹고 다니니? 한 판 하고 가렴."', 'Granny: "Have you eaten? One round before you go."'],
    win: ['할머니: "아이고, 손이 야무지네. 조심히 올라가."', 'Granny: "My, what neat hands. Mind the stairs."'],
    lose: ['할머니: "덤비는 건 좋은데, 기다릴 줄도 알아야지."', 'Granny: "Good spirit — now learn to wait."'] },
  { id: 'k3', face: 'keeper3', style: 'rusher', paint: '#ff7b00', owner: ['고글 수리공', 'The Goggle Repairman'], robot: ['멍키스패너', 'Monkey Wrench'],
    parts: { head: 'traffic_head', core: 'boiler_core', armF: 'piston_arm', armB: 'drill_arm', legs: 'pogo_legs', batt: 'car_batt' },
    attach: [{ type: 'pipe', seg: 'faF', t: 0.9 }, { type: 'weight', seg: 'faB', t: 0.7 }],
    custom: [use('hammer', 'eL_n', ['스패너 내려찍기', 'Wrench Drop']), use('slam', 'eL_f', ['공구함 밀치기', 'Toolbox Shove']), use('knee', 'eK_n', ['튕겨 차기', 'Spring Kick'])],
    pre: ['수리공: "고장 난 데 없나 볼까? 내가 좀 두드려 보지!"', 'Repairman: "Anything loose? Let me tap around!"'],
    win: ['수리공: "허허, 잘 조였네. 흠잡을 데가 없어."', 'Repairman: "Ha! Tight work. Nothing to fix."'],
    lose: ['수리공: "나사 풀린 데가 보이는군. 조이고 와."', 'Repairman: "I see loose bolts. Tighten up."'] },
  { id: 'k4', face: 'keeper4', style: 'speedy', paint: '#ffbe0b', owner: ['번개머리 전기 기사', 'The Frizzy Electrician'], robot: ['찌릿이', 'Zappy'],
    parts: { head: 'dome_head', core: 'fridge_core', armF: 'spring_arm', armB: 'spring_arm', legs: 'rocket_legs', batt: 'solar_panel' },
    attach: [{ type: 'tin', seg: 'uaF', t: 0.5 }, { type: 'tin', seg: 'uaB', t: 0.5 }, { type: 'pipe', seg: 'shF', t: 0.8 }],
    custom: [use('jab', 'eL_n', ['전구 잽', 'Bulb Jab']), use('high', 'eK_f', ['감전 발차기', 'Live-Wire Kick']), use('hook', '22P', ['합선 훅', 'Short-Circuit Hook'])],
    pre: ['전기 기사: "지금 몇 볼트게? 직접 맞아 보면 알아!"', 'Electrician: "Guess the voltage? You\'ll find out!"'],
    win: ['전기 기사: "차단기가 내려갔네! 대단해!"', 'Electrician: "You tripped my breaker! Brilliant!"'],
    lose: ['전기 기사: "찌릿했지? 접지부터 하고 와."', 'Electrician: "Tingly? Ground yourself first."'] },
  { id: 'k5', face: 'keeper5', style: 'boss', paint: '#bc4b2b', owner: ['종 치는 아저씨', 'The Bell Ringer'], robot: ['땡땡이', 'Ding-Dong'],
    parts: { head: 'buoy_head', core: 'engine_core', armF: 'anchor_arm', armB: 'iron_arm', legs: 'cart_legs', batt: 'car_batt' },
    attach: [{ type: 'weight', seg: 'faF', t: 0.9 }],
    custom: [use('hammer', 'eL_n', ['종 치기', 'Ring the Bell']), use('slam', 'eL_f', ['종소리 밀치기', 'Toll Shove']), use('sweep', 'eK_d', ['발 구르기', 'Stomp Sweep'])],
    pre: ['종 아저씨: "종이 울리면 시작이야. 땡!"', 'Bell Ringer: "When the bell rings, we start. Ding!"'],
    win: ['종 아저씨: "오늘 종은 네가 쳤구나. 허허."', 'Bell Ringer: "You rang the bell today. Heh."'],
    lose: ['종 아저씨: "종소리는 끝까지 들어야지."', 'Bell Ringer: "Always hear the bell out."'] },
  { id: 'k6', face: 'keeper6', style: 'boss', paint: '#9b5de5', owner: ['탑 주인 할머니', 'The Tower Keeper'], robot: ['꼭대기', 'Topfloor'],
    parts: { head: 'visor_head', core: 'safe_core', armF: 'drill_arm', armB: 'anchor_arm', legs: 'rocket_legs', batt: 'solar_panel' },
    attach: [{ type: 'forged', seg: 'faF', t: 0.6, shape: TIN_SHIELD }, { type: 'plate', seg: 'torso', t: 0.5 }],
    custom: [use('straight', 'eL_n', ['열쇠 찌르기', 'Key Thrust']), use('hammer', 'eL_d', ['문 닫기', 'Shut the Door']), use('high', 'eK_n', ['계단 차기', 'Stair Kick']), use('sweep', 'eK_d', ['빗자루 쓸기', 'Broom Sweep'])],
    pre: ['탑 주인 할머니: "여기까지 왔구나. 이 탑은 내가 고철로 쌓았단다."', 'Tower Keeper: "So you made it. I stacked this tower from scrap myself."'],
    win: ['탑 주인 할머니: "호호, 위에도 층이 많단다. 계속 가 보렴."', 'Tower Keeper: "Hoho, there are many floors above. Keep climbing."'],
    lose: ['탑 주인 할머니: "탑은 어디 안 가. 고치고 다시 오렴."', 'Tower Keeper: "The tower isn\'t going anywhere. Mend and return."'] },
];
export const keeperOf = floor => KEEPERS[(Math.floor(floor / BLOCK) - 1 + KEEPERS.length * 1000) % KEEPERS.length];

// ── 1~4층 바탕: 리그 상대 19대 + 길거리 상대의 부품 조합 그대로 (보스 성향은 사람이 고를 수 있는 4개 중 하나로)
const BOSS_AS = { c4: 'rusher', d5: 'rusher', r5: 'turtle', w5: 'counter' };
export const BASES = [...CAREER, ...NPCS].map(c => ({ id: c.id, parts: { ...c.parts }, style: c.style === 'boss' ? BOSS_AS[c.id] || 'rusher' : c.style }));
const byType = t => Object.keys(PARTS).filter(id => PARTS[id].type === t && !PARTS[id].bossOnly && !PARTS[id].foeOnly); // 보스·상대 전용 부품은 탑에 안 나옴
const PADS = [['plate', 'torso', 0.5], ['tire', 'torso', 0.3], ['weight', 'faB', 0.7], ['shoulder', 'uaF', 0.4], ['plate', 'thF', 0.5], ['weight', 'faF', 0.7], ['tire', 'shB', 0.5], ['plate', 'head', 0.5], ['shoulder', 'uaB', 0.4], ['pipe', 'faF', 0.8], ['tin', 'thB', 0.5]];
const PAD_M = { plate: 0.8, tire: 1.4, weight: 1.8, shoulder: 1.2, pipe: 0.6, tin: 0.4 };
const HEAVY = { core: 'safe_core', legs: 'tread_legs', head: 'visor_head', batt: 'car_batt' };

// 그 체급 무게 띠(앞 체급 한도 초과 ~ 이 체급 한도 이하) 안으로 맞춤: 무거우면 고철을 떼거나 가벼운 부품으로, 가벼우면 고철을 덧댐
export function fitClass(build, cls, R) {
  const b = { parts: { ...build.parts }, attach: build.attach.map(a => ({ ...a })), custom: build.custom };
  const cap = classCap(cls), lo = cls > 1 ? classCap(cls - 1) : 0, W = () => buildWeight(b);
  let guard = 0;
  while (W() > cap && guard++ < 40) {
    if (b.attach.length) { b.attach.pop(); continue; }
    let best = null; // 한 칸을 가장 가벼운 부품으로 (가장 많이 줄어드는 칸부터)
    for (const s of SLOTS) for (const id of byType(SLOT_TYPE[s])) { const w = buildWeight({ ...b, parts: { ...b.parts, [s]: id } }); if (!best || w < best.w) best = { s, id, w }; }
    b.parts[best.s] = best.id;
  }
  if (W() <= lo) {
    // 덧댈 수 있는 만큼(8개) 덧대도 모자라면 먼저 무거운 부품으로
    for (const s of ['core', 'legs', 'head', 'batt']) if (W() + (8 - b.attach.length) * 1.1 <= lo + 0.6) b.parts[s] = HEAVY[s];
    guard = 0;
    while (W() <= lo + 0.05 && b.attach.length < 8 && guard++ < 40) {
      const w = W(), left = 8 - b.attach.length, need = lo + 0.2 - w;
      let opts = PADS.filter(p => w + PAD_M[p[0]] <= cap && !b.attach.some(a => a.type === p[0] && a.seg === p[1]));
      const big = opts.filter(p => PAD_M[p[0]] * left >= need && PAD_M[p[0]] >= need / left); // 남은 칸으로 닿을 수 있는 크기만
      if (big.length) opts = big;
      if (!opts.length) break;
      const p = opts[(R() * opts.length) | 0];
      b.attach.push({ type: p[0], seg: p[1], t: p[2] });
    }
  }
  return b;
}

// 일반 층 로봇 하나: 바탕 + 부품 한두 칸 바꾸기 + (층이 오를수록) 우리 기술 한두 개 + 색·이름 낱말
const BOT_MOVES = [['straight', 'eL_n'], ['hook', 'eL_n'], ['upper', 'eL_n'], ['jab', 'eL_n'], ['hammer', 'eL_d'], ['slam', 'eL_f'], ['knee', 'eK_n'], ['high', 'eK_n'], ['sweep', 'eK_d'], ['hook', '22P']];
export function makeBot(base, cls, floor, seed) {
  const R = rng(seed);
  const parts = { ...base.parts };
  const nSwap = R() < 0.6 ? (R() < 0.3 ? 2 : 1) : 0;
  for (let k = 0; k < nSwap; k++) { const s = SLOTS[(R() * SLOTS.length) | 0], opts = byType(SLOT_TYPE[s]); parts[s] = opts[(R() * opts.length) | 0]; }
  const custom = [], nMove = R() < Math.min(0.85, 0.3 + floor * 0.02) ? (R() < 0.4 ? 2 : 1) : 0;
  for (let k = 0; k < nMove; k++) { const [key, slot] = BOT_MOVES[(R() * BOT_MOVES.length) | 0]; if (!custom.some(c => c.slot === slot)) custom.push(use(key, slot)); }
  const names = custom.map(c => c.name);
  const fitted = fitClass({ parts, attach: [], custom }, cls, R);
  const v = validateBuild(exportBuild(fitted));
  const bias = { jump: (R() * 3 | 0) - 1, throw: (R() * 3 | 0) - 1, special: (R() * 3 | 0) - 1 };
  const bn = [(R() * 32) | 0, (R() * 32) | 0];
  return { id: base.id, keeper: false, human: false, style: base.style, bias, paint: PAINTS[(R() * PAINTS.length) | 0], bn, robot: botNameOf(bn), build: v.build, wt: v.wt, moveNames: names, ok: v.ok, err: v.err };
}
export function makeKeeper(cls, floor, seed) {
  const k = keeperOf(floor), R = rng(seed);
  const fitted = fitClass({ parts: k.parts, attach: k.attach, custom: k.custom }, cls, R);
  const v = validateBuild(exportBuild(fitted));
  return { id: k.id, keeper: true, human: false, face: k.face, style: k.style, bias: {}, paint: k.paint, owner: k.owner, robot: k.robot, pre: k.pre, win: k.win, lose: k.lose, build: v.build, wt: v.wt, moveNames: k.custom.map(c => c.name), ok: v.ok, err: v.err };
}
// 5층 묶음. block 0 = 1~5층. 한 묶음 안에서 같은 바탕은 한 번만.
export function towerBlock(cls, block, seed) {
  const R = rng(seed), pool = BASES.slice(), floors = [];
  for (let i = 0; i < BLOCK; i++) {
    const f = floorOf(block, i), s = hash(`${seed}|${i}`);
    if (isKeeperFloor(f)) floors.push({ f, ...makeKeeper(cls, f, s) });
    else { const base = pool.splice((R() * pool.length) | 0, 1)[0]; floors.push({ f, ...makeBot(base, cls, f, s) }); }
  }
  return floors;
}
