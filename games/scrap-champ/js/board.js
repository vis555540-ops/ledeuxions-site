// 세계 랭킹 (scores.ledeuxions.com/scrapchamp). 한 판 점수 = 오른 리그 + 보스에게 넣은 총 피해 + 클린 보너스.
// 결제·뽑기 없음. 이름은 영문/숫자 3글자. 새 최고 점수일 때만 서버로 보냄.
// 서버가 아직 안 깔렸거나 오프라인이면 → 이 기기 안의 로컬 순위판으로 작동(기능이 안 꺼짐).
const API = 'https://scores.ledeuxions.com/scrapchamp/';
const VER = 'scrap-1';
const KEY = 'scrap_board';
const BAD = new Set(['FUK','FUC','FCK','FKU','FUX','SEX','SXY','ASS','AZZ','CUM','KKK','NIG','NGR','NGA','FAG','FGT','DIK','DIX','COK','KOK','TIT','VAG','JIZ','NAZ','SS1','WTF','PIS','XXX','SHT','CRP','HOE','WHR','SUK','KYS','RPE','SSI','SIB','SBL','BJS','NYN','JEW']);
const TITLES = { 0: ['고철 신입', 'Rookie'], 1: ['골목 챔피언', 'Alley Champ'], 2: ['동네 챔피언', 'Town Champ'], 3: ['지역 챔피언', 'Regional Champ'], 4: ['세계 챔피언', 'World Champ'] };

let getLang = () => 'ko';
const TXT = {
  ko: { title: '🌍 세계 랭킹', world: '세계 순위', you: '내 점수', none: '아직 기록이 없어요 — 첫 1위가 되어 보세요!', off: '오프라인 · 이 기기 기록만 보여요', close: '닫기', pb: '새 최고 점수!', name: '순위판에 올릴 이름 (영문·숫자 3글자)', ok: '올리기', skip: '나중에', bad: '다른 이름을 골라 주세요', rank: '세계 {0}위', first: '첫 기록!', loading: '불러오는 중…', tier: '리그', dmg: '보스 피해', clean: '클린', local: '이 기기 순위' },
  en: { title: '🌍 World Ranking', world: 'World Ranking', you: 'Your score', none: 'No scores yet — be the first!', off: 'Offline · showing this device only', close: 'Close', pb: 'New high score!', name: 'Name for the board (3 letters, A-Z/0-9)', ok: 'Submit', skip: 'Not now', bad: 'Pick another name', rank: 'World #{0}', first: 'First record!', loading: 'Loading…', tier: 'Tier', dmg: 'Boss dmg', clean: 'Clean', local: 'This device' },
};
const L = () => TXT[getLang()] || TXT.ko;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const tierName = t => (TITLES[t] || TITLES[0])[getLang() === 'ko' ? 0 : 1];
// 칭호 배지 (리그 1~4 = 골목/동네/지역/세계). 그림 없으면 자동 숨김.
const BADGEK = { 1: 'alley', 2: 'town', 3: 'regional', 4: 'world' };
const badgeTag = t => BADGEK[t] ? `<img src="assets/badges/badge_${BADGEK[t]}_64.webp" alt="" onerror="this.remove()" style="height:19px;vertical-align:middle;margin-right:3px${t === 3 ? ';filter:brightness(1.18) contrast(1.07)' : ''}">` : '';
// 상위 3위 메달 · 랭킹판 지구본 아이콘 (그림 없으면 이모지/글자로 대체)
const MEDALS = ['medal_gold', 'medal_silver', 'medal_bronze'], MEDALFB = ['🥇', '🥈', '🥉'];
const medalTag = i => i < 3 ? `<img src="assets/icons/${MEDALS[i]}.webp" alt="" onerror='this.outerHTML=${JSON.stringify(MEDALFB[i])}' style="height:20px;vertical-align:middle;margin-right:4px">` : `<span style="display:inline-block;width:20px;margin-right:4px;text-align:center;opacity:.6">${i + 1}</span>`;
const rankIconTag = `<img src="assets/icons/icon_world_rank.webp" alt="" onerror="this.remove()" style="height:24px;vertical-align:middle;margin-right:6px">`;

let st = { name: '', best: 0, bestT: 0, local: [] };
try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { } };

async function get(path, ms = 4000) {
  const ac = new AbortController(), to = setTimeout(() => ac.abort(), ms);
  try { const r = await fetch(API + path, { signal: ac.signal, credentials: 'omit' }); return r.ok ? await r.json() : null; } catch (e) { return null; } finally { clearTimeout(to); }
}
// 로컬 순위판: 이름별 최고 점수만, 내림차순
function localAdd(name, v, t) {
  const m = new Map(st.local.map(r => [r.n, r]));
  const cur = m.get(name);
  if (!cur || v > cur.v) m.set(name, { n: name, v, t });
  st.local = [...m.values()].sort((a, b) => b.v - a.v).slice(0, 50); save();
}
function localRank(v) { return st.local.filter(r => r.v > v).length + 1; }

const CSS = `
#sbScr{position:fixed;inset:0;z-index:70;display:none;align-items:center;justify-content:center;background:rgba(18,12,6,.6);padding:12px}
#sbScr.on{display:flex}
#sbScr .sbp{max-width:460px;width:100%;max-height:90vh;overflow:auto;background:#241a12;border:3px solid #ffd23f;border-radius:16px;padding:18px 20px;text-align:center;color:#f3e7d0;box-shadow:0 10px 0 rgba(0,0,0,.35)}
#sbScr h2{margin:.2em 0;color:#ffd23f}
#sbScr ol{margin:8px 0;padding-left:30px;text-align:left;font-size:16px}
#sbScr li{padding:3px 0;border-bottom:1px dashed rgba(255,226,168,.22)}#sbScr li b{float:right}#sbScr li.me{color:#7ee05a;font-weight:800}
#sbScr .sbmine{margin-top:8px;color:#ffd23f;font-weight:700}
#sbScr .sbstate{min-height:1.2em;opacity:.85;font-size:14px}
#sbScr button{font:inherit;cursor:pointer;border:0;border-radius:10px;padding:8px 18px;margin-top:10px;background:#ff8a1f;color:#1a120a;font-weight:800;box-shadow:0 4px 0 #a2541c}
#sbName{position:fixed;inset:0;z-index:80;display:none;align-items:center;justify-content:center;background:rgba(18,12,6,.72);padding:12px}
#sbName.on{display:flex}
#sbName .sbp{max-width:360px}
#sbName input{font:inherit;font-size:34px;font-weight:900;width:170px;text-align:center;letter-spacing:10px;text-transform:uppercase;border-radius:12px;border:3px solid #ffe2a8;background:#fff6e3;color:#2b1d12;padding:6px;margin-top:10px;user-select:text;-webkit-user-select:text}
#sbMsg{color:#ff8a6a;min-height:1.2em;font-size:13px;margin-top:6px}
#sbName .row{display:flex;gap:10px;justify-content:center}
#sbToast{position:fixed;left:50%;top:13%;transform:translateX(-50%);z-index:90;background:rgba(36,26,18,.95);border:2px solid #ffd23f;color:#ffd23f;font-weight:800;padding:10px 18px;border-radius:12px;pointer-events:none;opacity:0;transition:opacity .25s;text-align:center;max-width:90vw}
#sbToast.on{opacity:1}`;

function toast(t) { const e = document.getElementById('sbToast'); if (!e) return; e.innerHTML = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 3400); }

export function initBoard(opts = {}) {
  if (opts.getLang) getLang = opts.getLang;
  if (document.getElementById('sbScr')) return;
  const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s);
  const d = document.createElement('div');
  d.innerHTML = `
    <div id="sbScr"><div class="sbp"><h2 id="sbH"></h2><div id="sbState" class="sbstate"></div><div id="sbList"></div><div id="sbMine" class="sbmine"></div><button id="sbClose"></button></div></div>
    <div id="sbName"><div class="sbp"><div style="font-size:22px;font-weight:900;color:#ffd23f" id="sbPB"></div><div id="sbNameL" style="margin:8px 0"></div><input id="sbIn" maxlength="3" autocomplete="off" autocapitalize="characters" spellcheck="false"><div id="sbMsg"></div><div class="row"><button id="sbOk"></button><button id="sbSkip" style="background:#5a4a38;box-shadow:0 4px 0 #332a1f;color:#f3e7d0"></button></div></div></div>
    <div id="sbToast"></div>`;
  document.body.appendChild(d);
  document.getElementById('sbClose').onclick = () => document.getElementById('sbScr').classList.remove('on');
  const inp = document.getElementById('sbIn');
  for (const ev of ['keydown', 'keyup', 'keypress']) inp.addEventListener(ev, e => { e.stopPropagation(); if (ev === 'keydown' && e.key === 'Enter') document.getElementById('sbOk').click(); });
  inp.addEventListener('input', () => { inp.value = inp.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3); });
  for (const id of ['sbScr', 'sbName']) document.getElementById(id).addEventListener('pointerdown', e => e.stopPropagation());
}

// 짧은 한 줄(처음 화면·결과 화면): 내 점수·등수가 있으면 보여 줌
export function boardLine() {
  if (!st.best) return '';
  const l = L();
  return `${l.title} · ${l.you} ${st.best.toLocaleString()} <small>(${tierName(st.bestT)})</small>`;
}

export async function openBoard() {
  const l = L();
  document.getElementById('sbH').innerHTML = rankIconTag + esc(l.world);
  document.getElementById('sbClose').textContent = l.close;
  const scr = document.getElementById('sbScr'); scr.classList.add('on');
  const stEl = document.getElementById('sbState'), listEl = document.getElementById('sbList'), mineEl = document.getElementById('sbMine');
  stEl.textContent = l.loading; listEl.innerHTML = ''; mineEl.textContent = '';
  const rows = await get('top?limit=10');
  const online = Array.isArray(rows);
  const data = online ? rows : st.local.slice(0, 10);
  stEl.textContent = online ? '' : l.off;
  if (!data.length) { listEl.innerHTML = `<p>${l.none}</p>`; }
  else listEl.innerHTML = `<ol style="list-style:none;padding-left:4px">${data.map((r, idx) => `<li class="${r.n === st.name ? 'me' : ''}">${medalTag(idx)}${badgeTag(r.t)}${esc(r.n)} <small>${tierName(r.t)}</small> <b>${(r.v || 0).toLocaleString()}</b></li>`).join('')}</ol>`;
  if (st.best) {
    const rk = online && st.serverRank ? st.serverRank : localRank(st.best);
    mineEl.innerHTML = `${l.you}: <b>${st.best.toLocaleString()}</b> · ${l.rank.replace('{0}', rk)}`;
  }
}

function askName() {
  return new Promise(res => {
    const l = L(), box = document.getElementById('sbName'), inp = document.getElementById('sbIn'), msg = document.getElementById('sbMsg');
    document.getElementById('sbPB').textContent = '★ ' + l.pb + ' ★';
    document.getElementById('sbNameL').textContent = l.name;
    document.getElementById('sbOk').textContent = l.ok; document.getElementById('sbSkip').textContent = l.skip;
    inp.value = st.name || ''; msg.textContent = ''; box.classList.add('on'); setTimeout(() => inp.focus(), 50);
    document.getElementById('sbOk').onclick = () => {
      const n = inp.value; if (!/^[A-Z0-9]{3}$/.test(n) || BAD.has(n)) { msg.textContent = l.bad; return; }
      box.classList.remove('on'); res(n);
    };
    document.getElementById('sbSkip').onclick = () => { box.classList.remove('on'); res(''); };
  });
}

// 한 판 끝나고 호출. score = 종합 점수, tier = 최고로 깬 리그(0~4), dmg/clean = 참고값.
export async function submitRun({ score, tier = 0, dmg = 0, clean = 0 }) {
  score = Math.max(0, Math.round(score || 0));
  if (!score || score <= st.best) return { posted: false, rank: st.best ? localRank(st.best) : 0 };
  st.best = score; st.bestT = tier; save();
  if (!st.name) { const n = await askName(); if (!n) { localAdd('YOU', score, tier); return { posted: false, rank: localRank(score) }; } st.name = n; save(); }
  localAdd(st.name, score, tier);                 // 로컬에는 항상 반영(폴백)
  if (navigator.onLine === false) return { posted: false, rank: localRank(score) };
  const ac = new AbortController(), to = setTimeout(() => ac.abort(), 5000);
  try {
    const r = await fetch(API + 'score', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: st.name, score, tier, dmg: Math.round(dmg) || 0, clean: clean | 0, ver: VER }), credentials: 'omit', signal: ac.signal });
    const j = await r.json().catch(() => null);
    if (j && j.ok) { st.serverRank = j.rank; save(); toast(`🌍 ${L().rank.replace('{0}', j.rank)}`); return { posted: true, rank: j.rank }; }
  } catch (e) { } finally { clearTimeout(to); }
  return { posted: false, rank: localRank(score) };
}

export function myBest() { return { score: st.best, tier: st.bestT, name: st.name }; }
