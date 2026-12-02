// 격투 화면: 이음 링 배경 + 시차(패럴랙스) + 카메라 줌 + 테두리 빛 + 궤적 + 임팩트 프레임 + HUD
import { drawRobot } from './rig.js';
import { GROUND, END } from './fight.js';
import { sfx, crowd, cheer } from './audio.js';
import { GFX } from './gfx.js';

// 미리 그려 둔 빛 덩어리 (매 프레임 그라데이션 만들지 않게)
const glowCache = {};
function glowSprite(col) {
  if (glowCache[col]) return glowCache[col];
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 1, 32, 32, 32); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return (glowCache[col] = c);
}

const W = 960, H = 540, GY = 500; // 화면에서 바닥 높이
export const STAGES = {
  main: { img: 'assets/bg/ring_main.webp', groundY: 452, k: 1.15, sign: [480, 119, 262, 66], crowd: true, shift: 72,
    arrows: [[210, 150, '#4ff0ff'], [385, 185, '#b8ff3c'], [615, 190, '#ff8a1f'], [835, 150, '#ffd23f']] },
  clean: { img: 'assets/bg/ring_clean.webp', groundY: 392, k: 1.2, sign: [481, 86, 290, 88], crowd: false, shift: 46,
    arrows: [[160, 140, '#4ff0ff'], [270, 170, '#b8ff3c'], [370, 210, '#ff8a1f'], [590, 200, '#ff8a1f'], [800, 118, '#ffd23f']] },
  // ── 이음 ② 리그 배경 (tier bg → 무대). sign/arrows 없음(그림에 이미 그려짐). tone: 밝기 보정(+ 밝게 / - 어둡게).
  town: { img: 'assets/bg/bg_town.webp', groundY: 470, k: 1.16, sign: null, crowd: false, shift: 30, arrows: [], tone: -0.16 },
  arena: { img: 'assets/bg/bg_regional.webp', groundY: 486, k: 1.18, sign: null, crowd: true, shift: 18, arrows: [], tone: 0.1 },
  dome: { img: 'assets/bg/bg_championship.webp', groundY: 486, k: 1.18, sign: null, crowd: true, shift: 18, arrows: [], tone: 0.14 },
  // 탑 안 (이음 12/2): 탑 1층 홀. 관중 없음. 그림에 글자 없음(탑 이름은 js/tower.js TOWER_NAME 한 곳)
  tower: { img: 'assets/bg/stage_tower.webp', groundY: 504, k: 1.25, sign: null, crowd: false, shift: 30, arrows: [], tone: -0.1 },
};
// 밝기 보정: 어두운 배경은 살짝 올리고(soft-light 흰색), 밝은 배경은 눌러서(검정) 리그별 분위기가 점점 커지게.
function applyTone(x, st, bx, by, bw, bh) {
  if (!st.tone) return;
  x.save();
  if (st.tone < 0) { x.globalCompositeOperation = 'source-over'; x.fillStyle = `rgba(8,6,12,${-st.tone})`; }
  else { x.globalCompositeOperation = 'soft-light'; x.fillStyle = `rgba(255,248,235,${st.tone})`; }
  x.fillRect(bx, by, bw, bh);
  x.restore();
}
const imgs = {};
function img(src) { if (!imgs[src]) { const i = new Image(); i.src = src; imgs[src] = i; } return imgs[src]; }
export function preloadStages() { for (const s of Object.values(STAGES)) img(s.img); }

// 불꽃 색 묶음 (번갈아 무작위)
const PALS = [['#ffd23f', '#fff3b0', '#ffffff'], ['#ff9f1c', '#ffd23f', '#fff3b0'], ['#7cf', '#e8fbff', '#ffffff'], ['#ff8cc6', '#ffd6ea', '#ffffff'], ['#b8ff3c', '#f2ffd0', '#ffd23f']];
// 이음 효과 그림: 밝은 9장은 검은 바탕(더하기 합성), 연기 2장은 투명(보통 합성). 색은 미리 입힌 사본을 캐시.
const FX = {}; const FXN = ['spark_star', 'spark_scatter', 'spark_fan', 'spark_ring', 'clean_bolt', 'clean_cross', 'clean_rays', 'ult_cloud', 'ult_star', 'smoke_cloud', 'smoke_steam'];
export function preloadFx() { if (typeof Image === 'undefined') return; for (const n of FXN) { const i = new Image(); i.src = 'assets/fx/' + n + '.webp'; FX[n] = i; } }
const tintCache = {};
function fxImg(n, col) {
  const i = FX[n]; if (!i || !i.complete || !i.naturalWidth) return null;
  if (!col || n.startsWith('smoke')) return i;
  const k = n + col; if (tintCache[k]) return tintCache[k];
  const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const x = c.getContext('2d');
  x.drawImage(i, 0, 0); x.globalCompositeOperation = 'multiply'; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'lighter'; x.globalAlpha = 0.35; x.drawImage(i, 0, 0); // 가운데 흰 기운은 조금 남김
  return (tintCache[k] = c);
}
const pick = a => a[(Math.random() * a.length) | 0];
const TRAIL = { normal: 'rgba(255,240,190,', sp: 'rgba(124,220,255,', su: 'rgba(255,170,60,' };

export class FightView {
  constructor(ctx, stage = 'main', res = 2) {
    this.ctx = ctx; this.res = res; this.st = STAGES[stage] || STAGES.main; img(this.st.img);
    this.parts = []; this.shake = 0; this.texts = []; this.flash = 0; this.dmgTrail = [1, 1]; this.slowmo = 0;
    this.cam = { x: 480, z: 1.22 }; this.trails = [[], []]; this.impact = 0; this.arms = []; this.flashes = [];
    // 로봇 하나만 들어가는 작은 캔버스 (화면 전체 크기 X)
    const mk = () => { const c = document.createElement('canvas'); c.width = 64; c.height = 64; return c; };
    this.off = mk(); this.sil = mk(); this.oc = this.off.getContext('2d'); this.sc = this.sil.getContext('2d');
    this.signCache = {};
    this.hitFlash = [0, 0]; this.moveName = [null, null];
  }
  handle(fight, T) {
    for (const e of fight.events) {
      switch (e.t) {
        case 'hit': {
          const big = e.big || e.su;
          // 불꽃은 매번 조금씩 다르게 (색 묶음·개수·세기 무작위, 정해진 팔레트 안에서)
          const pal = PALS[(Math.random() * PALS.length) | 0], n = Math.round((big ? 14 : 5) * (0.7 + Math.random() * 0.6));
          this.fx(pick(['spark_star', 'spark_scatter', 'spark_fan', 'spark_ring']), e.x, e.y, (big ? 90 : 55) * (0.8 + Math.random() * 0.5), pick(pal), big ? 12 : 9);
          if (e.su) { this.fx('ult_star', e.x, e.y, 200, '#ffe9a8', 18, 0, 1.5); this.fx('ult_cloud', e.x, e.y, 160, pick(pal), 22, Math.random() * 6.28, 1.6); }
          for (let i = 0; i < n; i++) this.spark(e.x, e.y, (big ? 10 : 6) * (0.7 + Math.random() * 0.6), pal[i % pal.length]);
          for (let i = 0; i < (big ? 5 : e.counter ? 3 : 1); i++) this.bolt(e.x, e.y);
          if (big) { this.plate(e.x, e.y, fight.f[e.who].paint || '#888'); this.plate(e.x, e.y, '#6d7a80'); }
          this.ring(e.x, e.y, big ? '#fff3b0' : '#ffd23f', big ? 1.4 : 0.8);
          if (e.kind === 'steam') { for (let i = 0; i < 16; i++) this.smoke(e.x, e.y, '#e8f4ff', 2); sfx.steam(); }
          if (e.kind === 'shock') { this.ring(e.x, e.y, '#9ad1ff', 2); for (let i = 0; i < 14; i++) this.spark(e.x, e.y, 9, '#9ad1ff'); sfx.zap(); }
          if (e.kind === 'ice') { for (let i = 0; i < 14; i++) this.spark(e.x, e.y, 5, '#bdf3ff'); this.text(T('얼었다!', 'FROZEN!'), e.x, e.y - 50, '#bdf3ff'); }
          if (e.kind === 'flash') this.ring(e.x, e.y, '#fff', 2.2);
          if (e.kind === 'spark') for (let i = 0; i < 12; i++) this.spark(e.x, e.y, 9, '#ffb703');
          // 번쩍임은 아껴 씀: 초필살·KO 는 한 번 크게, 보통 타격은 가끔(무작위) '깨끗한 한 방'만 멋있게
          const ko = fight.f[e.who].hp <= 0, nowT = performance.now();
          if ((e.su || ko) && this.canFlash(nowT)) { this.impact = 2; this.impactPt = [e.x, e.y]; this.lastFlash = nowT; }
          else if (!e.su && e.dmg >= 5 && Math.random() < (e.counter ? 0.35 : e.combo >= 3 ? 0.2 : 0.12) && nowT - (this.lastClean || 0) > 1200) {
            this.lastClean = nowT; this.clean = { x: e.x, y: e.y, dir: fight.f[1 - e.who].f, t: 10, col: pal[0] };
            this.punch = 0.09; this.slowmo = Math.max(this.slowmo, 5); sfx.big();
            this.fx(pick(['clean_bolt', 'clean_cross', 'clean_rays']), e.x, e.y, 130, pal[0], 14, fight.f[1 - e.who].f > 0 ? 0 : Math.PI, 1.25);
            this.text(T('깔끔!', 'CLEAN!'), e.x, e.y - 46, pal[0]);
          }
          this.shake = Math.max(this.shake, (e.su ? 16 : big ? 10 : e.dmg >= 8 ? 6 : 3) * (GFX.reduceFlash ? 0.5 : 1));
          this.hitFlash[e.who] = big ? 6 : 3;
          big ? sfx.big() : sfx.hit(Math.min(1.5, e.dmg / 7));
          if (e.counter) this.text(T('카운터!', 'COUNTER!'), e.x, e.y - 40, '#ffd23f');
          if (e.throw) this.text(T('잡았다!', 'GRAB!'), e.x, e.y - 50, '#fff');
          if (e.combo >= 2) this.combo = { n: e.combo, side: 1 - e.who, t: 70 };
          if (big && this.st.crowd) this.cheerArms(8);
          break;
        }
        case 'block': for (let i = 0; i < 7; i++) this.spark(e.x, e.y, 4, '#9ad1ff'); this.ring(e.x, e.y, '#9ad1ff', 0.6); sfx.block(); this.shake = Math.max(this.shake, 2); break;
        case 'armor': this.ring(e.x, e.y, '#ffb703', 1.2); sfx.block(); this.text(T('버팀!', 'ARMOR!'), e.x, e.y - 30, '#ffb703'); break;
        case 'parry': this.ring(e.x, e.y, '#7cf', 1.8); this.punch = 0.07; sfx.block(); sfx.special(); this.text(T('받아치기!', 'COUNTERED!'), e.x, e.y - 60, '#7cf'); break;
        case 'wallbounce': this.shake = 10; for (let i = 0; i < 12; i++) this.bolt(e.x, e.y); sfx.thud(); this.text(T('벽꽝!', 'WALL BOUNCE!'), e.x, e.y - 40, '#ff8a1f'); break;
        case 'gc': this.ring(e.x, GROUND - 90, '#fff', 1.5); sfx.special(); this.text(T('막고 밀치기!', 'GUARD CANCEL!'), e.x, GROUND - 200, '#fff'); break;
        case 'rage': { const f = fight.f[e.who]; this.ring(f.x, GROUND - 90, '#ff5a3c', 2); this.text(T('진심이다!', 'NO MORE HOLDING BACK!'), f.x, GROUND - 235, '#ff7a4a'); sfx.special(); if (this.st.crowd) this.cheerArms(8); break; }
        case 'dizzy': this.dizzy = { who: e.who, t: 50 }; this.text(T('어질어질', 'DIZZY'), fight.f[e.who].x, GROUND - 220, '#ffd23f'); break;
        case 'swing': sfx.whoosh(e.heavy); break;
        case 'special': sfx.special(); this.moveName[e.who] = { s: (e.custom ? '★ ' : '') + T(...e.name), t: 50, custom: e.custom }; break;
        case 'super': sfx.super(); this.moveName[e.who] = null; this.superName = { name: T(...e.name), who: e.who, t: 60 }; if (this.st.crowd) this.cheerArms(14); break;
        case 'dash': sfx.dash(); this.smoke(fight.f[e.who].x, GROUND - 4, '#9a8a7a', 1); break;
        case 'jump': sfx.jump(); break;
        case 'thud': sfx.thud(); this.shake = Math.max(this.shake, 6); for (let i = 0; i < 10; i++) this.smoke(e.x + (Math.random() - 0.5) * 80, GROUND - 4, '#8a7a6a', 1.5); break;
        case 'proj': sfx.special(); break;
        case 'clash': for (let i = 0; i < 16; i++) this.spark(e.x, e.y, 7); this.ring(e.x, e.y, '#fff', 1); sfx.block(); break;
        case 'break': sfx.break(); for (let i = 0; i < 22; i++) this.spark(e.x, e.y, 8, '#ffd23f'); for (let i = 0; i < 5; i++) this.bolt(e.x, e.y); this.plate(e.x, e.y, '#777');
          this.text(T('부품 고장!', 'PART BROKEN!'), e.x, e.y - 60, '#ff5a5a'); break;
        case 'crack': this.text(T('삐걱…', 'Creak…'), fight.f[e.who].x, GROUND - 200, '#ffb4a2'); break;
        case 'round': this.big = { s: T(`${e.n} 라운드`, `ROUND ${e.n}`), t: 70 }; sfx.bell(1); crowd(0.05); break;
        case 'go': this.big = { s: T('싸워!', 'FIGHT!'), t: 40, col: '#ffd23f' }; cheer(); if (this.st.crowd) this.cheerArms(10); break;
        case 'ko': this.big = { s: 'K.O.', t: 130, col: '#ff4f4f' }; sfx.ko(); cheer(); this.slowmo = 60; if (!GFX.reduceFlash) this.flash = 6; this.koWho = e.who; { const f = fight.f[e.who]; this.fx('ult_star', f.j.neck[0], f.j.neck[1], 240, '#ffd23f', 30, 0, 1.6); this.fx('ult_cloud', f.j.hip[0], f.j.hip[1], 200, '#ff8a1f', 34, 0, 1.8); } if (this.st.crowd) this.cheerArms(24); break;
        case 'timeup': this.big = { s: T('시간 끝!', 'TIME!'), t: 120 }; sfx.bell(2); break;
      }
    }
    fight.events.length = 0;
  }
  // 번쩍임 제한: 1초에 2번 넘지 않게, '번쩍임 줄이기' 켜면 화면 번쩍임 없음
  canFlash(now) { return !GFX.reduceFlash && now - (this.lastFlash || 0) > 500; }
  full() { return this.parts.length >= GFX.particles; }
  // 그림 효과 하나: 무작위 회전·크기·색
  fx(name, x, y, size, col, life = 10, rot = Math.random() * 6.28, grow = 1.35) {
    if (this.full()) return;
    this.parts.push({ k: 'x', name, x, y, vx: 0, vy: 0, r: rot, s0: size, s1: size * grow, l: life, L: life, col, add: !name.startsWith('smoke') });
  }
  spark(x, y, sp = 6, col) { if (this.full()) return; const a = Math.random() * Math.PI * 2, v = sp * (0.4 + Math.random()); this.parts.push({ k: 's', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, l: 18 + Math.random() * 14, col: col || (Math.random() < 0.5 ? '#ffd23f' : '#fff3b0') }); }
  bolt(x, y) { if (this.full()) return; this.parts.push({ k: 'b', x, y, vx: (Math.random() - 0.5) * 9, vy: -5 - Math.random() * 6, l: 80, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.6 }); }
  plate(x, y, col) { if (this.full()) return; this.parts.push({ k: 'p', x, y, vx: (Math.random() - 0.5) * 10, vy: -7 - Math.random() * 4, l: 90, r: 0, vr: (Math.random() - 0.5) * 0.5, col, w: 10 + Math.random() * 10, h: 6 + Math.random() * 8 }); }
  smoke(x, y, col = '#666', sz = 1) { if (this.full()) return;
    if (FX.smoke_cloud && FX.smoke_cloud.complete) { this.parts.push({ k: 'x', name: Math.random() < 0.3 || col === '#e8f4ff' || col === '#dfe8ee' ? 'smoke_steam' : 'smoke_cloud', x, y, vx: (Math.random() - 0.5) * 1.2, vy: -0.6 - Math.random() * 0.8, r: Math.random() * 6.28, s0: 14 * sz, s1: 34 * sz, l: 40, L: 40, alpha: col === '#555' || col === '#444' ? 0.5 : 0.75, add: false }); return; } this.parts.push({ k: 'm', x, y, vx: (Math.random() - 0.5) * 1.5, vy: -0.6 - Math.random(), l: 40, L: 40, col, sz }); }
  ring(x, y, col, s = 1) { this.parts.push({ k: 'r', x, y, l: 16, L: 16, col, s }); }
  text(s, x, y, col = '#fff') { this.texts.push({ s, x: Math.max(80, Math.min(880, x)), y, t: 50, col }); }
  cheerArms(n) { if (!GFX.crowd) return; for (let i = 0; i < n; i++) this.arms.push({ x: 170 + Math.random() * 620, y: 250 + Math.random() * 30, t: 0, L: 30 + Math.random() * 30, side: Math.random() < 0.5 ? -1 : 1 }); if (Math.random() < 0.8) for (let i = 0; i < 3; i++) this.flashes.push({ x: 170 + Math.random() * 620, y: 240 + Math.random() * 40, t: 6 }); }

  updateCam(fight) {
    const [a, b] = fight.f;
    // 붙어 있으면 크게(로봇이 화면 높이 40% 넘게), 멀어지면 넓게, 점프하면 살짝 뒤로
    let tx = (a.x + b.x) / 2, tz = Math.max(1.15, Math.min(1.58, 1.78 - Math.abs(a.x - b.x) / 560));
    const air = Math.min(a.y, b.y); if (air < -30) tz -= Math.min(0.3, -air / 500);
    if (fight.superFlash > 0) { const w = fight.f.find(f => f.mv && f.mv.su) || a; tx = w.x; tz = 1.78; }
    if (this.slowmo > 0 && this.koWho != null) { tx = fight.f[this.koWho].x; tz = 1.7; }
    const k = fight.superFlash > 0 || this.slowmo > 0 ? 0.18 : 0.08;
    if (this.punch > 0.002) { tz += this.punch; this.punch *= 0.8; }
    this.cam.z += (tz - this.cam.z) * k; this.cam.x += (tx - this.cam.x) * k;
    const half = 480 / this.cam.z; this.cam.x = Math.max(half, Math.min(960 - half, this.cam.x));
  }
  M(z, cx, sx = 0, sy = 0) { const R = this.res; return [R * z, 0, 0, R * z, R * (480 + sx) - R * z * cx, R * (GY + sy) - R * z * GROUND]; }

  draw(fight, T, names, now, hint) {
    const c = this.ctx, [a, b] = fight.f, R = this.res, st = this.st;
    this.updateCam(fight);
    const sx = (Math.random() - 0.5) * this.shake, sy = (Math.random() - 0.5) * this.shake;
    this.shake *= 0.85; if (this.shake < 0.3) this.shake = 0;
    const z = this.cam.z, cx = this.cam.x;
    // ── 배경 (느리게 움직임)
    const zb = GFX.parallax ? 1 + (z - 1) * 0.5 : 1.1, cxb = GFX.parallax ? 480 + (cx - 480) * 0.5 : 480;
    const bi = img(st.img), bw = W * st.k, bh = H * st.k, bx = 480 - bw / 2, by = GROUND - st.groundY * st.k + (st.shift || 0);
    const toBg = (x, y) => [bx + x * st.k, by + y * st.k];
    if (!GFX.parallax && bi.complete && bi.naturalWidth) {
      // 낮음: 배경을 화면 크기로 한 번만 그려 두고 그대로 복사 (확대·축소 계산 없음)
      const key = R + T('k', 'e') + c.canvas.width;
      if (this.bgKey !== key) {
        const b = document.createElement('canvas'); b.width = c.canvas.width; b.height = c.canvas.height; const x = b.getContext('2d');
        x.setTransform(...this.M(zb, cxb)); x.fillStyle = '#120c1c'; x.fillRect(-400, -600, 1800, 1400); x.drawImage(bi, bx, by, bw, bh);
        applyTone(x, st, bx, by, bw, bh);
        if (st.sign) { const [ssx, ssy, , ssh] = st.sign, p = toBg(ssx, ssy), spr = this.signSprite(T('골목 링', 'ALLEY RING'), true, Math.round(ssh * 0.5 * st.k) * 2);
          x.drawImage(spr, p[0] - spr.width / 4, p[1] + 2 - spr.height / 4, spr.width / 2, spr.height / 2); }
        if (!document.fonts || document.fonts.status === 'loaded') this.bgKey = key;
        this.bgCanvas = b;
      }
      c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(this.bgCanvas, Math.round(sx * 0.5 * R), Math.round(sy * 0.5 * R));
    } else {
      c.setTransform(...this.M(zb, cxb, sx * 0.5, sy * 0.5));
      c.fillStyle = '#120c1c'; c.fillRect(-400, -600, 1800, 1400);
      if (bi.complete && bi.naturalWidth) { c.drawImage(bi, bx, by, bw, bh); applyTone(c, st, bx, by, bw, bh); } else { c.fillStyle = '#1a1020'; c.fillRect(bx, by, bw, bh); }
      this.drawLights(c, now, T, toBg, fight);
    }
    // ── 로봇·이펙트 (카메라)
    const Mw = this.M(z, cx, sx, sy);
    c.setTransform(...Mw);
    // 바닥 빛 웅덩이
    if (GFX.glow) c.drawImage(glowSprite('rgba(255,220,150,.16)'), cx - 380, GROUND - 50, 760, 100);
    for (const f of fight.f) { c.fillStyle = 'rgba(0,0,0,.4)'; c.beginPath(); c.ellipse(f.j.hip[0], GROUND - 1, 40 - Math.min(20, -f.y * 0.1), 8, 0, 0, 7); c.fill(); }
    if (GFX.trails) this.drawTrails(c, fight, false);
    const order = a.state === 'attack' ? [b, a] : [a, b];
    for (const f of order) this.drawFighter(c, f, fight, now, Mw);
    c.setTransform(...Mw);
    if (GFX.trails) this.drawTrails(c, fight, true);
    this.drawProjs(c, fight, now);
    this.drawParticles(c, fight.hitstop > 0);
    if (this.dizzy && this.dizzy.t-- > 0) { const f = fight.f[this.dizzy.who]; if (f.state === 'hit') for (let i = 0; i < 3; i++) { const an = now * 0.008 + i * 2.1; c.fillStyle = '#ffd23f'; c.font = 'bold 16px sans-serif'; c.fillText('★', f.j.head[0] + Math.cos(an) * 22 - 6, f.j.head[1] - 30 + Math.sin(an) * 6); } }
    // ── 앞 관중 (빠르게 움직임)
    if (st.crowd && GFX.crowd) {
      c.setTransform(...this.M(1 + (z - 1) * 1.3, 480 + (cx - 480) * 1.3, sx, sy));
      c.fillStyle = '#07040b';
      for (let i = 0; i < 20; i++) { const x = i * 56 - 40, bob = Math.sin(now * 0.006 + i) * (fight.phase === 'roundend' ? 7 : 2); c.beginPath(); c.arc(x, GROUND + 78 + bob, 28, Math.PI, 0); c.fill(); if (i % 4 === 1 && fight.phase === 'roundend') c.fillRect(x - 3, GROUND + 20 + bob, 6, 30); }
    }
    c.setTransform(R, 0, 0, R, 0, 0);
    // 초필살: 어둡게 + 집중선
    if (fight.superFlash > 0) {
      c.fillStyle = `rgba(0,0,0,${0.55 * fight.superFlash / 28})`; c.fillRect(0, 0, W, H);
      const w = fight.f.find(f => f.mv && f.mv.su) || a, p = this.toScreen(w.j.neck, Mw);
      c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 2;
      for (let i = 0; i < 40; i++) { const an = i / 40 * Math.PI * 2 + now * 0.001, r0 = 120 + Math.random() * 60; c.beginPath(); c.moveTo(p[0] + Math.cos(an) * r0, p[1] + Math.sin(an) * r0); c.lineTo(p[0] + Math.cos(an) * 700, p[1] + Math.sin(an) * 700); c.stroke(); }
      this.drawFighter(c, w, fight, now, Mw); c.setTransform(R, 0, 0, R, 0, 0);
    }
    if (this.superName && this.superName.t > 0) {
      const s = this.superName; s.t--; const k = Math.min(1, (60 - s.t) / 8);
      c.save(); c.fillStyle = 'rgba(255,200,0,.92)'; c.beginPath(); c.moveTo(0, 196); c.lineTo(W * k, 186); c.lineTo(W * k, 262); c.lineTo(0, 272); c.fill();
      c.fillStyle = '#1a1020'; c.font = 'bold 46px "Black Han Sans", sans-serif'; c.textAlign = s.who ? 'right' : 'left';
      c.fillText(s.name, s.who ? W - 40 : 40, 247); c.restore();
    }
    // 임팩트 프레임: 흰 바탕 + 검은 실루엣
    if (this.impact > 0) {
      this.impact--;
      c.fillStyle = 'rgba(10,6,16,.7)'; c.fillRect(0, 0, W, H);
      c.setTransform(1, 0, 0, 1, 0, 0);
      for (const f of fight.f) { const r = this.renderSil(f, fight, now, Mw, '#fff3d6'); c.drawImage(this.sil, 0, 0, r.w, r.h, r.sx0, r.sy0, r.w, r.h); }
      c.setTransform(R, 0, 0, R, 0, 0);
      const p = this.toScreen(this.impactPt, Mw); c.fillStyle = '#ffe9a8'; c.beginPath();
      for (let i = 0; i < 20; i++) { const an = i / 20 * Math.PI * 2, r = i % 2 ? 30 : 90 + Math.random() * 40; c.lineTo(p[0] + Math.cos(an) * r, p[1] + Math.sin(an) * r); } c.fill();
    }
    if (this.flash > 0) { c.fillStyle = `rgba(255,255,255,${this.flash / 20})`; c.fillRect(0, 0, W, H); this.flash--; }
    // 깨끗한 한 방: 때린 방향으로 짧은 빛줄기 (화면 전체 번쩍임 X)
    if (this.clean && this.clean.t > 0) {
      const q = this.clean, p = this.toScreen([q.x, q.y], Mw), k = q.t / 10; q.t--;
      c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = k; c.strokeStyle = q.col; c.lineCap = 'round';
      for (let i = 0; i < 5; i++) { const off = (i - 2) * 9, len = 120 + i % 2 * 60; c.lineWidth = i === 2 ? 7 : 3; c.beginPath(); c.moveTo(p[0] - q.dir * 20, p[1] + off * 0.4); c.lineTo(p[0] + q.dir * len * (1.2 - k * 0.4), p[1] + off); c.stroke(); }
      c.restore();
    }
    this.drawHUD(c, fight, T, names, now, hint);
  }
  chips(c, chips, x, y) {
    c.font = '12px "Gowun Dodum", sans-serif'; c.textBaseline = 'middle';
    for (const [key, name, custom] of chips) {
      c.font = 'bold 13px sans-serif'; const kw = Math.max(22, c.measureText(key).width + 10);
      c.font = '12px "Gowun Dodum", sans-serif'; const nm = name.length > 7 ? name.slice(0, 6) + '…' : name, nw = c.measureText(nm).width;
      c.fillStyle = 'rgba(10,8,16,.72)'; c.beginPath(); c.roundRect(x, y - 12, kw + nw + 14, 24, 7); c.fill();
      c.fillStyle = custom ? '#ffd23f' : '#f3eee6'; c.beginPath(); c.roundRect(x + 3, y - 9, kw, 18, 4); c.fill();
      c.fillStyle = '#14161a'; c.font = 'bold 13px sans-serif'; c.textAlign = 'center'; c.fillText(key, x + 3 + kw / 2, y + 1);
      c.fillStyle = custom ? '#ffd23f' : '#ffe8a3'; c.font = '12px "Gowun Dodum", sans-serif'; c.textAlign = 'left'; c.fillText(nm, x + kw + 8, y + 1);
      x += kw + nw + 20;
    }
    c.textBaseline = 'alphabetic';
  }
  toScreen(pt, M) { return [(M[0] * pt[0] + M[4]) / this.res, (M[3] * pt[1] + M[5]) / this.res]; }
  // 로봇이 차지하는 화면 영역(장치 픽셀)
  region(f, M) {
    const j = f.j; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const k of ['head', 'hF', 'hB', 'fF', 'fB', 'hip', 'eF', 'eB', 'kF', 'kB']) { const p = j[k]; if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
    const pad = 60 + (f.attach && f.attach.length ? 40 : 0);
    const W0 = this.ctx.canvas.width, H0 = this.ctx.canvas.height;
    let sx0 = Math.floor(M[0] * (x0 - pad) + M[4]), sx1 = Math.ceil(M[0] * (x1 + pad) + M[4]), sy0 = Math.floor(M[3] * (y0 - pad) + M[5]), sy1 = Math.ceil(M[3] * (y1 + 30) + M[5]);
    sx0 = Math.max(0, sx0); sy0 = Math.max(0, sy0); sx1 = Math.min(W0, sx1); sy1 = Math.min(H0, sy1);
    const w = Math.max(1, sx1 - sx0), h = Math.max(1, sy1 - sy0);
    if (this.off.width < w || this.off.height < h) { for (const c of [this.off, this.sil]) { c.width = Math.max(c.width, w); c.height = Math.max(c.height, h); } }
    return { sx0, sy0, w, h };
  }
  paintOff(f, fight, now, M, r, extra = {}) {
    const oc = this.oc; oc.setTransform(1, 0, 0, 1, 0, 0); oc.clearRect(0, 0, r.w + 2, r.h + 2);
    oc.setTransform(M[0], 0, 0, M[3], M[4] - r.sx0, M[5] - r.sy0);
    drawRobot(oc, f.j, f.parts, { paint: f.paint, t: now + f.idx * 777, attach: f.attach, ...extra });
  }
  fillSil(r, col) { const sc = this.sc; sc.setTransform(1, 0, 0, 1, 0, 0); sc.globalCompositeOperation = 'source-over'; sc.clearRect(0, 0, r.w + 2, r.h + 2); sc.drawImage(this.off, 0, 0); sc.globalCompositeOperation = 'source-in'; sc.fillStyle = col; sc.fillRect(0, 0, r.w, r.h); sc.globalCompositeOperation = 'source-over'; }
  renderSil(f, fight, now, M, col) { const r = this.region(f, M); this.paintOff(f, fight, now, M, r); this.fillSil(r, col); return r; }
  drawFighter(c, f, fight, now, M) {
    const R = this.res;
    const flame = f.state === 'dash' || f.air || (f.mv && f.mv.flame);
    const extra = { attackLimb: f.mv && f.active() ? f.mv.limb : null, flame };
    const blink = f.inv > 0 && f.state === 'rise' && (now / 60 | 0) % 2;
    const special = this.hitFlash[f.idx] > 0 || (f.mv && (f.mv.su || f.mv.ex) && f.state === 'attack');
    // 보통: 네온 테두리는 초필살·KO 같은 큰 순간에만 (싸움 중엔 가볍게)
    const rimNow = GFX.rim && (GFX.level === 'high' || fight.superFlash > 0 || this.slowmo > 0 || (f.mv && f.mv.su));
    if (!rimNow && !(special && GFX.level !== 'low')) {
      // 낮음: 작은 캔버스도 안 거치고 바로 그림 (제일 빠름)
      c.setTransform(...M); if (blink) c.globalAlpha = 0.6;
      drawRobot(c, f.j, f.parts, { paint: f.paint, t: now + f.idx * 777, attach: f.attach, ...extra }); c.globalAlpha = 1;
    } else {
      const r = this.region(f, M); this.paintOff(f, fight, now, M, r, extra);
      c.setTransform(1, 0, 0, 1, 0, 0);
      if (rimNow) {
        const o = Math.round(2.2 * R * this.cam.z);
        this.fillSil(r, '#ff5fb0'); c.globalAlpha = 0.75; c.drawImage(this.sil, 0, 0, r.w, r.h, r.sx0 - o, r.sy0 - o / 2, r.w, r.h);
        this.fillSil(r, '#5ff0ff'); c.globalAlpha = 0.6; c.drawImage(this.sil, 0, 0, r.w, r.h, r.sx0 + o, r.sy0 - o / 2, r.w, r.h);
      }
      c.globalAlpha = blink ? 0.6 : 1;
      c.drawImage(this.off, 0, 0, r.w, r.h, r.sx0, r.sy0, r.w, r.h);
      if (this.hitFlash[f.idx] > 0) { this.hitFlash[f.idx]--; this.fillSil(r, '#fff'); c.globalAlpha = 0.55; c.drawImage(this.sil, 0, 0, r.w, r.h, r.sx0, r.sy0, r.w, r.h); }
      if (f.mv && f.mv.su && f.active()) { this.fillSil(r, '#ffd23f'); c.globalAlpha = 0.35; c.globalCompositeOperation = 'lighter'; c.drawImage(this.sil, 0, 0, r.w, r.h, r.sx0, r.sy0, r.w, r.h); c.globalCompositeOperation = 'source-over'; }
      else if (f.mv && f.mv.ex && f.state === 'attack') { this.fillSil(r, '#7cf'); c.globalAlpha = 0.25 + 0.15 * Math.sin(now * 0.05); c.globalCompositeOperation = 'lighter'; c.drawImage(this.sil, 0, 0, r.w, r.h, r.sx0, r.sy0, r.w, r.h); c.globalCompositeOperation = 'source-over'; }
      c.globalAlpha = 1;
    }
    if (this.hitFlash[f.idx] > 0) this.hitFlash[f.idx] = Math.max(0, this.hitFlash[f.idx] - (rimNow ? 0 : 1));
    c.setTransform(...M);
    if (!fight.hitstop) {
      if ((fight.frame + f.idx * 23) % (f.parts.core.id === 'boiler_core' ? 26 : 70) === 0) this.smoke(f.j.neck[0] - f.f * 6, f.j.neck[1] - 4, '#dfe8ee', 0.7);
      if ((fight.frame + f.idx) % 3 === 0) for (const [slot, pt] of [['head', f.j.head], ['core', f.j.neck], ['armF', f.j.eF], ['armB', f.j.eB], ['legs', f.j.kF], ['batt', f.j.sh]]) {
        const cd = f.parts[slot].cond;
        if (cd <= 0 && Math.random() < 0.4) this.spark(pt[0], pt[1], 3, '#9ad1ff');
        if (cd < 30 && Math.random() < 0.15) this.smoke(pt[0], pt[1], '#555', 0.8);
      }
      if (f.hp / f.st.maxHp < 0.25 && Math.random() < 0.08) this.smoke(f.j.neck[0], f.j.neck[1], '#444', 1);
    }
  }
  drawTrails(c, fight, front) {
    fight.f.forEach((f, i) => {
      const tr = this.trails[i];
      if (!fight.hitstop) {
        if (f.state === 'attack' && f.mv && f.mf >= f.tl.aStart - 3 && f.mf <= f.tl.aEnd + 1 && !f.mv.counter && !f.mv.grab) { const p = f.j[END[f.mv.limb]]; tr.push([p[0], p[1]]); if (tr.length > 7) tr.shift(); }
        else if (tr.length) tr.shift();
      }
      if (front !== (f.state === 'attack') || tr.length < 2) return;
      const col = f.mv && f.mv.su ? TRAIL.su : f.mv && (f.mv.sp || f.mv.ex) ? TRAIL.sp : TRAIL.normal;
      c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
      for (let k = 1; k < tr.length; k++) { const t = k / tr.length; c.strokeStyle = col + (t * 0.55) + ')'; c.lineWidth = 3 + t * 16; c.beginPath(); c.moveTo(tr[k - 1][0], tr[k - 1][1]); c.lineTo(tr[k][0], tr[k][1]); c.stroke(); }
      c.restore();
    });
  }
  signSprite(text, on, px) {
    const key = text + on + px; if (this.signCache[key]) return this.signCache[key];
    const c = document.createElement('canvas'), x = c.getContext('2d'); x.font = `bold ${px}px "Black Han Sans", sans-serif`;
    const w = Math.ceil(x.measureText(text).width + px * 1.6), h = Math.ceil(px * 2.2); c.width = w; c.height = h;
    x.font = `bold ${px}px "Black Han Sans", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.shadowColor = '#ff4fa3'; x.shadowBlur = on ? px * 0.6 : 2; x.fillStyle = on ? '#ffb3d9' : '#4a2236'; x.fillText(text, w / 2, h / 2);
    if (document.fonts && document.fonts.status !== 'loaded') return c; // 글꼴 오면 다시 만듦
    return (this.signCache[key] = c);
  }
  drawLights(c, now, T, toBg, fight) {
    const st = this.st, k = st.k;
    // 간판 글씨: 미리 흐리게 그린 그림 (shadowBlur 매 프레임 X) — 뒷골목만(새 리그 배경엔 간판이 그려져 있음)
    if (st.sign) {
      const [sx, sy, sw, sh] = st.sign, p = toBg(sx, sy);
      const on = Math.sin(now * 0.013) > -0.92 && !((now / 97 | 0) % 37 === 0);
      const px = Math.round(sh * 0.5 * k), spr = this.signSprite(T('골목 링', 'ALLEY RING'), on, px * 2);
      c.drawImage(spr, p[0] - spr.width / 4, p[1] + 2 - spr.height / 4, spr.width / 2, spr.height / 2);
    }
    if (!GFX.glow) return;
    if (!this.glowLayer) {
      // 화살표·전구 빛을 한 장에 미리 그림 → 매 프레임 한 번만 붙임
      const g = document.createElement('canvas'), GW = 480, GH = 270; g.width = GW; g.height = GH; const x = g.getContext('2d'); x.globalCompositeOperation = 'lighter';
      const sc = GW / 960;
      for (const [ax, ay, col] of st.arrows) x.drawImage(glowSprite(col + '40'), (ax - 90 / k) * sc, (ay - 90 / k) * sc, 180 / k * sc, 180 / k * sc);
      if (st.crowd) for (let i = 0; i < 19; i++) x.drawImage(glowSprite('rgba(255,220,140,.16)'), (22 + i * 51 - 30) * sc, (22 + Math.abs(Math.sin(i * 0.33)) * 30 - 30) * sc, 60 * sc, 60 * sc);
      this.glowLayer = g;
    }
    c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.85 + 0.15 * Math.sin(now * 0.004);
    { const p0 = toBg(0, 0), p1 = toBg(960, 540); c.drawImage(this.glowLayer, p0[0], p0[1], p1[0] - p0[0], p1[1] - p0[1]); }
    c.globalAlpha = 1;
    const top = toBg(480, 0), bot = toBg(480, st.groundY + 40);
    c.fillStyle = 'rgba(255,230,180,.05)'; c.beginPath(); c.moveTo(top[0] - 60, top[1]); c.lineTo(top[0] + 60, top[1]); c.lineTo(bot[0] + 330, bot[1]); c.lineTo(bot[0] - 330, bot[1]); c.fill();
    c.restore();
    if (st.crowd && GFX.crowd) {
      const hype = fight.phase === 'roundend' ? 0.08 : 0.012;
      if (Math.random() < hype) this.cheerArms(1);
      c.strokeStyle = '#120c18'; c.lineCap = 'round'; c.lineWidth = 5 * k; c.beginPath();
      for (const a of this.arms) { a.t++; const up = Math.min(1, a.t / 6) * (a.t > 40 ? Math.max(0, 1 - (a.t - 40) / 10) : 1); const q = toBg(a.x, a.y); c.moveTo(q[0], q[1]); c.lineTo(q[0] + a.side * 6 + Math.sin(a.t * 0.4) * 5, q[1] - a.L * up * k); }
      c.stroke();
      this.arms = this.arms.filter(a => a.t < 50);
      for (const f of this.flashes) { f.t--; const q = toBg(f.x, f.y); c.fillStyle = `rgba(255,255,255,${f.t / 6})`; c.fillRect(q[0] - 5, q[1] - 5, 10, 10); }
      this.flashes = this.flashes.filter(f => f.t > 0);
    }
  }
  drawProjs(c, fight, now) {
    for (const q of fight.projs) {
      c.save();
      switch (q.kind) {
        case 'beam':
          c.globalCompositeOperation = 'lighter';
          c.fillStyle = 'rgba(255,220,120,.35)'; c.fillRect(Math.min(q.ox, q.x), q.y - 28, Math.abs(q.x - q.ox), 56);
          c.fillStyle = '#fffbe0'; c.fillRect(Math.min(q.ox, q.x), q.y - 10, Math.abs(q.x - q.ox), 20);
          c.beginPath(); c.arc(q.x, q.y, 32, 0, 7); c.fillStyle = 'rgba(255,255,200,.9)'; c.fill(); break;
        case 'steam': for (let i = 0; i < 5; i++) { c.fillStyle = 'rgba(235,245,255,.35)'; c.beginPath(); c.arc(q.x + Math.sin(now * 0.01 + i) * 8, q.y + Math.cos(now * 0.013 + i * 2) * 8, q.r * (0.6 + i * 0.12), 0, 7); c.fill(); } break;
        case 'ice': c.translate(q.x, q.y); c.rotate(now * 0.01); c.fillStyle = 'rgba(190,240,255,.85)'; c.beginPath(); for (let i = 0; i < 6; i++) { c.lineTo(Math.cos(i * 1.047) * q.r, Math.sin(i * 1.047) * q.r); c.lineTo(Math.cos(i * 1.047 + 0.52) * q.r * 0.4, Math.sin(i * 1.047 + 0.52) * q.r * 0.4); } c.fill(); break;
        case 'bolt': c.globalCompositeOperation = 'lighter'; c.strokeStyle = '#fff36b'; c.lineWidth = 3; c.beginPath(); c.moveTo(q.x - q.vx * 3, q.y); for (let i = 0; i < 5; i++) c.lineTo(q.x - q.vx * (3 - i * 0.7), q.y + (i % 2 ? -6 : 6)); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(q.x, q.y, 5, 0, 7); c.fill(); break;
        case 'shell': // 12/2 어깨 대포 포탄: 강철 공 + 뒤로 연기
          if (Math.random() < 0.6) this.smoke(q.x - q.vx * 2, q.y, '#9aa3a8', 0.7);
          c.beginPath(); c.arc(q.x, q.y, 11, 0, 7); c.fillStyle = '#3a4450'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#14161a'; c.stroke();
          c.beginPath(); c.arc(q.x - 3, q.y - 4, 3.5, 0, 7); c.fillStyle = '#9fb0c2'; c.fill(); break;
        case 'wrench': // 12/2 공구함 렌치: 빙글빙글 도는 쇠막대
          c.translate(q.x, q.y); c.rotate(now * 0.02 * Math.sign(q.vx || 1)); c.fillStyle = '#9aa3a8'; c.strokeStyle = '#14161a'; c.lineWidth = 2.5;
          c.beginPath(); c.roundRect(-14, -3.5, 28, 7, 3); c.fill(); c.stroke(); c.beginPath(); c.arc(13, 0, 6, 0.6, 5.7); c.fill(); c.stroke(); break;
        case 'wave': c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,190,90,.6)'; c.beginPath(); c.moveTo(q.x - 30, GROUND); c.quadraticCurveTo(q.x, GROUND - 46 - Math.random() * 8, q.x + 30, GROUND); c.fill(); for (let i = 0; i < 2; i++) this.smoke(q.x, GROUND - 6, '#8a7a6a', 0.8); break;
        default:
          c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 2; for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(q.x - q.vx * i * 2, q.y - 8 + i * 4); c.lineTo(q.x - q.vx * (i * 2 + 3), q.y - 8 + i * 4); c.stroke(); }
          c.beginPath(); c.arc(q.x, q.y, 13, 0, 7); c.fillStyle = '#e84a3c'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#14161a'; c.stroke();
      }
      c.restore();
    }
  }
  drawParticles(c, frozen) {
    for (const p of this.parts) {
      if (!frozen) { p.l--; if (p.k !== 'r') { p.x += p.vx; p.y += p.vy; } if (p.k === 's' || p.k === 'b' || p.k === 'p') p.vy += 0.45; if (p.r != null && p.vr) p.r += p.vr; if ((p.k === 'b' || p.k === 'p') && p.y > GROUND) { p.y = GROUND; p.vy *= -0.4; p.vx *= 0.7; } }
      switch (p.k) {
        case 's': case 'x': break; // 불꽃·그림 효과는 아래에서 한 번에
        case 'b': c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.fillStyle = '#aab'; c.beginPath(); for (let i = 0; i < 6; i++) c.lineTo(Math.cos(i * 1.047) * 4, Math.sin(i * 1.047) * 4); c.fill(); c.fillStyle = '#333'; c.beginPath(); c.arc(0, 0, 1.5, 0, 7); c.fill(); c.restore(); break;
        case 'p': c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.fillStyle = p.col; c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); c.strokeStyle = '#14161a'; c.lineWidth = 2; c.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h); c.restore(); break;
        case 'm': c.fillStyle = p.col; c.globalAlpha = Math.max(0, p.l / p.L) * 0.5; c.beginPath(); c.arc(p.x, p.y, (6 + (p.L - p.l) * 0.5) * p.sz, 0, 7); c.fill(); c.globalAlpha = 1; break;
        case 'r': c.globalCompositeOperation = 'lighter'; c.strokeStyle = p.col; c.globalAlpha = p.l / p.L; c.lineWidth = 5 * p.s; c.beginPath(); c.arc(p.x, p.y, ((p.L - p.l) * 4 + 8) * p.s, 0, 7); c.stroke(); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; break;
      }
    }
    // 불꽃: 합성 모드 한 번만 바꾸고 색별로 한 번에 그림
    c.globalCompositeOperation = 'lighter'; c.lineWidth = 2.2;
    const byCol = {};
    for (const p of this.parts) if (p.k === 's') (byCol[p.col] ||= []).push(p);
    for (const col in byCol) { c.strokeStyle = col; c.beginPath(); for (const p of byCol[col]) { c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 2.2, p.y - p.vy * 2.2); } c.stroke(); }
    c.globalCompositeOperation = 'source-over';
    // 그림 효과: 연기(보통) 먼저, 밝은 것(더하기) 나중
    for (const add of [false, true]) {
      c.globalCompositeOperation = add ? 'lighter' : 'source-over';
      for (const p of this.parts) {
        if (p.k !== 'x' || p.add !== add) continue;
        const im = fxImg(p.name, p.col); if (!im) continue;
        const t = 1 - p.l / p.L, s = p.s0 + (p.s1 - p.s0) * t, w = s, h = s * im.height / im.width;
        c.globalAlpha = (p.alpha ?? 1) * (add ? Math.min(1, (p.l / p.L) * 1.6) : Math.min(1, p.l / p.L));
        c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.drawImage(im, -w / 2, -h / 2, w, h); c.restore();
      }
    }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    this.parts = this.parts.filter(p => p.l > 0);
    for (const t of this.texts) {
      if (!frozen) { t.t--; t.y -= 0.7; }
      c.save(); c.globalAlpha = Math.min(1, t.t / 15); c.font = 'bold 24px "Black Han Sans", sans-serif'; c.textAlign = 'center';
      c.lineWidth = 5; c.strokeStyle = '#14161a'; c.strokeText(t.s, t.x, t.y); c.fillStyle = t.col; c.fillText(t.s, t.x, t.y); c.restore();
    }
    this.texts = this.texts.filter(t => t.t > 0);
  }
  drawHUD(c, fight, T, names, now, hint) {
    const [a, b] = fight.f;
    const bar = (x, w, f, right, i) => {
      const r = Math.max(0, f.hp / f.st.maxHp);
      this.dmgTrail[i] = Math.max(r, this.dmgTrail[i] - 0.004);
      c.fillStyle = '#14161a'; c.beginPath(); c.moveTo(x - 4, 20); c.lineTo(x + w + 4, 20); c.lineTo(x + w + (right ? 4 : -8), 50); c.lineTo(x + (right ? 8 : -4), 50); c.fill();
      c.fillStyle = '#5a1a1a'; c.fillRect(x, 25, w, 20);
      c.fillStyle = '#fff'; const tw = w * this.dmgTrail[i]; c.fillRect(right ? x : x + w - tw, 25, tw, 20);
      const hw = w * r, gr = c.createLinearGradient(0, 25, 0, 45); gr.addColorStop(0, r < 0.3 ? '#ff9f1c' : '#ffe680'); gr.addColorStop(1, r < 0.3 ? '#e84a3c' : '#f2b705');
      c.fillStyle = gr; c.fillRect(right ? x : x + w - hw, 25, hw, 20);
      c.fillStyle = '#fff'; c.font = 'bold 17px "Gowun Dodum", sans-serif'; c.textAlign = right ? 'right' : 'left';
      c.lineWidth = 4; c.strokeStyle = '#000'; c.strokeText(names[i], right ? x + w : x, 68); c.fillText(names[i], right ? x + w : x, 68);
      for (let k = 0; k < fight.need; k++) { c.fillStyle = fight.wins[i] > k ? '#ffd23f' : '#333'; c.beginPath(); c.arc(right ? x + w - 10 - k * 20 : x + 10 + k * 20, 84, 7, 0, 7); c.fill(); c.strokeStyle = '#000'; c.lineWidth = 2; c.stroke(); }
      const mw = 220, mx = right ? x + w - mw : x, mr = f.meter / 100;
      c.fillStyle = '#14161a'; c.fillRect(mx - 3, H - 34, mw + 6, 20);
      c.fillStyle = mr >= 1 ? ((now / 120 | 0) % 2 ? '#7cf' : '#fff') : '#2a7bd8'; c.fillRect(right ? mx + mw - mw * mr : mx, H - 31, mw * mr, 14);
      c.fillStyle = 'rgba(255,255,255,.5)'; for (const t of [0.33, 0.5]) c.fillRect(right ? mx + mw - mw * t : mx + mw * t, H - 31, 2, 14);
      c.fillStyle = '#fff'; c.font = 'bold 13px sans-serif'; c.textAlign = right ? 'right' : 'left';
      c.fillText(mr >= 1 ? T('초필살 가능!', 'SUPER READY!') : mr >= 0.33 ? T('EX 가능', 'EX ready') : T('게이지', 'POWER'), right ? mx + mw : mx, H - 40);
    };
    bar(30, 380, a, false, 0); bar(550, 380, b, true, 1);
    c.fillStyle = '#14161a'; c.fillRect(448, 14, 64, 48); c.fillStyle = '#ffd23f'; c.font = 'bold 34px "Black Han Sans", sans-serif'; c.textAlign = 'center';
    c.fillText(Math.ceil(fight.timer / 60), 480, 51);
    for (const i of [0, 1]) { const m = this.moveName[i]; if (!m || m.t-- <= 0) continue; c.save(); c.globalAlpha = Math.min(1, m.t / 12); c.font = `bold ${m.custom ? 30 : 22}px "Black Han Sans", sans-serif`; c.textAlign = i ? 'right' : 'left'; c.lineWidth = 5; c.strokeStyle = '#000'; const x = i ? 930 : 30, y = 118 + (1 - Math.min(1, (50 - m.t) / 6)) * -8; c.strokeText(m.s, x, y); c.fillStyle = m.custom ? '#ffd23f' : '#7cf'; c.fillText(m.s, x, y); c.restore(); }
    if (Array.isArray(hint)) {
      // 키 칩은 안 바뀌니까 한 번 그려 둔 그림을 씀
      const key = JSON.stringify(hint) + this.res;
      if (this.chipKey !== key) { const b = document.createElement('canvas'); b.width = Math.round(W * this.res); b.height = Math.round(30 * this.res); const x = b.getContext('2d'); x.setTransform(this.res, 0, 0, this.res, 0, 0); this.chips(x, hint, 30, 15); this.chipCanvas = b; this.chipKey = key; }
      c.drawImage(this.chipCanvas, 0, H - 87, W, 30);
    }
    else if (hint) { c.font = '13px "Gowun Dodum", sans-serif'; c.textAlign = 'left'; c.fillStyle = 'rgba(10,8,16,.7)'; const w = c.measureText(hint).width + 14; c.fillRect(28, H - 82, w, 20); c.fillStyle = "#ffe8a3"; c.fillText(hint, 35, H - 67); }
    if (this.combo && this.combo.t-- > 0) { c.save(); c.font = 'bold 30px "Black Han Sans", sans-serif'; c.textAlign = this.combo.side ? 'right' : 'left'; c.fillStyle = '#ffd23f'; c.lineWidth = 5; c.strokeStyle = '#000'; const s = T(`${this.combo.n} 연타!`, `${this.combo.n} HITS!`); const x = this.combo.side ? 920 : 40; c.strokeText(s, x, 160); c.fillText(s, x, 160); c.restore(); }
    if (this.big && this.big.t > 0) {
      this.big.t--; c.save(); c.font = 'bold 84px "Black Han Sans", sans-serif'; c.textAlign = 'center';
      c.lineWidth = 10; c.strokeStyle = '#14161a'; c.strokeText(this.big.s, 480, 270); c.fillStyle = this.big.col || '#fff'; c.fillText(this.big.s, 480, 270); c.restore();
    }
  }
}
