// 마을(동네 허브): 옆에서 본 거리. 주인공이 좌우로 걷고, 가게 앞에서 들어가기. 그림은 전부 이음 (assets/village/).
// Town 과 같은 모양(update · draw · bg)이라 main.js 루프·메뉴 뒤 배경 그리기를 그대로 씀.
import { drawRobotAt, P, IDLE } from './rig.js';
import { sfx } from './audio.js';
import { needMet, villageOfScene, villageById } from './world.js?v=20261202e';
import { ART } from './art.js';

const DIR = 'assets/village/';
export const VER = '?v=20261204b'; // 그림 바꾸면 VER 도 올림(옛 그림 캐시 방지)
const IMG = {};
let loaded = 0;
const ok = i => i && i.complete && i.naturalWidth;
function img(n) { // 처음 부를 때 받기
  if (!IMG[n]) { const i = new Image(); i.onload = () => loaded++; i.src = DIR + n + '.webp' + VER; IMG[n] = i; }
  return IMG[n];
}

const GY = 458, FEET = 512, HERO_H = 150;
// 주인공 그림(120x360)은 신발 밑에 투명한 빈칸이 51줄쯤 있음 → 그림 밑을 땅에 맞추면 21px 떠 보임(12/2 형 「공중에 떠서 다니고」).
// 그림마다 신발 밑창이 있는 줄(0~1)을 적어 두고, 그 줄이 장면의 groundY 에 오게 그림.
// 주인공 그림 묶음. 지금: 이음 첫 그림(정면 한 장 + 걷기 두 장, 다리 모양이 거의 같음).
// 이음이 옆모습 걷기 N장(오른쪽 보는 walk_1..N + idle, 발이 그림 맨 밑)을 주면: art_src/village/hero/ 에 넣고 python3 tools/build_village.py
//  → assets/village/hero/*.webp + hero.json 이 생기고, 아래 loadHero 가 그걸 읽어 바꿔 씀. hero.json 의 frames 가 0 이면 지금 그림 그대로.
//  sole  : 그림 위에서 신발 밑창까지(0~1). 그 줄이 장면의 groundY 에 옴   drawH : 그림 한 장을 그리는 높이(화면 540 기준)
//  stride: 걷기 한 바퀴(N장)에 가는 거리 px → 그림 넘기는 빠르기가 걷는 빠르기를 따라감(발이 안 미끄러짐)
//  side  : 옆모습(오른쪽 봄) → 왼쪽으로 갈 때 뒤집음. idleSide: 서 있는 그림도 옆모습이면 보던 쪽으로 뒤집음   bob: 걸을 때 몸이 뜨는 높이
const OLD_HERO = { idle: 'char_front', walk: ['char_walk1', 'char_walk2'], sole: { char_front: 309 / 360, char_walk1: 308 / 360, char_walk2: 307 / 360 }, drawH: HERO_H, stride: 90, side: true, idleSide: false, bob: 2, lean: 0.05 };
const heroSet = j => { const walk = Array.from({ length: j.frames }, (_, i) => 'hero/walk_' + (i + 1)); return { idle: j.idle ? 'hero/idle' : walk[0], walk, sole: {}, soleAll: j.sole ?? 1, drawH: j.drawH || 110, stride: j.stride || 150, side: true, idleSide: !!j.idleSide, bob: j.bob ?? 0, lean: 0 }; };
// 12/2 이음 옆모습 걷기 6장(닿음·내림·지나감 ×2) + 서 있는 그림. hero.json(빌드가 씀)과 같은 값 — 받기 전에도 같은 그림으로 시작(깜빡임 없음)
let HERO = heroSet({ frames: 6, idle: true, sole: 1, drawH: 110, stride: 150 });
function loadHero() {
  if (typeof fetch !== 'function' || typeof document === 'undefined') return;
  fetch(DIR + 'hero.json' + VER).then(r => r.ok ? r.json() : null).then(j => {
    if (!j) return;
    HERO = j.frames > 1 ? heroSet(j) : OLD_HERO; // frames 0 = 옛 그림(정면 한 장 + 걷기 두 장)
    [HERO.idle, ...HERO.walk].forEach(img);
  }).catch(() => { });
}
const groundOf = sc => sc.groundY ?? FEET; // 주인공·로봇 발이 닿는 y (장면마다, 그 배경의 앞길 위)
// 발밑 그늘: 가운데가 진하고 가장자리가 풀리는 타원 한 장을 미리 만들어 두고 늘려 그림 (프레임마다 그라디언트 안 만듦)
let SHADOW = null;
function contactShadow(c, x, y, rx, ry, a = 1) {
  if (!SHADOW) {
    SHADOW = document.createElement('canvas'); SHADOW.width = SHADOW.height = 64;
    const sc = SHADOW.getContext('2d'), g = sc.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(20,10,4,.62)'); g.addColorStop(0.45, 'rgba(20,10,4,.40)'); g.addColorStop(1, 'rgba(20,10,4,0)');
    sc.fillStyle = g; sc.fillRect(0, 0, 64, 64);
  }
  c.globalAlpha = a; c.drawImage(SHADOW, x - rx, y - ry, rx * 2, ry * 2); c.globalAlpha = 1;
}
const MINX = 40, MAXX = 920, SPEED = 5, STEP = 9; // STEP = 한 걸음 프레임 수

// ───── 장면(골목) 목록. 마을 2·3 도 여기에 장면만 더하면 됨. (설계: design/villages.md 5-2)
//  village : 어느 마을 장면인지 (js/world.js VILLAGES 의 id). 없으면 'v1'
//  bg      : 배경 그림 이름 (assets/village/<bg>.webp). null 이면 tempBg 로 임시 배경을 만듦
//  tempBg  : { from: 빌려 쓸 그림, mirror: 좌우 뒤집기, dark: 어둡게 0~1, tint: 덮을 색 'rgba(..)' }
//  shops   : 건물 { place: main.js 화면 이름, img, x: 가운데, h: 보이는 높이, crop: 그림에서 쓸 칸 [sx,sy,sw,sh] (투명 여백·딸린 그림 잘라냄),
//              need: { beat: 상대 id } 잠금, lockMsg: 잠겼을 때 한 줄 }. img 가 null 이면 이름만 쓴 임시 판자(w 폭)
//  back    : 주인공 뒤 소품 [그림, x, 바닥y, 높이] · front: 주인공 앞 소품
//  groundY : 주인공·로봇 발이 닿는 y. 없으면 512. 배경 그림마다 땅이 시작하는 높이가 달라서(이음 12/2: 시장 432 · 항구 355 · 골목·경기장은 더 위)
//            그림에서 잰 걷는 띠 안, 건물 바닥(gy)에서 40~50 앞에 둠. 땅이 넓게 빈 장면(체육관·경기장·탑 길)은 건물 가까이 — 빈 땅 한가운데 작은 사람은 떠 보임
//  exits   : 화면 끝 길 { side: 'left'|'right', to: 장면 id, label } — 걸어서 넘어감
//            { travel: true } = 버스 정류장(버스 지도를 엶) · need / lockMsg = 잠금 (안 열렸으면 팻말에 자물쇠, 부딪히면 한 줄)
//
//  ★ 이음 그림 자리 (그림이 오면 이 표만 고치면 됨, 코드 안 고침):
//    want: '<이름>' 이라고 적힌 칸 = 아직 안 온 그림의 파일 이름 (assets/village/<이름>.webp, design/art_requests_이음.md).
//    오면 → 장면은 bg: '<이름>' 으로, 건물은 img: '<이름>' + crop 맞춤, 그리고 위 VER 올림. tempBg·want 는 지워도 됨.
//    (없는 그림 이름을 bg·img 에 미리 넣으면 404 가 콘솔 오류로 떠서 시험이 깨짐 → 그래서 want 에 따로 둠)
// sign_ring.webp(이음 새 문 그림, 위 빈 간판에 글자를 코드로 네온처럼) 에서 쓸 칸
const RING_CROP = [33, 33, 496, 494];
const BUS_LOCK = ['골목 챔피언이 되면 버스표를 줘요', 'Win the alley belt to get a bus pass'];
export const SCENES = {
  // ── v1 고철 골목
  street: {
    village: 'v1',
    name: ['마을 거리', 'Main street'], bg: 'village_bg', groundY: 510, // horizon 355 · 길이 화면 폭을 다 차지하는 곳 455~
   
    shops: [
      { place: 'junk', img: 'sign_scrapyard', x: 215, h: 185, crop: [37, 71, 502, 465], name: ['고물상', 'Junkyard'] },
      { place: 'garage', img: 'sign_garage', x: 455, h: 185, crop: [9, 43, 509, 499], name: ['차고', 'Garage'] },
      { place: 'shop', img: 'sign_parts', x: 790, h: 175, crop: [129, 24, 356, 411], name: ['부품 가게', 'Parts Shop'] },
    ],
    back: [['prop_drum', 330, 470, 66], ['prop_lamp', 622, 462, 220]],
    front: [['prop_scrap', 46, 540, 52]],
    // 가로등 옆 세계 챔피언 전시(형 12/4): 무적 금 한 벌 + 받침대 + 명판. 아래 drawChamp 참고
    //   x 가운데 · h 로봇 키(주인공 110) · ped 받침대 그림 [폭, 높이] · top 그림 위에서 로봇 발이 놓이는 줄(윗단 앞 모서리, 0~1)
    //   bot 그림 위에서 받침대 밑바닥 줄(0~1, 그 줄이 groundY) · plaque 명판 [폭, 높이] (받침대 앞 땅에 세움, 아랫단 앞을 가림 — 왕관은 보임)
    //   그림(이음 12/4, art_src/champ/): champ_pedestal 600x300 (윗 90줄은 빈칸) · champ_plaque 520x160 (빈 금테 판, 글자는 코드)
    //   그림을 바꾸면 위 VER 올림. img 를 지우면 코드 자리 그림으로 돌아감
    champ: { x: 680, h: 130, ped: [200, 100], top: 0.385, bot: 0.935, plaque: [150, 46], img: { ped: 'champ_pedestal', plaque: 'champ_plaque' } },
    exits: [
      { side: 'right', to: 'alley', label: ['링 골목', 'Ring alley'] },
      { side: 'left', travel: true, label: ['버스 정류장', 'Bus stop'], img: 'sign_bus', need: { beat: 'c4' }, lockMsg: BUS_LOCK },
    ],
  },
  alley: {
    village: 'v1',
    name: ['링 골목', 'Ring alley'],
    // 한 점 투시 골목(이음). 링 문은 골목 끝 땅선(gy 372, 두 벽 사이 407~559)에 원근 크기로, 주인공은 앞길(FEET)을 걸음
    bg: 'alley_bg', groundY: 504, // 가운데 땅 372~ · 양옆 벽이 끝나는 곳 445~
   
    shops: [
      { place: 'ring', img: 'sign_ring', neon: ['링', 'RING'], x: 483, gy: 372, h: 146, crop: RING_CROP, name: ['링 입구', 'Ring'] },
    ],
    back: [['prop_box', 300, 472, 84]],
    front: [['prop_tire', 922, 542, 92]],
    exits: [{ side: 'left', to: 'street', label: ['마을 거리', 'Main street'] }],
  },
  // ── v2 장터 마을 (이음 그림 12/2). 배경 아래 20%(y 432 아래)는 민무늬 바닥 띠 = 주인공이 걷는 앞길(FEET).
  //    시장 거리: 가운데 비어 있는 시장 골목 끝(소실점 쪽, gy 400)에 정비소를 원근 크기로, 철물점·대장간은 바닥 띠 끝선(gy 436) 양옆에
  //    배경 바꾸기: art_src/v2/market_bg.png 덮어쓰기 → python3 tools/build_village.py → 위 VER 올림 (이 표는 안 고침)
  v2_market: {
    village: 'v2',
    name: ['시장 거리', 'Market street'],
    bg: 'v2/market_bg', floor: 432, groundY: 498, // 돌길 385~ · 민무늬 앞길 432~
   
    shops: [
      { place: 'shop', img: 'v2/sign_hardware', x: 205, gy: 438, h: 165, name: ['철물점', 'Hardware'] },
      { place: 'garage', img: 'v2/sign_repair', x: 482, gy: 398, h: 118, name: ['정비소', 'Repair bay'] },
      { place: 'forge', img: 'v2/sign_forge', x: 790, gy: 438, h: 172, name: ['대장간', 'Forge'] },
    ],
    back: [['v2/prop_crates', 640, 440, 46]],
    front: [['v2/prop_cart', 905, 544, 58]],
    exits: [
      { side: 'left', travel: true, label: ['버스 정류장', 'Bus stop'], img: 'v2/sign_bus' },
      { side: 'right', to: 'v2_gym', label: ['체육관 길', 'Gym road'] },
    ],
  },
  v2_gym: {
    village: 'v2',
    name: ['체육관 길', 'Gym road'],
    bg: 'v2/gym_bg', groundY: 484, // 땅 345~ (넓은 빈 마당 → 건물 앞 가까이)
   
    shops: [
      { place: 'ring', img: 'v2/sign_gym', x: 480, gy: 436, h: 230, name: ['체육관', 'Gym'] },
    ],
    // 연습장(sign_dojo): 기능(place 'dojo')이 아직 없어서 지금은 뒤 소품. 연습장이 생기면 shops 로 옮김
    back: [['v2/sign_dojo', 735, 438, 150], ['v2/prop_pole', 250, 442, 220], ['v2/prop_crates', 175, 440, 48]],
    front: [],
    exits: [{ side: 'left', to: 'v2_market', label: ['시장 거리', 'Market street'] }],
  },
  // ── v3 강철 항구 (이음 그림 12/2). 세 배경 모두 먼 땅선 아래가 거의 민무늬 → floor 로 코드 그늘·보도 줄, 건물 밑에 그늘 타원
  //    배경 바꾸기(항구 거리는 곧 다시 그림): art_src/v3/harbor_bg.png 덮어쓰기 → python3 tools/build_village.py → 위 VER 올림 (이 표는 안 고침)
  //    soon: 기능이 아직 없는 건물 — 누르면 「준비 중」 한 줄만 (스프레이 가게). 탑 입구는 d5 를 이기면 열림(js/tower.js TOWER_NEED 와 같음)
  v3_harbor: {
    village: 'v3',
    name: ['항구 거리', 'Harbor street'],
    // 12/2 둘째 배경(컨테이너·크레인 부두, 양옆이 붐빔): 가운데 빈 부두 끝(gy 366)에 정비소를 원근 크기로, 폐차장·부품 상가는 바닥 띠 끝선(y 442) 앞 양옆에. 컨테이너는 배경에 있어서 소품에서 뺌
    bg: 'v3/harbor_bg', floor: 442, groundY: 502, // 부두 358~ · 양옆 건물이 끝나는 곳 435~
   
    shops: [
      { place: 'junk', img: 'v3/sign_scrapyard', x: 255, gy: 452, h: 160, name: ['폐차장', 'Wrecking yard'] },
      { place: 'garage', img: 'v3/sign_repair', x: 448, gy: 366, h: 92, name: ['정비소', 'Repair bay'] },
      { place: 'shop', img: 'v3/sign_parts', x: 722, gy: 452, h: 112, name: ['부품 상가', 'Parts arcade'] },
    ],
    back: [['v3/prop_buoy', 562, 454, 64]],
    front: [['v3/prop_bollard', 905, 544, 44]],
    exits: [
      { side: 'left', travel: true, label: ['버스 정류장', 'Bus stop'], img: 'v3/sign_bus' },
      { side: 'right', to: 'v3_arena', label: ['경기장 앞', 'Arena plaza'] },
    ],
  },
  v3_arena: {
    village: 'v3',
    name: ['경기장 앞', 'Arena plaza'],
    bg: 'v3/arena_bg', floor: 322, groundY: 486, // 광장 322~ (넓은 빈 광장 → 건물 앞 가까이)
   
    shops: [
      { place: 'ring', tiers: ['t3'], img: 'v3/sign_arena', x: 300, gy: 440, h: 230, name: ['지역 경기장', 'Regional arena'] },
      { place: 'ring', tiers: ['t4'], img: 'v3/sign_dome', x: 680, gy: 440, h: 240, name: ['챔피언 돔', 'Champion dome'],
        need: { beat: 'r5' }, lockMsg: ['지역 챔피언만 들어갈 수 있어요', 'Regional champions only'] },
    ],
    back: [['v3/prop_lamp', 490, 446, 215], ['v3/prop_bollard', 820, 448, 36]],
    front: [['v3/prop_bollard', 140, 546, 44]],
    exits: [
      { side: 'left', to: 'v3_harbor', label: ['항구 거리', 'Harbor street'] },
      { side: 'right', to: 'v3_tower', label: ['탑 가는 길', 'To the tower'] },
    ],
  },
  // 탑 가는 길: 땅 무늬가 바빠서 calm(땅 띠를 살짝 눌러 줌) + 건물에 그림자 테두리. 탑 입구는 먼 탑 발치(gy 384, 원근 크기)
  v3_tower: {
    village: 'v3',
    name: ['탑 가는 길', 'Tower road'],
    bg: 'v3/tower_bg', calm: 358, groundY: 488, // 땅 360~ (넓은 벌판 → 건물 앞 가까이)
   
    shops: [
      { place: 'board', img: 'v3/sign_board', x: 215, gy: 440, h: 125, name: ['전적 게시판', 'Record board'] },
      { place: 'paint', img: 'v3/sign_paint', x: 425, gy: 440, h: 150, name: ['스프레이 가게', 'Spray shop'], soon: true },
      { place: 'tower', img: 'v3/sign_tower', x: 724, gy: 386, h: 128, name: ['탑 입구', 'Tower gate'], need: { beat: 'd5' }, lockMsg: ['동네 챔피언(쇠망치)을 이기면 열려요', 'Beat the town champ (Sledge) to unlock'] },
    ],
    back: [['v3/prop_lamp', 590, 446, 190]],
    front: [],
    exits: [{ side: 'left', to: 'v3_arena', label: ['경기장 앞', 'Arena plaza'] }],
  },
};
export const SHOPS = Object.values(SCENES).flatMap(sc => sc.shops.map(s => ({ ...s, scene: Object.keys(SCENES).find(k => SCENES[k] === sc) })));

const SY = s => s.gy ?? GY; // 건물 바닥 y (원근 골목 끝 건물은 더 위)
function drawProp(c, [n, x, bottom, h]) { const i = img(n); if (!ok(i)) return; const w = h * i.naturalWidth / i.naturalHeight; c.drawImage(i, x - w / 2, bottom - h, w, h); }
function shopW(s) { const cr = s.crop; if (cr) return s.h * cr[2] / cr[3]; if (!s.img) return s.w || s.h; const i = img(s.img); return ok(i) ? s.h * i.naturalWidth / i.naturalHeight : s.h; }
function drawShop(c, s, T, locked) {
  const w = shopW(s), gy = SY(s);
  if (!s.img) { // ★ 그림 자리(s.want): 이음 그림이 오기 전 임시 판자 — 이름만 크게
    c.fillStyle = 'rgba(40,30,24,.82)'; c.fillRect(s.x - w / 2, gy - s.h, w, s.h);
    c.strokeStyle = '#d9b27a'; c.lineWidth = 3; c.setLineDash([10, 7]); c.strokeRect(s.x - w / 2 + 2, gy - s.h + 2, w - 4, s.h - 4); c.setLineDash([]);
    c.fillStyle = '#ffe9c4'; c.textAlign = 'center'; c.font = 'bold 26px "Gowun Dodum", sans-serif'; c.fillText(T(...s.name), s.x, gy - s.h / 2 + 4);
    c.font = '12px "Gowun Dodum", sans-serif'; c.fillStyle = 'rgba(255,233,196,.6)'; c.fillText(T('그림 준비 중', 'art coming'), s.x, gy - s.h / 2 + 28);
  } else {
    const i = img(s.img); if (!ok(i)) return;
    if (s.crop) c.drawImage(i, ...s.crop, s.x - w / 2, gy - s.h, w, s.h); else c.drawImage(i, s.x - w / 2, gy - s.h, w, s.h);
    if (s.img === 'sign_ring') { // 문 위 빈 간판(그림 세로 15% 자리)에 네온 글자. 가만히 (깜빡임 없음)
      const t = T(...(s.neon || s.name)), py = gy - s.h + s.h * 0.15, fs = s.h * 0.12;
      c.save(); c.font = `bold ${fs}px "Gowun Dodum", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      const mw = w * 0.78, tw = c.measureText(t).width; if (tw > mw) c.font = `bold ${fs * mw / tw}px "Gowun Dodum", sans-serif`;
      c.shadowColor = '#ff3fa4'; c.shadowBlur = fs * 0.45; c.fillStyle = '#ff6fbf'; c.fillText(t, s.x, py);
      c.shadowBlur = 0; c.fillStyle = '#fff0f8'; c.fillText(t, s.x, py); c.restore();
    }
    // 다른 마을이 v1 간판 그림을 빌려 쓰는 동안: 진짜 이름을 문 위에 작게 (그림 오면 저절로 빠짐 — want 가 있을 때만)
    if (s.want && s.img !== 'sign_ring') {
      c.font = 'bold 18px "Gowun Dodum", sans-serif'; c.textAlign = 'center';
      const t = T(...s.name), tw = c.measureText(t).width + 20;
      c.fillStyle = 'rgba(20,16,26,.8)'; c.fillRect(s.x - tw / 2, gy - s.h - 4, tw, 26);
      c.fillStyle = '#fff'; c.fillText(t, s.x, gy - s.h + 15);
    }
  }
  if (locked) { c.fillStyle = 'rgba(10,8,16,.45)'; c.fillRect(s.x - w / 2, gy - s.h, w, s.h); c.font = '40px sans-serif'; c.textAlign = 'center'; c.fillText('🔒', s.x, gy - s.h / 2 + 50); }
}
function drawBg(c, sc) {
  c.fillStyle = '#c98a4b'; c.fillRect(0, 0, 960, 540);
  if (sc.bg) { const i = img(sc.bg); if (ok(i)) { c.drawImage(i, 0, 0, 960, 540); if (sc.floor) drawFloor(c, sc.floor); if (sc.calm) drawCalm(c, sc.calm); } return; }
  const t = sc.tempBg, i = img(t.from); if (!ok(i)) return;
  c.save(); if (t.mirror) { c.translate(960, 0); c.scale(-1, 1); } c.drawImage(i, 0, 0, 960, 540); c.restore();
  if (t.dark) { c.fillStyle = `rgba(30,14,30,${t.dark})`; c.fillRect(0, 0, 960, 540); }
  if (t.tint) { c.fillStyle = t.tint; c.fillRect(0, 0, 960, 540); }
}
// 민무늬 바닥 띠(y0 ~ 540)에 코드로 살짝 결: 끝선 아래 그늘 + 소실점(가운데)에서 퍼지는 보도 줄 + 아래로 갈수록 조금 어둡게. 가만히 있음
function drawFloor(c, y0) {
  const H = 540 - y0;
  let g = c.createLinearGradient(0, y0, 0, 540); g.addColorStop(0, 'rgba(40,24,10,.22)'); g.addColorStop(0.18, 'rgba(40,24,10,0)'); g.addColorStop(1, 'rgba(40,24,10,.16)');
  c.fillStyle = g; c.fillRect(0, y0, 960, H);
  c.save(); c.strokeStyle = 'rgba(70,45,25,.13)'; c.lineWidth = 1.5; c.beginPath();
  for (let x = -900; x <= 1860; x += 110) { c.moveTo(480 + (x - 480) * 0.55, y0); c.lineTo(480 + (x - 480) * 1.25, 540); }
  for (const t of [0.22, 0.5, 0.82]) { const y = y0 + H * t; c.moveTo(0, y); c.lineTo(960, y); }
  c.stroke(); c.restore();
}
// 바쁜 땅 무늬(탑 가는 길)를 살짝 눌러 줌: 모래색을 얇게 덮어 결의 대비를 줄이고, 주인공이 걷는 앞길(FEET 둘레)은 조금 더. 가만히 있음
function drawCalm(c, y0) {
  const g = c.createLinearGradient(0, y0, 0, 540);
  g.addColorStop(0, 'rgba(150,108,78,0)'); g.addColorStop(0.35, 'rgba(150,108,78,.30)'); g.addColorStop(0.75, 'rgba(140,100,72,.42)'); g.addColorStop(1, 'rgba(120,84,60,.38)');
  c.fillStyle = g; c.fillRect(0, y0, 960, 540 - y0);
}
// 민무늬·바쁜 땅 위 건물이 떠 보이지 않게 밑에 그늘 타원
function shopShadow(c, s) { const w = shopW(s), gy = SY(s); c.fillStyle = 'rgba(30,18,10,.30)'; c.beginPath(); c.ellipse(s.x, gy - 2, w * 0.56, Math.max(5, s.h * 0.05), 0, 0, 7); c.fill(); }
// 화면 끝 길 안내 팻말 (나무 판 + 화살표). 가만히 있음. 잠긴 길은 어두운 판 + 자물쇠
const exitX = e => e.side === 'right' ? 902 : 58;
function drawExit(c, e, T, locked) {
  const x = exitX(e), y = 330;
  if (e.img) { // 이음 그림 팻말(버스 정류장): 땅에 세우고 위에 작은 이름판
    const i = img(e.img);
    if (ok(i)) { const h = 132, w = h * i.naturalWidth / i.naturalHeight, cx = e.side === 'left' ? Math.max(w / 2 - 6, x) : Math.min(966 - w / 2, x); c.drawImage(i, cx - w / 2, GY + 8 - h, w, h); }
  }
  const txt = (locked ? '🔒 ' : '') + (e.side === 'left' ? '← ' : '') + (e.travel ? '🚌 ' : '') + T(...e.label) + (e.side === 'right' ? ' →' : '');
  if (!e.img) { c.fillStyle = '#3b2414'; c.fillRect(x - 4, y, 8, GY + 8 - y); }
  c.font = 'bold 17px "Gowun Dodum", sans-serif'; c.textAlign = 'center';
  const w = c.measureText(txt).width + 26, bx = Math.max(6 + w / 2, Math.min(954 - w / 2, x));
  c.fillStyle = '#24140a'; c.fillRect(bx - w / 2 - 3, y - 33, w + 6, 40);
  const g = c.createLinearGradient(0, y - 30, 0, y + 4);
  if (locked) { g.addColorStop(0, '#6d6158'); g.addColorStop(1, '#463c35'); } else { g.addColorStop(0, '#b07a45'); g.addColorStop(1, '#7a4f2a'); }
  c.fillStyle = g; c.fillRect(bx - w / 2, y - 30, w, 34);
  c.fillStyle = locked ? '#d8cfc4' : '#ffe9c4'; c.fillText(txt, bx, y - 7);
}
// ── 세계 챔피언 전시 (형 12/4 「현재 세계 챔피언 — 너도 이렇게 될 수 있다!」)
// 무적 금 한 벌을 게임 로봇 그리기(rig)로 한 번 구워 두고 가만히 세워 둠. 주인공이 지나갈 때만 반짝 한 번.
// 명판 이름: 세계 랭킹 1위가 있으면 그 3글자(setChampName), 없으면 「무적」. 걷기·가게 누르기는 안 막음(그림만).
const CHAMP_PARTS = Object.fromEntries(Object.entries({ head: 'mujeok_head', core: 'mujeok_core', armF: 'mujeok_arm', armB: 'mujeok_arm', legs: 'mujeok_legs', batt: 'car_batt' }).map(([k, v]) => [k, { id: v, cond: 100 }]));
const CHAMP_TXT = [['현재 세계 챔피언', 'Current World Champion'], ['너도 이렇게 될 수 있다!', 'You can become this too!'], ['무적', 'Invincible'], ['세계 1위', 'World #1']];
let champName = '', champSpr = null;
export function setChampName(n) { if (typeof n === 'string' && /^[A-Z0-9]{3}$/.test(n)) champName = n; }
function champSprite(R, H) {
  if (!ART.ready) return null; // 부품 그림이 다 와야 구움 (반쯤 온 채 굽지 않게)
  const key = R + ':' + H; if (champSpr && champSpr.key === key) return champSpr;
  const M = 420, m = document.createElement('canvas'); m.width = m.height = M; const mc = m.getContext('2d', { willReadFrequently: true });
  drawRobotAt(mc, CHAMP_PARTS, 210, 320, 1, -1, IDLE, { t: 1000 });
  const d = mc.getImageData(0, 0, M, M).data; let x0 = M, y0 = M, x1 = 0, y1 = 0;
  for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) if (d[(y * M + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 <= x0) return null;
  const s = H / (y1 - y0 + 1), w = (x1 - x0 + 1) * s + 4, h = H + 4;
  const cv = document.createElement('canvas'); cv.width = Math.ceil(w * R); cv.height = Math.ceil(h * R);
  const cc = cv.getContext('2d'); cc.setTransform(R, 0, 0, R, 0, 0); cc.imageSmoothingQuality = 'high';
  drawRobotAt(cc, CHAMP_PARTS, 2 + (210 - x0) * s, 2 + (320 - y0) * s, s, -1, IDLE, { t: 1000 });
  const fx = cv.cloneNode(); // 반짝일 때 쓰는 빈 판
  return (champSpr = { key, cv, fx, w, h });
}
function drawChamp(c, ch, G, T, shine) {
  const [pw, ph] = ch.ped, [lw, lh] = ch.plaque, y0 = G - ph * ch.bot, top = y0 + ph * ch.top, x = ch.x;
  contactShadow(c, x, G - 2, pw * 0.56, 10);
  const pi = ch.img && img(ch.img.ped);
  if (ok(pi)) c.drawImage(pi, x - pw / 2, y0, pw, ph);
  else { // 자리 그림: 녹슨 고철 받침대 (이음 그림 오기 전)
    const g = c.createLinearGradient(0, top, 0, G); g.addColorStop(0, '#7a5236'); g.addColorStop(1, '#3d281a');
    c.fillStyle = '#2a1a10'; c.fillRect(x - pw / 2 - 2, top - 2, pw + 4, G - top + 2);
    c.fillStyle = g; c.fillRect(x - pw / 2, top, pw, G - top);
    c.fillStyle = '#a0734c'; c.fillRect(x - pw / 2, top, pw, 5);
    c.fillStyle = 'rgba(160,90,40,.45)'; for (const [a, b, r] of [[0.12, 0.55, 5], [0.86, 0.4, 4], [0.7, 0.85, 6], [0.25, 0.9, 3]]) { c.beginPath(); c.arc(x - pw / 2 + pw * a, top + (G - top) * b, r, 0, 7); c.fill(); }
    c.fillStyle = '#c9a25a'; for (const a of [0.06, 0.94]) for (const b of [0.3, 0.8]) { c.beginPath(); c.arc(x - pw / 2 + pw * a, top + (G - top) * b, 2.2, 0, 7); c.fill(); }
  }
  const sp = champSprite(c.getTransform().a, ch.h);
  if (sp) {
    let src = sp.cv;
    if (shine >= 0) { // 금빛 띠가 한 번 스쳐 지나감 (로봇 모양 안에서만)
      const f = sp.fx.getContext('2d'), W = sp.fx.width, H = sp.fx.height, bx = -W * 0.4 + shine * W * 1.8;
      f.globalCompositeOperation = 'source-over'; f.clearRect(0, 0, W, H); f.drawImage(sp.cv, 0, 0);
      f.globalCompositeOperation = 'source-atop';
      const g = f.createLinearGradient(bx - W * 0.25, 0, bx + W * 0.1, H); g.addColorStop(0, 'rgba(255,250,220,0)'); g.addColorStop(0.5, 'rgba(255,250,220,.55)'); g.addColorStop(1, 'rgba(255,250,220,0)');
      f.fillStyle = g; f.fillRect(0, 0, W, H); f.globalCompositeOperation = 'source-over'; src = sp.fx;
    }
    c.drawImage(src, x - sp.w / 2, top + 3 - sp.h, sp.w, sp.h);
  }
  // 명판: 받침대 앞 땅에 세움 (아랫단 앞을 가리고 윗단 왕관은 보이게)
  const py = G - 10, li = ch.img && img(ch.img.plaque);
  if (ok(li)) c.drawImage(li, x - lw / 2, py - lh / 2, lw, lh);
  else {
    c.fillStyle = '#7a5a1a'; c.fillRect(x - lw / 2 - 1, py - lh / 2 - 1, lw + 2, lh + 2);
    c.fillStyle = '#e8bd45'; c.fillRect(x - lw / 2, py - lh / 2, lw, lh);
    c.fillStyle = '#24170c'; c.fillRect(x - lw / 2 + 3, py - lh / 2 + 3, lw - 6, lh - 6);
  }
  // 두 줄: 「현재 세계 챔피언 · 세계 1위: ABC(또는 무적)」 / 「너도 이렇게 될 수 있다!」
  const lines = [[`${T(...CHAMP_TXT[0])} · ${champName ? `${T(...CHAMP_TXT[3])}: ${champName}` : T(...CHAMP_TXT[2])}`, '#ffd23f', 'bold'], [T(...CHAMP_TXT[1]), '#fff1c9', '']];
  c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
  lines.forEach(([t, col, wt], i) => {
    let fs = 11; c.font = `${wt} ${fs}px "Gowun Dodum", sans-serif`; const mw = lw * 0.8, tw = c.measureText(t).width;
    if (tw > mw) { fs *= mw / tw; c.font = `${wt} ${fs}px "Gowun Dodum", sans-serif`; }
    c.fillStyle = col; c.fillText(t, x, py + (i - 0.5) * 13);
  });
  c.restore();
}
// 그림 이름 모으기 (미리 받기용)
const sceneImgs = sc => [sc.bg, ...(sc.champ && sc.champ.img ? Object.values(sc.champ.img) : []), sc.tempBg?.from, ...sc.shops.map(s => s.img), ...sc.exits.map(e => e.img), ...sc.back.map(p => p[0]), ...sc.front.map(p => p[0])].filter(Boolean);
// 그 마을 장면 그림만 받기 (버스 지도를 열 때 갈 마을 것도 이걸로)
export function preloadVillage(vid) { for (const sc of Object.values(SCENES)) if (villageOfScene(sc) === vid) sceneImgs(sc).forEach(img); }
const DEFAULT_LOCK = ['아직 못 가요', 'Not yet'];
const SOON = ['준비 중이에요', 'Coming soon'];

export class Village {
  constructor(save, cb) {
    this.save = save; this.cb = cb;
    this.scene = SCENES[save.vscene] ? save.vscene : 'street';
    preloadVillage(villageOfScene(this.sc)); // 지금 마을 것만 (마을 셋 배경을 다 받지 않음)
    [HERO.idle, ...HERO.walk].forEach(img); loadHero();
    this.x = save.vx ?? 480; this.face = 1; this.walk = 0; this.t = 0; this.dist = 0; // dist = 이번에 걸은 거리(걷기 그림 넘기기)
    this.goal = null; this.goalShop = null; this.goalExit = null; // 눌러서 걷기: 목표 x, 도착하면 들어갈 가게/넘어갈 길
    this.msg = null; // 잠긴 길·건물에 부딪혔을 때 한 줄 { txt, x, y, until } — 가만히 떠 있다가 사라짐
    this.bot = { x: this.x - 70, f: 1, ph: 0 };
    // 캔버스 글자는 웹폰트 조각이 안 와 있으면 □ 로 나옴 → 이름표 글자 미리 받기
    if (document.fonts) document.fonts.load('bold 19px "Gowun Dodum"', SHOPS.map(s => s.name.join('') + (s.neon || []).join('') + (s.lockMsg || []).join('') + '들어가기 Enter▼·그림 준비 중art coming').join('') + Object.values(SCENES).map(sc => sc.name.join('') + sc.exits.map(e => e.label.join('') + (e.lockMsg || []).join('')).join('')).join('') + '←→🚧준비 중Coming soon: ' + DEFAULT_LOCK.join('') + SOON.join('') + CHAMP_TXT.flat().join('')).then(() => { this.bg = null; }).catch(() => { });
  }
  get sc() { return SCENES[this.scene]; }
  get village() { return villageById(villageOfScene(this.sc)); }
  open(o) { return needMet(o.need, this.save); }
  say(o, x, y, icon = '🔒') { // 잠김(·준비 중) 한 줄 (같은 것에 계속 부딪히는 동안은 소리 한 번)
    const txt = o.lockMsg || DEFAULT_LOCK;
    if (!this.msg || this.msg.txt !== txt || this.t > this.msg.until) sfx.bad();
    this.msg = { txt, x, y, icon, until: this.t + 150 };
  }
  near() { return this.sc.shops.find(s => Math.abs(this.x - s.x) < shopW(s) / 2 - 24) || null; }
  enter(s = this.near()) {
    if (!s) return;
    this.goal = null; this.goalShop = null; this.goalExit = null; this.walk = 0;
    if (!this.open(s)) return this.say(s, s.x, SY(s) - s.h - 40);
    if (s.soon) return this.say({ lockMsg: SOON }, s.x, SY(s) - s.h - 40, '🚧');
    this.save.vx = Math.round(this.x); this.save.vscene = this.scene;
    sfx.click(); this.cb.enter(s.place, s);
  }
  // 화면 좌표(960x540)를 눌렀을 때: 건물이면 그 앞까지 걸어가서 들어감, 아니면 거기까지 걷기
  tap(x, y) {
    // 화면 끝 팻말(판자 또는 기둥)을 누르면 그 길로 걸어가서 넘어감 — 팻말이 건물과 겹쳐도 팻말이 먼저 (버스 정류장 ↔ 고물상)
    const onSign = e => (Math.abs(x - exitX(e)) < 70 && y > 290 && y < 345) || (Math.abs(x - exitX(e)) < 30 && y > 280);
    let e = this.sc.exits.find(onSign);
    const s = !e && this.sc.shops.find(s => Math.abs(x - s.x) < shopW(s) / 2 && y > SY(s) - s.h && y < Math.max(SY(s), GY) + 10);
    if (!e && !s) e = this.sc.exits.find(e => Math.abs(x - exitX(e)) < 70 && y > 280);
    this.goal = e ? (e.side === 'right' ? MAXX : MINX) : Math.max(MINX, Math.min(MAXX, s ? s.x : x)); this.goalShop = s || null; this.goalExit = e || null;
    if (s && Math.abs(this.x - s.x) < 6) this.enter(s);
  }
  // 길로 나가기: 잠겼으면 한 줄, 버스 정류장이면 버스 지도, 아니면 옆 장면
  exit(e) {
    this.goal = null; this.goalShop = null; this.goalExit = null; this.walk = 0;
    if (!this.open(e)) return this.say(e, exitX(e), 280);
    if (e.travel) {
      // 지도를 닫고 돌아왔을 때 키를 누르고 있어도 바로 다시 열리지 않게 끝에서 한 발 떨어뜨림
      this.x = e.side === 'left' ? MINX + 40 : MAXX - 40; this.save.vx = this.x; this.save.vscene = this.scene;
      sfx.click(); return this.cb.travel && this.cb.travel();
    }
    this.go(e);
  }
  // 다른 장면(골목)으로: 반대쪽 끝에서 나타남
  go(e) {
    this.scene = e.to; this.save.vscene = e.to; this.goal = null; this.goalShop = null; this.goalExit = null;
    this.x = e.side === 'right' ? MINX + 10 : MAXX - 10; this.save.vx = this.x;
    this.bot.x = this.x - this.face * 70; this.bg = null; sfx.step();
  }
  update(h, edges) {
    this.t++;
    // 가게에서 막 나왔으면(업데이트가 한동안 멈췄었으면) 그 순간 눌린 키는 무시 — 나가기 Enter 로 바로 다시 들어가지 않게
    const now = performance.now(), back = now - (this.lastNow || 0) > 150; this.lastNow = now;
    if (back) { this.prevA = h.lp; return; }
    const okKey = edges.includes('ok') || (h.lp && !this.prevA);
    this.prevA = h.lp;
    let dx = h.l ? -1 : h.r ? 1 : 0;
    if (dx) { this.goal = null; this.goalShop = null; this.goalExit = null; }
    else if (this.goal != null) {
      const d = this.goal - this.x;
      if (Math.abs(d) <= SPEED) { this.x = this.goal; const s = this.goalShop, e = this.goalExit; this.goal = null; this.goalShop = null; this.goalExit = null; if (s) return this.enter(s); if (e) return this.exit(e); }
      else dx = Math.sign(d);
    }
    // 끝에서 그 방향으로 계속 걸으면 다음 골목으로
    if (dx) { const e = this.sc.exits.find(e => (e.side === 'right' && dx > 0 && this.x >= MAXX) || (e.side === 'left' && dx < 0 && this.x <= MINX)); if (e) return this.exit(e); }
    if (dx) {
      this.face = dx; this.x = Math.max(MINX, Math.min(MAXX, this.x + dx * SPEED));
      if (++this.walk % STEP === 0) sfx.step();
      this.dist += SPEED;
    } else { this.walk = 0; this.dist = 0; }
    if (okKey && !dx) this.enter();
    // 로봇은 뒤를 따라옴
    const tx = this.x - this.face * 70, bd = tx - this.bot.x;
    if (Math.abs(bd) > 1) this.bot.f = bd > 0 ? 1 : -1;
    this.bot.x += bd * 0.12; this.bot.ph = Math.abs(bd) > 2 ? this.bot.ph + 0.3 : 0;
    // 챔피언 앞을 지나가는 순간 한 번 반짝 (가만히 서 있으면 다시 안 함)
    const ch = this.sc.champ, nearC = !!ch && Math.abs(this.x - ch.x) < 40;
    if (nearC && !this.champNear && dx) this.shineT = this.t;
    this.champNear = nearC;
  }
  draw(c, T, parts, now) {
    // 움직이지 않는 배경·건물·뒤 소품은 한 장으로 구워 둠 (그림이 다 오면 다시 굽기)
    const R = c.getTransform().a, key = R + ':' + loaded + ':' + this.scene + ':' + T('', 'en'), sc = this.sc;
    if (!this.bg || this.bgKey !== key) {
      const b = document.createElement('canvas'); b.width = Math.round(960 * R); b.height = Math.round(540 * R);
      const bc = b.getContext('2d'); bc.setTransform(R, 0, 0, R, 0, 0); bc.imageSmoothingQuality = 'high';
      drawBg(bc, sc);
      for (const s of sc.shops) {
        if (sc.floor || sc.calm) shopShadow(bc, s);
        if (sc.calm) { bc.save(); bc.shadowColor = 'rgba(15,8,4,.7)'; bc.shadowBlur = 10; } // 바쁜 땅에서 간판 테두리가 묻히지 않게
        drawShop(bc, s, T, !this.open(s));
        if (sc.calm) bc.restore();
      }
      for (const p of sc.back) drawProp(bc, p);
      for (const e of sc.exits) drawExit(bc, e, T, !this.open(e));
      this.bg = b; this.bgKey = key;
    }
    c.drawImage(this.bg, 0, 0, 960, 540);
    // 가까운 가게: 이름표 (가만히)
    const s = this.near();
    if (s) {
      const label = !this.open(s) ? '🔒 ' + T(...s.name) : s.soon ? T(`${s.name[0]} · 준비 중`, `${s.name[1]} · Coming soon`) : T(`${s.name[0]} · 들어가기`, `${s.name[1]} · Enter`);
      c.font = 'bold 19px "Gowun Dodum", sans-serif'; c.textAlign = 'center';
      const w = c.measureText(label).width + 28, y = SY(s) - s.h - 8 - (s.want && s.img && s.img !== 'sign_ring' ? 26 : 0); // 빌린 간판 위 이름표와 안 겹치게
      c.fillStyle = 'rgba(20,16,26,.88)'; c.fillRect(s.x - w / 2, y - 26, w, 32);
      c.strokeStyle = '#ffd23f'; c.lineWidth = 2; c.strokeRect(s.x - w / 2, y - 26, w, 32);
      c.fillStyle = '#ffd23f'; c.fillText('▼ ' + label, s.x, y - 3);
    }
    // 잠김 한 줄 (가만히 떠 있다가 시간이 되면 사라짐 — 움직임 없음)
    const m = this.msg;
    if (m && this.t <= m.until) {
      const txt = m.icon + ' ' + T(...m.txt);
      c.font = 'bold 20px "Gowun Dodum", sans-serif'; c.textAlign = 'center';
      const w = c.measureText(txt).width + 32, bx = Math.max(8 + w / 2, Math.min(952 - w / 2, m.x)), y = m.y;
      c.fillStyle = 'rgba(20,16,26,.92)'; c.fillRect(bx - w / 2, y - 28, w, 38);
      c.strokeStyle = '#ff9f1c'; c.lineWidth = 2; c.strokeRect(bx - w / 2, y - 28, w, 38);
      c.fillStyle = '#ffe9c4'; c.fillText(txt, bx, y - 2);
    }
    // 로봇(뒤) → 주인공 → 앞 소품
    const bw = Math.sin(this.bot.ph), G = groundOf(sc);
    if (sc.champ) { const k = this.t - (this.shineT ?? -999); drawChamp(c, sc.champ, G, T, k < 40 ? k / 40 : -1); }
    // 로봇은 주인공보다 한 발 뒤(위)에 서고, 둘 다 발밑에 부드러운 그늘 (발이 그늘에 닿아 있어야 땅에 선 걸로 보임)
    contactShadow(c, this.bot.x, G - 3, 30, 8, 0.9);
    drawRobotAt(c, parts, this.bot.x, G - 4, 0.5, this.bot.f, this.bot.ph ? P({ lF: [0.32 + bw * 0.4, -0.4], lB: [-0.3 - bw * 0.4, -0.2] }) : IDLE, { t: now, attach: this.save.attach });
    const moving = this.walk > 0, H = HERO, n = H.walk.length;
    // 걷기 그림은 걸은 거리로 넘김(한 바퀴 = stride px) → 빨리 걸으면 빨리 넘어가고 발이 안 미끄러짐
    const fi = moving ? Math.floor(this.dist / (H.stride / n)) % n : 0, hn = moving ? H.walk[fi] : H.idle, hi = img(hn);
    // 옛 그림(두 장, 다리 모양이 거의 같음)일 때만 한 걸음마다 아주 조금 통통(2px) + 앞으로 기울임. 발은 그늘에서 안 떨어져 보이게 낮게 (12/2 형 「다리 벌린 채 떠서 다녀」)
    const ph = moving ? (this.dist % (H.stride / n)) / (H.stride / n) : 0, lift = moving ? Math.sin(ph * Math.PI) * H.bob : 0, lean = moving ? H.lean : 0;
    const sole = H.drawH * (H.sole[hn] ?? H.soleAll ?? 1); // 그림 위에서 신발 밑창까지 (나머지 아래는 투명)
    this.pose = { img: hn.split('/').pop(), frame: fi, frames: n, lift, footY: G - lift, groundY: G, botY: G - 4 }; // 시험용: 걷기 그림이 넘어가는지 · 발이 땅에 있는지
    contactShadow(c, this.x, G, 30, 8);
    if (ok(hi)) {
      const w = H.drawH * hi.naturalWidth / hi.naturalHeight;
      c.save(); c.translate(this.x, G - lift); c.rotate(lean * this.face);
      if (H.side && this.face < 0 && (moving || H.idleSide)) c.scale(-1, 1);
      c.drawImage(hi, -w / 2, -sole, w, H.drawH); c.restore();
    }
    for (const p of sc.front) drawProp(c, p);
    if (!document.body.classList.contains('touch') && document.body.dataset.mode === 'town') { // 차고·가게 판이 열려 있으면(menu) 판 밑으로 비치지 않게 안 그림
      c.font = '14px "Gowun Dodum", sans-serif'; c.textAlign = 'center'; c.fillStyle = 'rgba(255,255,255,.75)';
      c.fillText(T('← → 걷기 · ↑ / Enter 들어가기 · 가게를 눌러도 돼요', '← → walk · ↑ / Enter to go in · or click a shop'), 480, 532);
    }
  }
}
