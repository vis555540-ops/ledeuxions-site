/* ============================================================================
 * game.js — Publisher Tycoon logic + rendering (vanilla JS, no framework)
 * Depends on data.js (CONFIG, PLATFORMS, GAME_POOL, HYPE_FLAVOR, EVENTS, I18N)
 * ==========================================================================*/
"use strict";

const SAVE_KEY = "publisher_tycoon_v1";
const META_KEY = "publisher_tycoon_meta";   // persists ACROSS runs (prestige)
let S = null;          // game state
let lang = "en";
let autoTimer = null;
let lastToast = "";    // last toast message (also used by headless tests)
let toastTimer = null;

/* ---------- small helpers ---------- */
const $  = sel => document.querySelector(sel);
const $$ = sel => Array.from(document.querySelectorAll(sel));
/* null-safe text setter (some chrome elements only exist in the real DOM) */
function setTxt(sel, val){ const e = $(sel); if(e && "textContent" in e) e.textContent = val; }
const T  = k => (I18N[lang][k] ?? k);
/* pick EN or KO literal at call time (log/toast lines built with interpolation) */
function tr(en, ko){ return lang==="ko" ? ko : en; }
/* pull a data object's localized field: obj.<field>_ko when KO, else obj.<field> */
function L(obj, field){ return (lang==="ko" && obj && obj[field+"_ko"]!=null) ? obj[field+"_ko"] : (obj?obj[field]:""); }
/* genre + scout-line labels resolved by current language */
function genreName(g){ return (lang==="ko" && typeof GENRE_KO!=="undefined" && GENRE_KO[g]) ? GENRE_KO[g] : g; }
function flavorFor(g){ const m = (lang==="ko" && typeof HYPE_FLAVOR_KO!=="undefined") ? HYPE_FLAVOR_KO : HYPE_FLAVOR; return (m[g.hypeTag] || ""); }
const money = n => "$" + Math.round(n).toLocaleString();
const rnd = (a,b) => a + Math.random()*(b-a);
const clamp = (v,a,b) => Math.max(a, Math.min(b, v));
let uid = 1;

/* ---------- cross-run meta (PRESTIGE) ---------- */
function readMeta(){
  try{ return JSON.parse(localStorage.getItem(META_KEY)) || {}; }catch(e){ return {}; }
}
function writeMeta(m){ try{ localStorage.setItem(META_KEY, JSON.stringify(m)); }catch(e){} }
function prestigeLevel(){ return readMeta().prestige || 0; }

/* ---------- state ---------- */
function freshState(){
  const pl = prestigeLevel();               // permanent head start from past wins
  return {
    cash: CONFIG.START_CASH + pl*CONFIG.PRESTIGE_CASH,
    day: 1,
    rep: pl*CONFIG.PRESTIGE_REP,           // grows with hits, unlocks nothing mechanical but flavor
    prestige: pl,
    rivals: RIVALS.map(r=>({ id:r.id, titles:0, signings:0 })),  // AI competitor scoreboard
    rivalPressure: null,   // {genre, until, rival} — a fresh rival release burying a genre
    rivalEye: null,        // telegraph: {gid, rival} a rival is circling (snatches next day)
    awards: 0,             // trophies won at year-end ceremonies
    awardLog: [],          // [{year, bestSeller, topRated}]
    genreHits: {},         // {genre: hitCount} — for genre-domination win
    lastAwardYear: 0,      // last year index an awards ceremony fired for
    won: false,            // victory latch (ending shown)
    wonVia: null,          // which goal id was reached first
    office: 0,             // index into OFFICES (capacity + rent)
    roster: [],            // hired staff: [{id, role, stamina, resting}]
    amenities: [],         // installed office welfare items (ids into AMENITIES) — one-time buys
    staminaUnlocked: false,// one-time latch: has the condition/rest layer ever turned on?
    totalEarned: 0,
    vault: [],             // bought-but-unpublished games
    titles: [],            // published titles
    market: [],            // current marketplace listing
    marketDay: 0,
    trends: null,          // weekly {hot,rising,cold,week} genre trend (set on boot)
    log: [],
    seenHit: false, seenFlop: false,
    debtDays: 0,           // consecutive days at/below DEBT_LIMIT
    gameOver: false,       // bankruptcy latch
    debt: 0,               // outstanding loan balance (owed to the bank)
    loansTaken: 0,         // how many loans ever taken
    lastDecisionDay: 0,    // day the last DECISION pop-up was offered (frequency cap)
    pendingDecision: null, // id of a decision awaiting the player's choice (one at a time)
    coach: { step: 0, done: false },  // first-run guided coach (fresh saves only)
    netHist: [],           // net-worth history for the dashboard pixel chart (cosmetic)
    eventCooldowns: {}     // {eventId: day-until-it-may-fire-again} — no back-to-back repeats
  };
}

/* Brief non-blocking feedback (errors, confirmations). Never a dead action:
 * every blocked click says why. Also stored in lastToast for headless tests. */
function showToast(msg, kind){
  lastToast = msg;
  const el = $("#toast");
  if(el && el.classList){
    el.textContent = msg;
    el.className = "toast show " + ("k-"+(kind||"info"));
    if(toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(()=>{ el.className = "toast " + ("k-"+(kind||"info")); }, 2600);
  }
}
/* "need $X" helper for underfunded actions */
function cantAfford(cost, verbLabel){
  showToast(`${T("notEnough")} ${money(cost)}`, "bad");
}

/* ============================================================================
 * PROCEDURAL GAME GENERATION
 * ----------------------------------------------------------------------------
 * Every marketplace game is built from combinations, so no fixed pool to
 * memorise. A game has a procedural NAME, a GENRE, quality spread across four
 * HIDDEN AXES (재미/완성도/그래픽/독창성), and 0-2 hidden TRAITS. trueQ (the
 * single number the rest of the economy already uses) is a weighted blend of the
 * axes, so events / hit-detection / rating all keep working unchanged.
 * Everything uses Math.random(), which the headless sim seeds — so generation is
 * fully deterministic under a seed (tests stay reproducible).
 * ==========================================================================*/
const AXIS_W = { fun:0.35, polish:0.30, graphics:0.20, originality:0.15 };
const clampQ = v => clamp(Math.round(v), 1, 100);
function pickOne(arr){ return arr[Math.floor(Math.random()*arr.length)]; }
function axisTrueQ(ax){
  return clampQ(ax.fun*AXIS_W.fun + ax.polish*AXIS_W.polish +
                ax.graphics*AXIS_W.graphics + ax.originality*AXIS_W.originality);
}
/* procedural brand title (EN for every locale — a game title is a proper noun,
 * consistent with the game's existing titles). */
function genName(){
  const a = pickOne(NAME_BANK.adj), n = pickOne(NAME_BANK.noun), s = pickOne(NAME_BANK.suffix);
  return `${a} ${n}${s}`;
}
/* 0-2 distinct hidden trait ids */
function rollTraits(){
  const r = Math.random();
  const n = r < 0.50 ? 1 : (r < 0.66 ? 2 : 0);
  const pool = TRAITS.map(t=>t.id), out = [];
  for(let i=0;i<n && pool.length;i++) out.push(pool.splice(Math.floor(Math.random()*pool.length),1)[0]);
  return out;
}
function traitDef(id){ return (typeof TRAITS!=="undefined") ? TRAITS.find(t=>t.id===id) : null; }
/* summed display-estimate skew the traits apply BEFORE purchase (gem hides low,
 * buggy flatters). Revealed axes after purchase are always the honest ones. */
function traitEstBias(traits){
  let b = 0; (traits||[]).forEach(id=>{ const d=traitDef(id); if(d) b += d.estBias||0; });
  return b;
}
/* widen for cheap games (bigger gamble), tighten with Appraisers on staff */
function bandWidth(price){
  let w = price < 170 ? 28 : price < 600 ? 16 : 9;
  if(S && S.roster) w *= (1 - rolePower("appraiser"));
  return w;
}
/* build the fuzzy, trait-skewed estimate bands the player sees (overall + axes) */
function finalizeEstimates(g){
  const w = bandWidth(g.price), bias = traitEstBias(g.traits);
  const mk = val => { const c = clamp(val + bias, 1, 99);
    return [ Math.round(clamp(c - rnd(w*0.4, w), 1, 99)),
             Math.round(clamp(c + rnd(w*0.4, w), 2, 100)) ]; };
  const o = mk(g.trueQ); g.estLo = o[0]; g.estHi = o[1];
  const ax = g.axes || {};
  g.axisEst = {
    fun:        mk(ax.fun        ?? g.trueQ),
    polish:     mk(ax.polish     ?? g.trueQ),
    graphics:   mk(ax.graphics   ?? g.trueQ),
    originality:mk(ax.originality?? g.trueQ)
  };
}
/* THE GENERATOR: a full marketplace listing from combinations.
 * opts.genre / opts.minQ let decisions (sequel/bundle) steer it. */
function genGame(opts){
  opts = opts || {};
  const genre = opts.genre || pickOne(GENRES).key;
  // tier -> price band + quality centre (junk common, premium rare)
  let tier;
  if(opts.minQ != null) tier = opts.minQ>=78 ? "premium" : opts.minQ>=55 ? "mid" : "junk";
  else { const r = Math.random(); tier = r<0.5 ? "junk" : r<0.85 ? "mid" : "premium"; }
  let qc, price;
  if(tier==="junk"){ qc = rnd(22,52); price = Math.round(rnd(40,160)); }
  else if(tier==="mid"){ qc = rnd(55,74); price = Math.round(rnd(200,550)); }
  else { qc = rnd(78,92); price = Math.round(rnd(800,1900)); }
  if(opts.minQ != null) qc = Math.max(qc, opts.minQ);
  // spread the four axes around the centre (originality is the wildest)
  const axes = {
    fun:        clampQ(qc + rnd(-14,14)),
    polish:     clampQ(qc + rnd(-16,12)),
    graphics:   clampQ(qc + rnd(-16,16)),
    originality:clampQ(qc + rnd(-20,24))
  };
  const traits = rollTraits();
  // trait generation tweaks: a hidden gem is UNDERPRICED for its quality; a buggy
  // game really does ship with weaker polish; ahead-of-its-time skews original.
  if(traits.indexOf("gem")>=0)   price = Math.round(price*0.62);
  if(traits.indexOf("buggy")>=0) axes.polish = clampQ(axes.polish - 18);
  if(traits.indexOf("ahead")>=0) axes.originality = clampQ(axes.originality + 16);
  const g = { id:"g"+(uid++), name:genName(), genre, axes, traits, price,
              hypeTag:"", flavor:"" };
  g.trueQ = axisTrueQ(axes);
  finalizeEstimates(g);
  return g;
}
/* compat / migration: turn any legacy base (trueQ + genre, no axes) into a full
 * procedural-shaped listing so old saves and old code paths keep working. */
function makeListing(base){
  const g = JSON.parse(JSON.stringify(base));
  if(g.id==null) g.id = "g" + (uid++);
  backfillGame(g);
  finalizeEstimates(g);
  return g;
}
/* ensure a game object has axes/traits/trueQ (synthesised from trueQ if absent) */
function backfillGame(g){
  if(!g.axes){
    const q = (g.trueQ!=null) ? g.trueQ : 55;
    g.axes = { fun:clampQ(q+rnd(-10,10)), polish:clampQ(q+rnd(-10,10)),
               graphics:clampQ(q+rnd(-10,10)), originality:clampQ(q+rnd(-12,12)) };
    g.trueQ = (g.trueQ!=null) ? g.trueQ : axisTrueQ(g.axes);
  }
  if(!Array.isArray(g.traits)) g.traits = [];
  if(g.genre==null) g.genre = "Sim";
  return g;
}

function restockMarket(forceStarter){
  const pick = [];
  // REP PERK #3: higher reputation surfaces better stock — a reputable publisher
  // is pitched fewer pure-junk games (we re-roll a junk listing toward mid).
  const repBias = S ? clamp(S.rep/35, 0, 0.6) : 0;
  for(let i=0;i<CONFIG.MARKET_SIZE;i++){
    let g = genGame();
    if(g.trueQ < 50 && Math.random() < repBias) g = genGame({minQ:55});
    pick.push(g);
  }
  // FIRST RUN: guarantee one cheap, decent, clearly-flagged "safe first pick" so a
  // naive player has an obvious good opening buy instead of a wall of gambles.
  // Its genre is one the starter store (CrazyPlays) likes, with no nasty traits.
  if(forceStarter){
    const safe = genGame({ genre:"Puzzle", minQ:72 });
    safe.price = Math.round(clamp(safe.price, 70, 95));
    safe.traits = [];                 // nothing hidden to burn a first-timer
    safe.trueQ = clamp(safe.trueQ, 72, 80);
    safe.safePick = true;
    finalizeEstimates(safe);
    safe.estLo = Math.max(60, safe.estLo);
    safe.estHi = Math.min(82, Math.max(74, safe.estHi));
    pick[0] = safe;
  }
  S.market = pick;
  S.marketDay = S.day;
  flagContested();
}

/* RIVALS bid on the strongest-value listing: flag it "contested" and bump its
 * price by the bid premium (pay more to win). Telegraphed on the card; if you
 * sit on it, a rival may sign it (rivalDayTick). Only once the opening grace
 * period is over, and never the guaranteed safe first pick. */
function flagContested(){
  if(!S || !S.market || S.day < CONFIG.RIVAL_MIN_DAY) return;
  (S.market||[]).forEach(g=>{ if(g.contested){ g.price = g.basePrice||g.price; delete g.contested; delete g.basePrice; delete g.rival; } });
  const cands = (S.market||[]).filter(g=>!g.safePick);
  if(!cands.length) return;
  // "value" = estimated quality per dollar — a great cheap game is what rivals chase
  const best = cands.slice().sort((a,b)=> (b.estHi/b.price) - (a.estHi/a.price))[0];
  if(!best || best.estHi < 55) return;                 // only genuinely tempting stock draws a bid
  const r = pickOne(RIVALS);
  best.basePrice = best.price;
  best.price = Math.round(best.price * (1 + CONFIG.RIVAL_BID_PREMIUM));
  best.contested = true; best.rival = r.id;
}
function rivalById(id){ return RIVALS.find(r=>r.id===id) || RIVALS[0]; }

/* once-a-day rival behaviour: (1) sign a contested listing you left sitting
 * (telegraphed the previous day via rivalEye); (2) occasionally release a
 * competing title that buries your same-genre release for a few days. Both are
 * announced in the news ticker so nothing is a cheap surprise. */
function rivalDayTick(){
  if(S.day < CONFIG.RIVAL_MIN_DAY) return;
  // (1) a rival SIGNS a contested listing that was telegraphed last tick
  if(S.rivalEye){
    const g = (S.market||[]).find(x=>x.id===S.rivalEye.gid && x.contested);
    if(g && Math.random() < CONFIG.RIVAL_SNATCH_CHANCE){
      const r = rivalById(S.rivalEye.rival);
      S.market = S.market.filter(x=>x.id!==g.id);
      const rs = (S.rivals||[]).find(x=>x.id===r.id); if(rs) rs.signings++;
      pushLog(tr(`🏢 RIVAL: ${r.short} ${T("rivalGrabbed")} "${g.name}". You hesitated.`,
                 `🏢 라이벌: ${r.short} ${T("rivalGrabbed")} "${g.name}". 망설이는 사이에.`),"warn");
    }
    S.rivalEye = null;
  }
  // telegraph: if a contested listing is still sitting there, warn it may go
  const stillContested = (S.market||[]).find(x=>x.contested);
  if(stillContested){
    const r = rivalById(stillContested.rival);
    S.rivalEye = { gid:stillContested.id, rival:r.id };
    pushLog(tr(`🏢 ${r.short} ${T("rivalEyeing")}: eyeing "${stillContested.name}". Buy it now or lose it.`,
               `🏢 ${r.short} ${T("rivalEyeing")}: "${stillContested.name}" 를 노림. 지금 안 사면 뺏김.`),"info");
  }
  // (2) a rival RELEASE that competes in a genre (buries your same-week titles)
  if(Math.random() < CONFIG.RIVAL_RELEASE_CHANCE){
    const r = pickOne(RIVALS);
    const genre = pickOne(GENRES).key;
    S.rivalPressure = { genre, until: S.day + CONFIG.RIVAL_BURY_DAYS, rival:r.id };
    const rs = (S.rivals||[]).find(x=>x.id===r.id); if(rs) rs.titles++;
    const yours = (S.titles||[]).some(t=>t.base.genre===genre);
    pushLog(tr(`🏢 RIVAL: ${r.short} ${T("rivalLaunch")} ${genreName(genre)} ${T("rivalTitle")}.${yours?" Your "+genreName(genre)+" titles get buried this week.":""}`,
               `🏢 라이벌: ${r.short}${T("rivalLaunch")} ${genreName(genre)} ${T("rivalTitle")}.${yours?" 이번 주 네 "+genreName(genre)+" 작품이 묻힘.":""}`),
            yours?"warn":"info");
  }
}

/* ---- ANNUAL AWARDS + WIN GOALS + ENDING ---------------------------------- */
function yearIndex(day){ return Math.floor(day / CONFIG.YEAR_DAYS); }
/* at each year boundary: crown the best-selling + highest-rated titles. Prizes:
 * cash + rep + a trophy (trophies feed a win goal). Returns true if it fired. */
function maybeAnnualAwards(){
  const yi = yearIndex(S.day);
  if(yi <= (S.lastAwardYear||0)) return false;
  S.lastAwardYear = yi;
  const live = S.titles||[];
  // best-seller = most earned THIS year (totalEarned minus the year-start marker)
  let bestSeller=null, topRated=null, bestRev=-1, bestRating=-1;
  live.forEach(t=>{
    const yr = t.totalEarned - (t.yearMark||0);
    if(yr > bestRev){ bestRev = yr; bestSeller = t; }
    if(t.rating > bestRating && t.daysLive>=3){ bestRating = t.rating; topRated = t; }
  });
  if(bestSeller || topRated){
    if(bestSeller){ S.cash += CONFIG.AWARD_CASH; S.rep += CONFIG.AWARD_REP; S.awards++; }
    if(topRated && topRated!==bestSeller){ S.rep += CONFIG.AWARD_REP; S.awards++; }
    else if(topRated && topRated===bestSeller){ S.awards++; }   // swept both → one extra trophy
    (S.awardLog = S.awardLog||[]).unshift({
      year: yi,
      bestSeller: bestSeller?bestSeller.base.name:null,
      bestRev: Math.max(0, Math.round(bestRev)),
      topRated: topRated?topRated.base.name:null,
      topRating: topRated?Math.round(topRated.rating):0
    });
    if(S.awardLog.length>6) S.awardLog.pop();
  }
  // reset the per-title year marker for the next year
  live.forEach(t=>{ t.yearMark = t.totalEarned; });
  openAwardsModal(yi);
  return true;
}
function goalById(id){ return (typeof GOALS!=="undefined") ? GOALS.find(g=>g.id===id) : null; }
/* check win goals; latch a victory + open the ending the first time one is met */
function checkGoals(){
  if(S.won || S.gameOver) return false;
  for(const g of GOALS){
    if(g.check(S)){ S.won=true; S.wonVia=g.id;
      pushLog(tr(`🎉 YOU WON — goal reached: ${g.id}.`, `🎉 승리 — 목표 달성: ${g.id}.`),"good");
      if(autoTimer){ clearInterval(autoTimer); autoTimer=null; }
      openEndingModal();
      return true;
    }
  }
  return false;
}

/* ---- genre × platform × weekly trend matchmaking ------------------------- */
function genreDef(key){ return (typeof GENRES!=="undefined") ? GENRES.find(g=>g.key===key) : null; }
function genreElasticity(key){ const d=genreDef(key); return d ? d.elasticity : 1.0; }
/* how well a platform's audience likes this genre (centred near 1.0 overall) */
function genreFit(platformId, genre){
  const p = platform(platformId);
  if(!p || !p.genres) return 1.0;
  return p.genres.indexOf(genre) >= 0 ? CONFIG.GENRE_FIT_HI : CONFIG.GENRE_FIT_LO;
}
/* this week's trend multiplier for a genre */
function genreTrendMult(genre){
  const t = S && S.trends; if(!t) return 1.0;
  if(genre===t.hot)    return CONFIG.TREND_HOT;
  if(genre===t.rising) return CONFIG.TREND_RISING;
  if(genre===t.cold)   return CONFIG.TREND_COLD;
  return 1.0;
}
/* runtime trait modifiers (bounded) */
function traitMods(traits){
  const m = { reach:1, pStar:1, rating:0, strict:1, organic:0 };
  (traits||[]).forEach(id=>{
    if(id==="cult"){ m.pStar*=1.18; m.organic+=0.10; }
    else if(id==="buggy"){ m.rating-=7; m.strict*=1.4; }
    else if(id==="ahead"){ m.reach*=0.85; }       // slow burn (trend can override, below)
    else if(id==="meme"){ m.reach*=1.03; }
    else if(id==="gem"){ m.organic+=0.05; }
  });
  return m;
}
/* genre/platform/quality-dependent sweet-spot price (where paid revenue peaks).
 * priceSweet is the baseline; the genre's elasticity then shifts the true
 * optimum (price-sensitive genres peak LOWER). */
function priceSweet(q, genre, p){
  const qadj = 0.7 + 0.45*(q/100);
  return clamp(p.priceCeil * 0.7 * qadj, 1, p.priceCeil*1.1);
}
function optimalPaid(q, genre, p){
  return clamp(priceSweet(q,genre,p) / genreElasticity(genre), 1, p.priceCeil);
}

/* ============================================================================
 * WORK LIFECYCLE (작품 수명 곡선)
 * ----------------------------------------------------------------------------
 * A title's earnings ride a curve: launch SPIKE → sustained plateau → long tail
 * → decline toward a low floor. Shape depends on QUALITY (longer window, higher
 * tail), GENRE (sticky genres last longer — derived from elasticity), and the
 * weekly TREND (a hot genre keeps a title relevant). Player decisions push the
 * effective age back (lcRevive) and add a decaying boost (lcBoost), both with
 * diminishing returns, so "keep feeding vs retire" is a real recurring call.
 * lifeStageInfo() is pure (no mutation) so the UI preview matches the live tick.
 * ==========================================================================*/
function lifeStageInfo(t){
  const q = (t.base && t.base.trueQ!=null) ? t.base.trueQ : 55;
  // genre longevity from elasticity: sticky (low-elasticity) genres last longer
  const el = (t.base && t.base.genre!=null) ? genreElasticity(t.base.genre) : 1.0;
  const genreLong = clamp(1.2 - (el-1)*0.45, 0.6, 1.45);
  // a currently-hot genre extends the window; a cold one shortens it (trend → shape)
  let trendLong = 1;
  const tr0 = S && S.trends;
  if(tr0 && t.base){ if(t.base.genre===tr0.hot) trendLong = 1.3; else if(t.base.genre===tr0.cold) trendLong = 0.8; }
  const window = Math.max(2, (CONFIG.LC_WINDOW_BASE + (q/100)*CONFIG.LC_WINDOW_Q) * genreLong * trendLong);
  const tail   = Math.max(2, (CONFIG.LC_TAIL_BASE + (q/100)*CONFIG.LC_TAIL_Q) * genreLong);
  const floor  = CONFIG.LC_FLOOR_BASE + (q/100)*CONFIG.LC_FLOOR_Q;
  const a = Math.max(0, (t.daysLive||0) - (t.lcRevive||0));   // effective age (updates rewind it)
  const spikeEnd = CONFIG.LC_SPIKE, susEnd = spikeEnd + window;
  let base, stage;
  if(a < spikeEnd){ base = CONFIG.LC_PEAK; stage = "launch"; }
  else if(a < susEnd){
    const f = (a - spikeEnd) / window;
    base = CONFIG.LC_SUSTAIN - f*(CONFIG.LC_SUSTAIN - CONFIG.LC_SUSTAIN_LO);
    stage = "sustained";
  } else {
    const d = a - susEnd;
    base = floor + (CONFIG.LC_SUSTAIN_LO - floor)*Math.exp(-d/tail);
    stage = d < tail ? "tail" : "decline";
  }
  base += (t.lcBoost||0);                              // temporary update/sale bump
  return { mult: clamp(base, 0.03, 2.4), stage, window:Math.round(window), age:Math.round(a) };
}
function lifecycleMult(t){ return lifeStageInfo(t).mult; }
function lifeStage(t){ return lifeStageInfo(t).stage; }
/* is a sale currently running on this title? */
function onSale(t){ return (t.saleDays||0) > 0 && t.paid > 0; }
/* same-week same-genre rival burial: a bounded reach penalty, telegraphed */
function rivalPressureMult(genre){
  const rp = S && S.rivalPressure;
  if(!rp || rp.genre!==genre) return 1;
  if(S.day > rp.until) return 1;
  return CONFIG.RIVAL_BURY_MULT;
}
/* THE shared revenue core — both the live day-tick and the UI preview call this,
 * so what the player is shown matches what actually happens. Returns the day's
 * post-fee revenue plus the new-player intake and the reach it was based on. */
function dailyRevenue(spec){
  const p = platform(spec.platformId); if(!p) return { rev:0, newPlayers:0, reach:0 };
  const q = spec.q, traits = spec.traits || [];
  const tm = traitMods(traits);
  const spiral = clamp(spec.rating/70, CONFIG.SPIRAL_FLOOR, 1.25);
  let fit = genreFit(spec.platformId, spec.genre);
  if(traits.indexOf("niche")>=0) fit = 1 + (fit-1)*1.6;            // narrower but sharper taste
  let reachTrait = tm.reach;
  if(traits.indexOf("ahead")>=0 && S && S.trends && spec.genre===S.trends.hot) reachTrait = 1.45;
  const fitAll = fit * genreTrendMult(spec.genre) * reachTrait;
  // lifecycle curve + sale burst + rival burial all ride the reach (so the UI
  // preview, which calls this same core, matches the live tick exactly)
  const lifeAll = (spec.life!=null?spec.life:1) * (spec.saleBurst||1) * (spec.rivalMult!=null?spec.rivalMult:1);
  const reach = CONFIG.BASE_IMPRESSIONS * p.reach * spec.hype * spec.promo * spiral * fitAll * lifeAll;
  const qFactor = 0.25 + (q/100)*0.9;
  if(spec.paid > 0){
    const pStar = priceSweet(q, spec.genre, p) * tm.pStar;
    const priceFit = clamp(1 - genreElasticity(spec.genre)*spec.paid/(2*pStar), 0.10, 1);
    const buyers = reach * CONFIG.PAID_CONV_BASE * qFactor * priceFit * CONFIG.PAID_CONV_MULT;
    const refund = CONFIG.REFUND_MAX * clamp(1 - q/60, 0, 1);
    return { rev: buyers*spec.paid*(1-refund)*(1-feeFor(p)), newPlayers: buyers, reach };
  }
  const players = reach * (0.35 + qFactor*0.45);
  return { rev: (players/1000)*CONFIG.AD_RPM*(0.6+qFactor)*(1-feeFor(p)), newPlayers: players, reach };
}
/* a title's live spec for dailyRevenue. Folds in the lifecycle multiplier, a
 * running sale (cut price + reach burst), and any rival-burial pressure, so the
 * preview and the live tick agree. */
function titleSpec(t, paidOverride){
  let paid = (paidOverride!=null?paidOverride:t.paid);
  let saleBurst = 1;
  if(onSale(t)){ paid = Math.max(1, Math.round(paid*(1-CONFIG.SALE_CUT))); saleBurst = CONFIG.SALE_BURST; }
  return { q:t.base.trueQ, genre:t.base.genre, platformId:t.platformId,
           paid, hype:t.hype, promo:t.promo, rating:t.rating, traits:t.base.traits,
           life:lifecycleMult(t), saleBurst, rivalMult:rivalPressureMult(t.base.genre) };
}
/* ---- weekly TREND cycle --------------------------------------------------- */
function weekOf(day){ return Math.floor((day-1)/CONFIG.TREND_DAYS); }
function rollTrends(){
  const keys = GENRES.map(g=>g.key), bag = [...keys];
  const take = () => bag.splice(Math.floor(Math.random()*bag.length),1)[0];
  S.trends = { hot:take(), rising:take(), cold:take(), week:weekOf(S.day) };
}
function ensureTrends(){ if(!S.trends || S.trends.week!==weekOf(S.day)) rollTrends(); }

/* ---------- persistence ---------- */
function save(){ localStorage.setItem(SAVE_KEY, JSON.stringify({S, lang, uid})); }
function load(){
  try{
    const raw = localStorage.getItem(SAVE_KEY);
    if(!raw) return false;
    const o = JSON.parse(raw);
    S = o.S; lang = o.lang || "en"; uid = o.uid || 1;
    return !!S;
  }catch(e){ return false; }
}

/* ---------- economy ---------- */
/* asset worth IGNORING debt — used to gate what the bank will lend you */
function assetWorth(){
  let n = S.cash;
  S.vault.forEach(g => n += g.price*0.5);               // vault games ~ half resale
  S.titles.forEach(t => n += t.base.price*0.4 + t.totalEarned*0.1);
  n += OFFICES[S.office].cost*0.5;                       // office is a (depreciating) asset
  return n;
}
/* net worth = assets minus what you still owe the bank */
function netWorth(){ return assetWorth() - (S.debt||0); }
function platform(id){ return PLATFORMS.find(p=>p.id===id); }
function office(){ return OFFICES[S.office]; }

/* REP PERK #1: reputation shaves the store's cut (better publisher deals). */
function repFeeDiscount(){ return clamp(S.rep*CONFIG.REP_FEE_STEP, 0, CONFIG.REP_FEE_MAX); }
function feeFor(p){ return clamp(p.fee - repFeeDiscount(), 0.03, 0.95); }

/* REP PERK #2: a store is open if your net worth OR your rep clears its bar. */
function platformUnlocked(p){
  const netOK = !p.unlockNet || netWorth() >= p.unlockNet;
  const repOK = p.unlockRep > 0 && S.rep >= p.unlockRep;
  return netOK || repOK;
}
/* ---- STAFF: team, condition, stacking effects -----------------------------
 * A hired staffer is {id, role, stamina 0-100, resting}. Effects STACK across
 * everyone of a role with DIMINISHING returns (dimEffect). Condition only
 * matters once the team passes CONFIG.STAFF_STAMINA_UNLOCK — below that,
 * everyone works at full effect with nothing to manage (simple early game). */
function mkStaff(role){ return { id:"s"+(uid++), role, stamina:100, resting:false }; }
function staffCap(){ return office().capacity; }                    // desks = hire limit
/* is the condition/rest layer live? (true only at/above the unlock threshold) */
function staminaOn(){ return (S.roster||[]).length >= CONFIG.STAFF_STAMINA_UNLOCK; }
/* one worker's effective output 0-1: 0 while resting; full unless tired (and
 * only tired when the condition layer is on). */
function staffEff(s){
  if(!s || s.resting) return 0;
  if(!staminaOn() || s.stamina >= CONFIG.STAMINA_LOW) return 1;
  return CONFIG.STAMINA_MIN_EFF + (1-CONFIG.STAMINA_MIN_EFF)*(Math.max(0,s.stamina)/CONFIG.STAMINA_LOW);
}
/* sum of effective workers of a role (fractional once tired) */
function roleUnits(role){ let u=0; (S.roster||[]).forEach(s=>{ if(s.role===role) u+=staffEff(s); }); return u; }
/* diminishing-returns curve: approaches `cap` as units grow */
function dimEffect(units, cap, k){ return units<=0 ? 0 : cap*(1-Math.exp(-units*k)); }
/* a role's current aggregate power (0 → fxCap) */
function rolePower(role){ const st=STAFF[role]; return st ? dimEffect(roleUnits(role), st.fxCap, st.fxK) : 0; }

function marketerMult(){ return 1 + rolePower("marketer"); }        // stronger promos (stacks)
function serverDay(t){
  const base = CONFIG.SERVER_BASE + (Math.max(0,t.players)/1000)*CONFIG.SERVER_PER_K;
  return base * (1 - rolePower("ops"));                             // Ops cuts server cost
}
function fixedCostsDay(){                                            // rent + every salary
  let c = office().rentDay;
  (S.roster||[]).forEach(s=>{ const st=STAFF[s.role]; if(st) c += st.salaryDay; });
  return c;
}

/* One day of life for a published title. Returns revenue earned (post-fee). */
function tickTitle(t){
  const p = platform(t.platformId);
  const q = t.base.trueQ;                 // 0-100 real quality
  const tm = traitMods(t.base.traits);    // hidden-trait runtime modifiers

  // rating slowly chases a target pulled by true quality (+ some noise). A buggy
  // title's target sags (ships rougher than its numbers suggest).
  const target = clamp(q + rnd(-8,8) + tm.rating, 1, 100);
  t.rating = CONFIG.RATING_INERTIA*t.rating + (1-CONFIG.RATING_INERTIA)*target;
  // QA testers polish live titles a little each day (bounded, can't gild junk)
  const qaPts = rolePower("qa")*0.4;
  if(qaPts>0) t.rating = clamp(t.rating + qaPts, 5, clamp(q+18,10,99));

  // revenue + intake through the shared core (genre fit × trend × traits)
  const dr = dailyRevenue(titleSpec(t));
  let revenue = dr.rev, newPlayers = dr.newPlayers;
  t.lastReach = dr.reach;
  const qFactor = 0.25 + (q/100)*0.9;

  // player base: PAID titles accumulate OWNERS (a stock, slow churn) so the
  // count is meaningful and server cost grows as you sell; FREE titles show
  // daily ACTIVES (a flow) that eases toward current intake.
  if(t.paid > 0) t.players = Math.round(t.players*0.98 + newPlayers);
  else           t.players = Math.round(0.6*t.players + 0.4*newPlayers);
  t.totalEarned += revenue;   // lifetime GROSS revenue (headline number)
  t.daysLive++;

  // ONGOING server cost scales with the player base you must keep online
  const server = serverDay(t);
  t.lastServer = server; t.lastRev = revenue;
  t.lifeCost = (t.lifeCost||0) + server;

  // record a short player-count history for the pixel chart (cosmetic only)
  (t.hist = t.hist || []).push(Math.round(t.players));
  if(t.hist.length > 14) t.hist.shift();

  // ORGANIC vs PROMO. An un-promoted title eases toward a quality-set ceiling:
  // good games grow slowly on their own (viable but slow), junk barely moves.
  // Promo & updates inject hype ABOVE that ceiling for a real, VISIBLE ramp
  // (faster growth, higher peak players), then it eases back down — so paying
  // for promo on a decent title keeps paying off, while blowing promo on junk
  // just buys worthless reach (the lesson). Marketing matters, isn't mandatory.
  const organicCap = clamp(CONFIG.ORGANIC_BASE + (q/100)*CONFIG.ORGANIC_Q + tm.organic, 0.3, 1.45);
  const ease = CONFIG.ORGANIC_EASE * (t.hype > organicCap ? 1 : 0.8);
  t.hype = clamp(t.hype + (organicCap - t.hype)*ease, 0.3, CONFIG.HYPE_MAX);
  if(t.viralDays>0){ t.viralDays--; if(t.viralDays===0) t.hype *= 0.7; }
  t.promo = Math.max(1, 1 + (t.promo-1)*CONFIG.PROMO_DECAY);
  // LIFECYCLE: the temporary update/sale boost fades; a running sale counts down
  if(t.lcBoost) t.lcBoost *= CONFIG.LC_BOOST_DECAY;
  if(t.lcBoost && t.lcBoost < 0.01) t.lcBoost = 0;
  if(t.saleDays>0) t.saleDays--;

  // strict store takedown risk for obvious junk (also dents your rep).
  // QA testers catch issues first, shaving that risk (up to 70%).
  const qaMit = clamp(rolePower("qa")/STAFF.qa.fxCap, 0, 1) * 0.7;
  if(Math.random() < p.strictness*tm.strict*(1-qaMit) && q < 35){
    S.rep = Math.max(0, S.rep - 2);
    pushLog(tr(`DELISTED: ${p.name} pulled "${t.base.name}" for failing its quality bar. Rep −2.`,
               `내림: ${p.name} 가 "${t.base.name}" 를 품질 기준 미달로 내려버림. 평판 −2.`),"bad");
    t.hype = 0.3; t.players = Math.round(t.players*0.2);
  }

  // REP GAIN: a clean, well-reviewed title raises your standing (once per title)
  if(!t.repAwarded && t.rating >= 75 && t.daysLive >= 3){
    t.repAwarded = true; S.rep += 1;
    pushLog(tr(`REPUTATION: "${t.base.name}" is holding ${Math.round(t.rating)}★. Publishers notice. Rep +1.`,
               `평판: "${t.base.name}" 가 ${Math.round(t.rating)}★ 유지 중. 업계가 주목. 평판 +1.`),"good");
  }
  return { rev: revenue, server };
}

/* ---------- actions ---------- */
function buyGame(gid){
  if(S.gameOver) return;
  const g = S.market.find(x=>x.id===gid);
  if(!g) return;
  if(S.cash < g.price){ cantAfford(g.price); return; }
  S.cash -= g.price;
  S.market = S.market.filter(x=>x.id!==gid);
  if(S.rivalEye && S.rivalEye.gid===gid) S.rivalEye = null;   // you won the bid
  const wasContested = g.contested;
  delete g.contested; delete g.rival; delete g.basePrice;
  S.vault.push(g);
  pushLog(tr(`BOUGHT "${g.name}" for ${money(g.price)}.${wasContested?" You outbid the rivals.":""} ${T("sold")}.`,
             `구매: "${g.name}" ${money(g.price)}.${wasContested?" 라이벌을 제치고 낙찰.":""} ${T("sold")}.`),"info");
  sfx("buy");
  coachAdvance(0);
  renderAll(); save();
}

function publishTitle(gid, platformId, paid, promoPushes){
  if(S.gameOver) return false;
  const idx = S.vault.findIndex(g=>g.id===gid);
  if(idx<0) return false;
  if(S.titles.length >= office().capacity){ showToast(T("capFull"),"warn"); pushLog(T("capFull")+".","warn"); renderAll(); return false; }
  const g = S.vault[idx];
  const cost = promoPushes * CONFIG.PROMO_UNIT;
  if(S.cash < cost){ cantAfford(cost); return false; }   // BUGFIX: never a silent dead Launch
  S.cash -= cost;
  S.vault.splice(idx,1);
  const promo = clamp(1 + (CONFIG.PROMO_BOOST-1) * clamp(promoPushes/5,0,1.4) * marketerMult(), 1, CONFIG.PROMO_MAX);
  // a sequel/ported title rides its predecessor's goodwill with a starting hype bump
  const startHype = clamp(1.0 + (g.fanHype||0), 0.3, CONFIG.HYPE_MAX);
  S.titles.push({
    id:"t"+(uid++), base:g, platformId, paid:Number(paid)||0,
    promo, hype:startHype, viralDays:0, rating: clamp(g.trueQ+rnd(-10,10),5,95),
    players:0, totalEarned:0, daysLive:0, lastReach:0, repAwarded:false,
    // LIFECYCLE fields: effective-age rewind, temporary boost, decision counters
    lcRevive:0, lcBoost:0, updates:0, saleDays:0, lastSaleDay:-99, wasHit:false
  });
  const p = platform(platformId);
  pushLog(tr(`LAUNCHED "${g.name}" on ${p.name} ${paid>0?("at $"+paid):"(free+ads)"}${promoPushes?` with ${promoPushes} promo push(es)`:""}.`,
             `출시: "${g.name}" — ${p.name} ${paid>0?("$"+paid):"(무료+광고)"}${promoPushes?`, 홍보 ${promoPushes}회`:""}.`),"good");
  sfx("release");
  coachAdvance(2);
  closeModal(); renderAll(); save();
  return true;
}

function promoteTitle(tid){
  if(S.gameOver) return;
  const t = S.titles.find(x=>x.id===tid);
  if(!t) return;
  if(S.cash < CONFIG.PROMO_UNIT){ cantAfford(CONFIG.PROMO_UNIT); return; }
  S.cash -= CONFIG.PROMO_UNIT;
  t.promo = clamp(t.promo + 0.6*marketerMult(), 1, CONFIG.PROMO_MAX);
  t.hype  = clamp(t.hype + 0.3*marketerMult(), 0.3, CONFIG.HYPE_MAX);
  const hasMk = roleUnits("marketer")>0;
  pushLog(tr(`Spent ${money(CONFIG.PROMO_UNIT)} marketing "${t.base.name}". Impressions spiking.${hasMk?" (Marketers amplified it.)":""}`,
             `"${t.base.name}" 마케팅에 ${money(CONFIG.PROMO_UNIT)} 씀. 노출 급상승.${hasMk?" (마케터가 증폭함.)":""}`),"info");
  renderAll(); save();
}

/* the escalating cost of the Nth update on a title (diminishing returns) */
function updateCost(t){ return Math.round((CONFIG.UPDATE_COST_BASE + t.base.price*0.3) * (1 + (t.updates||0)*0.4)); }
/* Pay to UPDATE a title: revives rating + retention AND rewinds the lifecycle
 * curve (pushes it back toward its sustained window) with DIMINISHING returns —
 * each successive update costs more and revives less. */
function updateTitle(tid){
  if(S.gameOver) return;
  const t = S.titles.find(x=>x.id===tid); if(!t) return;
  const cost = updateCost(t);
  if(S.cash < cost){ cantAfford(cost); return; }
  S.cash -= cost;
  // updates can't make junk into gold, but push rating toward (trueQ+15) cap
  const cap = clamp(t.base.trueQ + 15, 10, 97);
  t.rating = clamp(t.rating + CONFIG.UPDATE_RATING, 5, cap);
  t.hype   = clamp(t.hype + CONFIG.UPDATE_HYPE, 0.3, 4);
  // LIFECYCLE revive, diminishing with each prior update
  const dim = Math.pow(CONFIG.LC_UPDATE_DIMINISH, t.updates||0);
  t.lcRevive = (t.lcRevive||0) + CONFIG.LC_UPDATE_REVIVE*dim;
  t.lcBoost  = (t.lcBoost||0)  + CONFIG.LC_UPDATE_BOOST*dim;
  t.updates  = (t.updates||0) + 1;
  pushLog(tr(`PATCH v${t.updates}: shipped an update to "${t.base.name}" for ${money(cost)}. It climbs back up the curve${t.updates>2?" — but fans are patched out (diminishing).":"."}`,
             `패치 v${t.updates}: "${t.base.name}" 업데이트 배포, ${money(cost)}. 수명 곡선을 다시 끌어올림${t.updates>2?" — 근데 이제 반응이 시들(체감).":"."}`),"good");
  renderAll(); save();
}

/* SALE: a temporary price cut → a burst of sales at a thinner margin. Paid-only
 * (a free title has no price to cut). Cooldown stops a permanent sale. */
function saleTitle(tid){
  if(S.gameOver) return;
  const t = S.titles.find(x=>x.id===tid); if(!t) return;
  if(t.paid<=0){ showToast(tr("Free titles have no price to cut.","무료 작품은 깎을 가격이 없어."),"warn"); return; }
  if(onSale(t)){ showToast(T("saleActive"),"warn"); return; }
  if(S.day - (t.lastSaleDay||-99) < CONFIG.SALE_COOLDOWN){ showToast(T("saleCooldown"),"warn"); return; }
  t.saleDays = CONFIG.SALE_DAYS; t.lastSaleDay = S.day;
  t.lcBoost = (t.lcBoost||0) + 0.12;                 // a little lifecycle lift too
  pushLog(tr(`SALE: "${t.base.name}" is −${Math.round(CONFIG.SALE_CUT*100)}% for ${CONFIG.SALE_DAYS} days. Sales spike, margins thin.`,
             `세일: "${t.base.name}" ${CONFIG.SALE_DAYS}일간 −${Math.round(CONFIG.SALE_CUT*100)}%. 판매 급증, 마진은 얇아짐.`),"good");
  showToast("🏷️ "+T("saleToast"),"good");
  renderAll(); save();
}

/* PORT: launch an existing title on ANOTHER store — a fresh audience and a fresh
 * lifecycle. Needs a free title slot + a store it isn't already on. */
function portPlatforms(t){
  return PLATFORMS.filter(p=>platformUnlocked(p) && p.id!==t.platformId &&
    !S.titles.some(x=>x.base===t.base && x.platformId===p.id));
}
function portCost(t){ return Math.round(CONFIG.PORT_COST_BASE + t.base.price*0.25); }
function portTitle(tid, platformId){
  if(S.gameOver) return false;
  const t = S.titles.find(x=>x.id===tid); if(!t) return false;
  if(S.titles.length >= office().capacity){ showToast(T("capFull"),"warn"); return false; }
  const opts = portPlatforms(t);
  if(!opts.length){ showToast(T("portNoStore"),"warn"); return false; }
  const p = platformId ? opts.find(x=>x.id===platformId) : opts[0];
  if(!p){ showToast(T("portNoStore"),"warn"); return false; }
  const cost = portCost(t);
  if(S.cash < cost){ cantAfford(cost); return false; }
  S.cash -= cost;
  S.titles.push({
    id:"t"+(uid++), base:t.base, platformId:p.id, paid:t.paid,
    promo:1, hype:clamp(1.0 + (t.base.fanHype||0)*0.5, 0.3, CONFIG.HYPE_MAX), viralDays:0,
    rating: clamp(t.rating*0.9, 5, 95), players:0, totalEarned:0, daysLive:0, lastReach:0,
    repAwarded:true, lcRevive:0, lcBoost:0.15, updates:0, saleDays:0, lastSaleDay:-99, wasHit:false, ported:true
  });
  pushLog(tr(`PORTED "${t.base.name}" to ${p.name} ${L(p,"tag")} for ${money(cost)}. A whole new audience, fresh on the curve.`,
             `이식: "${t.base.name}" → ${p.name} ${L(p,"tag")}, ${money(cost)}. 완전히 새로운 관객, 수명 리셋.`),"good");
  showToast("🔀 "+T("portToast"),"good");
  closeModal(); renderAll(); save();
  return true;
}

/* SEQUEL: invest to seed a NEW procedural game from this title's quality, traits
 * and fanbase. Lands in the vault; carries a starting-hype head start. */
function sequelCost(t){ return Math.round(CONFIG.SEQUEL_COST_BASE + t.base.price*0.3); }
function sequelTitle(tid){
  if(S.gameOver) return false;
  const t = S.titles.find(x=>x.id===tid); if(!t) return false;
  const cost = sequelCost(t);
  if(S.cash < cost){ cantAfford(cost); return false; }
  if(typeof confirm==="function" && !confirm(T("confirmSequel"))) return false;
  S.cash -= cost;
  // seed quality from the original (with a little regression), same genre, carry traits
  const seedQ = clamp(Math.round(t.base.trueQ*0.78 + 14), 40, 95);
  const g = genGame({ genre:t.base.genre, minQ:seedQ });
  // inherit up to one of the original's traits so the sequel feels related
  if((t.base.traits||[]).length && !(g.traits||[]).length){ g.traits = [t.base.traits[0]]; }
  // franchise naming: bump a trailing number, else append " 2"
  const m = t.base.name.match(/^(.*?)(\d+)\s*$/);
  g.name = m ? `${m[1]}${Number(m[2])+1}` : `${t.base.name} 2`;
  g.fanHype = clamp(0.4 + (t.rating/100)*0.5 + clamp(S.rep/40,0,0.3), 0.3, 1.2);  // fanbase head start
  finalizeEstimates(g);
  S.vault.push(g);
  S.rep += 1;
  pushLog(tr(`SEQUEL greenlit: "${g.name}" is in your vault (${money(cost)}), riding "${t.base.name}"'s fanbase. Rep +1.`,
             `속편 승인: "${g.name}" 가 금고에 (${money(cost)}), "${t.base.name}" 팬층을 등에 업음. 평판 +1.`),"good");
  showToast("🎬 "+T("sequelToast"),"good");
  renderAll(); save();
  return true;
}
/* the port modal: pick a store */
function openPortModal(tid){
  const t = S.titles.find(x=>x.id===tid); if(!t) return;
  const opts = portPlatforms(t);
  if(!opts.length){ showToast(T("portNoStore"),"warn"); return; }
  const cost = portCost(t);
  const rows = opts.map(p=>{
    const afford = S.cash >= cost;
    return `<button class="plat ${afford?"":"disabled"}" ${afford?"":"disabled"} onclick="portTitle('${tid}','${p.id}')">
      <span class="plat-name">${p.name} ${L(p,"tag")} ${fitBadge(p.id, t.base.genre)}</span>
      <span class="plat-meta">${T("reach")} ${p.reach}× · ${T("fee")} ${Math.round(feeFor(p)*100)}% · ${money(cost)}</span>
    </button>`;
  }).join("");
  const modal = $("#modal"); if(!modal) return;
  modal.innerHTML = `<div class="modal-card">
    <h2>${T("portBtn")}: ${t.base.name}</h2>
    <p class="flavor" style="font-style:normal">${T("portPick")}</p>
    <div class="plats">${rows}</div>
    <div class="modal-actions"><button class="ghost" onclick="closeModal()">${T("cancel")}</button></div>
  </div>`;
  if(modal.classList) modal.classList.add("show");
}

/* SHUT DOWN / delist: stops the server bleed. Small rep + flavor hit. */
function shutdownTitle(tid){
  const t = S.titles.find(x=>x.id===tid); if(!t) return;
  if(!confirm(T("confirmShut"))) return;
  S.titles = S.titles.filter(x=>x.id!==tid);
  S.rep = Math.max(0, S.rep - 1);
  const inBlack = t.totalEarned >= (t.lifeCost||0)+t.base.price;
  const verdict = tr(inBlack ? "quietly retired in the black" : "mercy-killed at a loss",
                     inBlack ? "조용히 흑자로 은퇴" : "적자 속에 안락사");
  pushLog(tr(`DELISTED "${t.base.name}" — ${verdict}. Servers off, bleeding stopped.`,
             `서비스 종료: "${t.base.name}" — ${verdict}. 서버 끔, 출혈 멈춤.`),"warn");
  closeModal(); renderAll(); save();
}

/* ---- office / staff actions ---- */
function upgradeOffice(){
  if(S.gameOver) return;
  if(S.office >= OFFICES.length-1) return;
  const next = OFFICES[S.office+1];
  if(S.cash < next.cost){ cantAfford(next.cost); return; }
  S.cash -= next.cost; S.office++;
  S.rep += next.prestige;
  pushLog(tr(`MOVED IN: ${next.name}. Capacity ${next.capacity} titles, rent ${money(next.rentDay)}/day. ${next.vibe}`,
             `입주: ${L(next,"name")}. 수용 ${next.capacity}작품, 임대료 ${money(next.rentDay)}/일. ${L(next,"vibe")}`),"good");
  renderAll(); save();
}
/* hire one of a role — gated by free desks (office capacity) + cash */
function hireStaff(role){
  if(S.gameOver) return false;
  const st = STAFF[role]; if(!st) return false;
  if((S.roster||[]).length >= staffCap()){ showToast(T("staffFull"),"warn"); pushLog(T("staffFull")+".","warn"); renderAll(); return false; }
  if(S.cash < st.hire){ cantAfford(st.hire); return false; }
  S.cash -= st.hire;
  S.roster.push(mkStaff(role));
  pushLog(tr(`HIRED a ${st.name} (${money(st.hire)} + ${money(st.salaryDay)}/day). ${st.desc}`,
             `${L(st,"name")} 고용 (${money(st.hire)} + ${money(st.salaryDay)}/일). ${L(st,"desc")}`),"good");
  checkStaminaUnlock();
  renderAll(); save();
  return true;
}
/* dismiss a specific staffer (by id) */
function fireStaff(id){
  if(S.gameOver) return;
  const i = (S.roster||[]).findIndex(s=>s.id===id); if(i<0) return;
  const st = STAFF[S.roster[i].role];
  S.roster.splice(i,1);
  pushLog(tr(`Let a ${st.name} go. Salary saved.`,`${L(st,"name")} 해고. 급여 절약.`),"warn");
  renderAll(); save();
}
/* toggle one staffer between Working and Resting (role assignment) */
function toggleRest(id){
  if(S.gameOver) return;
  const s = (S.roster||[]).find(x=>x.id===id); if(!s) return;
  s.resting = !s.resting;
  renderAll(); save();
}
/* one-time notice the first time the team passes the condition/rest threshold */
function checkStaminaUnlock(){
  if(!S.staminaUnlocked && (S.roster||[]).length >= CONFIG.STAFF_STAMINA_UNLOCK){
    S.staminaUnlocked = true;
    pushLog(T("staminaUnlockLog"),"good");
    showToast("⚖ "+T("staminaUnlockToast"),"good");
  }
}
/* ---- WELFARE AMENITIES: one-time office perks that lift staff wellbeing ----
 * Each owned item adds a modest, BOUNDED bonus; effects sum across everything
 * installed and feed the condition/rest layer (recovery + fewer tired slips).
 * Slots per office grow with the tier, so welfare scales with office upgrades. */
function amenityCap(){ return office().amenitySlots || 0; }
function amenitiesOwned(){ return (S.amenities||[]).length; }
function ownsAmenity(id){ return (S.amenities||[]).indexOf(id) >= 0; }
function amenityDef(id){ return (typeof AMENITIES!=="undefined") ? AMENITIES.find(a=>a.id===id) : null; }
/* summed extra condition/day across installed amenities */
function amenityRecover(){
  let r = 0; (S.amenities||[]).forEach(id=>{ const a=amenityDef(id); if(a) r += a.recover||0; });
  return r;
}
/* summed tired-slip reduction (0-1), bounded so a mistake is never impossible */
function amenityMistakeCut(){
  let c = 0; (S.amenities||[]).forEach(id=>{ const a=amenityDef(id); if(a) c += a.mistakeCut||0; });
  return clamp(c, 0, 0.75);
}
/* install one amenity: gated by free slots (office tier) + cash. One-time buy. */
function buyAmenity(id){
  if(S.gameOver) return false;
  const a = amenityDef(id); if(!a) return false;
  if(ownsAmenity(id)) return false;                                   // already installed
  if(amenitiesOwned() >= amenityCap()){ showToast(T("welfareFull"),"warn"); pushLog(T("welfareFull")+".","warn"); renderAll(); return false; }
  if(S.cash < a.price){ cantAfford(a.price); return false; }
  S.cash -= a.price;
  (S.amenities = S.amenities || []).push(id);
  pushLog(tr(`WELFARE: installed a ${a.icon} ${a.name} (${money(a.price)}). ${a.desc}`,
             `복지: ${a.icon} ${L(a,"name")} 설치 (${money(a.price)}). ${L(a,"desc")}`),"good");
  showToast(`${a.icon} ${L(a,"name")} ${T("welfareBought")}`,"good");
  renderAll(); save();
  return true;
}
/* apply welfare condition recovery to every staffer (runs each day). Clamped to
 * 100, so below the stamina gate (everyone already at 100) it's a no-op — except
 * when a decision has knocked a small team down, where it speeds their bounce-back. */
function tickAmenities(){
  const r = amenityRecover();
  if(r <= 0) return;
  (S.roster||[]).forEach(s=>{ s.stamina = clamp(s.stamina + r, 0, 100); });
}

/* per-day condition: working drains, resting recovers; exhausted workers slip.
 * Only runs while the condition layer is on (team >= threshold). Gentle. */
function tickStamina(){
  if(!staminaOn()) return;
  let slipped = false;
  (S.roster||[]).forEach(s=>{
    if(s.resting) s.stamina = clamp(s.stamina + CONFIG.STAMINA_REST, 0, 100);
    else          s.stamina = clamp(s.stamina - CONFIG.STAMINA_DRAIN, 0, 100);
  });
  // at most ONE small mistake per day, from the most-exhausted active worker
  const tired = (S.roster||[]).filter(s=>!s.resting && s.stamina < CONFIG.STAMINA_LOW)
                              .sort((a,b)=>a.stamina-b.stamina);
  if(tired.length && S.titles.length && !slipped){
    const s = tired[0];
    // welfare amenities (couch/speaker/AC/arcade) shave the tired-slip chance
    const chance = CONFIG.STAMINA_MISTAKE * ((CONFIG.STAMINA_LOW - s.stamina)/CONFIG.STAMINA_LOW) * (1 - amenityMistakeCut());
    if(Math.random() < chance){
      const t = S.titles[Math.floor(Math.random()*S.titles.length)];
      t.rating = clamp(t.rating - 6, 5, 100);
      t.hype   = clamp(t.hype - 0.2, 0.3, CONFIG.HYPE_MAX);
      const rn = L(STAFF[s.role],"name");
      pushLog(T("mistakeLog").replace("{R}", rn).replace("{N}", t.base.name),"warn");
    }
  }
}

/* ---- loans (the bank) ---- */
function loanAvailable(l){
  const assetOK = assetWorth() >= (l.minNet||0);
  const repOK   = (l.minRep||0) > 0 && S.rep >= l.minRep;
  return assetOK || repOK;
}
/* true soft-lock: no cash, no games, and can't afford anything in the market */
function isSoftlocked(){
  if(S.titles.length || S.vault.length) return false;
  const cheapest = S.market.reduce((m,g)=>Math.min(m,g.price), Infinity);
  return S.cash < cheapest;
}
function takeLoan(id){
  if(S.gameOver) return false;
  const l = LOANS.find(x=>x.id===id); if(!l) return false;
  if(!loanAvailable(l)){ showToast(`${T("loanLocked")} ${money(l.minNet)}`,"bad"); return false; }
  if((S.debt||0) + l.amount > CONFIG.LOAN_DEBT_CAP){ showToast(T("loanCapped"),"bad"); return false; }
  S.cash += l.amount;
  S.debt = (S.debt||0) + l.amount;
  S.loansTaken = (S.loansTaken||0) + 1;
  pushLog(tr(`LOAN: borrowed ${money(l.amount)} (${L(l,"name")}). ${T("loanDebt")} now ${money(S.debt)} at ${Math.round(CONFIG.LOAN_RATE*100)}%/day.`,
             `대출: ${money(l.amount)} 빌림 (${L(l,"name")}). ${T("loanDebt")} ${money(S.debt)}, ${T("loanRate")} ${Math.round(CONFIG.LOAN_RATE*100)}%.`),"good");
  showToast(`💰 ${T("loanTaken")} +${money(l.amount)}`,"good");
  closeModal(); renderAll(); save();
  return true;
}
function repayLoan(){
  if(S.gameOver || !S.debt) return;
  const pay = Math.min(S.debt, Math.max(0, Math.floor(S.cash)));
  if(pay <= 0){ showToast(T("notEnough")+" "+money(1),"bad"); return; }
  S.cash -= pay; S.debt -= pay;
  pushLog(tr(`REPAID ${money(pay)} to the bank. ${T("loanDebt")} ${money(S.debt)}.`,
             `상환: 은행에 ${money(pay)}. ${T("loanDebt")} ${money(S.debt)}.`),"info");
  closeModal(); renderAll(); save();
}
/* The bank is now a PC tab — "open the bank" = open the PC on that tab. */
function openLoan(){ openPC("bank"); }

/* ---------- day tick ---------- */
function nextDay(){
  if(S.gameOver) return;
  const cashBefore = S.cash;            // for the count-up settlement animation
  const seenHitBefore = S.seenHit;      // detect the FIRST-HIT flourish this tick
  S.day++;
  // weekly TREND cycle: when a new week starts, fashions shift (hot/cold genres)
  const prevWeek = S.trends ? S.trends.week : -1;
  ensureTrends();
  if(S.trends.week !== prevWeek && S.day > 1){
    pushLog(tr(`TREND SHIFT: ${genreName(S.trends.hot)} is HOT this week, ${genreName(S.trends.cold)} is cooling. Match your next release to the market.`,
               `트렌드 변화: 이번 주는 ${genreName(S.trends.hot)} 인기, ${genreName(S.trends.cold)} 시드는 중. 다음 출시를 시장에 맞춰.`),"info");
  }
  let dayRev = 0, dayServer = 0;
  const perTitle = [];                  // per-title revenue → floating "+$X" popups
  S.titles.forEach(t => { const r = tickTitle(t); dayRev += r.rev; dayServer += r.server;
    perTitle.push({ id:t.id, name:t.base.name, rev:r.rev }); });
  let fixed = fixedCostsDay();                   // rent + salaries, paid rain or shine
  // EARLY GRACE: the Bedroom tier pays half rent for the first few days so a
  // first-timer isn't bled dry before their first title even earns.
  if(S.office===0 && S.day <= CONFIG.GRACE_DAYS) fixed = Math.round(fixed*0.5);
  // LOAN INTEREST: charged from cash every day the debt stands (a real drag).
  let loanInterest = 0;
  if(S.debt > 0) loanInterest = Math.ceil(S.debt * CONFIG.LOAN_RATE);
  const dayNet = dayRev - dayServer - fixed - loanInterest;
  S.cash += dayNet;
  // AUTO-REPAY: when comfortably in the black, a slice of surplus pays down debt.
  let loanRepay = 0;
  if(S.debt > 0 && S.cash > CONFIG.LOAN_BUFFER){
    loanRepay = Math.min(S.debt, Math.floor((S.cash - CONFIG.LOAN_BUFFER)*CONFIG.LOAN_AUTOREPAY));
    if(loanRepay > 0){ S.cash -= loanRepay; S.debt -= loanRepay; }
  }
  S.totalEarned += dayRev;                        // headline lifetime gross
  S.lastDayNet = dayNet; S.lastFixed = fixed; S.lastServer = dayServer; S.lastRev = dayRev;
  if(loanInterest>0 || loanRepay>0){
    pushLog(tr(`BANK: −${money(loanInterest)} ${T("loanInterest")}${loanRepay>0?`, −${money(loanRepay)} ${T("loanRepay")} (${T("loanDebt")} ${money(S.debt)})`:""}.`,
               `은행: −${money(loanInterest)} ${T("loanInterest")}${loanRepay>0?`, −${money(loanRepay)} ${T("loanRepay")} (${T("loanDebt")} ${money(S.debt)})`:""}.`),
            loanRepay>0?"info":"warn");
  }
  // iso office: boss reacts to the day's money (overridden below by first-hit/flop)
  if(typeof isoReact==="function"){ if(dayNet>0.5) isoReact("happy","💰"); else if(dayNet<-0.5) isoReact("sad","💢"); }

  // DEBT & BANKRUPTCY: cash can go negative now. Warn in the red; if you sit
  // at/below DEBT_LIMIT for DEBT_GRACE straight days, the bank forecloses.
  if(S.cash <= CONFIG.DEBT_LIMIT){
    S.debtDays++;
    const left = CONFIG.DEBT_GRACE - S.debtDays;
    // SAFETY NET: never foreclose in the first week — and if you're truly
    // soft-locked (no cash, no games), the hint banner steers you to a loan.
    if(S.debtDays >= CONFIG.DEBT_GRACE && S.day >= CONFIG.BANKRUPTCY_MIN_DAY){ triggerBankruptcy(); return; }
    pushLog(tr(`INSOLVENT (${money(S.cash)}): ${S.day<CONFIG.BANKRUPTCY_MIN_DAY?"the bank is lenient early — take a loan to recover":left+" day(s) to pay down the debt or go bankrupt"}.`,
               `지급불능 (${money(S.cash)}): ${S.day<CONFIG.BANKRUPTCY_MIN_DAY?"초반엔 은행이 봐줌 — 대출로 재기해":"빚 갚을 날 "+left+"일 남음, 아니면 파산"}.`),"bad");
  } else {
    if(S.debtDays>0) pushLog(tr(`Clawed back above water. Foreclosure clock reset.`,`간신히 수면 위로. 압류 시계 초기화.`),"good");
    S.debtDays = 0;
    if(S.cash < 0) pushLog(tr(`IN THE RED (${money(S.cash)}): servers & rent are outrunning income.`,
                              `적자 (${money(S.cash)}): 서버비·임대료가 수입을 넘어섬.`),"warn");
  }

  // teachable-moment detection for the first hit / first flop.
  // HIT = reviews-well-AND-draws-a-crowd, OR earns back a big multiple of cost
  // (a cheap sleeper printing money also counts). Tuned to fire ~50-70% of runs.
  const newlyHit = [];                  // titles that became a hit THIS tick (대박 flourish)
  S.titles.forEach(t=>{
    const bigReview = t.rating >= CONFIG.HIT_RATING && t.players >= CONFIG.HIT_PLAYERS;
    const bigPayback = t.totalEarned >= t.base.price * CONFIG.HIT_PAYBACK;
    const isHit = bigReview || bigPayback;
    // GENRE DOMINATION tracking: count each title's FIRST time becoming a hit
    if(isHit && !t.wasHit){ t.wasHit = true; newlyHit.push(t.id);
      S.genreHits = S.genreHits || {};
      S.genreHits[t.base.genre] = (S.genreHits[t.base.genre]||0) + 1; }
    if(!S.seenHit && (bigReview || bigPayback)){ S.seenHit=true; S.rep+=3;
      pushLog(tr(`FIRST HIT! "${t.base.name}" blew up — ${Math.round(t.rating)}★, ${Math.round(t.players).toLocaleString()} players. This is the business. Rep +3.`,
                 `첫 대박! "${t.base.name}" 떡상 — ${Math.round(t.rating)}★, ${Math.round(t.players).toLocaleString()} 플레이어. 이게 사업이지. 평판 +3.`),"good");
      showToast(tr("🎉 FIRST HIT — it blew up!","🎉 첫 대박 — 떡상했어!"),"good");
      if(typeof isoReact==="function") isoReact("happy","🎉"); }
    if(!S.seenFlop && t.daysLive>2 && t.rating<35 && t.totalEarned < t.base.price){ S.seenFlop=true;
      S.rep = Math.max(0, S.rep-1);
      pushLog(tr(`LESSON: "${t.base.name}" cost more than it made. Cheap junk is a gamble, not a plan. Rep −1.`,
                 `교훈: "${t.base.name}" 는 번 것보다 더 깨졌어. 싸구려는 도박이지 계획이 아냐. 평판 −1.`),"warn");
      if(typeof isoReact==="function") isoReact("sad","😵"); }
  });

  // one weighted random event per day
  fireEvent();

  // RIVALS: sign a listing you dithered on, and/or release a competing title
  rivalDayTick();

  // ANNUAL AWARDS ceremony at each year boundary (skips a decision that day so
  // two pop-ups never stack)
  const awardsFired = maybeAnnualAwards();

  // occasionally surface a DECISION pop-up (gated so it never spams/soft-locks)
  if(!awardsFired && !S.won) maybeOfferDecision();

  // staff condition: working drains, resting recovers, exhaustion can slip (gated)
  tickStamina();
  // welfare amenities: condition recovery for the whole team (runs every day)
  tickAmenities();

  // marketplace restock
  if(S.day - S.marketDay >= CONFIG.MARKET_REFRESH_DAYS) restockMarket();

  // unlock announcements (net worth OR reputation opens a store)
  PLATFORMS.forEach(p=>{
    if(p.unlockNet>0 && !p._announced && platformUnlocked(p)){ p._announced=true;
      const early = (p.unlockRep>0 && S.rep>=p.unlockRep && netWorth()<p.unlockNet);
      const via = early ? tr(` (your rep ${S.rep} opened it early!)`, ` (평판 ${S.rep} 덕에 일찍 열림!)`) : "";
      pushLog(tr(`UNLOCKED: ${p.name} ${p.tag} is now open to you.${via} ${p.vibe}`,
                 `개방: ${p.name} ${L(p,"tag")} 이제 입점 가능.${via} ${L(p,"vibe")}`),"good"); }
  });

  pushLog(tr(`Day ${S.day}: +${money(dayRev)} rev − ${money(dayServer)} servers − ${money(fixed)} office = ${dayNet>=0?"+":"−"}${money(Math.abs(dayNet))} net.`,
             `${S.day}일차: +${money(dayRev)} 수익 − ${money(dayServer)} 서버 − ${money(fixed)} 사무실 = ${dayNet>=0?"+":"−"}${money(Math.abs(dayNet))} 순익.`), dayNet>=0?"info":"warn");
  // net-worth history for the dashboard pixel chart (cosmetic only)
  (S.netHist = S.netHist || []).push(Math.round(netWorth()));
  if(S.netHist.length > 14) S.netHist.shift();
  // WIN CHECK: any goal met latches a victory and opens the ending (last, so it
  // wins over an awards modal opened earlier this tick)
  checkGoals();
  coachAdvance(3);
  renderAll(); save();

  // ---- SETTLEMENT JUICE hand-off (browser only; no-op in the headless sim) ----
  // The optional juice layer (js/juice.js) animates the cash count-up, floats a
  // "+$X" popup per earning title, celebrates a 대박, and every 7 days shows the
  // weekly report card. It reads state only — it never mutates the economy.
  if(typeof window!=="undefined" && window.Juice && typeof window.Juice.settle==="function"){
    try{
      window.Juice.settle({
        day: S.day, cashBefore, cashAfter: S.cash,
        dayRev, dayServer, fixed, loanInterest, dayNet,
        titles: perTitle.map(p=>({ name:p.name, rev:p.rev, bigHit: newlyHit.indexOf(p.id)>=0 })),
        newHit: (!seenHitBefore && S.seenHit), bigHit: newlyHit.length>0
      });
    }catch(e){}
  }
}

function fireEvent(){
  const cd = CONFIG.EVENT_COOLDOWN || 0;
  S.eventCooldowns = S.eventCooldowns || {};
  // applicable events, minus any still on cooldown (no same-event back-to-back)
  let candidates = EVENTS.filter(e=>{
    if(e.needTitle && S.titles.length===0) return false;
    if((S.eventCooldowns[e.id]||0) > S.day) return false;
    return true;
  });
  // safety: if the cooldown filter emptied the pool, drop the cooldown this tick
  if(!candidates.length){
    candidates = EVENTS.filter(e=>!(e.needTitle && S.titles.length===0));
  }
  if(!candidates.length) return;
  const total = candidates.reduce((a,e)=>a+e.weight,0);
  let r = Math.random()*total;
  let ev = candidates[0];
  for(const e of candidates){ if((r-=e.weight)<=0){ ev=e; break; } }
  // start this event's cooldown so its exact line can't recur for N days
  if(cd>0) S.eventCooldowns[ev.id] = S.day + cd;

  // pick a relevant title if the event needs one
  let t = null;
  if(ev.needTitle){
    let pool = S.titles;
    if(ev.onlyPaid)      pool = pool.filter(x=>x.paid>0);
    if(ev.minQ!=null)    pool = pool.filter(x=>x.base.trueQ>=ev.minQ);
    if(ev.maxQ!=null)    pool = pool.filter(x=>x.base.trueQ<=ev.maxQ);
    if(ev.bigPlatform)   pool = pool.filter(x=>platform(x.platformId).reach>=5);
    if(pool.length===0) return;                // event doesn't apply today
    t = pool[Math.floor(Math.random()*pool.length)];
  }
  // Community Manager can get ahead of a reputation blow-up (stacks, diminishing)
  if(ev.repLoss && Math.random() < rolePower("cm")){
    pushLog(T("cmSaveLog"),"good");
    return;
  }
  ev.effect(S, t, pushLog);
}

/* ---------- DECISION events (occasional pop-up with real choices) ----------
 * Kept honest: gated so they never spam (CONFIG.DECISION_* ) and never while one
 * is already pending; each decision's cond(s) keeps it relevant; every decision
 * has a free "decline/pass" option so a broke player is never trapped. The
 * modal UI and the headless tests share applyDecisionChoice(), so a choice's
 * effect is identical whether a human clicks it or the sim drives it. */
function eligibleDecisions(){
  if(typeof DECISIONS==="undefined") return [];
  return DECISIONS.filter(d => !d.cond || d.cond(S));
}
function pickDecision(){
  const cands = eligibleDecisions();
  if(!cands.length) return null;
  const total = cands.reduce((a,d)=>a+(d.weight||1),0);
  let r = Math.random()*total, d = cands[0];
  for(const x of cands){ if((r-=(x.weight||1))<=0){ d=x; break; } }
  return d;
}
/* called once per day from nextDay(): maybe surface a decision, respecting the
 * min-day, cooldown and one-at-a-time caps (so events can't spam/soft-lock). */
function maybeOfferDecision(){
  if(S.gameOver || S.pendingDecision) return;
  if(S.day < CONFIG.DECISION_MIN_DAY) return;
  if((S.day - (S.lastDecisionDay||0)) < CONFIG.DECISION_COOLDOWN) return;
  if(Math.random() > CONFIG.DECISION_CHANCE) return;
  const d = pickDecision();
  if(!d) return;
  S.lastDecisionDay = S.day;
  S.pendingDecision = d.id;
  openDecisionModal(d);
}
/* apply one choice's consequence. Re-checks the choice's cash `need` so an
 * unaffordable option can never fire. Returns true if applied. */
function applyDecisionChoice(decisionId, idx){
  if(typeof DECISIONS==="undefined") return false;
  const d = DECISIONS.find(x=>x.id===decisionId); if(!d) return false;
  const ch = d.choices[idx]; if(!ch) return false;
  if(ch.need && S.cash < ch.need){ cantAfford(ch.need); return false; }
  ch.apply(S, pushLog);
  S.pendingDecision = null;
  return true;
}
/* UI handler: the player clicked a choice button in the decision modal */
function chooseDecision(decisionId, idx){
  if(applyDecisionChoice(decisionId, idx)){ closeModal(); renderAll(); save(); }
}
/* the decision pop-up (reuses #modal). Each choice shows a one-line consequence
 * hint; options the player can't afford are locked but still readable. */
function openDecisionModal(d){
  const modal = $("#modal"); if(!modal) return;
  const choices = d.choices.map((ch,i)=>{
    const can = !ch.need || S.cash >= ch.need;
    const lock = can ? "" : `<span class="dc-lock">🔒 ${T("decisionNeed")} ${money(ch.need)}</span>`;
    return `<button class="decision-choice ${can?"":"disabled"}" ${can?"":"disabled"}
        onclick="chooseDecision('${d.id}',${i})">
      <span class="dc-label">${L(ch,"label")}</span>
      <span class="dc-hint">${L(ch,"hint")}</span>${lock}</button>`;
  }).join("");
  modal.innerHTML = `<div class="modal-card decision">
    <div class="decision-tag">⚖ ${T("decisionTag")}</div>
    <h2>${L(d,"title")}</h2>
    <p class="flavor" style="font-size:13px;font-style:normal;line-height:1.5">${L(d,"body")}</p>
    <div class="decision-choices">${choices}</div>
  </div>`;
  if(modal.classList) modal.classList.add("show");
}

/* News ticker. Collapses an identical line repeated back-to-back into a single
 * entry with a ×N counter (reduces ticker spam/duplication) instead of stacking. */
function pushLog(msg, kind="info"){
  const top = S.log[0];
  if(top && top.msg===msg){ top.day = S.day; top.kind = kind; top.dup = (top.dup||1)+1; return; }
  S.log.unshift({msg, kind, day:S.day});
  if(S.log.length>40) S.log.pop();
}

/* guarded bridge to the optional audio layer (js/audio.js). No-op in the headless
 * sim and before any user interaction — never throws, never required. */
function sfx(name){
  try{ if(typeof window!=="undefined" && window.Sfx && typeof window.Sfx.play==="function") window.Sfx.play(name); }
  catch(e){}
}

/* Advance the first-run coach only when it's on the expected step. */
function coachAdvance(fromStep){
  if(S && S.coach && !S.coach.done && S.coach.step===fromStep) S.coach.step++;
}

/* ============================================================================
 * RENDERING
 * ==========================================================================*/
function renderAll(){
  renderStats();
  if(typeof renderIso === "function") renderIso();   // iso office redraws on state change
  renderStatusBoard();                               // the "현황판" panel beside the room
  renderOffice();
  renderOfficeActions();
  renderStaffPanel();
  renderWelfare();
  renderBuildings();
  renderPortfolio();
  renderVault();
  renderMyTitles();
  renderMarket();
  renderBank();
  renderOverviewStats();
  renderLog();
  renderTrend();
  renderHint();
  renderPcUrl();
  renderCoach();
  /* ---- chrome / labels (null-safe: some live only in the real DOM) ---- */
  setTxt("#t-title", T("title"));
  setTxt("#t-sub", T("sub"));
  setTxt("#next-btn", T("next"));
  setTxt("#auto-btn", T("auto"));
  setTxt("#reset-btn", T("reset"));
  setTxt("#pc-btn-lbl", T("pcBtn"));
  setTxt("#pc-wtitle", T("pcTitle"));
  setTxt("#pct-overview", T("tabOverview"));
  setTxt("#pct-market", T("tabMarket"));
  setTxt("#pct-realestate", T("tabRealEstate"));
  setTxt("#pct-mytitles", T("tabMyTitles"));
  setTxt("#pct-staff", T("tabStaff"));
  setTxt("#pct-welfare", T("tabWelfare"));
  setTxt("#pct-bank", T("tabBank"));
  setTxt("#staff-h", T("hireH"));
  setTxt("#welfare-h", T("welfareH"));
  setTxt("#ov-h", T("ovH"));
  setTxt("#portfolio-h", T("portfolio"));
  setTxt("#office-h", T("office"));
  setTxt("#buildings-h", T("reBuildings"));
  setTxt("#vault-h", T("vaultTitle"));
  setTxt("#market-h", T("market"));
  setTxt("#bank-h", T("loanH"));
  setTxt("#news-h", T("news"));
  // keep the sound/mute button label in the current language (browser only)
  if(typeof window!=="undefined" && typeof window.refreshMuteBtn==="function") window.refreshMuteBtn();
}

function qualityBar(lo,hi){ // shape cue (band), not color-only
  const width = hi-lo;
  return `<span class="qband" title="${tr("estimated quality band","추정 품질 구간")}">
    <span class="qfill" style="left:${lo}%;width:${Math.max(3,width)}%"></span>
    <span class="qlabel">${lo}–${hi}</span></span>`;
}
function ratingBadge(r){ // text + shape, color-blind safe
  const r0=Math.round(r);
  let icon = r0>=75?"★★★":r0>=55?"★★☆":r0>=35?"★☆☆":"☆☆☆";
  let cls  = r0>=75?"r-hi":r0>=55?"r-mid":r0>=35?"r-low":"r-bad";
  return `<span class="rbadge ${cls}">${icon} ${r0}</span>`;
}
/* lifecycle stage chip — shape + arrow + text (color-blind safe, never colour
 * alone): 🚀▲▲ launch, ● sustained, 🌙▽ long tail, ⤵▼ declining. */
function stageBadge(t){
  const map = { launch:["🚀","▲▲","lcLaunch","st-launch"], sustained:["●","●","lcSustained","st-sus"],
                tail:["🌙","▽","lcTail","st-tail"], decline:["⤵","▼","lcDecline","st-decline"] };
  const m = map[lifeStage(t)] || map.sustained;
  return `<span class="lc-stage ${m[3]}" title="${T("lcStageH")}">${m[0]} ${m[1]} ${T(m[2])}</span>`;
}
/* a rival just dropped a same-genre title → yours is getting buried this week */
function rivalBuriedBadge(t){
  const rp = S && S.rivalPressure;
  if(!rp || rp.genre!==t.base.genre || S.day > rp.until) return "";
  return `<span class="rival-buried" title="${T("rivalBuriedHint")}">${T("rivalBuried")}</span>`;
}

/* ---- multi-axis quality display (재미/완성도/그래픽/독창성) ------------------
 * In the market (not yet owned) each axis shows the fuzzy ESTIMATE band; once a
 * game is in your vault the HONEST value is shown. Bars are shape+number, never
 * colour alone (color-blind safe). */
const AXIS_ROWS = [["fun","axFun"],["polish","axPolish"],["graphics","axGfx"],["originality","axOrig"]];
function axisRow(label, lo, hi, trueVal){
  if(trueVal!=null){
    return `<div class="ax"><span class="ax-k">${label}</span>
      <span class="ax-bar"><span class="ax-fill" style="width:${clamp(trueVal,0,100)}%"></span></span>
      <span class="ax-v">${Math.round(trueVal)}</span></div>`;
  }
  const w = Math.max(3, hi-lo);
  return `<div class="ax"><span class="ax-k">${label}</span>
    <span class="ax-bar"><span class="ax-fill band" style="margin-left:${lo}%;width:${w}%"></span></span>
    <span class="ax-v">${lo}–${hi}</span></div>`;
}
function axesHtml(g, revealed){
  const ax = g.axes || {}, est = g.axisEst || {};
  return `<div class="axes">` + AXIS_ROWS.map(([k,lbl])=>{
    if(revealed) return axisRow(T(lbl), null, null, ax[k]);
    const e = est[k] || [0,0]; return axisRow(T(lbl), e[0], e[1]);
  }).join("") + `</div>`;
}
function traitName(d){ return lang==="ko" ? d.ko : d.en; }
/* trait chips: honest once owned; in the market an Appraiser on staff scouts them,
 * otherwise a single "? reveals when owned" teaser (never leaks how many). */
function traitChips(g, revealed){
  const traits = g.traits || [];
  if(revealed){
    if(!traits.length) return "";
    return `<div class="traits">` + traits.map(id=>{ const d=traitDef(id); return d
      ? `<span class="trait-chip" title="${L(d,'desc')}">${d.icon} ${traitName(d)}</span>` : ""; }).join("") + `</div>`;
  }
  if(roleUnits("appraiser")>0 && traits.length){
    return `<div class="traits">` + traits.map(id=>{ const d=traitDef(id); return d
      ? `<span class="trait-chip scouted" title="${T('traitScout')}">${d.icon} ${traitName(d)}</span>` : ""; }).join("") + `</div>`;
  }
  return `<div class="traits"><span class="trait-chip locked">${T("traitLocked")}</span></div>`;
}
/* genre↔platform fit badge (shape+text, CB-safe) */
function fitBadge(platformId, genre){
  const f = genreFit(platformId, genre);
  if(f >= CONFIG.GENRE_FIT_HI) return `<span class="fit-tag fit-hi">▲ ${T("fitHi")}</span>`;
  if(f <= CONFIG.GENRE_FIT_LO) return `<span class="fit-tag fit-lo">▼ ${T("fitLo")}</span>`;
  return `<span class="fit-tag fit-mid">● ${T("fitMid")}</span>`;
}
/* this-game's current trend standing (hot/rising/cooling) */
function genreTrendTag(genre){
  const t = S && S.trends; if(!t) return "";
  if(genre===t.hot)    return `<span class="trend-chip hot">▲▲ ${genreName(genre)} ${T("trendHot")}</span>`;
  if(genre===t.rising) return `<span class="trend-chip rising">▲ ${genreName(genre)} ${T("trendRising")}</span>`;
  if(genre===t.cold)   return `<span class="trend-chip cold">▼ ${genreName(genre)} ${T("trendCold")}</span>`;
  return "";
}
/* the weekly-trends panel (Market tab) */
function renderTrendPanel(){
  const el = $("#trend-panel"); if(!el) return;
  if(!S.trends){ el.innerHTML=""; return; }
  const chip = (key,cls,lbl,arrow) => key
    ? `<span class="trend-chip ${cls}">${arrow} ${genreName(key)} <small>${lbl}</small></span>` : "";
  const any = S.trends.hot||S.trends.rising||S.trends.cold;
  el.innerHTML = `<div class="trend-box">
    <div class="trend-h">📈 ${T("trendH2")}</div>
    <div class="trend-chips">
      ${chip(S.trends.hot,"hot",T("trendHot"),"▲▲")}
      ${chip(S.trends.rising,"rising",T("trendRising"),"▲")}
      ${chip(S.trends.cold,"cold",T("trendCold"),"▼")}
    </div>
    <p class="trend-why">${any ? T("trendWhy") : T("trendFlat")}</p>
  </div>`;
}

function renderStats(){
  const cashEl = $("#stat-cash");
  cashEl.textContent = money(S.cash);
  if(cashEl.classList) cashEl.classList.toggle("in-red", S.cash < 0);
  $("#stat-net").textContent  = money(netWorth());
  $("#stat-day").textContent  = S.day;
  $("#stat-titles").textContent = S.titles.length;
  $("#stat-rep").textContent  = S.rep;
  $("#lbl-cash").textContent = T("cash");
  $("#lbl-net").textContent = T("net");
  $("#lbl-day").textContent = T("day");
  $("#lbl-titles").textContent = T("titles");
  $("#lbl-rep").textContent = T("rep");
}

/* ---------------------------------------------------------------------------
 * 현황판 / STATUS BOARD — a pixel "monitor" docked to the right of the iso room.
 * Pure DOM/text, rebuilt only from renderAll() (day advance, buy, publish,
 * hire, upgrade…) — never per-frame, so it can't touch the rAF character loop.
 * Color-blind-safe: every up/down state carries a ▲/▼ or ⚠ shape + text, the
 * colour is only a reinforcement. Values mirror the header exactly.
 * ------------------------------------------------------------------------- */
function renderStatusBoard(){
  const el = $("#status-board"); if(!el) return;

  // NOTE: the top-6 stat block (현금/순자산/일차/작품/평판/빛) used to live here but it
  // only DUPLICATED the header stat bar — removed. The board now carries only
  // NON-duplicate signal: today's settlement, per-title trend/warnings, staff.

  // (2) today / this-tick summary — reuses the exact daily net the ticker logs
  let todayHtml;
  if(S.lastDayNet == null){
    todayHtml = `<div class="bd-today empty">${T("boardDayDash")}</div>`;
  } else {
    const net = S.lastDayNet, sign = net>=0 ? "▲" : "▼";
    const line = (label,val,cls,pre)=>`<span class="bd-line"><span class="bd-ll">${label}</span><span class="bd-lv ${cls||""}">${pre||""}${val}</span></span>`;
    todayHtml = `<div class="bd-today ${net>=0?"pos":"neg"}">
      ${line(T("revwk"),  money(S.lastRev||0),    "good",   "+")}
      ${line(T("server"), money(S.lastServer||0), "badnum", "−")}
      ${line(T("boardRent"), money(S.lastFixed||0),"badnum", "−")}
      <span class="bd-line bd-netline">
        <span class="bd-ll">${sign} ${T("netwk")}</span>
        <span class="bd-lv ${net>=0?"good":"badnum"}">${net>=0?"+":"−"}${money(Math.abs(net))}</span></span>
    </div>`;
  }

  // (3) my-titles mini list — compact rows (reuses estDayRev/serverDay). Click
  //     a row to open that title's page on the PC (openDetail → openTitlePage).
  let listHtml;
  if(S.titles.length===0){
    listHtml = `<p class="bd-empty">${T("boardNoTitles")}</p>`;
  } else {
    listHtml = S.titles.map(t=>{
      const dayNet = estDayRev(t) - serverDay(t), bleed = dayNet < 0;
      return `<div class="bd-row ${bleed?"bleeding":""}" role="button" tabindex="0"
          onclick="openDetail('${t.id}')"
          onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();openDetail('${t.id}')}">
        <div class="bd-row-top">
          <span class="bd-name">${bleed?"⚠ ":""}${t.base.name}</span>
          <span class="bd-rnet ${dayNet>=0?"good":"badnum"}">${dayNet>=0?"▲":"▼"} ${money(Math.abs(dayNet))}</span>
        </div>
        <div class="bd-row-sub">
          ${stageBadge(t)}${onSale(t)?`<span class="sale-tag">🏷️ ${T("onSale")}</span>`:""}
          <span class="bd-players">▦ ${Math.round(t.players).toLocaleString()}</span>
        </div>
      </div>`;
    }).join("");
  }

  // (3b) staff line — count, resting, and a low-condition warning once gated
  let staffHtml = "";
  const ns = (S.roster||[]).length;
  if(ns>0){
    const resting = S.roster.filter(s=>s.resting).length;
    const low = staminaOn() ? S.roster.filter(s=>!s.resting && s.stamina<CONFIG.STAMINA_LOW).length : 0;
    staffHtml = `<div class="bd-staff">
      <span class="bd-ll">👥 ${T("staff")}</span>
      <span class="bd-lv">${ns}/${staffCap()}${resting?` · 💤${resting}`:""}${low?` · <span class="badnum">⚠${low} ${T("tired")}</span>`:""}</span>
    </div>`;
  }

  // (the "지금 할 일" one-liner is NOT repeated here — it already lives in the
  //  always-present hint banner above the room; the board stays signal-only.)

  el.innerHTML = `<div class="bd-frame">
    <div class="bd-head"><span class="bd-led"></span>${T("boardH")}</div>
    <div class="bd-sec-h">${T("boardToday")}</div>
    ${todayHtml}
    <div class="bd-sec-h">${T("boardTitlesH")} <span class="bd-count">${S.titles.length}</span></div>
    <div class="bd-list">${listHtml}</div>
    ${staffHtml}
  </div>`;
}

/* Shared office-upgrade affordance — identical on the Dashboard AND the iso
 * Office tab. When unaffordable it stays visible but says WHY ($X needed). */
function officeUpgradeHtml(){
  const next = OFFICES[S.office+1];
  if(!next) return `<span class="chip">${T("maxOffice")}</span>`;
  const afford = S.cash >= next.cost;
  const label = `${T("upgrade")}: ${L(next,"name")} (${money(next.cost)}, ${tr("cap","수용")} ${next.capacity})`;
  const why = afford ? "" : ` — 🔒 ${T("needFor")} ${money(next.cost)}`;
  return `<button class="mini ${afford?"":"disabled"}" ${afford?"":"disabled"} onclick="upgradeOffice()">${label}${why}</button>`;
}
/* Under the iso room: a 💻 button (discoverability + mobile) that opens the PC,
 * plus a little "click the monitor" nudge. The office upgrade now lives on the
 * PC's Real Estate tab. */
function renderOfficeActions(){
  const el = $("#iso-office-actions"); if(!el) return;
  el.innerHTML = `<button id="pc-open-btn" class="mini pub pc-mini" onclick="openPC()">💻 ${T("pcOpen")}</button>
    <span class="pc-monitor-hint">▸ ${T("monitorHint")}</span>`;
}

/* ---------- the DESK COMPUTER: retro-browser overlay with internet tabs ----- */
let pcOpen = false;          // is the PC overlay showing?
let pcTab = "overview";      // active browser tab
let myTitlesView = "list";   // "list" or a title id (its own page)
const PC_TABS = ["overview","market","realestate","mytitles","staff","welfare","bank"];

function openPC(tab){
  pcOpen = true;
  const ov = $("#pc-overlay"); if(ov && ov.classList) ov.classList.add("show");
  switchPcTab(tab || pcTab || "overview");
}
function closePC(){
  pcOpen = false;
  const ov = $("#pc-overlay"); if(ov && ov.classList) ov.classList.remove("show");
  renderCoach();
  if(typeof renderIso === "function") renderIso();
}
function switchPcTab(name){
  if(PC_TABS.indexOf(name) < 0) name = "overview";
  pcTab = name; currentTab = name;
  PC_TABS.forEach(n=>{
    const p = $("#pc-"+n); if(p && p.style) p.style.display = (n===name) ? "" : "none";
    const b = document.querySelector('.pc-tab[data-tab="'+n+'"]');
    if(b && b.classList) b.classList.toggle("active", n===name);
  });
  renderAll();
}
/* retro address bar: pub://<tab>  (+ /<slug> on a single title's page) */
function renderPcUrl(){
  const map = { overview:"overview", market:"market", realestate:"real-estate", mytitles:"my-titles", staff:"staff", welfare:"welfare", bank:"bank" };
  let url = "pub://" + (map[pcTab] || pcTab);
  if(pcTab==="mytitles" && myTitlesView!=="list"){
    const t = S.titles.find(x=>x.id===myTitlesView);
    if(t) url += "/" + t.base.name.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/(^-|-$)/g,"");
  }
  setTxt("#pc-url", url);
}

/* 🏠 Overview: cash / net worth / rep recap + the "지금 할 일" hint inline */
function renderOverviewStats(){
  const el = $("#pc-stats"); if(!el) return;
  const h = hintNow();
  const hintHtml = h
    ? `<div class="ov-hint ${h.act==="loan"?"urgent":""}"><span class="hint-k">${T("hintH")}</span> <span class="hint-msg">${T(h.key)}</span></div>`
    : "";
  const cell = (label, val, cls) => `<div class="ov-cell"><span>${label}</span><strong class="${cls||""}">${val}</strong></div>`;
  el.innerHTML = hintHtml + `<div class="ov-grid">
    ${cell(T("cash"), money(S.cash), S.cash<0?"badnum":"accentnum")}
    ${cell(T("net"),  money(netWorth()), "good")}
    ${cell(T("rep"),  S.rep)}
    ${cell(T("day"),  S.day)}
    ${cell(T("titles"), S.titles.length)}
    ${cell(T("loanDebt"), money(S.debt||0), (S.debt>0)?"badnum":"")}
  </div>` + goalsPanelHtml();
}
/* ---- GOALS panel: progress toward each win condition (shape + text, CB-safe) */
function goalsPanelHtml(){
  const maxGenre = Math.max(0, ...Object.values(S.genreHits||{}));
  const domGenre = Object.keys(S.genreHits||{}).reduce((b,k)=>(S.genreHits[k]>(S.genreHits[b]||0)?k:b), null);
  const rows = [
    { lbl:T("goalValuation"), cur:netWorth(),   goal:CONFIG.GOAL_VALUATION, fmt:money },
    { lbl:T("goalAwards"),    cur:S.awards||0,  goal:CONFIG.GOAL_AWARDS,    fmt:v=>"🏆 "+v },
    { lbl:T("goalDominate")+(domGenre?` (${genreName(domGenre)})`:""), cur:maxGenre, goal:CONFIG.GOAL_GENRE_HITS, fmt:v=>v+"" }
  ].map(r=>{
    const done = r.cur >= r.goal, pct = clamp(Math.round(r.cur/r.goal*100),0,100);
    return `<div class="goal-row ${done?"done":""}">
      <span class="goal-k">${done?"✔":"▸"} ${r.lbl}</span>
      <span class="goal-bar"><span class="goal-fill" style="width:${pct}%"></span></span>
      <span class="goal-v">${r.fmt(Math.round(r.cur))} / ${r.fmt(r.goal)}${done?` <b class="good">${T("goalDone")}</b>`:""}</span>
    </div>`;
  }).join("");
  return `<div class="goals-box">
    <div class="goals-h">🎯 ${T("goalsH")} <small>${T("prestigeLvl")} ↻ ${S.prestige||0}</small></div>
    ${rows}</div>`;
}

/* 🏢 Real Estate: the full office ladder (move office lives here) */
function renderBuildings(){
  const el = $("#buildings"); if(!el) return;
  el.innerHTML = OFFICES.map((o,i)=>{
    const cur = i===S.office, owned = i<S.office, isNext = i===S.office+1;
    const afford = S.cash >= o.cost;
    let state, act = "";
    if(owned){ state = `<span class="bld-state owned">✔ ${T("reOwned")}</span>`; }
    else if(cur){ state = `<span class="bld-state cur">● ${T("reCurrent")}</span>`; }
    else if(isNext){
      state = `<span class="bld-state next">▸</span>`;
      act = afford
        ? `<button class="mini pub" onclick="upgradeOffice()">${T("reMoveIn")} (${money(o.cost)})</button>`
        : `<button class="mini disabled" disabled>🔒 ${T("needFor")} ${money(o.cost)}</button>`;
    } else {
      state = `<span class="bld-state lock">🔒</span>`;
      act = `<span class="bld-lockmsg">${T("reNeedPrev")}</span>`;
    }
    return `<div class="bld-row ${cur?"cur":""} ${owned?"owned":""}">
      <div class="bld-info">
        <div class="bld-top"><strong>${L(o,"name")}</strong> ${state}</div>
        <div class="bld-meta">${T("capacity")} ${o.capacity} · ${T("rent")} ${money(o.rentDay)}${T("perday")} · ${i===0?T("free"):money(o.cost)}</div>
        <div class="bld-vibe">${L(o,"vibe")}</div>
      </div>
      <div class="bld-act">${act}</div>
    </div>`;
  }).join("");
}

/* 🏦 Bank: the loan content, inline in its tab */
function loanRowsHtml(){
  const rows = LOANS.map(l=>{
    const ok = loanAvailable(l), capped = (S.debt||0)+l.amount>CONFIG.LOAN_DEBT_CAP;
    const can = ok && !capped;
    const gate = l.minRep>0 ? `${money(l.minNet)} ${T("or")} ${T("rep")} ${l.minRep}` : money(l.minNet);
    return `<div class="loan-row ${can?"":"locked"}">
      <div class="loan-info"><strong>${L(l,"name")} <span class="loan-amt">+${money(l.amount)}</span></strong>
        <span class="loan-desc">${L(l,"desc")}</span>
        ${can?"":`<span class="lockmsg">🔒 ${capped?T("loanCapped"):(T("loanLocked")+" "+gate)}</span>`}</div>
      <button class="buy ${can?"":"disabled"}" ${can?"":"disabled"} onclick="takeLoan('${l.id}')">${T("loanTake")}</button>
    </div>`;
  }).join("");
  const debtBox = (S.debt>0)
    ? `<div class="loan-debt-box"><span>${T("loanOwe")}: <strong class="badnum">${money(S.debt)}</strong>
         <small>(${T("loanRate")} ${Math.round(CONFIG.LOAN_RATE*100)}%)</small></span>
       <button class="mini ${S.cash>0?"":"disabled"}" ${S.cash>0?"":"disabled"} onclick="repayLoan()">${T("loanRepay")} ${money(Math.min(S.debt,Math.max(0,Math.floor(S.cash))))}</button></div>`
    : "";
  return debtBox + `<div class="loan-list">${rows}</div>`;
}
function renderBank(){
  const el = $("#bank-body"); if(!el) return;
  el.innerHTML = `<p class="flavor" style="margin-top:0">${T("loanSub")}</p>` + loanRowsHtml();
}

/* 📂 My Titles: list of titles, or a single title's own page (its graph) */
function renderMyTitles(){
  const list = $("#mytitles-list"), det = $("#mytitles-detail");
  if(!list || !det) return;
  const t = (myTitlesView!=="list") ? S.titles.find(x=>x.id===myTitlesView) : null;
  if(t){
    if(list.style) list.style.display = "none";
    if(det.style)  det.style.display = "";
    det.innerHTML = titleDetailHtml(t);
    if((t.hist||[]).length) drawPixelChart($("#detail-chart"), t.hist);
  } else {
    myTitlesView = "list";
    if(det.style)  det.style.display = "none";
    if(list.style) list.style.display = "";
    // #vault + #portfolio are filled by renderVault()/renderPortfolio()
  }
}
function openTitlePage(tid){
  myTitlesView = tid;
  if(!pcOpen){ openPC("mytitles"); return; }
  switchPcTab("mytitles");
}
function backToTitles(){ myTitlesView = "list"; renderMyTitles(); renderPcUrl(); renderCoach(); }

function renderOffice(){
  const o = office();
  const used = S.titles.length, cap = o.capacity;
  const next = OFFICES[S.office+1];
  const fixedWk = fixedCostsDay()*7;
  const capCls = used>=cap ? "cap-full" : "cap-ok";
  // compact team summary — full management lives in the 👥 Staff tab
  const nStaff = (S.roster||[]).length, resting = (S.roster||[]).filter(s=>s.resting).length;
  const roleCounts = Object.keys(STAFF)
    .map(r=>({r,n:(S.roster||[]).filter(s=>s.role===r).length}))
    .filter(x=>x.n>0)
    .map(x=>`${L(STAFF[x.r],"name")}×${x.n}`).join(" · ");
  const staffHtml = `<div class="staff-summary">
      <span class="staff-count">👥 ${nStaff}/${staffCap()} ${T("staffCap")}${resting?` · ${resting} ${T("restingL")}`:""}</span>
      <span class="staff-roles">${roleCounts || T("noStaffYet")}</span>
    </div>
    <button class="mini pub" onclick="openPC('staff')">${T("manageStaff")}</button>`;
  const upBtn = officeUpgradeHtml();

  // REP perks summary — show what reputation currently buys you
  const feeOff = Math.round(repFeeDiscount()*100);
  const nextLocked = PLATFORMS.filter(p=>p.unlockRep>0 && !platformUnlocked(p))
                              .sort((a,b)=>a.unlockRep-b.unlockRep)[0];
  const repLine = S.rep>0
    ? `<b class="good">−${feeOff}%</b> ${T("repFeeOff")}` +
      (nextLocked ? ` · ${nextLocked.name} ${T("repNext")} ${nextLocked.unlockRep}` : ` · ${T("repMaxed")}`)
    : T("repNone");
  const repBox = `<div class="rep-box"><span class="rep-h">★ ${T("rep")} ${S.rep}</span>
      <span class="rep-perk">${repLine}</span></div>`;

  // debt banner when you're bleeding into the red
  const debtBanner = S.cash < 0
    ? `<div class="debt-banner">⚠ ${S.cash<=CONFIG.DEBT_LIMIT?T("insolvent"):T("inRed")}${
        S.debtDays>0?` · ${Math.max(0,CONFIG.DEBT_GRACE-S.debtDays)} ${T("daysLeft")}`:""}</div>`
    : "";

  $("#office").innerHTML = `
    ${debtBanner}
    <div class="office-head"><strong>${L(o,"name")}</strong>
      <span class="chip ${capCls}">${T("capacity")} ${used}/${cap}</span></div>
    <p class="flavor">${L(o,"vibe")}</p>
    <div class="office-meta">
      <span>${T("rent")} ${money(o.rentDay)}${T("perday")}</span>
      <span>${T("fixed")} ${money(fixedWk)}${T("perwk")}</span>
    </div>
    ${repBox}
    <div class="loan-box">
      <span class="loan-h">🏦 ${S.debt>0?`${T("loanDebt")} <b class="badnum">${money(S.debt)}</b> <small>(${T("loanRate")} ${Math.round(CONFIG.LOAN_RATE*100)}%)</small>`:T("loanSub")}</span>
      <button class="mini" onclick="openLoan()">${T("loanBtn")}</button>
    </div>
    ${upBtn}
    <div class="staff-box"><div class="staff-h">${T("staff")}</div>${staffHtml}</div>`;
}

/* short localized label for a role's effect at a given unit count (defaults to
 * the live aggregate; hire cards pass +1 to preview what one more would give). */
function effectLabel(role, units){
  const st = STAFF[role];
  const u = (units==null) ? roleUnits(role) : units;
  const p = st ? dimEffect(u, st.fxCap, st.fxK) : 0;
  switch(role){
    case "marketer":  return tr(`+${Math.round(p*100)}% marketing`, `홍보 +${Math.round(p*100)}%`);
    case "appraiser": return tr(`−${Math.round(p*100)}% estimate error`, `추정 오차 −${Math.round(p*100)}%`);
    case "ops":       return tr(`−${Math.round(p*100)}% server cost`, `서버비 −${Math.round(p*100)}%`);
    case "qa":        return tr(`+${(p*0.4).toFixed(1)} ★/day, safer`, `+${(p*0.4).toFixed(1)} ★/일, 안전`);
    case "cm":        return tr(`${Math.round(p*100)}% bad-buzz blocked`, `악재 ${Math.round(p*100)}% 차단`);
    default: return "";
  }
}
/* 5-segment condition meter: shape (▰/▱) + % + word, never colour alone */
function conditionMeter(s){
  const seg = Math.round(clamp(s.stamina,0,100)/20);
  const bar = "▰".repeat(seg) + "▱".repeat(5-seg);
  const low = s.stamina < CONFIG.STAMINA_LOW;
  const word = s.resting ? T("restingL") : (s.stamina<=15 ? T("exhausted") : low ? T("tired") : T("working"));
  const cls = s.resting ? "rest" : (low ? "low" : "ok");
  return `<span class="cond ${cls}" title="${T("condition")}">
      <span class="cond-bar">${bar}</span>
      <span class="cond-pct">${Math.round(s.stamina)}%</span>
      <span class="cond-word">${s.resting?"💤 ":(low?"⚠ ":"")}${word}</span>
    </span>`;
}

/* 👥 Staff: hire cards (role · salary · effect · count) + roster with condition
 * bars and rest toggles. Condition/rest UI only appears once the team scales. */
function renderStaffPanel(){
  const el = $("#staff-panel"); if(!el) return;
  const n = (S.roster||[]).length, cap = staffCap(), full = n>=cap;

  // --- hire cards ---
  const cards = Object.keys(STAFF).map(role=>{
    const st = STAFF[role];
    const count = (S.roster||[]).filter(s=>s.role===role).length;
    const canAfford = S.cash >= st.hire;
    const can = !full && canAfford;
    const why = full ? `🔒 ${T("staffFull")}` : (!canAfford ? `🔒 ${T("needFor")} ${money(st.hire)}` : "");
    return `<div class="hire-card">
      <div class="hire-top"><strong>${L(st,"name")}</strong>
        ${count?`<span class="chip cap-ok">${count} ${T("roleHas")}</span>`:""}</div>
      <p class="hire-benefit">${L(st,"desc")}</p>
      <div class="hire-meta">
        <span>💵 ${money(st.hire)} + ${money(st.salaryDay*7)}${T("salaryWk")}</span>
        <span class="hire-fx">▸ ${T("effect")} +1: ${effectLabel(role, roleUnits(role)+1)||tr("—","—")}</span>
      </div>
      <button class="buy ${can?"":"disabled"}" ${can?"":"disabled"} onclick="hireStaff('${role}')">
        ${T("hire")}</button>
      ${why?`<span class="lockmsg">${why}</span>`:""}
    </div>`;
  }).join("");

  // --- roster ---
  let rosterHtml;
  if(n===0){
    rosterHtml = `<p class="empty">${T("noStaffYet")}</p>`;
  } else {
    rosterHtml = (S.roster||[]).map(s=>{
      const st = STAFF[s.role];
      const condHtml = staminaOn() ? conditionMeter(s) : "";
      const restBtn = staminaOn()
        ? `<button class="mini ${s.resting?"pub":""}" onclick="toggleRest('${s.id}')">${s.resting?T("backToWork"):T("restBtn")}</button>`
        : "";
      return `<div class="roster-row ${s.resting?"resting":""}">
        <span class="roster-name">${s.resting?"💤 ":"● "}${L(st,"name")}</span>
        <span class="roster-sal">${money(st.salaryDay*7)}${T("salaryWk")}</span>
        <span class="roster-fx">${effectLabel(s.role)}</span>
        ${condHtml}
        <span class="roster-act">${restBtn}
          <button class="mini danger" onclick="fireStaff('${s.id}')">${T("fire")}</button></span>
      </div>`;
    }).join("");
  }

  const lockHint = staminaOn()
    ? `<div class="stamina-note">⚖ ${T("restNote")}</div>`
    : `<div class="stamina-lock">🔒 ${T("staminaLock")} <b>(${n}/${CONFIG.STAFF_STAMINA_UNLOCK})</b></div>`;

  el.innerHTML = `
    <div class="staff-cap-bar">
      <span class="chip ${full?"cap-full":"cap-ok"}">👥 ${n}/${cap} ${T("staffCap")}</span>
      ${lockHint}
    </div>
    <div class="hire-grid">${cards}</div>
    <h2 class="section-h">${T("rosterH")} <span class="bd-count">${n}</span></h2>
    <div class="roster-list">${rosterHtml}</div>`;
}

/* one amenity's effect line (recovery and/or fewer tired slips), localized */
function amenityFx(a){
  const parts = [];
  if(a.recover)    parts.push(`+${a.recover} ${T("fxRecover")}${T("fxPerDay")}`);
  if(a.mistakeCut) parts.push(`−${Math.round(a.mistakeCut*100)}% ${T("fxMistake")}`);
  return parts.join(" · ");
}
/* 🛋️ Welfare: buyable office perks. Card grid with icon · name · price · effect
 * and an Install button (locked if owned / unaffordable / no free slot). Shows
 * "설치 X/Y" like the desk capacity, plus a one-line "welfare → steadier staff"
 * explanation and the current aggregate bonus. Light pixel theme, CB-safe. */
function renderWelfare(){
  const el = $("#welfare-panel"); if(!el || typeof AMENITIES==="undefined") return;
  const cap = amenityCap(), owned = amenitiesOwned(), full = owned >= cap;
  const cards = AMENITIES.map(a=>{
    const have = ownsAmenity(a.id), afford = S.cash >= a.price;
    const can = !have && !full && afford;
    let why = "";
    if(!have){ if(full) why = `🔒 ${T("welfareFull")}`; else if(!afford) why = `🔒 ${T("needFor")} ${money(a.price)}`; }
    const action = have
      ? `<span class="chip cap-ok installed-chip">${T("welfareInstalled")}</span>`
      : `<button class="buy ${can?"":"disabled"}" ${can?"":"disabled"} onclick="buyAmenity('${a.id}')">${T("welfareInstall")} · ${money(a.price)}</button>`;
    return `<div class="hire-card amenity-card ${have?"installed":""}">
      <div class="hire-top"><strong><span class="am-ico">${a.icon}</span> ${L(a,"name")}</strong></div>
      <p class="hire-benefit">${L(a,"desc")}</p>
      <div class="hire-meta"><span class="hire-fx">▸ ${amenityFx(a)}</span></div>
      ${action}
      ${why?`<span class="lockmsg">${why}</span>`:""}
    </div>`;
  }).join("");
  const rec = amenityRecover(), cut = Math.round(amenityMistakeCut()*100);
  const summary = owned>0
    ? `<div class="stamina-note">⚖ ${rec>0?`+${rec} ${T("fxRecover")}${T("fxPerDay")}`:""}${(rec>0&&cut>0)?" · ":""}${cut>0?`−${cut}% ${T("fxMistake")}`:""}</div>`
    : "";
  el.innerHTML = `
    <div class="staff-cap-bar">
      <span class="chip ${full?"cap-full":"cap-ok"}">🛋️ ${owned}/${cap} ${T("welfareSlots")}</span>
    </div>
    <p class="welfare-intro">${T("welfareIntro")}</p>
    ${summary}
    <div class="hire-grid amenity-grid">${cards}</div>`;
}

function renderPortfolio(){
  const box = $("#portfolio");
  if(S.titles.length===0){ box.innerHTML = `<p class="empty">${T("empty")}</p>`; return; }
  box.innerHTML = S.titles.map(t=>{
    const p = platform(t.platformId);
    const dayRev = estDayRev(t);
    const server = serverDay(t);
    const net = dayRev - server;
    const bleed = net < 0;
    return `<div class="card title-card ${bleed?"bleeding":""}">
      <div class="card-top open-detail" role="button" tabindex="0" onclick="openDetail('${t.id}')"
           onkeydown="if(event.key==='Enter'){openDetail('${t.id}')}">
        <strong>${bleed?"⚠ ":""}${t.base.name}</strong>
        <span class="chip">${p.name} ${L(p,"tag")}</span>
      </div>
      <div class="card-row open-detail" onclick="openDetail('${t.id}')">
        ${ratingBadge(t.rating)}
        <span class="metric">▦ ${Math.round(t.players).toLocaleString()} <small>${T("players")}</small></span>
        <span class="metric ${net>=0?"good":"badnum"}">${net>=0?"▲":"▼"} ${money(Math.abs(net))}<small>${T("perday")} ${T("netwk")}</small></span>
      </div>
      <div class="card-row small lc-row">${stageBadge(t)}${onSale(t)?`<span class="sale-tag">🏷️ ${T("onSale")}</span>`:""}${rivalBuriedBadge(t)}</div>
      <div class="card-row small">
        <span>${t.paid>0?("$"+t.paid):T("free")}</span>
        <span>${bleed?("⚠ "+T("bleeding")):(T("total")+": "+money(t.totalEarned))}</span>
      </div>
      <div class="card-row" style="margin-top:4px">
        <button class="buy" onclick="promoteTitle('${t.id}')">${T("pushMore")} ${money(CONFIG.PROMO_UNIT)}</button>
        <button class="mini open-detail" onclick="openDetail('${t.id}')">${tr("Details","자세히")} ▸</button>
      </div>
      ${lifecycleActionsHtml(t, updateCost(t), true)}
    </div>`;
  }).join("");
}

function estDayRev(t){ // non-mutating preview of ~current daily revenue
  return dailyRevenue(titleSpec(t)).rev;
}

function renderVault(){
  const box = $("#vault");
  if(S.vault.length===0){ box.innerHTML = `<div class="empty-state"><span class="es-ico">🗃️</span><span class="es-line">${tr("Buy a game in the market, then publish it from here.","마켓에서 게임을 사면 여기서 출시할 수 있어.")}</span></div>`; return; }
  box.innerHTML = S.vault.map(g=>`
    <div class="card vault-card">
      <div class="card-top"><strong>${g.name}</strong><span class="chip">${genreName(g.genre)}</span></div>
      ${genreTrendTag(g.genre)?`<div class="card-row small">${genreTrendTag(g.genre)}</div>`:""}
      ${axesHtml(g,true)}
      ${traitChips(g,true)}
      <div class="card-row small">
        <button class="mini pub" onclick="openPublish('${g.id}')">${T("publishBtn")}</button></div>
    </div>`).join("");
}

function renderMarket(){
  renderTrendPanel();
  const box = $("#market");
  box.innerHTML = S.market.map(g=>{
    const afford = S.cash>=g.price;
    const safe = !!g.safePick;
    const trendTag = genreTrendTag(g.genre);
    const contested = !!g.contested;
    return `<div class="card market-card ${safe?"safe-pick":""} ${contested?"contested":""}">
      ${safe?`<div class="safe-ribbon">★ ${T("safePick")}</div>`:""}
      ${contested?`<div class="contest-ribbon" title="${T("rivalContestHint")}">${T("rivalContested")}</div>`:""}
      <div class="mk-main">
        <div class="card-top"><strong>${g.name}</strong></div>
        <div class="card-row small mk-chips"><span class="chip">${genreName(g.genre)}</span>${trendTag||""}</div>
        ${contested?`<div class="card-row small"><span class="contest-note">${T("rivalContestHint")}</span></div>`:""}
        <div class="card-row small">
          <span>${T("est")}: ${qualityBar(g.estLo,g.estHi)}${roleUnits("appraiser")>0?' <span class="appr-tag" title="Appraiser: tighter estimate">🔍</span>':""}</span>
        </div>
        ${axesHtml(g,false)}
        ${traitChips(g,false)}
        ${safe?`<p class="flavor">${T("safeHint")}</p>`:""}
      </div>
      <div class="card-row mk-foot">
        <span class="metric">${T("price")}: <strong>${money(g.price)}</strong></span>
        <button ${safe?'id="safe-buy" ':""}class="buy ${afford?"":"disabled"}" ${afford?"":"disabled"} onclick="buyGame('${g.id}')">${T("buy")}</button>
      </div>
    </div>`;
  }).join("");
}

function renderLog(){
  $("#log").innerHTML = S.log.map(l=>
    `<div class="log-line k-${l.kind}"><span class="d">D${l.day}</span> ${l.msg}${l.dup>1?` <span class="log-dup">×${l.dup}</span>`:""}</div>`).join("");
}

/* ---------- pixel stat chart (retro game-feel; cheap canvas, no library) ----
 * Single-series blocky bars with a stepped light cap + dark base and a dashed
 * pixel grid, so it reads without relying on colour (color-blind safe). */
function drawPixelChart(canvas, data){
  if(!canvas || typeof canvas.getContext !== "function") return;
  if(typeof canvas.width !== "number" || typeof canvas.height !== "number") return; // headless/no-canvas
  const ctx = canvas.getContext("2d"); if(!ctx || typeof ctx.fillRect !== "function") return;
  const W = canvas.width|0, H = canvas.height|0;
  if(!W || !H) return;
  ctx.clearRect(0,0,W,H);
  ctx.fillStyle = "#f2e7ce"; ctx.fillRect(0,0,W,H);   // light cream chart field
  const pad = 4, baseY = H-pad, plotH = H-pad*2, plotW = W-pad*2;
  // dashed horizontal pixel grid (quarter lines)
  ctx.fillStyle = "rgba(124,90,54,.35)";
  for(let g=1; g<=3; g++){
    const y = Math.round(pad + plotH*g/4);
    for(let x=pad; x<W-pad; x+=4) ctx.fillRect(x,y,2,1);
  }
  const d = data || [];
  if(d.length){
    const max = Math.max(1, ...d), n = d.length;
    const bw = Math.max(3, Math.floor(plotW/n)), gap = bw>6?1:0;
    for(let i=0;i<n;i++){
      const h = Math.max(1, Math.round((Math.max(0,d[i])/max)*(plotH-2)));
      const x = pad + i*bw, y = baseY - h, w = bw-gap;
      ctx.fillStyle = "#c0650c"; ctx.fillRect(x, y, w, h);          // bar body (burnt-orange, reads on cream)
      ctx.fillStyle = "#e8a23c"; ctx.fillRect(x, y, w, 2);         // stepped light cap
      ctx.fillStyle = "#7a3f06"; ctx.fillRect(x, baseY-1, w, 1);   // dark base
    }
  }
  ctx.fillStyle = "#7c5a36"; ctx.fillRect(pad, baseY, plotW, 1);   // axis baseline
}

/* dashboard: net-worth-over-time pixel chart */
function renderTrend(){
  const h = $("#trend-h");       if(h) h.textContent = T("trendH");
  const lbl = $("#trend-label"); if(lbl) lbl.textContent = T("net");
  const x1 = $("#trend-x1");     if(x1) x1.textContent = T("chNow");
  const cv = $("#trend-chart");  if(!cv) return;
  const data = (S.netHist || []);
  const pk = $("#trend-peak");
  if(pk) pk.textContent = data.length ? `${T("chPeak")} ${money(Math.max(...data))}` : "";
  const x0 = $("#trend-x0");
  if(x0) x0.textContent = data.length ? (lang==="ko" ? `${data.length}일 전` : `−${data.length}d`) : "";
  drawPixelChart(cv, data);
}

/* ---------- "지금 할 일" hint banner: always names the single best next move --- */
function hintNow(){
  if(S.gameOver) return null;
  if(isSoftlocked())                                    return {key:"hintLoan", act:"loan"};
  if(S.debt > 2500 && S.cash < CONFIG.LOAN_BUFFER)      return {key:"hintDebt", act:"loan"};
  const bleeder = S.titles.find(t => (estDayRev(t)-serverDay(t)) < 0);
  if(bleeder && S.cash < 200)                           return {key:"hintBleed"};
  if(S.vault.length)                                    return {key:"hintPublish"};
  if(S.titles.length===0)                               return {key:"hintBuy", act:"market"};
  return {key:"hintNext"};
}
function renderHint(){
  const el = $("#hint-banner"); if(!el) return;
  const h = hintNow();
  if(!h){ el.style.display="none"; return; }
  el.style.display="";
  el.className = "hint-banner" + (h.act==="loan" ? " urgent" : "");
  el.innerHTML = `<span class="hint-k">${T("hintH")}</span> <span class="hint-msg">${T(h.key)}</span>`;
  el.onclick = h.act==="loan" ? openLoan : (h.act==="market" ? ()=>openPC("market") : null);
  el.style.cursor = h.act ? "pointer" : "default";
}

/* ---------- first-run coach: a cheap pulse + one-line bubble that advances --- */
let currentTab = "overview";
/* Coach now steers through the DESK COMPUTER: open the PC (monitor / 💻), then
 * the right internet tab. When the PC is shut it points at the 💻 button. */
const COACH_STEPS = [
  { msg:"coach0", target:()=> !pcOpen ? "#pc-btn" : (pcTab==="market"   ? "#safe-buy"             : '.pc-tab[data-tab="market"]') },
  { msg:"coach1", target:()=> !pcOpen ? "#pc-btn" : (pcTab==="mytitles" ? ".vault-card .pub"      : '.pc-tab[data-tab="mytitles"]') },
  { msg:"coach2", target:()=> "#launch-btn" },
  { msg:"coach3", target:()=> "#next-btn" },
  { msg:"coach4", target:()=> !pcOpen ? "#pc-btn" : (pcTab==="overview" ? "#pc-overview"          : '.pc-tab[data-tab="overview"]') }
];
function renderCoach(){
  const bubble = $("#coach"); if(!bubble) return;
  $$(".coach-pulse").forEach(e=>e.classList.remove("coach-pulse"));
  if(!S.coach || S.coach.done || S.coach.step>=COACH_STEPS.length){ bubble.style.display="none"; return; }
  const step = COACH_STEPS[S.coach.step];
  const last = S.coach.step===COACH_STEPS.length-1;
  bubble.style.display="";
  bubble.innerHTML = `<span class="coach-step">${S.coach.step+1}/${COACH_STEPS.length}</span>
    <span class="coach-msg">${T(step.msg)}</span>
    <span class="coach-btns">
      ${last?`<button class="mini pub" onclick="coachFinish()">${T("coachDone")}</button>`
            :`<button class="mini" onclick="coachSkip()">${T("coachSkip")}</button>`}</span>`;
  const sel = step.target();
  const tgt = sel && document.querySelector(sel);
  if(tgt && tgt.classList) tgt.classList.add("coach-pulse");
}
function coachSkip(){ if(S.coach){ S.coach.done=true; } renderCoach(); save(); }
function coachFinish(){ if(S.coach){ S.coach.done=true; } renderCoach(); save(); }

/* ---------- publish modal ---------- */
function openPublish(gid){
  const g = S.vault.find(x=>x.id===gid); if(!g) return;
  coachAdvance(1);
  const disc = repFeeDiscount();
  const qGuess = (g.estLo + g.estHi)/2;          // quality guess for the price hint (no trueQ leak)
  const platOpts = PLATFORMS.map(p=>{
    const locked = !platformUnlocked(p);
    const effFee = Math.round(feeFor(p)*100), baseFee = Math.round(p.fee*100);
    const feeTxt = (disc>0 && effFee<baseFee) ? `${effFee}% <s>${baseFee}%</s>` : `${baseFee}%`;
    const lockTxt = p.unlockRep>0
      ? `${T("locked")} ${money(p.unlockNet)} ${T("or")} ${T("rep")} ${p.unlockRep}`
      : `${T("locked")} ${money(p.unlockNet)}`;
    const sweet = Math.round(optimalPaid(qGuess, g.genre, p));
    return `<label class="plat ${locked?"locked":""}">
      <input type="radio" name="plat" value="${p.id}" ${locked?"disabled":""}>
      <span class="plat-name">${p.name} ${L(p,"tag")} ${fitBadge(p.id, g.genre)}</span>
      <span class="plat-meta">${T("reach")} ${p.reach}× · ${T("fee")} ${feeTxt} · ${T("priceHintL")} $${sweet}</span>
      <span class="plat-vibe">${L(p,"vibe")}</span>
      ${locked?`<span class="lockmsg">🔒 ${lockTxt}</span>`:""}
    </label>`;
  }).join("");
  const trendTag = genreTrendTag(g.genre);
  $("#modal").innerHTML = `
    <div class="modal-card">
      <h2>${T("publish")}: ${g.name}</h2>
      <div class="band small"><span class="chip">${genreName(g.genre)}</span> ${qualityBar(g.estLo,g.estHi)} ${trendTag}</div>
      ${traitChips(g,true)}
      <p class="flavor" style="margin:6px 0 0">${T("priceHintSub")} · ${T("trendWhy")}</p>
      <h3>${T("pickPlat")}</h3>
      <div class="plats">${platOpts}</div>
      <h3>${T("priceModel")}</h3>
      <div class="price-row">
        <label><input type="radio" name="pm" value="free" checked> ${T("free")}</label>
        <label><input type="radio" name="pm" value="paid"> ${T("paid")}
          <input type="number" id="paid-amt" value="4" min="1" max="40" style="width:60px"></label>
      </div>
      <h3>${T("promo")} <span id="promo-n">1</span> (${money(CONFIG.PROMO_UNIT)} ${tr("each","개당")})</h3>
      <input type="range" id="promo-slider" min="0" max="8" value="1" oninput="updateLaunchBtn()">
      <div class="modal-actions">
        <button id="launch-btn" class="buy" onclick="confirmPublish('${g.id}')">${T("go")}</button>
        <button class="ghost" onclick="closeModal()">${T("cancel")}</button>
      </div>
    </div>`;
  // default select first unlocked platform
  const firstFree = $$('input[name=plat]').find(i=>!i.disabled);
  if(firstFree) firstFree.checked = true;
  $("#modal").classList.add("show");
  updateLaunchBtn();
  renderCoach();   // step ③ highlights the Launch button inside this modal
}

/* Keep the Launch button honest: as the promo slider moves, show the cost and,
 * if you can't cover it, say exactly how much you need (never a dead button). */
function updateLaunchBtn(){
  const nEl = $("#promo-n"), slider = $("#promo-slider"), btn = $("#launch-btn");
  if(!slider || !btn) return;
  const n = Number(slider.value)||0;
  const cost = n*CONFIG.PROMO_UNIT;
  if(nEl) nEl.textContent = n;
  const afford = S.cash >= cost;
  if(btn.classList) btn.classList.toggle("disabled", !afford);
  btn.textContent = afford
    ? (cost>0 ? `${T("go")} (${money(cost)})` : `${T("go")} (${T("free")})`)
    : `${T("launchNeed")} ${money(cost)}`;
}
function confirmPublish(gid){
  const plat = $$('input[name=plat]').find(i=>i.checked);
  if(!plat){ return; }
  const pm = $$('input[name=pm]').find(i=>i.checked).value;
  const paid = pm==="paid" ? clamp(Number($("#paid-amt").value)||1,1,40) : 0;
  const promo = Number($("#promo-slider").value)||0;
  publishTitle(gid, plat.value, paid, promo);
}

/* ---------- a single title's own PAGE (lives in the My Titles tab) ----------
 * Shows that game's OWN pixel chart (player history) plus its promote / update /
 * shut-down controls. Rendered inline by renderMyTitles(). */
/* the "수명 늘리기 / extend its life" action group on a title's page: update,
 * sale, port, sequel — each with its cost and a one-line consequence hint. Buttons
 * lock (but stay readable) when unaffordable / unavailable, never a dead click. */
function lifecycleActionsHtml(t, upCost, compact){
  const btn = (can, onclick, label, hint) =>
    `<button class="lc-act ${can?"":"disabled"}" ${can?"":"disabled"} onclick="event.stopPropagation();${can?onclick:""}">
       <span class="lc-act-l">${label}</span><span class="lc-act-h">${hint}</span></button>`;
  const canUpdate = S.cash >= upCost;
  const saleAvail = t.paid>0 && !onSale(t) && (S.day-(t.lastSaleDay||-99) >= CONFIG.SALE_COOLDOWN);
  const ports = portPlatforms(t), portC = portCost(t);
  const canPort = ports.length>0 && S.titles.length < office().capacity && S.cash >= portC;
  const seqC = sequelCost(t), canSeq = S.cash >= seqC;
  return `<div class="lc-extend">
    <div class="lc-extend-h">⚙ ${T("lcExtendH")} <small>${T("lcDiminish")}</small></div>
    <div class="lc-acts">
      ${btn(canUpdate, `updateTitle('${t.id}')`, `🔧 ${T("update")} · ${money(upCost)}`,
            canUpdate ? tr("rewind the curve + rating","수명·평점 되돌림") : `🔒 ${T("needFor")} ${money(upCost)}`)}
      ${btn(saleAvail, `saleTitle('${t.id}')`, `🏷️ ${T("saleBtn")}`,
            t.paid<=0 ? tr("paid titles only","유료 작품만") : onSale(t) ? T("saleActive") : (S.day-(t.lastSaleDay||-99) < CONFIG.SALE_COOLDOWN ? T("saleCooldown") : T("saleHintA")))}
      ${btn(canPort, `openPortModal('${t.id}')`, `🔀 ${T("portBtn")} · ${money(portC)}`,
            ports.length===0 ? T("portNoStore") : (S.titles.length>=office().capacity ? T("capFull") : canPort ? T("portHintA") : `🔒 ${T("needFor")} ${money(portC)}`))}
      ${btn(canSeq, `sequelTitle('${t.id}')`, `🎬 ${T("sequelBtn")} · ${money(seqC)}`,
            canSeq ? T("sequelHintA") : `🔒 ${T("needFor")} ${money(seqC)}`)}
    </div>
  </div>`;
}

function titleDetailHtml(t){
  const p = platform(t.platformId);
  const revWk = estDayRev(t)*7, servWk = serverDay(t)*7, netWk = revWk - servWk;
  const bleed = netWk < 0;
  const upCost = updateCost(t);
  const hist = (t.hist || []);
  const chartHtml = `<div class="detail-chart"><div class="pixchart-wrap">
      <div class="pixchart-head"><span>▦ ${T("chPlayers")}</span>
        <span class="pk-peak">${hist.length?`${T("chPeak")} ${Math.round(Math.max(...hist)).toLocaleString()}`:""}</span></div>
      ${hist.length
        ? `<canvas id="detail-chart" class="pixchart" width="240" height="84"></canvas>
           <div class="pixchart-axis"><span>${lang==="ko"?`${hist.length}일 전`:`−${hist.length}d`}</span><span>${T("chNow")}</span></div>`
        : `<div class="pixchart-empty">${T("chNoData")}</div>`}
    </div></div>`;
  return `
    <div class="title-page">
      <button class="mini back-btn" onclick="backToTitles()">${T("back")}</button>
      <h2 class="title-page-h">${t.base.name}</h2>
      <div class="title-page-chips">
        <span class="chip">${p.name} ${L(p,"tag")}</span> <span class="chip">${genreName(t.base.genre)}</span>
        ${fitBadge(t.platformId, t.base.genre)} ${genreTrendTag(t.base.genre)}
        ${stageBadge(t)} ${onSale(t)?`<span class="sale-tag">🏷️ ${T("onSale")}</span>`:""} ${rivalBuriedBadge(t)}
        <span class="chip ${bleed?"cap-full":"cap-ok"}">${bleed?("⚠ "+T("bleeding")):("✔ "+T("healthy"))}</span>
      </div>
      ${traitChips(t.base,true)}
      <div class="detail-grid">
        <div class="dg"><span>${T("rating")}</span>${ratingBadge(t.rating)}</div>
        <div class="dg"><span>${T("players")}</span><strong>${Math.round(t.players).toLocaleString()}</strong></div>
        <div class="dg"><span>${T("revwk")} ${T("perwk")}</span><strong class="good">${money(revWk)}</strong></div>
        <div class="dg"><span>${T("server")} ${T("perwk")}</span><strong class="badnum">−${money(servWk)}</strong></div>
        <div class="dg wide"><span>${T("netwk")} ${T("perwk")}</span><strong class="${netWk>=0?"good":"badnum"}">${netWk>=0?"+":"−"}${money(Math.abs(netWk))}</strong></div>
        <div class="dg"><span>${T("model")}</span><strong>${t.paid>0?("$"+t.paid):T("free")}</strong></div>
        <div class="dg"><span>${T("fee")}</span><strong>${Math.round(feeFor(p)*100)}%${repFeeDiscount()>0?` <s style="color:var(--dim)">${Math.round(p.fee*100)}%</s>`:""}</strong></div>
        <div class="dg"><span>${T("days")}</span><strong>${t.daysLive}</strong></div>
        <div class="dg"><span>${T("total")}</span><strong>${money(t.totalEarned)}</strong></div>
      </div>
      <p class="flavor">${bleed?tr("This one is eating more in servers than it earns. Patch it... or pull the plug.","얘는 버는 것보다 서버비가 더 나가. 패치하든가... 아니면 손절해."):L(p,"vibe")}</p>
      ${chartHtml}
      ${lifecycleActionsHtml(t, upCost)}
      <div class="modal-actions">
        <button class="buy" onclick="promoteTitle('${t.id}')">${T("pushMore")} ${money(CONFIG.PROMO_UNIT)}</button>
        <button class="danger" onclick="shutdownTitle('${t.id}')">${T("shutdown")}</button>
      </div>
    </div>`;
}
/* kept for compatibility — opens the title's page in the PC */
function openDetail(tid){ openTitlePage(tid); }
function closeModal(){ $("#modal").classList.remove("show"); $("#modal").innerHTML=""; }

/* ---------- auto / lang / reset ---------- */
function toggleAuto(){
  if(autoTimer){ clearInterval(autoTimer); autoTimer=null; $("#auto-btn").classList.remove("active"); }
  else { autoTimer=setInterval(nextDay,1200); $("#auto-btn").classList.add("active"); }
}
function toggleLang(){ lang = lang==="en"?"ko":"en"; $("#lang-btn").textContent = lang==="en"?"한국어":"EN"; renderAll(); save(); }
function resetGame(){ if(!confirm(T("confirmReset"))) return; localStorage.removeItem(SAVE_KEY); PLATFORMS.forEach(p=>p._announced=false); boot(true); }

/* ---------- bankruptcy ---------- */
function triggerBankruptcy(){
  S.gameOver = true;
  if(autoTimer){ clearInterval(autoTimer); autoTimer=null; }
  pushLog(tr(`BANKRUPT on day ${S.day} with ${money(S.cash)}. The bank foreclosed. Game over.`,
             `${S.day}일차, ${money(S.cash)} 로 파산. 은행이 압류. 게임 오버.`),"bad");
  if(typeof isoReact==="function") isoReact("sad","😵");
  save();
  renderAll();
  renderBankruptcy();
}
function renderBankruptcy(){
  if(!S.gameOver) return;
  const body = T("bankruptBody").replace("{X}", money(CONFIG.DEBT_LIMIT));
  $("#modal").innerHTML = `
    <div class="modal-card bankrupt">
      <h2>💀 ${T("bankruptH")}</h2>
      <p class="flavor" style="font-size:14px;font-style:normal">${body}</p>
      <div class="detail-grid">
        <div class="dg"><span>${T("day")}</span><strong>${S.day}</strong></div>
        <div class="dg"><span>${T("cash")}</span><strong class="badnum">${money(S.cash)}</strong></div>
        <div class="dg"><span>${T("rep")}</span><strong>${S.rep}</strong></div>
        <div class="dg"><span>${T("total")}</span><strong>${money(S.totalEarned)}</strong></div>
      </div>
      <div class="modal-actions">
        <button class="buy" onclick="localStorage.removeItem(SAVE_KEY);PLATFORMS.forEach(p=>p._announced=false);boot(true);">${T("restart")}</button>
      </div>
    </div>`;
  $("#modal").classList.add("show");
}

/* ---------- annual awards ceremony ---------- */
function openAwardsModal(yi){
  const modal = $("#modal"); if(!modal) return;
  const rec = (S.awardLog||[])[0] || {};
  const row = (label, name, sub) => `<div class="award-row">
      <span class="award-k">${label}</span>
      <strong class="award-v">${name || T("awardNone")}</strong>
      ${name && sub ? `<span class="award-sub">${sub}</span>` : ""}</div>`;
  modal.innerHTML = `<div class="modal-card award-card">
    <div class="decision-tag">🏆 ${T("awardYear")} ${yi}</div>
    <h2>${T("awardsH")}</h2>
    ${row(T("awardBestSeller"), rec.bestSeller, rec.bestSeller?`${money(rec.bestRev)} ${tr("this year","올해")} · +${money(CONFIG.AWARD_CASH)} +${CONFIG.AWARD_REP}★`:"")}
    ${row(T("awardTopRated"), rec.topRated, rec.topRated?`${ratingBadge(rec.topRating)} · +${CONFIG.AWARD_REP}★`:"")}
    <div class="award-tally">${T("trophiesL")}: <strong>🏆 ${S.awards}</strong> / ${CONFIG.GOAL_AWARDS}</div>
    <div class="modal-actions"><button class="buy" onclick="closeModal()">${T("awardClose")}</button></div>
  </div>`;
  if(modal.classList) modal.classList.add("show");
  sfx("award");
}

/* ---------- victory / ending + prestige ---------- */
function goalLabel(id){ return id==="valuation"?T("goalValuation"):id==="awards"?T("goalAwards"):T("goalDominate"); }
function openEndingModal(){
  const modal = $("#modal"); if(!modal) return;
  const via = goalLabel(S.wonVia);
  // lifetime gross: the honest headline is S.totalEarned, but fall back to the
  // sum of each title's own lifetime gross so it never shows a misleading $0.
  const lifetime = Math.max(S.totalEarned||0,
    (S.titles||[]).reduce((a,t)=>a+(t.totalEarned||0),0));
  const confetti = Array.from({length:18}).map((_,i)=>{
    const l = (i*5.5+4)%100, d = (i%6)*0.12, c = ["#b5650a","#1f66b5","#2a7d38","#e8a23c","#c23520"][i%5];
    return `<span class="confetti" style="left:${l}%;background:${c};animation-delay:${d}s"></span>`;
  }).join("");
  modal.innerHTML = `<div class="modal-card ending-card">
    <div class="confetti-layer">${confetti}</div>
    <div class="ending-hero">
      <span class="trophy-pix" aria-hidden="true"></span>
      <h2>${T("winH")}</h2>
    </div>
    <p class="flavor" style="font-size:14px;font-style:normal;text-align:center">${T("endingBody")}</p>
    <div class="ending-net">
      <span class="en-k">${T("net")}</span>
      <strong class="en-v">${money(netWorth())}</strong>
    </div>
    <div class="detail-grid">
      <div class="dg wide"><span>${T("endingVia")}</span><strong class="good">${via}</strong></div>
      <div class="dg"><span>${T("day")}</span><strong>${S.day}</strong></div>
      <div class="dg"><span>${T("rep")}</span><strong>★ ${S.rep}</strong></div>
      <div class="dg"><span>${T("trophiesL")}</span><strong>🏆 ${S.awards}</strong></div>
      <div class="dg"><span>${T("prestigeLvl")}</span><strong>↻ ${S.prestige||0}</strong></div>
      <div class="dg wide"><span>${T("total")}</span><strong>${money(lifetime)}</strong></div>
    </div>
    <p class="flavor" style="font-style:normal;margin-top:4px">${T("prestigeInfo")}</p>
    <div class="modal-actions">
      <button class="buy" onclick="grantPrestige()">${T("prestigeBtn")}</button>
      <button class="ghost" onclick="closeModal()">${T("keepPlaying")}</button>
    </div>
  </div>`;
  if(modal.classList) modal.classList.add("show");
  sfx("win");
}
/* bank a prestige level (persists across runs), wipe the save, start fresh */
function grantPrestige(){
  const m = readMeta(); m.prestige = (m.prestige||0) + 1; writeMeta(m);
  localStorage.removeItem(SAVE_KEY);
  PLATFORMS.forEach(p=>p._announced=false);
  boot(true);
}

/* ---------- boot ---------- */
function boot(force){
  if(force || !load()){
    // fresh player: default UI language to the browser locale (KO if Korean),
    // otherwise English. The toggle still flips it freely afterwards.
    if(typeof navigator!=="undefined" && navigator.language && /^ko\b|^ko-/i.test(navigator.language)){
      lang = "ko";
    }
    S = freshState();
    ensureTrends();            // set week-1 genre trends before anything reads them
    restockMarket(true);       // guarantee the flagged "safe first pick"
    pushLog(tr(`Welcome, mogul. You have ${money(CONFIG.START_CASH)} and a great eye for underrated games. Follow the coach — buy the SAFE FIRST PICK.`,
               `어서 와, 사장님. 수중엔 ${money(CONFIG.START_CASH)}, 숨은 명작 보는 눈 하나는 끝내줌. 코치 따라 '추천 첫 작품'부터 사와.`),"good");
  } else {
    // PROCEDURAL MATCHMAKING migration (new): old saves hold fixed-pool listings
    // with only {trueQ, genre, hypeTag} and no trends. Backfill every game object
    // we must keep (vault + live titles) with quality axes + traits so the new
    // economy reads them; the throwaway market is simply regenerated fresh.
    if(!S.trends){ S.trends = null; }          // ensureTrends() below sets it for the current week
    (S.vault||[]).forEach(g=>{ backfillGame(g); if(!g.axisEst) finalizeEstimates(g); });
    (S.titles||[]).forEach(t=>{ if(t.base) backfillGame(t.base); });
    ensureTrends();
    if(!S.market || S.market.length===0 || !S.market[0] || !S.market[0].axes) restockMarket();
    if(S.debtDays==null) S.debtDays = 0;       // migrate older saves
    if(S.gameOver==null) S.gameOver = false;
    if(S.debt==null) S.debt = 0;               // loans (new): older saves owe nothing
    if(S.loansTaken==null) S.loansTaken = 0;
    if(S.lastDecisionDay==null) S.lastDecisionDay = 0;   // decisions (new)
    S.pendingDecision = null;   // never resume a half-open pop-up — just let decisions continue
    if(!S.coach) S.coach = { step:0, done:true };  // don't surprise returning players with the coach
    if(!S.netHist) S.netHist = [];             // chart history (cosmetic)
    if(!S.eventCooldowns || typeof S.eventCooldowns!=="object") S.eventCooldowns = {};  // event cooldown map (new)
    // STAFF (new): migrate old boolean staff {marketer,appraiser} → a roster
    if(!Array.isArray(S.roster)){
      S.roster = [];
      if(S.staff){
        if(S.staff.marketer)  S.roster.push(mkStaff("marketer"));
        if(S.staff.appraiser) S.roster.push(mkStaff("appraiser"));
      }
    }
    delete S.staff;
    if(!Array.isArray(S.amenities)) S.amenities = [];   // welfare amenities (new): old saves own none
    if(S.staminaUnlocked==null) S.staminaUnlocked = (S.roster.length >= CONFIG.STAFF_STAMINA_UNLOCK);
    // LIFECYCLE / RIVALS / GOALS (new): backfill every field so old saves load and
    // the new systems read sane defaults. Live titles get lifecycle fields keyed
    // off their current age; year-markers start at their current lifetime earnings.
    (S.titles||[]).forEach(t=>{
      if(t.lcRevive==null) t.lcRevive = 0;
      if(t.lcBoost==null)  t.lcBoost = 0;
      if(t.updates==null)  t.updates = 0;
      if(t.saleDays==null) t.saleDays = 0;
      if(t.lastSaleDay==null) t.lastSaleDay = -99;
      if(t.wasHit==null)   t.wasHit = false;
      if(t.yearMark==null) t.yearMark = t.totalEarned||0;
    });
    if(!Array.isArray(S.rivals)) S.rivals = RIVALS.map(r=>({ id:r.id, titles:0, signings:0 }));
    if(S.rivalPressure===undefined) S.rivalPressure = null;
    if(S.rivalEye===undefined) S.rivalEye = null;
    if(S.awards==null) S.awards = 0;
    if(!Array.isArray(S.awardLog)) S.awardLog = [];
    if(!S.genreHits || typeof S.genreHits!=="object") S.genreHits = {};
    if(S.lastAwardYear==null) S.lastAwardYear = yearIndex(S.day||1);  // don't retro-fire past years
    if(S.won==null) S.won = false;
    if(S.wonVia===undefined) S.wonVia = null;
    if(S.prestige==null) S.prestige = prestigeLevel();
    // re-announce already-unlocked platforms silently
    PLATFORMS.forEach(p=>{ if(p.unlockNet>0 && platformUnlocked(p)) p._announced=true; });
  }
  setTxt("#lang-btn", lang==="en"?"한국어":"EN");
  pcTab = "overview"; myTitlesView = "list"; currentTab = "overview";
  renderAll();
  if(S.gameOver) renderBankruptcy();
}
window.addEventListener("DOMContentLoaded", ()=>boot(false));
