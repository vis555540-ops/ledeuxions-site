// 고철 챔피언 — 화면 흐름 · 저장 · 상점 · 고물상 · 차고 · 링
import { PARTS, SLOTS, SLOT_TYPE, SLOT_NAME, STARTER, CAREER, NPCS, JUNK, TIERS, tierOf, BOSSES, careerByTier } from './data.js';
import { drawRobotAt, IDLE, P } from './rig.js';
import { Fight, calcStats, rng, makeAI, makeMasher, fighterFor, tierOver, floorOver, biasOver } from './fight.js';
import { careerOver, careerCfg } from './ai.js';
import { initBoard, openBoard, submitRun, boardLine, myBest } from './board.js';
import { NORMALS, CMD_TXT, CMD_EASY } from './moves.js';
import { FightView, preloadStages, preloadFx } from './fightview.js';
import { initAudio, sfx, setSound, setSoundVolume, VOL_DEFAULT, crowd } from './audio.js';
import { playBgm, setMusic, setMusicVolume, musicOn, currentBgm, hasBgm } from './bgm.js';
// 싸움 배경음 고르기: 동네 친구=선의의 경쟁자, 보스는 챔피언십(w5)만 최종곡, 3~4부는 센 곡.
function fightBgmKey(spec, opp) {
  if (spec.kind === 'npc') return 'fight_rival';
  if (opp.boss) return opp.tier === 't4' ? 'boss_final' : 'boss_mid';
  return (opp.tier === 't3' || opp.tier === 't4') ? 'fight_hard' : 'fight_normal';
}
import { initInput, held, takeEdges, buildTouch, relabelTouch, mouseOn, touch } from './input.js';
import { openRepair } from './repair.js?v=20261202c';
import { openEditor, SLOTS_C } from './editor.js';
import { openAttach } from './attachui.js';
import { openForge } from './forge.js';
import { SCRAP } from './scrap.js';
import { Town } from './town.js';
import { Village, SCENES, preloadVillage, setChampName, VER as VART } from './village.js?v=20261204a';
import { VILLAGES, villageById, villageUnlocked, villageOfScene, villageOfTier, stockOf, pickCratePart, needMet } from './world.js?v=20261202e';
import { loadArt, ART, oppFaceSrc, faceSrc, bossPortraitSrc, bossRobotSrc, badgeSrc } from './art.js';
import { GFX, autoTick, setMode as setGfx, gfxLabel, saveGfx } from './gfx.js';
import { ghostCfg } from './ghost.js';
import { TOWER_NAME, TOWER_NEED, CLASS_NAME, towerState, roundSecs, repairTime, newTally, tally, pushStat } from './tower.js';
import { initTower } from './towerui.js';
import { makeNet, pickApi } from './tower_net.js';
import { initStat, hit } from './stat.js';

const BASE_KEY = 'gocheol_champ_v1';
// 시험용 「다 깬 상태」: ?allclear 또는 ?다깸 → 저장 칸을 따로 씀(진짜 저장은 안 건드림), 세계 랭킹에도 안 올림
const QS = new URLSearchParams(location.search);
const DEV = /^(localhost|127\.|192\.168\.|\[::1\])/.test(location.hostname);
const ALLCLEAR = DEV && (QS.has('allclear') || QS.has('다깸'));
const KEY = ALLCLEAR ? BASE_KEY + '_allclear' : BASE_KEY;
// 랭킹의 탑 서버: ?allclear·?testwin(시험 배지)·자동 시험 브라우저에서는 진짜 서버에 아무것도 안 보냄 (js/tower_net.js pickApi)
const towerNet = makeNet({ api: pickApi({ qs: QS, test: ALLCLEAR || QS.has('testwin'), webdriver: navigator.webdriver }), fetch: (...a) => fetch(...a), storage: (() => { try { return localStorage; } catch (e) { return null; } })(), online: () => navigator.onLine });
const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
// 캔버스 해상도: 화면 픽셀에 맞추되 그래픽 설정 상한(높음 2 · 보통 1.25 · 낮음 1)
export let RES = 1;
function applyRes() {
  const s = Math.min(innerWidth / 960, innerHeight / 540);
  const r = Math.max(0.75, Math.min(GFX.cap, Math.round(s * (devicePixelRatio || 1) * 4) / 4));
  if (r !== RES || cv.width !== Math.round(960 * r)) { RES = r; cv.width = Math.round(960 * RES); cv.height = Math.round(540 * RES); }
  ctx.imageSmoothingQuality = GFX.level === 'low' ? 'low' : 'high';
  if (view) view.res = RES; if (town) town.bg = null; frame.menuDrawn = false;
}
// 작은 미리보기(차고·대결 화면 로봇)는 화면에 보이는 크기 × 기기 비율로 — 큰 캔버스 RES(그래픽 설정 상한 1.25)로 그리면 1920·폰에서 늘어나 모래·계단처럼 보였음
const prevRes = () => Math.max(RES, Math.min(3, Math.round(Math.min(innerWidth / 960, innerHeight / 540) * (devicePixelRatio || 1) * 4) / 4));
export function hiDPI(c) { const w = c.width, h = c.height, R = prevRes(); c.style.width = w + 'px'; c.style.height = h + 'px'; c.width = w * R; c.height = h * R; const x = c.getContext('2d'); x.setTransform(R, 0, 0, R, 0, 0); x.imageSmoothingQuality = 'high'; return x; }
const ui = document.getElementById('ui'), touchRoot = document.getElementById('touch');
let save = null, mode = 'title', town = null, F = null, view = null, fightCtx = null, previews = [];
let lang = localStorage.getItem(BASE_KEY + '_lang') || QS.get('lang') || ((navigator.language || 'ko').toLowerCase().startsWith('ko') ? 'ko' : 'en');
export const T = (ko, en) => lang === 'ko' ? ko : en;
const $ = s => ui.querySelector(s);
const money = n => `₩${(n * 100).toLocaleString()}`; // 게임 돈 (단위: 100원)

// ───────── 저장
// 효과음·배경음: 저장이 없을 때(처음 화면)도 켜고 끄기가 남도록 따로 기억 → 새 게임이 이어받음
const pref = k => { try { return localStorage.getItem(BASE_KEY + '_' + k) !== '0'; } catch (e) { return true; } };
const setPref = (k, v) => { try { localStorage.setItem(BASE_KEY + '_' + k, v ? '1' : '0'); } catch (e) { } };
// 소리 크기 칸 (형 12/4): 효과음 sfxVol · 배경음 musVol, 0~100 (10씩). 저장(save)과 기기 설정 둘 다에 둠 — 저장이 없을 때(처음 화면)도 기억
const volOf = k => { const sv = save && save[k]; if (Number.isFinite(sv)) return sv; try { const v = parseInt(localStorage.getItem(BASE_KEY + '_' + k), 10); if (Number.isFinite(v)) return Math.max(0, Math.min(100, v)); } catch (e) { } return VOL_DEFAULT; };
const applyVol = (k, v) => k === 'sfxVol' ? setSoundVolume(v) : setMusicVolume(v);
function keepVol(k, v) {
  try { localStorage.setItem(BASE_KEY + '_' + k, String(v)); } catch (e) { }
  if (save) { save[k] = v; store(); } else { const s = load(); if (s) { s[k] = v; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { } } }
}
const volRows = () => [['sfxVol', T('🔊 효과음', '🔊 SFX')], ['musVol', T('🎵 배경음', '🎵 Music')]].map(([k, n]) => `<label class="vol"><span>${n}</span><input type="range" min="0" max="100" step="10" data-vol="${k}" value="${volOf(k)}" aria-label="${n}"><b>${volOf(k)}</b></label>`).join('');
// 끄는 동안 바로 그 크기(곡은 계속 나옴), 놓으면 저장 + 효과음은 한 대 쳐서 들려줌
function wireVol(root) {
  root.querySelectorAll('input[data-vol]').forEach(inp => {
    const k = inp.dataset.vol, out = inp.nextElementSibling;
    inp.addEventListener('input', () => { const v = +inp.value; out.textContent = v; applyVol(k, v); });
    inp.addEventListener('change', () => { const v = +inp.value; keepVol(k, v); if (k === 'sfxVol') { initAudio(); sfx.hit(1); } });
    for (const ev of ['pointerdown', 'touchstart', 'keydown']) inp.addEventListener(ev, e => e.stopPropagation(), { passive: true });
  });
}
function newSave() {
  const s = { v: 1, money: 100, scrap: 5, inv: [], eq: {}, beaten: {}, beatenStarter: {}, npc: {}, scav: true, crates: null, custom: [], uid: 1, sound: pref('sound'), music: pref('music'), botName: '', pos: null, wins: 0, losses: 0, attach: [], forged: [], scrapBag: { plate: 2, pipe: 2, tire: 1, weight: 1, shoulder: 0, tin: 3 }, bossDmg: 0, bossDmgBy: {}, cleanBoss: {}, gotReward: {}, titles: {} };
  for (const slot of SLOTS) { const it = { uid: s.uid++, id: STARTER[slot], cond: 100 }; s.inv.push(it); s.eq[slot] = it.uid; }
  return s;
}
function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 1) { s.attach = s.attach || []; s.scrapBag = s.scrapBag || { plate: 2, pipe: 1, tire: 1, weight: 1, shoulder: 0 }; if (s.scrapBag.tin == null) s.scrapBag.tin = 3; s.forged = s.forged || []; s.custom = (s.custom || []).filter(Boolean); s.bossDmg = s.bossDmg || 0; s.bossDmgBy = s.bossDmgBy || {}; s.cleanBoss = s.cleanBoss || {}; s.gotReward = s.gotReward || {}; s.titles = s.titles || {}; if (s.music == null) s.music = true; return s; } } catch (e) { } return null; }
// 다 깬 상태를 진짜 데이터 표(CAREER·NPCS·PARTS·SCRAP)에서 만듦 — 표가 늘면 저절로 따라감
// 보상 이름: 같은 부품 둘(무적 황금 팔 ×2)은 한 번만
const rewardNames = r => { const n = {}; for (const id of [].concat(r)) n[id] = (n[id] || 0) + 1; return Object.entries(n).map(([id, k]) => T(...PARTS[id].name) + (k > 1 ? ' ×' + k : '')).join(' · '); };
function allClearSave() {
  const s = newSave();
  for (const c of CAREER) {
    s.beaten[c.id] = true;
    if (c.boss) { s.beatenStarter[c.id] = true; s.cleanBoss[c.id] = true; s.bossDmgBy[c.id] = 0; }
    if (c.title) s.titles[c.tier] = true;
    if (c.reward) s.gotReward[c.rewardKey || c.id] = true;
  }
  for (const n of NPCS) s.npc[n.id] = true;
  for (const [id, p] of Object.entries(PARTS)) { // 모든 부품(팔은 앞·뒤 두 개)
    const n = (p.type === 'arm' ? 2 : 1) - s.inv.filter(i => i.id === id).length;
    for (let k = 0; k < n; k++) s.inv.push({ uid: s.uid++, id, cond: 100 });
  }
  for (const k of Object.keys(SCRAP)) s.scrapBag[k] = 20;
  s.money = 99999; s.scrap = 99; s.wins = CAREER.length;
  // 탑: 열려 있고(동네 챔피언을 이김) 조금 올라간 상태 — 체급 1 은 12층까지(저장점 11층), 체급 2 는 7층, 체급 3 은 3층. 색 2개·칭호 「10층」
  Object.assign(towerState(s), { best: { 1: 12, 2: 7, 3: 3 }, cp: { 1: 2, 2: 1, 3: 0 }, colors: 2, titles: { 10: true } });
  return s;
}
function store() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { } }
const item = uid => save.inv.find(i => i.uid === uid);
const eqParts = () => Object.fromEntries(SLOTS.map(s => [s, item(save.eq[s])]));
const isStarterBuild = () => SLOTS.every(s => item(save.eq[s]).id === STARTER[s]);
const botName = () => save.botName || T('깡통이', 'Tinny');
const sellPrice = it => Math.max(1, Math.round(PARTS[it.id].price * 0.4 * (0.3 + 0.7 * it.cond / 100)));
// 로봇 총 무게(kg) — 체급 한도 비교용
const robotWeight = () => calcStats(eqParts(), save.attach).ph.M;
// 리그가 열렸는지: 1단계는 늘, 이후는 바로 앞 단계 보스를 깨야 열림
const tierUnlocked = tid => { const i = TIERS.findIndex(t => t.id === tid); if (i <= 0) return true; const prevBoss = careerByTier(TIERS[i - 1].id).find(c => c.boss); return !!(prevBoss && save.beaten[prevBoss.id]); };
const bossesBeaten = () => BOSSES.filter(b => save.beaten[b.id]).length;
// 리그 배경 매핑 (data.js tier.bg → fightview STAGES 키)
const STAGE_BY_BG = { alley: 'main', town: 'town', arena: 'arena', dome: 'dome' };
// 이음 그림 UI 태그: 파일 없으면 자동 숨김(코드 그림/텍스트 유지). regional 배지는 64px 에서 흐려 살짝 밝게.
function artImg(src, cls = '') { return src ? `<img class="art ${cls}" src="${src}" alt="">` : ''; }
// 작은 UI 아이콘(체중계·지구본·자물쇠·메달). 파일 없으면 fb(글자/이모지)로 바뀌어 대체됨(없으면 사라짐).
function iconImg(name, cls = '', fb = '') { return `<img class="uicon ${cls}" src="assets/icons/${name}.webp" alt="" onerror='this.outerHTML=${JSON.stringify(fb)}'>`; }
// 칭호 배지. 지역(t3) 은빛은 작게 뜨면 흐려서 살짝 밝게(.reg).
function badgeImg(tierId, size, cls = '') { return artImg(badgeSrc(tierId, size), cls + (tierId === 't3' ? ' reg' : '')); }
function bindArt(root) {
  (root || ui).querySelectorAll('img.art').forEach(i => {
    i.onerror = () => { i.style.display = 'none'; };
    if (i.complete && !i.naturalWidth) i.style.display = 'none';
    // 보스 전신 그림이 뜨면 뒤의 코드-로봇 캔버스는 숨긴다(겹침 방지). 그림 없으면 캔버스 유지.
    if (i.classList.contains('bossentry')) {
      const hide = () => { const cv = i.parentElement && i.parentElement.querySelector('canvas'); if (cv) cv.style.visibility = 'hidden'; };
      if (i.complete && i.naturalWidth) hide(); else i.addEventListener('load', hide);
    }
  });
}
// 종합 점수 = 깬 보스 수(리그)×100만 + 보스 총 피해 + 클린 보너스. 리그가 1차, 그다음 피해·클린.
const runScore = () => bossesBeaten() * 1000000 + Math.min(Math.round(save.bossDmg || 0), 90000) + Object.keys(save.cleanBoss || {}).length * 4000;

// ───────── 화면 전환
function setMode(m) {
  mode = m; previews = [];
  document.body.dataset.mode = m;
  mouseOn(m === 'fight');
  crowd(m === 'fight' ? 0.05 : 0);
}
function overlay(html, cls = '') {
  hideFront();
  // 차고·대결·결과 화면은 짧은 화면(폰 가로·720p)에서도 다 들어오게 통째로 줄임
  if (cls === 'garage' || cls === 'vsp' || cls === 'result' || cls === 'towerp') { ui.innerHTML = `<div class="panel ${cls}"><div class="fit">${html}</div></div>`; fitPanel(ui.firstElementChild); }
  else ui.innerHTML = `<div class="panel ${cls}">${html}</div>`; ui.querySelectorAll('[data-sfx]').forEach(b => b.addEventListener('click', () => sfx.click())); return ui.firstElementChild; }
// 차고는 화면에 다 들어오게 통째로 줄임 (720p·폰 가로에서도 안 잘리게)
function fitPanel(panel) {
  const fit = panel.firstElementChild;
  // 줄이면 폭이 넓어져 높이가 바뀌므로(줄 바꿈) 「높이÷k」로 한 번에 정하면 두 값 사이를 매 프레임 오갔음(12/2 형 「커졌다 작아졌다 번쩍번쩍」).
  // → 들어가는 가장 큰 k 를 그 자리에서 이분 탐색. 같은 내용이면 늘 같은 답이라 ResizeObserver 가 다시 안 불림.
  const go = () => {
    if (!fit.isConnected) return ro.disconnect();
    const avail = panel.clientHeight - 40, fits = k => { fit.style.width = `${100 / k}%`; return fit.scrollHeight * k <= avail; };
    let k = 1;
    if (!fits(1)) { let lo = 0.3, hi = 1; for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2; if (fits(m)) lo = m; else hi = m; } k = Math.floor(lo * 1000) / 1000; }
    fit.style.width = `${100 / k}%`; fit.style.transform = k < 1 ? `scale(${k})` : ''; fit._k = k;
  };
  const ro = new ResizeObserver(() => requestAnimationFrame(go)); ro.observe(fit); requestAnimationFrame(go);
}
function closeUI() { ui.innerHTML = ''; previews = []; hideFront(); }
function preview(canvas, partsFn, s = 1, opts = {}) { const w = canvas.width, h = canvas.height; previews.push({ c: hiDPI(canvas), w, h, partsFn, s, opts }); }

// 처음 화면: 마을 그림(흐리게) 위에 녹슨 간판 + 철판 버튼. #app(960x540) 밖 전체 화면 층(#front)이라 세로 폰에서도 크게 보임.
const front = document.getElementById('front');
const VILLAGE_BG = new Image(); VILLAGE_BG.src = 'assets/village/village_bg.webp?v=20261201b';
let gearOpen = false;
function hideFront() { if (!front.hidden) { front.hidden = true; front.innerHTML = ''; } }
function title() {
  setMode('title'); closeUI();
  const has = !!load(), snd = load()?.sound ?? pref('sound'), mus = load()?.music ?? pref('music'), onoff = v => v ? 'ON' : 'OFF';
  front.innerHTML = `<div class="ts-bg"></div>
    <canvas class="ts-bot l" width="220" height="300"></canvas><canvas class="ts-bot r" width="220" height="300"></canvas>
    <div class="ts-main">
      <div class="ts-sign"><i class="ts-bolt a"></i><i class="ts-bolt b"></i><i class="ts-bolt c"></i><i class="ts-bolt d"></i>
        <h1>${T('고철 챔피언', 'SCRAP CHAMP')}</h1></div>
      <p class="ts-neon">${T('SCRAP CHAMP', '고철 챔피언')}</p>
      <p class="ts-sub">${T('고물로 만든 로봇, 실력으로 1등까지', 'A robot made of junk. Skill takes it to the top.')}</p>
      <div class="ts-btns">
        <button class="ts-plate main" id="bNew">${T('새로 시작', 'New game')}</button>
        <div class="ts-pair">
          ${has ? `<button class="ts-plate wood" id="bCont">${T('이어하기', 'Continue')}</button>` : ''}
          <button class="ts-plate wood" id="bBrd">🌍 ${T('세계 랭킹', 'World ranking')}</button>
        </div>
      </div>
      ${boardLine() ? `<p class="ts-fine ts-line" id="bLine">${boardLine()}</p>` : ''}
      <div class="ts-gear${gearOpen ? ' open' : ''}">
        <button class="ts-cog" id="bGear" aria-expanded="${gearOpen}" title="${T('설정', 'Settings')}">⚙<span>${T('설정', 'Settings')}</span></button>
        <div class="ts-set">
          <button id="bHow">${T('조작법', 'Controls')}</button>
          <button id="bLang">${lang === 'ko' ? 'English' : '한국어'}</button>
          <button id="bGfx">🖥 ${gfxLabel(T)}</button>
          <button id="bSnd">${T('효과음', 'SFX')} ${onoff(snd)}</button>
          <button id="bMus">${T('배경음', 'Music')} ${onoff(mus)}</button>
          <div class="vols">${volRows()}</div>
        </div>
      </div>
    </div>
    <p class="ts-fine ts-foot">${T('결제 없음 · 뽑기 없음 · 저장은 이 기기에', 'No payments · no gacha · saved on this device')}</p>`;
  front.hidden = false; front.dataset.lang = lang;
  front.querySelectorAll('button').forEach(b => b.addEventListener('click', () => sfx.click()));
  // 양옆 로봇: 가만히 서 있음(움직임 없음). 부품 그림이 늦게 와도 보이게 previews 로 다시 그림
  const q = Math.min(4, (devicePixelRatio || 1) * 2);
  front.querySelectorAll('.ts-bot').forEach((cn, i) => {
    cn.width = 220 * q; cn.height = 300 * q; const c = cn.getContext('2d'); c.setTransform(q, 0, 0, q, 0, 0); c.imageSmoothingQuality = 'high';
    const opp = CAREER[3];
    previews.push(i === 0
      ? { c, w: 220, h: 300, s: 1.45, partsFn: () => save ? eqParts() : Object.fromEntries(SLOTS.map(s => [s, { id: STARTER[s], cond: 100 }])), opts: { still: true, f: 1, pose: P({ aF: [0.55, 1.65] }) } }
      : { c, w: 220, h: 300, s: 1.45, partsFn: () => Object.fromEntries(SLOTS.map(s => [s, { id: opp.parts[s], cond: 100 }])), opts: { still: true, f: -1, paint: opp.paint } });
  });
  const F$ = q => front.querySelector(q);
  setMusic(mus); playBgm('title');
  F$('#bBrd').onclick = () => openBoard();
  if (F$('#bLine')) F$('#bLine').onclick = () => openBoard();
  F$('#bNew').onclick = () => { initAudio(); if (has && !confirm(T('저장된 게임을 지우고 새로 시작할까요?', 'Erase save and start over?'))) return; save = newSave(); store(); hit('start'); intro(); };
  if (has) F$('#bCont').onclick = () => { initAudio(); save = load(); setSound(save.sound); setSoundVolume(volOf('sfxVol')); setMusicVolume(volOf('musVol')); hit('start'); goVillage(); };
  F$('#bGear').onclick = () => { gearOpen = !gearOpen; front.querySelector('.ts-gear').classList.toggle('open', gearOpen); F$('#bGear').setAttribute('aria-expanded', gearOpen); };
  F$('#bHow').onclick = () => howTo(title);
  wireVol(front);
  F$('#bGfx').onclick = () => { const o = ['auto', 'high', 'med', 'low']; setGfx(o[(o.indexOf(GFX.mode) + 1) % 4]); applyRes(); title(); };
  F$('#bLang').onclick = () => { lang = lang === 'ko' ? 'en' : 'ko'; localStorage.setItem(BASE_KEY + '_lang', lang); relabelTouch(touchRoot, T); title(); };
  F$('#bSnd').onclick = () => { const s = load(); const v = !(s?.sound ?? pref('sound')); setPref('sound', v); if (s) { s.sound = v; localStorage.setItem(KEY, JSON.stringify(s)); } setSound(v); title(); };
  F$('#bMus').onclick = () => { const s = load(); const v = !(s?.music ?? pref('music')); setPref('music', v); if (s) { s.music = v; localStorage.setItem(KEY, JSON.stringify(s)); } setMusic(v); title(); };
}
function intro() {
  overlay(`<h2>${T('고물상 뒷마당에서', 'Behind the junkyard')}</h2>
    <p>${T('볼트 할배네 고물상에서 주운 깡통, 드럼통, 수도관, 카트 바퀴, 건전지 묶음.<br>대충 조여 놓으니 눈에 불이 들어왔다.', 'A tin can, an oil drum, pipes, cart wheels and a bundle of AA batteries from Grandpa Bolt\'s junkyard.<br>You bolted them together and the eyes lit up.')}</p>
    <p>${T('동네 골목 링에서 이기면 상금, 상금으로 부품. 하지만 할배 말로는…', 'Win at the alley ring for prize money, buy parts. But Grandpa says…')}</p>
    <p class="quote">${T('"진짜 고수는 고철로도 1등 한다."', '"A real pro wins even with scrap."')}</p>
    <label class="row">${T('로봇 이름', 'Robot name')} <input id="nm" maxlength="10" placeholder="${T('깡통이', 'Tinny')}"></label>
    <button class="big" id="go">${T('동네로 나가기', 'Head into town')}</button>`, 'story');
  $('#go').onclick = () => { save.botName = $('#nm').value.trim(); store(); goVillage(); };
}
function howTo(back) {
  overlay(`<h2>${T('조작법', 'Controls')}</h2>
  <div class="how">
    <div><h4>${T('키보드', 'Keyboard')}</h4>
      <p>${T('이동', 'Move')} <kbd>←</kbd><kbd>→</kbd> / <kbd>A</kbd><kbd>D</kbd> · ${T('점프', 'Jump')} <kbd>↑</kbd>/<kbd>W</kbd> · ${T('앉기', 'Crouch')} <kbd>↓</kbd>/<kbd>S</kbd></p>
      <p>${T('약손', 'LP')} <kbd>U</kbd> ${T('강손', 'HP')} <kbd>I</kbd> ${T('약발', 'LK')} <kbd>J</kbd> ${T('강발', 'HK')} <kbd>K</kbd></p>
      <p>${T('쉬운 필살 키', 'Easy special keys')}: <kbd>L</kbd> ${T('팔', 'arm')} · <kbd>;</kbd> ${T('다리', 'legs')} · <kbd>H</kbd> ${T('머리·몸통', 'head/core')} · <kbd>O</kbd> ${T('초필살', 'super')} — ${T('방향(→ ↓ ←)을 같이 누르면 다른 기술. 필살키+O = EX', 'hold → ↓ ← for other moves. SP key + O = EX')}</p><p>${T('명령 입력은 대각선 없이 ↓ 다음 → 만 눌러도 돼요', 'Command inputs: ↓ then → is enough, no diagonal')}</p>
      <p>${T('마우스: 왼쪽=약손 · 오른쪽=강손 · 가운데=필살', 'Mouse: left=LP · right=HP · middle=special')}</p></div>
    <div><h4>${T('싸우는 법', 'Fighting')}</h4>
      <p>${T('막기 = 상대 반대쪽으로 당기기. 앉아서 당기면 아래 공격도 막음. 점프 공격은 서서 막기.', 'Block = hold away. Down-back blocks lows. Jump attacks must be blocked standing.')}</p>
      <p>${T('대시 →→ · 뒤로 빠지기 ←← · 붙어서 →+강손 = 잡아 던지기', 'Dash →→ · backdash ←← · close →+HP = throw')}</p>
      <p>${T('필살기는 부품에서 나옴: ↓↘→ · →↓↘ · ↓↙← + 손/발. 약손=앞팔 기술, 강손=뒷팔 기술.', 'Specials come from parts: ↓↘→ · →↓↘ · ↓↙← + P/K. LP=front arm, HP=back arm.')}</p>
      <p>${T('맞히는 중에 필살 입력 = 캔슬 연타. 게이지가 차면 ↓↘→↓↘→+손 또는 초필 버튼.', 'Input a special while a hit lands to cancel. Full meter: ↓↘→↓↘→+P or the super button.')}</p></div>
    <div><h4>${T('게임패드 · 터치', 'Gamepad · Touch')}</h4>
      <p>X ${T('약손', 'LP')} · Y ${T('강손', 'HP')} · A ${T('약발', 'LK')} · B ${T('강발', 'HK')} · RB ${T('팔필살', 'arm SP')} · LB ${T('발필살', 'leg SP')} · LT ${T('머리몸 필살', 'head SP')} · RT ${T('초필살', 'super')}</p>
      <p>${T('터치: 왼쪽 막대로 이동, 오른쪽 버튼. 「필살」 버튼 하나로 필살기 (막대 방향: 가운데=앞팔, 앞=뒷팔, 아래=다리).', 'Touch: stick on the left, buttons on the right. One SP button does specials (stick: neutral=front arm, forward=back arm, down=legs).')}</p></div>
  </div><button class="big" id="bk">${T('알겠어요', 'Got it')}</button>`, 'how');
  $('#bk').onclick = back;
}

// ───────── 동네
// 마을(이음 그림): 처음 화면 다음 허브. 가게 4곳 = 기존 화면.
// (s = 건물 정보: 마을별 링·가게는 M4·M5 에서 s.tiers / 마을 stock 을 씀)
const ENTER = (place, s) => ({ junk: openJunk, garage: openGarage, shop: openShop, ring: () => openRing(s && s.tiers), forge: () => openGarage('forge'), board: () => openBoard(), tower: () => tower.open() })[place]();
function goVillage() {
  setMode('town'); closeUI(); document.body.dataset.hub = 'village';
  if (save) setMusic(save.music);
  const v = villageById(villageOfScene(SCENES[save.vscene])); // 마을 곡(town2·town3)이 아직 없으면 town
  playBgm(hasBgm(v.bgm) ? v.bgm : 'town');
  town = new Village(save, { enter: ENTER, travel: openBus });
  hud();
}
// ───────── 버스 (마을 옮기기, design/villages.md 5-5). 지도는 가만히 있는 카드 3장, 고르면 2초 한 컷만 움직임.
// 이음 고물 버스 (왼쪽을 봄) — 2초 한 컷에서 오른쪽→왼쪽으로 지나감. 그림 바꾸면 ?v 올림
const BUS_ART = 'assets/village/bus_side.webp?v=20261202a';
const hereVillage = () => villageById(villageOfScene(SCENES[save.vscene]));
const BUS_MS = 2000;
function openBus() {
  setMode('menu');
  const here = villageOfScene(SCENES[save.vscene]);
  for (const v of VILLAGES) if (v.id !== here && villageUnlocked(v, save)) preloadVillage(v.id); // 갈 수 있는 마을 그림 미리
  const cards = VILLAGES.map(v => {
    const open = villageUnlocked(v, save), cur = v.id === here;
    const leagues = v.tiers.map(t => T(...tierOf(t).name)).join(' · ');
    return `<div class="vcard ${open ? '' : 'locked'} ${cur ? 'here' : ''}" data-v="${v.id}" style="--vc:${v.color}">
      <div class="vpic">${v.card ? `<img src="assets/village/${v.card}.webp${VART}" alt="">` : ''}<b>${T(...v.name)}</b></div>
      <p class="vleague">${leagues}</p><p class="dim">${T(...v.desc)}</p>
      ${cur ? `<span class="tag">${T('지금 여기', 'You are here')}</span>` : open ? `<button data-go="${v.id}">${T('타기', 'Ride')}</button>` : `<p class="vlock">${iconImg('lock_closed', 'lk', '🔒')} ${T(...(v.lockMsg || ['아직 못 가요', 'Not yet']))}</p>`}
    </div>`;
  }).join('');
  overlay(`<h2>🚌 ${T('버스 지도', 'Bus map')}</h2>
    <p class="dim">${T('리그 챔피언을 이기면 다음 마을 버스표를 줘요. 버스는 공짜.', 'Beat a league champion to get the next bus pass. Rides are free.')}</p>
    <div class="vcards">${cards}</div>
    <button id="bk">${T('나가기', 'Leave')}</button>`, 'busmap');
  ui.querySelectorAll('[data-go]').forEach(b => b.onclick = () => rideTo(villageById(b.dataset.go)));
  $('#bk').onclick = leave;
}
function rideTo(v) {
  setMode('menu');
  // 한 컷: 버스 한 대가 옆으로 한 번 지나감(사건이라 움직임). 2초 뒤 그 마을 첫 장면.
  overlay(`<div class="buscut"><p>${T(`버스 타고 ${v.name[0]}(으)로`, `Riding the bus to ${v.name[1]}`)}</p>
    <div class="busroad"><div class="bus">${BUS_ART ? `<img src="${BUS_ART}" alt="">` : '🚌'}</div></div></div>`, 'buscut');
  ui.querySelector('.bus').style.animationDuration = BUS_MS + 'ms';
  save.vscene = v.start; save.vx = v.startX; store();
  sfx.click();
  setTimeout(() => { if (mode === 'menu' && ui.querySelector('.buscut')) goVillage(); }, BUS_MS);
}
// 마을: ↑/W 들어가기 · 화면 누르면 거기로 걷기(가게면 들어감) · 폰 버튼(◀ ▶ 들어가기)
addEventListener('keydown', e => { if (!e.repeat && (e.code === 'ArrowUp' || e.code === 'KeyW') && mode === 'town' && town instanceof Village) town.enter(); });
cv.addEventListener('pointerdown', e => {
  if (mode !== 'town' || !(town instanceof Village)) return;
  const r = cv.getBoundingClientRect();
  town.tap((e.clientX - r.left) / r.width * 960, (e.clientY - r.top) / r.height * 540);
});
{
  const vp = document.createElement('div'); vp.id = 'vpad';
  vp.innerHTML = '<button data-k="l">◀</button><button data-k="r">▶</button><button id="vIn">▲</button>';
  document.body.appendChild(vp);
  vp.querySelectorAll('[data-k]').forEach(b => {
    const k = b.dataset.k, on = v => e => { e.preventDefault(); touch[k] = v; b.classList.toggle('on', v); };
    b.addEventListener('pointerdown', on(true)); for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, on(false));
  });
  vp.querySelector('#vIn').addEventListener('click', () => { if (mode === 'town' && town instanceof Village) town.enter(); });
}
// 옛 골목 지도(위에서 본 동네, 길거리 대결) — 지금은 시험용으로만 남김
function goTown() {
  setMode('town'); closeUI(); delete document.body.dataset.hub;
  if (save) setMusic(save.music); playBgm('town');
  town = new Town(save, {
    enter: ENTER,
    battle: npc => preFight({ kind: 'npc', npc }),
  });
  hud();
}
function hud() {
  ui.innerHTML = `<div class="hud"><span>💰 ${money(save.money)}</span><span>🔩 ${T('고철 부품', 'Scrap kits')} ${save.scrap}</span>
    <span class="hint">${nextHint()}</span><button id="hMenu">☰</button></div>`;
  $('#hMenu').onclick = () => menu();
}
function nextHint() {
  // 지금 열린 리그에서 다음 상대
  for (const tier of TIERS) {
    if (!tierUnlocked(tier.id)) continue;
    const nx = careerByTier(tier.id).find(c => !save.beaten[c.id]);
    const tv = villageOfTier(tier.id), away = tv.id !== hereVillage().id ? ` · 🚌 ${T(...tv.name)}` : '';
    if (nx) return T(`다음 상대: ${nx.robot[0]} (${tier.name[0]})`, `Next: ${nx.robot[1]} (${tier.name[1]})`) + away;
  }
  return T('👑 세계 챔피언!', '👑 World Champion!');
}
function menu() {
  setMode('menu');
  overlay(`<h2>${T('메뉴', 'Menu')}</h2><div class="col">
    <button id="m1">${T('계속', 'Resume')}</button><button id="m2">${T('조작법', 'Controls')}</button>
    <button id="m3">${lang === 'ko' ? 'English' : '한국어'}</button><button id="m4">${T('효과음', 'SFX')}: ${save.sound ? 'ON' : 'OFF'}</button><button id="m10">${T('배경음', 'Music')}: ${save.music ? 'ON' : 'OFF'}</button><div class="vols">${volRows()}</div>
    <button id="m7">🖥 ${T('그래픽', 'Graphics')}: ${gfxLabel(T)}</button><button id="m8">${T('30fps 고정', 'Lock 30fps')}: ${GFX.lock30 ? 'ON' : 'OFF'}</button><button id="m9">${T('번쩍임 줄이기', 'Reduce flashing')}: ${GFX.reduceFlash ? 'ON' : 'OFF'}</button>
    <button id="m5">${T('기록', 'Records')}</button><button id="m6">${T('처음 화면', 'Title screen')}</button></div>`);
  $('#m1').onclick = () => { setMode('town'); hud(); };
  $('#m2').onclick = () => howTo(menu);
  $('#m3').onclick = () => { lang = lang === 'ko' ? 'en' : 'ko'; localStorage.setItem(BASE_KEY + '_lang', lang); relabelTouch(touchRoot, T); menu(); };
  $('#m4').onclick = () => { save.sound = !save.sound; setPref('sound', save.sound); setSound(save.sound); store(); menu(); };
  $('#m10').onclick = () => { save.music = !save.music; setPref('music', save.music); setMusic(save.music); store(); menu(); };
  $('#m5').onclick = () => records();
  wireVol(ui);
  $('#m7').onclick = () => { const o = ['auto', 'high', 'med', 'low']; setGfx(o[(o.indexOf(GFX.mode) + 1) % 4]); applyRes(); menu(); };
  $('#m8').onclick = () => { GFX.lock30 = !GFX.lock30; saveGfx(); menu(); };
  $('#m9').onclick = () => { GFX.reduceFlash = !GFX.reduceFlash; saveGfx(); menu(); };
  $('#m6').onclick = () => { store(); title(); };
}
function records() {
  const scrapChamp = BOSSES.every(b => save.beatenStarter[b.id]);
  const titleRows = TIERS.map(t => { const b = careerByTier(t.id).find(c => c.boss); const got = b && save.beaten[b.id]; return `<div class="ach ${got ? 'got' : ''}">${got ? (badgeImg(t.id, 64, 'rbadge') || '🏆') : '·'} ${T(...(b && b.title ? b.title : t.name))} <small>(${T(...t.name)})</small></div>`; }).join('');
  overlay(`<h2>${T('기록', 'Records')}</h2>
    <p>${T('전적', 'Record')}: ${save.wins}${T('승', 'W')} ${save.losses}${T('패', 'L')} · ${T('세계 점수', 'World score')} ${runScore().toLocaleString()}</p>
    <h4>${T('칭호 (리그 챔피언)', 'Titles (league champions)')}</h4>
    ${titleRows}
    <div class="ach ${scrapChamp ? 'got' : ''}">🥫 ${T('고철 도전 — 처음 부품 그대로 모든 리그 보스 이기기', 'Scrap Challenge — beat every league boss with starter parts only')}<br><small>${BOSSES.map(b => (save.beatenStarter[b.id] ? '✓' : '·') + T(b.robot[0], b.robot[1])).join('  ')}</small></div>
    ${needMet(TOWER_NEED, save) ? `<div class="ach ${Math.max(...Object.values(towerState(save).best)) ? 'got' : ''}">🗼 ${T(...TOWER_NAME)} — ${T('최고 층', 'best floor')}: ${[1, 2, 3].map(c => `${T(...CLASS_NAME[c])} ${towerState(save).best[c] || 0}${T('층', 'F')}`).join(' · ')}</div>` : ''}
    <div class="ach ${NPCS.every(n => save.npc[n.id]) ? 'got' : ''}">🚲 ${T('동네 대장 — 길거리 도전자 모두 이기기', 'Street King — beat every street challenger')}</div>
    <div class="row"><button id="brd">🌍 ${T('세계 랭킹', 'World ranking')}</button><button id="bk">${T('돌아가기', 'Back')}</button></div>`);
  bindArt();
  $('#brd').onclick = () => openBoard();
  $('#bk').onclick = menu;
}

// ───────── 고물상 (상자 9개 중 3개)
// 상자 부품은 지금 마을 가게 물건 안에서 (+ 다음 마을 것 조금, world.js pickCratePart)
function rollCrates(v = hereVillage()) {
  const r = rng(Date.now() & 0xffff), pickPart = () => pickCratePart(v, r, id => PARTS[id].price);
  return Array.from({ length: 9 }, () => {
    const x = r();
    if (x < 0.4) return { k: 'part', id: pickPart(), cond: 20 + Math.round(r() * 55) };
    if (x < 0.6) return { k: 'scrap', n: 1 + (r() < 0.35 ? 1 : 0) };
    if (x < 0.75) { const ks = Object.keys(SCRAP); return { k: 'bolt', t: ks[(r() * ks.length) | 0] }; }
    if (x < 0.9) return { k: 'money', n: 10 + Math.round(r() * 30) };
    return { k: 'junk', j: (r() * JUNK.length) | 0 };
  });
}
function openJunk() {
  setMode('menu'); playBgm('junkyard');
  // 다른 마을에서 굴린 상자를 아직 하나도 안 열었으면 이 마을 것으로 다시 (연 뒤에는 그대로 → 버스로 다시 굴리기 안 됨)
  const vid = hereVillage().id;
  if (save.scav && save.crates && save.cratesV && save.cratesV !== vid && !(save.opened || []).length) save.crates = null;
  if (save.scav && !save.crates) { save.crates = rollCrates(); save.cratesV = vid; save.opened = []; store(); }
  const draw = () => {
    const done = !save.scav || (save.opened || []).length >= 3;
    overlay(`<h2>${T('고물상', 'Junkyard')}</h2>
      <p>${done ? T('오늘 상자는 다 봤다. 한 판 싸우고 오면 새로 들어온다.', 'All done for now. New crates arrive after your next fight.') : T(`상자 9개 중 <b>${3 - save.opened.length}개</b> 더 열 수 있어요. (공짜)`, `Open <b>${3 - save.opened.length}</b> more of the 9 crates. (Free)`)}</p>
      <div class="crates">${(save.crates || []).map((c, i) => {
      const op = (save.opened || []).includes(i), show = op || (done && save.crates);
      return `<button class="crate ${op ? 'open' : ''} ${show && !op ? 'missed' : ''}" data-i="${i}" ${done ? 'disabled' : ''}>${show ? crateLabel(c) : '📦'}</button>`;
    }).join('')}</div>
      <p class="dim">${T('볼트 할배: "필요한 만큼만 가져가. 남은 건 다음 사람 몫이야."', 'Grandpa Bolt: "Take what you need. The rest is for the next tinkerer."')}</p>
      <button id="bk">${T('나가기', 'Leave')}</button>`, 'junk');
    ui.querySelectorAll('.crate').forEach(b => b.onclick = () => openCrate(+b.dataset.i, draw));
    $('#bk').onclick = leave;
  };
  draw();
}
function crateLabel(c) {
  if (c.k === 'part') return `<canvas width="70" height="60" data-part="${c.id}"></canvas><small>${T(...PARTS[c.id].name)} ${c.cond}%</small>`;
  if (c.k === 'scrap') return `🔩<small>${T(`고철 부품 ×${c.n}`, `Scrap kit ×${c.n}`)}</small>`;
  if (c.k === 'money') return `💰<small>${money(c.n)}</small>`;
  if (c.k === 'bolt') return `🔩<small>${T(...SCRAP[c.t].name)}</small>`;
  return `🦆<small>${T(...JUNK[c.j])} (${money(5)})</small>`;
}
function openCrate(i, redraw) {
  if (!save.scav || save.opened.includes(i) || save.opened.length >= 3) return;
  const c = save.crates[i]; save.opened.push(i); sfx.crate();
  if (c.k === 'part') save.inv.push({ uid: save.uid++, id: c.id, cond: c.cond });
  if (c.k === 'scrap') save.scrap += c.n;
  if (c.k === 'bolt') save.scrapBag[c.t] = (save.scrapBag[c.t] || 0) + 1;
  if (c.k === 'money') { save.money += c.n; sfx.coin(); }
  if (c.k === 'junk') save.money += 5;
  if (save.opened.length >= 3) { save.scav = false; }
  store(); redraw(); drawPartIcons();
}
function drawPartIcons() {
  ui.querySelectorAll('canvas[data-part]').forEach(cn => {
    if (cn.dataset.done) return; cn.dataset.done = 1;
    const id = cn.dataset.part, x = hiDPI(cn), p = PARTS[id];
    const parts = { ...Object.fromEntries(SLOTS.map(s => [s, { id: STARTER[s], cond: 100 }])) };
    const slot = p.type === 'arm' ? 'armF' : p.type;
    parts[slot] = { id, cond: 100 };
    x.clearRect(0, 0, cn.width, cn.height);
    const cw = parseInt(cn.style.width), ch = parseInt(cn.style.height);
    x.globalAlpha = 1;
    drawRobotAt(x, parts, cw / 2, ch - 4, ch / 190, 1, IDLE, { t: 0 });
  });
}
function leave() { store(); setMode('town'); hud(); }

// ───────── 가게
function openShop(tab = 'buy') {
  setMode('menu'); playBgm('town');
  const ids = stockOf(hereVillage()); // 마을마다 파는 물건이 다름 (앞 마을 물건은 늘 포함)
  const groups = ['head', 'core', 'arm', 'legs', 'batt'];
  const gname = { head: ['머리', 'Heads'], core: ['몸통', 'Cores'], arm: ['팔', 'Arms'], legs: ['다리', 'Legs'], batt: ['배터리', 'Batteries'] };
  const spare = save.inv.filter(it => !Object.values(save.eq).includes(it.uid));
  overlay(`<h2>${T('부품 가게', 'Parts Shop')} <small>💰 ${money(save.money)} · 🔩 ${save.scrap}</small></h2>
    <div class="tabs"><button class="${tab === 'buy' ? 'on' : ''}" id="tBuy">${T('사기', 'Buy')}</button><button class="${tab === 'sell' ? 'on' : ''}" id="tSell">${T('팔기', 'Sell')}</button></div>
    ${tab === 'buy' ? `
    <div class="kits"><span>🔩 ${T('고철 부품 (수리에 하나씩 씀)', 'Scrap kit (one per repair)')}</span>
      <button data-kit="1">×1 ${money(12)}</button><button data-kit="5">×5 ${money(50)}</button></div>
    <h4>🔩 ${T('덧붙일 고철', 'Bolt-on scrap')}</h4><div class="shoplist">${Object.entries(SCRAP).map(([k, sc]) => `<div class="sitem"><div><b>${T(...sc.name)}</b> <small>(${T('가짐', 'own')} ${save.scrapBag[k] || 0})</small><p>${T(...sc.desc)} · ${sc.m}kg</p></div><button data-scr="${k}" ${save.money < sc.price ? 'disabled' : ''}>${money(sc.price)}</button></div>`).join('')}</div>
    ${groups.map(g => `<h4>${T(...gname[g])}</h4><div class="shoplist">${ids.filter(id => PARTS[id].type === g).map(id => {
      const p = PARTS[id], own = save.inv.filter(i => i.id === id).length;
      return `<div class="sitem"><canvas width="70" height="70" data-part="${id}"></canvas><div><b>${T(...p.name)}</b> ${own ? `<small>(${T('가짐', 'own')} ${own})</small>` : ''}<p>${T(...p.desc)}</p><p class="stats">${statText(p.st)}</p></div>
        <button data-buy="${id}" ${save.money < p.price ? 'disabled' : ''}>${money(p.price)}</button></div>`;
    }).join('')}</div>`).join('')}` : `
    <div class="shoplist">${spare.length ? spare.map(it => `<div class="sitem"><canvas width="70" height="70" data-part="${it.id}"></canvas><div><b>${T(...PARTS[it.id].name)}</b><p>${T('상태', 'Condition')} ${Math.round(it.cond)}%</p></div><button data-sell="${it.uid}">+${money(sellPrice(it))}</button></div>`).join('') : `<p class="dim">${T('팔 수 있는 남는 부품이 없어요 (장착한 건 못 팔아요)', 'No spare parts to sell (equipped parts can\'t be sold)')}</p>`}</div>`}
    <button id="bk">${T('나가기', 'Leave')}</button>`, 'shop');
  $('#tBuy').onclick = () => openShop('buy'); $('#tSell').onclick = () => openShop('sell');
  ui.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => { const p = PARTS[b.dataset.buy]; if (save.money < p.price) return; save.money -= p.price; save.inv.push({ uid: save.uid++, id: b.dataset.buy, cond: 100 }); sfx.coin(); store(); openShop('buy'); });
  ui.querySelectorAll('[data-scr]').forEach(b => b.onclick = () => { const k = b.dataset.scr, sc = SCRAP[k]; if (save.money < sc.price) return; save.money -= sc.price; save.scrapBag[k] = (save.scrapBag[k] || 0) + 1; sfx.coin(); store(); openShop('buy'); });
  ui.querySelectorAll('[data-kit]').forEach(b => b.onclick = () => { const n = +b.dataset.kit, cost = n === 5 ? 50 : 12; if (save.money < cost) { sfx.bad(); return; } save.money -= cost; save.scrap += n; sfx.coin(); store(); openShop('buy'); });
  ui.querySelectorAll('[data-sell]').forEach(b => b.onclick = () => { const it = item(+b.dataset.sell); save.money += sellPrice(it); save.inv = save.inv.filter(i => i !== it); sfx.coin(); store(); openShop('sell'); });
  $('#bk').onclick = leave;
  drawPartIcons();
}
function statText(st) {
  const L = { hp: ['체력', 'HP'], arm: ['장갑', 'Armor'], pow: ['힘', 'Pow'], spd: ['속도', 'Spd'], mob: ['기동', 'Mob'], sen: ['감각', 'Sense'], bat: ['충전', 'Charge'], wt: ['무게', 'Wt'] };
  return Object.entries(st).filter(([k, v]) => v && !(k === 'wt' && v === 1)).map(([k, v]) => `${T(...L[k])} ${k === 'wt' ? '×' + v : (v > 0 ? '+' : '') + v}`).join(' · ') || T('보통', 'Average');
}

// ───────── 차고: 조립 · 수리 · 기술 공방
let garageSub = null;
function openGarage(tab = 'build', slotSel = 'head') {
  setMode('menu'); playBgm('garage'); garageSub && garageSub.close && garageSub.close(); garageSub = null;
  overlay(`<h2 class="ghead"><img class="gprop" src="assets/garage/prop_tools.webp?v=20261202a" alt="">${T('차고', 'Garage')} <small>💰 ${money(save.money)} · 🔩 ${save.scrap}</small><img class="gprop can" src="assets/garage/prop_oilcan.webp?v=20261202a" alt=""></h2>
    <div class="tabs"><button id="g1" class="${tab === 'build' ? 'on' : ''}">🔧 ${T('조립', 'Build')}</button><button id="g4" class="${tab === 'attach' ? 'on' : ''}">🔩 ${T('고철 덧붙이기', 'Bolt-on Scrap')}</button><button id="g5" class="${tab === 'forge' ? 'on' : ''}">🔨 ${T('대장간', 'Forge')}</button><button id="g2" class="${tab === 'repair' ? 'on' : ''}">🔥 ${T('수리', 'Repair')}</button><button id="g3" class="${tab === 'tech' ? 'on' : ''}">🎬 ${T('기술 공방', 'Move Workshop')}</button></div>
    <div id="gbody"></div><button id="bk">${T('나가기', 'Leave')}</button>`, 'garage');
  $('#g1').onclick = () => openGarage('build'); $('#g4').onclick = () => openGarage('attach'); $('#g5').onclick = () => openGarage('forge'); $('#g2').onclick = () => openGarage('repair'); $('#g3').onclick = () => openGarage('tech');
  $('#bk').onclick = () => { garageSub && garageSub.close && garageSub.close(); garageSub = null; leave(); };
  const body = $('#gbody');
  if (tab === 'build') buildTab(body, slotSel);
  if (tab === 'repair') {
    const cost = Object.values(eqParts()).reduce((a, it) => a + Math.ceil((100 - it.cond) * PARTS[it.id].price * 0.006), 0);
    body.innerHTML = `<div class="rwrap"></div><div class="row"><span>${T('직접 고치면 고철 부품 하나씩. 잘 고치면 아낌!', 'Fixing yourself uses one scrap kit. Do it perfectly and keep the kit!')}</span>
      <button id="svc" ${cost === 0 || save.money < cost ? 'disabled' : ''}>${T('가게에 맡기기 (전부)', 'Pay the shop (all)')} ${money(cost)}</button></div>`;
    garageSub = openRepair(body.querySelector('.rwrap'), { parts: eqParts(), getScrap: () => save.scrap, useScrap: () => { save.scrap--; store(); }, mode: 'garage', T, onRepair: () => store(), onDone: () => openGarage('build') });
    $('#svc').onclick = () => { if (save.money < cost) return; save.money -= cost; for (const it of Object.values(eqParts())) it.cond = 100; sfx.coin(); store(); openGarage('repair'); };
  }
  if (tab === 'tech') garageSub = openEditor(body, { T, save, parts: () => eqParts(), attach: () => save.attach, onSave: store });
  if (tab === 'attach') garageSub = openAttach(body, { T, save, parts: () => eqParts(), onSave: store });
  if (tab === 'forge') garageSub = openForge(body, { T, save, onSave: store });
}
function buildTab(body, slotSel) {
  const parts = eqParts(), st = calcStats(parts), base = calcStats(Object.fromEntries(SLOTS.map(s => [s, { id: STARTER[s], cond: 100 }])));
  const type = SLOT_TYPE[slotSel];
  const cand = save.inv.filter(it => PARTS[it.id].type === type);
  const usedElsewhere = uid => Object.entries(save.eq).some(([s, u]) => u === uid && s !== slotSel);
  const pct = (a, b) => Math.round(a / b * 100);
  const sp = (s, lbl) => s ? `${lbl}: ${s.cmd.replace('236', '↓↘→').replace('623', '→↓↘').replace('214', '↓↙←')}` : '';
  body.innerHTML = `<div class="build">
    <div class="bl"><canvas id="bigbot" width="260" height="280"></canvas>
      <div class="stats">
        ${bar(T('체력', 'HP'), st.maxHp, 200)}${bar(T('단단함', 'Toughness'), Math.round(100 / st.armorMult), 140)}
        ${bar(T('앞팔 힘', 'Front power'), Math.round(st.aF.pow * 100), 140)}${bar(T('뒷팔 힘', 'Back power'), Math.round(st.aB.pow * 100), 140)}
        ${bar(T('앞팔 빠르기', 'Front speed'), Math.round(100 / st.aF.spd), 140)}${bar(T('뒷팔 빠르기', 'Back speed'), Math.round(100 / st.aB.spd), 140)}
        ${bar(T('걷기', 'Walk'), Math.round(st.walk * 30), 140)}${bar(T('게이지', 'Meter'), Math.round(st.meterGain * 100), 160)}
        <p class="dim">${T('처음 고철 대비', 'vs starter')}: ${T('체력', 'HP')} ${pct(st.maxHp, base.maxHp)}% · ${T('단단함', 'tough')} ${pct(base.armorMult, st.armorMult)}%</p>
        <p class="spl">${(n => T(`필살기 ${n}개 + 공통 기술 17개`, `${n} specials + 17 common moves`))(new Set(fighterFor(parts).specials.map(e => e.def)).size)} <button id="mlist">📜 ${T('기술표', 'Move list')}</button></p>
        ${isStarterBuild() ? `<p class="badge">🥫 ${T('고철 도전 중 (처음 부품 그대로)', 'Scrap Challenge build (starter parts)')}</p>` : ''}
      </div></div>
    <div class="br">
      <div class="slots">${SLOTS.map(s => { const it = parts[s]; return `<button data-s="${s}" class="${s === slotSel ? 'on' : ''}"><small>${T(...SLOT_NAME[s])}</small><b>${T(...PARTS[it.id].name)}</b><i class="cond" style="width:${Math.max(2, it.cond)}%;background:${it.cond <= 0 ? '#e84a3c' : it.cond < 30 ? '#ff9f1c' : '#3ce07a'}"></i></button>`; }).join('')}</div>
      <h4>${T(...SLOT_NAME[slotSel])} ${T('에 끼울 부품', 'options')}</h4>
      <div class="cands">${cand.map(it => { const on = save.eq[slotSel] === it.uid, busy = usedElsewhere(it.uid); return `<div class="cand ${on ? 'on' : ''}"><canvas width="64" height="64" data-part="${it.id}"></canvas><div><b>${T(...PARTS[it.id].name)}</b> <small>${Math.round(it.cond)}%</small><p>${T(...PARTS[it.id].desc)}</p><p class="stats">${statText(PARTS[it.id].st)}</p></div>${on ? `<span class="tag">${T('장착 중', 'Equipped')}</span>` : busy ? `<span class="tag dim">${T('다른 팔에', 'Other arm')}</span>` : `<button data-eq="${it.uid}">${T('끼우기', 'Equip')}</button>`}</div>`; }).join('')}</div>
    </div></div>`;
  body.querySelector('#mlist').onclick = () => moveList(fighterFor(eqParts(), save.custom), () => openGarage('build', slotSel));
  body.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { sfx.click(); openGarage('build', b.dataset.s); });
  body.querySelectorAll('[data-eq]').forEach(b => b.onclick = () => { save.eq[slotSel] = +b.dataset.eq; sfx.servo(); store(); openGarage('build', slotSel); });
  preview(body.querySelector('#bigbot'), eqParts, 1.35);
  drawPartIcons();
}
function bar(label, v, max) { return `<div class="sb"><span>${label}</span><i style="width:${Math.min(100, v / max * 100)}%"></i><em>${v}</em></div>`; }

// ───────── 링 (사다리)
// 링은 마을별: tiers = 이 링에 나오는 리그 (건물의 tiers, 없으면 지금 마을 리그 전부). 나중에(#bk) 돌아올 때도 같은 링.
let ringTiers = null;
function openRing(tiers) {
  setMode('menu'); playBgm('town');
  const v = hereVillage();
  ringTiers = Array.isArray(tiers) && tiers.length ? tiers : v.tiers;
  const wt = robotWeight();
  // 리그(체급)별로 묶어서 보여 준다. 체급 한도 초과면 그 리그는 못 나감(차고에서 가볍게).
  const tiersHtml = TIERS.filter(t => ringTiers.includes(t.id)).map(tier => {
    const list = careerByTier(tier.id), unlocked = tierUnlocked(tier.id);
    const over = wt > tier.cap + 0.05;
    const nextIn = list.findIndex(c => !save.beaten[c.id]); // 리그 안에서는 순서대로 열림
    const cleared = list.every(c => save.beaten[c.id]);
    return `<div class="tier ${unlocked ? '' : 'locked'}">
      <div class="tierhead">${iconImg(unlocked ? 'lock_open' : 'lock_closed', 'lk', unlocked ? '🔓' : '🔒')}<b>${T(...tier.name)}</b> ${cleared ? '🏆' : ''}
        <span class="cap ${over ? 'over' : 'ok'}">${iconImg('icon_weight', 'wt')}${T('체급 한도', 'Weight cap')} ${tier.cap}kg · ${T('내 무게', 'Yours')} ${wt.toFixed(1)}kg ${over ? '⚠' : '✓'}</span></div>
      <p class="dim">${T(...tier.desc)}${!unlocked ? ' · 🔒 ' + T('앞 리그 챔피언을 이기면 열려요', 'beat the previous champion to unlock') : over && unlocked ? ' · ⚠ ' + T('무게 초과! 차고에서 가볍게', 'Over cap! Lighten up in the garage') : ''}</p>
      <div class="ladder">${list.map(c => {
        const i = CAREER.indexOf(c), beat = save.beaten[c.id];
        const seqOpen = beat || CAREER.indexOf(c) === CAREER.indexOf(list[nextIn === -1 ? 0 : nextIn]);
        const canFight = unlocked && seqOpen && !over;
        const isTut = c.tier === 't1' && i === 0;
        return `<div class="rung ${beat ? 'beat' : ''} ${unlocked && seqOpen ? '' : 'locked'} ${c.boss ? 'boss' : ''}">
          <canvas width="90" height="100" data-opp="${i}"></canvas>
          ${artImg(oppFaceSrc(c.id), 'rface')}
          <div><b>${T(...c.robot)}</b> ${isTut ? `<span class="tag">${T('연습 상대', 'Tutorial')}</span>` : ''} ${c.boss ? `<span class="tag">${T('보스', 'Boss')}</span>${badgeImg(c.tier, 64, 'rbadge')}` : ''} <small>${T('주인', 'Owner')}: ${T(...c.owner)}</small><p>${T(...c.style_desc)}</p><p class="dim">${T('상금', 'Prize')} ${money(beat ? Math.round(c.prize * 0.3) : c.prize)} ${beat ? T('(재대결)', '(rematch)') : ''}${c.boss && c.reward ? ' · 🎁 ' + rewardNames(c.reward) : ''}</p></div>
          ${canFight ? `<button data-f="${i}">${beat ? T('다시 붙기', 'Rematch') : T('도전!', 'Fight!')}</button>` : `<span>${over && unlocked && seqOpen ? '⚖' : iconImg('lock_closed', 'lk', '🔒')}</span>`}
          ${save.beatenStarter[c.id] ? '<span class="tag">🥫</span>' : ''}
        </div>`;
      }).join('')}</div></div>`;
  }).join('');
  overlay(`<h2>${T('링', 'The Ring')} — ${T(...v.name)}</h2>
    <p class="dim">${T('리그마다 체급(무게 한도)이 있어요. 다른 마을 리그는 버스 정류장에서.', 'Each league has a weight class. Other towns\' leagues: take the bus.')}</p>
    ${tiersHtml}
    <button id="bk">${T('나가기', 'Leave')}</button>`, 'ring');
  bindArt();
  ui.querySelectorAll('canvas[data-opp]').forEach(cn => { const c = CAREER[+cn.dataset.opp]; const parts = Object.fromEntries(SLOTS.map(s => [s, { id: c.parts[s], cond: 100 }])); drawRobotAt(hiDPI(cn), parts, 45, 96, 0.48, -1, IDLE, { paint: c.paint, t: 0 }); });
  ui.querySelectorAll('[data-f]').forEach(b => b.onclick = () => preFight({ kind: 'career', idx: +b.dataset.f }));
  $('#bk').onclick = leave;
}

// ───────── 싸움
function preFight(spec) {
  setMode('menu');
  const opp = spec.kind === 'career' ? CAREER[spec.idx] : spec.npc;
  const pre = spec.kind === 'career' ? opp.pre : opp.hi;
  const broken = Object.values(eqParts()).filter(it => it.cond <= 0).length;
  const tier = spec.kind === 'career' ? tierOf(opp.tier) : null;
  const wt = robotWeight(), over = tier && wt > tier.cap + 0.05;
  const faceImg = spec.kind === 'career' ? oppFaceSrc(opp.id) : null;
  // 형 12/2: 소개 그림과 경기 로봇이 달라 「낚였다」 → VS 에도 실제 경기 로봇을 보여줌(소개 그림은 카드에서만)
  const bossRobot = null;
  overlay(`<div class="vs">
    <div class="vscol"><canvas width="220" height="230" id="vsA"></canvas><b>${botName()}</b></div>
    <div class="vsx">VS</div>
    <div class="vscol">${artImg(faceImg, 'vsface')}<canvas width="220" height="230" id="vsB"></canvas>${artImg(bossRobot, 'bossentry')}<b>${T(...opp.robot)}</b><small>${T(...(opp.owner || opp.name))}</small></div></div>
    <p class="quote">${T(...pre)}</p>
    ${broken ? `<p class="warn">⚠ ${T(`고장 난 부품 ${broken}개! 차고에서 고치고 오는 게 좋아요.`, `${broken} broken part(s)! Better fix them in the garage.`)}</p>` : ''}
    ${tier ? `<p class="dim">${T(...tier.name)} · ${iconImg('icon_weight', 'wt')}${T('체급 한도', 'Weight cap')} ${tier.cap}kg · ${T('내 무게', 'Yours')} ${wt.toFixed(1)}kg ${over ? '⚠' : '✓'}</p>` : ''}
    ${over ? `<p class="warn">⚖ ${T('무게 초과! 이 체급엔 못 나가요. 차고에서 고철을 떼거나 가벼운 부품으로 바꾸세요.', 'Over the weight cap! Remove scrap or switch to lighter parts in the garage.')}</p>` : ''}
    <p class="dim">${spec.kind === 'npc' ? T('길거리 대결: 1라운드', 'Street fight: 1 round') : T('3판 2선승 · 라운드 사이 코너 정비 20초', 'Best of 3 · 20s corner repair between rounds')}</p>
    <div class="row"><button class="big" id="go" ${over ? 'disabled' : ''}>${T('시작!', 'Start!')}</button>${spec.kind === 'career' ? `<button id="bk">${T('나중에', 'Later')}</button>` : ''}</div>`, 'vsp');
  const oppParts = Object.fromEntries(SLOTS.map(s => [s, { id: opp.parts[s], cond: 100 }]));
  bindArt();
  preview($('#vsA'), eqParts, 1.05);
  preview($('#vsB'), () => oppParts, 1.05, { f: -1, paint: opp.paint });
  $('#go').onclick = () => startFight(spec, opp, oppParts);
  if ($('#bk')) $('#bk').onclick = () => openRing(ringTiers);
}
function startFight(spec, opp, oppParts) {
  closeUI(); setMode('fight'); initAudio(); playBgm(fightBgmKey(spec, opp));
  const seed = (Date.now() & 0xffffff) | 1;
  const starter = isStarterBuild();
  F = new Fight({ parts: JSON.parse(JSON.stringify(eqParts())), custom: save.custom, attach: save.attach }, { parts: JSON.parse(JSON.stringify(oppParts)), paint: opp.paint, ...(spec.kind === 'career' ? careerCfg(opp) : {}) }, { seed, rounds: spec.kind === 'npc' ? 1 : 3 });
  view = new FightView(ctx, spec.kind === 'npc' ? 'clean' : (STAGE_BY_BG[tierOf(opp.tier)?.bg] || 'main'), RES);
  save.fights = (save.fights || 0) + 1; hit('fight');
  const over = spec.kind === 'career' ? careerOver(opp) : {};
  fightCtx = { spec, opp, ai: makeAI(opp.style, seed + 1, over), acc: 0, last: performance.now(), paused: false, corner: false, ended: false, starter, tl: newTally(), evN: 0, names: [botName(), T(...opp.robot)], dmg: 0, prevOpp: null, hint: save.fights <= 4 ? easyHint(F.f[0]) : '', tut: spec.kind === 'career' && spec.idx === 0 && !save.beaten.c1 ? { i: 0, t: 0, ok: 0 } : null };
}
// 탑에서는 묶음이 들고 다니는 부품(run.parts)에만 적는다 → 탑에서 진 고장이 마을 부품에 안 닿음
// 탑 한 층: 내 부품은 묶음이 들고 다니는 것(고장이 이어짐), 상대는 탑 로봇(늘 상태 100, 숫자 안 부풀림). 층은 컴퓨터 손만 정함.
function startTowerFight(run, fl) {
  closeUI(); setMode('fight'); initAudio(); playBgm(fl.keeper ? 'boss_mid' : 'fight_hard');
  const seed = (Date.now() & 0xffffff) | 1;
  F = new Fight({ parts: JSON.parse(JSON.stringify(run.parts)), custom: save.custom, attach: save.attach }, ghostCfg(fl.build, { paint: fl.paint, names: fl.moveNames, owner: fl.name }), { seed, rounds: fl.keeper ? 3 : 1, roundFrames: roundSecs(fl.f) * 60 });
  view = new FightView(ctx, 'tower', RES);
  save.fights = (save.fights || 0) + 1; hit('fight'); if (run.i === 0) hit('tower');
  fightCtx = { spec: { kind: 'tower', run, fl }, opp: fl, ai: makeAI(fl.style, seed + 1, { ...biasOver(fl.style, fl.bias), ...floorOver(fl.style, fl.f, fl.keeper) }), acc: 0, last: performance.now(), paused: false, corner: false, ended: false, starter: false, tl: newTally(), evN: 0, names: [botName(), T(...fl.robot)], dmg: 0, prevOpp: null, hint: '', tut: null };
}
const tower = initTower({
  T, ui, money, overlay, preview, iconImg, store, eqParts, robotWeight, botName, setMode, goVillage, leave: () => leave(),
  getSave: () => save, boardName: () => myBest().name, startFight: startTowerFight,
  net: towerNet,
  endFight: () => { F = null; frame.menuDrawn = false; setMode('menu'); playBgm('town'); },
  // 층 사이 정비 한 번 (코너 정비와 같은 미니게임, 시간은 층이 정함)
  repair: (parts, time, doneLabel, onDone) => {
    setMode('menu'); ui.innerHTML = '<div class="panel cornerp"></div>';
    openRepair(ui.firstElementChild, { parts, getScrap: () => save.scrap, useScrap: () => { save.scrap--; store(); }, time, mode: 'corner', T, doneLabel, onDone: () => { store(); closeUI(); onDone(); } });
  },
});
function syncParts() { const eq = fightCtx.spec.kind === 'tower' ? fightCtx.spec.run.parts : eqParts(); for (const s of SLOTS) eq[s].cond = F.f[0].parts[s].cond; store(); }
function fightTick() {
  const fc = fightCtx, e = takeEdges();
  if (e.includes('pause') && !fc.corner && !fc.ended) { fc.paused ? resume() : pause(); }
  if (fc.paused || fc.corner || fc.ended) return;
  const h = held();
  if (view.slowmo > 0) { view.slowmo--; if (view.slowmo % 3) return; }
  F.step(h, fc.ai(F, F.f[1], F.f[0]));
  // 성향 세기(탑에 세울 때 추천): 이번 걸음에 새로 나온 사건만
  if (F.events.length < fc.evN) fc.evN = 0;
  for (let i = fc.evN; i < F.events.length; i++) tally(fc.tl, F.events[i]);
  fc.evN = F.events.length; if (F.phase === 'fight') fc.tl.fr++;
  // 상대(보스)에게 넣은 총 피해 누적 — 라운드마다 체력이 회복되면 더하지 않고 기준만 갱신
  if (F.phase === 'fight') { const oh = F.f[1].hp; if (fc.prevOpp != null && oh < fc.prevOpp) fc.dmg += fc.prevOpp - oh; fc.prevOpp = oh; } else fc.prevOpp = F.f[1].hp;
  if (F.phase === 'corner' && !fc.corner) corner();
  if (F.phase === 'matchend' && F.pt > 110 && !fc.ended) result();
}
function pause() {
  fightCtx.paused = true;
  overlay(`<h2>${T('잠깐', 'Paused')}</h2><div class="col"><button id="p1">${T('계속', 'Resume')}</button><button id="p4">📜 ${T('기술표', 'Move list')}</button><button id="p2">${T('조작법', 'Controls')}</button><button id="p3">${T('기권', 'Forfeit')}</button></div>`);
  $('#p1').onclick = resume; $('#p2').onclick = () => howTo(pause); $('#p4').onclick = () => moveList(F.f[0], pause);
  $('#p3').onclick = () => { F.winner = 1; F.phase = 'matchend'; resume(); result(); };
}
function resume() { fightCtx.paused = false; closeUI(); fightCtx.last = performance.now(); }
function corner() {
  const fc = fightCtx; fc.corner = true; syncParts();
  // 상대도 대충 고침
  const ep = F.f[1].parts; Object.values(ep).sort((a, b) => a.cond - b.cond).slice(0, 2).forEach(p => p.cond = Math.min(100, p.cond + 25)); F.f[1].restat();
  ui.innerHTML = '<div class="panel cornerp"></div>';
  openRepair(ui.firstElementChild, { parts: F.f[0].parts, getScrap: () => save.scrap, useScrap: () => { save.scrap--; store(); }, time: fc.spec.kind === 'tower' ? repairTime(fc.spec.fl.f) : 20, mode: 'corner', T,
    onDone: () => { F.f[0].restat(); syncParts(); closeUI(); fc.corner = false; F.nextRound(); fc.last = performance.now(); } });
}
function result() {
  const fc = fightCtx; fc.ended = true; syncParts(); playBgm('results');
  pushStat(towerState(save), fc.tl);
  if (F.winner === 0) hit('win');
  if (fc.spec.kind === 'tower') return tower.result(F.winner === 0);
  const win = F.winner === 0, spec = fc.spec, opp = fc.opp;
  let prize = 0, line, rewardLine = '', titleLine = '', first = false;
  // 고철 도전·칭호·다음 리그 안내는 「처음 이뤘을 때」만 (다시 붙어 이겨도 또 뜨던 것 — ?allclear 에서는 모든 판이 재대결이라 매번 떴음)
  const wasScrapChamp = BOSSES.every(b => save.beatenStarter[b.id]);
  if (spec.kind === 'career') {
    const c = CAREER[spec.idx];
    first = !save.beaten[c.id];
    prize = win ? (first ? c.prize : Math.round(c.prize * 0.3)) : 30;
    if (win) {
      save.beaten[c.id] = true; if (fc.starter) save.beatenStarter[c.id] = true;
      if (c.boss) {
        // 보스에게 넣은 피해 누적(보스별 1회만) + 클린(라운드 0패) 기록
        if (save.bossDmgBy[c.id] == null) { save.bossDmgBy[c.id] = Math.round(fc.dmg); save.bossDmg = (save.bossDmg || 0) + Math.round(fc.dmg); }
        if (F.wins[1] === 0) save.cleanBoss[c.id] = true;
        if (c.title && first) { save.titles[c.tier] = true; const medal = { t4: 'medal_gold', t3: 'medal_silver', t2: 'medal_bronze', t1: 'medal_bronze' }[c.tier]; titleLine = `<p class="big gold">${iconImg(medal, 'medal', '🏅')}${badgeImg(c.tier, 128, 'tbadge') || '🏆'} ${T('칭호 획득', 'Title earned')}: ${T(...c.title)}!</p>`; }
        if (c.reward && !save.gotReward[c.rewardKey || c.id]) { save.gotReward[c.rewardKey || c.id] = true; const rw = [].concat(c.reward); for (const id of rw) save.inv.push({ uid: save.uid++, id, cond: 100 }); rewardLine = `<p class="big">🎁 ${T('부품 보상', 'Part reward')}: ${rewardNames(rw)}</p>`; } // 보상은 하나 또는 여럿
      }
    }
    line = win ? c.win : c.lose;
  } else {
    prize = win ? opp.prize : 10;
    if (win) save.npc[opp.id] = true;
    line = win ? opp.bye : opp.hi;
  }
  win ? save.wins++ : save.losses++;
  save.money += prize; save.scav = true; save.crates = null; store();
  const boss = spec.kind === 'career' && CAREER[spec.idx].boss;
  const champ = win && boss && first;
  if (champ) hit('boss');
  const worldChamp = champ && CAREER[spec.idx].tier === 't4';
  const scrapChamp = win && fc.starter && !wasScrapChamp && BOSSES.every(b => save.beatenStarter[b.id]);
  const dmg = SLOTS.map(s => [s, item(save.eq[s])]).filter(([, it]) => it.cond < 100);
  // 세계 랭킹: 진척이 있으면(승리) 종합 점수를 올려 본다(새 최고일 때만 서버로)
  let rankLine = '';
  // 세계 랭킹: ?allclear·?testwin(시험 배지)·자동 시험 브라우저에서는 진짜 서버에 안 올림 (탑과 같은 선)
  if (win && spec.kind === 'career' && !ALLCLEAR && !QS.has('testwin') && !navigator.webdriver) submitRun({ score: runScore(), tier: bossesBeaten(), dmg: save.bossDmg, clean: Object.keys(save.cleanBoss).length }).then(r => { if (r && r.rank) { const el = document.getElementById('rankLine'); if (el) el.innerHTML = `🌍 ${T('세계', 'World')} #${r.rank} · ${T('점수', 'Score')} ${runScore().toLocaleString()}`; } });
  const newVillage = champ ? VILLAGES.find(v => v.unlock && v.unlock.beat === CAREER[spec.idx].id) : null; // 이 보스가 여는 마을
  const nextTier = champ ? TIERS[TIERS.findIndex(t => t.id === CAREER[spec.idx].tier) + 1] : null;
  const bossPortrait = win && boss ? artImg(bossPortraitSrc(CAREER[spec.idx].id), 'bossportrait') : '';
  overlay(`<h1 class="${win ? 'win' : 'lose'}">${win ? T('이겼다!', 'YOU WIN!') : T('졌다…', 'You lost…')}</h1>
    ${bossPortrait}
    <p class="quote">${T(...line)}</p>
    <p>${win ? T('상금', 'Prize') : T('위로금', 'Consolation')} <b>+${money(prize)}</b></p>
    ${titleLine}${rewardLine}
    ${newVillage ? `<p class="big gold">🚌 ${T(`새 마을이 열렸어요 — ${newVillage.name[0]}! 버스 정류장으로`, `A new town opened — ${newVillage.name[1]}! Head to the bus stop`)}</p>` : ''}
    ${worldChamp ? `<p class="big gold">👑 ${T('세계 챔피언! 고철로 정상에 섰다!', 'World Champion! Scrap took the crown!')}</p>` : champ && !newVillage ? `<p class="dim">${nextTier ? T(`다음 리그 「${nextTier.name[0]}」가 열렸어요! (무게 한도 ${nextTier.cap}kg)`, `Next league "${nextTier.name[1]}" unlocked! (weight cap ${nextTier.cap}kg)`) : ''}</p>` : ''}
    ${scrapChamp ? `<p class="big gold">🥫 ${T('고철 도전 성공! 처음 고철 그대로 모든 보스!', 'Scrap Challenge cleared! Every boss with starter scrap!')}</p>` : ''}
    ${dmg.length ? `<div class="dmg"><h4>${T('다친 부품', 'Damaged parts')}</h4>${dmg.map(([s, it]) => `<span class="${it.cond <= 0 ? 'broke' : ''}">${T(...SLOT_NAME[s])} ${it.cond <= 0 ? T('고장!', 'BROKEN!') : Math.round(it.cond) + '%'}</span>`).join('')}<p class="dim">${T('차고 「수리」 탭에서 고쳐요.', 'Fix them in the garage Repair tab.')}</p></div>` : ''}
    <p class="dim" id="rankLine">${boardLine() || ''}</p>
    <p class="dim">${T('고물상에 새 상자가 들어왔어요.', 'New crates arrived at the junkyard.')}</p>
    <div class="row"><button class="big" id="ok">${T('동네로', 'To town')}</button>${newVillage ? `<button class="big" id="goV">🚌 ${T('바로 가기', 'Go now')}</button>` : ''}${!win && spec.kind === 'career' ? `<button id="re">${T('다시 도전', 'Retry')}</button>` : ''}<button id="brd">🌍 ${T('세계 랭킹', 'World ranking')}</button></div>`, 'result');
  bindArt();
  $('#ok').onclick = () => { F = null; goVillage(); };
  if ($('#goV')) $('#goV').onclick = () => { F = null; rideTo(newVillage); };
  $('#brd').onclick = () => openBoard();
  if ($('#re')) $('#re').onclick = () => { F = null; preFight(spec); };
}

// ───────── 첫 상대 = 연습 (화면에 하나씩 알려 줌)
const TUT = [
  { s: ['막아 봐!  ← 뒤로 당기고 있기 (앉아서 당기면 아래도 막음)', 'Block!  Hold ← away (down-back blocks lows)'], ev: e => e.t === 'block' && e.who === 0 },
  { s: ['때려 봐!  U 약손 · I 강손 · J 약발 · K 강발', 'Hit!  U LP · I HP · J LK · K HK'], ev: e => e.t === 'hit' && e.who === 1, n: 2 },
  { s: ['필살 L 눌러 봐!  (→+L, ↓+L 은 다른 기술)', 'Press L for a special!  (→+L, ↓+L are others)'], ev: e => e.t === 'special' && e.who === 0 },
  { s: ['명령으로도 돼:  ↓ 다음 → 하고 U', 'Or by command:  ↓ then → then U'], ev: e => e.t === 'special' && e.who === 0 },
  { s: ['발 필살 ;  ·  머리·몸통 H', 'Leg special ;  ·  head/core H'], ev: e => e.t === 'special' && e.who === 0 },
  { s: ['게이지가 꽉 차면 O = 초필살!', 'Full meter: O = super!'], ev: e => e.t === 'super' && e.who === 0, wait: () => F.f[0].meter >= 100 },
];
function tutCheck(tu) {
  const st = TUT[tu.i]; if (!st) return;
  for (const e of F.events) if (st.ev(e)) { tu.ok++; if (tu.ok >= (st.n || 1)) { tu.i++; tu.ok = 0; tu.t = 0; sfx.good(); break; } }
}
function drawTut(tu, now) {
  const st = TUT[tu.i]; if (!st || F.phase !== 'fight') return;
  if (st.wait && !st.wait()) return;
  tu.t++;
  const s = T(...st.s), a = Math.min(1, tu.t / 12);
  ctx.save(); ctx.globalAlpha = a; ctx.font = 'bold 22px "Gowun Dodum", sans-serif'; ctx.textAlign = 'center';
  const w = ctx.measureText(s).width + 50, y = 150 + Math.sin(now * 0.004) * 3;
  ctx.fillStyle = 'rgba(255,210,63,.95)'; ctx.beginPath(); ctx.roundRect(480 - w / 2, y - 22, w, 40, 12); ctx.fill();
  ctx.fillStyle = '#14161a'; ctx.fillText(s, 480, y + 6);
  ctx.font = '12px sans-serif'; ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fillText(T(`연습 ${tu.i + 1}/${TUT.length}`, `Tutorial ${tu.i + 1}/${TUT.length}`), 480, y + 34);
  ctx.restore();
}

// ───────── 기술표 (명령 + 쉬운 키 둘 다)
const DIRTXT = { n: '', f: '→+', d: '↓+', b: '←+' };
const easyTxt = e => e && e.easy ? `${DIRTXT[e.easy[1]]}${e.easy[0]}` : '';
function easyHint(f) {
  const pick = (k, d) => f.easy[k][d];
  const items = [['sp', 'n'], ['sp', 'f'], ['sp', 'd'], ['sk', 'n'], ['sk', 'f'], ['sk', 'd'], ['sh', 'n'], ['su', 'n']].map(([k, d]) => pick(k, d)).filter((e, i) => e && (i < 4 || i > 5 || e.custom));
  return items.map(e => [easyTxt(e).replace('+', ''), T(...e.name), !!e.custom]).concat([['Esc', T('기술표', 'Moves'), false]]);
}
function moveList(f, back) {
  const grp = { F: ['앞팔', 'Front arm'], B: ['뒷팔', 'Back arm'], L: ['다리', 'Legs'], H: ['머리', 'Head'], C: ['몸통', 'Core'], S: ['초필살 (게이지 MAX)', 'Supers (full meter)'] };
  const btn = e => e.su ? T('손', 'P') : e.btn === 'K' ? T('발', 'K') : e.group === 'F' ? T('약손', 'LP') : e.group === 'B' ? T('강손', 'HP') : T('손', 'P');
  const row = e => `<tr><td>${T(...e.name)}</td><td><b>${CMD_TXT[e.cmd]}</b>+${btn(e)}<br><small>${T('키보드', 'Keys')}: ${CMD_EASY[e.cmd]} +${btn(e)}</small></td><td class="ek">${easyTxt(e) || '—'}</td></tr>`;
  const common = [
    [NORMALS.fLK.name, '→+' + T('약발', 'LK'), T('중단: 앉아 막기 못 함', 'Overhead')], [NORMALS.cHK.name, '↓+' + T('강발', 'HK'), T('하단·넘어뜨림', 'Low knockdown')],
    [NORMALS.cHP.name, '↓+' + T('강손', 'HP'), T('대공', 'Anti-air')], [T('점프 공격', 'Jump attacks') === 'x' ? [] : ['점프 공격', 'Jump attacks'], '↑ ' + T('후 손/발', 'then P/K'), T('중단', 'Overhead')],
    [NORMALS.bdA.name, '←← ' + T('중 강손', 'then HP'), ''], [['잡아 던지기', 'Throw'], T('붙어서 →/←+강손', 'Close →/←+HP'), ''],
    [['들어 던지기', 'Lift Toss'], T('붙어서 →+강발', 'Close →+HK'), T('벽꽝', 'Wall bounce')], [NORMALS.GC.name, T('막는 중 강손+강발 (또는 O)', 'While blocking HP+HK (or O)'), T('게이지 50', '50 meter')],
    [['EX 필살', 'EX special'], T('필살 명령 + 손 두 개 (쉬운 키는 필살키+O)', 'Command + both P (easy: SP key + O)'), T('게이지 33', '33 meter')],
  ];
  const same = f.parts.armF.id === f.parts.armB.id;
  if (same) grp.F = ['팔 (약손=앞팔 · 강손=뒷팔 같은 기술)', 'Arms (LP or HP)'];
  const groups = ['F', 'B', 'L', 'H', 'C', 'S'].filter(g => !(same && g === 'B')).map(g => [g, f.specials.filter(e => e.group === g)]).filter(([, l]) => l.length);
  const uniq = new Set(f.specials.map(e => e.def)).size;
  const custom = Object.entries(f.customMoves || {});
  overlay(`<h2>📜 ${T('기술표', 'Move list')} <small>${T(`필살 ${uniq}개 · 공통 17개`, `${uniq} specials · 17 common`)}</small></h2>
    <p class="dim">${T('키보드는 대각선 없이 ↓ 다음 → 만 눌러도 돼요. 쉬운 키: L=팔 · ;=다리 · H=머리/몸통 · O=초필살 (방향 같이 누르면 다른 기술)', 'On keyboard, ↓ then → works (no diagonal needed). Easy keys: L=arm · ;=legs · H=head/core · O=super (add a direction for others)')}</p>
    <div class="mlist">${groups.map(([g, l]) => `<h4>${T(...grp[g])}</h4><table>${l.map(row).join('')}</table>`).join('')}
      ${custom.length ? `<h4>${T('내가 만든 기술', 'My moves')}</h4><table>${custom.map(([slot, m]) => `<tr><td>${m.name[0]}</td><td><b>${{ '22P': '↓↓+' + T('손', 'P'), '22K': '↓↓+' + T('발', 'K') }[slot] || slot}</b></td><td></td></tr>`).join('')}</table>` : ''}
      <h4>${T('공통 기술', 'Common moves')}</h4><table>${common.map(([n, c, d]) => `<tr><td>${T(...n)}</td><td><b>${c}</b></td><td class="dim">${d}</td></tr>`).join('')}</table></div>
    <button id="bk">${T('돌아가기', 'Back')}</button>`, 'movelist');
  $('#bk').onclick = back;
}

// ───────── 루프
let lastNow = 0, frameNo = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = now - (lastNow || now); lastNow = now;
  if (autoTick(dt)) applyRes();
  // 30fps 고정: 그리기만 한 번 건너뜀 (싸움 계산은 그대로 60번)
  if (GFX.lock30 && (frameNo++ & 1)) { if (mode === 'fight' && F) { const fc = fightCtx; fc.acc += Math.min(100, now - fc.last); fc.last = now; while (fc.acc >= 1000 / 60) { fc.acc -= 1000 / 60; fightTick(); } } return; }
  ctx.setTransform(RES, 0, 0, RES, 0, 0);
  const edges = mode === 'fight' ? [] : takeEdges();
  if (mode === 'fight' && F) {
    const fc = fightCtx;
    fc.acc += Math.min(100, now - fc.last); fc.last = now;
    while (fc.acc >= 1000 / 60) { fc.acc -= 1000 / 60; fightTick(); }
    if (fc.tut) tutCheck(fc.tut);
    view.handle(F, T); fc.evN = 0;
    view.draw(F, T, fc.names, now, fc.hint);
    if (fc.tut) drawTut(fc.tut, now);
  } else if ((mode === 'town' || mode === 'menu') && town) {
    if (mode === 'town') { const h = held(); town.update(h, edges); if (edges.includes('pause')) menu(); }
    // 메뉴·차고 뒤의 동네는 한 번만 그려 둠 (가만히 있으니까)
    if (mode === 'town' || !frame.menuDrawn) { town.draw(ctx, T, eqParts(), now); if (mode === 'menu') { ctx.fillStyle = 'rgba(10,8,16,.55)'; ctx.fillRect(0, 0, 960, 540); frame.menuDrawn = true; } }
    if (mode === 'town') frame.menuDrawn = false;
  } else {
    // 처음 화면(#front 가 덮음)·이야기·조작법 배경: 마을 그림을 어둡게. 로봇은 가만히.
    if (front.hidden) { // 처음 화면은 #front 층이 다 그림
      ctx.fillStyle = '#2a1a10'; ctx.fillRect(0, 0, 960, 540);
      if (VILLAGE_BG.complete && VILLAGE_BG.naturalWidth) ctx.drawImage(VILLAGE_BG, 0, 0, 960, 540);
      ctx.fillStyle = 'rgba(20,10,6,.55)'; ctx.fillRect(0, 0, 960, 540);
      const parts = save ? eqParts() : Object.fromEntries(SLOTS.map(s => [s, { id: STARTER[s], cond: 100 }]));
      drawRobotAt(ctx, parts, 200, 470, 1.6, 1, P({ aF: [0.55, 1.65] }), { t: 0, shadowY: 470 });
      drawRobotAt(ctx, Object.fromEntries(SLOTS.map(s => [s, { id: CAREER[3].parts[s], cond: 100 }])), 770, 470, 1.6, -1, IDLE, { t: 0, paint: CAREER[3].paint, shadowY: 470 });
    }
  }
  for (const p of previews) {
    if (!p.c.canvas.isConnected) continue;
    // 가만히 있는 그림(still)은 처음 몇 번만 그리고 그 뒤로는 0.5초에 한 번(늦게 온 그림 반영용) — 탑 로비의 로봇 5대를 매 프레임 다시 그리지 않음
    if (p.opts.still && (p.n = (p.n || 0) + 1) > 3 && p.n % 30) continue;
    p.c.clearRect(0, 0, p.w, p.h);
    const b = p.opts.still ? 0 : Math.sin(now * 0.003);
    drawRobotAt(p.c, p.partsFn(), p.w / 2, p.h - 8, p.s, p.opts.f || 1, p.opts.pose || P({ dy: b * 1.5 }), { t: p.opts.still ? 0 : now, paint: p.opts.paint, shadowY: p.h - 8, attach: p.opts.attach !== undefined ? p.opts.attach : p.opts.paint ? null : save && save.attach });
  }
}

// ───────── 시작
initInput(cv);
preloadStages(); preloadFx();
buildTouch(touchRoot); relabelTouch(touchRoot, T);
function fit() {
  const s = Math.min(innerWidth / 960, innerHeight / 540);
  document.documentElement.style.setProperty('--s', s);
  applyRes();
}
addEventListener('resize', fit); fit();
initBoard({ getLang: () => lang });
setSoundVolume(volOf('sfxVol')); setMusicVolume(volOf('musVol'));
// 판 수 세기: ?allclear·?testwin·자동 시험 브라우저·집(localhost)에서는 안 보냄 (js/stat.js)
initStat({ test: ALLCLEAR || QS.has('testwin') });
// 마을 거리 챔피언 명판: 세계 랭킹 1위 이름 (못 닿으면 그냥 「무적」). 시험 브라우저·?allclear 는 진짜 서버에 안 감
if (!navigator.webdriver && !ALLCLEAR) fetch('https://scores.ledeuxions.com/scrapchamp/top?limit=1', { credentials: 'omit' }).then(r => r.ok ? r.json() : null).then(j => setChampName(j && j[0] && j[0].n)).catch(() => { });
if (ALLCLEAR) {
  // 시험용 다 깬 상태: 열 때마다 새로 만듦(따로 칸) → 바로 마을
  save = allClearSave(); store(); setSound(save.sound); setMusic(save.music);
  const tag = document.createElement('div'); tag.id = 'testTag'; tag.textContent = T('🧪 시험용 · 다 깬 상태', '🧪 Test · all cleared'); document.body.appendChild(tag);
  // 처음 화면을 건너뛰어 버튼(initAudio)을 안 거침 → 마을 발소리·문소리가 첫 싸움 전까지 안 났음. 첫 손짓에 소리 켜기
  const wake = () => { initAudio(); removeEventListener('pointerdown', wake); removeEventListener('keydown', wake); };
  addEventListener('pointerdown', wake); addEventListener('keydown', wake);
  goVillage();
} else if (DEV && QS.has('testwin')) {
  // 시험용: 모든 리그/보스/도전자 이긴 상태로 → 다음 리그 넘어가는 흐름 확인
  save = load() || newSave();
  CAREER.forEach(c => { save.beaten[c.id] = true; if (c.boss) save.beatenStarter[c.id] = true; });
  NPCS.forEach(n => { save.npc[n.id] = true; });
  save.money = Math.max(save.money||0, 99999); save.scrap = Math.max(save.scrap||0, 99);
  store(); setSound(save.sound); setMusic(save.music); goVillage();
} else { title(); }
requestAnimationFrame(frame);
loadArt();

// 시험용 손잡이 (Playwright)
window.__game = {
  ART, GFX, get RES() { return RES; }, get save() { return save; }, get mode() { return mode; }, get fight() { return F; }, get bgm() { return currentBgm(); }, musicOn, T,
  sim(ctrl, oppIdx, seed = 1, parts) {
    const P0 = parts || STARTER, opp = CAREER[oppIdx];
    const mk = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { id: v, cond: 100 }]));
    const f = new Fight({ parts: mk(P0) }, { parts: mk(opp.parts), ...careerCfg(opp) }, { seed });
    const A = ctrl === 'masher' ? makeMasher(seed * 7 + 1) : makeAI(ctrl, seed * 13 + 2), B = makeAI(opp.style, seed * 17 + 3, careerOver(opp));
    let n = 0; while (f.phase !== 'matchend' && n < 60 * 60 * 8) { if (f.phase === 'corner') f.nextRound(); f.step(A(f, f.f[0], f.f[1]), B(f, f.f[1], f.f[0])); f.events.length = 0; n++; }
    return { win: f.winner === 0, wins: f.wins.join('-'), frames: n };
  },
  SCENES, VILLAGES, openBus, rideTo: id => rideTo(villageById(id)), goTown, goVillage, get town() { return town; }, openGarage, openShop, openJunk, openRing, preFight, title, records, openBoard,
  newGame() { save = newSave(); store(); goVillage(); },
  TOWER_NAME, tower, towerNet, get towerState() { return towerState(save); }, get fightCtx() { return fightCtx; },
};
