// ghost.js — 🐾 대회 그림자 친구 (재미 #3 「내 최고 기록과 달리기」). 맨 뒤(lamb.js 다음)에 읽힘.
// 형 규칙: 즐김이지 중독 아님 — 「그만두고도 기분 좋은가」. 졌다·실패 말 없음 · 돈·광고와 무관 · 색 말고 글 꼬리표
//  · 대회 한 판 동안 강아지 길(x,y)을 0.1초마다 적음 (최대 3000점). 최고 기록 판일 때만 바꿔 저장 (처음이면 그냥 저장)
//  · 저장은 이 기기 save.ghost 에만 (글자 4개 = 한 점). 이사 코드(옛 키 양몰이_v5)에도 안 들어감 → 어디로도 안 보냄
//  · 다음 판부터 같은 견종 그림으로 35% 흐리게 그 길을 따라 달림 + 머리 위 「어제의 나 / My best」 · 양과는 안 부딪힘
//  · ⚙ 설정 「대회 그림자 친구 켜짐/꺼짐」 (기본 켜짐)
'use strict';
const GHOST_DT = 0.1, GHOST_CAP = 3000, GHOST_A = 0.5;
const GH_AB = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
function ghostEnc(a) { let s = ''; for (const v of a) { const n = Math.max(0, Math.min(4095, Math.round(v))); s += GH_AB[n >> 6] + GH_AB[n & 63]; } return s; }
function ghostDec(s) { const a = []; if (typeof s !== 'string') return a; for (let i = 0; i + 1 < s.length; i += 2) a.push(GH_AB.indexOf(s[i]) * 64 + GH_AB.indexOf(s[i + 1])); return a; }
if (save.ghost === undefined) save.ghost = null; // { score, p: 'xxyy…' }
const ghostOn = () => save.settings.그림자 !== false;
const GH = { tr: null, rec: [], next: 0, path: null, had: false, d: null };

function ghostReset() { // 새 대회 판 (G.tr 이 바뀜)
  GH.tr = G.tr; GH.rec = []; GH.next = 0;
  const p = save.ghost && ghostDec(save.ghost.p); GH.path = p && p.length >= 4 ? p : null;
  GH.had = !!GH.path && ghostOn(); // 이번 판에 그림자가 보였는지 (끝 카드 한 줄)
  GH.d = { x: 0, y: 0, vx: 0, vy: 0, mode: 'idle', anim: 0, face: -1, idleT: 0, bob: 0, a: 1 };
}
function ghostTick(dt) {
  if (G.mode !== 'trial' || !G.tr) return;
  if (GH.tr !== G.tr) ghostReset();
  const R = G.tr;
  if (G.state === 'play') while (R.t >= GH.next && GH.rec.length < GHOST_CAP * 2) { GH.rec.push(G.dog.x, G.dog.y); GH.next += GHOST_DT; } // 판 시간 기준 (멈춤엔 안 셈)
  if (!GH.path || G.state !== 'play') return;
  const P = GH.path, n = P.length >> 1, u = R.t / GHOST_DT, i = Math.min(n - 1, Math.floor(u)), j = Math.min(n - 1, i + 1), f = Math.min(1, u - i), d = GH.d;
  const nx = P[i * 2] + (P[j * 2] - P[i * 2]) * f, ny = P[i * 2 + 1] + (P[j * 2 + 1] - P[i * 2 + 1]) * f;
  d.vx = (P[j * 2] - P[i * 2]) / GHOST_DT; d.vy = (P[j * 2 + 1] - P[i * 2 + 1]) / GHOST_DT; d.x = nx; d.y = ny;
  const sp = Math.hypot(d.vx, d.vy); let mode = sp > 100 ? 'run' : sp > 8 ? 'walk' : 'idle';
  if (mode === 'idle') { d.idleT += dt; if (d.idleT > 1.5) mode = 'sit'; } else d.idleT = 0;
  if (Math.abs(d.vx) > 6) d.face = d.vx > 0 ? -1 : 1;
  if (mode !== d.mode) { d.mode = mode; d.anim = 0; }
  d.anim += dt * (mode === 'run' ? 12 : mode === 'walk' ? 8 : 3);
  d.a = u > n + 3 ? Math.max(0, 1 - (u - n - 3) / 15) : 1; // 길이 끝나면 앉았다가 스르르 (1.5초)
}
function ghostVisible() { return G.mode === 'trial' && G.state === 'play' && GH.tr === G.tr && GH.path && ghostOn() && GH.d && GH.d.a > 0; }
function ghostDraw(cx, cy) { // 땅 바로 위 (양·내 강아지 밑) — 같은 견종 그림을 35%로
  if (!ghostVisible()) return;
  const real = G.dog, hk = typeof HD !== 'undefined' && HD.head ? HD.head.get(save.dog) : null;
  ctx.save(); ctx.globalAlpha = GHOST_A * GH.d.a;
  try { G.dog = GH.d; drawDog(cx, cy); } finally { G.dog = real; ctx.restore(); if (hk) HD.head.set(save.dog, hk); else if (typeof HD !== 'undefined' && HD.head) HD.head.delete(save.dog); }
}
function ghostTag(cx, cy) { // 꼬리표는 맨 위 (글자로 알아봄 — 색만으로 X)
  if (!ghostVisible()) return;
  const d = GH.d, x = Math.round(d.x) - cx, y = Math.round(d.y) - cy - (dogFS() === 48 ? 58 : 44);
  if (x < -60 || x > VW + 60 || y < -30 || y > VH + 20) return;
  const s = LG('어제의 나', 'My best');
  ctx.save(); ctx.globalAlpha = 0.85 * d.a; ctx.font = 'bold 11px -apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif';
  const w = Math.ceil(ctx.measureText(s).width) + 12; rrFill(x - w / 2, y - 2, w, 17, 8, 'rgba(30,22,16,0.55)'); // 둥근 꼬리표 + 아래 작은 꼭지
  ctx.fillStyle = 'rgba(30,22,16,0.55)'; ctx.beginPath(); ctx.moveTo(x - 4, y + 15); ctx.lineTo(x, y + 20); ctx.lineTo(x + 4, y + 15); ctx.fill();
  ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillStyle = '#fff'; ctx.fillText(s, x, y + 1); ctx.restore();
}

// ---- 끼워 넣기 (원래 함수는 그대로 부름) ----
const _ghUpdateTrial = updateTrial;
updateTrial = function (dt) { _ghUpdateTrial(dt); ghostTick(dt); };
const _ghTrialGround = drawTrialGround;
drawTrialGround = function (cx, cy) { _ghTrialGround(cx, cy); ghostDraw(cx, cy); };
const _ghTrialMarks = drawTrialMarks;
drawTrialMarks = function (cx, cy) { _ghTrialMarks(cx, cy); ghostTag(cx, cy); };
const _ghTrialFinish = onTrialFinish;
onTrialFinish = function (R) { // finishTrial 안 (writeSave 뒤) — R.best 는 이미 정해짐
  if (GH.tr !== R) ghostReset();
  if (G.state === 'play' && GH.rec.length < GHOST_CAP * 2) GH.rec.push(G.dog.x, G.dog.y); // 마지막 자리
  R.ghostNew = false; R.ghostKind = false;
  if (GH.rec.length >= 4 && R.total > 0 && (R.best || !save.ghost)) { save.ghost = { score: R.total, p: ghostEnc(GH.rec) }; R.ghostNew = GH.had; }
  else if (GH.had) R.ghostKind = true;
  _ghTrialFinish(R); // 여기서 writeSave
};
const _ghTrialCard = drawTrialCard;
drawTrialCard = function () {
  _ghTrialCard(); const R = G.tr; if (!R.ghostNew && !R.ghostKind) return;
  const y = 66 + 348 - 38, s = R.ghostNew ? LG('✨ 그림자 친구가 바뀌었어요', '✨ Your shadow buddy changed') : LG('🐾 그림자 친구랑 잘 달렸어요!', '🐾 Nice run with your shadow buddy!');
  ctx.font = 'bold 14px -apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillStyle = '#3a2a1e'; ctx.fillText(s, VW / 2, y);
  if (R.ghostNew && G.stateT < 2.4) { const u = G.stateT / 2.4; // 작은 꽃종이 (softfx)
    for (let i = 0; i < 16; i++) { const a = -Math.PI * (0.08 + 0.84 * ((i * 37) % 16) / 16), v = 70 + ((i * 53) % 5) * 16;
      softFx(VW / 2 + Math.cos(a) * v * u, y + 8 + Math.sin(a) * v * u + 110 * u * u, 3, CONF[i % CONF.length], ['rect', 'dot', 'star4', 'heart'][i % 4], i + u * 8, Math.min(1, (1 - u) / 0.3)); } }
};
const _ghRows = settingsRowsExtra;
settingsRowsExtra = function (st) {
  return _ghRows(st).concat([['🐾', LG('대회 그림자 친구  ', 'Trial shadow buddy  ') + (ghostOn() ? LG('켜짐', 'On') : LG('꺼짐', 'Off')), () => { st.그림자 = !ghostOn(); writeSave(); }, LG('내 최고 기록과 같이 달려요', 'Run beside your best'), 'ghost']]);
};
Object.assign(window.__game, { GH, ghostEnc, ghostDec, ghostOn, ghostVisible, settingsRowsExtra }); // 시험용 손잡이 (ghost)
