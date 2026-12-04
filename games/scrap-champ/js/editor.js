// 기술 공방 v2: 관절을 잡아 자세(키프레임)를 만들고 → 시간·맞는 순간 → 값 자동 계산 → 키에 넣기.
// 관절은 붙인 고철 무게 때문에 움직일 수 있는 범위가 줄어듦 (부채꼴: 초록=가능, 빨강=무게로 막힘)
import { fk, IDLE, CROUCH, JUMP, P, drawRobot } from './rig.js';
import { balance, timeline, poseAt, travelAt, NORMALS, STEP_MAX } from './moves.js';
import { calcStats } from './fight.js';
import { BASE_LIM, clampPose } from './scrap.js';
import { sfx } from './audio.js';
import { GFX } from './gfx.js';
const DP = () => Math.max(1, Math.min(2, GFX.cap));

const CW = 560, CH = 400, S = 1.9, OX = 210, OY = 370;
const LIMBS = { aF: ['앞팔', 'Front arm'], aB: ['뒷팔', 'Back arm'], lF: ['앞발', 'Front leg'], lB: ['뒷발', 'Back leg'] };
export const SLOTS_C = {
  eL_n: ['L (팔필살 키)', 'L (arm SP key)'], eL_f: ['→+L', '→+L'], eL_d: ['↓+L', '↓+L'],
  eK_n: ['; (발필살 키)', '; (leg SP key)'], eK_f: ['→+;', '→+;'], eK_d: ['↓+;', '↓+;'],
  '22P': ['↓↓+손', '↓↓+P'], '22K': ['↓↓+발', '↓↓+K'],
  LP: ['약손 자리', 'Replace LP'], HP: ['강손 자리', 'Replace HP'], LK: ['약발 자리', 'Replace LK'], HK: ['강발 자리', 'Replace HK'],
};
export const MAX_CUSTOM = 8;
// 자세 모음 (눌러서 지금 자세에 넣기)
export const POSE_LIB = [
  [['기본', 'Idle'], IDLE], [['가드', 'Guard'], P({ lean: 0.02, aF: [0.75, 2.1], aB: [0.55, 2.3], dx: -2 })],
  [['뒤로 젖히기', 'Wind-up'], P({ lean: -0.3, aF: [0.2, 2.2], aB: [-0.6, 1.6], dx: -6 })],
  [['앞팔 뻗기', 'Jab out'], NORMALS.LP.keys[1].p], [['뒷팔 뻗기', 'Straight out'], NORMALS.HP.keys[1].p],
  [['훅 준비', 'Hook load'], P({ lean: -0.15, aB: [1.0, 2.4], dx: -4 })], [['훅 끝', 'Hook finish'], P({ lean: 0.45, aB: [1.5, 0.9], dx: 10 })],
  [['어퍼', 'Uppercut'], NORMALS.cHP.keys[1].p], [['내려찍기 준비', 'Overhead load'], P({ lean: -0.35, aF: [2.9, 0.4], aB: [3.0, 0.3] })],
  [['내려찍기', 'Hammer down'], P({ lean: 0.55, aF: [1.2, 0.2], aB: [1.3, 0.2], dx: 12 })],
  [['무릎 올리기', 'Knee up'], P({ lF: [1.6, -2.2], lean: -0.1 })], [['앞차기', 'Front kick'], NORMALS.LK.keys[1].p],
  [['높이 차기', 'High kick'], NORMALS.HK.keys[1].p], [['웅크리기', 'Crouch'], CROUCH], [['쓸기', 'Sweep'], NORMALS.cHK.keys[1].p],
  [['몸통박치기', 'Body slam'], P({ lean: 0.6, dx: 18, aF: [1.3, 0.3], aB: [1.2, 0.4] })], [['점프 자세', 'Jump tuck'], JUMP],
];
const clone = o => JSON.parse(JSON.stringify(o));
function template() {
  return { name: '', limb: 'aB', ai: 1, slot: 'eL_n', keys: [{ p: P({ aB: [0.1, 2.4], lean: -0.1 }), t: 7 }, { p: P({ aB: [1.65, 0.05], lean: 0.4, dx: 10 }), t: 4 }, { p: P({ aB: [1.2, 0.6], lean: 0.25, dx: 6 }), t: 5 }] };
}
// 각도(0=아래) → 캔버스 각
const CA = a => Math.PI / 2 - a;

export function openEditor(root, o) {
  const T = o.T, save = o.save;
  let def = clone(template()), sel = 1, drag = null, playing = false, pf = 0, test = null, editIdx = -1, clip = null, hist = [], replay = null;
  root.innerHTML = `
  <div class="editor">
    <div class="ecol">
      <canvas class="ecv" width="${CW}" height="${CH}"></canvas>
      <div class="ekeys"></div>
      <div class="erow">
        <button class="eadd">＋ ${T('자세 추가', 'Add pose')}</button><button class="edel">－ ${T('빼기', 'Remove')}</button>
        <button class="ecopy">📋 ${T('복사', 'Copy')}</button><button class="epaste">📌 ${T('붙여넣기', 'Paste')}</button>
        <button class="emirror">⇄ ${T('앞뒤 바꾸기', 'Mirror')}</button><button class="eundo">↶ ${T('되돌리기', 'Undo')}</button>
      </div>
    </div>
    <div class="ecol side">
      <label>${T('기술 이름', 'Move name')} <input class="ename" maxlength="12" placeholder="${T('예: 깡통 훅', 'e.g. Tin Hook')}"></label>
      <label>${T('때리는 부위', 'Striking limb')} <select class="elimb">${Object.entries(LIMBS).map(([k, v]) => `<option value="${k}">${T(...v)}</option>`).join('')}</select></label>
      <label>${T('누르는 키', 'Input')} <select class="eslot">${Object.entries(SLOTS_C).map(([k, v]) => `<option value="${k}">${T(...v)}</option>`).join('')}</select></label>
      <div class="estat"></div>
      <div class="elib"><b>${T('자세 모음', 'Pose library')}</b> ${POSE_LIB.map(([n], i) => `<button data-lib="${i}">${T(...n)}</button>`).join('')}</div>

      <div class="erow"><button class="eplay">▶ ${T('재생', 'Play')}</button><button class="etest">🥊 ${T('허수아비 시험', 'Test')}</button><button class="ereplay" disabled>🎞 ${T('느린 다시보기', 'Slow replay')}</button></div>
      <button class="esave big">💾 ${T('기술 저장', 'Save move')}</button>
      <div class="emine"></div>
      <p class="ehelp">${T('동그라미(팔꿈치·주먹·무릎·발·머리)를 끌어 자세를 잡아요. 관절 옆 부채꼴: 초록=움직일 수 있음, 빨강=붙인 고철이 무거워 막힘. 크게 휘두를수록 세지만 느려요.', 'Drag the circles to pose. Fans: green = reachable, red = blocked by attached scrap weight. Bigger swings hit harder but slower.')}</p>
      <p class="ehelp">${T('👣 앞으로: 자세마다 0~3칸. 그 자세로 가면서 앞으로 나가요(원·투·쓰리마다 한 걸음씩). 다리 걷는 힘만큼만 나가고, 많이 나갈수록 그 자세가 느려지고 빈틈이 커져요.', '👣 Step: 0–3 per pose. The robot steps forward while moving into that pose (one step per punch for a 1-2-3). Total distance is capped by your legs\' walk speed; more steps = slower pose and more recovery.')}</p>
    </div>
  </div>`;
  const $ = s => root.querySelector(s);
  const cv = $('.ecv'), c = cv.getContext('2d'); const dp = DP(); cv.width = CW * dp; cv.height = CH * dp; c.setTransform(dp, 0, 0, dp, 0, 0); c.imageSmoothingQuality = 'high';
  const st = () => calcStats(o.parts(), o.attach ? o.attach() : []);
  const lim = () => st().limits;
  const limbStats = () => { const S0 = st(), s = S0[def.limb]; return { wt: s.wt, pow: s.rawPow, spd: s.spd, walk: S0.walk }; };
  const mv = () => balance(def, limbStats());
  const push = () => { hist.push(clone(def)); if (hist.length > 40) hist.shift(); };
  const handles = p => { const j = fk(p, OX, OY, 1, S); return [['head', j.head], ['eF', j.eF], ['hF', j.hF], ['eB', j.eB], ['hB', j.hB], ['kF', j.kF], ['fF', j.fF], ['kB', j.kB], ['fB', j.fB]].map(([k, pt]) => ({ k, pt, j })); };
  const ang = (from, to) => Math.atan2(to[0] - from[0], to[1] - from[1]);
  const JOINT = { eF: ['aF', 0, 'sh', 'sF'], hF: ['aF', 1, 'eF', 'eF'], eB: ['aB', 0, 'sh', 'sB'], hB: ['aB', 1, 'eB', 'eB'], kF: ['lF', 0, 'hip', 'hF'], fF: ['lF', 1, 'kF', 'kF'], kB: ['lB', 0, 'hip', 'hB'], fB: ['lB', 1, 'kB', 'kB'] };
  const applyDrag = (k, m) => {
    const p = def.keys[sel].p, j = fk(p, OX, OY, 1, S), L = lim();
    if (k === 'head') { p.lean = Math.max(L.lean[0], Math.min(L.lean[1], Math.atan2(m[0] - j.hip[0], -(m[1] - j.hip[1])))); return; }
    const [limb, idx, from, lk] = JOINT[k], a = ang(j[from], m), [lo, hi] = L[lk];
    if (idx === 0) { let v = a; if (v < -Math.PI / 2 - 1.2) v += 2 * Math.PI; p[limb][0] = Math.max(lo, Math.min(hi, v)); }
    else { let r = a - p[limb][0]; while (r > Math.PI) r -= 2 * Math.PI; while (r < -Math.PI) r += 2 * Math.PI; p[limb][1] = Math.max(lo, Math.min(hi, r)); }
  };
  const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * CW / r.width, (e.clientY - r.top) * CH / r.height]; };
  cv.addEventListener('pointerdown', e => {
    if (playing || test) return; const m = pos(e);
    const h = handles(def.keys[sel].p).find(h => Math.hypot(h.pt[0] - m[0], h.pt[1] - m[1]) < 16);
    if (h) { push(); drag = h.k; cv.setPointerCapture(e.pointerId); sfx.servo(); }
  });
  let hoverPt = null;
  cv.addEventListener('pointermove', e => { hoverPt = pos(e); if (drag) { applyDrag(drag, pos(e)); refresh(false); } });
  cv.addEventListener('pointerleave', () => hoverPt = null);
  cv.addEventListener('pointerup', () => { if (drag) { drag = null; keysUI(); } });
  const kd = e => { if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ' && root.isConnected) { e.preventDefault(); undo(); } };
  addEventListener('keydown', kd);
  const undo = () => { if (!hist.length) return; def = hist.pop(); sel = Math.min(sel, def.keys.length - 1); syncForm(); refresh(); sfx.click(); };

  const keysUI = () => {
    $('.ekeys').innerHTML = def.keys.map((k, i) => `
      <div class="ekey ${i === sel ? 'sel' : ''} ${i === def.ai ? 'hit' : ''}" data-i="${i}">
        <b>${i + 1}</b><canvas width="70" height="70"></canvas>
        <label>${T('시간', 'Time')} <input type="range" min="2" max="20" value="${k.t}" data-t="${i}"><span>${k.t}f</span></label>
        <label class="steplab" title="${T('이 자세로 가면서 앞으로 나가기', 'Step forward while moving into this pose')}">👣 ${T('앞으로', 'Step')} <select data-s="${i}">${[...Array(STEP_MAX + 1)].map((_, n) => `<option value="${n}" ${(k.step || 0) === n ? 'selected' : ''}>${n ? n + T('칸', '') : '—'}</option>`).join('')}</select></label>
        <label class="hitlab"><input type="radio" name="ai" ${i === def.ai ? 'checked' : ''} data-a="${i}"> ${T('맞는 순간', 'Hit')}</label>
      </div>`).join('');
    root.querySelectorAll('.ekey').forEach(el => {
      const i = +el.dataset.i;
      el.onclick = e => { if (e.target.tagName === 'INPUT') return; sel = i; sfx.click(); refresh(); };
      const mc = el.querySelector('canvas'); mc.style.width = '70px'; mc.style.height = '70px'; mc.width = mc.height = 140; const mini = mc.getContext('2d'); mini.setTransform(2, 0, 0, 2, 0, 0);
      mini.save(); mini.translate(35, 66); mini.scale(0.33, 0.33); mini.translate(-35, -66);
      drawRobot(mini, fk(def.keys[i].p, 35, 66, 1, 1), o.parts(), { t: 0, attach: o.attach && o.attach() }); mini.restore();
    });
    root.querySelectorAll('[data-t]').forEach(r => { r.onpointerdown = push; r.oninput = () => { def.keys[+r.dataset.t].t = +r.value; refresh(false); r.nextElementSibling.textContent = r.value + 'f'; }; });
    root.querySelectorAll('[data-a]').forEach(r => r.onchange = () => { push(); def.ai = +r.dataset.a; refresh(); });
    root.querySelectorAll('[data-s]').forEach(r => { r.onpointerdown = e => e.stopPropagation(); r.onclick = e => e.stopPropagation(); r.onchange = () => { push(); const k = def.keys[+r.dataset.s], n = +r.value; if (n) k.step = n; else delete k.step; sfx.click(); refresh(false); }; });
  };
  const statUI = () => {
    const m = mv(), i = m.info, pw = st()[def.limb].pow, dmg = +(i.dmg * pw).toFixed(1);
    const bar = (v, max, col) => `<i style="width:${Math.min(100, v / max * 100)}%;background:${col}"></i>`;
    const grade = Math.max(0, Math.min(5, Math.round((dmg / Math.max(4, i.startup)) * 4 + (i.adv >= 0 ? 1 : 0) + (m.cancel ? 0.5 : 0))));
    const verdict = i.startup <= 6 ? T('빠른 견제기', 'Fast poke') : dmg >= 12 ? T('묵직한 한 방', 'Heavy hitter') : T('균형형', 'Balanced');
    $('.estat').innerHTML = `
      <div class="ev"><b>${verdict}</b> <span class="stars">${'★'.repeat(grade)}${'☆'.repeat(5 - grade)}</span> ${i.clamped ? `<span class="warn">${T('⚠ 무거워서 시간이 늘어남', '⚠ Heavy: time extended')}</span>` : ''}</div>
      <div class="sb"><span>${T('위력', 'Damage')}</span>${bar(dmg, 16, '#ffd23f')}<em>${dmg}</em></div>
      <div class="sb"><span>${T('발동', 'Startup')}</span>${bar(i.startup, 30, '#7cf')}<em>${i.startup}f</em></div>
      <div class="sb"><span>${T('빈틈', 'Recovery')}</span>${bar(i.recovery, 40, '#ff6b6b')}<em>${i.recovery}f</em></div>
      <div class="sb"><span>${T('사거리', 'Reach')}</span>${bar(i.reach, 120, '#3ce07a')}<em>${i.reach}</em></div>
      ${i.want ? `<div class="sb"><span>${T('앞으로', 'Step')}</span>${bar(i.travel, 120, '#c77dff')}<em>${i.travel}</em></div><div class="ev small">👣 ${T(`나가는 거리 ${i.travel} (다리 힘 최대 ${i.cap})`, `Moves ${i.travel} (leg limit ${i.cap})`)}${i.capped ? ' · <span class="warn">' + T('다리가 못 따라가서 줄었어요', 'Legs cap the distance') + '</span>' : ''} · ${T('빈틈 늘어남', 'more recovery')}</div>` : ''}
      <div class="ev small">${T('높이', 'Height')}: ${i.lvl === 'low' ? T('아래(앉아 막아야 함)', 'Low') : T('중단', 'Mid')} · ${T('맞히면', 'On hit')} ${i.adv >= 0 ? '+' : ''}${i.adv}f · ${m.cancel ? T('필살 캔슬 가능', 'Special-cancelable') : T('캔슬 불가', 'No cancel')}</div>`;
  };
  const mineUI = () => {
    const list = save.custom || [];
    $('.emine').innerHTML = `<h4>${T('내 기술', 'My moves')} (${list.length}/${MAX_CUSTOM})</h4>` + (list.length ? list.map((d, i) => `<div class="mrow ${i === editIdx ? 'on' : ''}"><span><b>${d.name || T('이름 없음', 'Unnamed')}</b> — ${T(...(SLOTS_C[d.slot] || ['?', '?']))}</span><button data-e="${i}">${T('고치기', 'Edit')}</button><button data-x="${i}">✕</button></div>`).join('') : `<p class="dim">${T('아직 없어요', 'None yet')}</p>`) + `<button class="enew">＋ ${T('새 기술', 'New move')}</button>`;
    root.querySelectorAll('[data-e]').forEach(b => b.onclick = () => { editIdx = +b.dataset.e; def = clone(save.custom[editIdx]); sel = def.ai; hist = []; syncForm(); refresh(); mineUI(); });
    root.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { save.custom.splice(+b.dataset.x, 1); editIdx = -1; o.onSave(); mineUI(); });
    $('.enew').onclick = () => { editIdx = -1; def = clone(template()); sel = 1; hist = []; syncForm(); refresh(); mineUI(); };
  };
  const syncForm = () => { $('.ename').value = def.name || ''; $('.elimb').value = def.limb; $('.eslot').value = def.slot; };
  const refresh = (full = true) => { if (full) keysUI(); statUI(); };
  $('.ename').oninput = e => def.name = e.target.value;
  $('.elimb').onchange = e => { push(); def.limb = e.target.value; refresh(); };
  $('.eslot').onchange = e => def.slot = e.target.value;
  $('.eadd').onclick = () => { if (def.keys.length >= 6) return; push(); def.keys.splice(sel + 1, 0, clone(def.keys[sel])); sel++; if (def.ai >= sel) def.ai++; sfx.click(); refresh(); };
  $('.edel').onclick = () => { if (def.keys.length <= 2) return; push(); def.keys.splice(sel, 1); if (def.ai >= def.keys.length) def.ai = def.keys.length - 1; else if (def.ai > sel) def.ai--; sel = Math.max(0, sel - 1); sfx.click(); refresh(); };
  $('.ecopy').onclick = () => { clip = clone(def.keys[sel].p); sfx.click(); };
  $('.epaste').onclick = () => { if (!clip) return; push(); def.keys[sel].p = clampPose(clone(clip), lim()); sfx.click(); refresh(); };
  $('.emirror').onclick = () => { push(); const p = def.keys[sel].p; [p.aF, p.aB] = [p.aB, p.aF]; [p.lF, p.lB] = [p.lB, p.lF]; def.keys[sel].p = clampPose(p, lim()); sfx.servo(); refresh(); };
  $('.eundo').onclick = undo;
  root.querySelectorAll('[data-lib]').forEach(b => b.onclick = () => { push(); def.keys[sel].p = clampPose(clone(POSE_LIB[+b.dataset.lib][1]), lim()); sfx.servo(); refresh(); });
  $('.eplay').onclick = () => { playing = !playing; pf = 0; test = null; replay = null; sfx.click(); };
  const startTest = (slow) => { playing = false; pf = 0; test = { f: 0, hit: false, x: Math.min(CW - 50, OX + (55 + (mv().info.travelHit || 0) * 0.75) * S), slow: slow ? 0.3 : 1, fx: [] }; sfx.click(); };
  $('.etest').onclick = () => startTest(false);
  $('.ereplay').onclick = () => startTest(true);
  $('.esave').onclick = () => {
    save.custom = save.custom || [];
    for (const d of save.custom) if (d !== save.custom[editIdx] && d.slot === def.slot) d.slot = null;
    const keep = save.custom[editIdx];
    save.custom = save.custom.filter(d => d.slot || d === keep);
    editIdx = keep ? save.custom.indexOf(keep) : -1;
    const copy = clone(def); if (!copy.name) copy.name = T('나만의 기술', 'My Move') + ' ' + (save.custom.length + 1);
    if (editIdx >= 0) save.custom[editIdx] = copy; else { if (save.custom.length >= MAX_CUSTOM) { alert(T(`기술은 ${MAX_CUSTOM}개까지예요. 하나 지워 주세요.`, `Max ${MAX_CUSTOM} moves. Delete one first.`)); return; } save.custom.push(copy); editIdx = save.custom.length - 1; }
    def.name = copy.name; syncForm();
    o.onSave(); sfx.good(); mineUI();
    $('.esave').textContent = '✓ ' + T('저장됨! 싸움에서 써 보세요', 'Saved! Try it in a fight');
    setTimeout(() => { if ($('.esave')) $('.esave').textContent = '💾 ' + T('기술 저장', 'Save move'); }, 1800);
  };
  // 부채꼴: 관절이 움직일 수 있는 범위
  const fan = (center, absLo, absHi, baseLo, baseHi, r) => {
    const draw = (lo, hi, col) => { if (hi <= lo) return; c.beginPath(); c.moveTo(center[0], center[1]); c.arc(center[0], center[1], r, CA(hi), CA(lo)); c.closePath(); c.fillStyle = col; c.fill(); };
    draw(baseLo, absLo, 'rgba(232,74,60,.42)'); draw(absHi, baseHi, 'rgba(232,74,60,.42)'); draw(absLo, absHi, 'rgba(60,224,122,.2)');
    const edge = (lo, hi, col) => { if (hi <= lo) return; c.beginPath(); c.arc(center[0], center[1], r, CA(hi), CA(lo)); c.strokeStyle = col; c.lineWidth = 4; c.stroke(); };
    edge(absLo, absHi, '#3ce07a'); edge(baseLo, absLo, '#e84a3c'); edge(absHi, baseHi, '#e84a3c');
  };
  const drawFans = (p, j) => {
    const L = lim(), B = BASE_LIM;
    const limb = drag ? JOINT[drag]?.[0] : def.limb;
    for (const [lb, sh, el, k1, k2] of [['aF', 'sh', 'eF', 'sF', 'eF'], ['aB', 'sh', 'eB', 'sB', 'eB'], ['lF', 'hip', 'kF', 'hF', 'kF'], ['lB', 'hip', 'kB', 'hB', 'kB']]) {
      if (lb !== limb) continue;
      fan(j[sh], L[k1][0], L[k1][1], B[k1][0], B[k1][1], 54);
      const a1 = p[lb][0]; fan(j[el], a1 + L[k2][0], a1 + L[k2][1], a1 + B[k2][0], a1 + B[k2][1], 44);
    }
  };

  let alive = true;
  let fr = 0;
  const loop = now => {
    if (!alive || !root.querySelector('.ecv')) { removeEventListener('keydown', kd); return; }
    if (GFX.level !== 'high' && !drag && (fr++ & 1)) { requestAnimationFrame(loop); return; }
    c.fillStyle = '#1d222b'; c.fillRect(0, 0, CW, CH);
    c.fillStyle = '#2a2f3a'; c.fillRect(0, OY, CW, CH - OY);
    c.strokeStyle = 'rgba(255,255,255,.05)'; for (let x = 0; x < CW; x += 40) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, OY); c.stroke(); }
    const parts = o.parts(), attach = o.attach ? o.attach() : [], m = mv(), L = lim();
    let pose = def.keys[sel].p, atk = false, ox = 0;
    if (playing || test) {
      const tl = timeline(m, st()[def.limb].spd);
      const fr = test ? test.f : pf, f = Math.floor(fr) % tl.total;
      pose = clampPose(poseAt(m, tl, f, IDLE), L); atk = f >= tl.aStart && f < tl.aEnd;
      ox = travelAt(m, f) * S;   // 앞으로 나가기: 싸움과 같은 규칙으로 굴린 거리
      if (ox) { c.fillStyle = 'rgba(199,125,255,.55)'; c.fillRect(OX - 2, OY + 2, 4, 10); c.fillRect(OX, OY + 6, ox, 2); }
      if (test) {
        const dx = test.x;
        c.save(); c.translate(dx + (test.hit ? Math.min(14, (fr - test.hitF) * 2) : 0), OY); c.scale(S, S); c.rotate(test.hit ? Math.min(0.25, (fr - test.hitF) * 0.03) : 0);
        c.fillStyle = '#a0522d'; c.fillRect(-4, -20, 8, 20); c.fillStyle = test.hit ? '#ff9a8a' : '#d2b48c'; c.beginPath(); c.ellipse(0, -70, 22, 50, 0, 0, 7); c.fill(); c.strokeStyle = '#14161a'; c.lineWidth = 2; c.stroke();
        c.restore();
        if (atk && !test.hit) {
          const j = fk(pose, OX + ox, OY, 1, S), end = { aF: 'hF', aB: 'hB', lF: 'fF', lB: 'fB' }[def.limb], pt = j[end];
          if (pt[0] + 16 * S > dx - 22 * S && pt[1] > OY - 120 * S && pt[1] < OY) {
            test.hit = true; test.hitF = fr; test.pt = pt; sfx.hit(m.dmg / 7);
            for (let i = 0; i < 24; i++) { const a = Math.random() * 7, v = 2 + Math.random() * 6; test.fx.push({ x: pt[0], y: pt[1], vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, l: 26 }); }
            $('.ereplay').disabled = false;
          }
        }
        // 불꽃
        for (const q of test.fx) { q.x += q.vx * test.slow; q.y += q.vy * test.slow; q.vy += 0.35 * test.slow; q.l -= test.slow; c.strokeStyle = '#ffd23f'; c.lineWidth = 2; c.beginPath(); c.moveTo(q.x, q.y); c.lineTo(q.x - q.vx * 2, q.y - q.vy * 2); c.stroke(); }
        test.fx = test.fx.filter(q => q.l > 0);
        if (test.hit && fr - test.hitF < 4 * (1 / test.slow)) { c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.arc(test.pt[0], test.pt[1], 30 + (fr - test.hitF) * 6 * test.slow, 0, 7); c.fill(); }
        test.f += test.slow;
        if (test.f > tl.total + 30) test.msg = test.hit ? T(`맞았다! 위력 ${(m.dmg * st()[def.limb].pow).toFixed(1)}`, `Hit! Damage ${(m.dmg * st()[def.limb].pow).toFixed(1)}`) : T('안 닿았어요. 더 앞으로 뻗어 보세요', 'Missed. Reach further forward');
        if (test.slow < 1) { c.fillStyle = '#7cf'; c.font = 'bold 14px sans-serif'; c.textAlign = 'right'; c.fillText(T('느린 다시보기', 'SLOW REPLAY'), CW - 12, 22); c.textAlign = 'start'; }
        if (test.msg) { c.fillStyle = test.hit ? '#3ce07a' : '#ffb4a2'; c.font = 'bold 22px sans-serif'; c.textAlign = 'center'; c.fillText(test.msg, CW / 2, 44); c.textAlign = 'start'; }
        if (test.f > tl.total + 140) test = null;
      } else pf++;
    }
    const j = fk(pose, OX, OY, 1, S);
    if (!playing && !test) drawFans(pose, j);
    // 막힌 이유 (관절 근처에 마우스)
    if (!playing && !test && hoverPt) {
      const why = st().ph.why, near = [['sh', ['sF', 'sB']], ['hip', ['hF', 'hB']], ['head', ['lean']]].find(([k]) => Math.hypot(j[k][0] - hoverPt[0], j[k][1] - hoverPt[1]) < 40);
      const list = near ? near[1].flatMap(k => why[k] || []) : [];
      if (list.length) { const s = '🔒 ' + [...new Set(list.map(x => T(...x)))].join(' · ') + T(' 때문에 덜 움직여요', ' limits this joint'); c.font = '13px sans-serif'; const w = c.measureText(s).width + 16; c.fillStyle = 'rgba(232,74,60,.92)'; c.beginPath(); c.roundRect(Math.min(CW - w - 4, hoverPt[0] + 12), hoverPt[1] - 30, w, 22, 6); c.fill(); c.fillStyle = '#fff'; c.textAlign = 'left'; c.fillText(s, Math.min(CW - w - 4, hoverPt[0] + 12) + 8, hoverPt[1] - 15); }
    }
    c.save(); c.translate(OX + ox, OY); c.scale(S, S); c.translate(-OX, -OY);
    drawRobot(c, fk(pose, OX, OY, 1, 1), parts, { t: now, attackLimb: atk ? def.limb : null, shadowY: OY, attach });
    c.restore();
    if (!playing && !test) {
      if (sel > 0) { c.globalAlpha = 0.22; c.save(); c.translate(OX, OY); c.scale(S, S); c.translate(-OX, -OY); drawRobot(c, fk(def.keys[sel - 1].p, OX, OY, 1, 1), parts, { t: 0 }); c.restore(); c.globalAlpha = 1; }
      for (const h of handles(pose)) {
        const isLimb = h.k.includes(def.limb[1]) && ((def.limb[0] === 'a' && 'eh'.includes(h.k[0])) || (def.limb[0] === 'l' && 'kf'.includes(h.k[0])));
        c.beginPath(); c.arc(h.pt[0], h.pt[1], 9, 0, 7); c.fillStyle = h.k === 'head' ? '#c77dff' : isLimb ? '#ffd23f' : '#7cf'; c.globalAlpha = 0.85; c.fill(); c.globalAlpha = 1; c.strokeStyle = '#14161a'; c.lineWidth = 2; c.stroke();
      }
      c.fillStyle = '#fff'; c.font = '15px sans-serif'; c.textAlign = 'left'; c.fillText(T(`자세 ${sel + 1} / ${def.keys.length}`, `Pose ${sel + 1} / ${def.keys.length}`) + (sel === def.ai ? T('  ★ 맞는 순간', '  ★ hit') : ''), 12, 22);
    }
    requestAnimationFrame(loop);
  };
  syncForm(); refresh(); mineUI(); requestAnimationFrame(loop);
  return { close() { alive = false; removeEventListener('keydown', kd); root.innerHTML = ''; } };
}
