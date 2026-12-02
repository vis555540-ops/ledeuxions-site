// 데이터: 부품 · 상대 · 동네 사람들. 모두 우리가 지은 것.
// 원칙(형 11/26): 고철 로봇도 고수 손이면 1등 — 부품 차이는 최대 +30~40% 안쪽, 막기·회피 판정은 부품과 무관.

export const SLOTS = ['head', 'core', 'armF', 'armB', 'legs', 'batt'];
export const SLOT_TYPE = { head: 'head', core: 'core', armF: 'arm', armB: 'arm', legs: 'legs', batt: 'batt' };
export const SLOT_NAME = {
  head: ['머리', 'Head'], core: ['몸통', 'Core'], armF: ['앞팔', 'Front arm'], armB: ['뒷팔', 'Back arm'],
  legs: ['다리', 'Legs'], batt: ['배터리', 'Battery'],
};

// st: hp 체력, arm 장갑, pow 힘, spd 속도, wt 무게(1=보통), mob 기동, sen 감각(게이지), bat 충전
// sp: 필살기 {cmd, mv}  (팔: 약손=앞팔, 강손=뒷팔 / 다리: 발)   su: 초필살(배터리)
export const PARTS = {
  // ── 머리
  can_head:     { type: 'head', name: ['깡통 머리', 'Tin Can Head'], price: 40, st: { hp: 8, arm: 2, sen: 0 }, vis: { s: 'can', c: '#9aa3a8', a: '#ffd23f' }, desc: ['통조림 깡통. 눈은 병뚜껑.', 'A soup can. Bottle-cap eyes.'] },
  traffic_head: { type: 'head', name: ['신호등 머리', 'Signal Head'], price: 140, st: { hp: 8, arm: 3, sen: 3 }, vis: { s: 'traffic', c: '#2b2b2b', a: '#ffcc00' }, desc: ['게이지가 잘 찬다.', 'Fills the power meter faster.'] },
  dome_head:    { type: 'head', name: ['안테나 돔', 'Antenna Dome'], price: 180, st: { hp: 8, arm: 3, sen: 5 }, vis: { s: 'dome', c: '#7fd3e6', a: '#ff4f6d' }, desc: ['전파를 잘 잡는다. 게이지 최고.', 'Best meter gain.'] },
  visor_head:   { type: 'head', name: ['용접 가면 머리', 'Welder Visor'], price: 190, st: { hp: 12, arm: 4, sen: 1 }, vis: { s: 'visor', c: '#3d4a52', a: '#ff8a1f' }, desc: ['단단하다.', 'Tough.'] },
  // 12/2 상대 전용 (가게·탑에 안 나옴, 보스가 아니라 보상도 없음): 거울 머리 = 반짝거울(c3)·거울왕(r4). 그림 art_src/parts_v4_raw/head_mirror.png
  mirror_head:  { type: 'head', foeOnly: ['c3', 'r4'], name: ['거울 머리', 'Mirror Head'], price: 180, st: { hp: 8, arm: 3, sen: 5 }, vis: { s: 'dome', c: '#b9d6e8', a: '#c77dff' }, desc: ['반짝이는 거울. 눈이 부시다.', 'A shiny mirror. Dazzling.'] },
  // 12/2 최종 보스 무적(w5) 금색 로봇 (이음 그림 out5). 무적을 이기면 넷 다(팔 둘) 받음 → 형: 「무적 같은 로봇을 만들 수 있게」
  mujeok_head:  { type: 'head', bossOnly: 'w5', name: ['무적 황금 머리', 'Invincible Gold Head'], price: 260, st: { hp: 11, arm: 4, sen: 2 }, vis: { s: 'visor', c: '#d9a92a', a: '#5ff2ff' }, desc: ['세계 챔피언의 머리. 눈이 빛난다.', 'The world champion\'s head. Eyes that glow.'] },
  kettle_head:  { type: 'head', name: ['주전자 머리', 'Kettle Head'], price: 170, st: { hp: 10, arm: 4, sen: 2 }, vis: { s: 'can', c: '#d9822b', a: '#3a3a3a' }, desc: ['주둥이가 코. 고르게 좋다.', 'The spout is the nose. Well-rounded.'] },
  buoy_head:    { type: 'head', name: ['부표 머리', 'Buoy Head'], price: 200, st: { hp: 12, arm: 3, sen: 3 }, vis: { s: 'traffic', c: '#c8402f', a: '#ffd23f' }, desc: ['꼭대기 등이 깜빡. 잘 버티고 게이지도 찬다.', 'Lamp on top. Sturdy, fills the meter.'] },
  // ── 몸통
  drum_core:    { type: 'core', name: ['드럼통 몸통', 'Oil Drum Core'], price: 60, st: { hp: 60, arm: 4 }, vis: { s: 'drum', c: '#3f7cac', a: '#e8e2d0' }, desc: ['녹슨 기름통. 의외로 튼튼.', 'Rusty oil drum. Sturdier than it looks.'] },
  fridge_core:  { type: 'core', name: ['냉장고 몸통', 'Fridge Core'], price: 220, st: { hp: 66, arm: 6, sen: 2 }, vis: { s: 'fridge', c: '#e9eef0', a: '#ff6b6b' }, desc: ['자석이 붙어 있다.', 'Comes with fridge magnets.'] },
  safe_core:    { type: 'core', name: ['금고 몸통', 'Safe Core'], price: 350, st: { hp: 70, arm: 7, mob: -2 }, vis: { s: 'safe', c: '#4c6b5c', a: '#d4b25a' }, desc: ['무겁고 단단하다.', 'Heavy and hard.'] },
  boiler_core:  { type: 'core', name: ['보일러 몸통', 'Boiler Core'], price: 300, st: { hp: 60, arm: 5, pow: 2 }, vis: { s: 'boiler', c: '#b8733a', a: '#f3d36b' }, desc: ['김이 나면 힘이 난다.', 'Steam means power.'] },
  // 12/2 상대 전용: 공구함 몸통 = 철가방(d1). 그림 art_src/parts_v4_raw/torso_toolbox.png
  toolbox_core: { type: 'core', foeOnly: ['d1'], name: ['공구함 몸통', 'Toolbox Core'], price: 220, st: { hp: 66, arm: 6, sen: 2 }, vis: { s: 'fridge', c: '#8d969b', a: '#b8652f' }, desc: ['철물점 공구함. 묵직하다.', 'A hardware-store toolbox. Hefty.'] },
  mujeok_core:  { type: 'core', bossOnly: 'w5', name: ['무적 황금 몸통', 'Invincible Gold Core'], price: 400, st: { hp: 66, arm: 6, pow: 1 }, vis: { s: 'boiler', c: '#d9a92a', a: '#7a5a1a' }, desc: ['어깨 관절이 달린 금 갑옷.', 'Gold armor with shoulder joints.'] },
  washer_core:  { type: 'core', name: ['세탁기 몸통', 'Washer Core'], price: 280, st: { hp: 70, arm: 7, mob: 2 }, vis: { s: 'fridge', c: '#b9c2c6', a: '#5f9fd0' }, desc: ['둥근 유리문. 가벼운 몸통.', 'Round glass door. A light core.'] },
  engine_core:  { type: 'core', name: ['배 엔진 몸통', 'Ship Engine Core'], price: 330, st: { hp: 68, arm: 6, pow: 1 }, vis: { s: 'boiler', c: '#8a5a34', a: '#c9a227' }, desc: ['굵은 관과 톱니. 금고와 보일러 사이.', 'Thick pipes and gears. Between Safe and Boiler.'] },
  // ── 팔 (앞·뒤 어느 쪽에도)
  pipe_arm:     { type: 'arm', name: ['수도관 팔', 'Pipe Arm'], price: 50, st: { pow: 0, spd: 0, wt: 1, arm: 1 }, sp: { cmd: '236', mv: 'lunge' }, vis: { s: 'pipe', c: '#8d969b', a: '#c9a227' }, desc: ['필살: ↓↘→+손  고철 스트레이트', 'Special: ↓↘→+P Scrap Straight'] },
  spring_arm:   { type: 'arm', name: ['용수철 팔', 'Spring Arm'], price: 170, st: { pow: -1, spd: 3, wt: 0.9 }, sp: { cmd: '236', mv: 'springshot' }, vis: { s: 'spring', c: '#c0c6c9', a: '#e84a3c' }, desc: ['필살: ↓↘→+손  용수철 주먹 (날아감)', 'Special: ↓↘→+P Spring Shot (projectile)'] },
  piston_arm:   { type: 'arm', name: ['피스톤 팔', 'Piston Arm'], price: 240, st: { pow: 3, spd: -1, wt: 1.25, arm: 2 }, sp: { cmd: '623', mv: 'pistonup' }, vis: { s: 'piston', c: '#596670', a: '#ffd23f' }, desc: ['필살: →↓↘+손  피스톤 어퍼 (대공)', 'Special: →↓↘+P Piston Upper (anti-air)'] },
  drill_arm:    { type: 'arm', name: ['드릴 팔', 'Drill Arm'], price: 260, st: { pow: 2, spd: 0, wt: 1.15 }, sp: { cmd: '214', mv: 'drill' }, vis: { s: 'drill', c: '#d9a441', a: '#6d7a80' }, desc: ['필살: ↓↙←+손  드릴 돌진 (여러 번 맞음)', 'Special: ↓↙←+P Drill Rush (multi-hit)'] },
  iron_arm:     { type: 'arm', name: ['다리미 팔', 'Steam Iron Arm'], price: 200, st: { pow: 2, spd: 0, wt: 1.1 }, sp: { cmd: '236', mv: 'steam' }, vis: { s: 'iron', c: '#4aa3d8', a: '#e9eef0' }, desc: ['필살: ↓↘→+손  증기 다림질 (넘어뜨림)', 'Special: ↓↘→+P Steam Press (knockdown)'] },
  ladle_arm:    { type: 'arm', name: ['국자 팔', 'Ladle Arm'], price: 220, st: { pow: 1, spd: 0, wt: 1, arm: 1 }, sp: { cmd: '623', mv: 'ladlescoop' }, vis: { s: 'pipe', c: '#b8652f', a: '#e0a060' }, desc: ['필살: →↓↘+손  국자 퍼올리기 (대공)', 'Special: →↓↘+P Ladle Scoop (anti-air)'] },
  anchor_arm:   { type: 'arm', name: ['닻 팔', 'Anchor Arm'], price: 340, st: { pow: 3, spd: -1, wt: 1.3, arm: 4 }, sp: { cmd: '214', mv: 'anchorhook' }, vis: { s: 'piston', c: '#8d969b', a: '#b8652f' }, desc: ['필살: ↓↙←+손  닻 걸기 (끌어당김)', 'Special: ↓↙←+P Anchor Hook (pull in)'] },
  // 보스 전용 (가게에 안 나옴 · 쇠망치 관장을 이기면 받음). 그림은 이음 쇠망치 팔(art_src/parts_v4_raw/hammer_arm.png)
  hammer_arm:   { type: 'arm', bossOnly: 'd5', name: ['쇠망치 팔', 'Sledgehammer Arm'], price: 380, st: { pow: 4, spd: -2, wt: 1.4, arm: 2 }, sp: { cmd: '236', mv: 'sledge' }, vis: { s: 'piston', c: '#7a5a44', a: '#b8652f' }, desc: ['필살: ↓↘→+손  쇠망치 내려치기. 느리고 묵직하다', 'Special: ↓↘→+P Sledge Smash. Slow and heavy'] },
  // 12/2 보스 전용 셋 (이음 그림 art_src/parts_v4_raw/claw_arm·cannon_arm·talon_leg.png). 집게 = 쇠망치 뒷손, 대포·발톱 = 강철대공
  claw_arm:     { type: 'arm', bossOnly: 'd5', name: ['집게 팔', 'Claw Arm'], price: 320, st: { pow: 2, spd: 0, wt: 1.2, arm: 1 }, sp: { cmd: '236', mv: 'clawgrab' }, vis: { s: 'piston', c: '#8a5a3c', a: '#6d7a80' }, desc: ['필살: ↓↘→+손  집게 붙잡기 (잡기)', 'Special: ↓↘→+P Claw Grab (grab)'] },
  cannon_arm:   { type: 'arm', bossOnly: 'r5', name: ['어깨 대포 팔', 'Shoulder Cannon Arm'], price: 400, st: { pow: 2, spd: 0, wt: 1.25, arm: 2 }, sp: { cmd: '236', mv: 'cannon' }, vis: { s: 'piston', c: '#5a7088', a: '#2a2f36' }, desc: ['필살: ↓↘→+손  어깨 대포 (멀리 쏨)', 'Special: ↓↘→+P Shoulder Cannon (long range)'] },
  mujeok_arm:   { type: 'arm', bossOnly: 'w5', name: ['무적 황금 팔', 'Invincible Gold Arm'], price: 360, st: { pow: 3, spd: -1, wt: 1.3, arm: 2 }, sp: { cmd: '623', mv: 'goldupper' }, vis: { s: 'piston', c: '#d9a92a', a: '#7a5a1a' }, desc: ['필살: →↓↘+손  황금 어퍼 (대공). 두꺼운 금 장갑', 'Special: →↓↘+P Golden Uppercut (anti-air). Thick gold gauntlet'] },
  // ── 다리
  cart_legs:    { type: 'legs', name: ['카트 바퀴 다리', 'Cart Wheel Legs'], price: 50, st: { hp: 6, mob: 0 }, sp: { cmd: '236', mv: 'cartdash' }, vis: { s: 'cart', c: '#a7b0b5', a: '#333' }, desc: ['필살: ↓↘→+발  카트 돌진', 'Special: ↓↘→+K Cart Charge'] },
  pogo_legs:    { type: 'legs', name: ['스카이콩콩 다리', 'Pogo Legs'], price: 190, st: { hp: 6, mob: 2 }, sp: { cmd: '623', mv: 'pogokick' }, vis: { s: 'pogo', c: '#e0e4e6', a: '#3ab07a' }, desc: ['필살: →↓↘+발  콩콩 하늘차기 (대공)', 'Special: →↓↘+K Pogo Sky Kick (anti-air)'] },
  tread_legs:   { type: 'legs', name: ['궤도 다리', 'Tread Legs'], price: 300, st: { hp: 12, arm: 2, mob: -3 }, sp: { cmd: '236', mv: 'treadpush' }, vis: { s: 'tread', c: '#4b5358', a: '#2a2a2a' }, desc: ['필살: ↓↘→+발  궤도 밀치기 (한 대 버팀)', 'Special: ↓↘→+K Tread Shove (armored)'] },
  rocket_legs:  { type: 'legs', name: ['로켓 다리', 'Rocket Legs'], price: 260, st: { hp: 6, mob: 3 }, sp: { cmd: '214', mv: 'rocketkick' }, vis: { s: 'rocket', c: '#d64545', a: '#ffd23f' }, desc: ['필살: ↓↙←+발  로켓 킥. 대시가 길다.', 'Special: ↓↙←+K Rocket Kick. Longer dash.'] },
  talon_legs:   { type: 'legs', bossOnly: 'r5', name: ['강철 발톱 다리', 'Steel Talon Legs'], price: 380, st: { hp: 12, arm: 2, mob: -2 }, sp: { cmd: '236', mv: 'talonstomp' }, vis: { s: 'tread', c: '#5a7088', a: '#2a2f36' }, desc: ['필살: ↓↘→+발  발톱 밟기 (중단)', 'Special: ↓↘→+K Talon Stomp (overhead)'] },
  mujeok_legs:  { type: 'legs', bossOnly: 'w5', name: ['무적 황금 다리', 'Invincible Gold Legs'], price: 360, st: { hp: 12, arm: 2, mob: -2 }, sp: { cmd: '236', mv: 'goldshove' }, vis: { s: 'tread', c: '#d9a92a', a: '#7a5a1a' }, desc: ['필살: ↓↘→+발  황금 밀치기 (한 대 버팀)', 'Special: ↓↘→+K Golden Shove (armored)'] },
  // ── 배터리 (초필살)
  aa_pack:      { type: 'batt', name: ['건전지 묶음', 'AA Bundle'], price: 40, st: { bat: 0 }, su: 'rush', vis: { s: 'aa', c: '#d9b23a', a: '#222' }, desc: ['초필살: ↓↘→↓↘→+손  건전지 난타', 'Super: ↓↘→↓↘→+P Battery Barrage'] },
  car_batt:     { type: 'batt', name: ['자동차 배터리', 'Car Battery'], price: 230, st: { bat: 1, hp: 6 }, su: 'shock', vis: { s: 'car', c: '#262a2d', a: '#e84a3c' }, desc: ['초필살: 방전 폭발 (가까이 큰 한 방)', 'Super: Discharge Blast (close, huge)'] },
  moto_batt:    { type: 'batt', name: ['오토바이 배터리', 'Scooter Battery'], price: 150, st: { bat: 3, hp: 3 }, su: 'rush', vis: { s: 'moto', c: '#f2c230', a: '#222' }, desc: ['게이지가 빨리 찬다. 초필살: 건전지 난타', 'Faster meter. Super: Battery Barrage'] },
  solar_panel:  { type: 'batt', name: ['태양광 판', 'Solar Panel'], price: 260, st: { bat: 2 }, su: 'beam', vis: { s: 'solar', c: '#2e5aa8', a: '#9ad1ff' }, desc: ['초필살: 햇빛 광선 (멀리)', 'Super: Sunbeam (long range)'] },
};

export const STARTER = { head: 'can_head', core: 'drum_core', armF: 'pipe_arm', armB: 'pipe_arm', legs: 'cart_legs', batt: 'aa_pack' };

// ── 리그 사다리 (체급 = 무게 한도). 낮은 리그는 한도가 낮아 무거운 로봇으로 초보를 짓밟지 못함.
//    한도는 상위 리그로 갈수록 오른다. 처음 로봇 무게 ≈ 8.6kg. (무게 계산 = js/scrap.js physics().M)
export const TIERS = [
  { id: 't1', name: ['뒷골목', 'Back Alley'], cap: 10,  bg: 'alley',  desc: ['동네 골목 링. 가벼운 고철끼리.', 'Alley ring. Light scrap only.'] },
  { id: 't2', name: ['동네 리그', 'Town League'], cap: 13, bg: 'town', desc: ['동네 체육관 리그. 조금 더 무겁게.', 'The town gym league. A bit heavier.'] },
  { id: 't3', name: ['지역 대회', 'Regional'], cap: 17, bg: 'arena', desc: ['지역 격투 대회. 묵직한 빌드 허용.', 'Regional arena. Heavy builds allowed.'] },
  { id: 't4', name: ['챔피언십', 'Championship'], cap: 26, bg: 'dome', desc: ['전국·세계 챔피언십. 무게 제한 사실상 없음.', 'The championship. Weight is basically unlimited.'] },
];
export const tierOf = id => TIERS.find(t => t.id === id);

// 손 조절 칸 (12/2 균형, design/balance_20261202.md) — 부품 숫자가 아니라 컴퓨터의 손:
//   sharp : 그 리그 기준(ai.js TIER_TUNE.lv)에 더하는 날카로움. + 더 날카롭게(반응·막기·응징·콤보·견제·필살), − 무디게
//   ai    : 그 상대만의 손(ai.js STYLES 칸을 덮어씀). 보스 넷은 여기서 한 계단씩 올라감: 골목 → 동네 → 지역(고수만큼) → 세계(고수 위)
//   rage  : 보스 「진심」 — 체력이 at 밑으로 내려가면 그 판 끝까지 ai 손으로 (화면에 한 줄 뜸)
//   tough : 보스 몸집 { hp, dmg } 배율 (세계 챔피언만 체력 1.15). easy 는 반대로 처음 상대 봐주기
export const CAREER = [
  // ───────── 1단계 · 뒷골목 (한도 10kg)
  { id: 'c1', tier: 't1', owner: ['민재', 'Minjae'], robot: ['탁탁이', 'Tak-Tak'], style: 'rusher', paint: '#e25b3a', prize: 150,
    // 처음 상대 봐주기: hp·dmg 배율 + 실력(ai: 반응 느리게·덜 막고·덜 응징). 1단계 앞쪽만, 보스·2단계부터는 그대로
    easy: { hp: 0.7, dmg: 0.6, ai: { react: 28, pGuard: 0.1, pAA: 0.1, pPunish: 0.2, combo: 0.1, mashOut: 0.1, poke: 0.035, special: 0.003, throw: 0.008, dash: 0.01 } },
    parts: { head: 'can_head', core: 'drum_core', armF: 'pipe_arm', armB: 'pipe_arm', legs: 'cart_legs', batt: 'aa_pack' },
    pre: ['민재: "고물로 만든 거야? 나도 그래! 근데 내 건 더 빨라!"', 'Minjae: "Made from junk? Me too! But mine\'s faster!"'],
    win: ['민재: "으아, 다음엔 바퀴 기름칠하고 온다!"', 'Minjae: "Argh, next time I\'m oiling my wheels!"'],
    lose: ['민재: "빠른 게 최고지! 막는 법부터 배워 와~"', 'Minjae: "Speed wins! Learn to block first~"'],
    style_desc: ['돌격형 — 계속 밀고 들어온다', 'Rusher — keeps pushing in'] },
  { id: 'c2', tier: 't1', owner: ['순옥 할머니', 'Grandma Sunok'], robot: ['금고씨', 'Mr. Lockbox'], style: 'turtle', paint: '#6b8f71', prize: 220,
    easy: { hp: 0.8, dmg: 0.8, ai: { react: 21, pGuard: 0.4, pAA: 0.2, pPunish: 0.45, combo: 0.3, mashOut: 0.35, throw: 0.01 } },
    parts: { head: 'visor_head', core: 'safe_core', armF: 'pipe_arm', armB: 'piston_arm', legs: 'tread_legs', batt: 'car_batt' },
    pre: ['순옥 할머니: "우리 금고씨는 한 번도 안 열렸단다. 호호."', 'Grandma Sunok: "My Mr. Lockbox has never been cracked. Hoho."'],
    win: ['순옥 할머니: "어머나, 열렸네! 떡 하나 먹고 가렴."', 'Grandma Sunok: "Oh my, it opened! Have a rice cake, dear."'],
    lose: ['순옥 할머니: "기다릴 줄 알아야 문이 열려요~"', 'Grandma Sunok: "You must wait for the door to open, dear~"'],
    style_desc: ['수비형 — 막고 버티다 한 방', 'Turtle — blocks, then hits hard'] },
  { id: 'c3', tier: 't1', owner: ['하나·두리', 'Hana & Duri'], robot: ['반짝거울', 'Mirrorbell'], style: 'counter', paint: '#c77dff', prize: 300,
    easy: { hp: 1, dmg: 0.95, ai: { react: 16, pGuard: 0.52, pPunish: 0.68, combo: 0.5 } },
    parts: { head: 'mirror_head', core: 'fridge_core', armF: 'spring_arm', armB: 'pipe_arm', legs: 'pogo_legs', batt: 'moto_batt' }, // 12/2 머리: 안테나 돔 → 거울 머리(이름 맞춤)
    pre: ['하나: "헛손질하면" 두리: "그대로 돌려줄게!"', 'Hana: "Swing and miss," Duri: "and we hit back!"'],
    win: ['두리: "거울이 깨졌어…" 하나: "닦으면 돼!"', 'Duri: "The mirror cracked…" Hana: "We\'ll polish it!"'],
    lose: ['하나·두리: "헛손질 금지~!"', 'Hana & Duri: "No whiffing allowed~!"'],
    style_desc: ['반격형 — 헛치면 바로 받아친다', 'Counter-puncher — punishes whiffs'] },
  { id: 'c4', tier: 't1', boss: true, owner: ['왕발 형님', 'Big-Foot Bro'], robot: ['보일러 대장', 'Boiler Boss'], style: 'boss', paint: '#ff7b00', prize: 600,
    ai: { react: 14, pGuard: 0.5, pPunish: 0.8, poke: 0.035, combo: 0.6, special: 0.012, read: 1 },
    title: ['골목 챔피언', 'Alley Champion'], reward: 'boiler_core',
    parts: { head: 'visor_head', core: 'boiler_core', armF: 'iron_arm', armB: 'piston_arm', legs: 'tread_legs', batt: 'car_batt' },
    pre: ['왕발 형님: "이 골목 링은 십 년째 내 거다. 김 좀 빼 줄까?"', 'Big-Foot Bro: "This alley ring\'s been mine for ten years. Want to let off some steam?"'],
    win: ['왕발 형님: "…허허. 네 깡통, 심장이 있구나. 챔피언 벨트다."', 'Big-Foot Bro: "…Heh. Your tin can\'s got heart. The belt is yours."'],
    lose: ['왕발 형님: "무거운 주먹은 피하는 거다, 꼬마야."', 'Big-Foot Bro: "Heavy fists are for dodging, kid."'],
    style_desc: ['보스 · 강타형 — 느리지만 한 방이 크다. 버티며 들어옴', 'Boss · Slugger — slow, huge hits, armored'] },

  // ───────── 2단계 · 동네 리그 (한도 13kg)
  { id: 'd1', tier: 't2', owner: ['철물점 민호', 'Minho the hardware guy'], robot: ['철가방', 'Toolbox'], style: 'rusher', paint: '#2a9d8f', prize: 220,
    sharp: -0.1, // 12/2 공구함 몸통(냉장고와 같은 숫자, 필살만 다름)이라 고수 승률 89→92 → 손 조금 날카롭게
    parts: { head: 'traffic_head', core: 'toolbox_core', armF: 'iron_arm', armB: 'pipe_arm', legs: 'cart_legs', batt: 'moto_batt' }, // 12/2 몸통: 냉장고 → 공구함(이름 맞춤)
    pre: ['민호: "나사 하나 안 빠지게 조였어. 가 보자고!"', 'Minho: "Torqued every bolt tight. Let\'s go!"'],
    win: ['민호: "허, 나보다 손이 좋네. 인정!"', 'Minho: "Heh, better hands than me. Respect!"'],
    lose: ['민호: "밀어붙이는 데는 못 당하지!"', 'Minho: "Nobody out-pushes me!"'],
    style_desc: ['돌격형 — 쉴 틈 없이 들어온다', 'Rusher — relentless pressure'] },
  { id: 'd2', tier: 't2', owner: ['세탁소집 수지', 'Suji from the laundromat'], robot: ['탈수기', 'Spin Cycle'], style: 'turtle', paint: '#457b9d', prize: 260,
    sharp: 0.1, // 12/2 이름 맞춤: 냉장고 → 세탁기 몸통(더 단단·가벼움)이라 손을 조금 날카롭게 해 승률 그대로
    parts: { head: 'visor_head', core: 'washer_core', armF: 'pipe_arm', armB: 'piston_arm', legs: 'tread_legs', batt: 'car_batt' },
    pre: ['수지: "다 돌 때까지 기다려. 그다음 한 방이야."', 'Suji: "Wait for the spin to finish. Then one big hit."'],
    win: ['수지: "탈수가 덜 됐나 보다. 잘하네!"', 'Suji: "Guess the spin cut short. Nicely done!"'],
    lose: ['수지: "성급하면 구겨져요~"', 'Suji: "Rush it and you\'ll crease~"'],
    style_desc: ['수비형 — 막고 버티다 반격', 'Turtle — blocks, then counters'] },
  { id: 'd3', tier: 't2', owner: ['택배 로보', 'Robo the courier'], robot: ['로켓보이', 'Rocketboy'], style: 'speedy', paint: '#e9c46a', prize: 240,
    sharp: 0.6,
    parts: { head: 'dome_head', core: 'fridge_core', armF: 'spring_arm', armB: 'piston_arm', legs: 'rocket_legs', batt: 'moto_batt' },
    pre: ['로보: "오늘 50집 돌았어. 다리 근육 자신 있다!"', 'Robo: "50 drop-offs today. My legs are warmed up!"'],
    win: ['로보: "빠른 것도 소용없네, 참."', 'Robo: "Speed wasn\'t enough, huh."'],
    lose: ['로보: "못 잡겠지? 다음 배송 간다!"', 'Robo: "Can\'t catch me! Next delivery!"'],
    style_desc: ['속도형 — 치고 빠진다, 날아다님', 'Speedy — hit and run, airborne'] },
  { id: 'd4', tier: 't2', owner: ['피시방 현수', 'Hyunsu from the PC room'], robot: ['콤보킹', 'Combo King'], style: 'counter', paint: '#9b5de5', prize: 300,
    parts: { head: 'dome_head', core: 'fridge_core', armF: 'drill_arm', armB: 'spring_arm', legs: 'pogo_legs', batt: 'moto_batt' },
    pre: ['현수: "프레임 다 외웠어. 헛치면 바로 콤보 들어간다."', 'Hyunsu: "Memorized every frame. Whiff and eat a combo."'],
    win: ['현수: "…프레임 지식도 손이 받쳐줘야 하는구나."', 'Hyunsu: "…Frame data still needs the hands to back it up."'],
    lose: ['현수: "그 틈! 그거라니까!"', 'Hyunsu: "That gap! I told you!"'],
    style_desc: ['반격형 — 헛손질을 콤보로 응징', 'Counter — punishes whiffs with combos'] },
  { id: 'd5', tier: 't2', boss: true, owner: ['체육관 관장', 'Gym Master Kang'], robot: ['쇠망치', 'Sledge'], style: 'boss', paint: '#bc4b2b', prize: 800,
    ai: { react: 12, pGuard: 0.63, pPunish: 0.88, pAA: 0.6, poke: 0.05, combo: 0.8, special: 0.022 },
    title: ['동네 챔피언', 'Town Champion'], reward: ['hammer_arm', 'claw_arm'],
    // 소개 그림(boss_hammer_robot): 녹슨 드럼통 몸 + 한 손 집게 + 한 손 쇠망치 → 드럼통 몸통 · 앞팔 쇠망치 · 뒷팔 집게(12/2 이음 그림, 드릴 붙잡기와 같은 잡기)
    parts: { head: 'visor_head', core: 'drum_core', armF: 'hammer_arm', armB: 'claw_arm', legs: 'tread_legs', batt: 'car_batt' },
    pre: ['관장: "우리 체육관 벨트는 쉽게 안 넘어간다. 와 봐."', 'Gym Master: "This gym\'s belt doesn\'t change hands easily. Come on."'],
    win: ['관장: "손맛이 좋아졌구나. 동네 챔피언이다."', 'Gym Master: "Your hands have grown. Town Champion you are."'],
    lose: ['관장: "기본기 더 다지고 와라."', 'Gym Master: "Drill the fundamentals and come back."'],
    style_desc: ['보스 · 강타형 — 묵직한 압박, 버티며 응징', 'Boss · Slugger — heavy pressure, armored punishes'] },

  // ───────── 3단계 · 지역 대회 (한도 17kg)
  { id: 'r1', tier: 't3', owner: ['공사장 덕배', 'Deokbae the builder'], robot: ['불도저', 'Bulldozer'], style: 'rusher', paint: '#e76f51', prize: 360,
    sharp: -1.3,
    parts: { head: 'visor_head', core: 'safe_core', armF: 'piston_arm', armB: 'piston_arm', legs: 'tread_legs', batt: 'car_batt' },
    pre: ['덕배: "길을 밀어 버리는 게 내 일이지. 너도 밀어 줄게."', 'Deokbae: "I clear roads for a living. I\'ll clear you too."'],
    win: ['덕배: "단단한 것도 틈이 있구나."', 'Deokbae: "Even the solid stuff has a seam."'],
    lose: ['덕배: "무게에 깔렸지?"', 'Deokbae: "Crushed under the weight, eh?"'],
    style_desc: ['돌격형 — 무겁게 밀어붙이는 철벽', 'Rusher — a heavy rolling wall'] },
  { id: 'r2', tier: 't3', owner: ['육상선수 서아', 'Seoa the sprinter'], robot: ['섬광', 'Flash'], style: 'speedy', paint: '#f4a261', prize: 340,
    sharp: 1.0,
    parts: { head: 'dome_head', core: 'fridge_core', armF: 'spring_arm', armB: 'piston_arm', legs: 'rocket_legs', batt: 'solar_panel' },
    pre: ['서아: "눈으로 따라올 수 있겠어?"', 'Seoa: "Think you can even track me?"'],
    win: ['서아: "반응 속도 좋은데. 졌다 인정."', 'Seoa: "Good reactions. I\'ll take the loss."'],
    lose: ['서아: "봤지? 아니, 못 봤겠지!"', 'Seoa: "See that? No—you didn\'t!"'],
    style_desc: ['속도형 — 광속 압박, 용수철 주먹·피스톤 어퍼', 'Speedy — blinding pressure, spring shots and piston uppers'] },
  { id: 'r3', tier: 't3', owner: ['금은방 할아버지', 'Grandpa goldsmith'], robot: ['철옹성', 'Ironhold'], style: 'turtle', paint: '#588157', prize: 380,
    sharp: -0.1,
    parts: { head: 'visor_head', core: 'safe_core', armF: 'pipe_arm', armB: 'iron_arm', legs: 'tread_legs', batt: 'car_batt' },
    pre: ['할아버지: "내 금고는 아직 안 털렸다네."', 'Grandpa: "Nobody\'s cracked my vault yet."'],
    win: ['할아버지: "허허, 자물쇠가 열렸군."', 'Grandpa: "Hoho, the lock gave way."'],
    lose: ['할아버지: "서두르면 손해를 본다네."', 'Grandpa: "Haste costs you, young one."'],
    style_desc: ['수비형 — 뚫기 힘든 철벽, 한 방이 묵직', 'Turtle — hard to crack, heavy counter'] },
  { id: 'r4', tier: 't3', owner: ['게임 스트리머 레오', 'Leo the streamer'], robot: ['거울왕', 'Mirror King'], style: 'counter', paint: '#b5179e', prize: 420,
    sharp: -0.25, // 12/2 거울 머리로 서툰 10→13 → 손 조금 날카롭게
    parts: { head: 'mirror_head', core: 'fridge_core', armF: 'drill_arm', armB: 'piston_arm', legs: 'pogo_legs', batt: 'solar_panel' }, // 12/2 머리: 안테나 돔 → 거울 머리(이름 맞춤)
    pre: ['레오: "구독자들 보고 있어. 멋지게 받아쳐 줄게!"', 'Leo: "My subs are watching. I\'ll counter in style!"'],
    win: ['레오: "클립 됐다… 내가 지는 클립이."', 'Leo: "That\'s a clip… of me losing."'],
    lose: ['레오: "받아치기 교과서 가즈아!"', 'Leo: "Textbook counter, let\'s goooo!"'],
    style_desc: ['반격형 — 날카로운 받아치기와 대공', 'Counter — sharp punishes and anti-airs'] },
  { id: 'r5', tier: 't3', boss: true, owner: ['지역 챔피언 태산', 'Regional champ Taesan'], robot: ['강철대공', 'Steel Titan'], style: 'boss', paint: '#5a7088', prize: 1200,
    ai: { react: 11, pGuard: 0.57, pPunish: 0.88, pAA: 0.7, poke: 0.065, combo: 0.85, special: 0.028, dash: 0.03, smart: 0.2, gc: 0.08, ex: 0.35, throw: 0.035 },
    rage: { at: 0.4, ai: { poke: 0.1, special: 0.045 } },
    title: ['지역 챔피언', 'Regional Champion'], reward: ['cannon_arm', 'talon_legs'],
    // 소개 그림(boss_taedae_robot): 어깨에 긴 대포 + 새 발톱 다리 → 앞팔 어깨 대포 · 뒷팔 피스톤 · 강철 발톱 다리 (12/2 이음 그림)
    parts: { head: 'visor_head', core: 'safe_core', armF: 'cannon_arm', armB: 'piston_arm', legs: 'talon_legs', batt: 'car_batt' },
    pre: ['태산: "지역 벨트를 노린다고? 각오는 됐나."', 'Taesan: "After the regional belt? Are you ready for this?"'],
    win: ['태산: "졌다. 넌 전국으로 가라."', 'Taesan: "I lost. Go on to the national stage."'],
    lose: ['태산: "아직 멀었다. 기본과 무게를 다스려라."', 'Taesan: "Not yet. Master the basics and your weight."'],
    style_desc: ['보스 · 강타형 — 거대하고 영리하다', 'Boss · Slugger — huge and clever'] },

  // ───────── 4단계 · 챔피언십 (한도 26kg, 사실상 무제한)
  { id: 'w1', tier: 't4', owner: ['폐차장 강철', 'Gangchul the scrapper'], robot: ['폭주기관차', 'Runaway Train'], style: 'rusher', paint: '#d00000', prize: 600,
    sharp: -1.0, // 12/2 이름 맞춤: 금고 → 배 엔진 몸통(기관차 = 증기 엔진). 승률 그대로라 손은 그대로
    parts: { head: 'visor_head', core: 'engine_core', armF: 'piston_arm', armB: 'drill_arm', legs: 'tread_legs', batt: 'car_batt' },
    pre: ['강철: "멈추는 법을 안 배웠다. 비켜!"', 'Gangchul: "Never learned how to stop. Move!"'],
    win: ['강철: "탈선했군. 네가 이겼다."', 'Gangchul: "Derailed. You win."'],
    lose: ['강철: "기관차 앞에 서면 안 되지."', 'Gangchul: "Don\'t stand in front of a train."'],
    style_desc: ['돌격형 — 멈추지 않는 압박', 'Rusher — pressure that never stops'] },
  { id: 'w2', tier: 't4', owner: ['드론 조종사 비나', 'Bina the drone pilot'], robot: ['음속', 'Sonic'], style: 'speedy', paint: '#ffba08', prize: 580,
    sharp: 1.7,
    parts: { head: 'dome_head', core: 'fridge_core', armF: 'spring_arm', armB: 'piston_arm', legs: 'rocket_legs', batt: 'solar_panel' },
    pre: ['비나: "하늘은 내 거야. 쫓아올 수 있어?"', 'Bina: "The sky\'s mine. Can you keep up?"'],
    win: ['비나: "격추됐네. 잘하는데."', 'Bina: "Shot down. You\'re good."'],
    lose: ['비나: "상공에서 보자고!"', 'Bina: "See you from above!"'],
    style_desc: ['속도형 — 공중 지배, 끊임없는 견제', 'Speedy — air dominance, endless pokes'] },
  { id: 'w3', tier: 't4', owner: ['은행 경비 철민', 'Cheolmin the guard'], robot: ['난공불락', 'Fortress'], style: 'turtle', paint: '#386641', prize: 640,
    sharp: -0.2,
    parts: { head: 'visor_head', core: 'safe_core', armF: 'iron_arm', armB: 'piston_arm', legs: 'tread_legs', batt: 'car_batt' },
    pre: ['철민: "뚫은 사람 아직 없어. 해 봐."', 'Cheolmin: "Nobody\'s broken through yet. Try."'],
    win: ['철민: "…경비 실패다. 인정."', 'Cheolmin: "…Security breached. Fair."'],
    lose: ['철민: "벽은 안 무너진다."', 'Cheolmin: "The wall holds."'],
    style_desc: ['수비형 — 거의 안 열리는 요새', 'Turtle — a fortress that rarely opens'] },
  { id: 'w4', tier: 't4', owner: ['프로게이머 유나', 'Yuna the pro'], robot: ['반사신경', 'Reflex'], style: 'counter', paint: '#7209b7', prize: 720,
    sharp: 0.0,
    parts: { head: 'dome_head', core: 'fridge_core', armF: 'piston_arm', armB: 'drill_arm', legs: 'pogo_legs', batt: 'moto_batt' },
    pre: ['유나: "손 푸는 중. 진심 내도 될까?"', 'Yuna: "Just warming up. Mind if I go serious?"'],
    win: ['유나: "졌다. 진짜 강하네 너."', 'Yuna: "I lost. You\'re genuinely strong."'],
    lose: ['유나: "반응 속도로는 안 져."', 'Yuna: "I don\'t lose reaction battles."'],
    style_desc: ['반격형 — 거의 다 받아친다', 'Counter — punishes almost everything'] },
  { id: 'w5', tier: 't4', boss: true, owner: ['무패의 챔피언', 'The undefeated champion'], robot: ['무적', 'Invincible'], style: 'boss', paint: '#ffd60a', prize: 2500, // paint 는 표시 색(칠 안 함: 무적 그림은 noTint)
    ai: { react: 10, pGuard: 0.48, pPunish: 0.84, pAA: 0.8, poke: 0.08, combo: 0.88, special: 0.035, dash: 0.04, smart: 0.18, gc: 0.08, ex: 0.4, throw: 0.045 },
    rage: { at: 0.5, ai: { poke: 0.12, special: 0.06, react: 9 } }, tough: { hp: 1.15, dmg: 1 }, // 12/2 금 몸통이 보일러보다 힘 1 약해(금 몸통 낀 막누르기 균형) 체력 1.1 → 1.15 로 메움
    // 12/2 소개 그림(boss_mujeok_robot) 그대로 금색 로봇: 옛 고철(용접 가면·보일러·피스톤·궤도)에 금칠만 하던 것 → 무적 전용 금 부품 넷.
    // 보상: 태양광 판 → 금 부품 다(머리·몸통·팔 둘·다리) 한 번에. rewardKey 가 새것이라 전에 무적을 이긴 사람도 다음에 이기면 받음
    title: ['세계 챔피언', 'World Champion'], reward: ['mujeok_head', 'mujeok_core', 'mujeok_arm', 'mujeok_arm', 'mujeok_legs'], rewardKey: 'w5gold', hard: 1,
    parts: { head: 'mujeok_head', core: 'mujeok_core', armF: 'mujeok_arm', armB: 'mujeok_arm', legs: 'mujeok_legs', batt: 'car_batt' },
    pre: ['챔피언: "여기까지 온 고철은 네가 처음이다. 끝을 보자."', 'Champion: "No scrap robot ever made it this far. Let\'s see the end."'],
    win: ['챔피언: "무적이 깨졌다. 세계는 이제 네 것이다."', 'Champion: "The invincible has fallen. The world is yours."'],
    lose: ['챔피언: "실력은 진짜다. 한 번 더 와라."', 'Champion: "Your skill is real. Come once more."'],
    style_desc: ['보스 · 최종 — 모든 걸 읽고 응징한다', 'Boss · Final — reads and punishes everything'] },
];

// 각 리그 보스 (칭호·고철 도전 판정에 씀)
export const BOSSES = CAREER.filter(c => c.boss);
export const careerByTier = tid => CAREER.filter(c => c.tier === tid);

// 동네 길거리 도전자 (눈 마주치면 덤빔)
export const NPCS = [
  { id: 'n1', name: ['배달원 경수', 'Courier Kyungsu'], robot: ['총알배송', 'Express'], style: 'speedy', paint: '#2ec4b6', tx: 9, ty: 10, face: 'down', sight: 4, prize: 60,
    parts: { head: 'can_head', core: 'drum_core', armF: 'spring_arm', armB: 'pipe_arm', legs: 'rocket_legs', batt: 'moto_batt' },
    hi: ['경수: "배달 중이지만… 한 판은 빠르게 가능!"', 'Kyungsu: "On a delivery… but a quick round? Sure!"'],
    bye: ['경수: "배달 늦겠다! 다음에 또!"', 'Kyungsu: "I\'m gonna be late! Later!"'] },
  { id: 'n2', name: ['학원 끝난 지우', 'Jiwoo after class'], robot: ['숙제로봇', 'Homework-Bot'], style: 'rusher', paint: '#ffbe0b', tx: 21, ty: 6, face: 'left', sight: 5, prize: 50,
    parts: { head: 'traffic_head', core: 'drum_core', armF: 'pipe_arm', armB: 'iron_arm', legs: 'cart_legs', batt: 'aa_pack' },
    hi: ['지우: "숙제 대신 로봇 만들었어! 덤벼!"', 'Jiwoo: "Built a robot instead of homework! Fight me!"'],
    bye: ['지우: "…숙제하러 갈게."', 'Jiwoo: "…Guess I\'ll go do homework."'] },
  { id: 'n3', name: ['편의점 도윤', 'Doyun the clerk'], robot: ['냉장칸', 'Coldcase'], style: 'turtle', paint: '#8ecae6', tx: 20, ty: 13, face: 'left', sight: 4, prize: 70,
    parts: { head: 'visor_head', core: 'fridge_core', armF: 'pipe_arm', armB: 'pipe_arm', legs: 'cart_legs', batt: 'car_batt' },
    hi: ['도윤: "쉬는 시간 10분. 그 안에 끝내자."', 'Doyun: "Ten-minute break. Let\'s finish fast."'],
    bye: ['도윤: "아, 다시 계산대로…"', 'Doyun: "Ugh, back to the counter…"'] },
];

export const JUNK = [
  ['녹슨 숟가락', 'Rusty spoon'], ['고무 오리', 'Rubber duck'], ['찌그러진 주전자', 'Dented kettle'],
  ['한 짝 남은 양말', 'A lonely sock'], ['고장 난 라디오', 'Broken radio'], ['병뚜껑 한 줌', 'Handful of bottle caps'],
];
