// 격투 시뮬레이션 (화면 없이 돌아감 → 봇 시험 가능). 60프레임 고정.
import { fk, IDLE, CROUCH, GUARD, CGUARD, JUMP, HURT, CHURT, DOWN, lerpPose, P } from './rig.js';
import { PARTS } from './data.js';
import { physics, clampPose } from './scrap.js';
import { NORMALS, PART_MOVES, BATT_SUPERS, makeMove, timeline, poseAt, balance } from './moves.js';

export const GROUND = 470, WALL_L = 50, WALL_R = 910;
export const ROUND_FRAMES = 60 * 60;
export const END = { aF: 'hF', aB: 'hB', lF: 'fF', lB: 'fB', hd: 'head', bd: 'sh' };

export function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; }; }

// ── 부품 → 능력치 (최대 차이 30~40% 안쪽, 막기/회피 판정과 무관)
export function calcStats(parts, attach = []) {
  const ph = physics(parts, attach, PARTS);
  const g = s => PARTS[parts[s].id], st = s => g(s).st || {}, cond = s => parts[s].cond ?? 100;
  const broken = s => cond(s) <= 0;
  const cf = s => broken(s) ? 0.7 : 0.88 + 0.12 * cond(s) / 100;
  const sum = k => ['head', 'core', 'armF', 'armB', 'legs', 'batt'].reduce((a, s) => a + (st(s)[k] || 0), 0);
  const maxHp = 80 + ['head', 'core', 'legs', 'batt'].reduce((a, s) => a + (st(s).hp || 0), 0);
  let arm = 0; for (const s of ['head', 'core', 'armF', 'armB', 'legs']) arm += (st(s).arm || 0) * cf(s);
  let armorMult = 100 / (100 + arm + ph.armor);
  if (broken('core')) armorMult *= 1.2;
  const limb = s => {
    const p = st(s);
    let spd = Math.min(1.2, Math.max(0.85, 1 + ((p.wt || 1) - 1) * 0.5 - (p.spd || 0) * 0.03));
    let pow = (1 + ((p.pow || 0) + (st('core').pow || 0)) * 0.04);
    if (broken(s)) { spd *= 1.25; pow *= 0.7; } else if (cond(s) < 30) { spd *= 1.08; pow *= 0.9; }
    return { spd, pow, wt: p.wt || 1, rawPow: p.pow || 0 };
  };
  const limbX = (s, l) => { const b = limb(s), fx = ph.limbFx[l]; return { spd: b.spd * fx.spd, pow: b.pow * fx.pow * ph.fwdPow, wt: b.wt * (1 + fx.add * 0.25), rawPow: b.rawPow + fx.add * 2 }; };
  const mob = sum('mob');
  const legBroken = broken('legs');
  let walk = 3.1 * (1 + mob * 0.05) * (legBroken ? 0.6 : cond('legs') < 30 ? 0.85 : 1) * ph.walkMul;
  const meterGain = (1 + (sum('sen') + sum('bat')) * 0.06) * (broken('head') ? 0.5 : 1) * ph.meterMul;
  return {
    maxHp, armorMult, walk, meterGain, canDash: !legBroken, canJump: !legBroken && !ph.noJump, ph, limits: ph.limits, reach: ph.reach, lowVuln: ph.lowVuln,
    dashLen: g('legs').vis.s === 'rocket' ? 18 : 13, canSuper: !broken('batt'),
    aF: limbX('armF', 'aF'), aB: limbX('armB', 'aB'), lF: limbX('legs', 'lF'), lB: limbX('legs', 'lB'),
    hd: { spd: 1, pow: 1 + (st('core').pow || 0) * 0.04, wt: 1, rawPow: 0 }, bd: { spd: 1.05, pow: 1 + (st('core').pow || 0) * 0.04, wt: 1.1, rawPow: 0 },
    broken: Object.fromEntries(['head', 'core', 'armF', 'armB', 'legs', 'batt'].map(s => [s, broken(s)])),
  };
}

const NUM = (fwd, back, up, down) => (up ? 7 : down ? 1 : 4) + (fwd ? 2 : back ? 0 : 1);
// 너그러운 명령 입력: 대각선 없이 ↓ → 만 눌러도 됨. 대각선은 두 방향 다 포함으로 셈.
const HAS = { 2: [1, 2, 3], 6: [3, 6, 9], 4: [1, 4, 7], 8: [7, 8, 9], 5: [5] };
const has = (d, w) => w === 1 || w === 3 ? d === w : HAS[w].includes(d);
export const SEQ = { '236': [2, 6], '623': [6, 2, 6], '214': [2, 4], '421': [4, 2], '63214': [6, 2, 4], '236236': [2, 6, 2, 6], '214214': [2, 4, 2, 4] };
const WIN = { '236': 15, '214': 15, '623': 16, '421': 14, '63214': 22, '236236': 30, '214214': 30 };
export function motion(hist, seq, win) {
  const n = hist.length; let k = seq.length - 1, found = -1;
  for (let i = n - 1; i >= Math.max(0, n - 6); i--) if (has(hist[i], seq[k])) { found = i; break; }
  if (found < 0) return false;
  k--;
  for (let i = found - 1; k >= 0 && i >= Math.max(0, n - win); i--) {
    if (has(hist[i], seq[k]) && !has(hist[i], seq[k + 1])) {
      if (k === 0 && (seq[0] === 6 || seq[0] === 4)) { let c = 0; for (let q = i; q >= 0 && has(hist[q], seq[0]); q--) c++; if (c > 8) return false; }
      k--;
    }
  }
  return k < 0;
}
const DIRKEY = h => h.down ? 'd' : h.fwd ? 'f' : h.back ? 'b' : 'n';

let UID = 1;
class Fighter {
  constructor(cfg, idx, fight) {
    this.cfg = cfg; this.idx = idx; this.fight = fight;
    this.parts = JSON.parse(JSON.stringify(cfg.parts));
    this.attach = cfg.attach || [];
    this.paint = cfg.paint;
    this.custom = (cfg.custom || []).filter(c => c && c.slot);
    this.restat();
    this.hp = this.st.maxHp; this.meter = 0;
    this.reset();
  }
  restat() {
    this.st = calcStats(this.parts, this.attach);
    // 처음 상대 봐주기(data.js CAREER.easy): 체력 배율
    if (this.cfg.hpMul) this.st.maxHp = Math.round(this.st.maxHp * this.cfg.hpMul);
    this.customMoves = {};
    for (const c of this.custom) {
      const ls = this.st[c.limb];
      const mv = balance(c, { wt: ls.wt, pow: ls.rawPow, spd: ls.spd, walk: this.st.walk });
      this.customMoves[c.slot] = mv;
    }
    this.buildSpecials();
  }
  buildSpecials() {
    const P = this.parts, B = this.st.broken, L = [];
    const add = (slot, defs, limb, btnDef, group) => { if (B[slot] || !defs) return; defs.forEach((d, i) => { const k = d.cmd.endsWith('K'), cmd = d.cmd.replace('K', ''); L.push({ def: d, limb, cmd, seq: SEQ[cmd], btn: k ? 'K' : btnDef, slot, group, i, tag: d.arch, su: !!d.su, name: d.name }); }); };
    add('armF', PART_MOVES[P.armF.id], 'aF', 'P', 'F'); add('armB', PART_MOVES[P.armB.id], 'aB', 'P', 'B');
    add('legs', PART_MOVES[P.legs.id], 'lF', 'K', 'L'); add('head', PART_MOVES[P.head.id], 'hd', 'P', 'H');
    add('core', PART_MOVES[P.core.id], 'bd', 'P', 'C'); add('batt', BATT_SUPERS[P.batt.id], 'aB', 'P', 'S');
    this.specials = L;
    const G = g => L.filter(e => e.group === g);
    const F = G('F'), Bk = G('B'), arms = [];
    for (let i = 0; i < 3; i++) for (const e of [F[i], Bk[i]]) if (e && !arms.some(x => x.def === e.def)) arms.push(e);
    const easy = { sp: {}, sk: {}, sh: {}, su: {} }, dirs = ['n', 'f', 'd', 'b'];
    arms.slice(0, 4).forEach((e, i) => { easy.sp[dirs[i]] = e; e.easy = ['L', dirs[i]]; });
    G('L').forEach((e, i) => { easy.sk[dirs[i]] = e; e.easy = [';', dirs[i]]; });
    const hd = G('H'), co = G('C');
    [[hd[0], 'n'], [co[0], 'f'], [hd[1], 'd'], [co[1], 'b']].forEach(([e, d]) => { if (e) { easy.sh[d] = e; e.easy = ['H', d]; } });
    G('S').forEach((e, i) => { easy.su[dirs[i]] = e; e.easy = ['O', dirs[i]]; });
    // 직접 만든 기술이 쉬운 키 자리를 차지
    for (const [slot, m] of Object.entries(this.customMoves || {})) {
      const mm = /^e([LK])_([nfd])$/.exec(slot); if (!mm) continue;
      const tab = mm[1] === 'L' ? 'sp' : 'sk';
      easy[tab][mm[2]] = { custom: m, name: m.name, easy: [mm[1] === 'L' ? 'L' : ';', mm[2]], group: 'X' };
    }
    this.easy = easy;
    this.cmdOrder = [...L].sort((a, b) => (b.seq.length - a.seq.length) || ((b.seq[0] === 6 || b.seq[0] === 4) - (a.seq[0] === 6 || a.seq[0] === 4)));
  }
  makeSp(e, ex) {
    if (!e) return null;
    if (e.custom) return e.custom;
    if (e.custom) return e.custom;
    if (e.su && (this.meter < 100 || !this.st.canSuper)) return null;
    ex = ex && !e.su && this.meter >= 33;
    const m = makeMove(e.def, e.limb, ex);
    if (ex) this.meter -= 33;
    return m;
  }
  reset() {
    this.x = this.idx ? 620 : 340; this.y = 0; this.vx = 0; this.vy = 0; this.f = this.idx ? -1 : 1;
    this.state = 'idle'; this.t = 0; this.mv = null; this.mf = 0; this.inv = 0; this.combo = 0;
    this.hist = []; this.prev = {}; this.buf = {}; this.held = {}; this.wb = false; this.juggle = 0; this.air = false; this.walkPh = 0; this.blocking = false;
    this.lastFwd = -99; this.lastBack = -99; this.fwdWas = false; this.backWas = false; this.airAtk = false;
    this.pose = IDLE; this.updateJoints();
  }
  get grounded() { return this.y >= 0 && !this.air; }
  updateJoints() { this.j = fk(this.pose, this.x, GROUND + this.y, this.f, 1); }
  hurt() {
    const j = this.j, top = Math.min(j.head[1], j.neck[1]) - 24, bot = Math.max(j.fF[1], j.fB[1], GROUND + this.y - 2);
    return { x0: j.hip[0] - 25, x1: j.hip[0] + 25, y0: top, y1: bot };
  }
  canAct() { return ['idle', 'walk', 'crouch'].includes(this.state); }
  startMove(mv, extra = {}) {
    const limbSt = this.st[mv.limb] || { spd: 1, pow: 1 };
    const spd = mv.su ? 1 : limbSt.spd;
    this.mv = mv; this.tl = timeline(mv, spd); this.mf = 0; this.state = 'attack';
    this.hits = 0; this.lastHitF = -99; this.confirm = false; this.armor = mv.armor || 0; this.moveUid = UID++;
    this.powMult = (mv.su ? 1 : limbSt.pow) * (this.cfg.dmgMul || 1); this.projDone = false;
    this.base = mv.base === 'c' ? CROUCH : mv.base === 'j' ? JUMP : IDLE;
    if (mv.su) { this.meter = 0; this.fight.emit({ t: 'super', who: this.idx, x: this.x, name: mv.name }); this.fight.hitstop = Math.max(this.fight.hitstop, 28); this.fight.superFlash = 28; }
    else if (mv.sp || mv.custom) this.fight.emit({ t: 'special', who: this.idx, name: mv.name, x: this.x, custom: mv.custom });
    else this.fight.emit({ t: 'swing', who: this.idx, heavy: mv.dmg >= 8 });
  }
  active() { return this.state === 'attack' && this.mf >= this.tl.aStart && this.mf < this.tl.aEnd; }
  recovering() { return this.state === 'attack' && this.mf >= this.tl.aEnd; }
  inStartup() { return this.state === 'attack' && this.mf < this.tl.aStart; }

  pick(btn, held) {
    const h = this.hist, isP = btn === 'LP' || btn === 'HP', grp = isP ? 'P' : 'K';
    const pref = btn === 'LP' ? 'F' : btn === 'HP' ? 'B' : null;
    const partner = { LP: 'hp', HP: 'lp', LK: 'hk', HK: 'lk' }[btn];
    const ex = this.pressed(partner, 3);
    let cands = this.cmdOrder.filter(e => e.btn === grp);
    if (pref) { const other = pref === 'F' ? 'B' : 'F'; cands = [...cands.filter(e => e.group !== other), ...cands.filter(e => e.group === other)]; }
    for (const e of cands) if (motion(h, e.seq, WIN[e.cmd])) { const m = this.makeSp(e, ex); if (m) { if (m.ex) this.consume(partner); return m; } }
    if (motion(h, [2, 5, 2], 14) || motion(h, [2, 1, 2], 14) || motion(h, [2, 3, 2], 14)) {
      const c = this.customMoves[isP ? '22P' : '22K']; if (c) return c;
    }
    if (!this.grounded) return NORMALS[{ LP: 'jP', HP: 'jHP', LK: 'jK', HK: 'jHK' }[btn]];
    if (held.down) return NORMALS['c' + btn];
    if (btn === 'LK' && held.fwd) return NORMALS.fLK;
    return this.customMoves[btn] || NORMALS[btn];
  }
  input(held) {
    const fwd = this.f > 0 ? held.r : held.l, back = this.f > 0 ? held.l : held.r;
    const d = NUM(fwd, back, held.u, held.d);
    this.hist.push(d); if (this.hist.length > 40) this.hist.shift();
    const now = this.fight.frame;
    for (const b of ['lp', 'hp', 'lk', 'hk', 'sp', 'sk', 'sh', 'su']) if (held[b] && !this.prev[b]) this.buf[b] = now;
    if (held.aim != null && held.aim !== this.prev.aim) { this.buf.aim = now; this.aimIdx = held.aim; this.aimEx = !!held.aimEx; }
    // 대시 감지 (앞앞 / 뒤뒤)
    if (fwd && !this.fwdWas) { this.dashReq = now - this.lastFwd < 12 ? 'f' : null; this.lastFwd = now; }
    if (back && !this.backWas) { this.dashReq = now - this.lastBack < 12 ? 'b' : this.dashReq; this.lastBack = now; }
    this.fwdWas = fwd; this.backWas = back;
    this.prev = { ...held };
    this.held = { ...held, fwd, back, down: held.d, up: held.u };
  }
  pressed(b, win = 6) { const t = this.buf[b]; return t != null && this.fight.frame - t <= win; }
  consume(b) { delete this.buf[b]; }

  // 버튼 → 기술 (가능하면)
  tryAttack(cancelOnly = false) {
    const h = this.held, o = this.opp;
    if (!cancelOnly && (this.pressed('hp') || this.pressed('hk')) && (h.fwd || h.back) && this.grounded && o && o.grounded && Math.abs(o.x - this.x) < 66 && o.inv <= 0 && ['idle', 'walk', 'crouch', 'block', 'land'].includes(o.state)) {
      const toss = this.pressed('hk') && !this.pressed('hp');
      this.consume('hp'); this.consume('hk'); this.fight.doThrow(this, o, h.back, toss); return 'throw';
    }
    if (this.pressed('aim')) { this.consume('aim'); const m = this.makeSp(this.specials[this.aimIdx], this.aimEx); if (m) return m; }
    const d = DIRKEY(h);
    for (const k of ['sp', 'sk', 'sh']) if (this.pressed(k)) {
      const tab = this.easy[k], e = tab[d] || tab.n || Object.values(tab)[0];
      const ex = this.pressed('su', 4);
      this.consume(k); if (ex) this.consume('su');
      const m = this.makeSp(e, ex); if (m) return m;
    }
    if (this.pressed('su') && !this.pressed('sp', 4) && !this.pressed('sk', 4) && !this.pressed('sh', 4)) {
      const e = this.easy.su[d] || this.easy.su.n; const m = this.makeSp(e); this.consume('su'); if (m) return m;
    }
    for (const [b, B] of [['hp', 'HP'], ['lp', 'LP'], ['hk', 'HK'], ['lk', 'LK']]) {
      if (this.pressed(b)) {
        const m = this.pick(B, h);
        if (cancelOnly && !(m.sp || m.su || (m === this.mv && m.chain) || (this.mv.chain && m.chain && m.limb === this.mv.limb))) continue;
        this.consume(b); return m;
      }
    }
    return null;
  }

  update(opp) {
    const h = this.held || {}, st = this.st, fight = this.fight;
    this.opp = opp;
    this.t++;
    if (this.inv > 0) this.inv--;
    // 방향
    if ((this.canAct() || this.state === 'block') && this.grounded) this.f = opp.x >= this.x ? 1 : -1;
    switch (this.state) {
      case 'idle': case 'walk': case 'crouch': {
        const m = this.tryAttack();
        if (m === 'throw') break;
        if (m) { this.startMove(m); break; }
        if (h.up && st.canJump) { this.state = 'prejump'; this.t = 0; this.jdir = h.fwd ? 1 : h.back ? -1 : 0; break; }
        if (this.dashReq && st.canDash) { this.state = this.dashReq === 'f' ? 'dash' : 'bdash'; this.t = 0; this.dashReq = null; if (this.state === 'bdash') this.inv = 7; fight.emit({ t: 'dash', who: this.idx }); break; }
        this.dashReq = null;
        if (h.down) { this.state = 'crouch'; this.vx = 0; }
        else if (h.fwd) { this.state = 'walk'; this.vx = st.walk * this.f; }
        else if (h.back) { this.state = 'walk'; this.vx = -st.walk * 0.8 * this.f; }
        else { this.state = 'idle'; this.vx = 0; }
        this.walkPh += this.vx * this.f * 0.09;
        break;
      }
      case 'prejump': if (this.t >= 3) { this.state = 'air'; this.air = true; this.jumpId = UID++; this.vy = -14.5 * this.st.ph.jumpMul; this.vx = this.jdir * 4.2 * this.f; this.airAtk = false; fight.emit({ t: 'jump', who: this.idx }); } break;
      case 'air': {
        if (!this.airAtk) { const m = this.tryAttack(); if (m && m.air) { this.airAtk = true; const vx = this.vx, vy = this.vy; this.startMove(m); this.vx = vx; this.vy = vy; } }
        break;
      }
      case 'dash': { const L = st.dashLen; this.vx = (this.t < L ? 8.5 * st.ph.dashMul : 2) * this.f; if (this.t >= L + 3) this.state = 'idle'; const m = this.t > 4 ? this.tryAttack() : null; if (m && m !== 'throw') this.startMove(m); break; }
      case 'bdash': this.vx = (this.t < 12 ? -7.5 : -1) * this.f; if (this.t > 2 && (this.pressed('hp') || this.pressed('hk'))) { this.consume('hp'); this.consume('hk'); this.startMove(NORMALS.bdA); break; } if (this.t >= 16) this.state = 'idle'; break;
      case 'attack': {
        const mv = this.mv;
        this.mf++;
        if (mv.vx) { let set = false; for (const [a, b, v] of mv.vx) if (this.mf >= a && this.mf < b) { this.vx = v * this.f; set = true; } if (!set && this.grounded) this.vx *= 0.7; }
        else if (this.grounded) this.vx *= 0.75;
        if (mv.inv && this.mf >= mv.inv[0] && this.mf <= mv.inv[1]) this.inv = Math.max(this.inv, 1);
        if (mv.proj && !this.projDone && this.mf >= this.tl.aStart) { this.projDone = true; fight.spawn(this, mv.proj); }
        // 캔슬: 맞히거나 막혔을 때 필살로
        if (this.confirm && (mv.cancel || mv.chain) && this.mf >= this.tl.aStart && this.mf < this.tl.total - 2) {
          const m = this.tryAttack(true);
          if (m) { this.startMove(m); break; }
        }
        if (mv.air) { if (this.grounded) { this.state = 'land'; this.t = 0; this.mv = null; } break; }
        if (this.mf >= this.tl.total) { this.state = 'idle'; this.mv = null; }
        break;
      }
      case 'throw': this.vx = 0; if (this.t >= 26) this.state = 'idle'; break;
      case 'land': this.vx = 0; if (this.t >= 3) this.state = 'idle'; break;
      case 'block':
        if (this.meter >= 50 && ((this.pressed('hp', 5) && this.pressed('hk', 5)) || this.pressed('su', 3))) { this.consume('hp'); this.consume('hk'); this.consume('su'); this.meter -= 50; this.startMove(NORMALS.GC); fight.emit({ t: 'gc', who: this.idx, x: this.x }); break; }
      // fallthrough
      case 'hit': this.vx *= 0.85; if (this.t >= this.stun) { this.state = 'idle'; this.combo = 0; } break;
      case 'fall': if (this.grounded && this.t > 2) { this.juggle = 0; this.wb = false; this.state = 'down'; this.t = 0; this.vx = 0; fight.emit({ t: 'thud', who: this.idx, x: this.x }); } break;
      case 'down': this.vx = 0; if (this.t >= 40 && this.hp > 0) { this.state = 'rise'; this.t = 0; } break;
      case 'rise': this.inv = 2; if (this.t >= 18) { this.state = 'idle'; this.combo = 0; } break;
    }
    // 물리
    this.x += this.vx;
    if (this.air || this.y < 0) {
      this.vy += 0.75; this.y += this.vy;
      if (this.y >= 0) { this.y = 0; this.vy = 0; this.air = false; if (this.state === 'air') { this.state = 'land'; this.t = 0; } }
    }
    this.x = Math.max(WALL_L, Math.min(WALL_R, this.x));
    if (this.state === 'fall' && this.wb && (this.x <= WALL_L + 1 || this.x >= WALL_R - 1)) {
      this.wb = false; this.vx = -this.vx * 0.5; this.vy = -8; this.juggle = 2;
      fight.emit({ t: 'wallbounce', x: this.x, y: this.j.hip[1] - 30, who: this.idx }); fight.hitstop = Math.max(fight.hitstop, 6);
    }
    this.blocking = (this.canAct() || this.state === 'block') && this.grounded && h.back;
    if (this.state !== 'attack' && this.state !== 'hit' && this.state !== 'block') this.meter = Math.min(100, this.meter);
    this.calcPose(opp);
  }

  calcPose(opp) {
    let p;
    const s = this.state;
    if (s === 'attack') p = poseAt(this.mv, this.tl, this.mf, this.base);
    else if (s === 'crouch') p = (this.held.back && opp.state === 'attack') ? CGUARD : CROUCH;
    else if (s === 'walk' || s === 'idle') {
      const near = this.held.back && (opp.state === 'attack' || this.fight.projs.some(q => q.owner !== this.idx));
      if (near) p = GUARD;
      else if (s === 'walk') { const w = Math.sin(this.walkPh); p = P({ lF: [0.32 + w * 0.35, -0.4 - Math.max(0, w) * 0.5], lB: [-0.3 - w * 0.35, -0.12 - Math.max(0, -w) * 0.5], dy: -Math.abs(w) * 3 }); }
      else { const b = Math.sin(this.fight.frame * 0.08 + this.idx); p = P({ dy: b * 1.5, aF: [0.55 + b * 0.04, 1.65], lean: 0.12 + b * 0.02 }); }
    }
    else if (s === 'throw') p = this.t < 10 ? P({ aF: [1.6, 0.4], aB: [1.5, 0.5], lean: 0.3, dx: 6 }) : P({ aF: [2.9, 0.2], aB: [2.8, 0.2], lean: -0.4 });
    else if (s === 'prejump' || s === 'land') p = lerpPose(IDLE, CROUCH, 0.5);
    else if (s === 'air') p = JUMP;
    else if (s === 'dash') p = P({ lean: 0.4, lF: [0.8, -0.6], lB: [-0.6, -0.4] });
    else if (s === 'bdash') p = P({ lean: -0.2, lF: [0.5, -0.2], lB: [-0.2, -0.6] });
    else if (s === 'block') p = this.held.down ? CGUARD : GUARD;
    else if (s === 'hit') p = this.crouchHit ? CHURT : lerpPose(HURT, IDLE, Math.max(0, (this.t - this.stun * 0.5) / (this.stun * 0.5)));
    else if (s === 'fall') p = lerpPose(HURT, DOWN, Math.min(1, this.t / 18));
    else if (s === 'down' || s === 'ko') p = DOWN;
    else if (s === 'rise') p = lerpPose(DOWN, IDLE, this.t / 18);
    else p = IDLE;
    this.pose = clampPose(p, this.st.limits); this.updateJoints();
  }
}

export function fighterFor(parts, custom) { return new Fight({ parts: JSON.parse(JSON.stringify(parts)), custom }, { parts: JSON.parse(JSON.stringify(parts)) }).f[0]; }
export class Fight {
  constructor(cfgA, cfgB, o = {}) {
    this.rand = rng(o.seed || 7);
    this.f = [new Fighter(cfgA, 0, this), new Fighter(cfgB, 1, this)];
    this.rounds = o.rounds || 3; this.need = Math.ceil(this.rounds / 2);
    this.round = 1; this.wins = [0, 0]; this.frame = 0; this.events = [];
    this.projs = []; this.hitstop = 0; this.superFlash = 0;
    this.roundFrames = o.roundFrames || ROUND_FRAMES; // 탑 80층부터 50초 (tower.md 1절)
    this.startRound();
  }
  emit(e) { this.events.push(e); }
  startRound() {
    for (const f of this.f) { f.reset(); f.hp = f.st.maxHp; }
    this.projs = []; this.phase = 'intro'; this.pt = 0; this.timer = this.roundFrames; this.koWho = -1;
    this.emit({ t: 'round', n: this.round });
  }
  nextRound() { this.round++; this.startRound(); }
  spawn(owner, pr) {
    const j = owner.j, hand = j[END[owner.mv.limb]];
    this.projs.push({ owner: owner.idx, x: hand[0], y: pr.ground ? GROUND - 14 : hand[1], vx: pr.spd * owner.f, dmg: pr.dmg, r: pr.r, kind: pr.kind, life: pr.life, kd: pr.kd, ox: owner.x, pow: owner.powMult, lvl: pr.lvl || 'mid', hs: pr.hs, su: owner.mv.su });
    this.emit({ t: 'proj', who: owner.idx, kind: pr.kind });
  }
  step(inA, inB) {
    this.frame++;
    const [a, b] = this.f;
    if (this.phase === 'intro') { this.pt++; for (const f of this.f) f.calcPose(f === a ? b : a); if (this.pt >= 80) { this.phase = 'fight'; this.emit({ t: 'go' }); } return; }
    if (this.phase === 'roundend' || this.phase === 'matchend' || this.phase === 'corner') {
      this.pt++;
      for (const f of this.f) { f.held = {}; f.update(f === a ? b : a); }
      if (this.phase === 'roundend' && this.pt >= 140) this.endRound();
      return;
    }
    a.input(inA || {}); b.input(inB || {});
    if (this.hitstop > 0) { this.hitstop--; if (this.superFlash > 0) this.superFlash--; return; }
    a.update(b); b.update(a);
    // 몸 겹침 밀어내기
    const dx = b.x - a.x;
    if (Math.abs(dx) < 46 && Math.abs(a.y - b.y) < 90) {
      const push = (46 - Math.abs(dx)) / 2 * (dx >= 0 ? 1 : -1);
      a.x -= push; b.x += push;
      for (const f of this.f) f.x = Math.max(WALL_L, Math.min(WALL_R, f.x));
      if (Math.abs(b.x - a.x) < 46) { if (a.x <= WALL_L + 1) b.x = a.x + 46; else if (b.x <= WALL_L + 1) a.x = b.x + 46; else if (a.x >= WALL_R - 1) b.x = a.x - 46; else if (b.x >= WALL_R - 1) a.x = b.x - 46; }
      a.updateJoints(); b.updateJoints();
    }
    this.checkHit(a, b); this.checkHit(b, a);
    this.stepProjs();
    if (this.phase === 'fight') {
      this.timer--;
      const ko = this.f.findIndex(f => f.hp <= 0);
      if (ko >= 0) { this.koWho = ko; this.phase = 'roundend'; this.pt = 0; this.emit({ t: 'ko', who: ko }); }
      else if (this.timer <= 0) { this.phase = 'roundend'; this.pt = 0; this.emit({ t: 'timeup' }); }
    }
  }
  endRound() {
    const [a, b] = this.f;
    let w = this.koWho >= 0 ? 1 - this.koWho : (a.hp / a.st.maxHp > b.hp / b.st.maxHp + 0.001 ? 0 : b.hp / b.st.maxHp > a.hp / a.st.maxHp + 0.001 ? 1 : -1);
    if (w >= 0) this.wins[w]++;
    this.lastWinner = w;
    if (this.wins[0] >= this.need || this.wins[1] >= this.need || this.round >= this.rounds) {
      this.phase = 'matchend';
      this.winner = this.wins[0] > this.wins[1] ? 0 : this.wins[1] > this.wins[0] ? 1 : (a.hp >= b.hp ? 0 : 1);
      this.emit({ t: 'matchend', winner: this.winner });
    } else { this.phase = 'corner'; this.emit({ t: 'corner' }); }
  }
  checkHit(A, D) {
    if (!A.active() || A.hits >= (A.mv.hits || 1) || A.mv.dmg <= 0 || A.mv.counter) return;
    if (A.mv.grab) {
      A.hits = 99;
      if (Math.abs(D.x - A.x) < A.mv.grab && D.grounded && D.inv <= 0 && !['fall', 'down', 'rise', 'ko', 'hit', 'air', 'prejump'].includes(D.state)) this.doGrab(A, D);
      else this.emit({ t: 'whiff', who: A.idx });
      return;
    }
    if (A.hits > 0 && this.frame - A.lastHitF < (A.mv.every || 99)) return;
    if (D.inv > 0 || ['down', 'rise', 'ko'].includes(D.state)) return;
    if (D.state === 'fall' && !(A.mv.launch || A.mv.hits > 1 || D.juggle > 0)) return;
    const end = END[A.mv.limb];
    let pt = A.j[end]; const r = A.mv.r || 15, hb = D.hurt();
    const ext = A.st.reach && A.st.reach[A.mv.limb];
    if (ext) { const base = A.j[{ hF: 'eF', hB: 'eB', fF: 'kF', fB: 'kB' }[end]]; if (base) { const dx = pt[0] - base[0], dy = pt[1] - base[1], L = Math.hypot(dx, dy) || 1; pt = [pt[0] + dx / L * ext, pt[1] + dy / L * ext]; } }
    const cx = Math.max(hb.x0, Math.min(pt[0], hb.x1)), cy = Math.max(hb.y0, Math.min(pt[1], hb.y1));
    if ((pt[0] - cx) ** 2 + (pt[1] - cy) ** 2 > r * r) return;
    A.hits++; A.lastHitF = this.frame;
    if (D.state === 'fall' && D.juggle > 0 && !(A.mv.hits > 1)) D.juggle--;
    this.resolve(A, D, A.mv, A.mv.dmg * A.powMult, pt, A.mv.kdLast && A.hits >= A.mv.hits);
  }
  canBlock(D, lvl) {
    if (!D.grounded || !D.held || !D.held.back) return false;
    if (!(D.canAct() || D.state === 'block')) return false;
    if (lvl === 'low' && !D.held.down) return false;
    if (lvl === 'over' && D.held.down) return false;
    return true;
  }
  resolve(A, D, mv, dmg, pt, forceKd = false) {
    const fx = A.f, chip = mv.sp || mv.su || mv.proj;
    if (D.state === 'attack' && D.mv.counter && D.mf >= D.mv.counter[0] && D.mf <= D.mv.counter[1] && !mv.proj && !mv.grab) {
      this.emit({ t: 'parry', x: pt[0], y: pt[1], who: D.idx });
      D.mf = Math.max(D.mf, D.tl.total - 8); D.inv = 10;
      const cm = { dmg: D.mv.dmg, hs: 24, bs: 14, kb: 16, lvl: 'mid', kd: true, sp: true };
      this.hitstop = 14;
      this.resolve(D, A, cm, D.mv.dmg * D.powMult, [A.x, A.j.neck[1]]);
      return;
    }
    if (D.state === 'attack' && D.armor > 0 && D.inStartup()) {
      D.armor--; D.hp -= dmg * 0.5 * D.st.armorMult; this.hitstop = 7;
      this.emit({ t: 'armor', x: pt[0], y: pt[1], who: D.idx }); this.partDamage(D, pt, dmg * 0.5);
      if (D.hp <= 0) { D.state = 'fall'; D.air = true; D.vy = -6; D.t = 0; }
      return;
    }
    if (this.canBlock(D, mv.lvl)) {
      D.state = 'block'; D.t = 0; D.stun = mv.bs; D.vx = -(mv.kb * 0.6) * D.f;
      if (chip) D.hp -= dmg * 0.18 * D.st.armorMult;
      if (D.hp <= 0) D.hp = 1;
      A.confirm = true; A.meter = Math.min(100, A.meter + 2 * A.st.meterGain); D.meter = Math.min(100, D.meter + 1.5 * D.st.meterGain);
      this.pushback(A, D, mv.kb * 0.5);
      this.hitstop = Math.max(this.hitstop, mv.su ? 10 : 5);
      this.emit({ t: 'block', x: pt[0], y: pt[1], who: D.idx, heavy: mv.dmg >= 8 });
      this.partDamage(D, pt, dmg * 0.12, 'armF');
      return;
    }
    const counter = D.state === 'attack' && D.inStartup(), pun = D.state === 'attack' && !counter; // pun: 상대 기술이 나온 뒤(헛친 틈)를 때림 — 성향 세기용
    const scale = Math.max(0.45, 1 - D.combo * 0.12);
    let dd = dmg * D.st.armorMult * scale * (counter ? 1.25 : 1) * (mv.lvl === 'low' ? D.st.lowVuln : 1);
    D.hp -= dd; D.combo++;
    A.confirm = true; A.meter = Math.min(100, A.meter + (4 + dd * 0.5) * A.st.meterGain); D.meter = Math.min(100, D.meter + 3 * D.st.meterGain);
    D.crouchHit = D.state === 'crouch' || (D.held && D.held.down && D.grounded);
    const kd = mv.kd && (!mv.hits || forceKd || mv.hits === 1) || forceKd || (mv.launch && !D.grounded) || !D.grounded || D.hp <= 0;
    D.mv = null;
    if (kd || (mv.launch && mv.kd)) { D.state = 'fall'; D.t = 0; D.air = true; D.vy = mv.launch ? -11 : -7; D.vx = -(mv.wb ? 10 : 3.5) * D.f; if (D.y >= 0) D.y = -1; if (mv.wb) D.wb = true; }
    else if (mv.launch && !mv.kd) { D.state = 'hit'; D.t = 0; D.stun = mv.hs; }
    else { D.state = 'hit'; D.t = 0; D.stun = mv.hs + (counter ? 4 : 0); D.vx = -(mv.kb * 0.5) * D.f; }
    this.pushback(A, D, mv.kb);
    const big = dd >= 12 || mv.su;
    this.hitstop = Math.max(this.hitstop, D.hp <= 0 ? 38 : mv.su ? 12 : dd >= 9 ? 10 : dd >= 6 ? 7 : 5);
    this.emit({ t: 'hit', x: pt[0], y: pt[1], who: D.idx, dmg: dd, big, counter, pun, combo: D.combo, kind: mv.fx, su: mv.su, ex: mv.ex });
    if (mv.hs >= 40 && D.state === 'hit') this.emit({ t: 'dizzy', who: D.idx });
    this.partDamage(D, pt, dd);
  }
  doGrab(A, D) {
    const dd = A.mv.dmg * A.powMult * D.st.armorMult;
    D.hp -= dd; D.mv = null; D.state = 'fall'; D.t = 0; D.air = true; D.y = -1; D.vy = -10; D.vx = 5 * A.f;
    A.meter = Math.min(100, A.meter + 8 * A.st.meterGain);
    this.hitstop = Math.max(this.hitstop, D.hp <= 0 ? 38 : A.mv.su ? 16 : 12);
    this.emit({ t: 'hit', x: D.x, y: D.j.hip[1] - 30, who: D.idx, dmg: dd, big: true, throw: true, combo: 1, kind: A.mv.fx || 'spark', su: A.mv.su });
    this.partDamage(D, [D.x, D.j.hip[1] - 20], dd, 'core');
  }
  doThrow(A, D, backThrow, toss) {
    A.state = 'throw'; A.t = 0; A.vx = 0;
    const dd = (toss ? 10 : 12) * D.st.armorMult;
    D.hp -= dd; D.mv = null; D.state = 'fall'; D.t = 0; D.air = true; D.y = -1; D.vy = toss ? -11 : -9;
    if (backThrow) { D.x = A.x - 40 * A.f; D.vx = -4 * A.f; } else D.vx = (toss ? 9 : 4.5) * A.f;
    if (toss) D.wb = true;
    A.meter = Math.min(100, A.meter + 8 * A.st.meterGain);
    this.hitstop = Math.max(this.hitstop, D.hp <= 0 ? 38 : 10);
    this.emit({ t: 'hit', x: D.x, y: D.j.hip[1] - 30, who: D.idx, dmg: dd, big: true, throw: true, combo: 1 });
    this.partDamage(D, [D.x, D.j.hip[1] - 20], dd, 'core');
  }
  pushback(A, D, kb) {
    // 구석이면 때린 쪽이 밀림
    const dir = A.f;
    const room = dir > 0 ? WALL_R - D.x : D.x - WALL_L;
    if (room < kb) { A.x -= (kb - room) * dir * 0.8; A.x = Math.max(WALL_L, Math.min(WALL_R, A.x)); }
  }
  partDamage(D, pt, dmg, slot) {
    if (!slot) {
      const j = D.j;
      slot = pt[1] < j.neck[1] + 6 ? 'head' : pt[1] > j.hip[1] + 12 ? 'legs' : (this.rand() < 0.25 ? 'batt' : 'core');
    }
    const p = D.parts[slot]; const before = p.cond;
    p.cond = Math.max(0, p.cond - dmg * 0.55);
    if (before > 0 && p.cond <= 0) { this.emit({ t: 'break', who: D.idx, slot, x: pt[0], y: pt[1] }); D.restat(); }
    else if (before >= 30 && p.cond < 30) { this.emit({ t: 'crack', who: D.idx, slot }); D.restat(); }
  }
  stepProjs() {
    for (const q of this.projs) {
      q.x += q.vx; q.life--;
      const D = this.f[1 - q.owner];
      // 서로 상쇄
      for (const o of this.projs) if (o !== q && o.owner !== q.owner && o.life > 0 && Math.abs(o.x - q.x) < 30) { q.life = 0; o.life = 0; this.emit({ t: 'clash', x: q.x, y: q.y }); }
      if (q.life <= 0) continue;
      if (D.inv > 0 || ['down', 'rise', 'ko', 'fall'].includes(D.state)) continue;
      const hb = D.hurt(), cx = Math.max(hb.x0, Math.min(q.x, hb.x1)), cy = Math.max(hb.y0, Math.min(q.y, hb.y1));
      if ((q.x - cx) ** 2 + (q.y - cy) ** 2 <= q.r * q.r) {
        q.life = 0;
        const A = this.f[q.owner];
        this.resolve(A, D, { dmg: q.dmg, hs: q.hs || 20, bs: 14, kb: 10, lvl: q.lvl, proj: true, kd: q.kd, su: q.su, sp: true, fx: q.kind === 'ice' ? 'ice' : null }, q.dmg * (q.pow || 1), [q.x, q.y]);
      }
      if (q.x < 0 || q.x > 960) q.life = 0;
    }
    this.projs = this.projs.filter(q => q.life > 0);
  }
}

export { STYLES, makeAI, makeMasher, tierOver, careerOver, floorOver, floorLv, biasOver } from './ai.js';
