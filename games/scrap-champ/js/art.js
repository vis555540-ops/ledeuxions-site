// 이음 그림 불러오기. 그림이 없거나 아직 안 왔으면 rig.js 가 코드 그림으로 대신 그림.
export const ART_MAP = {
  can_head: 'head_can', traffic_head: 'head_signal', dome_head: 'head_dome', visor_head: 'head_welder',
  drum_core: 'torso_drum', fridge_core: 'torso_fridge', safe_core: 'torso_safe', boiler_core: 'torso_boiler',
  aa_pack: 'bat_aa', car_batt: 'bat_car', moto_batt: 'bat_moto', solar_panel: 'bat_solar',
  pipe_arm: 'arm_pipe', spring_arm: 'arm_spring', piston_arm: 'arm_piston', drill_arm: 'arm_drill', iron_arm: 'arm_iron',
  cart_legs: 'leg_wheel', pogo_legs: 'leg_pogo', tread_legs: 'leg_tread', rocket_legs: 'leg_rocket',
  // 12/2 새 부품 6개 (tools/prep_parts_v4.py → build_parts.py). 팔은 윗팔·아랫팔도 망가진 그림이 있음
  kettle_head: 'head_kettle', buoy_head: 'head_buoy', washer_core: 'torso_washer', engine_core: 'torso_engine',
  ladle_arm: 'arm_ladle', anchor_arm: 'arm_anchor',
  hammer_arm: 'arm_hammer', // 12/2 이음 쇠망치 팔 그림 (art_src/parts_v4_raw/hammer_arm.png → prep_parts_v4.py)
  claw_arm: 'arm_claw', cannon_arm: 'arm_cannon', talon_legs: 'leg_talon', mirror_head: 'head_mirror', toolbox_core: 'torso_toolbox', // 12/2 보스·상대 부품 (같은 길). 다리도 넓적다리·정강이·발 _dmg 있음
  mujeok_head: 'head_mujeok', mujeok_core: 'torso_mujeok', mujeok_arm: 'arm_mujeok', mujeok_legs: 'leg_mujeok', // 12/2 최종 보스 무적(w5) 금색 로봇 (이음 그림 out5, 금색은 prep 에서 소개 그림 쪽으로 맞춤)
};
// 그림이 아직 없을 때 대신 쓸 그림 (윗팔·아랫팔·끝 모두). 쇠망치 팔 그림이 와서 지금은 비어 있음
const ART_FALLBACK = {};
// 막대가 너무 가늘면 옆으로 조금 늘림 (게임 px 기준 최소 폭)
const MIN_W = { upper: 9, lower: 10, thigh: 11, shin: 11 };
export const ART = { on: true, pieces: {}, ready: false };
const tintCache = new Map();

function variant(img, fill, alpha, mode = 'source-atop') {
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const x = c.getContext('2d'); x.drawImage(img, 0, 0);
  x.globalCompositeOperation = mode; x.globalAlpha = alpha; x.fillStyle = fill; x.fillRect(0, 0, c.width, c.height);
  return c;
}
export function tinted(p, paint) {
  if (!p || !paint || p.noTint) return p && p.img; // noTint: 제 색이 있는 그림(무적 금색)은 칠 안 함
  const k = p.file + paint;
  if (!tintCache.has(k)) tintCache.set(k, variant(p.img, paint, 0.32));
  return tintCache.get(k);
}
export async function loadArt(base = 'assets/parts/') {
  if (typeof document === 'undefined') return;
  try {
    const meta = await (await fetch(base + 'pieces.json?v=20261202t')).json(); // 부품 그림 늘면 번호 올림
    let ov = {};
    try { const r = await fetch('assets/pivots_override.json'); if (r.ok) ov = await r.json(); } catch (e) { }
    await Promise.all(Object.entries(meta).map(([n, d]) => new Promise(res => {
      const img = new Image();
      img.onload = () => {
        const p = { ...d, ...(ov[n] || {}), img };
        if (MIN_W[p.kind] && !(ov[n] && ov[n].sx)) p.sx = Math.max(1, MIN_W[p.kind] / (p.w / p.px));
        if (p.kind === 'torso' && !(ov[n] && ov[n].sx)) p.sx = 1.3;
        p.dark = variant(img, '#000', 0.3);
        ART.pieces[n] = p; res();
      };
      img.onerror = () => res();
      img.src = base + d.file;
    })));
    ART.ready = true;
  } catch (e) { console.warn('그림 못 불러옴, 코드 그림 사용', e); }
}
// cond < 40 이고 망가진 그림(_dmg)이 있으면 그걸로
export function artFor(partId, sub, cond = 100) {
  if (!ART.on || !ART.ready) return null;
  let b = ART_MAP[partId]; if (!b) return null;
  if (ART_FALLBACK[b] && !ART.pieces[sub ? b + '_' + sub : b]) b = ART_FALLBACK[b];
  const n = sub ? b + '_' + sub : b;
  return (cond < 40 && ART.pieces[n + '_dmg']) || ART.pieces[n] || null;
}

// ── 이음 ② 그림: 상대 얼굴 초상 · 보스 초상/전신 · 칭호 배지. 파일 없으면 UI 에서 자동 숨김(코드 그림 유지).
// CAREER id → 상대 주인 얼굴 (data.js 의 owner 로 매칭)
export const FACE_BY_ID = {
  d1: 'minho', d2: 'suji', d3: 'robo', d4: 'hyunsu',
  r1: 'deokbae', r2: 'seoa', r3: 'jeweler', r4: 'leo',
  w1: 'gangcheol', w2: 'bina', w3: 'cheolmin', w4: 'yuna',
};
// CAREER 보스 id → 초상/전신 (c4 보일러 대장: 초상만, 12/3 이음)
export const BOSS_ART = {
  c4: { portrait: 'boss_boiler' },
  d5: { portrait: 'boss_kang', robot: 'boss_hammer' },
  r5: { portrait: 'boss_taesan', robot: 'boss_taedae' },
  w5: { portrait: 'boss_mujeok', robot: 'boss_mujeok' },
};
// 리그(tier) id → 칭호 배지
export const BADGE_BY_TIER = { t1: 'alley', t2: 'town', t3: 'regional', t4: 'world' };

export function faceSrc(careerId) { const k = FACE_BY_ID[careerId]; return k ? `assets/faces/face_${k}.webp` : null; }
export function bossPortraitSrc(careerId) { const b = BOSS_ART[careerId]; return b ? `assets/bosses/${b.portrait}_portrait.webp` : null; }
export function bossRobotSrc(careerId) { const b = BOSS_ART[careerId]; return b && b.robot ? `assets/bosses/${b.robot}_robot.webp` : null; }
export function badgeSrc(tierId, size = 128) { const k = BADGE_BY_TIER[tierId]; return k ? `assets/badges/badge_${k}_${size}.webp` : null; }
// CAREER 한 명의 대표 얼굴 그림: 보스는 초상, 상대는 얼굴. 없으면 null.
export function oppFaceSrc(careerId) { return bossPortraitSrc(careerId) || faceSrc(careerId); }
