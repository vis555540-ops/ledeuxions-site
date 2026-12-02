// 대장간: 고철을 망치로 구부리고, 집게로 늘리고, 용접으로 이어 붙여 나만의 덧붙이기 조각을 만든다.
// 모양이 곧 성능: 길이 → 사거리, 넓이 → 무게·단단함, 끝이 넓으면 방패, 좁으면 찌르기형(뭉툭하게만).
import { sfx } from './audio.js';
// 보이는 크기 × 기기 비율(1920·폰 3배 화면에서 흐릿·계단 안 지게). 그래픽 설정 상한(1.25)과 따로 — 작은 캔버스라 가벼움
const DP = () => Math.max(1, Math.min(3, Math.round(Math.min(innerWidth / 960, innerHeight / 540) * (devicePixelRatio || 1) * 4) / 4));

export const MATS = {
  tin:   { name: ['얇은 양철', 'Thin Tin'], col: ['#d7dde2', '#9aa3a8'], d: 0.0009, a: 0.002, limit: 7, soft: 1.3, desc: ['잘 휘고 가볍지만 약함', 'Bends easily, light, weak'] },
  steel: { name: ['파이프 강철', 'Pipe Steel'], col: ['#8fa3b5', '#56687a'], d: 0.0016, a: 0.005, limit: 4.5, soft: 1, desc: ['적당히 휨', 'Balanced'] },
  iron:  { name: ['무쇠', 'Heavy Iron'], col: ['#5d646b', '#30363b'], d: 0.0055, a: 0.007, limit: 2.6, soft: 0.6, desc: ['무겁고 단단, 잘 안 휘고 금 감', 'Heavy & hard, cracks if bent'] },
};
// 재료 → 처음 모양 (게임 px, 붙는 점 = x 0)
export const BLANKS = {
  plate: { mat: 'steel', w: 30, h: 20, name: ['철판', 'Plate'] },
  pipe: { mat: 'steel', w: 42, h: 8, name: ['파이프', 'Pipe'] },
  weight: { mat: 'iron', w: 16, h: 16, name: ['쇳덩이', 'Iron lump'] },
  tin: { mat: 'tin', w: 34, h: 18, name: ['양철판', 'Tin sheet'] },
};
function rectPoly(w, h, n = 40) {
  const pts = [], per = 2 * (w + h);
  for (let i = 0; i < n; i++) {
    let d = i / n * per, x, y;
    if (d < w) { x = d; y = -h / 2; } else if ((d -= w) < h) { x = w; y = -h / 2 + d; } else if ((d -= h) < w) { x = w - d; y = h / 2; } else { d -= w; x = 0; y = h / 2 - d; }
    pts.push([x, y]);
  }
  return pts;
}
export function newPiece(blank, id) {
  const b = BLANKS[blank];
  return { id, name: '', mat: b.mat, polys: [{ mat: b.mat, pts: rectPoly(b.w, b.h), strain: new Array(40).fill(0) }], welds: [], cracks: [] };
}
const area = pts => { let a = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a / 2); };
export function forgedStats(sh) {
  let m = 0, arm = 0, maxX = 0, minX = 0, minY = 0, maxY = 0;
  for (const P of sh.polys) {
    const M = MATS[P.mat], A = area(P.pts); m += A * M.d; arm += A * M.a;
    for (const [x, y] of P.pts) { maxX = Math.max(maxX, x); minX = Math.min(minX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  }
  // 끝 모양: 맨 끝 15% 부분의 세로 폭
  const len = maxX - minX, tip = [];
  for (const P of sh.polys) for (const [x, y] of P.pts) if (x > maxX - len * 0.15) tip.push(y);
  const tipW = tip.length ? Math.max(...tip) - Math.min(...tip) : 0;
  const kind = tipW >= 16 ? 'shield' : tipW <= 7 && len > 30 ? 'poke' : m > 1.4 ? 'weight' : 'plate';
  if (kind === 'shield') arm *= 1.3;
  if (sh.cracks.length) arm *= 0.5;
  const reach = Math.min(30, Math.max(0, maxX - 10) + (kind === 'poke' ? 4 : 0));
  return { maxX, m: +m.toFixed(2), arm: Math.round(arm), reach: Math.round(reach), len: Math.round(len), kind, cracked: sh.cracks.length > 0, h: Math.round(maxY - minY) };
}
export const KIND_NAME = { shield: ['방패형', 'Shield'], poke: ['길쭉 연장형', 'Long extender'], weight: ['추형', 'Counterweight'], plate: ['덧판형', 'Plating'] };

export function drawShape(c, sh, o = {}) {
  for (const P of sh.polys) {
    const M = MATS[P.mat];
    let y0 = 1e9, y1 = -1e9, x0 = 1e9, x1 = -1e9; for (const [x, y] of P.pts) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
    const path = () => { c.beginPath(); P.pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); };
    path();
    // 금속: 위는 밝게, 가운데 반사 띠, 아래는 어둡게
    const g = c.createLinearGradient(0, y0, 0, y1), lt = o.dark ? M.col[1] : M.col[0];
    g.addColorStop(0, lt); g.addColorStop(0.28, '#ffffff'); g.addColorStop(0.36, lt); g.addColorStop(0.75, M.col[1]); g.addColorStop(1, '#20252a');
    c.fillStyle = g; c.fill();
    c.save(); c.clip();
    c.globalAlpha = 0.18; c.fillStyle = '#fff'; c.beginPath(); c.ellipse((x0 + x1) / 2, y0 + (y1 - y0) * 0.3, (x1 - x0) * 0.45, (y1 - y0) * 0.08 + 0.5, 0, 0, 7); c.fill(); c.globalAlpha = 1;
    // 테두리 안쪽 빛(위) · 그림자(아래)
    c.lineWidth = 1.2; c.strokeStyle = 'rgba(255,255,255,.55)'; c.translate(0, 0.7); path(); c.stroke();
    c.strokeStyle = 'rgba(0,0,0,.45)'; c.translate(0, -1.4); path(); c.stroke(); c.translate(0, 0.7);
    c.fillStyle = 'rgba(150,70,30,.28)';
    for (let i = 0; i < 4; i++) { const p = P.pts[(i * 11) % P.pts.length]; c.beginPath(); c.arc(p[0] * 0.8 + (x0 + x1) * 0.1, p[1] * 0.6, 1.8, 0, 7); c.fill(); }
    c.restore();
    path(); c.lineWidth = o.line ?? 1.6; c.strokeStyle = '#14161a'; c.stroke();
  }
  c.strokeStyle = '#ffb703'; c.lineWidth = o.bead ?? 2.4; c.lineCap = 'round';
  for (const w of sh.welds) { c.beginPath(); w.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); }
  c.strokeStyle = '#e84a3c'; c.lineWidth = 1.4;
  for (const k of sh.cracks) { c.beginPath(); c.moveTo(k[0], k[1]); c.lineTo(k[0] + 3, k[1] + 2); c.lineTo(k[0] + 1, k[1] + 5); c.lineTo(k[0] + 4, k[1] + 7); c.stroke(); }
  c.fillStyle = '#ddd'; c.beginPath(); c.arc(2, 0, 1.4, 0, 7); c.fill(); // 볼트 자리
}
function inside(pt, poly) { let r = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi) r = !r; } return r; }

// ───────── 대장간 화면
const CW = 470, CH = 290, SC = 5, OX = 70, OY = 140;
export function openForge(root, o) {
  const T = o.T, save = o.save;
  save.forged = save.forged || []; save.scrapBag = save.scrapBag || {};
  let cur = null, tool = 'hammer', drag = null, last = null, ghost = null, fx = [], lastClang = 0, msgT = '';
  root.innerHTML = `<div class="forge">
    <div><canvas class="fcv" width="${CW}" height="${CH}"></canvas>
      <div class="frow tools">
        <button data-t="hammer" class="on">🔨 ${T('망치', 'Hammer')}</button><button data-t="stretch">🗜 ${T('집게', 'Tongs')}</button><button data-t="weld">🔥 ${T('용접', 'Weld')}</button>
        <span class="thint dim small"></span>
      </div>
      <div class="frow weldbar" hidden>${Object.entries(BLANKS).map(([k, b]) => `<button data-w="${k}">${T(...b.name)} (${save.scrapBag[k] || 0})</button>`).join('')}</div>
    </div>
    <div class="fside">
      <div class="fnew"><b>${T('새로 만들기', 'Start new')}</b> ${Object.entries(BLANKS).map(([k, b]) => `<button data-n="${k}">${T(...b.name)} <small>${T(...MATS[b.mat].name)} · ${save.scrapBag[k] || 0}</small></button>`).join('')}</div>
      <div class="fstat"></div>
      <label>${T('이름', 'Name')} <input class="fname" maxlength="10" placeholder="${T('예: 냄비 방패', 'e.g. Pot Shield')}"></label>
      <div class="frow"><button class="fsave big">💾 ${T('완성! 가방에 넣기', 'Done! To bag')}</button><button class="fdrop">🗑 ${T('버리기', 'Scrap it')}</button></div>
      <h4>${T('만든 조각', 'Forged pieces')} <small>(${T('고철 덧붙이기에서 붙여요', 'bolt on in Bolt-on tab')})</small></h4><div class="flist"></div>
    </div></div>`;
  const $ = s => root.querySelector(s);
  const cv = $('.fcv'), c = cv.getContext('2d'); cv.style.width = CW + 'px'; const dp = DP(); cv.width = CW * dp; cv.height = CH * dp; c.setTransform(dp, 0, 0, dp, 0, 0);
  const toL = e => { const r = cv.getBoundingClientRect(); const x = (e.clientX - r.left) * CW / r.width, y = (e.clientY - r.top) * CH / r.height; return [(x - OX) / SC, (y - OY) / SC]; };
  const statUI = () => {
    if (!cur) { $('.fstat').innerHTML = `<p class="dim">${T('위 「새로 만들기」에서 재료를 고르거나 아래 만든 조각을 눌러 다시 두드려요.', 'Pick a material in Start new above, or tap a piece below to rework it.')}</p>`; return; }
    const s = forgedStats(cur), maxS = Math.max(...cur.polys.flatMap(p => p.strain.map(v => v / MATS[p.mat].limit)));
    $('.fstat').innerHTML = `<div class="ev"><b>${T(...KIND_NAME[s.kind])}</b> ${s.cracked ? `<span class="warn">${T('금 감! 단단함 반', 'Cracked! Half armor')}</span>` : ''}</div>
      <div class="sb"><span>${T('길이', 'Length')}</span><i style="width:${Math.min(100, s.len / 70 * 100)}%"></i><em>${s.len}</em></div>
      <div class="sb"><span>${T('무게', 'Weight')}</span><i style="width:${Math.min(100, s.m / 3 * 100)}%;background:#ff9f1c"></i><em>${s.m}kg</em></div>
      <div class="sb"><span>${T('단단함', 'Armor')}</span><i style="width:${Math.min(100, s.arm / 10 * 100)}%;background:#7cf"></i><em>+${s.arm}</em></div>
      <div class="sb"><span>${T('사거리', 'Reach')}</span><i style="width:${Math.min(100, s.reach / 30 * 100)}%;background:#3ce07a"></i><em>+${s.reach}</em></div>
      <div class="sb"><span>${T('휨 한계', 'Bend left')}</span><i style="width:${Math.max(0, 100 - maxS * 100)}%;background:${maxS > 0.8 ? '#e84a3c' : '#c77dff'}"></i><em>${Math.max(0, Math.round(100 - maxS * 100))}%</em></div>
      <p class="dim small">${T('사거리는 아랫팔·정강이에 붙일 때. 길게 늘이면 길어지지만 얇아져 가벼움·약해짐.', 'Reach counts on forearm/shin. Stretching makes it longer but thinner (lighter, weaker).')}</p>`;
  };
  const listUI = () => {
    $('.flist').innerHTML = save.forged.length ? save.forged.map((f, i) => `<div class="fitem" data-i="${i}"><canvas width="60" height="36"></canvas><span>${f.name || T('이름 없음', 'Unnamed')}<small> ${T(...KIND_NAME[forgedStats(f).kind])} · ${forgedStats(f).m}kg</small></span></div>`).join('') : `<p class="dim">${T('아직 없어요', 'None yet')}</p>`;
    root.querySelectorAll('.fitem').forEach(el => {
      const f = save.forged[+el.dataset.i], cn = el.querySelector('canvas'), x = cn.getContext('2d'); cn.style.width = '60px'; cn.width = 120; cn.height = 72; x.setTransform(2, 0, 0, 2, 0, 0);
      const s = forgedStats(f), k = Math.min(1.2, 52 / Math.max(10, s.len), 30 / Math.max(10, s.h)); x.translate(4, 18); x.scale(k, k); drawShape(x, f, { line: 1 });
      el.onclick = () => { if (cur && !confirm(T('지금 만들던 걸 두고 이걸 고칠까요? (지금 것은 사라져요)', 'Drop the current work and edit this one?'))) return; cur = save.forged.splice(+el.dataset.i, 1)[0]; $('.fname').value = cur.name || ''; o.onSave(); statUI(); listUI(); };
    });
  };
  const say = s => { msgT = s; setTimeout(() => { if (msgT === s) msgT = ''; }, 1600); };
  const spark = (x, y, n = 8, col = '#ffd23f') => { for (let i = 0; i < n; i++) { const a = Math.random() * 7, v = 1 + Math.random() * 3; fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, l: 18, col }); } };
  const strainAdd = (P, i, v) => {
    P.strain[i] += v * (1 / MATS[P.mat].soft);
    if (P.strain[i] > MATS[P.mat].limit && !cur.cracks.some(k => Math.hypot(k[0] - P.pts[i][0], k[1] - P.pts[i][1]) < 6)) { cur.cracks.push([...P.pts[i]]); sfx.break(); say(T('쩍! 금이 갔어요', 'Crack!')); }
  };
  root.querySelectorAll('[data-n]').forEach(b => b.onclick = () => {
    const k = b.dataset.n; if (!save.scrapBag[k]) { sfx.bad(); say(T('재료가 없어요 (가게·고물상)', 'No material (shop/junkyard)')); return; }
    if (cur && !confirm(T('만들던 걸 버리고 새로 할까요?', 'Discard current work?'))) return;
    save.scrapBag[k]--; cur = newPiece(k, Date.now()); $('.fname').value = ''; sfx.clang(); o.onSave(); statUI(); refreshBtns();
  });
  const refreshBtns = () => { root.querySelectorAll('[data-n] small').forEach((s, i) => { const k = Object.keys(BLANKS)[i]; s.textContent = `${T(...MATS[BLANKS[k].mat].name)} · ${save.scrapBag[k] || 0}`; }); root.querySelectorAll('[data-w]').forEach(b => b.textContent = `${T(...BLANKS[b.dataset.w].name)} (${save.scrapBag[b.dataset.w] || 0})`); };
  const HINTS = { hammer: ['끌어서 두드리면 그쪽으로 휘어요', 'Drag across to bend that way'], stretch: ['파란 점을 잡아 당기면 늘어나요', 'Grab a blue dot and pull'], weld: ['재료 고르고 → 겹치게 놓고 → 누르면 용접', 'Pick → overlap → click to weld'] };
  const th = () => $('.thint').textContent = T(...HINTS[tool]); th();
  root.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { tool = b.dataset.t; th(); root.querySelectorAll('[data-t]').forEach(x => x.classList.toggle('on', x === b)); $('.weldbar').hidden = tool !== 'weld'; ghost = null; sfx.click(); });
  root.querySelectorAll('[data-w]').forEach(b => b.onclick = () => {
    const k = b.dataset.w; if (!cur) return say(T('먼저 조각을 시작해요', 'Start a piece first'));
    if (!save.scrapBag[k]) { sfx.bad(); return say(T('재료가 없어요', 'No material')); }
    const P = newPiece(k, 0).polys[0]; ghost = { k, P, off: [20, 10] }; say(T('끌어서 겹치게 놓고 누르면 용접', 'Drag to overlap, click to weld'));
  });
  cv.addEventListener('pointerdown', e => {
    if (!cur) return; const p = toL(e); cv.setPointerCapture(e.pointerId);
    if (tool === 'weld' && ghost) {
      const moved = ghost.P.pts.map(([x, y]) => [x + ghost.off[0], y + ghost.off[1]]);
      const touching = moved.some(q => cur.polys.some(P => inside(q, P.pts)));
      if (!touching) { sfx.bad(); return say(T('겹쳐야 붙어요', 'Must overlap to weld')); }
      const bead = moved.filter(q => cur.polys.some(P => inside(q, P.pts)));
      cur.polys.push({ mat: ghost.P.mat, pts: moved, strain: new Array(moved.length).fill(0) }); cur.welds.push(bead);
      save.scrapBag[ghost.k]--; ghost = null; sfx.weld(); sfx.clang(); for (const q of bead) spark(q[0], q[1], 3, '#fff'); o.onSave(); statUI(); refreshBtns(); return;
    }
    if (tool === 'stretch') {
      let best = null; cur.polys.forEach((P, pi) => P.pts.forEach((q, i) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < 5 && (!best || d < best.d)) best = { pi, i, d }; }));
      if (best) { drag = best; sfx.servo(); }
      return;
    }
    drag = { hammer: true }; last = p;
  });
  cv.addEventListener('pointermove', e => {
    const p = toL(e);
    if (ghost) { ghost.off = [p[0] - 10, p[1]]; return; }
    if (!drag || !cur) return;
    if (drag.hammer) {
      const dx = p[0] - last[0], dy = p[1] - last[1], dl = Math.hypot(dx, dy); if (dl < 0.3) return;
      let hit = false;
      for (const P of cur.polys) { const sf = MATS[P.mat].soft; P.pts.forEach((q, i) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < 6) { const f = (1 - d / 6) * 0.55 * sf; q[0] += dx * f; q[1] += dy * f; strainAdd(P, i, dl * f * 0.35); hit = true; } }); }
      if (hit && performance.now() - lastClang > 110) { lastClang = performance.now(); sfx.clang(); spark(p[0], p[1]); }
      last = p; statUI();
    } else {
      const P = cur.polys[drag.pi], n = P.pts.length, q = P.pts[drag.i], dx = p[0] - q[0], dy = p[1] - q[1];
      for (let k = -6; k <= 6; k++) { const i = (drag.i + k + n) % n, f = Math.cos(k / 6 * Math.PI / 2) ** 2; P.pts[i][0] += dx * f; P.pts[i][1] += dy * f; strainAdd(P, i, Math.hypot(dx, dy) * f * 0.12); }
      if (Math.random() < 0.3) sfx.screw(); statUI();
    }
  });
  cv.addEventListener('pointerup', () => { drag = null; });
  $('.fname').oninput = e => { if (cur) cur.name = e.target.value; };
  $('.fsave').onclick = () => { if (!cur) return; cur.name = $('.fname').value.trim() || T('내 고철', 'My scrap') + ' ' + (save.forged.length + 1); save.forged.push(cur); cur = null; sfx.good(); o.onSave(); statUI(); listUI(); };
  $('.fdrop').onclick = () => { if (!cur) return; if (!confirm(T('버릴까요? (재료는 안 돌아와요)', 'Scrap it? Materials are lost'))) return; cur = null; statUI(); };
  let alive = true;
  const loop = () => {
    if (!alive || !cv.isConnected) return;
    c.fillStyle = '#1d222b'; c.fillRect(0, 0, CW, CH);
    // 모루
    c.fillStyle = '#2f343c'; c.beginPath(); c.moveTo(40, 250); c.lineTo(430, 250); c.lineTo(400, 280); c.lineTo(300, 280); c.lineTo(290, 320); c.lineTo(180, 320); c.lineTo(170, 280); c.lineTo(70, 280); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.04)'; for (let x = 0; x < CW; x += SC * 10) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 245); c.stroke(); }
    c.fillStyle = 'rgba(255,255,255,.25)'; c.font = '11px sans-serif'; c.fillText(T('← 볼트 자리 (팔다리에 붙는 쪽)', '← bolt side (attaches here)'), OX - 2, OY + 120);
    c.strokeStyle = 'rgba(255,210,63,.4)'; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(OX, 20); c.lineTo(OX, 240); c.stroke(); c.setLineDash([]);
    if (cur) {
      c.save(); c.translate(OX, OY); c.scale(SC, SC);
      drawShape(c, cur, { line: 0.4, bead: 0.8 });
      // 휨 표시: 많이 휜 곳은 빨갛게 달아오름
      for (const P of cur.polys) P.pts.forEach((q, i) => { const s = P.strain[i] / MATS[P.mat].limit; if (s > 0.35) { c.fillStyle = `rgba(255,${Math.round(200 - s * 160)},60,${Math.min(0.8, s * 0.7)})`; c.beginPath(); c.arc(q[0], q[1], 0.9, 0, 7); c.fill(); } });
      if (tool === 'stretch') for (const P of cur.polys) P.pts.forEach((q, i) => { if (i % 2) return; c.fillStyle = '#7cf'; c.beginPath(); c.arc(q[0], q[1], 0.6, 0, 7); c.fill(); });
      if (ghost) { c.globalAlpha = 0.6; c.translate(ghost.off[0], ghost.off[1]); drawShape(c, { polys: [ghost.P], welds: [], cracks: [] }, { line: 0.4 }); c.globalAlpha = 1; }
      c.restore();
    } else { c.fillStyle = '#8899aa'; c.font = '16px sans-serif'; c.textAlign = 'center'; c.fillText(T('오른쪽에서 재료를 골라 시작', 'Pick a material on the right'), CW / 2, OY); c.textAlign = 'start'; }
    for (const q of fx) { q.x += q.vx * 0.3; q.y += q.vy * 0.3; q.vy += 0.08; q.l--; c.strokeStyle = q.col; c.lineWidth = 2; c.beginPath(); c.moveTo(OX + q.x * SC, OY + q.y * SC); c.lineTo(OX + (q.x - q.vx) * SC, OY + (q.y - q.vy) * SC); c.stroke(); }
    fx = fx.filter(q => q.l > 0);
    if (msgT) { c.fillStyle = '#ffd23f'; c.font = 'bold 16px sans-serif'; c.textAlign = 'center'; c.fillText(msgT, CW / 2, 28); c.textAlign = 'start'; }
    requestAnimationFrame(loop);
  };
  statUI(); listUI(); requestAnimationFrame(loop);
  return { close() { alive = false; } };
}
