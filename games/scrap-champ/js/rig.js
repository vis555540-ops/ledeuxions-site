// 뼈대(옆모습) + 부품 그림. 부품을 바꾸면 모양이 바뀜. 모든 그림은 코드로 그림(저작권 걱정 없음).
// 각도: 0=아래, +π/2=앞, π=위. 팔 a=[윗팔 절대각, 아랫팔 상대각], 다리 l=[허벅지 절대각, 무릎 상대각]
import { PARTS } from './data.js';
import { artFor, tinted } from './art.js';
import { drawAttach } from './scrap.js';

export const LEN = { th: 40, sh: 42, ua: 31, fa: 31, torso: 56 };

export const IDLE = { lean: 0.12, aF: [0.55, 1.65], aB: [0.25, 2.0], lF: [0.32, -0.38], lB: [-0.3, -0.12], dx: 0, dy: 0, rot: 0 };
export const CROUCH = { lean: 0.35, aF: [0.9, 1.5], aB: [0.6, 1.9], lF: [1.25, -2.15], lB: [0.35, -2.1], dx: 4, dy: 0, rot: 0 };
export const GUARD = { lean: 0.02, aF: [0.75, 2.1], aB: [0.55, 2.3], lF: [0.25, -0.3], lB: [-0.35, -0.15], dx: -2, dy: 0, rot: 0 };
export const CGUARD = { lean: 0.25, aF: [1.0, 2.0], aB: [0.8, 2.2], lF: [1.25, -2.15], lB: [0.35, -2.1], dx: 0, dy: 0, rot: 0 };
export const JUMP = { lean: 0.15, aF: [0.9, 1.5], aB: [0.6, 1.8], lF: [1.2, -1.9], lB: [0.4, -1.6], dx: 0, dy: 0, rot: 0 };
export const HURT = { lean: -0.35, aF: [-0.3, 0.9], aB: [-0.5, 0.7], lF: [0.35, -0.3], lB: [-0.35, -0.1], dx: -8, dy: 0, rot: 0 };
export const CHURT = { lean: -0.1, aF: [0.2, 1.2], aB: [0, 1.1], lF: [1.25, -2.15], lB: [0.35, -2.1], dx: -6, dy: 0, rot: 0 };
export const DOWN = { lean: 0, aF: [2.6, 0.4], aB: [2.9, 0.3], lF: [0.2, -0.1], lB: [-0.1, 0], dx: 0, dy: 0, rot: -1.5 };

export function P(o) { return { ...IDLE, ...o }; }
const L = (a, b, t) => a + (b - a) * t;
export function lerpPose(a, b, t) {
  const r = {};
  for (const k in IDLE) {
    const x = a[k] ?? IDLE[k], y = b[k] ?? IDLE[k];
    r[k] = Array.isArray(x) ? [L(x[0], y[0], t), L(x[1], y[1], t)] : L(x, y, t);
  }
  return r;
}
export const ease = t => t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;

const dir = a => [Math.sin(a), Math.cos(a)];
function legDrop(l) { return LEN.th * Math.cos(l[0]) + LEN.sh * Math.cos(l[0] + l[1]); }

// 관절 위치(월드). ox,oy = 발 바닥 기준점, f = 1(오른쪽 봄)/-1, s = 크기
export function fk(p, ox, oy, f = 1, s = 1) {
  const drop = Math.max(legDrop(p.lF), legDrop(p.lB), 20);
  const hip = [p.dx || 0, -drop + (p.dy || 0)];
  const ld = [Math.sin(p.lean), -Math.cos(p.lean)];
  const add = (a, v, n) => [a[0] + v[0] * n, a[1] + v[1] * n];
  const neck = add(hip, ld, LEN.torso);
  const sh = add(hip, ld, LEN.torso - 10);
  const head = add(neck, ld, 18);
  const eF = add(sh, dir(p.aF[0]), LEN.ua), hF = add(eF, dir(p.aF[0] + p.aF[1]), LEN.fa);
  const eB = add(sh, dir(p.aB[0]), LEN.ua), hB = add(eB, dir(p.aB[0] + p.aB[1]), LEN.fa);
  const kF = add(hip, dir(p.lF[0]), LEN.th), fF = add(kF, dir(p.lF[0] + p.lF[1]), LEN.sh);
  const kB = add(hip, dir(p.lB[0]), LEN.th), fB = add(kB, dir(p.lB[0] + p.lB[1]), LEN.sh);
  const loc = { hip, neck, sh, head, eF, hF, eB, hB, kF, fF, kB, fB };
  // 몸 전체 회전(넘어짐) — 발끝 기준
  const rot = p.rot || 0;
  const out = { lean: p.lean, rot, f, s };
  const c = Math.cos(rot), sn = Math.sin(rot);
  for (const k in loc) {
    let [x, y] = loc[k];
    if (rot) { const nx = x * c - y * sn, ny = x * sn + y * c; x = nx; y = ny; }
    out[k] = [ox + f * x * s, oy + y * s];
  }
  return out;
}

// ───────── 그리기 도우미
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  if (k < 0) { r *= 1 + k; g *= 1 + k; b *= 1 + k; } else { r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}
export function mix(h1, h2, t) {
  const a = parseInt(h1.slice(1), 16), b = parseInt(h2.slice(1), 16);
  const c = (s) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return '#' + ((1 << 24) + (c(16) << 16) + (c(8) << 8) + c(0)).toString(16).slice(1);
}
const OUT = '#14161a';
function seg(ctx, a, b, w, col) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = OUT; ctx.lineWidth = w + 4; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
  ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = Math.max(1, w * 0.25);
  ctx.beginPath(); ctx.moveTo(a[0] - w * 0.15, a[1] - w * 0.15); ctx.lineTo(b[0] - w * 0.15, b[1] - w * 0.15); ctx.stroke();
}
function circ(ctx, x, y, r, col, line = true) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill();
  if (line) { ctx.lineWidth = 2.5; ctx.strokeStyle = OUT; ctx.stroke(); }
}
function rrect(ctx, x, y, w, h, r, col) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = OUT; ctx.stroke();
}
// 결정적 난수(녹 자국 자리 고정)
function srand(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function hash(str) { let h = 7; for (const ch of str) h = (h * 31 + ch.charCodeAt(0)) % 2147483647; return h || 1; }
function rust(ctx, id, x, y, w, h, n = 4) {
  const r = srand(hash(id));
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = `rgba(${150 + r() * 40},${70 + r() * 30},30,${0.25 + r() * 0.25})`;
    ctx.beginPath(); ctx.ellipse(x + r() * w, y + r() * h, 2 + r() * 5, 1.5 + r() * 3, r() * 3, 0, Math.PI * 2); ctx.fill();
  }
}
function damage(ctx, id, cond, x, y, w, h) {
  if (cond >= 70) return;
  const r = srand(hash(id) + 99);
  ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 1.5;
  const n = cond < 30 ? 4 : 2;
  for (let i = 0; i < n; i++) { const cx = x + r() * w, cy = y + r() * h; ctx.beginPath(); ctx.arc(cx, cy, 3 + r() * 4, 0.3, 2.6); ctx.stroke(); }
  if (cond < 30) {
    ctx.strokeStyle = '#111'; ctx.lineWidth = 1.2;
    for (let i = 0; i < 2; i++) { let cx = x + r() * w, cy = y + r() * h; ctx.beginPath(); ctx.moveTo(cx, cy); for (let j = 0; j < 4; j++) { cx += (r() - 0.5) * 10; cy += r() * 6; ctx.lineTo(cx, cy); } ctx.stroke(); }
  }
}

// ── 부품별 그림 (로컬 좌표, 앞=+x)
function drawCore(ctx, v, id, cond, paint, t) {
  const c = paint ? mix(v.c, paint, 0.55) : v.c;
  const W = 50, H = 62, x = -W / 2, y = -H;
  switch (v.s) {
    case 'drum':
      rrect(ctx, x, y, W, H, 8, c);
      ctx.fillStyle = shade(c, -0.25); for (const k of [0.22, 0.5, 0.78]) ctx.fillRect(x + 2, y + H * k - 2, W - 4, 4);
      ctx.fillStyle = v.a; ctx.fillRect(x + W * 0.55, y + H * 0.3, 12, 14);
      break;
    case 'fridge':
      rrect(ctx, x, y - 4, W, H + 4, 5, c);
      ctx.strokeStyle = shade(c, -0.3); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 3, y + 16); ctx.lineTo(x + W - 3, y + 16); ctx.stroke();
      rrect(ctx, x + W - 9, y + 2, 4, 12, 2, '#777'); rrect(ctx, x + W - 9, y + 22, 4, 22, 2, '#777');
      circ(ctx, x + 14, y + 30, 4, v.a); circ(ctx, x + 24, y + 40, 3.5, '#4dabf7'); circ(ctx, x + 12, y + 46, 3, '#ffd43b');
      break;
    case 'safe':
      rrect(ctx, x - 3, y, W + 6, H, 4, c);
      rrect(ctx, x + 2, y + 5, W - 4, H - 10, 3, shade(c, -0.15));
      circ(ctx, x + W * 0.62, y + H * 0.45, 10, v.a);
      ctx.save(); ctx.translate(x + W * 0.62, y + H * 0.45); ctx.rotate(t * 0.002);
      ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -8); ctx.stroke(); ctx.restore();
      for (const yy of [y + 10, y + H - 12]) circ(ctx, x + 6, yy, 2.5, '#bbb', false);
      break;
    case 'boiler':
      rrect(ctx, x - 2, y - 2, W + 4, H + 2, 22, c);
      ctx.fillStyle = shade(c, 0.2); ctx.fillRect(x + 6, y + 8, 6, H - 20);
      circ(ctx, x + W * 0.62, y + H * 0.38, 9, '#f8f4e3');
      ctx.save(); ctx.translate(x + W * 0.62, y + H * 0.38); ctx.rotate(-0.8 + Math.sin(t * 0.004) * 0.5);
      ctx.strokeStyle = '#d00'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -7); ctx.stroke(); ctx.restore();
      seg(ctx, [x - 4, y + 20], [x - 12, y + 10], 6, v.a);
      break;
  }
  rust(ctx, id, x, y, W, H, v.s === 'drum' ? 6 : 3);
  damage(ctx, id + 'c', cond, x, y, W, H);
}
function drawHead(ctx, v, id, cond, paint, t, blink) {
  const c = paint && v.s !== 'traffic' ? mix(v.c, paint, 0.35) : v.c;
  switch (v.s) {
    case 'can':
      rrect(ctx, -15, -32, 30, 32, 4, c);
      ctx.strokeStyle = shade(c, -0.3); ctx.lineWidth = 1.5; for (const yy of [-24, -16, -8]) { ctx.beginPath(); ctx.moveTo(-14, yy); ctx.lineTo(14, yy); ctx.stroke(); }
      ctx.fillStyle = '#ddd'; ctx.fillRect(-4, -37, 8, 4);
      circ(ctx, 8, -18, blink ? 1.5 : 5, v.a); circ(ctx, 8, -18, blink ? 0 : 2, '#222', false);
      break;
    case 'traffic':
      rrect(ctx, -12, -46, 24, 46, 5, c);
      ctx.fillStyle = v.a; ctx.fillRect(-12, -46, 24, 5);
      circ(ctx, 4, -36, 5, (t / 500 | 0) % 3 === 0 ? '#ff4040' : '#5a1a1a');
      circ(ctx, 4, -23, 5, (t / 500 | 0) % 3 === 1 ? '#ffd23f' : '#5a4a10');
      circ(ctx, 4, -10, 5, (t / 500 | 0) % 3 === 2 ? '#3ce07a' : '#124a26');
      break;
    case 'dome':
      ctx.beginPath(); ctx.arc(0, -4, 18, Math.PI, 0); ctx.closePath(); ctx.fillStyle = 'rgba(160,230,245,.85)'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = OUT; ctx.stroke();
      rrect(ctx, -19, -6, 38, 8, 3, '#888');
      circ(ctx, 7, -13, blink ? 1 : 5, '#222'); circ(ctx, 8, -14, 1.6, '#fff', false);
      ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-4, -22); ctx.lineTo(-10, -40); ctx.stroke();
      circ(ctx, -10, -41, 3.5, (t / 300 | 0) % 2 ? v.a : '#600');
      break;
    case 'visor':
      ctx.beginPath(); ctx.moveTo(-15, 0); ctx.lineTo(-17, -30); ctx.lineTo(10, -34); ctx.lineTo(19, -20); ctx.lineTo(16, 0); ctx.closePath();
      ctx.fillStyle = c; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = OUT; ctx.stroke();
      rrect(ctx, 2, -24, 16, 8, 2, '#111'); ctx.fillStyle = v.a; ctx.fillRect(5, -21, 11, 2.5);
      circ(ctx, -12, -15, 3, '#999');
      break;
  }
  rust(ctx, id, -14, -30, 28, 28, 2);
  damage(ctx, id + 'h', cond, -14, -30, 28, 28);
}
function drawBatt(ctx, v, id, cond) {
  switch (v.s) {
    case 'aa': for (let i = 0; i < 3; i++) { rrect(ctx, -38 + i * 8, -50, 8, 32, 3, v.c); ctx.fillStyle = '#222'; ctx.fillRect(-38 + i * 8, -50, 8, 8); } ctx.fillStyle = '#8a5a2b'; ctx.fillRect(-40, -36, 26, 4); break;
    case 'car': rrect(ctx, -44, -52, 22, 34, 3, v.c); circ(ctx, -40, -55, 3, v.a); circ(ctx, -27, -55, 3, '#222'); break;
    case 'moto': rrect(ctx, -38, -46, 16, 24, 3, v.c); ctx.fillStyle = '#222'; ctx.fillRect(-38, -40, 16, 4); break;
    case 'solar':
      ctx.save(); ctx.translate(-26, -58); ctx.rotate(-0.45);
      rrect(ctx, -30, -20, 34, 40, 2, v.c); ctx.strokeStyle = v.a; ctx.lineWidth = 1;
      for (let i = 1; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-30 + i * 11, -20); ctx.lineTo(-30 + i * 11, 20); ctx.stroke(); }
      for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-30, -20 + i * 10); ctx.lineTo(4, -20 + i * 10); ctx.stroke(); }
      ctx.restore(); break;
  }
  damage(ctx, id + 'b', cond, -42, -52, 20, 30);
}
function drawArm(ctx, v, j, side, cond, paint, attacking, t, back) {
  const S = j[side === 'F' ? 'sh' : 'sh'], E = j['e' + side], H = j['h' + side];
  let c = v.c; if (back) c = shade(c, -0.25);
  const ang = Math.atan2(H[1] - E[1], H[0] - E[0]);
  switch (v.s) {
    case 'pipe': seg(ctx, S, E, 11, c); seg(ctx, E, H, 10, c); circ(ctx, E[0], E[1], 6, v.a); fist(ctx, H, ang, 9, shade(c, -0.1)); break;
    case 'spring': {
      seg(ctx, S, E, 10, c); circ(ctx, E[0], E[1], 5, '#777');
      ctx.strokeStyle = OUT; ctx.lineWidth = 5; coil(ctx, E, H, 6, 5); ctx.strokeStyle = c; ctx.lineWidth = 2.5; coil(ctx, E, H, 6, 5);
      circ(ctx, H[0], H[1], 10, back ? shade(v.a, -0.25) : v.a); break;
    }
    case 'piston': seg(ctx, S, E, 14, c); seg(ctx, E, H, 15, shade(c, -0.1)); seg(ctx, mid(E, H, 0.35), H, 6, '#e8eef2'); circ(ctx, E[0], E[1], 8, v.a); fist(ctx, H, ang, 13, c); break;
    case 'drill': {
      seg(ctx, S, E, 11, shade(v.a, back ? -0.25 : 0)); seg(ctx, E, H, 12, c);
      ctx.save(); ctx.translate(H[0], H[1]); ctx.rotate(ang);
      ctx.beginPath(); ctx.moveTo(-2, -10); ctx.lineTo(26, 0); ctx.lineTo(-2, 10); ctx.closePath(); ctx.fillStyle = '#c7ced3'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = OUT; ctx.stroke();
      ctx.strokeStyle = '#555'; ctx.lineWidth = 1.5; const ph = attacking ? (t * 0.06) % 6 : 0;
      for (let i = 0; i < 4; i++) { const x = i * 6 + ph; ctx.beginPath(); ctx.moveTo(x, -9 + x * 0.35); ctx.lineTo(x + 4, 9 - (x + 4) * 0.35); ctx.stroke(); }
      ctx.restore(); break;
    }
    case 'iron': {
      seg(ctx, S, E, 10, c); seg(ctx, E, H, 7, '#333');
      ctx.save(); ctx.translate(H[0], H[1]); ctx.rotate(ang);
      ctx.beginPath(); ctx.moveTo(-6, -9); ctx.lineTo(18, -9); ctx.quadraticCurveTo(24, 0, 18, 8); ctx.lineTo(-6, 8); ctx.closePath();
      ctx.fillStyle = back ? shade(v.a, -0.25) : v.a; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = OUT; ctx.stroke();
      ctx.fillStyle = c; ctx.fillRect(-4, -14, 16, 5); ctx.restore(); break;
    }
  }
  if (cond < 30) { ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(E[0] - 3, E[1] - 3, 6, 6); }
}
function fist(ctx, H, ang, r, col) {
  ctx.save(); ctx.translate(H[0], H[1]); ctx.rotate(ang);
  rrect(ctx, -r * 0.6, -r, r * 2, r * 2, r * 0.5, col);
  ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(r * 0.6, -r * 0.7); ctx.lineTo(r * 0.6, r * 0.7); ctx.stroke();
  ctx.restore();
}
function mid(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
function coil(ctx, a, b, n, w) {
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
  ctx.beginPath(); ctx.moveTo(a[0], a[1]);
  for (let i = 1; i <= n * 2; i++) { const t = i / (n * 2), s = (i % 2 ? 1 : -1) * w; ctx.lineTo(a[0] + dx * t + nx * s, a[1] + dy * t + ny * s); }
  ctx.stroke();
}
function drawLeg(ctx, v, j, side, cond, back, flame) {
  const Hh = j.hip, K = j['k' + side], F = j['f' + side];
  let c = v.c; if (back) c = shade(c, -0.25);
  const f = j.f;
  switch (v.s) {
    case 'cart': seg(ctx, Hh, K, 9, c); seg(ctx, K, F, 8, c); circ(ctx, K[0], K[1], 5, '#666');
      rrect(ctx, F[0] - 10, F[1] - 8, 20, 5, 2, '#777'); circ(ctx, F[0] - 6, F[1] - 2, 3.5, '#222'); circ(ctx, F[0] + 6, F[1] - 2, 3.5, '#222'); break;
    case 'pogo': seg(ctx, Hh, K, 9, c); circ(ctx, K[0], K[1], 5, v.a);
      ctx.strokeStyle = OUT; ctx.lineWidth = 5; coil(ctx, K, F, 5, 5); ctx.strokeStyle = '#ccc'; ctx.lineWidth = 2.5; coil(ctx, K, F, 5, 5);
      rrect(ctx, F[0] - 9, F[1] - 6, 18, 6, 3, v.a); break;
    case 'tread': seg(ctx, Hh, K, 15, c); seg(ctx, K, F, 15, c);
      rrect(ctx, F[0] - 16, F[1] - 11, 32, 12, 6, v.a);
      for (let i = -1; i <= 1; i++) circ(ctx, F[0] + i * 10, F[1] - 5, 3, '#777', false); break;
    case 'rocket': seg(ctx, Hh, K, 10, c); seg(ctx, K, F, 10, shade(c, 0.1)); circ(ctx, K[0], K[1], 6, v.a);
      ctx.beginPath(); ctx.moveTo(F[0] - 9, F[1] - 10); ctx.lineTo(F[0] + 9, F[1] - 10); ctx.lineTo(F[0] + 6, F[1]); ctx.lineTo(F[0] - 6, F[1]); ctx.closePath();
      ctx.fillStyle = '#555'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = OUT; ctx.stroke();
      if (flame) { ctx.fillStyle = Math.random() < 0.5 ? '#ffd23f' : '#ff7b00'; ctx.beginPath(); ctx.moveTo(F[0] - 5, F[1]); ctx.lineTo(F[0] + 5, F[1]); ctx.lineTo(F[0] - f * 4, F[1] + 14 + Math.random() * 8); ctx.closePath(); ctx.fill(); }
      break;
  }
  if (cond < 30) { ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(K[0] - 3, K[1] - 3, 6, 6); }
}


// ───────── 이음 그림으로 그리기 (없으면 false → 코드 그림)
function rodImg(ctx, p, A, B, f, dark) {
  const dx = B[0] - A[0], dy = B[1] - A[1], len = Math.hypot(dx, dy) || 1, phi = Math.atan2(dx, dy);
  const k = len / (Math.hypot(p.p1[0] - p.p0[0], p.p1[1] - p.p0[1]) || 1);
  ctx.save(); ctx.translate(A[0], A[1]); ctx.rotate(-phi); ctx.scale(k * p.sx * f, k);
  ctx.drawImage(dark ? p.dark : p.img, -p.p0[0], -p.p0[1]); ctx.restore();
}
function endImg(ctx, p, A, phi, f, dark) {
  const k = (p.scale || 1) / p.px;
  ctx.save(); ctx.translate(A[0], A[1]); ctx.rotate(-phi); ctx.scale(k * f, k);
  ctx.drawImage(dark ? p.dark : p.img, -p.p0[0], -p.p0[1]); ctx.restore();
}
function armArt(ctx, id, j, side, back, cond = 100) {
  const up = artFor(id, 'upper', cond), lo = artFor(id, 'lower', cond), fi = artFor(id, 'fist', cond); // 윗팔·아랫팔 _dmg 는 있을 때만 (새 부품)
  if (!up || !lo || !fi) return false;
  const S = j.sh, E = j['e' + side], H = j['h' + side], dx = H[0] - E[0], dy = H[1] - E[1], L = Math.hypot(dx, dy) || 1;
  const W = [H[0] - dx / L * (fi.wrist ?? 8), H[1] - dy / L * (fi.wrist ?? 8)]; // 새 주먹은 손목 고리가 붙어 있어 0
  rodImg(ctx, lo, E, W, j.f, back); rodImg(ctx, up, S, E, j.f, back); endImg(ctx, fi, W, Math.atan2(dx, dy), j.f, back);
  return true;
}
function legArt(ctx, id, j, side, back, flame, cond = 100) {
  flame = flame && id === 'rocket_legs';
  const th = artFor(id, 'thigh', cond), sh = artFor(id, 'shin', cond), ft = artFor(id, 'foot', cond); // _dmg 는 있을 때만 (12/2 발톱 다리)
  if (!th || !sh || !ft) return false;
  const Hh = j.hip, K = j['k' + side], F = j['f' + side], dx = F[0] - K[0], dy = F[1] - K[1], L = Math.hypot(dx, dy) || 1;
  const fl = (ft.h - ft.p0[1]) / ft.px * (ft.scale || 1);
  const A = [F[0] - dx / L * fl, F[1] - dy / L * fl];
  // 발: 차기(정강이가 많이 들림)면 정강이 따라, 서 있으면 거의 바닥과 나란히
  let ph = Math.atan2(dx, dy); if (Math.abs(ph) < 1.0 && Math.abs(j.rot) < 0.3) ph *= 0.25;
  rodImg(ctx, sh, K, A, j.f, back); rodImg(ctx, th, Hh, K, j.f, back); endImg(ctx, ft, A, ph + j.rot * 0, j.f, back);
  if (flame) { ctx.fillStyle = Math.random() < 0.5 ? '#ffd23f' : '#ff7b00'; ctx.beginPath(); ctx.moveTo(F[0] - 5, F[1]); ctx.lineTo(F[0] + 5, F[1]); ctx.lineTo(F[0] - j.f * 4, F[1] + 14 + Math.random() * 8); ctx.closePath(); ctx.fill(); }
  return true;
}
function blockImg(ctx, p, img, sx, ox = 0, oy = 0, sc = 1) {
  ctx.save(); ctx.scale(sx * sc / p.px, sc / p.px); ctx.drawImage(img, -p.p0[0] + ox * p.px, -p.p0[1] + oy * p.px); ctx.restore();
}

// parts: {slot: {id, cond}}  opts: {paint, flash, t, attackLimb, flame, alpha}
export function drawRobot(ctx, j, parts, o = {}) {
  const t = o.t || 0;
  const pv = s => PARTS[parts[s].id].vis;
  const cd = s => parts[s].cond ?? 100;
  ctx.save();
  if (o.alpha != null) ctx.globalAlpha = o.alpha;
  // 그림자
  if (o.shadowY != null) { ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(j.hip[0], o.shadowY, 38 * j.s, 7 * j.s, 0, 0, Math.PI * 2); ctx.fill(); }
  const atk = o.attackLimb, id = s => parts[s].id;
  if (!armArt(ctx, id('armB'), j, 'B', true, cd('armB'))) drawArm(ctx, pv('armB'), j, 'B', cd('armB'), o.paint, atk === 'aB', t, true);
  if (!legArt(ctx, id('legs'), j, 'B', true, o.flame, cd('legs'))) drawLeg(ctx, pv('legs'), j, 'B', cd('legs'), true, o.flame);
  drawAttach(ctx, j, o.attach, 'B');
  // 몸통·머리·배터리는 로컬 좌표에서
  const local = (pt, fn) => { ctx.save(); ctx.translate(pt[0], pt[1]); ctx.scale(j.f * j.s, j.s); ctx.rotate(j.lean + j.rot); fn(); ctx.restore(); };
  const bA = artFor(id('batt'), null, cd('batt')), cA = artFor(id('core'), null, cd('core')), hA = artFor(id('head'), null, cd('head'));
  // cA.hideBatt: 넓은 금 갑옷 몸통(무적)은 등 뒤 배터리가 옆으로 삐져나와 고철처럼 보임 → 배터리는 몸통 안에 든 것으로 치고 안 그림
  if (!(cA && cA.hideBatt)) local(j.hip, () => bA ? blockImg(ctx, bA, bA.img, 1, bA.ox ?? -24, bA.oy ?? -36, bA.scale ?? 0.85) : drawBatt(ctx, pv('batt'), parts.batt.id, cd('batt')));
  if (!legArt(ctx, id('legs'), j, 'F', false, o.flame, cd('legs'))) drawLeg(ctx, pv('legs'), j, 'F', cd('legs'), false, o.flame);
  local(j.hip, () => { if (cA) { blockImg(ctx, cA, tinted(cA, o.paint), cA.sx, cA.ox ?? 0, cA.oy ?? 4, cA.scale ?? 1); if (!cA.file.includes('_dmg')) damage(ctx, parts.core.id + 'c', cd('core'), -18, -54, 36, 50); } else drawCore(ctx, pv('core'), parts.core.id, cd('core'), o.paint, t); });
  if (bA && !(cA && cA.hideBatt)) local(j.hip, () => damage(ctx, parts.batt.id + 'b', cd('batt'), -36, -50, 20, 28));
  local(j.neck, () => { if (hA) { blockImg(ctx, hA, tinted(hA, o.paint), 1, hA.ox ?? 0, hA.oy ?? 4, hA.scale ?? 1); if (!hA.file.includes('_dmg')) damage(ctx, parts.head.id + 'h', cd('head'), -12, -34, 24, 28); } else drawHead(ctx, pv('head'), parts.head.id, cd('head'), o.paint, t, (t % 3000) < 120); });
  drawAttach(ctx, j, o.attach, 'C');
  if (!armArt(ctx, id('armF'), j, 'F', false, cd('armF'))) drawArm(ctx, pv('armF'), j, 'F', cd('armF'), o.paint, atk === 'aF', t, false);
  drawAttach(ctx, j, o.attach, 'F');
  for (const [s, pt] of [['armF', j.eF], ['armB', j.eB], ['legs', j.kF]]) if (cd(s) < 30 && artFor(id(s), s === 'legs' ? 'thigh' : 'upper')) { ctx.fillStyle = cd(s) <= 0 ? 'rgba(255,60,40,.6)' : 'rgba(0,0,0,.5)'; ctx.beginPath(); ctx.arc(pt[0], pt[1], 4, 0, 7); ctx.fill(); }
  if (o.flash) {
    ctx.globalCompositeOperation = 'source-atop';
  }
  ctx.restore();
}

// 작은 그림(목록·동네용): 서 있는 자세
export function drawRobotAt(ctx, parts, x, y, s = 1, f = 1, pose = IDLE, o = {}) {
  const j = fk(pose, x, y, f, s);
  // 선 두께도 같이 줄이려고 scale 로 그림
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.translate(-x, -y);
  const j2 = fk(pose, x, y, f, 1);
  drawRobot(ctx, j2, parts, o);
  ctx.restore();
  return j;
}
