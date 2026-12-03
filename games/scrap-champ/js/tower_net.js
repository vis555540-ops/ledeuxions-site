// 랭킹의 탑 서버와 말하기 (design/tower.md 4·7절, plan T7). 화면 코드 없음 → node 시험에서도 읽힘.
// 🚨 절대 놀이를 막지 않는다: 모든 요청은 4초 시간 초과, 실패는 조용히 null → 탑은 넣어 둔 로봇(js/towerbots.js)으로 간다.
// 받은 사람 로봇은 그 주 동안 기기에 넣어 둔다(받은 뒤 오프라인이 돼도 그 묶음은 사람 로봇으로 논다).
// 내려받은 로봇은 여기서 validateBuild 를 한 번 더 돌린다. 틀리면 그 층은 우리 로봇 그대로.
import { validateBuild, GHOST_STYLES, TV, botNameOf } from './ghost.js';
import { BLOCK, floorOf } from './towerbots.js';

// 🚨 진짜 서버 주소는 이 한 줄. (Worker `scrapchamp-tower`, worker_scrapchamp/)
export const TOWER_API = 'https://scores.ledeuxions.com/scrapchamp/tower/';
const STORE_KEY = 'gocheol_tower_net', KEEP_BLOCKS = 6, EMPTY_TTL = 3600e3, TIMEOUT = 4000;
const BAD = new Set(['FUK','FUC','FCK','FKU','FUX','SEX','SXY','ASS','AZZ','CUM','KKK','NIG','NGR','NGA','FAG','FGT','DIK','DIX','COK','KOK','TIT','VAG','JIZ','NAZ','SS1','WTF','PIS','XXX','SHT','CRP','HOE','WHR','SUK','KYS','RPE','SSI','SIB','SBL','BJS','NYN','JEW']);

// 어느 서버로? null = 서버 안 씀(넣어 둔 로봇만).
//   ?allclear·?testwin(시험 배지) → 안 씀 · 자동 시험 브라우저(navigator.webdriver) → 안 씀 · ?towerapi=off → 안 씀
//   ?towerapi=http://localhost:포트/…  → 맥 안 시험 서버(주소는 localhost 만 받음: 열쇠를 다른 곳으로 보내게 만드는 링크 방지)
export function pickApi({ qs, test, webdriver }) {
  if (test) return null;
  const o = qs && qs.get('towerapi');
  if (o === 'off') return null;
  if (o && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(o)) return o.endsWith('/') ? o : o + '/';
  if (webdriver) return null;
  return TOWER_API;
}

// 서버가 준 로봇 한 대 → 탑 층. 하나라도 이상하면 null (그 층은 넣어 둔 로봇).
export function cleanFloor(h, cls, block) {
  try {
    if (!h || typeof h !== 'object') return null;
    if (!Number.isInteger(h.f) || h.f < floorOf(block, 0) || h.f > floorOf(block, BLOCK - 2)) return null;      // 묶음의 1~4번째 층만 (5번째 = 층지기)
    if (typeof h.id !== 'string' || !/^[a-z0-9]{12}$/.test(h.id)) return null;
    if (typeof h.name !== 'string' || !/^[A-Z0-9]{3}$/.test(h.name) || BAD.has(h.name)) return null;
    if (!Array.isArray(h.bn) || h.bn.length !== 2 || !h.bn.every(n => Number.isInteger(n) && n >= 0 && n < 32)) return null;
    if (typeof h.paint !== 'string' || !/^#[0-9a-f]{6}$/.test(h.paint)) return null;
    if (!GHOST_STYLES.includes(h.style)) return null;
    const bias = {}; for (const k of ['jump', 'throw', 'special']) { const v = h.bias && h.bias[k]; if (![-1, 0, 1, undefined, null].includes(v)) return null; bias[k] = v || 0; }
    const v = validateBuild(h.build);
    if (!v.ok || v.cls !== cls) return null;
    return { f: h.f, id: h.id, keeper: false, human: true, name: h.name, style: h.style, bias, paint: h.paint, bn: [h.bn[0], h.bn[1]], robot: botNameOf(h.bn), build: v.build, wt: v.wt, ok: true };
  } catch (e) { return null; }
}
// 넣어 둔 묶음에 사람 로봇을 같은 층 자리에 끼움. only = 이 묶음을 시작할 때 있던 로봇 id (오르는 도중에 상대가 바뀌지 않게)
export function mergeFloors(bundled, humans, only) {
  const use = (humans || []).filter(h => !only || only.includes(h.id));
  return bundled.map(fl => (!fl.keeper && use.find(h => h.f === fl.f)) || fl);
}

export function makeNet({ api, fetch: f = globalThis.fetch, storage = null, now = Date.now, online = () => true }) {
  let mem = null;
  const load = () => { if (mem) return mem; try { mem = JSON.parse((storage && storage.getItem(STORE_KEY)) || 'null'); } catch (e) { mem = null; } if (!mem || typeof mem !== 'object' || !mem.b) mem = { week: 0, b: {} }; return mem; };
  const save = () => { try { storage && storage.setItem(STORE_KEY, JSON.stringify(mem)); } catch (e) { } };
  const on = !!api && typeof f === 'function';
  // 실패·시간 초과·오프라인 → null. 서버가 틀렸다고 한 것은 { error, status } 로.
  async function req(path, body, method = 'POST') {
    if (!on || online() === false) return null;
    const ac = typeof AbortController !== 'undefined' ? new AbortController() : null, to = setTimeout(() => ac && ac.abort(), TIMEOUT);
    try {
      const r = await f(api + path, method === 'GET' ? { signal: ac && ac.signal, credentials: 'omit' } : { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), credentials: 'omit', signal: ac && ac.signal });
      const j = await r.json().catch(() => null);
      if (!j || typeof j !== 'object') return null;
      return r.ok ? j : { error: j.error || 'server', f: j.f, status: r.status };
    } catch (e) { return null; } finally { clearTimeout(to); }
  }
  const good = j => j && !j.error ? j : null;
  const slot = (cls, block) => `${cls}:${block}`;
  function cached(cls, block, week) { const m = load(); return m.week === week ? m.b[slot(cls, block)] || null : null; }
  return {
    on, api,
    cached,
    // 받아 둔 게 없거나, 「사람 로봇 없음」 을 받은 지 한 시간이 지났으면 다시 물어봄
    stale(cls, block, week) { const c = cached(cls, block, week); return !c || (!c.floors.length && now() - c.at > EMPTY_TTL); },
    async fetchBlock(key, cls, block, week) {
      const j = good(await req('floors', { key, cls, block, tv: TV }));
      if (!j || !Array.isArray(j.floors) || typeof j.tok !== 'string' || j.week !== week) return null;
      const seen = new Set(), floors = [];
      for (const h of j.floors.slice(0, BLOCK - 1)) { const c = cleanFloor(h, cls, block); if (c && !seen.has(c.f) && !floors.some(x => x.id === c.id)) { seen.add(c.f); floors.push(c); } }
      const m = load(); if (m.week !== week) { m.week = week; m.b = {}; }
      m.b[slot(cls, block)] = { tok: j.tok.slice(0, 400), at: now(), floors };
      const keys = Object.keys(m.b).sort((a, b) => m.b[a].at - m.b[b].at); while (keys.length > KEEP_BLOCKS) delete m.b[keys.shift()];
      save();
      return floors;
    },
    // 내 로봇 올리기 (누를 때만). → { ok, id, cls, … } | { error, f, status } | null(못 닿음)
    upload: (key, entry) => req('bot', { key, tv: entry.tv, name: entry.name, bn: entry.bn, paint: entry.paint, style: entry.style, bias: entry.bias, prog: entry.prog, build: entry.build }),
    remove: async (key, cls) => !!good(await req('bot/delete', { key, cls })),
    // 묶음이 끝났을 때 한 번: 사람 로봇과의 승패 + 내 최고 층. 표(tok)가 없으면(오프라인에서 시작한 묶음) 안 보냄.
    async result(key, cls, block, week, res, best, name) {
      const c = cached(cls, block, week); if (!c || !c.tok) return null;
      const list = Object.entries(res || {}).filter(([id]) => c.floors.some(h => h.id === id)).map(([id, w]) => ({ id, w: w ? 1 : 0 }));
      return good(await req('result', { key, tok: c.tok, cls, res: list, best: best | 0, name: /^[A-Z0-9]{3}$/.test(name || '') ? name : undefined }));
    },
    me: async key => good(await req('me', { key })),
    async top(cls) { const j = await req(`top?cls=${cls}&limit=10`, null, 'GET'); return Array.isArray(j) ? j.filter(r => r && /^[A-Z0-9]{3}$/.test(r.n) && !BAD.has(r.n) && Number.isInteger(r.f)).slice(0, 10) : null; },
    report: async (key, id) => !!good(await req('report', { key, id })),
  };
}
