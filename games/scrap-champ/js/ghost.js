// 탑에 세우는 로봇(design/tower.md 2절·5-1절). 화면 코드 없음 → node 시험·서버(Worker)와 같이 씀.
// 원칙: 재료만 오간다. 체력·힘·기술 피해는 받는 쪽이 calcStats()·balance() 로 다시 계산.
//   exportBuild(src)  → 보낼 JSON (재료만, 숫자는 소수 2자리)
//   validateBuild(b)  → { ok: true, build(깨끗이 다시 만든 것), wt, cls } 또는 { ok: false, err: '틀린 칸' }
//   validateEntry(e)  → 올리는 본문 전체(name·bn·paint·style·bias + build) 검사
//   ghostCfg(build)   → Fight 에 넣을 설정 { parts, attach, custom, paint }
import { PARTS, SLOTS, SLOT_TYPE } from './data.js';
import { SCRAP, SEGS, MAX_ATTACH, BASE_LIM, physics, clampPose } from './scrap.js';
import { forgedStats, MATS } from './forge.js';
import { STEP_MAX } from './moves.js';

export const TV = 't-20261202';            // 부품 표 판 번호 (PARTS·SCRAP 이 바뀌면 올림)
export const MAX_BODY = 16 * 1024, MAX_BUILD = 12 * 1024, MAX_CUSTOM = 8;
// 체급: 지금 내 로봇 무게가 들어가는 가장 낮은 체급 (1=동네 13kg · 2=지역 17kg · 3=챔피언십 26kg)
export const CLASSES = [{ cls: 1, cap: 13 }, { cls: 2, cap: 17 }, { cls: 3, cap: 26 }];
export const classOf = wt => { const c = CLASSES.find(c => wt <= c.cap + 0.05); return c ? c.cls : 0; };
export const classCap = cls => CLASSES[cls - 1].cap;
// 직접 만든 기술을 넣는 키 자리 (editor.js SLOTS_C 와 같은 키 — tests/ghost.mjs 가 어긋남을 잡음)
export const CUSTOM_SLOTS = ['eL_n', 'eL_f', 'eL_d', 'eK_n', 'eK_f', 'eK_d', '22P', '22K', 'LP', 'HP', 'LK', 'HK'];
export const LIMBS = ['aF', 'aB', 'lF', 'lB'];
export const GHOST_STYLES = ['rusher', 'speedy', 'turtle', 'counter']; // boss·skilled 는 못 고름
// 로봇 색 16개 (+ 탑 보상 색은 tower.js TOWER_PAINTS)
export const PAINTS = ['#e25b3a', '#ff7b00', '#ffbe0b', '#e9c46a', '#b8ff3c', '#3ab07a', '#2a9d8f', '#2ec4b6',
  '#8ecae6', '#457b9d', '#2e5aa8', '#9b5de5', '#c77dff', '#ff8cc6', '#bc4b2b', '#8d969b'];
// 로봇 이름 = 우리 낱말 표 두 칸 (꾸밈말 32 × 이름 32). 남이 쓴 글자는 화면에 안 나옴.
export const BN_A = [['녹슨', 'Rusty'], ['번쩍', 'Shiny'], ['삐걱', 'Creaky'], ['묵직', 'Hefty'], ['날쌘', 'Swift'], ['졸린', 'Sleepy'], ['용감한', 'Brave'], ['덜컹', 'Rattly'],
  ['반짝', 'Sparkly'], ['씩씩한', 'Plucky'], ['조용한', 'Quiet'], ['우당탕', 'Clumsy'], ['꼬마', 'Little'], ['왕', 'Big'], ['구리', 'Copper'], ['강철', 'Steel'],
  ['양철', 'Tin'], ['무쇠', 'Iron'], ['찌그러진', 'Dented'], ['따끈한', 'Toasty'], ['시원한', 'Breezy'], ['번개', 'Thunder'], ['돌개', 'Whirl'], ['통통', 'Bouncy'],
  ['느긋한', 'Easygoing'], ['재빠른', 'Nimble'], ['단단한', 'Sturdy'], ['덧댄', 'Patched'], ['기름칠', 'Oiled'], ['새벽', 'Dawn'], ['한밤', 'Midnight'], ['항구', 'Harbor']];
export const BN_B = [['깡통', 'Can'], ['망치', 'Hammer'], ['주전자', 'Kettle'], ['냄비', 'Pot'], ['톱니', 'Gear'], ['나사', 'Bolt'], ['스패너', 'Wrench'], ['용수철', 'Spring'],
  ['드럼통', 'Drum'], ['굴뚝', 'Chimney'], ['바퀴', 'Wheel'], ['닻', 'Anchor'], ['부표', 'Buoy'], ['국자', 'Ladle'], ['금고', 'Safe'], ['보일러', 'Boiler'],
  ['다리미', 'Iron'], ['피스톤', 'Piston'], ['안테나', 'Antenna'], ['신호등', 'Signal'], ['냉장고', 'Fridge'], ['세탁기', 'Washer'], ['로켓', 'Rocket'], ['콩콩이', 'Pogo'],
  ['파이프', 'Pipe'], ['자석', 'Magnet'], ['전구', 'Bulb'], ['시계', 'Clock'], ['종', 'Bell'], ['크레인', 'Crane'], ['컨테이너', 'Crate'], ['등대', 'Lighthouse']];
export const botNameOf = bn => [`${BN_A[bn[0]][0]} ${BN_B[bn[1]][0]}`, `${BN_A[bn[0]][1]} ${BN_B[bn[1]][1]}`];

const r2 = v => Math.round(v * 100) / 100;
const num = v => typeof v === 'number' && Number.isFinite(v);
const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
const POSE_PAIR = ['aF', 'aB', 'lF', 'lB'], POSE_NUM = { lean: [-2, 2], dx: [-40, 40], dy: [-40, 40], rot: [-3.2, 3.2] };

// 저장(save: inv·eq) 또는 { parts: { 칸: id | { id } } } → 보낼 build. 부품 상태(cond)·이름·strain·welds 는 뺀다.
export function exportBuild(src) {
  const partOf = s => { if (src.inv && src.eq) { const it = src.inv.find(i => i.uid === src.eq[s]); return it && it.id; } const p = src.parts[s]; return typeof p === 'string' ? p : p && p.id; };
  const parts = Object.fromEntries(SLOTS.map(s => [s, partOf(s)]));
  const attach = (src.attach || []).slice(0, MAX_ATTACH).map(a => {
    const o = { type: a.type, seg: a.seg, t: r2(a.t ?? 0.5) };
    if (a.type === 'forged' && a.shape) o.shape = { mat: a.shape.mat, polys: a.shape.polys.map(p => ({ mat: p.mat, pts: p.pts.map(([x, y]) => [r2(x), r2(y)]) })), cracks: Array.isArray(a.shape.cracks) ? a.shape.cracks.length : (a.shape.cracks | 0) };
    return o;
  });
  const custom = (src.custom || []).filter(c => c && c.slot).slice(0, MAX_CUSTOM).map(c => ({
    limb: c.limb, ai: c.ai, slot: c.slot,
    keys: c.keys.map(k => ({ p: { lean: r2(k.p.lean), aF: k.p.aF.map(r2), aB: k.p.aB.map(r2), lF: k.p.lF.map(r2), lB: k.p.lB.map(r2), dx: r2(k.p.dx || 0), dy: r2(k.p.dy || 0), rot: r2(k.p.rot || 0) }, t: Math.round(k.t), ...(k.step ? { step: Math.max(0, Math.min(STEP_MAX, Math.round(k.step))) } : {}) })),
  }));
  return { parts, attach, custom };
}

const bad = err => ({ ok: false, err });
// 내려받은/올라온 build 검사. 틀리면 칸 이름, 맞으면 다시 만든 깨끗한 JSON (모르는 칸은 버림).
export function validateBuild(b) {
  try {
    if (!isObj(b)) return bad('build');
    // 3. 부품
    if (!isObj(b.parts)) return bad('parts');
    const parts = {};
    for (const s of SLOTS) {
      const id = b.parts[s];
      if (typeof id !== 'string' || !Object.prototype.hasOwnProperty.call(PARTS, id) || PARTS[id].type !== SLOT_TYPE[s]) return bad('parts.' + s);
      parts[s] = id;
    }
    // 4·5. 덧붙인 고철
    const at = b.attach == null ? [] : b.attach;
    if (!Array.isArray(at) || at.length > MAX_ATTACH) return bad('attach');
    const attach = [];
    for (let i = 0; i < at.length; i++) {
      const a = at[i], k = `attach.${i}`;
      if (!isObj(a)) return bad(k);
      if (typeof a.type !== 'string' || !(a.type === 'forged' || Object.prototype.hasOwnProperty.call(SCRAP, a.type))) return bad(k + '.type');
      if (typeof a.seg !== 'string' || !Object.prototype.hasOwnProperty.call(SEGS, a.seg)) return bad(k + '.seg');
      if (!num(a.t) || a.t < 0 || a.t > 1) return bad(k + '.t');
      const o = { type: a.type, seg: a.seg, t: r2(a.t) };
      if (a.type === 'forged') {
        const sh = a.shape;
        if (!isObj(sh) || typeof sh.mat !== 'string' || !Object.prototype.hasOwnProperty.call(MATS, sh.mat)) return bad(k + '.shape.mat');
        if (!Array.isArray(sh.polys) || !sh.polys.length || sh.polys.length > 6) return bad(k + '.shape.polys');
        const polys = [];
        for (const p of sh.polys) {
          if (!isObj(p) || typeof p.mat !== 'string' || !Object.prototype.hasOwnProperty.call(MATS, p.mat)) return bad(k + '.shape.polys.mat');
          if (!Array.isArray(p.pts) || p.pts.length < 3 || p.pts.length > 40) return bad(k + '.shape.polys.pts');
          const pts = [];
          for (const q of p.pts) { if (!Array.isArray(q) || q.length !== 2 || !num(q[0]) || !num(q[1]) || q[0] < -60 || q[0] > 120 || q[1] < -60 || q[1] > 120) return bad(k + '.shape.polys.pts'); pts.push([r2(q[0]), r2(q[1])]); }
          polys.push({ mat: p.mat, pts });
        }
        const cracks = sh.cracks == null ? 0 : sh.cracks;
        if (!Number.isInteger(cracks) || cracks < 0 || cracks > 8) return bad(k + '.shape.cracks');
        o.shape = { mat: sh.mat, polys, cracks };
        const f = forgedStats(shapeFor(o.shape));
        if (!(f.m >= 0.1 && f.m <= 6)) return bad(k + '.shape.weight');
      }
      attach.push(o);
    }
    // 6. 직접 만든 기술 (자세 각도는 거절이 아니라 잘라서 저장)
    const cu = b.custom == null ? [] : b.custom;
    if (!Array.isArray(cu) || cu.length > MAX_CUSTOM) return bad('custom');
    const custom = [], used = new Set();
    for (let i = 0; i < cu.length; i++) {
      const c = cu[i], k = `custom.${i}`;
      if (!isObj(c)) return bad(k);
      if (!LIMBS.includes(c.limb)) return bad(k + '.limb');
      if (!CUSTOM_SLOTS.includes(c.slot) || used.has(c.slot)) return bad(k + '.slot');
      used.add(c.slot);
      if (!Array.isArray(c.keys) || c.keys.length < 3 || c.keys.length > 6) return bad(k + '.keys');
      if (!Number.isInteger(c.ai) || c.ai < 0 || c.ai >= c.keys.length) return bad(k + '.ai');
      const keys = [];
      for (const ky of c.keys) {
        if (!isObj(ky) || !Number.isInteger(ky.t) || ky.t < 2 || ky.t > 40) return bad(k + '.keys.t');
        const p = ky.p; if (!isObj(p)) return bad(k + '.keys.p');
        const q = {};
        for (const [n, [lo, hi]] of Object.entries(POSE_NUM)) { const v = p[n] == null && n !== 'lean' ? 0 : p[n]; if (!num(v)) return bad(k + '.keys.p.' + n); q[n] = Math.max(lo, Math.min(hi, v)); }
        for (const n of POSE_PAIR) { const v = p[n]; if (!Array.isArray(v) || v.length !== 2 || !num(v[0]) || !num(v[1])) return bad(k + '.keys.p.' + n); q[n] = [v[0], v[1]]; }
        const c2 = clampPose(q, BASE_LIM);
        // 앞으로 나가기 (12/4): 없으면 0. 0~STEP_MAX 정수만. 0 이면 칸을 안 넣음 → 옛 로봇과 JSON 이 똑같음
        const stp = ky.step == null ? 0 : ky.step;
        if (!Number.isInteger(stp) || stp < 0 || stp > STEP_MAX) return bad(k + '.keys.step');
        keys.push({ p: { lean: r2(c2.lean), aF: c2.aF.map(r2), aB: c2.aB.map(r2), lF: c2.lF.map(r2), lB: c2.lB.map(r2), dx: r2(q.dx), dy: r2(q.dy), rot: r2(q.rot) }, t: ky.t, ...(stp ? { step: stp } : {}) });
      }
      custom.push({ limb: c.limb, ai: c.ai, slot: c.slot, keys });
    }
    // 7. 무게 → 체급은 받는 쪽이 정함
    const build = { parts, attach, custom };
    const wt = physics(cfgParts(parts), attach.map(attachFor), PARTS).M;
    const cls = classOf(wt);
    if (!cls) return bad('weight');
    if (JSON.stringify(build).length > MAX_BUILD) return bad('size');
    return { ok: true, build, wt, cls };
  } catch (e) { return bad('build'); }
}

// 올리는 본문 전체 (서버가 쓸 것. 지금은 기기 안 저장·시험에서만 씀)
export function validateEntry(e, o = {}) {
  try {
    if (typeof e === 'string') { if (e.length > MAX_BODY) return bad('size'); try { e = JSON.parse(e); } catch (x) { return bad('json'); } }
    if (!isObj(e)) return bad('json');
    if (e.tv !== TV) return bad('tv');
    if (typeof e.name !== 'string' || !/^[A-Z0-9]{3}$/.test(e.name) || (o.badNames || []).includes(e.name)) return bad('name');
    if (!Array.isArray(e.bn) || e.bn.length !== 2 || !e.bn.every(n => Number.isInteger(n) && n >= 0 && n < 32)) return bad('bn');
    if (typeof e.paint !== 'string' || !(PAINTS.includes(e.paint) || (o.paints || []).includes(e.paint))) return bad('paint');
    if (!GHOST_STYLES.includes(e.style)) return bad('style');
    const bi = e.bias == null ? {} : e.bias;
    if (!isObj(bi)) return bad('bias');
    const bias = {};
    for (const k of ['jump', 'throw', 'special']) { const v = bi[k] == null ? 0 : bi[k]; if (![-1, 0, 1].includes(v)) return bad('bias.' + k); bias[k] = v; }
    const prog = e.prog == null ? 0 : e.prog;
    if (!Number.isInteger(prog) || prog < 0 || prog > 4) return bad('prog');
    const v = validateBuild(e.build);
    if (!v.ok) return bad('build.' + v.err);
    return { ok: true, wt: v.wt, cls: v.cls, entry: { tv: TV, name: e.name, bn: [e.bn[0], e.bn[1]], paint: e.paint, style: e.style, bias, prog, build: v.build } };
  } catch (x) { return bad('json'); }
}

const cfgParts = parts => Object.fromEntries(SLOTS.map(s => [s, { id: parts[s], cond: 100 }]));
// 싸움·그림 코드는 cracks 를 배열로, welds 를 배열로 본다 (보낼 때는 개수만)
const shapeFor = sh => ({ mat: sh.mat, polys: sh.polys, welds: [], cracks: Array.from({ length: sh.cracks | 0 }, (_, i) => [8 + i * 6, 0]) });
const attachFor = a => a.type === 'forged' ? { type: a.type, seg: a.seg, t: a.t, shape: shapeFor(a.shape) } : { type: a.type, seg: a.seg, t: a.t };
// 검사를 통과한 build → Fight 설정. 탑의 로봇은 늘 상태 100. 기술 이름은 받는 쪽이 붙임(names[i] = [ko, en]).
export function ghostCfg(build, o = {}) {
  return {
    parts: cfgParts(build.parts), attach: build.attach.map(attachFor), paint: o.paint,
    custom: build.custom.map((c, i) => ({ ...c, keys: c.keys.map(k => ({ p: { ...k.p }, t: k.t, ...(k.step ? { step: k.step } : {}) })), name: (o.names && o.names[i]) || (o.owner ? [`${o.owner} 의 기술 ${i + 1}`, `${o.owner}'s move ${i + 1}`] : ['탑 기술 ' + (i + 1), 'Tower move ' + (i + 1)]) })),
  };
}
export const buildWeight = build => physics(cfgParts(build.parts), build.attach.map(attachFor), PARTS).M;
