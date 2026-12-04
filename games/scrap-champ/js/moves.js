// 기술: 키프레임(자세+프레임) 묶음. 필살기는 부품에서 옴. 직접 만든 기술은 balance() 로 값 자동 계산.
import { P, IDLE, CROUCH, JUMP, lerpPose, ease, fk } from './rig.js';

const C = o => ({ ...CROUCH, ...o });
const J = o => ({ ...JUMP, ...o });
const arm = (limb, a, extra = {}) => ({ [limb === 'aF' ? 'aF' : 'aB']: a, ...extra });

export const NORMALS = {
  LP: { name: ['약손', 'Light Punch'], limb: 'aF', keys: [{ p: P({ aF: [0.45, 2.0] }), t: 2 }, { p: P({ aF: [1.55, 0.02], lean: 0.24, dx: 5 }), t: 3, hold: 2 }], ai: 1, rec: 7, dmg: 4, hs: 15, bs: 11, kb: 4, lvl: 'high', cancel: true, chain: true },
  HP: { name: ['강손', 'Heavy Punch'], limb: 'aB', keys: [{ p: P({ aB: [0.15, 2.3], lean: 0.0 }), t: 5 }, { p: P({ aB: [1.6, 0.0], aF: [0.4, 2.1], lean: 0.38, dx: 12 }), t: 4, hold: 3 }], ai: 1, rec: 15, dmg: 9, hs: 19, bs: 14, kb: 9, lvl: 'high', cancel: true },
  LK: { name: ['약발', 'Light Kick'], limb: 'lF', keys: [{ p: P({ lF: [1.1, -1.9] }), t: 4 }, { p: P({ lF: [1.6, -0.1], lean: -0.12 }), t: 3, hold: 3 }], ai: 1, rec: 10, dmg: 5, hs: 15, bs: 11, kb: 6, lvl: 'mid', cancel: true },
  HK: { name: ['강발', 'Heavy Kick'], limb: 'lB', keys: [{ p: P({ lB: [0.5, -1.7], lean: -0.1 }), t: 7 }, { p: P({ lB: [2.05, -0.15], lF: [0.05, -0.05], lean: -0.4 }), t: 4, hold: 3 }], ai: 1, rec: 19, dmg: 10, hs: 20, bs: 13, kb: 13, lvl: 'high', cancel: false, r: 18 },
  cLP: { name: ['앉아 약손', 'Crouch LP'], limb: 'aF', base: 'c', keys: [{ p: C({ aF: [1.45, 0.08] }), t: 3, hold: 2 }], ai: 0, rec: 6, dmg: 3, hs: 13, bs: 9, kb: 4, lvl: 'mid', cancel: true, chain: true },
  cHP: { name: ['올려치기', 'Uppercut'], limb: 'aB', base: 'c', keys: [{ p: C({ aB: [0.3, 1.0] }), t: 3 }, { p: P({ aB: [2.75, 0.1], lF: [0.5, -0.6], lean: 0.05 }), t: 4, hold: 4 }], ai: 1, rec: 17, dmg: 9, hs: 20, bs: 13, kb: 6, lvl: 'mid', cancel: true, launch: true, r: 22, aa: true },
  cLK: { name: ['앉아 약발', 'Crouch LK'], limb: 'lF', base: 'c', keys: [{ p: C({ lF: [1.62, -0.25], lean: 0.45 }), t: 4, hold: 2 }], ai: 0, rec: 9, dmg: 4, hs: 13, bs: 9, kb: 5, lvl: 'low', cancel: true, chain: true },
  cHK: { name: ['쓸기', 'Sweep'], limb: 'lF', base: 'c', keys: [{ p: C({ lF: [1.0, -1.2] }), t: 3 }, { p: C({ lF: [1.72, -0.05], lean: 0.6, dx: 6 }), t: 4, hold: 4 }], ai: 1, rec: 24, dmg: 8, hs: 20, bs: 12, kb: 8, lvl: 'low', kd: true, r: 18 },
  jP: { name: ['점프 손', 'Jump Punch'], limb: 'aF', base: 'j', air: true, keys: [{ p: J({ aF: [1.95, 0.25], lean: 0.3 }), t: 4, hold: 9 }], ai: 0, rec: 3, dmg: 8, hs: 17, bs: 12, kb: 6, lvl: 'over' },
  jK: { name: ['점프 발', 'Jump Kick'], limb: 'lF', base: 'j', air: true, keys: [{ p: J({ lF: [1.95, -0.2], lean: -0.15 }), t: 4, hold: 11 }], ai: 0, rec: 3, dmg: 9, hs: 17, bs: 12, kb: 7, lvl: 'over', r: 18 },
};

// ───────── 공통 기술 (모든 로봇)
Object.assign(NORMALS, {
  fLK: { name: ['넘겨차기 (중단)', 'Overhead Kick'], limb: 'lF', keys: [{ p: P({ dy: -30, lF: [1.0, -1.8], lean: 0.1 }), t: 9 }, { p: P({ lF: [1.5, -0.3], lean: -0.1, dy: -8 }), t: 4, hold: 3 }], ai: 1, rec: 15, dmg: 7, hs: 18, bs: 11, kb: 7, lvl: 'over', r: 18 },
  bdA: { name: ['물러서며 치기', 'Retreat Jab'], limb: 'aB', keys: [{ p: P({ aB: [0.3, 2.0], lean: -0.2 }), t: 3 }, { p: P({ aB: [1.57, 0], lean: 0.3, dx: 8 }), t: 3, hold: 3 }], ai: 1, rec: 13, dmg: 7, hs: 17, bs: 12, kb: 10, lvl: 'high' },
  jHP: { name: ['점프 강손', 'Jump HP'], limb: 'aB', base: 'j', air: true, keys: [{ p: J({ aB: [2.4, 0.2], lean: 0.35 }), t: 6, hold: 8 }], ai: 0, rec: 3, dmg: 10, hs: 18, bs: 12, kb: 7, lvl: 'over', r: 18 },
  jHK: { name: ['점프 강발', 'Jump HK'], limb: 'lB', base: 'j', air: true, keys: [{ p: J({ lB: [1.65, -0.1], lean: -0.3 }), t: 6, hold: 9 }], ai: 0, rec: 3, dmg: 11, hs: 18, bs: 12, kb: 8, lvl: 'over', r: 20 },
  GC: { name: ['막고 밀치기', 'Guard Cancel'], limb: 'aF', keys: [{ p: P({ aF: [1.5, 0.1], aB: [1.4, 0.2], lean: 0.45, dx: 12 }), t: 3, hold: 4 }], ai: 0, rec: 20, dmg: 4, hs: 20, bs: 12, kb: 30, lvl: 'mid', kd: true, inv: [0, 8], r: 26, gc: true },
});

// ───────── 필살기 틀(아키타입). L = 쓰는 곳: aF aB lF lB hd(머리) bd(몸통)
const W = L => L === 'hd' ? { lean: -0.35, dx: -6 } : L === 'bd' ? { lean: -0.25, dx: -8, aF: [0.3, 1.8], aB: [0.2, 1.9] } : L[0] === 'a' ? { [L]: [0.1, 2.35], lean: -0.05 } : { [L]: [1.0, -1.9], lean: 0.1 };
const H = (L, up = 0) => {
  if (L === 'hd') return { lean: up > 0 ? 0.2 : 0.8, dx: 16, dy: up > 0 ? -40 : 0 };
  if (L === 'bd') return { lean: 0.5, dx: 18, aF: [1.3, 0.3], aB: [1.2, 0.4] };
  if (L[0] === 'a') return { [L]: up > 0 ? [2.8, 0.05] : up < 0 ? [1.1, 0.3] : [1.57, 0.02], lean: up > 0 ? 0.05 : 0.4, dx: 12 };
  return { [L]: up > 0 ? [2.3, -0.2] : up < 0 ? [1.3, -0.1] : [1.62, -0.08], lean: up > 0 ? -0.3 : -0.15 };
};
const GUARDP = P({ lean: 0.0, aF: [0.9, 2.2], aB: [0.7, 2.4], lF: [0.25, -0.3], lB: [-0.35, -0.15], dx: -4 });
export const ARCH = {
  lunge: (L, o) => ({ keys: [{ p: P(W(L)), t: o.st ?? 6 }, { p: P(H(L)), t: 4, hold: o.hold ?? 3 }], ai: 1, rec: o.rec ?? 22, dmg: o.dmg ?? 11, hs: 22, bs: 12, kb: 12, lvl: o.lvl ?? 'high', vx: [[0, o.dur ?? 10, o.spd ?? 7]], r: o.r ?? 18 }),
  rise: (L, o) => ({ keys: [{ p: C(W(L)), t: 2 }, { p: P({ ...H(L, 1), dy: -(o.h ?? 70), lF: L === 'lF' ? H(L, 1).lF : [0.1, -0.1], lB: [-0.1, -0.05] }), t: 6, hold: 5 }, { p: P({ dy: -30 }), t: 6 }], ai: 1, rec: o.rec ?? 22, dmg: o.dmg ?? 12, hs: 24, bs: 16, kb: 8, lvl: 'mid', launch: true, kd: true, inv: [0, o.inv ?? 6], r: 22, aa: true, hits: o.hits, every: 4 }),
  proj: (L, o) => ({ keys: [{ p: P(W(L)), t: o.st ?? 7 }, { p: P(H(L)), t: 3, hold: 6 }], ai: 1, rec: o.rec ?? 20, dmg: 0, proj: { spd: o.spd ?? 8, dmg: o.dmg ?? 7, r: o.r ?? 14, kind: o.kind ?? 'spring', life: o.life ?? 70, lvl: o.lvl ?? 'mid', hs: o.phs, kd: o.kd }, lvl: 'mid' }),
  multi: (L, o) => ({ keys: [{ p: P(W(L)), t: 6 }, { p: P(H(L)), t: 4, hold: o.hold ?? 16 }], ai: 1, rec: o.rec ?? 16, dmg: o.dmg ?? 3.4, hits: o.hits ?? 4, every: 5, hs: 14, bs: 10, kb: 3, lvl: 'mid', vx: o.spd ? [[6, 26, o.spd]] : null, r: 18, kdLast: o.kdLast }),
  blast: (L, o) => ({ keys: [{ p: P({ ...W(L), lean: -0.2 }), t: o.st ?? 10 }, { p: P({ ...H(L, -1), dx: 16 }), t: 4, hold: 4 }], ai: 1, rec: o.rec ?? 24, dmg: o.dmg ?? 13, hs: 24, bs: 13, kb: 12, lvl: 'mid', kd: true, r: o.r ?? 30, fx: o.fx ?? 'steam', armor: o.armor }),
  grab: (L, o) => ({ keys: [{ p: P(W(L)), t: 2 }, { p: P(H(L)), t: 3, hold: 4 }], ai: 1, rec: o.rec ?? 28, dmg: o.dmg ?? 14, grab: o.range ?? 72, r: 1, lvl: 'mid', fx: o.fx }),
  counter: (L, o) => ({ keys: [{ p: GUARDP, t: 2, hold: 22 }], ai: 0, rec: 16, dmg: o.dmg ?? 12, counter: [2, 24], lvl: 'mid', r: 1 }),
  hop: (L, o) => ({ keys: [{ p: P({ ...W(L), dy: -45 }), t: 9 }, { p: P({ ...H(L, -1), dy: -5 }), t: 5, hold: 3 }], ai: 1, rec: o.rec ?? 16, dmg: o.dmg ?? 9, hs: 20, bs: 12, kb: 8, lvl: 'over', vx: [[0, 13, 3]], r: 20 }),
  dive: (L, o) => ({ keys: [{ p: J({ dy: -55 }), t: 7 }, { p: J({ [L]: L[0] === 'l' ? [1.1, -0.15] : [1.2, 0.2], dy: -10, lean: -0.3 }), t: 6, hold: 4 }], ai: 1, rec: 14, dmg: o.dmg ?? 10, hs: 20, bs: 14, kb: 12, lvl: 'over', vx: [[2, 17, o.spd ?? 7]], r: 20, flame: true }),
  slide: (L, o) => ({ keys: [{ p: C({}), t: 4 }, { p: C({ lF: [1.65, -0.05], lean: 0.5, dx: 10 }), t: 3, hold: 10 }], ai: 1, rec: 20, dmg: o.dmg ?? 8, hs: 20, bs: 12, kb: 8, lvl: 'low', kd: true, vx: [[2, 16, 7.5]], r: 20 }),
  armor: (L, o) => ({ keys: [{ p: P({ ...W(L), aF: [0.3, 1.6], lean: -0.15 }), t: 12 }, { p: P({ ...H(L), lean: 0.4, dx: 14 }), t: 4, hold: 4 }], ai: 1, rec: 22, dmg: o.dmg ?? 10, hs: 22, bs: 14, kb: 28, lvl: 'mid', vx: [[4, 18, 4]], armor: 1, r: 26 }),
  spin: (L, o) => ({ keys: [{ p: P(W(L)), t: 5 }, { p: P(H(L)), t: 4, hold: 18 }], ai: 1, rec: 18, dmg: o.dmg ?? 2.8, hits: 5, every: 4, hs: 12, bs: 9, kb: 2, r: 30, lvl: o.lvl ?? 'mid' }),
  stun: (L, o) => ({ keys: [{ p: P(W(L)), t: o.st ?? 8 }, { p: P(H(L)), t: 3, hold: 4 }], ai: 1, rec: 22, dmg: o.dmg ?? 5, hs: 50, bs: 12, kb: 2, r: o.r ?? 28, fx: 'flash', lvl: 'mid' }),
  quake: (L, o) => ({ keys: [{ p: P({ ...W(L), dy: -12 }), t: 9 }, { p: C(H(L, -1)), t: 3, hold: 5 }], ai: 1, rec: 22, dmg: 0, proj: { spd: 6.5, dmg: o.dmg ?? 8, r: 16, kind: 'wave', life: 75, lvl: 'low', ground: true }, lvl: 'low' }),
};
const M = (cmd, arch, ko, en, o = {}) => ({ cmd, arch, name: [ko, en], o });
// 부품마다 필살 2~3개 (명령: 팔=손, 다리=발, 머리 ←↓+손/발, 몸통 →↓←+손/발, 배터리=초필살)
export const PART_MOVES = {
  pipe_arm: [M('236', 'lunge', '고철 스트레이트', 'Scrap Straight', { dmg: 11 }), M('623', 'rise', '파이프 어퍼', 'Pipe Upper', { dmg: 11, h: 60 }), M('214', 'counter', '수도꼭지 받아치기', 'Faucet Counter', { dmg: 11 })],
  spring_arm: [M('236', 'proj', '용수철 주먹', 'Spring Shot', { dmg: 7 }), M('623', 'rise', '튕김 어퍼', 'Boing Upper', { dmg: 10, h: 80 }), M('214', 'lunge', '늘어나는 주먹', 'Stretch Punch', { dmg: 9, spd: 4, r: 30, st: 8 })],
  piston_arm: [M('623', 'rise', '피스톤 어퍼', 'Piston Upper', { dmg: 13, inv: 7 }), M('236', 'blast', '피스톤 해머', 'Piston Hammer', { dmg: 14, armor: 1, st: 10, fx: 'spark' }), M('214', 'quake', '바닥 내려찍기', 'Floor Slam', { dmg: 8 })],
  drill_arm: [M('214', 'multi', '드릴 돌진', 'Drill Rush', { spd: 5.5 }), M('236', 'grab', '드릴 붙잡기', 'Drill Grab', { dmg: 15 }), M('623', 'rise', '드릴 회오리', 'Drill Twister', { dmg: 3.5, hits: 4, h: 60 })],
  iron_arm: [M('236', 'blast', '증기 다림질', 'Steam Press', { dmg: 13 }), M('214', 'proj', '증기 구름', 'Steam Cloud', { dmg: 8, spd: 4.5, r: 22, kind: 'steam', life: 90 }), M('623', 'hop', '다리미 내려찍기', 'Iron Drop', { dmg: 9 })],
  ladle_arm: [M('623', 'rise', '국자 퍼올리기', 'Ladle Scoop', { dmg: 11, h: 65 }), M('236', 'lunge', '국자 찌르기', 'Ladle Poke', { dmg: 9, r: 22 }), M('214', 'counter', '국자 받아치기', 'Ladle Parry', { dmg: 10 })],
  anchor_arm: [M('214', 'grab', '닻 걸기', 'Anchor Hook', { dmg: 16, range: 80 }), M('236', 'blast', '닻 내려치기', 'Anchor Drop', { dmg: 14, armor: 1, st: 11 }), M('623', 'rise', '닻 끌어올리기', 'Anchor Heave', { dmg: 12, h: 55 })],
  hammer_arm: [M('236', 'blast', '쇠망치 내려치기', 'Sledge Smash', { dmg: 16, armor: 1, st: 13, r: 34, fx: 'spark' }), M('214', 'quake', '망치 바닥 찍기', 'Hammer Quake', { dmg: 10 }), M('623', 'rise', '망치 올려치기', 'Hammer Upswing', { dmg: 13, h: 50 })],
  // 12/2 보스 전용: 집게(드릴 붙잡기와 같은 grab) · 어깨 대포(멀리 쏘는 proj) · 발톱 다리(밟기·차기)
  claw_arm: [M('236', 'grab', '집게 붙잡기', 'Claw Grab', { dmg: 15 }), M('214', 'lunge', '집게 찝기', 'Claw Snap', { dmg: 10, r: 24 }), M('623', 'rise', '집게 들어올리기', 'Claw Lift', { dmg: 11, h: 55 })],
  cannon_arm: [M('236', 'proj', '어깨 대포', 'Shoulder Cannon', { dmg: 9, spd: 9, r: 15, kind: 'shell', life: 80, st: 10 }), M('214', 'blast', '포신 내려치기', 'Barrel Slam', { dmg: 13, armor: 1, st: 11, fx: 'spark' }), M('623', 'rise', '포신 올려치기', 'Barrel Upper', { dmg: 12, h: 55 })],
  talon_legs: [M('236', 'hop', '발톱 밟기', 'Talon Stomp', { dmg: 11 }), M('214', 'lunge', '발톱 차기', 'Talon Kick', { dmg: 10, spd: 6, dur: 10, lvl: 'mid', r: 22 }), M('623', 'rise', '발톱 차올리기', 'Talon Rise', { dmg: 11, h: 60 })],
  // 12/2 무적(w5) 금 부품: 옛 무적 로봇(피스톤·궤도·보일러)과 같은 틀의 손맛, 이름만 금 (궤도 회전 → 다른 차기로 바꾸면 막누르기 7→0, 김 대포 → 몸통박치기면 고수 +5 라서 틀은 그대로)
  mujeok_arm: [M('623', 'rise', '황금 어퍼', 'Golden Uppercut', { dmg: 13, inv: 7 }), M('236', 'blast', '황금 철권', 'Golden Fist', { dmg: 14, armor: 1, st: 10, fx: 'spark' }), M('214', 'quake', '황금 바닥 찍기', 'Golden Quake', { dmg: 8 })],
  mujeok_legs: [M('236', 'armor', '황금 밀치기', 'Golden Shove', { dmg: 10 }), M('214', 'spin', '황금 회전 차기', 'Golden Spin Kick', { lvl: 'low' }), M('623', 'quake', '황금 쿵', 'Golden Stomp', { dmg: 8 })],
  cart_legs: [M('236', 'lunge', '카트 돌진', 'Cart Charge', { dmg: 9, spd: 8.5, dur: 14, lvl: 'mid' }), M('214', 'slide', '바퀴 미끄럼', 'Wheel Slide', { dmg: 8 }), M('623', 'rise', '카트 뒤집기', 'Cart Flip', { dmg: 10, h: 55 })],
  pogo_legs: [M('623', 'rise', '콩콩 하늘차기', 'Pogo Sky Kick', { dmg: 12, h: 80 }), M('236', 'hop', '콩콩 밟기', 'Pogo Stomp', { dmg: 9 }), M('214', 'dive', '콩콩 낙하', 'Pogo Dive', { dmg: 9 })],
  tread_legs: [M('236', 'armor', '궤도 밀치기', 'Tread Shove', { dmg: 10 }), M('214', 'spin', '궤도 회전', 'Tread Spin', { lvl: 'low' }), M('623', 'quake', '궤도 쿵', 'Tread Quake', { dmg: 8 })],
  rocket_legs: [M('214', 'dive', '로켓 킥', 'Rocket Kick', { dmg: 10 }), M('236', 'lunge', '로켓 무릎', 'Rocket Knee', { dmg: 10, spd: 10, dur: 10, lvl: 'mid' }), M('623', 'rise', '로켓 솟구치기', 'Rocket Rise', { dmg: 11, h: 90 })],
  can_head: [M('421', 'lunge', '깡통 박치기', 'Can Headbutt', { dmg: 10, spd: 6 }), M('421K', 'stun', '병뚜껑 반짝', 'Bottlecap Flash', { dmg: 4 })],
  traffic_head: [M('421', 'stun', '빨간불!', 'Red Light!', { dmg: 5 }), M('421K', 'counter', '노란불 기다려', 'Yellow Light Wait', { dmg: 12 })],
  dome_head: [M('421', 'proj', '전파 쏘기', 'Radio Zap', { dmg: 6, spd: 11, r: 10, kind: 'bolt' }), M('421K', 'stun', '안테나 찌릿', 'Antenna Jolt', { dmg: 5, r: 34 })],
  visor_head: [M('421', 'armor', '가면 박치기', 'Visor Ram', { dmg: 11 }), M('421K', 'counter', '가면 막기', 'Visor Parry', { dmg: 12 })],
  kettle_head: [M('421', 'proj', '주전자 김', 'Kettle Steam', { dmg: 6, spd: 5, r: 18, kind: 'steam', life: 60 }), M('421K', 'stun', '삐— 호루라기', 'Whistle Shriek', { dmg: 5 })],
  buoy_head: [M('421', 'stun', '등대 불빛', 'Beacon Flash', { dmg: 5, r: 34 }), M('421K', 'counter', '부표 출렁', 'Bob and Weave', { dmg: 12 })],
  mirror_head: [M('421', 'stun', '거울 반사광', 'Mirror Glare', { dmg: 5, r: 34 }), M('421K', 'counter', '거울 되받기', 'Mirror Reflect', { dmg: 12 })], // 12/2 상대 전용
  mujeok_head: [M('421', 'armor', '황금 박치기', 'Golden Headbutt', { dmg: 11 }), M('421K', 'counter', '황금 막기', 'Golden Parry', { dmg: 12 })], // 12/2 무적
  mujeok_core: [M('63214', 'blast', '황금 파동', 'Golden Pulse', { dmg: 12, r: 44, st: 8, fx: 'spark' }), M('63214K', 'proj', '황금 광선', 'Golden Beam', { dmg: 9, spd: 7, r: 18, kind: 'bolt' })], // 12/2 무적
  drum_core: [M('63214', 'grab', '드럼 굴리기', 'Drum Roll', { dmg: 15 }), M('63214K', 'armor', '통 몸통박치기', 'Barrel Bash', { dmg: 11 })],
  fridge_core: [M('63214', 'proj', '냉기 뿜기', 'Frost Breath', { dmg: 6, spd: 6, r: 20, kind: 'ice', phs: 40 }), M('63214K', 'grab', '냉장고 가두기', 'Fridge Lock', { dmg: 14 })],
  safe_core: [M('63214', 'counter', '금고 문 닫기', 'Vault Slam', { dmg: 14 }), M('63214K', 'armor', '금고 몸통박치기', 'Safe Charge', { dmg: 12 })],
  boiler_core: [M('63214', 'blast', '증기 분출', 'Steam Burst', { dmg: 12, r: 44, st: 8 }), M('63214K', 'proj', '보일러 김 대포', 'Boiler Cannon', { dmg: 9, spd: 7, r: 18, kind: 'steam' })],
  toolbox_core: [M('63214', 'proj', '렌치 던지기', 'Wrench Toss', { dmg: 7, spd: 7, r: 14, kind: 'wrench' }), M('63214K', 'armor', '공구함 몸통박치기', 'Toolbox Bash', { dmg: 11 })], // 12/2 상대 전용
  washer_core: [M('63214', 'spin', '탈수 회전', 'Spin Cycle', { dmg: 2.6 }), M('63214K', 'armor', '세탁기 몸통박치기', 'Washer Ram', { dmg: 11 })],
  engine_core: [M('63214', 'blast', '엔진 역화', 'Backfire', { dmg: 13, r: 40, st: 9, fx: 'spark' }), M('63214K', 'armor', '증기선 돌진', 'Steamer Ram', { dmg: 12 })],
};
// 배터리 초필살 2개 (↓↘→↓↘→+손 / ↓↙←↓↙←+손)
const SU = (cmd, arch, ko, en, o) => ({ ...M(cmd, arch, ko, en, o), su: true });
export const BATT_SUPERS = {
  aa_pack: [SU('236236', 'multi', '건전지 난타', 'Battery Barrage', { dmg: 5.5, hits: 6, spd: 9, hold: 30, kdLast: true }), SU('214214', 'proj', '건전지 대방출', 'Battery Volley', { dmg: 24, spd: 12, r: 26, kind: 'beam', kd: true })],
  car_batt: [SU('236236', 'blast', '방전 폭발', 'Discharge Blast', { dmg: 32, r: 62, fx: 'shock', st: 9 }), SU('214214', 'grab', '점프선 연결', 'Jumper Cable', { dmg: 34, range: 90, fx: 'shock' })],
  moto_batt: [SU('236236', 'multi', '급발진 러시', 'Burnout Rush', { dmg: 5, hits: 6, spd: 11, hold: 26, kdLast: true }), SU('214214', 'lunge', '부릉부릉 돌진', 'Vroom Charge', { dmg: 27, spd: 11, dur: 16, wb: true })],
  solar_panel: [SU('236236', 'proj', '햇빛 광선', 'Sunbeam', { dmg: 26, spd: 14, r: 30, kind: 'beam', kd: true }), SU('214214', 'blast', '한낮 섬광', 'High-Noon Flash', { dmg: 24, r: 95, fx: 'flash', st: 10 })],
};
const LIMB_OF = { arm: null, legs: 'lF', head: 'hd', core: 'bd' };
export function makeMove(def, limb, ex = false) {
  const m = { ...ARCH[def.arch](limb, def.o), name: def.name, limb, arch: def.arch, sp: !def.su, su: !!def.su, wb: def.o.wb };
  if (def.su) { m.inv = [0, 10]; m.rec = Math.max(m.rec, 22); if (m.proj) m.proj = { ...m.proj }; }
  if (ex) {
    m.ex = true; m.name = [def.name[0] + ' EX', def.name[1] + ' EX']; m.dmg *= 1.3; m.inv = m.inv || [0, 6];
    if (m.hits) m.hits += 1; if (m.proj) m.proj = { ...m.proj, dmg: m.proj.dmg * 1.35, spd: m.proj.spd * 1.25 };
    if (def.arch === 'lunge') { m.kd = true; m.wb = true; }
    if (def.arch === 'armor') m.armor = 2;
  }
  return m;
}
// 명령 → 화면 표시
export const CMD_TXT = { '236': '↓↘→', '623': '→↓↘', '214': '↓↙←', '421': '←↓↙', '63214': '→↘↓↙←', '236236': '↓↘→↓↘→', '214214': '↓↙←↓↙←' };
// 쉬운 입력: 키보드는 대각선 없이 ↓ → 만 눌러도 됨 (아래 motion 이 너그럽게 받음)
export const CMD_EASY = { '236': '↓ →', '623': '→ ↓ →', '214': '↓ ←', '421': '← ↓', '63214': '→ ↓ ←', '236236': '↓ → ↓ →', '214214': '↓ ← ↓ ←' };

// 타임라인: 프레임별 자세·판정 구간
export function timeline(mv, spd = 1) {
  const seg = [];
  let f = 0, aStart = 0, aEnd = 0;
  mv.keys.forEach((k, i) => {
    const t = Math.max(1, Math.round(k.t * spd)), hold = Math.max(0, Math.round((k.hold || 0) * (spd > 1 ? 1 : 1)));
    seg.push({ from: f, to: f + t, p: k.p, hold });
    if (i === mv.ai) { aStart = f + t - Math.ceil(t / 2); aEnd = f + t + Math.max(1, hold); }
    f += t + hold;
  });
  const rec = Math.max(2, Math.round(mv.rec * spd));
  const total = f + rec;
  return { seg, aStart, aEnd, total, rec, startup: aStart };
}
export function poseAt(mv, tl, frame, base) {
  let prev = base, start = 0;
  for (const s of tl.seg) {
    if (frame < s.to) return lerpPose(prev, s.p, ease((frame - start) / (s.to - start)));
    if (frame < s.to + s.hold) return s.p;
    prev = s.p; start = s.to + s.hold;
  }
  // 회복: 마지막 자세 → 기본
  const r = (frame - start) / tl.rec;
  return lerpPose(prev, base, ease(Math.min(1, r)));
}

// ───────── 직접 만든 기술 자동 균형
// def: {name, limb, keys:[{p,t}], ai, slot}   limbStats: {wt, pow, spd}
const LIMB_END = { aF: 'hF', aB: 'hB', lF: 'fF', lB: 'fB' };
const LIMB_KEY = { aF: 'aF', aB: 'aB', lF: 'lF', lB: 'lB' };
// 앞으로 나가기(12/4 형 「원투쓰리 자세가 전진이 안 돼」): 자세마다 step 0~3칸. 한 칸 = STEP_PX.
//  ① 다 합쳐 나갈 수 있는 거리는 다리 걷는 힘(st.walk)에 묶임: stepCap(walk). 넘으면 칸마다 같은 비율로 줄임
//  ② 한 프레임에 STEP_VMAX 보다 빨리 못 감 → 많이 나가는 자세는 시간이 늘어남(무거운 팔처럼)
//  ③ 나간 만큼 빈틈(rec)이 늘어남 → 막히면 더 크게 혼남. 거리 없는 옛 기술은 예전과 똑같음
export const STEP_PX = 14, STEP_MAX = 3, STEP_VMAX = 6, STEP_REC = 0.1;
export const stepCap = walk => Math.round((walk || 3.1) * 20);
// 싸움(fight.js attack)과 같은 규칙으로 vx 를 굴려 frame 까지 나간 거리 (vx 구간 밖이면 0.7배씩 줄어듦)
export function travelAt(mv, frame) {
  if (!mv.vx) return 0;
  let x = 0, v = 0;
  for (let f = 1; f <= frame; f++) { let set = false; for (const [a, b, s] of mv.vx) if (f >= a && f < b) { v = s; set = true; } if (!set) v *= 0.7; x += v; }
  return x;
}
export function balance(def, limbStats = { wt: 1, pow: 0, spd: 0 }) {
  const end = LIMB_END[def.limb], lk = LIMB_KEY[def.limb];
  const wt = limbStats.wt || 1;
  const steps = def.keys.map(k => Math.max(0, Math.min(STEP_MAX, Math.round(+k.step || 0))));
  const want = steps.reduce((a, b) => a + b, 0) * STEP_PX, cap = stepCap(limbStats.walk);
  const go = steps.map(s => s * STEP_PX * (want > cap ? cap / want : 1));
  const keys = def.keys.map((k, i) => {
    // 부품 한계: 무거울수록 큰 각도 변화에 프레임이 더 필요
    const prev = i ? def.keys[i - 1].p : IDLE;
    const dAng = Math.abs(k.p[lk][0] - prev[lk][0]) + Math.abs(k.p[lk][1] - prev[lk][1]) * 0.6 + Math.abs(k.p.lean - prev.lean);
    const minT = Math.max(Math.ceil(dAng * 2.2 * wt), Math.ceil(go[i] / STEP_VMAX));
    const o = { p: k.p, t: Math.max(k.t, minT, 2), hold: i === def.ai ? 2 : 0, minT };
    if (steps[i]) o.step = steps[i];
    return o;
  });
  const ai = Math.min(def.ai, keys.length - 1);
  const pts = [IDLE, ...keys.map(k => k.p)].map(p => fk(p, 0, 0, 1, 1)[end]);
  const swing = Math.hypot(pts[ai + 1][0] - pts[ai][0], pts[ai + 1][1] - pts[ai][1]);
  let windup = 0; for (let i = 0; i < ai; i++) windup += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
  const reach = pts[ai + 1][0];
  const startupF = keys.slice(0, ai).reduce((s, k) => s + k.t, 0) + Math.floor(keys[ai].t / 2);
  const swingSpeed = swing / keys[ai].t;
  // 큰 동작 = 느리지만 셈, 짧은 동작 = 빠르지만 약함
  let dmg = 2 + swingSpeed * 0.6 + windup * 0.03 + startupF * 0.24;
  // 잘 만든 기술 보너스: 짧게 준비해서 크게 휘두르면(채찍) +, 무거운 팔다리면 묵직함 +
  if (startupF <= 9 && swing >= 40) dmg += 1.5;
  dmg = Math.max(3, Math.min(16, dmg)) * (1 + Math.max(0, wt - 1) * 0.25);
  const after = keys.slice(ai + 1).reduce((s, k) => s + k.t, 0);
  const moved = go.reduce((a, b) => a + b, 0);
  const rec = Math.round(6 + dmg * 0.9 + Math.max(0, reach - 50) * 0.08 + moved * STEP_REC) + Math.max(0, 4 - after);
  const endY = pts[ai + 1][1];
  const lvl = endY > -30 ? 'low' : 'mid';
  const mv = {
    name: Array.isArray(def.name) ? def.name : [def.name || '나만의 기술', def.name || 'My Move'], limb: def.limb, keys, ai, rec, custom: true,
    dmg: +dmg.toFixed(1), hs: Math.round(12 + dmg * 0.75), bs: Math.round(8 + dmg * 0.45), kb: Math.round(4 + dmg * 0.7), lvl,
    cancel: dmg < 8 || startupF <= 7, r: def.limb[0] === 'l' ? 18 : 16, kd: dmg >= 13,
  };
  // 나가는 길: 그 자세로 옮겨 가는 프레임 동안 일정한 빠르기. 싸움은 부위 빠르기(spd)로 늘린 타임라인을 쓰니 같은 spd 로 자름
  if (moved > 0) {
    const sp = limbStats.spd || 1, tls = timeline(mv, sp);
    mv.vx = tls.seg.map((sg, i) => go[i] > 0 ? [sg.from + 1, sg.to + 1, go[i] / (sg.to - sg.from)] : null).filter(Boolean);
    // 구간 뒤 미끄러짐(0.7배씩)까지 합쳐 딱 moved 만큼 가게 빠르기를 줄임
    const k = moved / travelAt(mv, tls.total);
    mv.vx = mv.vx.map(([a, b, v]) => [a, b, +(v * k).toFixed(3)]);
  }
  const tl = timeline(mv);
  const tlS = timeline(mv, limbStats.spd || 1);
  mv.info = { startup: tl.startup, active: tl.aEnd - tl.aStart, recovery: tl.total - tl.aEnd, dmg: mv.dmg, adv: mv.hs - (tl.total - tl.aEnd), reach: Math.round(reach), lvl, clamped: keys.some((k, i) => k.t > def.keys[i].t),
    travel: Math.round(travelAt(mv, tlS.total)), travelHit: Math.round(travelAt(mv, tlS.aStart)), want: Math.round(want), cap, capped: want > cap };
  return mv;
}
