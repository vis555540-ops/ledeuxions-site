// 고철 덧붙이기: 부품(바탕) 위에 철판·파이프·타이어·추·어깨판을 원하는 자리에 볼트로 붙임.
// 붙이면 단단해지거나 길어지거나 세지지만, 무게가 늘어 → 느려지고 관절이 덜 움직이고 점프가 낮아짐.

import { forgedStats, drawShape } from './forge.js';

export const SCRAP = {
  tin:      { name: ['양철판', 'Tin Sheet'], m: 0.4, arm: 1, price: 15, desc: ['가볍고 얇음. 대장간 재료로 좋음', 'Light & thin. Great for forging'] },
  plate:    { name: ['철판', 'Steel Plate'], m: 0.8, arm: 3, price: 25, desc: ['단단함 +3', 'Armor +3'] },
  pipe:     { name: ['파이프 연장', 'Pipe Extension'], m: 0.6, arm: 1, reach: 8, price: 30, desc: ['아랫팔·정강이에 붙이면 사거리 +8', 'On forearm/shin: reach +8'] },
  tire:     { name: ['타이어', 'Tire'], m: 1.4, arm: 5, price: 30, desc: ['단단함 +5, 무거움', 'Armor +5, heavy'] },
  weight:   { name: ['쇳덩이 추', 'Iron Weight'], m: 1.8, pow: 1, price: 35, desc: ['붙인 팔다리 위력·밀어내기 ↑', 'Limb hits harder & pushes more'] },
  shoulder: { name: ['어깨판', 'Shoulder Plate'], m: 1.2, arm: 6, price: 40, desc: ['단단함 +6, 팔을 높이 못 듦', 'Armor +6, arm can\'t raise high'] },
};
// 붙일 수 있는 자리 (뼈대 마디)
export const SEGS = {
  uaF: { a: 'sh', b: 'eF', limb: 'aF', w: 0.8, name: ['앞 윗팔', 'Front upper arm'] }, faF: { a: 'eF', b: 'hF', limb: 'aF', w: 1.3, name: ['앞 아랫팔', 'Front forearm'] },
  uaB: { a: 'sh', b: 'eB', limb: 'aB', w: 0.8, name: ['뒤 윗팔', 'Back upper arm'] }, faB: { a: 'eB', b: 'hB', limb: 'aB', w: 1.3, name: ['뒤 아랫팔', 'Back forearm'] },
  thF: { a: 'hip', b: 'kF', limb: 'lF', w: 0.8, name: ['앞 허벅지', 'Front thigh'] }, shF: { a: 'kF', b: 'fF', limb: 'lF', w: 1.3, name: ['앞 정강이', 'Front shin'] },
  thB: { a: 'hip', b: 'kB', limb: 'lB', w: 0.8, name: ['뒤 허벅지', 'Back thigh'] }, shB: { a: 'kB', b: 'fB', limb: 'lB', w: 1.3, name: ['뒤 정강이', 'Back shin'] },
  torso: { a: 'hip', b: 'neck', limb: 'bd', w: 1, name: ['몸통', 'Torso'] }, head: { a: 'neck', b: 'head', limb: 'hd', w: 1, name: ['머리', 'Head'] },
};
export const MAX_ATTACH = 8;
const BASE_M = { can_head: 1, traffic_head: 1.1, dome_head: 0.9, visor_head: 1.3, drum_core: 3, fridge_core: 3.4, safe_core: 4.2, boiler_core: 3.6,
  kettle_head: 1.2, mirror_head: 1, toolbox_core: 3.4, buoy_head: 1.2, washer_core: 3.5, engine_core: 4,
  cart_legs: 2, pogo_legs: 1.8, tread_legs: 3.2, rocket_legs: 2.2, talon_legs: 3, mujeok_head: 1.3, mujeok_core: 3.7, mujeok_legs: 3.1, aa_pack: 0.6, moto_batt: 0.8, car_batt: 1.4, solar_panel: 1 };
const CAP = { aa_pack: 11, moto_batt: 12, car_batt: 14, solar_panel: 13 };
// 관절 기본 범위 (각도: 0=아래, π/2=앞, π=위)
export const BASE_LIM = { sF: [-1.4, 3.1], sB: [-1.4, 3.1], eF: [-0.1, 2.7], eB: [-0.1, 2.7], hF: [-1.3, 2.5], hB: [-1.3, 2.5], kF: [-2.7, 0.15], kB: [-2.7, 0.15], lean: [-0.75, 0.95] };

// 무게·관절 범위·효과 계산
export function physics(parts, attach = [], PARTS) {
  const id = s => parts[s].id;
  let M = (BASE_M[id('head')] || 1) + (BASE_M[id('core')] || 3) + (BASE_M[id('legs')] || 2) + (BASE_M[id('batt')] || 0.8)
    + (PARTS[id('armF')].st.wt || 1) + (PARTS[id('armB')].st.wt || 1);
  const cap = CAP[id('batt')] || 12;
  const limbAdd = { aF: 0, aB: 0, lF: 0, lB: 0, bd: 0, hd: 0 }, limbW = { aF: 0, aB: 0, lF: 0, lB: 0 }, reach = { aF: 0, aB: 0, lF: 0, lB: 0 };
  let armor = 0, shoulder = { F: 0, B: 0 }, com = 0;
  const COMX = { uaF: 12, faF: 26, uaB: 6, faB: 18, thF: 8, shF: 10, thB: -8, shB: -12, torso: 0, head: 4 };
  for (const a of attach) {
    const g = SEGS[a.seg]; if (!g) continue;
    if (a.type === 'forged') {
      // 길수록 지렛대처럼 무겁게 느껴짐(휘두르기 느려짐). 사거리 = 팔끝을 넘어선 길이
      const f = forgedStats(a.shape); M += f.m; armor += f.arm; limbAdd[g.limb] += f.m * g.w * (1 + f.len / 40);
      if (reach[g.limb] != null && (a.seg.startsWith('fa') || a.seg.startsWith('sh'))) reach[g.limb] = Math.min(30, reach[g.limb] + Math.max(0, f.maxX - (1 - a.t) * 31 - 4));
      com += f.m * (COMX[a.seg] || 0); continue;
    }
    const S = SCRAP[a.type]; if (!S) continue;
    M += S.m; armor += S.arm || 0;
    limbAdd[g.limb] += S.m * g.w;
    if (S.pow && limbW[g.limb] != null) limbW[g.limb] += 1;
    if (S.reach && (a.seg.startsWith('fa') || a.seg.startsWith('sh'))) reach[g.limb] = Math.min(16, reach[g.limb] + S.reach * (0.5 + a.t * 0.5));
    if (a.type === 'shoulder') { if (a.seg === 'torso') { shoulder.F++; shoulder.B++; } else if (a.seg.endsWith('F')) shoulder.F++; else if (a.seg.endsWith('B')) shoulder.B++; }
    com += S.m * (COMX[a.seg] || 0);
  }
  const comX = com / M;
  const why = { sF: [], sB: [], hF: [], hB: [], lean: [] };
  if (shoulder.F) why.sF.push(['어깨판 무게 때문', 'shoulder plate']); if (shoulder.B) why.sB.push(['어깨판 무게 때문', 'shoulder plate']);
  if (limbAdd.aF > 0.3) why.sF.push(['앞팔에 붙인 고철 무게', 'scrap on front arm']); if (limbAdd.aB > 0.3) why.sB.push(['뒷팔에 붙인 고철 무게', 'scrap on back arm']);
  if (M > 10) { why.hF.push([`몸 전체 무게 ${M.toFixed(1)}kg`, `total weight ${M.toFixed(1)}kg`]); why.hB.push([`몸 전체 무게 ${M.toFixed(1)}kg`, `total weight ${M.toFixed(1)}kg`]); }
  if (limbAdd.lF > 0.3) why.hF.push(['앞다리에 붙인 고철', 'scrap on front leg']); if (limbAdd.lB > 0.3) why.hB.push(['뒷다리에 붙인 고철', 'scrap on back leg']);
  if (limbAdd.bd + limbAdd.hd > 0.3) why.lean.push(['몸통·머리 고철 무게', 'scrap on torso/head']);
  const over = Math.max(0, M - 10);
  const L = JSON.parse(JSON.stringify(BASE_LIM));
  L.sF[1] = Math.max(1.2, L.sF[1] - shoulder.F * 0.6 - limbAdd.aF * 0.12);
  L.sB[1] = Math.max(1.2, L.sB[1] - shoulder.B * 0.6 - limbAdd.aB * 0.12);
  L.hF[1] = Math.max(0.9, L.hF[1] - over * 0.1 - limbAdd.lF * 0.18);
  L.hB[1] = Math.max(0.9, L.hB[1] - over * 0.1 - limbAdd.lB * 0.18);
  L.hB[0] = Math.min(-0.5, L.hB[0] + limbAdd.lB * 0.1);
  L.lean = [Math.min(-0.3, L.lean[0] + limbAdd.bd * 0.1), Math.max(0.4, L.lean[1] - limbAdd.bd * 0.1 - limbAdd.hd * 0.1)];
  const mul = k => Math.max(0.55, Math.min(1.05, 1 - k * over));
  const limbFx = {};
  for (const l of ['aF', 'aB', 'lF', 'lB']) limbFx[l] = { spd: Math.min(1.45, 1 + 0.11 * limbAdd[l]), pow: Math.min(1.4, 1 + 0.09 * limbAdd[l] + 0.05 * limbW[l]), add: limbAdd[l] };
  return {
    why, M: +M.toFixed(1), cap, over: Math.max(0, M - cap), armor, limits: L, reach, limbFx, limbAdd, comX,
    jumpMul: mul(0.035), dashMul: mul(0.03), walkMul: mul(0.025) * (M > cap ? 0.9 : 1),
    noJump: M > cap + 5, meterMul: M > cap ? 0.8 : 1,
    lowVuln: comX > 3 ? 1.25 : comX < -3 ? 0.8 : 1, fwdPow: comX > 3 ? 1.08 : comX < -3 ? 0.95 : 1,
  };
}
const cl = (v, [a, b]) => Math.max(a, Math.min(b, v));
export function clampPose(p, L) {
  if (!L) return p;
  return { ...p, lean: cl(p.lean, L.lean), aF: [cl(p.aF[0], L.sF), cl(p.aF[1], L.eF)], aB: [cl(p.aB[0], L.sB), cl(p.aB[1], L.eB)], lF: [cl(p.lF[0], L.hF), cl(p.lF[1], L.kF)], lB: [cl(p.lB[0], L.hB), cl(p.lB[1], L.kB)] };
}
// 쉬운 말 요약
export function notes(ph, T) {
  const out = [];
  const pct = v => Math.round((v - 1) * 100);
  for (const [l, n] of [['aF', ['앞팔', 'Front arm']], ['aB', ['뒷팔', 'Back arm']], ['lF', ['앞발', 'Front leg']], ['lB', ['뒷발', 'Back leg']]]) {
    const f = ph.limbFx[l]; if (f.add < 0.3) continue;
    out.push(`${T(...n)}: ${T('위력', 'power')} +${pct(f.pow)}% · ${T('느려짐', 'slower')} +${pct(f.spd)}%`);
  }
  if (ph.reach.aF || ph.reach.aB) out.push(T(`팔 사거리 +${Math.round(Math.max(ph.reach.aF, ph.reach.aB))}`, `Arm reach +${Math.round(Math.max(ph.reach.aF, ph.reach.aB))}`));
  if (ph.reach.lF || ph.reach.lB) out.push(T(`발 사거리 +${Math.round(Math.max(ph.reach.lF, ph.reach.lB))}`, `Leg reach +${Math.round(Math.max(ph.reach.lF, ph.reach.lB))}`));
  if (ph.armor) out.push(T(`단단함 +${ph.armor}`, `Armor +${ph.armor}`));
  const hip = Math.max(ph.limits.hF[1], ph.limits.hB[1]);
  if (hip < 2.4) out.push(T(`다리 들기 ${Math.round(hip / 2.5 * 100)}% — 높은 차기가 낮아짐`, `Leg raise ${Math.round(hip / 2.5 * 100)}% — high kicks go lower`));
  if (Math.min(ph.limits.sF[1], ph.limits.sB[1]) < 2.7) out.push(T('어깨가 막혀 팔을 위로 못 올림 (어퍼 약해짐)', 'Shoulders blocked: weak uppercuts'));
  if (ph.noJump) out.push(T('너무 무거워 점프 못 함!', 'Too heavy to jump!'));
  else if (ph.jumpMul < 0.97) out.push(T(`점프 ${Math.round(ph.jumpMul * 100)}% · 대시 ${Math.round(ph.dashMul * 100)}%`, `Jump ${Math.round(ph.jumpMul * 100)}% · dash ${Math.round(ph.dashMul * 100)}%`));
  if (ph.over > 0) out.push(T('배터리가 버거워함: 게이지 덜 참', 'Battery strained: slower meter'));
  if (ph.lowVuln > 1) out.push(T('앞이 무거움: 앞 공격 +8%, 대신 다리 걸기에 약함', 'Front-heavy: +8% forward attacks, weak to sweeps'));
  if (ph.lowVuln < 1) out.push(T('뒤가 무거움: 다리 걸기에 강함, 앞 공격 −5%', 'Back-heavy: resists sweeps, −5% forward attacks'));
  return out;
}

// 그리기 (뼈대 좌표 j 위에)
function along(j, seg, t) { const g = SEGS[seg], A = j[g.a], B = j[g.b]; return { p: [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t], ang: Math.atan2(B[1] - A[1], B[0] - A[0]), A, B }; }
export function drawAttach(ctx, j, attach, which) {
  if (!attach || !attach.length) return;
  for (const a of attach) {
    const g = SEGS[a.seg]; if (!g) continue;
    const side = a.seg === 'torso' || a.seg === 'head' ? 'C' : a.seg.slice(-1);
    if (which !== side) continue;
    const { p, ang, B } = along(j, a.seg, a.t), dark = side === 'B';
    ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(ang);
    if (a.type === 'forged') { if (j.f < 0) ctx.scale(1, -1); drawShape(ctx, a.shape, { dark, line: 1.2, bead: 1.6 }); ctx.restore(); continue; }
    ctx.lineWidth = 2; ctx.strokeStyle = '#14161a';
    switch (a.type) {
      case 'plate': ctx.fillStyle = dark ? '#5d666c' : '#8d989e'; ctx.fillRect(-8, -9, 16, 18); ctx.strokeRect(-8, -9, 16, 18); ctx.fillStyle = '#ddd'; for (const [x, y] of [[-5, -6], [5, -6], [-5, 6], [5, 6]]) { ctx.beginPath(); ctx.arc(x, y, 1.4, 0, 7); ctx.fill(); } break;
      case 'tin': ctx.fillStyle = dark ? '#8f979c' : '#d3dade'; ctx.fillRect(-7, -8, 14, 16); ctx.strokeRect(-7, -8, 14, 16); ctx.lineWidth = 1; ctx.strokeStyle = dark ? '#5d666c' : '#8f9aa1'; for (const y of [-3, 2]) { ctx.beginPath(); ctx.moveTo(-6, y); ctx.lineTo(6, y); ctx.stroke(); } break; // 12/2 붙인 양철판도 안 그려지던 것
      case 'pipe': ctx.fillStyle = dark ? '#6b4f2a' : '#a8743a'; ctx.fillRect(-2, -4, 22, 8); ctx.strokeRect(-2, -4, 22, 8); ctx.fillStyle = '#c9a227'; ctx.fillRect(14, -5, 4, 10); break;
      case 'tire': ctx.strokeStyle = '#14161a'; ctx.lineWidth = 7; ctx.beginPath(); ctx.ellipse(0, 0, 6, 12, 0, 0, 7); ctx.stroke(); ctx.strokeStyle = dark ? '#2a2a2a' : '#3a3a3a'; ctx.lineWidth = 4; ctx.stroke(); break;
      case 'weight': ctx.fillStyle = dark ? '#262a2d' : '#3b4248'; ctx.beginPath(); ctx.roundRect(-8, -8, 16, 16, 3); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#9aa3a8'; ctx.font = 'bold 7px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('kg', 0, 3); break;
      case 'shoulder': ctx.fillStyle = dark ? '#6b5a3a' : '#a08a5a'; ctx.beginPath(); ctx.arc(0, 0, 14, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#ddd'; ctx.beginPath(); ctx.arc(-7, -5, 1.5, 0, 7); ctx.arc(7, -5, 1.5, 0, 7); ctx.fill(); break;
    }
    ctx.restore();
  }
}
export function nearestSeg(j, x, y) {
  let best = null;
  for (const [k, g] of Object.entries(SEGS)) {
    const A = j[g.a], B = j[g.b], dx = B[0] - A[0], dy = B[1] - A[1], L2 = dx * dx + dy * dy || 1;
    const t = Math.max(0.1, Math.min(0.9, ((x - A[0]) * dx + (y - A[1]) * dy) / L2));
    const px = A[0] + dx * t, py = A[1] + dy * t, d = Math.hypot(px - x, py - y);
    if (!best || d < best.d) best = { seg: k, t: +t.toFixed(2), d };
  }
  return best;
}
export function attachPos(j, a) { return along(j, a.seg, a.t).p; }
