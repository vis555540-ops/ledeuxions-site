// 마을 표 (design/villages.md 5-1). 그림·화면 코드 없음 → node 시험에서도 읽힘.
// 장면(SCENES)은 village.js, 리그(TIERS)·상대(CAREER)·부품(PARTS)은 data.js 에 그대로.
// 열림은 저장에 새 칸을 두지 않고 save.beaten 에서 계산 → 옛 저장·?allclear 저장도 그대로 따라옴.
//
// 길거리 상대 n4~n7 은 아직 data.js 에 없어서 표에 안 넣음(M8 때 더함).
export const VILLAGES = [
  {
    id: 'v1', name: ['고철 골목', 'Scrap Alley'],
    tiers: ['t1'],                 // 이 마을 링에 나오는 리그
    start: 'street', startX: 480,  // 버스에서 내리는 장면·자리
    unlock: null,                  // 처음부터
    bgm: 'town',
    stock: ['can_head', 'drum_core', 'pipe_arm', 'cart_legs', 'aa_pack',
      'traffic_head', 'visor_head', 'fridge_core', 'spring_arm', 'iron_arm', 'pogo_legs', 'moto_batt'],
    crateNext: 0.1,                // 고물상 상자에 다음 마을 부품이 섞일 확률 (M5)
    npcs: ['n1', 'n2', 'n3'],
    card: 'v1/card',               // 버스 지도 카드 그림 (assets/village/v1/card.webp). null 이면 color 카드
    color: '#c98a4b',              // 카드 그림 없을 때 카드 바탕색
    desc: ['고물 동네. 여기서 시작.', 'Where it all starts.'],
  },
  {
    id: 'v2', name: ['장터 마을', 'Market Town'], tiers: ['t2'],
    start: 'v2_market', startX: 120,
    unlock: { beat: 'c4' },        // save.beaten.c4 → 열림
    bgm: 'town2',                  // 곡이 없으면 'town'
    stock: ['@v1', 'dome_head', 'boiler_core', 'piston_arm', 'drill_arm', 'rocket_legs', 'car_batt',
      'kettle_head', 'washer_core', 'ladle_arm'], // '@v1' = 그 마을 물건 전부
    crateNext: 0.1, npcs: [], card: 'v2/card', color: '#5f9fd0',
    desc: ['시장과 체육관. 대장간이 있다.', 'Market and gym. Has a forge.'],
    lockMsg: ['골목 챔피언(보일러 대장)을 이기면 열려요', 'Beat the alley champ (Boiler Boss) to unlock'],
  },
  {
    id: 'v3', name: ['강철 항구', 'Steel Harbor'], tiers: ['t3', 't4'],
    start: 'v3_harbor', startX: 120,
    unlock: { beat: 'd5' },
    bgm: 'town3',
    stock: ['@v2', 'safe_core', 'tread_legs', 'solar_panel', 'buoy_head', 'engine_core', 'anchor_arm'],
    crateNext: 0, npcs: [], card: 'v3/card', color: '#2f3f6e',
    desc: ['항구 공단. 큰 경기장과 탑.', 'Harbor works. The arena and the tower.'],
    lockMsg: ['동네 챔피언(쇠망치)을 이기면 열려요', 'Beat the town champ (Sledge) to unlock'],
  },
];
export const villageById = id => VILLAGES.find(v => v.id === id);
// need = { beat: 상대 id } (마을 unlock · 길 · 건물 공통). 없으면 늘 열림.
export const needMet = (need, save) => !need || !!(save && save.beaten && save.beaten[need.beat]);
export const villageUnlocked = (v, save) => needMet(v.unlock, save);
export const stockOf = v => [...new Set(v.stock.flatMap(s => s[0] === '@' ? stockOf(villageById(s.slice(1))) : [s]))];
// ── M5: 가게·고물상 상자를 마을별로 (villages.md 4-2). 이미 가진 부품은 그대로(저장 안 건드림).
// 상자 부품 = 그 마을 가게 물건 + crateNext 확률로 다음 마을에서만 파는 부품(「운 좋으면」). 값 싼 것일수록 잘 나옴.
export function crateStock(v) {
  const here = stockOf(v), nv = VILLAGES[VILLAGES.indexOf(v) + 1];
  return { here, next: nv ? stockOf(nv).filter(id => !here.includes(id)) : [] };
}
export function pickCratePart(v, r, price) {
  const { here, next } = crateStock(v);
  const pool = next.length && r() < (v.crateNext || 0) ? next : here;
  const w = pool.map(id => 1 / Math.pow(price(id), 0.8));
  let x = r() * w.reduce((a, b) => a + b), i = 0; while ((x -= w[i]) > 0 && i < pool.length - 1) i++;
  return pool[i];
}
export const villageOfTier = tid => VILLAGES.find(v => v.tiers.includes(tid));
// 장면 → 마을 id ('village' 칸이 없으면 v1: 옛 장면 street·alley)
export const villageOfScene = sc => (sc && sc.village) || 'v1';
