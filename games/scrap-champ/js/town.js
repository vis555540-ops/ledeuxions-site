// 동네: 위에서 본 작은 마을. 내 로봇이 뒤를 졸졸 따라온다. 눈 마주친 사람은 길거리 대결을 건다.
import { NPCS } from './data.js';
import { drawRobotAt, P } from './rig.js';
import { sfx } from './audio.js';

export const TS = 32, MW = 30, MH = 17;
const map = Array.from({ length: MH }, (_, y) => Array.from({ length: MW }, (_, x) => (x === 0 || y === 0 || x === MW - 1 || y === MH - 1) ? '#' : '.'));
const rect = (x, y, w, h, ch) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) map[j][i] = ch; };
rect(1, 7, 28, 2, '=');
rect(1, 1, 8, 5, 'J'); map[5][4] = 'j';
rect(11, 1, 6, 4, 'G'); map[4][13] = 'g';
rect(20, 1, 8, 5, 'R'); map[5][23] = 'r';
rect(2, 11, 6, 4, 'S'); map[11][4] = 's';
rect(22, 11, 6, 4, 'H');
rect(11, 11, 6, 4, ',');
for (const [x, y] of [[10, 2], [18, 3], [12, 11], [16, 14], [19, 12], [9, 14], [28, 10]]) map[y][x] = 'T';
map[13][14] = 'B';
for (const [x, y] of [[10, 6], [27, 6], [10, 9], [20, 9]]) map[y][x] = 'L';
const SOLID = new Set(['#', 'J', 'G', 'R', 'S', 'H', 'T', 'B', 'L']);
const DOORS = { j: 'junk', g: 'garage', r: 'ring', s: 'shop' };
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

export const FRIEND = { id: 'grandpa', name: ['볼트 할배', 'Grandpa Bolt'], tx: 6, ty: 6, face: 'down' };
const TIPS = [
  ['볼트 할배: "막기는 뒤로 당기기! 앉아서 당기면 아래도 막지."', 'Grandpa Bolt: "Hold back to block! Hold down-back to block low."'],
  ['볼트 할배: "부품 차이? 고수는 깡통으로도 1등 한다. 헛친 걸 때려."', 'Grandpa Bolt: "Better parts? A real pro wins with a tin can. Punish the whiffs."'],
  ['볼트 할배: "↓↘→ 하고 손! 팔 부품마다 필살기가 달라."', 'Grandpa Bolt: "Down, down-forward, forward + punch! Each arm has its own special."'],
  ['볼트 할배: "라운드 사이 코너에서 망가진 데 고쳐. 다리 고장 나면 대시도 못 해."', 'Grandpa Bolt: "Fix things in the corner between rounds. Broken legs mean no dash."'],
  ['볼트 할배: "차고 기술 공방에서 네 기술을 직접 만들어 봐. ↓↓+손에 넣을 수 있다."', 'Grandpa Bolt: "Make your own move in the garage workshop. Put it on ↓↓+P."'],
  ['볼트 할배: "고물상 상자는 한 판 끝날 때마다 새로 들어온다. 공짜야."', 'Grandpa Bolt: "New junk crates arrive after every fight. Free."'],
];

export class Town {
  constructor(save, cb) {
    this.save = save; this.cb = cb;
    const p = save.pos || { x: 14, y: 9 };
    this.p = { tx: p.x, ty: p.y, x: p.x * TS, y: p.y * TS, face: 'down', moving: 0, from: null };
    this.trail = [{ tx: p.x, ty: p.y + 1 }];
    this.bot = { x: p.x * TS, y: (p.y + 1) * TS, f: 1, ph: 0 };
    this.npcs = NPCS.map(n => ({ ...n, x: n.tx * TS, y: n.ty * TS, mx: n.tx, my: n.ty }));
    this.event = null; this.dialog = null; this.tip = 0; this.t = 0; this.lock = 0;
  }
  solid(x, y) {
    if (x < 0 || y < 0 || x >= MW || y >= MH) return true;
    if (SOLID.has(map[y][x])) return true;
    if (this.npcs.some(n => n.mx === x && n.my === y)) return true;
    if (FRIEND.tx === x && FRIEND.ty === y) return true;
    return false;
  }
  say(lines, then) { this.dialog = { lines: [...lines], then }; sfx.click(); }
  update(h, edges) {
    this.t++;
    const ok = edges.includes('ok') || (h.lp && !this.prevA) || (h.lk && !this.prevB);
    this.prevA = h.lp; this.prevB = h.lk;
    if (this.dialog) { if (ok) { this.dialog.lines.shift(); sfx.click(); if (!this.dialog.lines.length) { const t = this.dialog.then; this.dialog = null; t && t(); } } return; }
    if (this.event) { this.runEvent(); return; }
    if (this.lock > 0) { this.lock--; return; }
    const pl = this.p;
    if (pl.moving > 0) {
      pl.moving--; const k = 1 - pl.moving / 8;
      pl.x = (pl.from.tx + (pl.tx - pl.from.tx) * k) * TS; pl.y = (pl.from.ty + (pl.ty - pl.from.ty) * k) * TS;
      if (pl.moving === 0) this.arrive();
    } else {
      const d = h.u ? 'up' : h.d ? 'down' : h.l ? 'left' : h.r ? 'right' : null;
      if (d) {
        pl.face = d; const [dx, dy] = DIRS[d], nx = pl.tx + dx, ny = pl.ty + dy;
        if (!this.solid(nx, ny)) { pl.from = { tx: pl.tx, ty: pl.ty }; this.trail.unshift({ tx: pl.tx, ty: pl.ty }); this.trail.length = 3; pl.tx = nx; pl.ty = ny; pl.moving = 8; if (this.t % 2 === 0) sfx.step(); }
      } else if (ok) this.interact();
    }
    // 로봇은 내 지난 자리로
    const tgt = this.trail[0];
    const bx = tgt.tx * TS, by = tgt.ty * TS;
    const dx = bx - this.bot.x, dy = by - this.bot.y;
    if (Math.abs(dx) > 0.5) this.bot.f = dx > 0 ? 1 : -1;
    this.bot.x += dx * 0.18; this.bot.y += dy * 0.18;
    this.bot.ph += Math.min(1, Math.hypot(dx, dy) / 6) * 0.35;
  }
  arrive() {
    const pl = this.p, ch = map[pl.ty][pl.tx];
    this.save.pos = { x: pl.tx, y: pl.ty };
    if (DOORS[ch]) { sfx.click(); this.cb.enter(DOORS[ch]); this.stepBack(); return; }
    // 시선 검사
    for (const n of this.npcs) {
      if (this.save.npc[n.id]) continue;
      const [dx, dy] = DIRS[n.face];
      for (let k = 1; k <= n.sight; k++) {
        const x = n.mx + dx * k, y = n.my + dy * k;
        if (SOLID.has(map[y]?.[x])) break;
        if (x === pl.tx && y === pl.ty) { this.event = { n, t: 0, phase: 'alert' }; sfx.alert(); return; }
      }
    }
  }
  stepBack() { const pl = this.p; const [dx, dy] = DIRS[pl.face]; pl.tx -= dx; pl.ty -= dy; pl.x = pl.tx * TS; pl.y = pl.ty * TS; pl.face = { up: 'down', down: 'up', left: 'right', right: 'left' }[pl.face]; this.save.pos = { x: pl.tx, y: pl.ty }; }
  runEvent() {
    const e = this.event, n = e.n, pl = this.p; e.t++;
    if (e.phase === 'alert' && e.t > 40) e.phase = 'walk';
    if (e.phase === 'walk') {
      const dist = Math.abs(n.mx - pl.tx) + Math.abs(n.my - pl.ty);
      if (dist <= 1) { e.phase = 'talk'; pl.face = n.mx < pl.tx ? 'left' : n.mx > pl.tx ? 'right' : n.my < pl.ty ? 'up' : 'down'; this.say([n.hi], () => { this.event = null; this.cb.battle(n); }); return; }
      if (e.t % 8 === 0) { const [dx, dy] = DIRS[n.face]; n.mx += dx; n.my += dy; }
      n.x += ((n.mx * TS) - n.x) * 0.3; n.y += ((n.my * TS) - n.y) * 0.3;
    }
  }
  interact() {
    const pl = this.p, [dx, dy] = DIRS[pl.face], x = pl.tx + dx, y = pl.ty + dy;
    if (FRIEND.tx === x && FRIEND.ty === y) { this.say([TIPS[this.tip++ % TIPS.length]]); return; }
    const n = this.npcs.find(n => n.mx === x && n.my === y);
    if (n) { if (this.save.npc[n.id]) this.say([n.bye]); else { this.say([n.hi], () => this.cb.battle(n)); } }
  }

  draw(c, T, parts, now) {
    // 움직이지 않는 땅·건물은 한 번만 그려 두고 붙여 넣음
    const R = c.getTransform().a, key = R + T('k', 'e');
    const sign = (cc, s, x, y, col) => { cc.font = 'bold 16px "Black Han Sans", sans-serif'; cc.textAlign = 'center'; const w = cc.measureText(s).width + 16; cc.fillStyle = '#1a1020'; cc.fillRect(x - w / 2, y - 14, w, 22); cc.fillStyle = col; cc.fillText(s, x, y + 3); };
    if (!this.bg || this.bgKey !== key) {
      const b = document.createElement('canvas'); b.width = Math.round(960 * R); b.height = Math.round(544 * R); const bc = b.getContext('2d'); bc.setTransform(R, 0, 0, R, 0, 0);
      bc.fillStyle = '#3b5d3a'; bc.fillRect(0, 0, 960, 544); this.anim = [];
      for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) { const ch = map[y][x]; this.tile(bc, ch, x * TS, y * TS, x, y, T, 0); if ('jgrsR'.includes(ch)) this.anim.push([ch, x, y]); }
      sign(bc, T('고물상', 'JUNKYARD'), 4.5 * TS, 1.3 * TS, '#ffd23f'); sign(bc, T('차고 · 기술 공방', 'GARAGE · WORKSHOP'), 14 * TS, 1.3 * TS, '#7cf'); sign(bc, T('부품 가게', 'PARTS SHOP'), 5 * TS, 11.6 * TS, '#3ce07a');
      this.bg = b; this.bgKey = key;
    }
    c.drawImage(this.bg, 0, 0, 960, 544);
    for (const [ch, x, y] of this.anim) this.tile(c, ch, x * TS, y * TS, x, y, T, now);
    sign(c, T('골목 링', 'ALLEY RING'), 24 * TS, 1.3 * TS, (now / 300 | 0) % 7 ? '#ff8cc6' : '#5a2a44');
    // 사람·로봇 (y 순서)
    const ents = [];
    ents.push({ y: this.bot.y, d: () => { const w = Math.sin(this.bot.ph); drawRobotAt(c, parts, this.bot.x + 16, this.bot.y + 30, 0.27, this.bot.f, P({ lF: [0.32 + w * 0.4, -0.4], lB: [-0.3 - w * 0.4, -0.2] }), { t: now, attach: this.save.attach }); this.smokeIf(c, parts, this.bot.x + 16, this.bot.y); } });
    ents.push({ y: this.p.y, d: () => this.person(c, this.p.x, this.p.y, this.p.face, '#e85d3a', '#2e5aa8', this.p.moving > 0, now) });
    ents.push({ y: FRIEND.ty * TS, d: () => this.person(c, FRIEND.tx * TS, FRIEND.ty * TS, 'down', '#777', '#8a6a3a', false, now, true) });
    for (const n of this.npcs) ents.push({ y: n.y, d: () => { this.person(c, n.x, n.y, n.face, n.paint, '#444', false, now); if (this.event && this.event.n === n && this.event.phase === 'alert') { c.fillStyle = '#fff'; c.fillRect(n.x + 8, n.y - 26, 16, 20); c.fillStyle = '#e84a3c'; c.font = 'bold 18px sans-serif'; c.textAlign = 'center'; c.fillText('!', n.x + 16, n.y - 10); } if (this.save.npc[n.id]) { c.fillStyle = '#ffd23f'; c.font = '12px sans-serif'; c.fillText('★', n.x + 16, n.y - 4); } } });
    ents.sort((a, b) => a.y - b.y).forEach(e => e.d());
    if (this.dialog) {
      c.fillStyle = 'rgba(20,16,26,.92)'; c.fillRect(40, 420, 880, 100); c.strokeStyle = '#ffd23f'; c.lineWidth = 3; c.strokeRect(40, 420, 880, 100);
      c.fillStyle = '#fff'; c.font = '20px "Gowun Dodum", sans-serif'; c.textAlign = 'left';
      wrap(c, T(...this.dialog.lines[0]), 60, 455, 840, 28);
      c.fillStyle = '#ffd23f'; c.textAlign = 'right'; c.fillText((now / 400 | 0) % 2 ? '▼' : '', 900, 508);
    }
  }
  smokeIf(c, parts, x, y) {
    const bad = Object.values(parts).some(p => p.cond < 30);
    if (bad) { const k = (this.t % 40) / 40; c.fillStyle = `rgba(90,90,90,${0.5 - k * 0.5})`; c.beginPath(); c.arc(x + Math.sin(this.t) * 3, y - 10 - k * 20, 4 + k * 6, 0, 7); c.fill(); }
  }
  person(c, x, y, face, shirt, pants, moving, now, old) {
    const bob = moving ? Math.abs(Math.sin(now * 0.02)) * 2 : 0;
    c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(x + 16, y + 29, 10, 4, 0, 0, 7); c.fill();
    c.fillStyle = pants; c.fillRect(x + 10, y + 18 - bob, 12, 10);
    c.fillStyle = shirt; c.fillRect(x + 8, y + 9 - bob, 16, 11);
    c.fillStyle = '#f2c9a0'; c.beginPath(); c.arc(x + 16, y + 6 - bob, 7, 0, 7); c.fill();
    c.fillStyle = old ? '#ddd' : '#2b2b2b'; c.fillRect(x + 9, y - 2 - bob, 14, 4);
    if (face !== 'up') { c.fillStyle = '#222'; const ox = face === 'left' ? -3 : face === 'right' ? 3 : 0; c.fillRect(x + 13 + ox, y + 5 - bob, 2, 2); c.fillRect(x + 18 + ox, y + 5 - bob, 2, 2); }
    if (old) { c.fillStyle = '#ddd'; c.fillRect(x + 12, y + 10 - bob, 8, 3); }
  }
  tile(c, ch, x, y, tx, ty, T, now) {
    switch (ch) {
      case '#': c.fillStyle = '#5b4a3a'; c.fillRect(x, y, TS, TS); c.fillStyle = '#7a6550'; c.fillRect(x, y + 6, TS, 4); c.fillRect(x, y + 20, TS, 4); break;
      case '.': c.fillStyle = (tx + ty) % 2 ? '#c2ab84' : '#bda57d'; c.fillRect(x, y, TS, TS); break;
      case ',': c.fillStyle = (tx + ty) % 2 ? '#5d8c4a' : '#578545'; c.fillRect(x, y, TS, TS); break;
      case '=': c.fillStyle = '#4a4a52'; c.fillRect(x, y, TS, TS); if (ty === 7 && tx % 3 === 0) { c.fillStyle = '#e6d36b'; c.fillRect(x + 4, y + TS - 3, 18, 3); } break;
      case 'J': c.fillStyle = '#8a7a5a'; c.fillRect(x, y, TS, TS); { const r = (tx * 7 + ty * 13) % 5; const cols = ['#8d969b', '#b8733a', '#3f7cac', '#d9b23a', '#4c6b5c']; c.fillStyle = cols[r]; c.beginPath(); c.moveTo(x + 2, y + TS); c.lineTo(x + 10 + r * 2, y + 6); c.lineTo(x + 26, y + TS); c.fill(); c.fillStyle = cols[(r + 2) % 5]; c.fillRect(x + 14, y + 16, 10, 8); } break;
      case 'G': case 'R': case 'S': case 'H': {
        const col = { G: '#3d5a80', R: '#4a2040', S: '#2d6a4f', H: '#9c6644' }[ch];
        c.fillStyle = col; c.fillRect(x, y, TS, TS);
        const top = map[ty - 1]?.[tx] !== ch; if (top) { c.fillStyle = { G: '#293f5c', R: '#2e1028', S: '#1b4332', H: '#7f4f24' }[ch]; c.fillRect(x, y, TS, 12); }
        if (ch === 'H' && (tx + ty) % 2 === 0 && !top) { c.fillStyle = '#ffe8a3'; c.fillRect(x + 8, y + 8, 14, 12); }
        if (ch === 'R') { c.fillStyle = (now / 250 + tx) % 2 < 1 ? '#ff4fa3' : '#4ff0ff'; c.fillRect(x + 4, y + 26, 4, 4); }
        break;
      }
      case 'j': case 'g': case 'r': case 's': c.fillStyle = '#c2ab84'; c.fillRect(x, y, TS, TS); c.fillStyle = '#2a1a10'; c.fillRect(x + 4, y + 2, TS - 8, TS - 4); c.fillStyle = '#ffd23f'; c.fillRect(x + TS - 10, y + 16, 3, 3);
        c.fillStyle = 'rgba(255,210,63,' + (0.3 + 0.3 * Math.sin(now * 0.006)) + ')'; c.fillRect(x + 4, y + TS - 4, TS - 8, 3); break;
      case 'T': c.fillStyle = '#bda57d'; c.fillRect(x, y, TS, TS); c.fillStyle = '#6b4f2a'; c.fillRect(x + 13, y + 18, 6, 12); c.fillStyle = '#2f6b3a'; c.beginPath(); c.arc(x + 16, y + 13, 13, 0, 7); c.fill(); break;
      case 'B': c.fillStyle = '#578545'; c.fillRect(x, y, TS, TS); c.fillStyle = '#8b5a2b'; c.fillRect(x + 2, y + 12, 28, 8); break;
      case 'L': c.fillStyle = '#4a4a52'; c.fillRect(x, y, TS, TS); c.fillStyle = '#333'; c.fillRect(x + 14, y + 4, 4, 26); c.fillStyle = '#ffe8a3'; c.beginPath(); c.arc(x + 16, y + 5, 5, 0, 7); c.fill(); break;
    }
  }
}
function wrap(c, s, x, y, w, lh) {
  let line = '';
  for (const ch of s) { if (c.measureText(line + ch).width > w) { c.fillText(line, x, y); y += lh; line = ''; } line += ch; }
  c.fillText(line, x, y);
}
