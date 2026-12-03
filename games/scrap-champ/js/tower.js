// 탑 규칙 (design/tower.md 1·6절). 화면 코드 없음 → node 시험에서도 읽힘. 화면은 js/towerui.js.
// 서버 없이 도는 판: 층마다 넣어 둔 로봇(js/towerbots.js). 서버가 붙으면 사람 로봇이 같은 자리에 들어간다(plan T6~T9).
import { CLASSES, classOf, classCap } from './ghost.js';
import { towerBlock, blockSeed, weekNo, BLOCK, floorOf } from './towerbots.js';

// 🚨 게임 안 탑 이름은 이 한 줄뿐. 형이 「무한의 탑」으로 정하면 여기만 고친다. (그림 안에는 이름 글자가 없음)
export const TOWER_NAME = ['랭킹의 탑', 'Tower of Ranks'];

export const TOWER_NEED = { beat: 'd5' };          // 동네 챔피언(쇠망치)을 이겨 강철 항구에 오면 바로 열림
export const CLASS_NAME = { 1: ['동네 체급', 'Town class'], 2: ['지역 체급', 'Regional class'], 3: ['챔피언십 체급', 'Championship class'] };
export { CLASSES, classOf, classCap, BLOCK, floorOf };

// ── 층이 오를수록 내 쪽 조건 (컴퓨터는 60층에서 멈춤)
// 정비 시간 20 → 15 → 10초: tower.md 「60·80·100층」 을 60층부터 15초, 100층부터 10초로 읽음. 라운드 60 → 50초는 80층부터.
export const repairTime = f => f >= 100 ? 10 : f >= 60 ? 15 : 20;
export const roundSecs = f => f >= 80 ? 50 : 60;
// ── 보상: 돈 안 받음, 뽑기 없음. 층 상금은 리그 다시 붙기쯤(40 + 층×2, 상한 200)
export const floorPrize = f => Math.min(200, 40 + f * 2);
export const TOWER_TITLES = [10, 25, 50, 100];
// 묶음을 처음 깰 때마다 정해진 차례로 하나씩 열리는 스프레이 색 (무작위 아님). 다 열리면 더 없음.
export const TOWER_PAINTS = [
  { c: '#7a4a2a', name: ['녹 갈색', 'Rust Brown'] }, { c: '#4f6d7a', name: ['탑 철판색', 'Tower Plate'] }, { c: '#c0c6c9', name: ['닦은 양철', 'Polished Tin'] },
  { c: '#1f2a44', name: ['한밤 남색', 'Midnight Navy'] }, { c: '#b08d57', name: ['놋쇠', 'Brass'] }, { c: '#5b8c5a', name: ['이끼 초록', 'Moss Green'] },
  { c: '#a23e48', name: ['굴뚝 벽돌', 'Chimney Brick'] }, { c: '#e0e4e6', name: ['구름 흰색', 'Cloud White'] }, { c: '#3d3d3d', name: ['그을음', 'Soot'] },
  { c: '#d4b25a', name: ['종 금색', 'Bell Gold'] }, { c: '#6a4c93', name: ['보자기 보라', 'Kerchief Purple'] }, { c: '#00a6a6', name: ['항구 청록', 'Harbor Teal'] },
];

// ── 저장 칸 save.tower (옛 저장에는 없음 → 여기서 채움)
export function towerState(save, rand = Math.random) {
  const t = save.tower = save.tower || {};
  if (!t.key) t.key = Array.from({ length: 32 }, () => '0123456789abcdef'[(rand() * 16) | 0]).join(''); // 이 기기 열쇠 (씨앗용. 아직 어디로도 안 보냄)
  t.best = t.best || { 1: 0, 2: 0, 3: 0 };      // 체급별 최고 층
  t.cp = t.cp || { 1: 0, 2: 0, 3: 0 };          // 체급별 저장점 = 다음에 오를 묶음 번호 (0 = 1~5층)
  t.colors = t.colors || 0;                     // 열린 탑 색 개수 (TOWER_PAINTS 앞에서부터)
  t.titles = t.titles || {};                    // { 10: true, … }
  t.entry = t.entry || {};                      // 체급별 「탑에 세운 내 로봇」 (기기 안에만. 서버 없음)
  t.stat = t.stat || [];                        // 최근 20판 성향 기록
  if (t.run === undefined) t.run = null;        // 오르는 중인 묶음
  return t;
}
export const sigOf = (parts, attach, custom) => JSON.stringify([Object.values(parts).map(p => p.id || p), (attach || []).length, (custom || []).filter(c => c && c.slot).length]);
export const blockFloors = (tw, cls, block, week = weekNo()) => towerBlock(cls, block, blockSeed(tw.key, week, cls, block));

// 묶음 시작: 지금 부품 상태를 떠서 들고 올라간다. 탑에서 진 고장은 마을 부품(save.inv)에 안 닿는다.
export function startRun(tw, cls, parts, sig, week = weekNo()) {
  const snap = Object.fromEntries(Object.entries(parts).map(([s, p]) => [s, { id: p.id, cond: p.cond }]));
  tw.run = { cls, block: tw.cp[cls] || 0, i: 0, week, sig, parts: snap, entry: JSON.parse(JSON.stringify(snap)) };
  return tw.run;
}
// 이어 오르기: 같은 체급·같은 로봇·같은 주일 때만. 아니면 묶음 첫 층부터.
export const runValid = (run, cls, sig, week = weekNo()) => !!run && run.cls === cls && run.sig === sig && run.week === week;
export const runFloor = run => floorOf(run.block, run.i);

// 층을 이김 → { floor, prize, blockDone, title, color }
export function floorWon(tw, run) {
  const floor = runFloor(run), r = { floor, prize: floorPrize(floor), blockDone: false, title: null, color: null, newBest: false };
  if (floor > (tw.best[run.cls] || 0)) { tw.best[run.cls] = floor; r.newBest = true; }
  for (const n of TOWER_TITLES) if (floor >= n && !tw.titles[n]) { tw.titles[n] = true; r.title = n; }
  if (run.i >= BLOCK - 1) {
    r.blockDone = true;
    tw.cp[run.cls] = Math.max(tw.cp[run.cls] || 0, run.block + 1);
    const want = Math.min(TOWER_PAINTS.length, Math.max(tw.cp[1], tw.cp[2], tw.cp[3]));   // 어느 체급이든 가장 높이 깬 묶음 수만큼
    if (want > tw.colors) { r.color = TOWER_PAINTS[tw.colors]; tw.colors++; }
    tw.run = null;
  } else run.i++;
  return r;
}
// 짐 → 그 묶음 첫 층부터, 부품은 묶음 들어올 때 상태로
export function floorLost(tw, run) {
  const floor = runFloor(run);
  run.i = 0; run.parts = JSON.parse(JSON.stringify(run.entry));
  return { floor, restart: runFloor(run) };
}
export const towerTitle = tw => { const n = [...TOWER_TITLES].reverse().find(n => tw.titles[n]); return n ? [`${TOWER_NAME[0]} ${n}층`, `${TOWER_NAME[1]} F${n}`] : null; };

// ── 성향 세기 (tower.md 2절): 싸움 엔진이 내는 사건으로 최근 20판을 센다. who 0 = 나.
export const newTally = () => ({ blk: 0, hit: 0, land: 0, cnt: 0, jd: 0, att: 0, fr: 0 });
export function tally(t, e) {
  switch (e.t) {
    case 'block': if (e.who === 0) t.blk++; break;
    case 'hit': if (e.who === 0) t.hit++; else { t.land++; if (e.counter || e.pun) t.cnt++; } break;
    case 'parry': if (e.who === 0) t.cnt++; break;
    case 'jump': if (e.who === 0) t.jd++; break; // 대시는 뒤로 두 번 눌러 막다가도 나와서 안 셈
    case 'swing': case 'special': case 'super': if (e.who === 0) t.att++; break;
  }
}
export function pushStat(tw, t) { if (t.fr < 300) return; tw.stat.push(t); while (tw.stat.length > 20) tw.stat.shift(); }
// 막은 횟수 ÷ (맞은+막은) 가 높음 → turtle · 헛친 틈을 때린 비율 높음 → counter · 점프 많음 → speedy · 나머지 → rusher
// 문턱은 봇 기록으로 잡음(tests/tower.mjs): 거북이 봇도 막는 비율이 0.40 이라 설계 초안의 0.55 대신 0.35.
// 쉬지 않고 휘두르는 손(분당 45번 넘게)은 뛰어다녀도 rusher. 추천은 처음 값일 뿐, 등록 화면에서 직접 고른다.
export function recommendStyle(recs) {
  const s = newTally(); for (const r of recs || []) for (const k in s) s[k] += r[k] || 0;
  if (s.fr < 600) return { style: 'rusher', enough: false, s };
  const min = s.fr / 3600, guard = s.blk / Math.max(1, s.blk + s.hit), cnt = s.cnt / Math.max(1, s.land), apm = s.att / min, jpm = s.jd / min;
  const style = guard > 0.35 ? 'turtle' : apm >= 45 ? 'rusher' : cnt >= 0.36 ? 'counter' : jpm >= 6 ? 'speedy' : 'rusher';
  return { style, enough: true, guard, cnt, apm, jpm, s };
}

// ── 방어 기록 (tower.md 6절): 서버가 준 내 로봇 전적(bots: [{ id, cls, w, l }])과 지난번 본 값의 차이.
// 「네 로봇이 그동안 12번 싸워 7번 막았어」. 막은 횟수 × 5 게임 돈, 하루 100 까지. 본 값은 tw.def 에 적어 한 번만 준다.
export const DEF_PAY = 5, DEF_DAY_MAX = 100;
export function defenseReport(tw, bots, day) {
  tw.def = tw.def || {};
  if (tw.defDay !== day) { tw.defDay = day; tw.defPaid = 0; }
  let fights = 0, held = 0;
  for (const b of bots || []) {
    if (!b || ![1, 2, 3].includes(b.cls) || !Number.isInteger(b.w) || !Number.isInteger(b.l) || b.w < 0 || b.l < 0) continue;
    const prev = tw.def[b.cls] && tw.def[b.cls].id === b.id ? tw.def[b.cls] : { w: 0, l: 0 };
    const dw = Math.max(0, b.w - prev.w), dl = Math.max(0, b.l - prev.l);
    fights += dw + dl; held += dw;
    tw.def[b.cls] = { id: b.id, w: b.w, l: b.l };
  }
  const pay = Math.max(0, Math.min(held * DEF_PAY, DEF_DAY_MAX - (tw.defPaid || 0)));
  tw.defPaid = (tw.defPaid || 0) + pay;
  return { fights, held, pay };
}
