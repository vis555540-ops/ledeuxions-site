// 그래픽 설정: 자동(보통에서 시작, 느리면 바로 낮춤) / 높음 / 보통 / 낮음 + 30fps 고정
// 기준 기기: 2013년 노트북(i5-4200U, 내장 그래픽). 싸움 중 부드러움 > 화려함.
const KEY = 'gocheol_champ_v1_gfx';
export const LEVELS = {
  high: { cap: 2, particles: 300, rim: true, trails: true, crowd: true, parallax: true, glow: true, impact: true },
  med: { cap: 1.25, particles: 140, rim: true, trails: true, crowd: true, parallax: true, glow: true, impact: true },
  low: { cap: 1, particles: 60, rim: false, trails: false, crowd: false, parallax: false, glow: false, impact: false },
};
export const GFX = { mode: 'auto', level: 'med', lock30: false, reduceFlash: false, ...LEVELS.med };
try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); if (s.mode) GFX.mode = s.mode; if (s.lock30) GFX.lock30 = true; if (s.reduceFlash) GFX.reduceFlash = true; } catch (e) { }
const q = typeof location !== 'undefined' && new URLSearchParams(location.search).get('gfx');
if (q && (LEVELS[q] || q === 'auto')) GFX.mode = q;
export function applyLevel(l) { GFX.level = l; Object.assign(GFX, LEVELS[l]); }
let saved = null; try { saved = localStorage.getItem(KEY + '_auto'); } catch (e) { }
applyLevel(GFX.mode === 'auto' ? (q ? 'med' : (saved || 'med')) : GFX.mode);
export function saveGfx() { try { localStorage.setItem(KEY, JSON.stringify({ mode: GFX.mode, lock30: GFX.lock30, reduceFlash: GFX.reduceFlash })); } catch (e) { } }
export function setMode(m) { GFX.mode = m; applyLevel(m === 'auto' ? 'med' : m); saveGfx(); }
// 자동: 1초 평균 프레임이 느리면 한 단계 내림 (빠르게), 아주 여유 있으면 천천히 올림
let acc = 0, n = 0, good = 0;
export function autoTick(dt) {
  if (GFX.mode !== 'auto' || dt > 250) return false;
  acc += dt; n++;
  if (acc < 1000) return false;
  const avg = acc / n; acc = 0; n = 0;
  const order = ['low', 'med', 'high'], i = order.indexOf(GFX.level);
  const budget = GFX.lock30 ? 36 : 19;
  if (avg > budget && i > 0) { applyLevel(order[i - 1]); good = 0; try { localStorage.setItem(KEY + '_auto', GFX.level); } catch (e) { } return true; }
  if (avg < 13 && i < 2) { if (++good >= 8) { applyLevel(order[i + 1]); good = 0; try { localStorage.setItem(KEY + '_auto', GFX.level); } catch (e) { } return true; } } else good = 0;
  return false;
}
export function gfxLabel(T) {
  const L = { high: T('높음', 'High'), med: T('보통', 'Medium'), low: T('낮음', 'Low') };
  return GFX.mode === 'auto' ? `${T('자동', 'Auto')} (${L[GFX.level]})` : L[GFX.mode];
}
