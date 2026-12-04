// 소리: 전부 WebAudio 로 즉석 합성 (파일 없음)
let ac = null, master = null, on = true, crowdNode = null;
// 효과음 크기 (형 12/4 「배경음이 너무 크고 효과음이 너무 작아」): 옛 0.5 → 기본 0.9, 설정 칸(0~100, 기본 70)이 곱해짐.
// 크게 해도 깨지지 않게 끝에 압축기 하나.
export const VOL_DEFAULT = 70;
const SFX_BASE = 0.9;
let vol = 1; // 설정 칸 / 기본(70)
const mg = () => on ? SFX_BASE * vol : 0;
export function initAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = mg(); const k = ac.createDynamicsCompressor(); k.threshold.value = -10; k.knee.value = 8; k.ratio.value = 6; k.attack.value = 0.003; k.release.value = 0.2; master.connect(k); k.connect(ac.destination); } catch (e) { ac = null; }
}
export function setSound(v) { on = v; if (master) master.gain.value = mg(); }
export function setSoundVolume(v100) { vol = Math.max(0, Math.min(100, +v100 || 0)) / VOL_DEFAULT; if (master) master.gain.value = mg(); }
export function soundOn() { return on; }
function noiseBuf() {
  if (noiseBuf.b) return noiseBuf.b;
  const b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return (noiseBuf.b = b);
}
function noise(dur, f0, f1, q, vol, type = 'bandpass', t0 = 0) {
  if (!ac || !on) return;
  const t = ac.currentTime + t0, s = ac.createBufferSource(); s.buffer = noiseBuf();
  const fl = ac.createBiquadFilter(); fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  const g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(fl); fl.connect(g); g.connect(master); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
}
function tone(type, f0, f1, dur, vol, t0 = 0) {
  if (!ac || !on) return;
  const t = ac.currentTime + t0, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function metal(f, dur, vol, t0 = 0) { for (const k of [1, 2.76, 5.4, 8.9]) tone('sine', f * k, f * k * 0.98, dur / Math.sqrt(k), vol / k, t0); }

export const sfx = {
  hit(power = 1) { tone('sine', 140 + 40 * power, 45, 0.18 + power * 0.05, 0.55); noise(0.12 + power * 0.04, 2500, 300, 0.8, 0.5 * Math.min(1.5, power)); metal(320 + Math.random() * 80, 0.25, 0.12 * power); },
  big() { tone('sine', 120, 35, 0.4, 0.7); noise(0.3, 1800, 120, 0.7, 0.7); metal(210, 0.6, 0.25); },
  block() { metal(620 + Math.random() * 60, 0.22, 0.25); noise(0.06, 4000, 2000, 2, 0.25); },
  whoosh(h = false) { noise(h ? 0.22 : 0.13, h ? 600 : 1200, h ? 2400 : 3500, 1.2, 0.18); },
  servo() { tone('sawtooth', 180, 420, 0.15, 0.1); },
  jump() { tone('square', 200, 500, 0.1, 0.1); },
  dash() { noise(0.18, 300, 1400, 1, 0.2); },
  special() { tone('sawtooth', 220, 880, 0.25, 0.16); tone('square', 330, 990, 0.2, 0.1, 0.05); },
  super() { tone('sawtooth', 110, 880, 0.6, 0.12); noise(0.6, 400, 6000, 0.6, 0.2); metal(880, 0.9, 0.15, 0.1); },
  zap() { for (let i = 0; i < 5; i++) tone('square', 900 + Math.random() * 1200, 200, 0.05, 0.16, i * 0.03); },
  steam() { noise(0.5, 6000, 2500, 0.5, 0.25, 'highpass'); },
  thud() { tone('sine', 90, 30, 0.35, 0.7); noise(0.2, 600, 80, 0.7, 0.4); },
  bell(n = 1) { for (let i = 0; i < n; i++) metal(740, 1.4, 0.35, i * 0.35); },
  ko() { this.bell(3); tone('sawtooth', 300, 40, 1.2, 0.1); },
  break() { metal(400, 0.5, 0.3); noise(0.4, 3000, 400, 0.6, 0.5); this.zap(); },
  coin() { tone('square', 988, 988, 0.08, 0.12); tone('square', 1319, 1319, 0.25, 0.12, 0.08); },
  click() { tone('triangle', 660, 520, 0.05, 0.16); },
  crate() { noise(0.25, 900, 200, 0.8, 0.4); tone('sine', 160, 60, 0.2, 0.3); },
  // 수리 소리
  screw() { tone('square', 70 + Math.random() * 30, 60, 0.04, 0.1); },
  pop() { tone('sine', 400, 900, 0.08, 0.15); },
  clang() { metal(500 + Math.random() * 100, 0.4, 0.3); tone('sine', 150, 60, 0.12, 0.3); },
  weld() { noise(0.08, 7000, 3000, 0.5, 0.12, 'highpass'); },
  plug() { tone('sine', 300, 120, 0.08, 0.2); noise(0.04, 3000, 1000, 1, 0.15); },
  good() { tone('triangle', 660, 660, 0.08, 0.2); tone('triangle', 880, 880, 0.12, 0.2, 0.08); tone('triangle', 1320, 1320, 0.2, 0.2, 0.16); },
  bad() { tone('square', 200, 120, 0.2, 0.16); },
  step() { noise(0.04, 500, 200, 1, 0.12); },
  alert() { tone('square', 880, 880, 0.08, 0.14); tone('square', 1175, 1175, 0.15, 0.14, 0.09); },
};

export function crowd(level) {
  if (!ac || !on) return;
  if (!crowdNode) {
    const s = ac.createBufferSource(); s.buffer = noiseBuf(); s.loop = true;
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 0.6;
    const g = ac.createGain(); g.gain.value = 0;
    s.connect(f); f.connect(g); g.connect(master); s.start();
    crowdNode = g;
  }
  crowdNode.gain.setTargetAtTime(level, ac.currentTime, 0.3);
}
export function cheer() { noise(1.2, 900, 600, 0.5, 0.25); noise(1.0, 1400, 900, 0.8, 0.12, 'bandpass', 0.1); }
