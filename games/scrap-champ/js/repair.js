// 손으로 고치기: 망치질(머리) · 볼트 풀기(몸통) · 전선 잇기(팔) · 용접(다리) · 퓨즈 갈기(배터리)
// 마우스/터치로. 키보드만 쓰면 스페이스로 대신(조금 덜 고쳐짐).
import { PARTS, SLOTS, SLOT_TYPE, SLOT_NAME } from './data.js';
import { drawRobotAt } from './rig.js';
import { sfx } from './audio.js';
import { GFX } from './gfx.js';
// 캔버스 해상도 = 화면에 보이는 크기 × 기기 픽셀 비율 (1920 화면·폰에서도 또렷). 최대 3배
const DP = cv => { const w = cv && cv.getBoundingClientRect().width || 480; return Math.max(1, Math.min(3, Math.max(GFX.cap, w * (window.devicePixelRatio || 1) / 480))); };

// 이음 그림 (assets/repair/, 만들기: python3 tools/build_village.py). 그림 바꾸면 VER 올림.
// 아직 안 온 그림(코드 도형으로 그림): 소켓 3색(전선 꽂는 구멍), 퓨즈 통(쓰레기통), 새 퓨즈 상자, 퓨즈 스위치 레버, 용접 금(크랙) 선
const RDIR = 'assets/repair/', RVER = '?v=20261202b';
const RIMG = {};
for (const n of ['bolt', 'bolt_nut', 'fuse_burnt', 'fuse_new', 'hammerplate', 'spark', 'wire_blue', 'wire_red', 'wire_yellow',
  'socket_red', 'socket_blue', 'socket_yellow', 'fuse_holder', 'fuse_tray', 'switch_lever', 'weld_crack']) { const i = new Image(); i.src = RDIR + n + '.webp' + RVER; RIMG[n] = i; }
const ok = i => i && i.complete && i.naturalWidth > 0;
const WIRE_IMG = { '#e84a3c': 'wire_red', '#2e7bd8': 'wire_blue', '#ffd23f': 'wire_yellow' };
const SOCKET_IMG = { '#e84a3c': 'socket_red', '#2e7bd8': 'socket_blue', '#ffd23f': 'socket_yellow' };
// 그림을 가운데 (x, y) 에 폭 w 로
const put = (c, im, x, y, w) => { const h = w * im.naturalHeight / im.naturalWidth; c.drawImage(im, x - w / 2, y - h / 2, w, h); };

const GW = 480, GH = 300;
const KIND = { head: 'hammer', core: 'bolts', arm: 'wires', legs: 'weld', batt: 'fuse' };
export const KIND_NAME = { hammer: ['망치로 펴기', 'Hammer dents'], bolts: ['볼트 풀기', 'Unscrew bolts'], wires: ['전선 잇기', 'Reconnect wires'], weld: ['금 용접', 'Weld the crack'], fuse: ['퓨즈 갈기', 'Swap the fuse'] };
const HINT = {
  hammer: ['고리가 점선에 딱 겹칠 때 탭!  (스페이스)', 'Tap when the ring hits the dashed circle! (Space)'],
  bolts: ['볼트를 잡고 시계 반대로 빙글빙글 (스페이스 연타)', 'Grab a bolt and circle counter-clockwise (mash Space)'],
  wires: ['같은 색 구멍으로 끌어다 꽂기 (스페이스)', 'Drag each wire to the same color socket (Space)'],
  weld: ['금 시작점(○)부터 선을 따라 꾹 누르고 긋기 (스페이스 꾹)', 'Press at ○ and trace along the crack (hold Space)'],
  fuse: ['탄 퓨즈를 통으로 → 새 퓨즈를 꽂고 → 스위치 딸깍 (스페이스)', 'Old fuse to bin → new fuse in → flip switch (Space)'],
};

function plate(c, col) {
  c.fillStyle = '#1d222b'; c.fillRect(0, 0, GW, GH);
  c.fillStyle = col; c.beginPath(); c.roundRect(30, 24, GW - 60, GH - 48, 14); c.fill();
  c.strokeStyle = '#14161a'; c.lineWidth = 4; c.stroke();
  c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(40, 34, GW - 80, 30);
  c.fillStyle = 'rgba(150,70,30,.3)'; for (let i = 0; i < 7; i++) { c.beginPath(); c.ellipse(60 + (i * 97) % 360, 60 + (i * 61) % 180, 9, 5, i, 0, 7); c.fill(); }
}
class Game {
  constructor(col) { this.col = col; this.t = 0; this.err = 0; this.done = false; this.kb = false; this.fx = []; }
  sparks(x, y, n = 10, col = '#ffd23f') { for (let i = 0; i < n; i++) { const a = Math.random() * 7, v = 2 + Math.random() * 4; this.fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, l: 20, col }); } }
  drawFx(c) { for (const p of this.fx) { p.x += p.vx; p.y += p.vy; p.vy += 0.3; p.l--; c.strokeStyle = p.col; c.lineWidth = 2; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 2, p.y - p.vy * 2); c.stroke(); } this.fx = this.fx.filter(p => p.l > 0); }
  quality() { const q = 1 - Math.max(0, this.t - this.par) / this.par * 0.6 - this.err * 0.12; return Math.max(0.25, Math.min(this.kb ? 0.8 : 1, q)); }
  down() { } move() { } up() { } key() { }
}
class Hammer extends Game {
  constructor(col) { super(col); this.par = 5; this.dents = [[140, 110], [330, 90], [220, 200], [370, 210]].map(([x, y]) => ({ x, y, ok: false })); this.i = 0; this.ring = 80; }
  update(dt) { this.t += dt; this.ring -= dt * 75; if (this.ring < 4) { this.ring = 80; } }
  hit() {
    const d = this.dents[this.i]; if (!d) return;
    if (Math.abs(this.ring - 22) < 8) { d.ok = true; sfx.clang(); this.sparks(d.x, d.y, 14); this.i++; this.ring = 80; if (this.i >= this.dents.length) this.done = true; }
    else { this.err++; sfx.bad(); this.ring = 80; }
  }
  down() { this.hit(); } key(k) { if (k === 'Space') { this.hit(); } }
  draw(c) {
    plate(c, this.col);
    const pi = RIMG.hammerplate;
    if (ok(pi)) { // 찌그러진 철판 그림을 판 안쪽에 맞춰 (테두리 빼고 가운데만)
      const k = pi.naturalWidth / 599;
      c.save(); c.beginPath(); c.roundRect(30, 24, GW - 60, GH - 48, 14); c.clip();
      c.drawImage(pi, 40 * k, 130 * k, 520 * k, 310 * k, 30, 24, GW - 60, GH - 48);
      c.restore(); c.strokeStyle = '#14161a'; c.lineWidth = 4; c.beginPath(); c.roundRect(30, 24, GW - 60, GH - 48, 14); c.stroke();
    }
    this.dents.forEach((d, i) => {
      if (d.ok) { c.fillStyle = 'rgba(255,255,255,.25)'; c.beginPath(); c.arc(d.x, d.y, 20, 0, 7); c.fill(); return; }
      const g = c.createRadialGradient(d.x - 5, d.y - 5, 2, d.x, d.y, 24); g.addColorStop(0, 'rgba(0,0,0,.6)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.beginPath(); c.arc(d.x, d.y, 24, 0, 7); c.fill();
      if (i === this.i) {
        c.setLineDash([5, 5]); c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.arc(d.x, d.y, 22, 0, 7); c.stroke(); c.setLineDash([]);
        c.strokeStyle = Math.abs(this.ring - 22) < 8 ? '#3ce07a' : '#ffd23f'; c.lineWidth = 4; c.beginPath(); c.arc(d.x, d.y, Math.max(1, this.ring), 0, 7); c.stroke();
      }
    });
    this.drawFx(c);
  }
}
class Bolts extends Game {
  constructor(col) { super(col); this.par = 7; this.b = [[90, 70], [390, 70], [90, 230], [390, 230]].map(([x, y]) => ({ x, y, turn: 0, out: false })); this.grab = null; }
  update(dt) { this.t += dt; }
  down(x, y) { this.grab = this.b.find(b => !b.out && Math.hypot(x - b.x, y - b.y) < 60) || null; if (this.grab) this.la = Math.atan2(y - this.grab.y, x - this.grab.x); }
  move(x, y) {
    const b = this.grab; if (!b) return;
    const a = Math.atan2(y - b.y, x - b.x); let d = a - this.la; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; this.la = a;
    if (d < 0) { b.turn += -d; if (Math.random() < 0.3) sfx.screw(); } else if (d > 0.05) { b.turn = Math.max(0, b.turn - d * 0.3); if (Math.random() < 0.1) { this.err += 0.05; } }
    this.check(b);
  }
  check(b) { if (b.turn >= Math.PI * 3 && !b.out) { b.out = true; sfx.pop(); this.sparks(b.x, b.y, 8, '#ddd'); this.grab = null; if (this.b.every(q => q.out)) { this.done = true; sfx.clang(); } } }
  up() { this.grab = null; }
  key(k) { if (k === 'Space') { const b = this.b.find(q => !q.out); if (b) { b.turn += 0.9; sfx.screw(); this.check(b); } } }
  draw(c) {
    plate(c, this.col);
    for (const b of this.b) {
      if (b.out) {
        c.fillStyle = '#111'; c.beginPath(); c.arc(b.x, b.y, 8, 0, 7); c.fill();
        if (ok(RIMG.bolt)) { const im = RIMG.bolt, w = 46, h = w * im.naturalHeight / im.naturalWidth; c.drawImage(im, b.x + (b.x < GW / 2 ? 12 : -12 - w), b.y + 6, w, h); } // 빠진 볼트가 옆에 놓임
        continue;
      }
      c.save(); c.translate(b.x, b.y - Math.min(10, b.turn * 1.2)); c.rotate(-b.turn);
      if (ok(RIMG.bolt_nut)) { const im = RIMG.bolt_nut, w = 54, h = w * im.naturalHeight / im.naturalWidth; c.drawImage(im, -w / 2, -h / 2, w, h); }
      else { c.fillStyle = '#c8ced3'; c.beginPath(); for (let i = 0; i < 6; i++) c.lineTo(Math.cos(i * 1.047) * 20, Math.sin(i * 1.047) * 20); c.closePath(); c.fill(); c.strokeStyle = '#14161a'; c.lineWidth = 3; c.stroke(); c.fillStyle = '#7a8288'; c.fillRect(-12, -2, 24, 4); }
      c.restore();
      c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 4; c.beginPath(); c.arc(b.x, b.y, 32, 0, (b.turn / (Math.PI * 3)) * Math.PI * 2); c.stroke();
      if (b === this.grab) { c.strokeStyle = '#ffd23f'; c.setLineDash([4, 6]); c.beginPath(); c.arc(b.x, b.y, 44, 0, 7); c.stroke(); c.setLineDash([]); }
    }
    c.fillStyle = 'rgba(255,255,255,.7)'; c.font = 'bold 30px sans-serif'; c.textAlign = 'center'; c.fillText('↺', 240, 160);
    this.drawFx(c);
  }
}
class Wires extends Game {
  constructor(col) {
    super(col); this.par = 6;
    const cols = ['#e84a3c', '#2e7bd8', '#ffd23f'];
    const L = [...cols].sort(() => Math.random() - 0.5), R = [...cols].sort(() => Math.random() - 0.5);
    this.L = L.map((c, i) => ({ c, x: 70, y: 80 + i * 70, done: false }));
    this.R = R.map((c, i) => ({ c, x: 410, y: 80 + i * 70 }));
    this.drag = null; this.p = [0, 0];
  }
  update(dt) { this.t += dt; }
  down(x, y) { this.drag = this.L.find(w => !w.done && Math.hypot(x - w.x, y - w.y) < 36) || null; this.p = [x, y]; }
  move(x, y) { this.p = [x, y]; }
  up(x, y) {
    if (!this.drag) return;
    const s = this.R.find(s => Math.hypot(x - s.x, y - s.y) < 40);
    if (s) this.connect(this.drag, s);
    this.drag = null;
  }
  connect(w, s) {
    if (s.c === w.c) { w.done = true; w.to = s; sfx.plug(); this.sparks(s.x, s.y, 6, '#9ad1ff'); if (this.L.every(q => q.done)) { this.done = true; sfx.good(); } }
    else { this.err++; sfx.zap(); this.sparks(s.x, s.y, 12, '#9ad1ff'); }
  }
  key(k) { if (k === 'Space') { const w = this.L.find(q => !q.done); if (w) { this.kb = true; this.t += 0.6; this.connect(w, this.R.find(s => s.c === w.c)); } } }
  wire(c, a, b, col) {
    const im = RIMG[WIRE_IMG[col]];
    if (ok(im)) { // 전선 그림의 두 구리 끝(왼쪽 아래 → 오른쪽 위)을 a → b 에 맞춰 늘림. 굵기는 그대로
      const k = im.naturalWidth / 1100, tl = [0, 171 * k], tr = [1099 * k, 24 * k], D = Math.hypot(tr[0] - tl[0], tr[1] - tl[1]);
      const L = Math.max(30, Math.hypot(b[0] - a[0], b[1] - a[1]));
      c.save(); c.translate(a[0], a[1]); c.rotate(Math.atan2(b[1] - a[1], b[0] - a[0])); c.scale(L / D, 0.24 / k); c.rotate(-Math.atan2(tr[1] - tl[1], tr[0] - tl[0]));
      c.drawImage(im, -tl[0], -tl[1]); c.restore(); return;
    }
    c.lineCap = 'round'; c.strokeStyle = '#14161a'; c.lineWidth = 11; c.beginPath(); c.moveTo(a[0], a[1]); c.bezierCurveTo(a[0] + 120, a[1], b[0] - 120, b[1], b[0], b[1]); c.stroke();
    c.strokeStyle = col; c.lineWidth = 7; c.stroke();
  }
  draw(c) {
    plate(c, this.col);
    c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(110, 50, 260, 200);
    for (const s of this.R) { const si = RIMG[SOCKET_IMG[s.c]]; if (ok(si)) { put(c, si, s.x, s.y, 50); continue; } c.fillStyle = '#222'; c.beginPath(); c.arc(s.x, s.y, 16, 0, 7); c.fill(); c.strokeStyle = s.c; c.lineWidth = 5; c.stroke(); }
    for (const w of this.L) {
      if (w.done) this.wire(c, [w.x, w.y], [w.to.x, w.to.y], w.c);
      else if (w === this.drag) this.wire(c, [w.x, w.y], this.p, w.c);
      else if (ok(RIMG[WIRE_IMG[w.c]])) this.wire(c, [w.x, w.y], [w.x + 120, w.y + 16], w.c);
      else { this.wire(c, [w.x, w.y], [w.x + 40, w.y + 18], w.c); c.fillStyle = '#ffd23f'; c.fillRect(w.x + 36, w.y + 14, 8, 8); }
      c.fillStyle = w.c; c.beginPath(); c.arc(w.x, w.y, 13, 0, 7); c.fill(); c.strokeStyle = '#14161a'; c.lineWidth = 3; c.stroke();
    }
    this.drawFx(c);
  }
}
class Weld extends Game {
  constructor(col) {
    super(col); this.par = 5;
    const pts = [[70, 150]]; for (let i = 1; i <= 6; i++) pts.push([70 + i * 57, 150 + (i % 2 ? -1 : 1) * (30 + Math.random() * 40)]);
    this.path = []; for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < 10; k++) { const t = k / 10; this.path.push([pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t]); }
    this.path.push(pts[pts.length - 1]); this.pts = pts; this.prog = 0; this.pressing = false; this.p = null; this.off = 0; this.sp = []; this.spLast = -1;
  }
  // 용접 불꽃 그림: 용접이 될 때만 0.45초 터지고 사라짐 (너무 자주 안 겹치게 0.15초 간격)
  spark(x, y, big) {
    if (!ok(RIMG.spark)) return this.sparks(x, y, big ? 10 : 3, '#ffd23f');
    if (!big && this.t - this.spLast < 0.15) return; this.spLast = this.t;
    this.sp.push({ x, y, a: 0, life: big ? 0.6 : 0.45, rot: (Math.random() - 0.5) * 0.8, s: big ? 1.4 : 0.8 + Math.random() * 0.3 });
  }
  update(dt) {
    this.t += dt; for (const s of this.sp) s.a += dt; this.sp = this.sp.filter(s => s.a < s.life);
    if (this.kbHold) { this.kb = true; this.prog = Math.min(this.path.length - 1, this.prog + dt * 14); if (Math.random() < 0.5) { const q = this.path[this.prog | 0]; this.spark(q[0], q[1]); sfx.weld(); } if (this.prog >= this.path.length - 1) this.finish(); }
  }
  finish() { if (!this.done) { this.done = true; sfx.good(); const q = this.path[this.path.length - 1]; this.spark(q[0], q[1], true); } }
  down(x, y) { this.pressing = true; this.move(x, y); }
  move(x, y) {
    this.p = [x, y]; if (!this.pressing) return;
    const next = this.path.slice(this.prog | 0, (this.prog | 0) + 6);
    let best = -1; next.forEach((q, i) => { if (Math.hypot(q[0] - x, q[1] - y) < 20) best = i; });
    if (best >= 0) { this.prog = Math.min(this.path.length - 1, (this.prog | 0) + best + (best > 0 ? 0 : 0.35)); const q = this.path[this.prog | 0]; this.spark(q[0], q[1]); sfx.weld(); if (this.prog >= this.path.length - 1) this.finish(); }
    else { const near = this.path[this.prog | 0]; if (Math.hypot(near[0] - x, near[1] - y) > 34) { this.off += 1; if (this.off % 12 === 1) { this.err += 0.5; sfx.bad(); } } }
  }
  up() { this.pressing = false; }
  key(k, isDown) { if (k === 'Space') this.kbHold = isDown; }
  draw(c) {
    plate(c, this.col);
    c.lineCap = 'round';
    const ci = RIMG.weld_crack;
    if (ok(ci)) { // 긴 가로 금 그림을 꺾인 마디마다 한 조각씩 (마디 방향으로 돌려서). 금 줄은 그림 세로 가운데
      const P = this.pts, k = P.length - 1, sw = ci.naturalWidth / k, sh = ci.naturalHeight * 0.3, sy = ci.naturalHeight * 0.35, H = 15;
      for (let i = 0; i < k; i++) {
        const [x0, y0] = P[i], [x1, y1] = P[i + 1], L = Math.hypot(x1 - x0, y1 - y0);
        c.save(); c.translate(x0, y0); c.rotate(Math.atan2(y1 - y0, x1 - x0)); c.drawImage(ci, i * sw, sy, sw, sh, -2, -H / 2, L + 4, H); c.restore();
      }
    } else { c.strokeStyle = '#0c0c0c'; c.lineWidth = 5; c.beginPath(); this.path.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.stroke(); }
    const n = this.prog | 0;
    if (n > 0) {
      c.strokeStyle = '#d7dde2'; c.lineWidth = 10; c.beginPath(); for (let i = 0; i <= n; i++) i ? c.lineTo(this.path[i][0], this.path[i][1]) : c.moveTo(this.path[0][0], this.path[0][1]); c.stroke();
      c.strokeStyle = '#ff9f1c'; c.lineWidth = 6; c.beginPath(); for (let i = Math.max(0, n - 6); i <= n; i++) i > Math.max(0, n - 6) ? c.lineTo(this.path[i][0], this.path[i][1]) : c.moveTo(this.path[i][0], this.path[i][1]); c.stroke();
    }
    const s = this.path[n]; c.strokeStyle = '#3ce07a'; c.lineWidth = 3; c.beginPath(); c.arc(s[0], s[1], 14, 0, 7); c.stroke();
    if (this.pressing && this.p) { c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.arc(this.p[0], this.p[1], 5, 0, 7); c.fill(); }
    const im = RIMG.spark;
    for (const s of this.sp) {
      const u = s.a / s.life, w = 72 * s.s * (0.6 + 0.5 * Math.min(1, u * 3)), h = w * im.naturalHeight / im.naturalWidth;
      c.save(); c.globalAlpha = Math.min(1, (1 - u) * 2); c.translate(s.x, s.y); c.rotate(s.rot); c.drawImage(im, -w / 2, -h * 0.75, w, h); c.restore();
    }
    this.drawFx(c);
  }
}
class Fuse extends Game {
  constructor(col) { super(col); this.par = 6; this.step = 0; this.drag = null; this.pos = { old: [240, 130], nu: [90, 240] }; this.lever = 0; this.hold = 0.3; }
  update(dt) { this.t += dt; }
  down(x, y) {
    if (this.step === 0 && Math.hypot(x - this.pos.old[0], y - this.pos.old[1]) < 50) this.drag = 'old';
    if (this.step === 1 && Math.hypot(x - this.pos.nu[0], y - this.pos.nu[1]) < 50) this.drag = 'nu';
    if (this.step === 2 && x > 340 && y < 130) this.flip();
  }
  move(x, y) { if (this.drag) this.pos[this.drag] = [x, y]; }
  up() {
    if (this.drag === 'old') { const p = this.pos.old; if (p[0] > 330 && p[1] > 190) { this.step = 1; sfx.crate(); } else { this.pos.old = [240, 130]; } }
    if (this.drag === 'nu') { const p = this.pos.nu; if (Math.hypot(p[0] - 240, p[1] - 130) < 45) { this.step = 2; this.pos.nu = [240, 130]; sfx.plug(); } else { this.err += 0.5; this.pos.nu = [90, 240]; } }
    this.drag = null;
  }
  flip() { this.step = 3; this.lever = 1; this.flipT = this.t; sfx.zap(); this.sparks(240, 130, 14, '#9ad1ff'); this.done = true; setTimeout(() => sfx.good(), 150); }
  key(k) { if (k !== 'Space') return; this.kb = true; this.t += 0.5; if (this.step === 0) { this.step = 1; sfx.crate(); } else if (this.step === 1) { this.step = 2; this.pos.nu = [240, 130]; sfx.plug(); } else if (this.step === 2) this.flip(); }
  // 스위치 레버: 받침은 그대로, 손잡이만 축(나사)에서 돔. 움직임은 딸깍 할 때 0.12초만
  drawLever(c) {
    const off = -0.55, on = 0.4, u = this.lever ? Math.min(1, (this.t - (this.flipT ?? -1)) / 0.12) : 0, a = off + (on - off) * u;
    const im = RIMG.switch_lever;
    if (!ok(im)) { c.fillStyle = '#555'; c.fillRect(380, 50, 30, 70); c.save(); c.translate(395, 85); c.rotate(this.lever ? 0.6 : -0.6); c.fillStyle = '#e84a3c'; c.fillRect(-5, -36, 10, 36); c.restore(); return; }
    // 그림 칸(잘라낸 뒤 320x476 기준 비율): 축 (180,325) · 손잡이 칸 x 130~205, y 0~300 · 받침은 y 285 아래
    const H = 92, k = H / 476, W = 320 * k, x0 = 395 - W / 2, y0 = 124 - H, s = im.naturalWidth / 320;
    const px = x0 + 180 * k, py = y0 + 325 * k;
    c.save(); c.translate(px, py); c.rotate(a); c.drawImage(im, 130 * s, 0, 75 * s, 300 * s, (130 - 180) * k, -325 * k, 75 * k, 300 * k); c.restore();
    c.drawImage(im, 0, 285 * s, 320 * s, 191 * s, x0, y0 + 285 * k, W, 191 * k);
  }
  fuse(c, p, burnt) {
    const im = RIMG[burnt ? 'fuse_burnt' : 'fuse_new'];
    if (ok(im)) { // 그림은 35° 기울어 있음 → 눕혀서 가로로, 길이 약 104
      const w = 116, h = w * im.naturalHeight / im.naturalWidth;
      c.save(); c.translate(p[0], p[1]); c.rotate(35 * Math.PI / 180); c.drawImage(im, -w / 2, -h / 2, w, h); c.restore(); return;
    }
    c.save(); c.translate(p[0], p[1]);
    c.fillStyle = burnt ? 'rgba(80,60,40,.7)' : 'rgba(200,240,255,.7)'; c.fillRect(-36, -12, 72, 24); c.strokeStyle = '#14161a'; c.lineWidth = 3; c.strokeRect(-36, -12, 72, 24);
    c.fillStyle = '#c9a227'; c.fillRect(-46, -14, 12, 28); c.fillRect(34, -14, 12, 28);
    c.strokeStyle = burnt ? '#222' : '#ffb703'; c.lineWidth = 2; c.beginPath(); c.moveTo(-34, 0); if (burnt) { c.lineTo(-6, 3); c.moveTo(6, -3); } c.lineTo(34, 0); c.stroke();
    c.restore();
  }
  draw(c) {
    plate(c, this.col);
    if (ok(RIMG.fuse_holder)) put(c, RIMG.fuse_holder, 240, 134, 132); else { c.fillStyle = '#111'; c.fillRect(186, 108, 108, 44); }
    c.fillStyle = '#3a2a1a'; c.fillRect(350, 200, 90, 70); c.fillStyle = '#fff'; c.font = '14px sans-serif'; c.textAlign = 'center'; c.fillText('🗑', 395, 240);
    if (ok(RIMG.fuse_tray)) put(c, RIMG.fuse_tray, 90, 244, 124); else { c.fillStyle = '#2a3a4a'; c.fillRect(40, 210, 100, 64); }
    this.drawLever(c);
    if (this.step === 0) this.fuse(c, this.pos.old, true);
    if (this.step >= 1) this.fuse(c, this.pos.nu, false);
    c.fillStyle = '#fff'; c.font = 'bold 16px sans-serif'; c.fillText(['1', '2', '3', '✓'][this.step], 240, 190);
    this.drawFx(c);
  }
}
const GAMES = { hammer: Hammer, bolts: Bolts, wires: Wires, weld: Weld, fuse: Fuse };

// opts: {parts, getScrap, useScrap, time, mode:'corner'|'garage', T, onDone, onRepair}
export function openRepair(root, o) {
  const T = o.T;
  root.innerHTML = `
  <div class="repair">
    <div class="rhead"><b>${o.mode === 'corner' ? T('코너 정비!', 'Corner repair!') : T('수리대', 'Repair bench')}</b>
      <span class="rtime"></span><span class="rscrap"></span>
      <button class="rdone">${o.doneLabel || (o.mode === 'corner' ? T('다음 라운드 ▶', 'Next round ▶') : T('닫기', 'Close'))}</button></div>
    <div class="rbody">
      <div class="rleft"><canvas class="rbot" width="200" height="220"></canvas><div class="rlist"></div></div>
      <div class="rright"><div class="rhint">${T('고칠 부품을 고르세요', 'Pick a part to fix')}</div><canvas class="rgame" width="${GW}" height="${GH}"></canvas><div class="rmsg"></div></div>
    </div>
  </div>`;
  const $ = s => root.querySelector(s);
  const gcv = $('.rgame'), bcv = $('.rbot'); bcv.style.width = '200px'; bcv.style.height = '220px';
  const gc = gcv.getContext('2d'), bc = bcv.getContext('2d');
  let dpNow = 0, bdp = 0;
  const fit = () => { // 보이는 크기가 바뀌면(창 크기·폰 회전) 해상도도 다시 맞춤
    const dp = Math.ceil(DP(gcv) * 4) / 4;
    if (dp !== dpNow) { dpNow = dp; gcv.width = Math.round(GW * dp); gcv.height = Math.round(GH * dp); gc.setTransform(dp, 0, 0, dp, 0, 0); gc.imageSmoothingQuality = 'high'; }
    const b = Math.max(2, Math.min(3, window.devicePixelRatio || 1));
    if (b !== bdp) { bdp = b; bcv.width = 200 * b; bcv.height = 220 * b; bc.setTransform(b, 0, 0, b, 0, 0); }
  };
  fit();
  let game = null, slot = null, left = o.time || 0, alive = true, last = performance.now();
  const list = () => {
    $('.rscrap').textContent = T(`고철 부품 ${o.getScrap()}개`, `Scrap kits: ${o.getScrap()}`);
    $('.rlist').innerHTML = SLOTS.map(s => {
      const p = o.parts[s], cd = Math.round(p.cond), k = KIND[SLOT_TYPE[s]];
      return `<button data-s="${s}" class="${cd >= 100 ? 'ok' : cd <= 0 ? 'broke' : cd < 30 ? 'bad' : ''} ${s === slot ? 'sel' : ''}">
        <span>${T(...SLOT_NAME[s])} · ${T(...PARTS[p.id].name)}</span><i style="width:${Math.max(2, cd)}%"></i><em>${cd <= 0 ? T('고장', 'BROKEN') : cd + '%'} · ${T(...KIND_NAME[k])}</em></button>`;
    }).join('');
    root.querySelectorAll('.rlist button').forEach(b => b.onclick = () => pick(b.dataset.s));
  };
  const msg = s => $('.rmsg').textContent = s;
  const pick = s => {
    sfx.click();
    const p = o.parts[s];
    if (p.cond >= 100) return msg(T('멀쩡해요!', 'It\'s fine!'));
    if (o.getScrap() <= 0) return msg(T('고철 부품이 없어요. 가게나 고물상에서 구해요.', 'No scrap kits. Get some at the shop or junkyard.'));
    slot = s; const k = KIND[SLOT_TYPE[s]];
    game = new GAMES[k](PARTS[p.id].vis.c === '#262a2d' ? '#4a5056' : PARTS[p.id].vis.c);
    $('.rhint').textContent = T(...HINT[k]); msg(''); list();
  };
  const finish = () => {
    const q = game.quality(), p = o.parts[slot];
    const add = Math.round(o.mode === 'corner' ? 20 + 45 * q : 35 + 65 * q);
    const before = p.cond; p.cond = Math.min(100, p.cond + add);
    const saved = q >= 0.85;
    if (!saved) o.useScrap();
    msg((q >= 0.85 ? T('완벽! 고철 아꼈다 ', 'Perfect! Kit saved ') : q >= 0.6 ? T('좋아! ', 'Nice! ') : T('그럭저럭… ', 'Meh… ')) + `+${Math.round(p.cond - before)}%`);
    o.onRepair && o.onRepair(slot, q);
    game = null; slot = null; list();
  };
  const toLocal = e => { const r = $('.rgame').getBoundingClientRect(); const t = e.touches ? e.touches[0] || e.changedTouches[0] : e; return [(t.clientX - r.left) * GW / r.width, (t.clientY - r.top) * GH / r.height]; };
  const cv = $('.rgame');
  cv._game = () => game; // 시험(tests/e2e_repair.mjs)용
  cv.addEventListener('pointerdown', e => { e.preventDefault(); cv.setPointerCapture(e.pointerId); game && game.down(...toLocal(e)); });
  cv.addEventListener('pointermove', e => { game && game.move(...toLocal(e)); });
  cv.addEventListener('pointerup', e => { game && game.up(...toLocal(e)); });
  const kd = e => { if (!game || e.repeat) return; if (e.code === 'Space') { e.preventDefault(); e.stopPropagation(); game.key('Space', true); } };
  const ku = e => { if (game && e.code === 'Space') game.key('Space', false); };
  addEventListener('keydown', kd, true); addEventListener('keyup', ku, true);
  const close = () => { if (!alive) return; alive = false; removeEventListener('keydown', kd, true); removeEventListener('keyup', ku, true); root.innerHTML = ''; o.onDone && o.onDone(); };
  $('.rdone').onclick = () => { sfx.click(); close(); };
  const loop = now => {
    if (!alive) return;
    fit();
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (o.time) { left -= dt; $('.rtime').textContent = T(`남은 시간 ${Math.max(0, left).toFixed(0)}초`, `${Math.max(0, left).toFixed(0)}s left`); $('.rtime').classList.toggle('hurry', left < 5); if (left <= 0) return close(); }
    if (game) { game.update(dt); game.draw(gc); if (game.done && now - (game.doneAt ??= now) >= (game.hold || 0) * 1000) { game.draw(gc); finish(); } } // hold = 끝난 뒤 잠깐 보여 줄 초 (퓨즈 레버 넘어가는 것)
    else { gc.fillStyle = '#1d222b'; gc.fillRect(0, 0, GW, GH); gc.fillStyle = '#8899aa'; gc.font = '18px sans-serif'; gc.textAlign = 'center'; gc.fillText(T('← 왼쪽에서 부품 선택', '← pick a part on the left'), GW / 2, GH / 2); }
    bc.clearRect(0, 0, 200, 220); drawRobotAt(bc, o.parts, 100, 205, 1.1, 1, undefined, { t: now, attach: o.attach });
    requestAnimationFrame(loop);
  };
  list(); requestAnimationFrame(loop);
  return { close };
}
