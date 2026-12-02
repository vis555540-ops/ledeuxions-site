// 차고 「고철 덧붙이기」 화면: 고철 조각을 끌어다 로봇 마디에 볼트로 붙임
import { fk, IDLE, CROUCH, P, drawRobot } from './rig.js';
import { SCRAP, SEGS, MAX_ATTACH, physics, clampPose, notes, drawAttach, nearestSeg, attachPos } from './scrap.js';
import { PARTS } from './data.js';
import { NORMALS } from './moves.js';
import { sfx } from './audio.js';
import { GFX } from './gfx.js';
// 보이는 크기 × 기기 비율(1920·폰 3배 화면에서 흐릿·계단 안 지게). 그래픽 설정 상한(1.25)과 따로 — 작은 캔버스라 가벼움
const DP = () => Math.max(1, Math.min(3, Math.round(Math.min(innerWidth / 960, innerHeight / 540) * (devicePixelRatio || 1) * 4) / 4));
import { forgedStats, drawShape, KIND_NAME } from './forge.js';

const CW = 470, CH = 370, S = 1.6, OX = 210, OY = 350;
const POSES = {
  stand: [['서기', 'Stand'], IDLE], kick: [['높이 차기', 'High kick'], NORMALS.HK.keys[1].p], upper: [['어퍼', 'Uppercut'], NORMALS.cHP.keys[1].p],
  punch: [['뻗기', 'Straight'], NORMALS.HP.keys[1].p], crouch: [['앉기', 'Crouch'], CROUCH],
};
// 관절별 짐 (그 관절 아래에 붙은 무게)
const LOAD = { sh: ['uaF', 'faF', 'uaB', 'faB'], eF: ['faF'], eB: ['faB'], hip: ['thF', 'shF', 'thB', 'shB', 'torso'], kF: ['shF'], kB: ['shB'] };

export function openAttach(root, o) {
  const T = o.T, save = o.save;
  save.attach = save.attach || []; save.scrapBag = save.scrapBag || {};
  let pose = 'stand', drag = null, hover = null, ghost = null;
  root.innerHTML = `<div class="attach">
    <div><canvas class="acv" width="${CW}" height="${CH}"></canvas>
      <div class="arow">${Object.entries(POSES).map(([k, [n]]) => `<button data-p="${k}" class="${k === pose ? 'on' : ''}">${T(...n)}</button>`).join('')}</div></div>
    <div class="aside">
      <div class="wbar"><span>${T('무게', 'Weight')}</span><div><i></i><b class="capline"></b></div><em></em></div>
      <h4>${T('고철 가방', 'Scrap bag')} <small>(${T('끌어서 로봇에 붙이기', 'drag onto the robot')})</small></h4>
      <div class="bag"></div>
      <h4>${T('지금 몸 상태', 'How it handles')}</h4><ul class="notes"></ul>
      <p class="dim small">${T('붙인 고철을 누르면 떼어서 가방으로. 가게에서 더 살 수 있어요. 기술 공방의 관절 범위도 같이 바뀌어요.', 'Tap an attached piece to remove it. Buy more at the shop. Joint ranges in the Move Workshop change too.')}</p>
    </div></div>`;
  const $ = s => root.querySelector(s);
  const cv = $('.acv'), c = cv.getContext('2d'); cv.style.width = CW + 'px'; const dp = DP(); cv.width = CW * dp; cv.height = CH * dp; c.setTransform(dp, 0, 0, dp, 0, 0); c.imageSmoothingQuality = 'high';
  const ph = () => physics(o.parts(), save.attach, PARTS);
  const bagUI = () => {
    save.forged = save.forged || [];
    $('.bag').innerHTML = save.forged.map((f, i) => { const s = forgedStats(f); return `<div class="bitem forged" data-k="f:${i}"><canvas width="44" height="44" data-fg="${i}"></canvas><div><b>🔨 ${f.name}</b><small>${T(...KIND_NAME[s.kind])} · ${s.m}kg · ${T('단단', 'arm')}+${s.arm}${s.reach ? ` · ${T('사거리', 'reach')}+${s.reach}` : ''}</small></div></div>`; }).join('') + Object.entries(SCRAP).map(([k, s]) => `<div class="bitem ${save.scrapBag[k] ? '' : 'none'}" data-k="${k}"><canvas width="44" height="44" data-ic="${k}"></canvas><div><b>${T(...s.name)} ×${save.scrapBag[k] || 0}</b><small>${T(...s.desc)} · ${s.m}kg</small></div></div>`).join('');
    root.querySelectorAll('canvas[data-fg]').forEach(cn => { const x = cn.getContext('2d'); cn.style.width = '44px'; cn.width = cn.height = 88; x.setTransform(2, 0, 0, 2, 0, 0); const f = save.forged[+cn.dataset.fg], s = forgedStats(f), k = Math.min(1, 38 / Math.max(10, s.len), 36 / Math.max(10, s.h)); x.translate(3, 22); x.scale(k, k); drawShape(x, f, { line: 1 }); });
    root.querySelectorAll('canvas[data-ic]').forEach(cn => { const x = cn.getContext('2d'); cn.style.width = '44px'; cn.width = cn.height = 88; x.setTransform(2, 0, 0, 2, 0, 0); icon(x, cn.dataset.ic, 22, 22); });
    root.querySelectorAll('.bitem').forEach(el => el.addEventListener('pointerdown', e => {
      const k = el.dataset.k; if (!k.startsWith('f:') && !save.scrapBag[k]) { sfx.bad(); return; }
      if (save.attach.length >= MAX_ATTACH) { sfx.bad(); msg(T(`최대 ${MAX_ATTACH}개까지`, `Max ${MAX_ATTACH}`)); return; }
      e.preventDefault(); drag = k; ghost = null; sfx.click();
    }));
  };
  const msg = s => { const n = $('.notes'); n.innerHTML = `<li class="warn">${s}</li>` + n.innerHTML; };
  const infoUI = () => {
    const p = ph(), r = Math.min(1.3, p.M / p.cap);
    $('.wbar i').style.width = (r / 1.3 * 100) + '%'; $('.wbar i').style.background = p.M > p.cap ? '#e84a3c' : p.M > p.cap * 0.85 ? '#ff9f1c' : '#3ce07a';
    $('.wbar .capline').style.left = (1 / 1.3 * 100) + '%';
    $('.wbar em').textContent = `${p.M} / ${p.cap}kg`;
    const ns = notes(p, T);
    $('.notes').innerHTML = (ns.length ? ns : [T('가벼운 고철 몸. 빠르고 잘 뛰어요.', 'Light scrap body. Quick and bouncy.')]).map(s => `<li>${s}</li>`).join('');
  };
  root.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { pose = b.dataset.p; root.querySelectorAll('[data-p]').forEach(x => x.classList.toggle('on', x === b)); sfx.click(); });
  const toCv = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * CW / r.width, (e.clientY - r.top) * CH / r.height, e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom]; };
  const joints = () => fk(clampPose(POSES[pose][1], ph().limits), OX, OY, 1, S);
  const mv = e => { const [x, y, inside] = toCv(e); ghost = inside ? [x, y] : null; if (!drag) { const j = joints(); hover = save.attach.findIndex(a => { const q = attachPos(j, a); return Math.hypot(q[0] - x, q[1] - y) < 14; }); } };
  const up = e => {
    if (!drag) return;
    const [x, y, inside] = toCv(e);
    if (inside) {
      const n = nearestSeg(joints(), x, y);
      if (n && n.d < 45) { if (drag.startsWith('f:')) { const f = save.forged.splice(+drag.slice(2), 1)[0]; save.attach.push({ type: 'forged', shape: f, seg: n.seg, t: n.t }); } else { save.attach.push({ type: drag, seg: n.seg, t: n.t }); save.scrapBag[drag]--; } sfx.clang(); o.onSave(); bagUI(); infoUI(); }
      else sfx.bad();
    }
    drag = null; ghost = null;
  };
  addEventListener('pointermove', mv); addEventListener('pointerup', up);
  cv.addEventListener('pointerdown', e => {
    const [x, y] = toCv(e), j = joints();
    const i = save.attach.findIndex(a => { const q = attachPos(j, a); return Math.hypot(q[0] - x, q[1] - y) < 14; });
    if (i >= 0) { const a = save.attach.splice(i, 1)[0]; if (a.type === 'forged') save.forged.push(a.shape); else save.scrapBag[a.type] = (save.scrapBag[a.type] || 0) + 1; sfx.screw(); sfx.pop(); o.onSave(); bagUI(); infoUI(); }
  });
  let alive = true;
  let fr = 0;
  const loop = now => {
    if (!alive || !cv.isConnected) { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); return; }
    if (GFX.level !== 'high' && (fr++ & 1)) { requestAnimationFrame(loop); return; }
    const p = ph();
    c.clearRect(0, 0, CW, CH);
    const g = c.createRadialGradient(OX, OY - 140, 20, OX, OY - 140, 260); g.addColorStop(0, '#3a3350'); g.addColorStop(1, '#1d222b'); c.fillStyle = g; c.fillRect(0, 0, CW, CH);
    c.fillStyle = '#2a2f3a'; c.fillRect(0, OY, CW, CH - OY);
    const base = POSES[pose][1], cp = clampPose(base, p.limits), j = fk(cp, OX, OY, 1, S);
    // 막힌 자세 유령 (원래 하려던 자세)
    if (JSON.stringify(base) !== JSON.stringify(cp)) { c.save(); c.globalAlpha = 0.18; c.translate(OX, OY); c.scale(S, S); c.translate(-OX, -OY); drawRobot(c, fk(base, OX, OY, 1, 1), o.parts(), { t: 0 }); c.restore(); }
    c.save(); c.translate(OX, OY); c.scale(S, S); c.translate(-OX, -OY);
    drawRobot(c, fk(cp, OX, OY, 1, 1), o.parts(), { t: now, attach: save.attach, shadowY: OY });
    c.restore();
    // 관절 짐 표시
    for (const [jn, segs] of Object.entries(LOAD)) {
      const m = save.attach.filter(a => segs.includes(a.seg)).reduce((s, a) => s + (a.type === 'forged' ? forgedStats(a.shape).m : SCRAP[a.type].m) * SEGS[a.seg].w, 0);
      const col = m < 0.6 ? '#3ce07a' : m < 1.8 ? '#ffd23f' : '#e84a3c', q = j[jn];
      c.beginPath(); c.arc(q[0], q[1], 6 + Math.min(8, m * 2.5), 0, 7); c.fillStyle = col + '55'; c.fill(); c.strokeStyle = col; c.lineWidth = 2; c.stroke();
    }
    if (hover >= 0 && save.attach[hover]) { const q = attachPos(j, save.attach[hover]); c.strokeStyle = '#ff6b6b'; c.lineWidth = 2; c.beginPath(); c.arc(q[0], q[1], 16, 0, 7); c.stroke(); c.fillStyle = '#ff6b6b'; c.font = '13px sans-serif'; c.fillText(T('떼기', 'remove'), q[0] + 18, q[1] + 4); }
    if (drag && ghost) {
      const n = nearestSeg(j, ghost[0], ghost[1]);
      if (n && n.d < 45) { const A = j[SEGS[n.seg].a], B = j[SEGS[n.seg].b]; c.strokeStyle = '#ffd23f'; c.lineWidth = 6; c.globalAlpha = 0.5; c.beginPath(); c.moveTo(A[0], A[1]); c.lineTo(B[0], B[1]); c.stroke(); c.globalAlpha = 1; c.fillStyle = '#ffd23f'; c.font = 'bold 14px sans-serif'; c.fillText(T(...SEGS[n.seg].name), ghost[0] + 16, ghost[1] - 10); }
      if (drag.startsWith('f:')) { c.save(); c.translate(ghost[0], ghost[1]); c.scale(S, S); drawShape(c, save.forged[+drag.slice(2)], { line: 1 }); c.restore(); } else icon(c, drag, ghost[0], ghost[1]);
    }
    c.fillStyle = '#fff'; c.font = '14px sans-serif'; c.textAlign = 'left'; c.fillText(T(`붙인 고철 ${save.attach.length}/${MAX_ATTACH}`, `Attached ${save.attach.length}/${MAX_ATTACH}`), 12, 22); c.textAlign = 'start';
    requestAnimationFrame(loop);
  };
  bagUI(); infoUI(); requestAnimationFrame(loop);
  return { close() { alive = false; } };
}
function icon(c, k, x, y) {
  c.save(); c.translate(x, y);
  c.lineWidth = 2; c.strokeStyle = '#14161a';
  switch (k) {
    case 'plate': c.fillStyle = '#8d989e'; c.fillRect(-9, -11, 18, 22); c.strokeRect(-9, -11, 18, 22); break;
    case 'tin': c.fillStyle = '#d3dade'; c.beginPath(); c.moveTo(-11, -8); c.lineTo(9, -11); c.lineTo(11, 8); c.lineTo(-9, 11); c.closePath(); c.fill(); c.stroke(); c.lineWidth = 1; c.strokeStyle = '#8f9aa1'; for (const d of [-5, 0, 5]) { c.beginPath(); c.moveTo(-9 + d * 0.2, d - 1); c.lineTo(9 + d * 0.2, d - 3); c.stroke(); } break; // 12/2 양철판 아이콘(빠져 있어 빈칸이던 것): 얇은 은빛 판 + 주름 줄
    case 'pipe': c.fillStyle = '#a8743a'; c.fillRect(-14, -4, 28, 8); c.strokeRect(-14, -4, 28, 8); break;
    case 'tire': c.lineWidth = 7; c.beginPath(); c.arc(0, 0, 11, 0, 7); c.stroke(); c.strokeStyle = '#3a3a3a'; c.lineWidth = 4; c.stroke(); break;
    case 'weight': c.fillStyle = '#3b4248'; c.beginPath(); c.roundRect(-10, -10, 20, 20, 3); c.fill(); c.stroke(); c.fillStyle = '#ccc'; c.font = 'bold 9px sans-serif'; c.textAlign = 'center'; c.fillText('kg', 0, 4); break;
    case 'shoulder': c.fillStyle = '#a08a5a'; c.beginPath(); c.arc(0, 6, 15, Math.PI, 0); c.closePath(); c.fill(); c.stroke(); break;
  }
  c.restore();
}
