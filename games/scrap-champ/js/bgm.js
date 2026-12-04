// 배경음(BGM) 관리 — SFX(audio.js) 와 완전히 분리.
// HTMLAudioElement 로 재생 → 브라우저가 스트리밍·디코드를 메인스레드 밖에서 함(60fps 영향 X).
// 곡은 장면에 처음 들어갈 때만 만든다(지연 로드). 전부 한꺼번에 받지 않음.
// 장면 전환 때 ~0.5초 크로스페이드, 각 곡은 native loop(반복).
const BASE = 'assets/bgm/';
// 곡 키 → 파일 · 기본 볼륨(0~1). 마을은 작게.
const TRACKS = {
  title:        { src: 'title.mp3',        vol: 0.55 },
  town:         { src: 'town.mp3',         vol: 0.26 }, // 작게 백그라운드
  junkyard:     { src: 'junkyard.mp3',     vol: 0.5  },
  garage:       { src: 'garage.mp3',       vol: 0.5  },
  fight_normal: { src: 'fight_normal.mp3', vol: 0.5  },
  fight_rival:  { src: 'fight_rival.mp3',  vol: 0.5  },
  fight_hard:   { src: 'fight_hard.mp3',   vol: 0.55 },
  boss_mid:     { src: 'boss_mid.mp3',     vol: 0.55 },
  boss_final:   { src: 'boss_final.mp3',   vol: 0.6  },
  results:      { src: 'extra1.mp3',       vol: 0.45 },
};

export const hasBgm = k => !!TRACKS[k];
let on = true;        // 배경음 켜짐 (save.music)
// 형 12/4 「배경음이 너무 커」: 곡 기본값 × 0.45 (옛 크기의 45%). 설정 칸(0~100, 기본 70) 이 gVol = 칸/70 으로 곱해짐 → 100 이면 옛 크기의 64%
const MIX = 0.45;
let gVol = 1;         // 설정 칸 / 70
let curKey = null;    // 지금 트랙 키
let curEl = null;     // 지금 오디오 엘리먼트
const pool = {};      // 키 → HTMLAudioElement (지연 생성·캐시)

function el(key) {
  if (pool[key]) return pool[key];
  const t = TRACKS[key]; if (!t) return null;
  const a = new Audio();
  a.loop = true;
  a.preload = 'auto';
  a.volume = 0;
  a.src = BASE + t.src; // src 지정 = 이때 처음 받기 시작(지연 로드)
  pool[key] = a;
  return a;
}
function target(key) { return on ? Math.min(1, TRACKS[key].vol * MIX * gVol) : 0; }
function safePlay(a) { if (!a) return; const p = a.play(); if (p && p.catch) p.catch(() => {}); }

// volume 트윈(크로스페이드). rAF 로 부드럽게, 끝나면 onDone.
function fade(a, to, ms, onDone) {
  if (!a) return;
  if (a._raf) cancelAnimationFrame(a._raf);
  const from = a.volume, t0 = performance.now();
  const tick = now => {
    const k = ms <= 0 ? 1 : Math.min(1, (now - t0) / ms);
    a.volume = Math.max(0, Math.min(1, from + (to - from) * k));
    if (k < 1) a._raf = requestAnimationFrame(tick);
    else { a._raf = 0; onDone && onDone(); }
  };
  a._raf = requestAnimationFrame(tick);
}

// 장면 곡 재생. 같은 곡이면 아무것도 안 함(볼륨만 유지).
export function playBgm(key, ms = 500) {
  if (!TRACKS[key] || key === curKey) return;
  const prev = curEl;
  if (prev) fade(prev, 0, ms, () => { if (curEl !== prev) prev.pause(); });
  const a = el(key);
  curKey = key; curEl = a;
  a.volume = 0;
  if (on) { safePlay(a); fade(a, target(key), ms); }
}

export function stopBgm(ms = 300) {
  const prev = curEl;
  if (prev) fade(prev, 0, ms, () => prev.pause());
  curKey = null; curEl = null;
}

// 배경음 ON/OFF (효과음과 별개)
export function setMusic(v) {
  on = !!v;
  if (!curEl) return;
  if (on) { safePlay(curEl); fade(curEl, target(curKey), 300); }
  else fade(curEl, 0, 300, () => curEl && curEl.pause());
}
export function musicOn() { return on; }
// 설정 칸(0~100). 끌어도 곡은 계속 나옴 — 바로 그 크기로
export function setMusicVolume(v100) {
  gVol = Math.max(0, Math.min(100, +v100 || 0)) / 70;
  if (curEl && on) { if (curEl._raf) { cancelAnimationFrame(curEl._raf); curEl._raf = 0; } curEl.volume = target(curKey); }
}
export function currentBgm() { return curKey; } // 시험·디버그용

// 자동재생 정책: 첫 사용자 입력 때 멈춰 있던 곡을 다시 켠다(차단돼도 에러 X, 모바일 안전).
function onGesture() { if (on && curEl && curEl.paused) safePlay(curEl); }
addEventListener('pointerdown', onGesture, { passive: true });
addEventListener('keydown', onGesture);
addEventListener('touchstart', onGesture, { passive: true });
