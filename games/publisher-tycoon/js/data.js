/* ============================================================================
 * data.js — Publisher Tycoon game data
 * ----------------------------------------------------------------------------
 * ALL tunable content lives here so the prototype is easy to expand.
 * Everything is ORIGINAL PARODY. No real company / game / platform names.
 *
 * How to add content:
 *   - A buyable game  -> push to GAME_POOL (name, genre, price, trueQ, hypeTag)
 *   - A platform      -> add to PLATFORMS (reach, fee, unlockNet, strictness)
 *   - A random event  -> add to EVENTS (weight + effect fn)
 *   - A UI string     -> add a key to I18N.en / I18N.ko
 * ==========================================================================*/

/* ---- Economy constants (first ~10 min curve is tuned around these) ------- */
const CONFIG = {
  START_CASH: 800,          // enough slack for a naive first-timer to make 1-2 mistakes
  BASE_IMPRESSIONS: 900,    // daily eyeballs for a reach=1.0 platform (readable scale)
  AD_RPM: 11.0,             // $ per 1000 free-player sessions — tuned so a GOOD
                            // free title clears its server bill, junk still bleeds
  PAID_CONV_BASE: 0.028,    // base fraction of reached players who buy a paid game
  PAID_CONV_MULT: 0.30,     // scales paid sales — tuned so paid rewards quality but a
                            // premium hit still takes days to pay back (not instant)
  REFUND_MAX: 0.35,         // worst-case refund rate on a terrible paid title
  PROMO_UNIT: 100,          // $ per "1 push" of marketing
  PROMO_BOOST: 2.2,         // reach multiplier at full promo — a CLEAR upside over organic
  PROMO_DECAY: 0.86,        // promo strength *= this each day (sticks longer = worth buying)
  ORGANIC_EASE: 0.20,       // how fast an un-promoted title eases to its organic ceiling
  ORGANIC_BASE: 0.50,       // organic hype ceiling floor...
  ORGANIC_Q: 0.80,          // ...plus this * (quality/100). Good games grow slowly on their own,
                            // junk barely moves — so NO-promo is viable-but-slow, promo has teeth.
  HYPE_MAX: 2.4,            // hype ceiling — promo/viral push here (organic settles ~1.1)
  PROMO_MAX: 2.6,           // paid-reach multiplier ceiling — bounded so promo is strong, not absurd
  RATING_INERTIA: 0.85,     // how slowly a title's shown rating chases reality
  SPIRAL_FLOOR: 0.45,       // reach penalty floor when rating is awful
  MARKET_SIZE: 6,           // games shown in the discovery marketplace at once
  MARKET_REFRESH_DAYS: 2,   // marketplace restocks every N days

  /* ---- ONGOING COSTS (the "keep feeding it vs cut it loose" tension) ---- */
  SERVER_BASE: 3,           // $/day just to keep a title's servers lit
  SERVER_PER_K: 4,          // + $/day for every 1,000 active players (scales)
  UPDATE_COST_BASE: 70,     // base $ to ship an update (+ a slice of game price)
  UPDATE_RATING: 11,        // rating points an update injects (toward its cap)
  UPDATE_HYPE: 0.6,         // hype/retention bump an update gives

  /* ---- FIRST HIT: the early "it blew up!" beat (tier-scaled, reachable) ---- *
   * A title counts as a hit if EITHER it reviews well AND draws a real crowd,
   * OR it simply earns back a big multiple of what you paid (a cheap sleeper
   * that quietly prints money also "blows up"). Tuned so a sensible early
   * strategy hits it ~50-70% of runs — not guaranteed, not impossible. */
  HIT_RATING: 75,           // review score that reads as "a real success"
  HIT_PLAYERS: 11200,       // crowd size that reads as "it blew up" (needs real promo+luck)
  HIT_PAYBACK: 33,          // OR: lifetime revenue >= price * this -> also a hit

  /* ---- DEBT / BANKRUPTCY (losing has teeth) ---- *
   * Cash is NO LONGER clamped at 0 — you can bleed into the red. If you sit
   * at/below DEBT_LIMIT for DEBT_GRACE straight days, the bank forecloses. */
  DEBT_LIMIT: -300,         // cash at or below this = insolvent
  DEBT_GRACE: 3,            // days you may stay insolvent before GAME OVER
  BANKRUPTCY_MIN_DAY: 10,   // NEVER foreclose before this day — first week is a safe sandbox
  GRACE_DAYS: 5,            // Bedroom tier: rent is HALVED for the first few days

  /* ---- LOANS (a lifeline, not free money) ---- *
   * Borrow cash now; you owe it back with daily interest. Interest is drawn
   * from cash every day (a real drag), and when you're comfortably in the
   * black a slice of income auto-repays the principal. Too much debt + no
   * income still bleeds you to bankruptcy. Tiers gated by assets/rep. */
  LOAN_RATE: 0.015,         // daily interest on the outstanding balance (~1.5%/day)
  LOAN_BUFFER: 180,         // keep at least this much cash before auto-repaying principal
  LOAN_AUTOREPAY: 0.25,     // fraction of cash above the buffer that auto-repays each day
  LOAN_DEBT_CAP: 8000,      // you can't keep borrowing past this total owed

  /* ---- REPUTATION effects (rep finally matters) ---- *
   * Rep shaves the store's cut (publishers get better deals) and opens the
   * bigger stores sooner. Gains from hits/clean titles, losses from
   * refunds/review-bombs/flops. */
  REP_FEE_STEP: 0.004,      // store-cut discount per rep point
  REP_FEE_MAX: 0.12,        // max store-cut discount from rep (12 points worth)

  /* ---- STAFF: condition / rest (체력·휴식) — GATED, unlocks at scale -------- *
   * Early game stays simple: hiring is just role + salary + effect, everyone is
   * always at 100% condition. Once the team passes STAMINA_UNLOCK people, the
   * condition+rest layer switches on: working drains condition, resting refills
   * it (but gives no effect that day), and an exhausted worker's effect weakens
   * and risks a small mistake. This needs the big office (Tower, cap 12), so the
   * depth only ever shows up once you've actually scaled. Kept gentle. */
  STAFF_STAMINA_UNLOCK: 9,  // team size at which condition/rest management turns on
  STAMINA_DRAIN: 14,        // condition lost per working day (≈7 days fresh→tired)
  STAMINA_REST: 34,         // condition regained per day of rest (≈3 rest days to full)
  STAMINA_LOW: 35,          // below this: effect weakens + mistake risk appears
  STAMINA_MIN_EFF: 0.4,     // a fully-drained worker still gives 40% of their effect
  STAMINA_MISTAKE: 0.05,    // max per-exhausted-worker chance/day of a small mistake

  /* ---- DECISION EVENTS (occasional pop-ups with 2-3 choices that matter) ---- *
   * Gated so they never spam or soft-lock: none before DECISION_MIN_DAY, never
   * two within DECISION_COOLDOWN days, and only a DECISION_CHANCE roll per day
   * once eligible. Only ONE can be pending at a time. Every decision always has
   * a free "decline/pass" option, so a broke player is never trapped. */
  DECISION_MIN_DAY: 6,      // first-timers get a few quiet days before any choice
  DECISION_COOLDOWN: 4,     // minimum days between two decision pop-ups
  DECISION_CHANCE: 0.34,    // per-day chance to offer one when eligible & off cooldown

  /* ---- RANDOM EVENT firing (flavour + small effects) --------------------- *
   * One weighted event fires per day. A COOLDOWN stops the SAME event re-firing
   * for N days, so the news ticker never repeats the same line two days running.
   * Events are tagged flavour:true (pure news colour, no stat change) or carry a
   * small, bounded effect; the handful of headline events up top still drive the
   * real economy swings, so balance (and the tuned early curve) is untouched. */
  EVENT_COOLDOWN: 5,        // days before the same event id may fire again (no back-to-back repeats)

  /* ---- PROCEDURAL MATCHMAKING: genre × platform × trend ------------------- *
   * Every marketplace game is generated (name/genre/quality-axes/traits), so the
   * 감정(appraisal) minigame can't be memorised. Earnings then run through a
   * genre↔platform FIT and a weekly TREND, so "which store, what price?" has a
   * different best answer per game and per week. All three multipliers are
   * centred on ~1.0 so the average economy (and the tuned early curve) holds. */
  GENRE_FIT_HI: 1.20,       // platform LIKES this genre → audience boost (≈6 of 14
  GENRE_FIT_LO: 0.85,       //   genres favoured per store, so the average ≈ 1.0)
  TREND_HOT: 1.22,          // this week's hot genre earns more...
  TREND_RISING: 1.08,       // ...a second genre is warming up...
  TREND_COLD: 0.78,         // ...and one genre is out of fashion (average ≈ 1.0)
  TREND_DAYS: 7,            // trends re-roll every N days (a "week")

  /* ---- WORK LIFECYCLE (작품 수명 곡선) — the big longevity fix ------------- *
   * A released title no longer earns ~forever. Its earnings follow a real curve:
   * launch SPIKE → sustained plateau → long tail → decline toward a low floor.
   * lifecycleMult() returns a reach multiplier that rides this curve; the shape
   * depends on QUALITY (good games sustain longer, tail higher), GENRE (sticky
   * genres like RPG/Tycoon last; flash genres like Idle/Arcade fade fast — read
   * off each genre's existing elasticity) and the weekly TREND (a hot genre keeps
   * a title relevant longer). Player DECISIONS (업데이트/세일/이식/속편) push a
   * title back up the curve with DIMINISHING returns — so "keep feeding vs cut it
   * loose" is a real recurring call. Centred so the sustained plateau ≈ today's
   * flat 1.0, keeping the tuned early curve intact; decline only bites later. */
  LC_SPIKE: 3,              // launch-spike length (days at the top)
  LC_PEAK: 1.35,            // launch-spike reach multiplier (the "it just dropped" bump)
  LC_SUSTAIN: 1.10,         // plateau multiplier at the start of the sustained window
  LC_SUSTAIN_LO: 1.00,      // ...drifting to here by the end of the window
  LC_WINDOW_BASE: 7,        // sustained-window length floor...
  LC_WINDOW_Q: 18,          // ...+ this × (quality/100). A q80 title holds ~21 days.
  LC_TAIL_BASE: 5,          // decline e-folding (days) floor...
  LC_TAIL_Q: 10,            // ...+ this × (quality/100). Good games tail longer.
  LC_FLOOR_BASE: 0.05,      // near-zero decline floor floor...
  LC_FLOOR_Q: 0.13,         // ...+ this × (quality/100). Great games keep a small tail.
  LC_BOOST_DECAY: 0.68,     // per-day decay of the temporary update/sale lifecycle boost
  LC_UPDATE_REVIVE: 7,      // days an update rewinds the curve (÷ diminishing per prior update)
  LC_UPDATE_BOOST: 0.35,    // temporary lifecycle bump an update injects
  LC_UPDATE_DIMINISH: 0.75, // each prior update shrinks the next revive/boost by this
  SALE_DAYS: 4,             // how long a price SALE runs
  SALE_CUT: 0.30,           // price cut during a sale (lower margin)...
  SALE_BURST: 1.7,          // ...bought with a reach/sales burst while it runs
  SALE_COOLDOWN: 8,         // min days between sales on one title (no permanent sale)
  PORT_COST_BASE: 120,      // base $ to port a title to a new platform (+ a slice of price)
  SEQUEL_COST_BASE: 500,    // base $ to greenlight a sequel (+ a slice of the original's price)

  /* ---- RIVAL PUBLISHERS (라이벌 퍼블리셔) --------------------------------- *
   * 2-3 AI publishers create timing tension. They BID on strong-value market
   * listings (a contested game costs a bid premium — "pay more to win" — and is
   * SNATCHED if you hesitate too long), and they RELEASE same-genre titles that
   * can BURY your same-week release (a bounded reach penalty). Everything is
   * TELEGRAPHED one day ahead via the news ticker + an on-card indicator, never a
   * random surprise, and kept gentle so it's pressure, not punishment. */
  RIVAL_BID_PREMIUM: 0.18,  // a contested listing costs this much more (the bidding war)
  RIVAL_SNATCH_CHANCE: 0.5, // per-day chance a rival signs a contested listing you left sitting
  RIVAL_RELEASE_CHANCE: 0.22,// per-day chance a rival launches a competing title
  RIVAL_BURY_DAYS: 3,       // a rival release pressures its genre for this many days
  RIVAL_BURY_MULT: 0.84,    // same-genre reach multiplier while a rival hit is fresh (bounded)
  RIVAL_MIN_DAY: 5,         // rivals stay quiet during the forgiving opening

  /* ---- ANNUAL GOALS / AWARDS / ENDING / PRESTIGE ------------------------- *
   * A "year" is YEAR_DAYS long. At each year's end an AWARDS ceremony crowns the
   * best-selling and highest-rated titles (rep + cash + a trophy). Hitting any
   * GOAL (see GOALS[]) wins the run and opens the ENDING screen, which offers a
   * PRESTIGE restart that carries a small permanent bonus across runs. */
  YEAR_DAYS: 120,           // length of one in-game "year" (awards cadence)
  AWARD_CASH: 600,          // cash prize for the best-selling title of the year
  AWARD_REP: 2,             // rep granted per trophy
  GOAL_VALUATION: 150000,   // win: studio valuation (net worth) reaches this
  GOAL_AWARDS: 5,           // win: collect this many trophies
  GOAL_GENRE_HITS: 3,       // win: this many HIT titles in a single genre (dominate it)
  PRESTIGE_CASH: 500,       // permanent +start cash per prestige level
  PRESTIGE_REP: 2           // permanent +starting rep per prestige level
};

/* ---- RIVAL PUBLISHERS: parody AI competitors (names are proper nouns, EN) -- */
const RIVALS = [
  { id:"mega",  name:"MegaByte Publishing", short:"MegaByte", aggr:1.15 },
  { id:"pixel", name:"Pixelwave Studios",   short:"Pixelwave", aggr:1.0 },
  { id:"gold",  name:"Goldberg Games",      short:"Goldberg",  aggr:0.85 }
];

/* ---- WIN GOALS: reach ANY to win the run (ending + prestige) ---------------
 * check(S) is pure (no mutation). Labels localized via I18N. */
const GOALS = [
  { id:"valuation", check:s=>netWorth() >= CONFIG.GOAL_VALUATION,
    label:"valuation", label_ko:"valuation" },
  { id:"awards", check:s=>(s.awards||0) >= CONFIG.GOAL_AWARDS,
    label:"awards", label_ko:"awards" },
  { id:"dominate", check:s=>{ const g=s.genreHits||{}; return Object.keys(g).some(k=>g[k] >= CONFIG.GOAL_GENRE_HITS); },
    label:"dominate", label_ko:"dominate" }
];

/* ---- Offices / studio tiers --------------------------------------------- *
 * You ALWAYS pay rent per day (fixed cost -> the classic tycoon squeeze).
 * capacity = how many titles you can keep live at once.
 * cost = one-time upgrade price. prestige = flavor + tiny rep.
 */
const OFFICES = [
  { name:"Bedroom Studio",   capacity:2,  rentDay:3,   cost:0,     prestige:0, amenitySlots:1,
    vibe:"A laptop and a dream. Rent is basically your snacks.",
    name_ko:"원룸 스튜디오", vibe_ko:"노트북 한 대랑 꿈 하나. 임대료는 사실상 간식값." },
  { name:"Co-work Hotdesk",  capacity:4,  rentDay:20,  cost:1500,  prestige:1, amenitySlots:2,
    vibe:"A desk you share with a crypto guy. More room for junk.",
    name_ko:"공유 핫데스크", vibe_ko:"코인충이랑 같이 쓰는 책상. 싸구려 쌓을 공간은 더 넓어짐." },
  { name:"Studio Loft",      capacity:7,  rentDay:60,  cost:6000,  prestige:3, amenitySlots:4,
    vibe:"Exposed brick, a sofa, a logo on the wall. Looking legit.",
    name_ko:"스튜디오 로프트", vibe_ko:"노출 벽돌, 소파, 벽엔 로고. 좀 그럴듯해 보임." },
  { name:"Publisher Tower",  capacity:12, rentDay:150, cost:20000, prestige:6, amenitySlots:6,
    vibe:"A whole floor. Receptionist included. The squeeze is real.",
    name_ko:"퍼블리셔 타워", vibe_ko:"한 층 통째로. 안내 데스크 포함. 쥐어짜이는 느낌도 진짜." }
];

/* ---- WELFARE AMENITIES: office perks the boss CHOOSES to install ----------- *
 * Fits the kind, anti-overwork theme (복지=능률 — welfare is productivity). Each
 * is a ONE-TIME cash purchase (owned flag, never consumable) that improves staff
 * WELLBEING, so the team recovers condition faster and makes fewer tired slips.
 * Effects are summed over everything you've installed and tie into the existing
 * staff condition/rest layer (CONFIG.STAFF_STAMINA_UNLOCK), so they matter most
 * once that's live — but the daily recovery also helps a small team bounce back
 * after a rough decision (crunch, refused raise…) even earlier. Deliberately
 * MODEST + bounded: a fully-decked office slows the drain a lot but never fully
 * cancels it, so rest stays a real (just gentler) call, and the economy holds.
 *   recover    : extra condition/day per staffer (summed across owned)
 *   mistakeCut : fraction the tired-slip chance is reduced (summed, capped 0.75)
 * Slots per office grow with the tier (OFFICES[*].amenitySlots), so welfare
 * scales with the office-upgrade ladder. */
const AMENITIES = [
  { id:"plant",   icon:"🪴", price:120, recover:1, mistakeCut:0,
    name:"Plant", name_ko:"화분",
    desc:"A bit of green. People breathe easier.", desc_ko:"초록 한 조각. 숨통이 좀 트임." },
  { id:"water",   icon:"💧", price:180, recover:1, mistakeCut:0,
    name:"Water Cooler", name_ko:"정수기",
    desc:"Cold water on tap — small comfort, steady team.", desc_ko:"시원한 물 상시 공급 — 소소한 복지, 꾸준한 팀." },
  { id:"speaker", icon:"🎵", price:260, recover:0, mistakeCut:0.20,
    name:"Music Speaker", name_ko:"스피커",
    desc:"Good playlist, fewer careless slips.", desc_ko:"좋은 플레이리스트, 부주의한 실수 감소." },
  { id:"coffee",  icon:"☕", price:320, recover:2, mistakeCut:0,
    name:"Coffee Machine", name_ko:"커피머신",
    desc:"Proper coffee. The team recovers faster.", desc_ko:"제대로 된 커피. 팀 회복이 빨라짐." },
  { id:"couch",   icon:"🛋️", price:450, recover:2, mistakeCut:0.15,
    name:"Rest Couch", name_ko:"휴식 소파",
    desc:"A rest corner — recover faster, slip less.", desc_ko:"쉬는 구석 — 회복 ↑, 실수 ↓." },
  { id:"ac",      icon:"❄️", price:520, recover:2, mistakeCut:0.10,
    name:"Air Conditioner", name_ko:"에어컨",
    desc:"A cool room is a calmer, steadier room.", desc_ko:"시원한 사무실이 차분하고 꾸준한 사무실." },
  { id:"arcade",  icon:"🎮", price:600, recover:2, mistakeCut:0.15,
    name:"Arcade Cabinet", name_ko:"오락기",
    desc:"Break-time fun. Rested heads, cleaner work.", desc_ko:"쉬는 시간 재미. 머리 식히고 작업 깔끔." },
  { id:"snack",   icon:"🍱", price:700, recover:3, mistakeCut:0,
    name:"Snack Bar", name_ko:"간식바",
    desc:"Free snacks all day — biggest condition boost.", desc_ko:"온종일 공짜 간식 — 컨디션 회복 최대." }
];

/* ---- Loan tiers (the bank) ---------------------------------------------- *
 * amount  : cash you receive now (and owe back + interest)
 * minNet  : asset worth (debt-free) required to unlock this tier
 * minRep  : reputation that ALSO unlocks it (shortcut past minNet)
 * The small tier is the ALWAYS-available emergency lifeline for soft-locks.
 */
const LOANS = [
  { id:"small",  amount:500,  minNet:0,    minRep:0,  emergency:true,
    name:"Emergency Loan", name_ko:"긴급 대출",
    desc:"Flat broke? A quick $500 to get back on your feet.",
    desc_ko:"빈털터리? $500 로 일단 재기." },
  { id:"medium", amount:2000, minNet:1500, minRep:3,
    name:"Business Loan", name_ko:"사업 자금",
    desc:"Scale up — buy a better game or push a promising title.",
    desc_ko:"규모 키우기 — 더 좋은 게임 사거나 유망작 밀기." },
  { id:"big",    amount:5000, minNet:6000, minRep:10,
    name:"Expansion Loan", name_ko:"확장 자금",
    desc:"Big swing for an established studio. The interest bites.",
    desc_ko:"자리 잡은 스튜디오의 큰 한 방. 이자가 매움." }
];

/* ---- Hireable staff: a growing team you manage ---------------------------- *
 * You can hire MANY (capped by office desks). Each costs a one-time hire fee +
 * a daily salary (auto-deducted with rent). Effects STACK with diminishing
 * returns — fxCap is the ceiling that role's effect approaches, fxK how fast.
 * Progressive depth: more roles to juggle as you scale, condition/rest only at
 * the top (see CONFIG.STAFF_STAMINA_UNLOCK). Benefit line shows on the card. */
const STAFF = {
  marketer:  { name:"Marketer",  salaryDay:12, hire:600, fxCap:0.90, fxK:0.50,
    desc:"Marketing hits harder (stacks, diminishing) — promos reach more players.",
    name_ko:"마케터", desc_ko:"홍보 효과 ↑ (여러 명일수록 효율 체감) — 홍보가 더 많은 유저에 도달." },
  appraiser: { name:"Appraiser", salaryDay:10, hire:500, fxCap:0.70, fxK:1.25,
    desc:"Tighter 🔍 estimate band on games you scout — gamble less on junk.",
    name_ko:"감정사", desc_ko:"발굴 게임의 추정 품질 범위(🔍)를 좁혀줌 — 헛돈 덜 씀." },
  ops:       { name:"Ops Engineer", salaryDay:11, hire:550, fxCap:0.50, fxK:0.60,
    desc:"Lowers every live title's server cost — titles stay profitable longer.",
    name_ko:"운영자", desc_ko:"출시작들의 서버비를 낮춤 — 작품이 더 오래 흑자 유지." },
  qa:        { name:"QA Tester",   salaryDay:10, hire:450, fxCap:9.0,  fxK:0.50,
    desc:"Nudges live titles' ratings up a little & cuts bug/takedown risk.",
    name_ko:"검수팀", desc_ko:"출시작 평점을 조금씩 올리고 버그·내림 위험을 줄임." },
  cm:        { name:"Community Mgr", salaryDay:9, hire:400, fxCap:0.70, fxK:0.60,
    desc:"Softens reputation hits — fewer refund/bad-buzz/review-bomb blows land.",
    name_ko:"커뮤니티", desc_ko:"평판 악재를 완화 — 환불·악플·리뷰폭격을 덜 맞음." }
};

/* ---- Platforms (parody) -------------------------------------------------- *
 * reach      : audience multiplier vs BASE_IMPRESSIONS
 * fee        : platform's cut of your revenue (0-1)
 * unlockNet  : net worth required before you may publish here
 * strictness : chance per-day of a quality-triggered takedown on junk (0-1)
 * priceCeil  : max paid price the audience tolerates
 * unlockRep  : reputation that ALSO opens the store (a shortcut past unlockNet)
 */
const PLATFORMS = [
  { id: "pogo",   name: "Pogo",        tag: "[niche]",  reach: 1.0, fee: 0.10, unlockNet: 0,    unlockRep: 0,  strictness: 0.00, priceCeil: 9,
    genres: ["Narrative","Roguelike","Puzzle","Cards","Horror","Idle"],
    vibe: "Tiny indie corner. Forgiving crowd, pocket change, zero gatekeeping.",
    tag_ko: "[틈새]", vibe_ko: "쪼그만 인디 구석. 관대한 유저, 푼돈, 문턱 제로." },
  { id: "crazy",  name: "CrazyPlays",  tag: "[casual]", reach: 2.6, fee: 0.20, unlockNet: 0,    unlockRep: 0,  strictness: 0.03, priceCeil: 15,
    genres: ["Arcade","Idle","Puzzle","Racing","Sim","Platformer"],
    vibe: "Casual portal. Decent reach, loves free-with-ads, tolerates jank.",
    tag_ko: "[캐주얼]", vibe_ko: "캐주얼 포털. 도달 괜찮고, 무료+광고 좋아하고, 허접함도 참아줌." },
  { id: "bootbox",name: "BootBox",     tag: "[retro]",  reach: 3.4, fee: 0.12, unlockNet: 2500, unlockRep: 6,  strictness: 0.06, priceCeil: 12,
    genres: ["Arcade","Platformer","RPG","Racing","Shooter","Roguelike"],
    vibe: "Retro-only store run out of a garage. 'If it boots on old hardware, it's in.' Picky crowd, cheap fees.",
    tag_ko: "[레트로]", vibe_ko: "차고에서 굴리는 레트로 전문 스토어. '구형 하드에서 돌아가면 OK.' 까다로운 유저, 싼 수수료." },
  { id: "vapor",  name: "Vapor",       tag: "[AAA-ish]",reach: 6.2, fee: 0.30, unlockNet: 6000, unlockRep: 12, strictness: 0.14, priceCeil: 40,
    genres: ["RPG","Tycoon","Sim","Shooter","Horror","Narrative"],
    vibe: "The big store. Huge reach, brutal 30% cut, a ruthless quality bar.",
    tag_ko: "[AAA급]", vibe_ko: "대형 스토어. 엄청난 도달, 살벌한 30% 수수료, 깐깐한 품질 기준." }
];

/* ---- GENRES: the procedural genre pool --------------------------------------
 * Each genre carries an ELASTICITY (how price-sensitive its audience is): a high
 * number means the crowd bolts when a game costs more, so its paid sweet-spot
 * price sits LOWER; a low number means a patient audience that tolerates a higher
 * price. `mass` nudges the free-player draw (casual-friendly genres pull more
 * ad eyeballs). ko = Korean label. Platforms favour a subset (PLATFORMS[*].genres),
 * which — together with the weekly TREND — makes "where do I publish THIS genre?"
 * a real, shifting question instead of one right answer. */
const GENRES = [
  { key:"Action",    ko:"액션",       elasticity:1.25, mass:1.05 },
  { key:"Puzzle",    ko:"퍼즐",       elasticity:1.55, mass:1.15 },
  { key:"RPG",       ko:"RPG",        elasticity:0.85, mass:0.9  },
  { key:"Roguelike", ko:"로그라이크", elasticity:1.05, mass:0.95 },
  { key:"Sim",       ko:"시뮬",       elasticity:1.0,  mass:1.0  },
  { key:"Tycoon",    ko:"타이쿤",     elasticity:0.9,  mass:0.95 },
  { key:"Arcade",    ko:"아케이드",   elasticity:1.6,  mass:1.2  },
  { key:"Racing",    ko:"레이싱",     elasticity:1.2,  mass:1.05 },
  { key:"Cards",     ko:"카드",       elasticity:1.15, mass:1.0  },
  { key:"Narrative", ko:"내러티브",   elasticity:1.0,  mass:0.9  },
  { key:"Platformer",ko:"플랫포머",   elasticity:1.3,  mass:1.05 },
  { key:"Idle",      ko:"방치형",     elasticity:1.7,  mass:1.2  },
  { key:"Horror",    ko:"호러",       elasticity:1.0,  mass:0.95 },
  { key:"Shooter",   ko:"슈터",       elasticity:1.15, mass:1.05 }
];

/* ---- HIDDEN TRAITS: a quirk or two baked into a procedural game --------------
 * Hidden until you BUY it (or an Appraiser on staff leaks it in the market). Each
 * bends the economy a little — the reward (or trap) for reading a game right.
 *   estBias : how the SHOWN quality band is skewed pre-purchase (+ looks better
 *             than it is, − looks worse — a hidden gem hides under a low estimate)
 *   effects consumed by traitMods() in game.js (reach / price / rating / risk).
 * Bounded on purpose so a trait flavours a run, never decides it. */
const TRAITS = [
  { id:"gem",   icon:"💎", en:"Hidden Gem",       ko:"숨은 명작",   estBias:-12,
    desc:"Reviews better than it looks — if you spot it cheap.", desc_ko:"보이는 것보다 평가가 좋음 — 싸게 알아보면 이득." },
  { id:"buggy", icon:"🐛", en:"Buggy",            ko:"버그 많음",   estBias:+9,
    desc:"Looks fine, ships rough — ratings sag, stores twitchy.", desc_ko:"멀쩡해 보여도 거칢 — 평점 처지고 스토어가 예민." },
  { id:"cult",  icon:"🧅", en:"Cult Following",    ko:"컬트 팬층",   estBias:0,
    desc:"A small crowd that won't quit — loyal, price-tolerant.", desc_ko:"떠나지 않는 소수 — 충성도 높고 가격에 관대." },
  { id:"ahead", icon:"🔮", en:"Ahead of Its Time", ko:"시대를 앞섬", estBias:-4,
    desc:"Slow to catch on — but a hot trend sends it soaring.", desc_ko:"더디게 뜸 — 대신 트렌드 타면 폭발." },
  { id:"meme",  icon:"😹", en:"Meme Potential",    ko:"밈 소재",     estBias:0,
    desc:"One clip from blowing up — streamer-bait.", desc_ko:"클립 하나면 떡상각 — 스트리머 미끼." },
  { id:"niche", icon:"🎯", en:"Niche Appeal",      ko:"마니아층",    estBias:0,
    desc:"Narrow but devoted — great on the right store.", desc_ko:"좁지만 열렬 — 맞는 스토어에선 강함." }
];

/* ---- procedural NAME word-bank (combined into a brand title, EN for all) ----
 * Original parody; combinations give ~20×20 distinct stems so the player can't
 * memorise "that $80 game". */
const NAME_BANK = {
  adj:  ["Neon","Cursed","Tiny","Eternal","Pixel","Cosmic","Grumpy","Hyper","Lonely",
         "Turbo","Ancient","Feral","Soggy","Midnight","Velvet","Rogue","Quantum",
         "Drunken","Holy","Doomed","Spicy","Frosted","Haunted","Royal"],
  noun: ["Drifter","Kingdom","Barista","Dungeon","Goose","Tycoon","Merchant","Rally",
         "Forge","Tower","Garden","Abyss","Knight","Diner","Raccoon","Empire","Chef",
         "Voyage","Hooligan","Wizard","Cavern","Harvest","Gambit","Parade"],
  suffix: ["",""," DX"," Online"," Saga"," 2"," Deluxe"," Remastered",": Reforged",
         " Tactics"," 0.3"," Idle"]
};

/* ---- Game pool (parody titles you can buy) ------------------------------- *
 * price  : asking price
 * trueQ  : hidden real quality 0-100 (player only sees a fuzzy estimate)
 * genre, hypeTag : flavor + tiny gameplay signal
 * Buying cheap = wide quality variance baked into the estimate shown.
 */
const GAME_POOL = [
  // --- junk tier ($40-160): big gamble, estimate is very fuzzy ---
  { name: "Goose Simulator 0.3",      genre: "Sim",     price: 60,  trueQ: 22, hypeTag: "unfinished" },
  { name: "Punch the Wall 2",         genre: "Action",  price: 45,  trueQ: 15, hypeTag: "asset-flip" },
  { name: "My First Roguelike",       genre: "Roguelike",price: 80, trueQ: 73, hypeTag: "sleeper" },
  { name: "Tax Evasion Tycoon",       genre: "Tycoon",  price: 120, trueQ: 55, hypeTag: "cult-ish" },
  { name: "Horse ASMR",               genre: "Idle",    price: 50,  trueQ: 30, hypeTag: "weird" },
  { name: "Legend of Zedla (demo)",   genre: "RPG",     price: 150, trueQ: 18, hypeTag: "risky" },
  { name: "Flappy Thing",             genre: "Arcade",  price: 40,  trueQ: 35, hypeTag: "one-button" },
  { name: "Cave of Debt",             genre: "Platformer",price: 95,trueQ: 58, hypeTag: "sleeper" },
  { name: "Dentist Dash",             genre: "Arcade",  price: 70,  trueQ: 26, hypeTag: "shovelware" },
  { name: "Grandpa's Minecart",       genre: "Arcade",  price: 85,  trueQ: 44, hypeTag: "retro" },
  // --- mid tier ($200-550): more reliable, real upside ---
  { name: "Neon Drift Rally",         genre: "Racing",  price: 260, trueQ: 62, hypeTag: "polished" },
  { name: "Mushroom Kingdom Taxes",   genre: "Puzzle",  price: 320, trueQ: 68, hypeTag: "charming" },
  { name: "Slime Merchant",           genre: "Tycoon",  price: 380, trueQ: 72, hypeTag: "moreish" },
  { name: "Deckbound Dungeon",        genre: "Cards",   price: 450, trueQ: 75, hypeTag: "sticky" },
  { name: "Orbital Farmers",          genre: "Sim",     price: 300, trueQ: 58, hypeTag: "cozy" },
  { name: "Ghost Barista",            genre: "Narrative",price: 240,trueQ: 64, hypeTag: "cozy" },
  // --- premium tier ($800+): expensive, likely-hit material ---
  { name: "Starforge Online",         genre: "MMO-lite",price: 1100,trueQ: 84, hypeTag: "hit-maker" },
  { name: "Petal & Blade",            genre: "ARPG",    price: 1500,trueQ: 88, hypeTag: "prestige" },
  { name: "Factory of Babel",         genre: "Automation",price: 1900,trueQ: 91,hypeTag: "whale-bait" },
  { name: "Quiet Little Town",        genre: "Narrative",price: 900, trueQ: 80, hypeTag: "award-y" }
];

/* ---- Hype tag -> flavor the "scout report" leaks to the player ----------- */
const HYPE_FLAVOR = {
  "unfinished":    "Scout: 'half the menus crash, but there's... something here?'",
  "asset-flip":    "Scout: 'I've seen these sprites in 40 other games.'",
  "sleeper":       "Scout: 'under the ugly icon, this could pop.'",
  "cult-ish":      "Scout: 'a tiny forum worships this. tiny.'",
  "weird":         "Scout: 'I do not understand it. people might.'",
  "risky":         "Scout: 'rough edges. keep it off the big store or it'll get review-bombed.'",
  "one-button":    "Scout: 'dumb. addictive. dangerous.'",
  "shovelware":    "Scout: 'it is, in fact, shovelware.'",
  "retro":         "Scout: 'runs on a potato. nostalgia sells.'",
  "polished":      "Scout: 'actually finished. rare.'",
  "charming":      "Scout: 'my mom liked it. good sign?'",
  "moreish":       "Scout: 'I lost two hours testing it.'",
  "sticky":        "Scout: 'players refuse to stop.'",
  "cozy":          "Scout: 'warm. will review well.'",
  "hit-maker":     "Scout: 'this is a franchise if you don't blow it.'",
  "prestige":      "Scout: 'critics will fawn. so will whales.'",
  "whale-bait":    "Scout: 'retention like a bear trap.'",
  "award-y":       "Scout: 'festival darling energy.'"
};

/* ---- Korean scout lines (KO toggle) — matched to HYPE_FLAVOR keys ---------- */
const HYPE_FLAVOR_KO = {
  "unfinished":    "스카우트: '메뉴 절반이 뻑나는데... 뭔가 있긴 해?'",
  "asset-flip":    "스카우트: '이 스프라이트 딴 게임 40개에서 봤음.'",
  "sleeper":       "스카우트: '못난 아이콘 밑에, 이거 터질 수도.'",
  "cult-ish":      "스카우트: '쪼끄만 포럼이 떠받듦. 쪼끄맣게.'",
  "weird":         "스카우트: '난 이해 못 하겠음. 남들은 할지도.'",
  "risky":         "스카우트: '거칠어. 대형 스토어엔 올리지 마, 리뷰 폭격 맞아.'",
  "one-button":    "스카우트: '멍청함. 중독성. 위험함.'",
  "shovelware":    "스카우트: '이건, 말 그대로, 양산형 쓰레기 맞음.'",
  "retro":         "스카우트: '감자에서도 돌아감. 추억은 팔림.'",
  "polished":      "스카우트: '진짜로 완성됨. 드묾.'",
  "charming":      "스카우트: '우리 엄마가 좋아했음. 좋은 징조?'",
  "moreish":       "스카우트: '테스트하다 두 시간 날림.'",
  "sticky":        "스카우트: '유저들이 손을 못 뗌.'",
  "cozy":          "스카우트: '따뜻함. 평점 잘 나올 거.'",
  "hit-maker":     "스카우트: '말아먹지만 않으면 이건 프랜차이즈감.'",
  "prestige":      "스카우트: '평론가들이 극찬함. 고래들도.'",
  "whale-bait":    "스카우트: '곰덫 수준의 리텐션.'",
  "award-y":       "스카우트: '페스티벌 수상작 기운.'"
};

/* ---- Genre labels (KO toggle) — keyed by the English genre string ---------- */
const GENRE_KO = {
  "Sim":"시뮬", "Action":"액션", "Roguelike":"로그라이크", "Tycoon":"타이쿤",
  "Idle":"방치형", "RPG":"RPG", "Arcade":"아케이드", "Platformer":"플랫포머",
  "Racing":"레이싱", "Puzzle":"퍼즐", "Cards":"카드", "Narrative":"내러티브",
  "MMO-lite":"MMO라이트", "ARPG":"ARPG", "Automation":"자동화",
  "Horror":"호러", "Shooter":"슈터"
};

/* ---- Random events: weighted. effect(state, log) mutates game + narrates -- */
const EVENTS = [
  { id:"viral", weight: 7, needTitle:true, effect:(s,t,log)=>{
      t.hype = Math.min(CONFIG.HYPE_MAX, t.hype + 1.0); t.viralDays = 3;
      log(tr(`VIRAL: "${t.base.name}" hit a streamer's thumbnail. Impressions blew up!`,
             `떡상: "${t.base.name}" 가 스트리머 썸네일에 떴어. 노출 폭발!`),"good");
  }},
  { id:"flop", weight: 6, needTitle:true, effect:(s,t,log)=>{
      t.hype = Math.max(0.3, t.hype - 0.5);
      log(tr(`QUIET: "${t.base.name}" slid off the front page. The algorithm forgot it.`,
             `잠잠: "${t.base.name}" 가 첫 화면에서 밀렸어. 알고리즘이 잊어버림.`),"bad");
  }},
  { id:"refundwave", weight: 4, needTitle:true, onlyPaid:true, repLoss:true, effect:(s,t,log)=>{
      const hit = Math.round(10 + Math.random()*40);
      s.cash -= hit;                      // can push you into the red now
      s.rep = Math.max(0, s.rep - 1);     // chargebacks dent your reputation
      log(tr(`REFUNDS: angry buyers of "${t.base.name}" charged back $${hit}. Rep −1.`,
             `환불폭탄: "${t.base.name}" 산 사람들이 빡쳐서 $${hit} 환불. 평판 −1.`),"bad");
  }},
  { id:"feehike", weight: 3, needTitle:false, flavor:true, effect:(s,t,log)=>{
      log(tr(`NEWS: a platform 'adjusted' its revenue share. Somehow never in your favor.`,
             `뉴스: 어떤 스토어가 수수료를 '조정'했대. 희한하게 네게 유리한 적은 없음.`),"warn");
  }},
  { id:"badbuzz", weight: 3, needTitle:false, repLoss:true, effect:(s,t,log)=>{
      s.rep = Math.max(0, s.rep - 1);     // a snarky take dents your standing
      log(tr(`BAD BUZZ: a snarky video dunked on your whole catalog. Rep −1.`,
             `악플: 누가 네 라인업 전체를 깔아뭉개는 영상을 올림. 평판 −1.`),"warn");
  }},
  { id:"award", weight: 2, needTitle:true, minQ:70, effect:(s,t,log)=>{
      t.hype = Math.min(CONFIG.HYPE_MAX, t.hype + 0.6); t.rating = Math.min(100, t.rating + 6);
      s.rep += 1;                         // festival buzz lifts the publisher too
      log(tr(`AWARD: "${t.base.name}" got a shiny indie-fest ribbon. Reviews warmed up. Rep +1.`,
             `수상: "${t.base.name}" 가 인디 페스티벌 리본을 받음. 평점 상승. 평판 +1.`),"good");
  }},
  { id:"reviewbomb", weight: 2, needTitle:true, maxQ:30, bigPlatform:true, repLoss:true, effect:(s,t,log)=>{
      s.rep = Math.max(0, s.rep - 2);     // a pile-on tanks the store page + your standing
      log(tr(`REVIEW-BOMB: angry players piled onto "${t.base.name}" on the big store. Rep −2.`,
             `리뷰 폭격: 대형 스토어에서 성난 유저들이 "${t.base.name}" 에 몰려듦. 평판 −2.`),"bad");
      t.hype = Math.max(0.2, t.hype - 0.6);
  }},
  { id:"slownews", weight: 5, needTitle:false, flavor:true, effect:(s,t,log)=>{
      log(tr(`The storefront is quiet today. Somewhere, a server fan hums.`,
             `오늘 스토어는 조용해. 어딘가에서 서버 팬이 윙윙대는 중.`),"info");
  }},

  /* ---- EXPANDED POOL: lots more short, punchy indie-publishing beats -------- *
   * Most are pure flavour (news ticker colour) or carry only small, bounded
   * effects, so the headline events above still drive the big swings and the
   * economy balance is untouched. KO + EN, one line each. */

  // A note on balance: most of the new events below are pure news-ticker FLAVOUR
  // (no stat change), so the headline events up top still drive the real swings
  // and the tuned economy is untouched. Only a couple carry small, bounded
  // DOWNSIDES (bad patch, outage, drama) to keep events feeling consequential.

  // --- a mid-size streamer picks it up (tiny cousin of VIRAL) ---
  { id:"streamer", weight: 3, needTitle:true, effect:(s,t,log)=>{
      t.hype = Math.min(CONFIG.HYPE_MAX, t.hype + 0.3);
      log(tr(`STREAMER: a mid-size creator played "${t.base.name}" on stream. A small bump.`,
             `스트리머: 중견 크리에이터가 "${t.base.name}" 를 방송에서 플레이. 작은 상승.`),"good");
  }},
  // --- a rushed patch broke something (small downside) ---
  { id:"badpatch", weight: 3, needTitle:true, effect:(s,t,log)=>{
      t.rating = clamp(t.rating - 5, 5, 100);
      log(tr(`BAD PATCH: a hotfix for "${t.base.name}" broke more than it fixed. Reviews dipped.`,
             `패치 사고: "${t.base.name}" 핫픽스가 고친 것보다 더 망가뜨림. 평점 하락.`),"warn");
  }},
  // --- a server outage knocks some players offline (small downside) ---
  { id:"outage", weight: 3, needTitle:true, effect:(s,t,log)=>{
      t.players = Math.round(t.players * 0.88);
      log(tr(`OUTAGE: "${t.base.name}" servers blinked out for an hour. Some players wandered off.`,
             `서버 다운: "${t.base.name}" 서버가 1시간 먹통. 일부 유저가 떠남.`),"warn");
  }},
  // --- community blow-up (a reputation nick the CM can get ahead of) ---
  { id:"discord", weight: 2, needTitle:true, repLoss:true, effect:(s,t,log)=>{
      s.rep = Math.max(0, s.rep - 1);
      log(tr(`DRAMA: a community spat over "${t.base.name}" spilled out in public. Rep −1.`,
             `커뮤니티 분쟁: "${t.base.name}" 관련 다툼이 밖으로 번짐. 평판 −1.`),"warn");
  }},
  // --- the rest: a mix of small, bounded TITLE effects + pure flavour. Each
  //     effect is tiny (a little hype / rating / players), so the headline events
  //     still drive the real swings and the tuned economy holds (see sim). Events
  //     tagged flavour:true are pure news-ticker colour (no stat change). --------
  { id:"fanmod", weight: 3, needTitle:true, flavor:true, effect:(s,t,log)=>{
      log(tr(`FAN MOD: someone built a slick mod for "${t.base.name}". The community's cooking.`,
             `팬 모드: 누가 "${t.base.name}" 에 멋진 모드를 만듦. 커뮤니티가 불타오름.`),"good");
  }},
  // small real effect: a busy holiday storefront nudges a title's hype up a touch
  { id:"holiday", weight: 3, needTitle:true, effect:(s,t,log)=>{
      t.hype = Math.min(CONFIG.HYPE_MAX, t.hype + 0.15);
      log(tr(`HOLIDAY RUSH: the long weekend has everyone game-shopping. "${t.base.name}" catches a few more eyes.`,
             `연휴 특수: 긴 주말에 다들 게임 쇼핑. "${t.base.name}" 가 눈길을 조금 더 끎.`),"good");
  }},
  { id:"platsale", weight: 2, needTitle:true, effect:(s,t,log)=>{
      t.hype = Math.min(CONFIG.HYPE_MAX, t.hype + 0.12);
      log(tr(`STORE SALE: a site-wide discount event sweeps "${t.base.name}" along. Bargain hunters everywhere.`,
             `스토어 세일: 전체 할인 행사에 "${t.base.name}" 도 휩쓸림. 특가 사냥꾼들로 북적.`),"good");
  }},
  { id:"speedrun", weight: 2, needTitle:true, flavor:true, effect:(s,t,log)=>{
      log(tr(`SPEEDRUN: runners found a wild skip in "${t.base.name}". The clip is making rounds.`,
             `스피드런: 러너들이 "${t.base.name}" 에서 희한한 스킵을 발견. 클립이 도는 중.`),"good");
  }},
  // small real effect: a meme gives a tiny, short viral bump
  { id:"meme", weight: 3, needTitle:true, effect:(s,t,log)=>{
      t.hype = Math.min(CONFIG.HYPE_MAX, t.hype + 0.12); t.viralDays = Math.max(t.viralDays||0, 2);
      log(tr(`MEME: a goofy clip from "${t.base.name}" became a meme. Free marketing, sort of.`,
             `밈: "${t.base.name}" 의 웃긴 장면이 밈이 됨. 공짜 마케팅, 비슷한 거.`),"good");
  }},
  { id:"wishlist", weight: 2, needTitle:true, flavor:true, effect:(s,t,log)=>{
      log(tr(`WISHLISTS: "${t.base.name}" is climbing the wishlist charts. People are noticing.`,
             `찜 급증: "${t.base.name}" 가 찜 목록 순위를 오르는 중. 사람들이 알아보기 시작.`),"info");
  }},
  // small real effect: warm nostalgia coverage nudges the review score up a hair
  { id:"retroyt", weight: 2, needTitle:true, effect:(s,t,log)=>{
      t.rating = clamp(t.rating + 2, 5, 100);
      log(tr(`RETRO VIDEO: a nostalgia channel did a warm deep-dive on "${t.base.name}". Reviews tick up.`,
             `추억 영상: 레트로 채널이 "${t.base.name}" 를 훈훈하게 다룸. 평점이 살짝 오름.`),"good");
  }},
  // small real effect: devoted fan art keeps a title a touch warmer
  { id:"fanart", weight: 2, needTitle:true, effect:(s,t,log)=>{
      t.hype = Math.min(CONFIG.HYPE_MAX, t.hype + 0.08);
      log(tr(`FAN ART: gorgeous "${t.base.name}" fan art is doing the rounds. The fans are devoted.`,
             `팬아트: "${t.base.name}" 멋진 팬아트가 도는 중. 팬들의 애정이 대단함.`),"good");
  }},
  // --- pure news / flavour (no mechanical effect) ---
  { id:"trendgenre", weight: 3, needTitle:false, flavor:true, effect:(s,t,log)=>{
      log(tr(`TREND: analysts say cozy games are "so back." Everyone's a genius in hindsight.`,
             `트렌드: 분석가들 왈 "힐링 게임이 돌아왔다". 다들 사후엔 천재.`),"info");
  }},
  { id:"patchnotes", weight: 3, needTitle:false, flavor:true, effect:(s,t,log)=>{
      log(tr(`A rival shipped a 4,000-word patch note for a typo fix. Respect the hustle.`,
             `경쟁사가 오타 하나 고치고 4천 자짜리 패치 노트를 냄. 열정은 인정.`),"info");
  }},
  { id:"devblog", weight: 3, needTitle:false, flavor:true, effect:(s,t,log)=>{
      log(tr(`Dev blog of the week: "Why we removed the feature nobody asked us to remove."`,
             `이주의 개발 블로그: "아무도 빼달라 안 한 기능을 왜 뺐나".`),"info");
  }},
  { id:"convention", weight: 2, needTitle:false, flavor:true, effect:(s,t,log)=>{
      log(tr(`An indie expo is on. Lanyards everywhere, Wi-Fi nowhere.`,
             `인디 박람회 시즌. 목걸이 명찰은 넘치고 와이파이는 없음.`),"info");
  }},
  { id:"localize", weight: 2, needTitle:false, flavor:true, effect:(s,t,log)=>{
      log(tr(`A fan group offered to translate the whole storefront for free. Bless them.`,
             `팬 모임이 스토어 전체를 공짜로 번역해 주겠다고 함. 복 받으셔.`),"info");
  }},
  { id:"charity", weight: 2, needTitle:false, flavor:true, effect:(s,t,log)=>{
      log(tr(`A charity bundle raised a fortune overnight. Nice to see the scene do good.`,
             `자선 번들이 하룻밤에 거금을 모금. 업계가 좋은 일 하는 건 보기 좋음.`),"info");
  }},
  { id:"embargo", weight: 2, needTitle:false, flavor:true, effect:(s,t,log)=>{
      log(tr(`A review embargo lifted early by accident. The internet never forgets.`,
             `리뷰 금수 조치가 실수로 일찍 풀림. 인터넷은 잊지 않음.`),"info");
  }},
  { id:"apichange", weight: 2, needTitle:false, flavor:true, effect:(s,t,log)=>{
      log(tr(`A platform "deprecated" an API with 24 hours' notice. Classic.`,
             `어떤 플랫폼이 API를 24시간 공지하고 "지원 종료". 늘 그렇지.`),"warn");
  }},
  // small real effect: a leak nibbles a few players off a title (bounded downside)
  { id:"piracy", weight: 2, needTitle:true, effect:(s,t,log)=>{
      t.players = Math.round(t.players * 0.97);
      log(tr(`PIRACY: a cracked build of "${t.base.name}" leaked. A few would-be players slipped away.`,
             `불법복제: "${t.base.name}" 크랙 버전이 유출됨. 살 뻔한 유저 몇이 빠져나감.`),"warn");
  }},
  { id:"enginesale", weight: 2, needTitle:false, flavor:true, effect:(s,t,log)=>{
      log(tr(`Every asset store is 90% off again. Your wishlist weeps.`,
             `또 에셋 스토어 전부 90% 할인. 네 찜 목록이 운다.`),"info");
  }},
  { id:"indiespot", weight: 2, needTitle:false, flavor:true, effect:(s,t,log)=>{
      log(tr(`A big outlet ran an "underrated gems" list. You weren't on it. Yet.`,
             `대형 매체가 "저평가 명작" 목록을 냄. 넌 아직 거기 없음. 아직은.`),"info");
  }},
  { id:"wholesome", weight: 2, needTitle:false, flavor:true, effect:(s,t,log)=>{
      log(tr(`A player mailed you a thank-you note. Framed it. Still broke, but smiling.`,
             `한 유저가 감사 편지를 보냄. 액자에 넣음. 여전히 빈털터리지만 웃는 중.`),"good");
  }},
  { id:"coffee", weight: 2, needTitle:false, flavor:true, effect:(s,t,log)=>{
      log(tr(`Nothing shipped, nothing broke. You drank the good coffee today.`,
             `출시도 사고도 없음. 오늘은 좋은 커피를 마셨다.`),"info");
  }}
];

/* ---- DECISION EVENTS: a pop-up with 2-3 choices whose consequences matter ---
 * Fired OCCASIONALLY (see CONFIG.DECISION_* gating in game.js), never on day 1,
 * weighted/gated by game state via cond(s) so they stay relevant. Each choice
 * carries a localized label + a one-line HINT of its consequence, and an
 * apply(s, log) that mutates cash / rep / a title / staff condition. No choice
 * is free: the "crunch / refuse" options cost staff wellbeing (fits the kind,
 * anti-overwork tone), and every decision always offers a safe free way out.
 *   cond   : (s) => boolean       — may this decision appear in this state?
 *   choices: [{ label, label_ko, hint, hint_ko, need?, apply(s, log) }]
 *            need = cash required for that choice (button locks if short). */
const DECISIONS = [
  // 1) a big store wants to FEATURE a title for a fat cut
  { id:"feature", weight:5, cond:s=>s.titles.length>0,
    title:"Featured slot offer", title_ko:"메인 피처링 제안",
    body:"A big platform will feature your best title on its front page — for a 40% cut of the week. Huge reach, thin margin. If the game's rough, the spotlight bites back.",
    body_ko:"대형 플랫폼이 네 최고 작품을 메인에 걸어주겠대 — 대신 그 주 수익의 40%를 떼감. 도달은 어마어마, 마진은 쥐꼬리. 게임이 거칠면 스포트라이트가 역효과.",
    choices:[
      { label:"Accept the feature", label_ko:"피처링 수락",
        hint:"Big reach now · great if it's good, risky if it's rough",
        hint_ko:"지금 도달 폭발 · 좋으면 대박, 거칠면 위험",
        apply:(s,log)=>{ const t=[...s.titles].sort((a,b)=>b.players-a.players)[0];
          t.hype=clamp(t.hype+1.3,0.3,CONFIG.HYPE_MAX); t.viralDays=4; t.players=Math.round(t.players*1.15);
          if(t.base.trueQ<45){ s.rep=Math.max(0,s.rep-2);
            log(tr(`FEATURED "${t.base.name}" — but the crowd saw the rough edges. Rep −2.`,
                   `"${t.base.name}" 메인 노출 — 근데 거친 부분이 다 드러남. 평판 −2.`),"warn"); }
          else { s.rep+=1;
            log(tr(`FEATURED "${t.base.name}" front and center. Impressions exploded. Rep +1.`,
                   `"${t.base.name}" 메인 정중앙 노출. 노출 폭발. 평판 +1.`),"good"); } } },
      { label:"Decline — keep the margin", label_ko:"거절 — 마진 지키기",
        hint:"No boost, but no 40% haircut and no exposure risk",
        hint_ko:"상승 없음, 대신 40% 삭감도 노출 위험도 없음",
        apply:(s,log)=>{ log(tr(`Passed on the featured slot. Staying independent, keeping your cut.`,
                                 `피처링 거절. 독립 노선 유지, 수익은 내가 다 챙김.`),"info"); } }
    ] },

  // 2) an employee asks for a RAISE (give / refuse / promote)
  { id:"raise", weight:4, cond:s=>(s.roster||[]).length>0,
    title:"An employee asks for a raise", title_ko:"직원이 연봉 인상을 요청함",
    body:"One of your team sat you down: they've earned more. How you answer sets the mood for everyone.",
    body_ko:"팀원 하나가 진지하게 얘기를 꺼냄: 그만한 값을 했다고. 네 대답이 팀 전체 분위기를 정함.",
    choices:[
      { label:"Give a bonus ($200)", label_ko:"보너스 지급 ($200)", need:200,
        hint:"−$200 · whole team's morale & condition lift",
        hint_ko:"−$200 · 팀 전체 사기·컨디션 상승",
        apply:(s,log)=>{ s.cash-=200; (s.roster||[]).forEach(x=>x.stamina=clamp(x.stamina+18,0,100));
          log(tr(`Paid a $200 bonus. The team feels seen — condition up across the board.`,
                 `$200 보너스 지급. 팀이 인정받았다고 느낌 — 전원 컨디션 상승.`),"good"); } },
      { label:"Promote them ($350)", label_ko:"승진시키기 ($350)", need:350,
        hint:"−$350 · big morale lift + Rep +1 (you look after people)",
        hint_ko:"−$350 · 사기 대폭 상승 + 평판 +1 (사람을 챙기는 회사)",
        apply:(s,log)=>{ s.cash-=350; s.rep+=1; (s.roster||[]).forEach(x=>x.stamina=clamp(x.stamina+25,0,100));
          log(tr(`Promoted them. Word gets around that you look after your people. Rep +1.`,
                 `승진 처리. 사람 챙기는 회사라는 소문이 돎. 평판 +1.`),"good"); } },
      { label:"Refuse for now", label_ko:"일단 거절",
        hint:"Saves cash · morale & condition dip (resentment)",
        hint_ko:"돈은 아낌 · 사기·컨디션 하락 (서운함)",
        apply:(s,log)=>{ (s.roster||[]).forEach(x=>x.stamina=clamp(x.stamina-12,0,100));
          log(tr(`Turned down the raise. Understandable, but the team's a little deflated.`,
                 `연봉 인상 거절. 이해는 되지만 팀 분위기가 살짝 가라앉음.`),"warn"); } }
    ] },

  // 3) a folding studio offers a BUNDLE of games cheap
  { id:"bundle", weight:4, cond:s=>s.cash>420,
    title:"A studio is selling its back catalog", title_ko:"폐업하는 스튜디오의 카탈로그 떨이",
    body:"A studio is winding down and offers you two of its unreleased games as a $350 bundle. A gamble — but cheaper than scouting them one by one.",
    body_ko:"접는 스튜디오가 미출시 게임 두 개를 $350에 묶어 넘기겠다고 함. 도박이지만 하나씩 발굴하는 것보단 쌈.",
    choices:[
      { label:"Buy the bundle ($350)", label_ko:"번들 구매 ($350)", need:350,
        hint:"−$350 · two mystery games land in your vault",
        hint_ko:"−$350 · 미지의 게임 두 개가 금고에 들어옴",
        apply:(s,log)=>{ s.cash-=350;
          for(let i=0;i<2;i++){ s.vault.push(genGame()); }
          log(tr(`Bought the back-catalog bundle — two more games in the vault to publish.`,
                 `카탈로그 번들 구매 — 출시할 게임 두 개가 금고에 추가됨.`),"good"); } },
      { label:"Pass", label_ko:"안 삼",
        hint:"Keep your cash; wish them well",
        hint_ko:"현금 보존; 잘 되길 빌어줌",
        apply:(s,log)=>{ log(tr(`Passed on the bundle. Your wallet thanks you.`,
                                 `번들 안 삼. 지갑이 고마워함.`),"info"); } }
    ] },

  // 4) CRUNCH to hit a deadline — quick money now vs staff wellbeing (anti-overwork)
  { id:"crunch", weight:4, cond:s=>s.titles.length>0 && (s.roster||[]).length>0,
    title:"Crunch to hit a deadline?", title_ko:"마감 맞추려 크런치할까?",
    body:"A partner dangles a quick $250 if you push an update out this weekend. The team CAN do it — by burning themselves out.",
    body_ko:"파트너가 이번 주말에 업데이트를 밀어넣으면 $250을 바로 주겠다고 함. 팀이 할 순 있음 — 자기들을 갈아넣어서.",
    choices:[
      { label:"Crunch the weekend", label_ko:"주말 크런치",
        hint:"+$250 now, title hype up · staff condition −25, Rep −1",
        hint_ko:"지금 +$250, 작품 화제성 ↑ · 직원 컨디션 −25, 평판 −1",
        apply:(s,log)=>{ s.cash+=250; s.rep=Math.max(0,s.rep-1);
          const t=[...s.titles].sort((a,b)=>b.players-a.players)[0]; if(t) t.hype=clamp(t.hype+0.5,0.3,CONFIG.HYPE_MAX);
          (s.roster||[]).forEach(x=>x.stamina=clamp(x.stamina-25,0,100));
          log(tr(`Crunched the weekend for the $250. It shipped — but the team is wrecked. Rep −1.`,
                 `$250 받으려 주말 크런치. 출시는 됐지만 팀이 녹초. 평판 −1.`),"warn"); } },
      { label:"Ship it when it's ready", label_ko:"준비되면 출시",
        hint:"No quick cash · team rests, condition recovers a little",
        hint_ko:"즉석 현금 없음 · 팀이 쉬고 컨디션 소폭 회복",
        apply:(s,log)=>{ (s.roster||[]).forEach(x=>x.stamina=clamp(x.stamina+8,0,100));
          log(tr(`Told the partner it ships when it's ready. The team exhales. Condition recovers.`,
                 `준비되면 낸다고 파트너에게 통보. 팀이 한숨 돌림. 컨디션 회복.`),"good"); } }
    ] },

  // 5) an INFLUENCER collab offer
  { id:"influencer", weight:4, cond:s=>s.titles.length>0 && s.cash>220,
    title:"An influencer offers a collab", title_ko:"인플루언서 협업 제안",
    body:"A popular creator will do a sponsored showcase of a title for $200 up front. Good odds, not a sure thing.",
    body_ko:"인기 크리에이터가 작품 하나를 선입금 $200에 협찬 쇼케이스 해주겠다고 함. 확률은 좋지만 확실친 않음.",
    choices:[
      { label:"Pay for the collab ($200)", label_ko:"협업 결제 ($200)", need:200,
        hint:"−$200 · strong hype + short viral burst on a title",
        hint_ko:"−$200 · 작품에 강한 화제성 + 짧은 떡상",
        apply:(s,log)=>{ s.cash-=200; const t=[...s.titles].sort((a,b)=>b.players-a.players)[0];
          t.hype=clamp(t.hype+1.0,0.3,CONFIG.HYPE_MAX); t.viralDays=3; t.players=Math.round(t.players*1.1);
          log(tr(`Sponsored a creator to showcase "${t.base.name}". The clip is landing well.`,
                 `크리에이터에게 "${t.base.name}" 쇼케이스 협찬. 영상 반응이 좋음.`),"good"); } },
      { label:"Decline", label_ko:"거절",
        hint:"Keep the $200 for something surer",
        hint_ko:"$200은 더 확실한 데 쓰려고 아낌",
        apply:(s,log)=>{ log(tr(`Passed on the collab. Spending it where it's surer.`,
                                 `협업 거절. 더 확실한 곳에 쓰기로.`),"info"); } }
    ] },

  // 6) TAX season — pay clean vs chase loopholes (a gamble)
  { id:"tax", weight:3, cond:s=>s.cash>400 && s.day>14,
    title:"Tax season", title_ko:"세금 신고 철",
    body:"The taxman cometh. Pay it clean, or let a shady accountant 'optimize' it — and hope you're not the one who gets audited.",
    body_ko:"세무서가 움직인다. 깔끔하게 낼까, 아니면 수상한 회계사한테 '최적화'를 맡기고 — 세무조사만 안 걸리길 빌까.",
    choices:[
      { label:"Pay it clean", label_ko:"깔끔하게 납부",
        hint:"−10% of cash · Rep +1 (clean books)",
        hint_ko:"현금의 −10% · 평판 +1 (투명한 장부)",
        apply:(s,log)=>{ const tax=Math.round(clamp(s.cash*0.10,20,400)); s.cash-=tax; s.rep+=1;
          log(tr(`Paid ${money(tax)} in taxes, above board. Accountants sleep well. Rep +1.`,
                 `세금 ${money(tax)} 정직하게 납부. 회계사도 발 뻗고 잠. 평판 +1.`),"info"); } },
      { label:"Chase the loopholes", label_ko:"절세 꼼수 노리기",
        hint:"Pay far less · but a real chance of an audit (Rep −2)",
        hint_ko:"훨씬 적게 냄 · 대신 세무조사 위험 (평판 −2)",
        apply:(s,log)=>{ const tax=Math.round(clamp(s.cash*0.10,20,400)); const paid=Math.round(tax*0.3); s.cash-=paid;
          if(Math.random()<0.4){ s.rep=Math.max(0,s.rep-2);
            log(tr(`Got 'creative' with the taxes and paid only ${money(paid)} — then got audited. Rep −2.`,
                   `세금에 '창의력'을 발휘해 ${money(paid)}만 냄 — 그리고 세무조사. 평판 −2.`),"bad"); }
          else { log(tr(`Shaved the tax bill down to ${money(paid)}. No knock at the door. This time.`,
                        `세금을 ${money(paid)}로 깎음. 문 두드리는 사람 없음. 이번엔.`),"good"); } } }
    ] },

  // 7) fans demand a SEQUEL to a well-reviewed title
  { id:"sequel", weight:3, cond:s=>s.cash>450 && s.titles.some(t=>t.rating>=70),
    title:"Fans are begging for a sequel", title_ko:"팬들이 속편을 애원함",
    body:"One of your titles reviewed great and the fans want more. A partner studio will build the follow-up — if you fund it ($400).",
    body_ko:"네 작품 하나가 평점 대박이라 팬들이 더 원함. 파트너 스튜디오가 후속작을 만들어 주겠대 — 네가 $400 대면.",
    choices:[
      { label:"Greenlight the sequel ($400)", label_ko:"속편 승인 ($400)", need:400,
        hint:"−$400 · a strong new game enters your vault, Rep +1",
        hint_ko:"−$400 · 강한 새 게임이 금고에 들어옴, 평판 +1",
        apply:(s,log)=>{ s.cash-=400; s.rep+=1;
          const g=genGame({minQ:78}); g.name = g.name+" 2"; s.vault.push(g);
          log(tr(`Greenlit a sequel — "${g.name}" is in the vault, riding its predecessor's goodwill. Rep +1.`,
                 `속편 승인 — "${g.name}" 가 금고에. 전작의 호감을 등에 업음. 평판 +1.`),"good"); } },
      { label:"Not yet", label_ko:"아직은 아냐",
        hint:"No spend; maybe later",
        hint_ko:"지출 없음; 나중에 할 수도",
        apply:(s,log)=>{ log(tr(`Shelved the sequel for now. Don't want to dilute a good thing.`,
                                 `속편은 일단 보류. 좋은 걸 희석하고 싶지 않음.`),"info"); } }
    ] },

  // 8) a rival tries to POACH one of your staff
  { id:"poach", weight:3, cond:s=>(s.roster||[]).length>0,
    title:"A rival is poaching your staff", title_ko:"경쟁사가 직원을 빼가려 함",
    body:"A better-funded studio dangled an offer at one of your team. Counter it, or let them chase the bigger paycheck.",
    body_ko:"자금 빵빵한 스튜디오가 네 팀원 하나에게 제안을 흔들어댐. 맞불을 놓을까, 아니면 더 큰 월급을 좇게 보내줄까.",
    choices:[
      { label:"Counter-offer ($250)", label_ko:"역제안 ($250)", need:250,
        hint:"−$250 · they stay, and feel valued (condition up)",
        hint_ko:"−$250 · 남고, 인정받았다고 느낌 (컨디션 상승)",
        apply:(s,log)=>{ s.cash-=250; const x=(s.roster||[])[0]; if(x) x.stamina=clamp(x.stamina+15,0,100);
          log(tr(`Matched the rival's offer. They're staying — and clearly relieved.`,
                 `경쟁사 제안을 맞춤. 남기로 함 — 눈에 띄게 안도함.`),"good"); } },
      { label:"Wish them well", label_ko:"잘 가라고 보내줌",
        hint:"Lose one staffer (saves their salary) · no bad blood",
        hint_ko:"직원 한 명 떠남 (급여 절약) · 감정 상함 없음",
        apply:(s,log)=>{ const x=(s.roster||[]).shift();
          const nm = x ? (STAFF[x.role] ? L(STAFF[x.role],"name") : x.role) : "";
          log(tr(`Let a ${nm} go to the bigger studio. Fewer hands, lighter payroll.`,
                 `${nm} 를 더 큰 스튜디오로 보냄. 일손은 줄고, 급여 부담도 줆.`),"warn"); } }
    ] }
];

/* ---- i18n: English-first, KO toggle -------------------------------------- */
const I18N = {
  en: {
    title:"PUBLISHER TYCOON", sub:"dig up gems · pick a store · set a price · go viral",
    cash:"Cash", net:"Net Worth", day:"Day", titles:"Titles", rep:"Rep",
    tabOffice:"Office", tabDash:"Dashboard", tabMarket:"Marketplace", next:"Next Day ▶", auto:"Auto ⏩",
    portfolio:"Your Portfolio", empty:"No published titles yet. Hit the Marketplace and buy some junk.",
    players:"players", rating:"rating", perday:"/day", total:"earned", onplat:"on",
    market:"Discovery Market", buy:"Buy", est:"est. quality", price:"ask",
    publish:"Publish", pickPlat:"Choose a store:", priceModel:"Pricing:", free:"Free + Ads",
    paid:"Paid $", promo:"Marketing pushes:", go:"Launch!", cancel:"Cancel", owned:"Unpublished (in vault)",
    locked:"LOCKED — need net worth", pushMore:"Promote", news:"News Ticker", you:"vault",
    decisionTag:"DECISION", decisionNeed:"need",
    /* procedural quality axes, traits, trends, genre-fit */
    qualityH:"quality", axFun:"Fun", axPolish:"Polish", axGfx:"Graphics", axOrig:"Original",
    traitsH:"Traits", traitLocked:"? hidden — reveals when you own it", traitScout:"scouted 🔍",
    trendH2:"This Week's Trends", trendHot:"HOT", trendRising:"rising", trendCold:"cooling",
    trendFlat:"Market's flat this week — no strong trends.",
    trendWhy:"Hot genres earn more, cooling genres earn less. Match your store to the game's genre.",
    platFit:"genre fit", fitHi:"great fit", fitMid:"ok fit", fitLo:"poor fit",
    priceHintL:"sweet spot ≈", priceHintSub:"best for this genre on this store",
    detail:"Title Detail", close:"Close", days:"days live", model:"model", fee:"store cut",
    reach:"reach", vaultTitle:"Unpublished Vault", publishBtn:"Publish ▸", confirmReset:"Wipe save and restart?",
    reset:"Reset", relist:"relist soon", sold:"you own it — now publish it",
    server:"server", revwk:"revenue", netwk:"net", perwk:"/wk", update:"Update",
    shutdown:"Shut Down", confirmShut:"Delist this title? Stops the bleed, small rep hit.",
    bleeding:"BLEEDING — losing money", healthy:"profitable",
    office:"Office", rent:"rent", fixed:"fixed", capacity:"capacity", upgrade:"Upgrade office",
    staff:"Staff", hire:"Hire", fire:"Dismiss", salary:"salary", capFull:"Office full — upgrade for more slots",
    maxOffice:"Top-tier office",
    /* staff / team management */
    tabStaff:"Staff", hireH:"Hire Staff", rosterH:"Your Team", effect:"effect",
    staffCap:"desks", staffFull:"No free desks — move to a bigger office",
    manageStaff:"👥 Manage team", noStaffYet:"No staff yet. Hiring is simple: pick a role, pay a salary, get its effect.",
    roleHas:"on team", salaryWk:"/wk",
    working:"Working", restingL:"Resting", restBtn:"Rest", backToWork:"Work",
    condition:"Condition", tired:"tired", exhausted:"exhausted",
    restNote:"Resting staff recover condition but give no effect that day.",
    staminaLock:"Condition & rest unlock once your team passes 9 — needs the big office.",
    staminaUnlockToast:"Your team passed 9 — condition & rest management is now on.",
    staminaUnlockLog:"TEAM GREW: you passed 9 staff. Don't grind them down — condition & rest management is now on. Rested people do better work.",
    /* welfare amenities */
    tabWelfare:"Welfare", welfareH:"Office Welfare", welfareSlots:"installed",
    welfareIntro:"Welfare is productivity. Installed perks help your team recover condition faster and make fewer tired mistakes — it matters most once your team grows and starts to tire (9+ staff), but a kinder office also helps a small team bounce back after a rough week.",
    welfareInstall:"Install", welfareInstalled:"✔ Installed", welfareFull:"No free slot — upgrade the office for more",
    welfareBought:"installed — your team feels it",
    fxRecover:"condition recovery", fxMistake:"fewer tired slips", fxPerDay:"/day",
    mistakeLog:"TIRED SLIP: an exhausted {R} let a bug through on \"{N}\". Reviews dipped — let people rest.",
    cmSaveLog:"Your Community Manager got ahead of it — the blow-up fizzled. No rep lost.",
    notEnough:"Not enough cash — need", needFor:"Need", launchNeed:"Need", or:"or",
    bankruptH:"BANKRUPT", bankruptBody:"You stayed below {X} for too long. The bank foreclosed and sold the office furniture. Game over, mogul.",
    restart:"Start Over", inRed:"IN THE RED — pay this down or go bankrupt", insolvent:"INSOLVENT",
    daysLeft:"days to bankruptcy", repPerksH:"Reputation perks", repFeeOff:"store cut",
    repNext:"next store at rep", repMaxed:"all stores open", repNone:"build rep from hits & clean titles",
    trendH:"Net Worth Trend", chPlayers:"Players / day", chPeak:"peak", chNow:"now", chNoData:"play a few days to chart it",
    /* safe first pick */
    safePick:"SAFE FIRST PICK", safeHint:"cheap, decent — a good first buy",
    /* hint banner */
    hintH:"NEXT", hintBuy:"Buy a cheap game in the Marketplace.",
    hintPublish:"You own a game — publish it (pick a store & price).",
    hintNext:"Titles are live — hit Next Day and watch the money.",
    hintBleed:"A title is bleeding cash — promote/update it, or shut it down.",
    hintLoan:"Out of cash and games — take a loan to get back in.",
    hintDebt:"Debt is piling up — pay it down before interest buries you.",
    /* coach / tutorial */
    coachSkip:"Skip", coachNext:"Got it", coachDone:"Finish",
    coach0:"① Open your PC (💻 button or the monitor), go to Market, BUY a cheap game.",
    coach1:"② Open the My Titles tab and PUBLISH it.",
    coach2:"③ Pick a store, set Free or a price, then LAUNCH.",
    coach3:"④ Click NEXT DAY to let it earn.",
    coach4:"⑤ Check the Overview tab — that's your first revenue. You've got it!",
    /* loan UI */
    loanBtn:"Bank 💰", loanH:"The Bank", loanSub:"Borrow now, repay with daily interest.",
    loanTake:"Borrow", loanOwe:"You owe", loanRate:"daily interest", loanDebt:"Debt",
    loanRepay:"Repay", loanLocked:"Locked — need net worth", loanCapped:"Too much debt already",
    loanTaken:"Loan approved", loanRepaid:"Repaid", loanInterest:"interest",
    /* PC / retro-browser UI */
    pcTitle:"Publisher OS", pcBtn:"PC", pcOpen:"Open PC", monitorHint:"click the monitor to open your PC",
    tabOverview:"Overview", tabRealEstate:"Real Estate", tabMyTitles:"My Titles", tabBank:"Bank",
    ovH:"At a Glance", back:"◀ Back",
    reBuildings:"Offices & Buildings", reCurrent:"CURRENT", reOwned:"owned",
    reMoveIn:"Move in", reNeedPrev:"unlock the previous office first",
    /* status board */
    boardH:"Status Board", boardToday:"Today", boardTitlesH:"My Titles",
    boardNoTitles:"No live titles yet.", boardRent:"office", boardDayDash:"— run a day —",
    /* ---- WORK LIFECYCLE ---- */
    lcStageH:"lifecycle", lcLaunch:"launch spike", lcSustained:"sustained",
    lcTail:"long tail", lcDecline:"declining", lcRetired:"retired",
    saleBtn:"Sale", portBtn:"Port", sequelBtn:"Sequel",
    saleHintA:"−30% price for a few days · a burst of sales, thinner margin",
    portHintA:"launch on a new store · fresh audience, new lifecycle",
    sequelHintA:"a strong new game seeded from this one's fanbase & traits",
    onSale:"ON SALE", saleActive:"on sale", saleCooldown:"sale cooling down",
    portPick:"Port to which store?", portNoStore:"Already on every store you can reach",
    confirmSequel:"Greenlight a sequel? A strong new game enters your vault.",
    lcExtendH:"Extend its life", lcDiminish:"(diminishing returns)",
    saleToast:"Sale is live — sales spiking", portToast:"Ported to a new store",
    sequelToast:"Sequel greenlit — it's in your vault", portedTag:"ported",
    /* ---- RIVALS ---- */
    rivalContested:"⚡ RIVAL BID", rivalContestHint:"a rival wants this — buy now or lose it (price includes the bidding war)",
    rivalEyeing:"is circling the market", rivalSnatched:"signed", rivalGrabbed:"beat you to",
    rivalLaunch:"is launching a", rivalTitle:"title this week", rivalBuried:"⚠ RIVAL COMPETITION",
    rivalBuriedHint:"a rival just dropped a same-genre title — yours is getting buried this week",
    rivalNewsH:"Rival Watch",
    /* ---- GOALS / AWARDS / ENDING / PRESTIGE ---- */
    goalsH:"Goals", goalValuation:"Studio valuation", goalAwards:"Trophies won",
    goalDominate:"Hits in one genre", goalDone:"✔ done",
    awardsH:"🏆 Annual Awards", awardYear:"Year", awardBestSeller:"Best-Selling Title",
    awardTopRated:"Highest-Rated Title", awardNone:"no eligible titles this year",
    awardClose:"Continue", trophiesL:"Trophies",
    winH:"🎉 YOU WON", endingBody:"You built a studio that matters. The scene knows your name.",
    endingVia:"Won by", prestigeBtn:"Prestige ↻ (new run, permanent bonus)",
    prestigeInfo:"Start over with a permanent head start that grows each prestige.",
    prestigeLvl:"Prestige", keepPlaying:"Keep playing",
    /* ---- audio / juice (sound, daily settlement, weekly card) ---- */
    muteOn:"🔇 Sound off", muteOff:"🔊 Sound on",
    weeklyH:"📊 Weekly Report", weekLbl:"Week", weeklyIncome:"Income", weeklyExpenses:"Expenses",
    weeklyNet:"Net", weeklyNote:"notable this week", weeklyNone:"a quiet week — nothing blew up",
    weeklyClose:"Continue", weeklyBest:"Top earner", weeklyHits:"big hits", weeklyTap:"tap to continue",
    settleBigHit:"대박! BIG HIT"
  },
  ko: {
    title:"퍼블리셔 타이쿤", sub:"원석 발굴 · 스토어 고르고 · 가격 매기고 · 떡상",
    cash:"현금", net:"순자산", day:"일차", titles:"작품", rep:"평판",
    tabOffice:"사무실", tabDash:"대시보드", tabMarket:"마켓", next:"다음 날 ▶", auto:"자동 ⏩",
    portfolio:"내 포트폴리오", empty:"아직 출시작 없음. 마켓에서 싸구려부터 사와.",
    players:"플레이어", rating:"평점", perday:"/일", total:"누적", onplat:"스토어",
    market:"발굴 마켓", buy:"구매", est:"추정 품질", price:"호가",
    publish:"출시하기", pickPlat:"스토어 선택:", priceModel:"가격 방식:", free:"무료+광고",
    paid:"유료 $", promo:"마케팅 횟수:", go:"출시!", cancel:"취소", owned:"미출시(금고)",
    locked:"잠김 — 필요 순자산", pushMore:"홍보", news:"뉴스 티커", you:"금고",
    decisionTag:"결정", decisionNeed:"필요",
    /* 절차적 품질 축·숨은 특성·트렌드·장르 궁합 */
    qualityH:"품질", axFun:"재미", axPolish:"완성도", axGfx:"그래픽", axOrig:"독창성",
    traitsH:"숨은 특성", traitLocked:"? 사면 공개됨", traitScout:"감정됨 🔍",
    trendH2:"이번 주 트렌드", trendHot:"인기", trendRising:"상승", trendCold:"식는 중",
    trendFlat:"이번 주는 잠잠 — 뚜렷한 트렌드 없음.",
    trendWhy:"인기 장르는 더 벌고 식는 장르는 덜 벎. 게임 장르에 맞는 스토어를 골라.",
    platFit:"장르 궁합", fitHi:"찰떡 궁합", fitMid:"무난", fitLo:"안 맞음",
    priceHintL:"적정가 ≈", priceHintSub:"이 스토어·장르에서 가장 잘 팔리는 가격대",
    detail:"작품 상세", close:"닫기", days:"출시 경과(일)", model:"방식", fee:"스토어 수수료",
    reach:"도달", vaultTitle:"미출시 금고", publishBtn:"출시 ▸", confirmReset:"저장 지우고 처음부터?",
    reset:"초기화", relist:"곧 재입고", sold:"구매 완료 — 이제 출시해봐",
    server:"서버비", revwk:"수익", netwk:"순익", perwk:"/주", update:"업데이트",
    shutdown:"서비스 종료", confirmShut:"이 작품 내릴까? 적자는 멈추지만 평판 살짝 깎임.",
    bleeding:"적자 — 돈 새는 중", healthy:"흑자",
    office:"사무실", rent:"임대료", fixed:"고정비", capacity:"수용", upgrade:"사무실 업그레이드",
    staff:"직원", hire:"고용", fire:"해고", salary:"급여", capFull:"사무실 꽉 참 — 업그레이드 필요",
    maxOffice:"최고 등급 사무실",
    /* staff / team management */
    tabStaff:"직원", hireH:"직원 고용", rosterH:"우리 팀", effect:"효과",
    staffCap:"책상", staffFull:"빈 책상 없음 — 더 큰 사무실로 이사",
    manageStaff:"👥 직원 관리", noStaffYet:"아직 직원 없음. 고용은 단순함: 역할 고르고, 급여 주고, 효과 받기.",
    roleHas:"명", salaryWk:"/주",
    working:"근무 중", restingL:"휴식 중", restBtn:"휴식", backToWork:"복귀",
    condition:"컨디션", tired:"지침", exhausted:"탈진",
    restNote:"쉬는 직원은 컨디션을 회복하지만 그날은 효과가 없음.",
    staminaLock:"직원이 9명을 넘으면 컨디션·휴식 관리가 열림 — 큰 사무실 필요.",
    staminaUnlockToast:"직원이 9명을 넘었어요 — 이제 컨디션·휴식 관리가 시작됩니다.",
    staminaUnlockLog:"팀 확장: 직원 9명을 넘었어요. 갈아넣지 말고 쉬게 하면 더 잘합니다 — 이제 컨디션·휴식 관리가 시작됩니다.",
    /* welfare amenities */
    tabWelfare:"복지", welfareH:"사무실 복지", welfareSlots:"설치",
    welfareIntro:"복지는 곧 능률. 설치한 복지 시설은 직원들이 컨디션을 더 빨리 회복하고 피로로 인한 실수를 덜 하게 해줍니다 — 팀이 커져 지치기 시작하는 9명 이상부터 특히 효과가 크지만, 사무실이 따뜻하면 작은 팀도 힘든 한 주 뒤에 더 빨리 회복합니다.",
    welfareInstall:"설치", welfareInstalled:"✔ 설치됨", welfareFull:"빈 자리 없음 — 사무실을 업그레이드하면 늘어남",
    welfareBought:"설치 완료 — 팀이 체감함",
    fxRecover:"컨디션 회복", fxMistake:"피로 실수 감소", fxPerDay:"/일",
    mistakeLog:"피로 실수: 탈진한 {R} 가 \"{N}\" 에 버그를 흘림. 평점 하락 — 좀 쉬게 하자.",
    cmSaveLog:"커뮤니티 매니저가 미리 손을 써서 사태가 가라앉음. 평판 안 깎임.",
    notEnough:"현금 부족 — 필요", needFor:"필요", launchNeed:"필요", or:"또는",
    bankruptH:"파산", bankruptBody:"{X} 아래에 너무 오래 머물렀어. 은행이 압류하고 사무실 집기까지 팔아버렸음. 게임 오버.",
    restart:"다시 시작", inRed:"적자 — 갚지 않으면 파산", insolvent:"지급불능",
    daysLeft:"일 뒤 파산", repPerksH:"평판 혜택", repFeeOff:"스토어 수수료",
    repNext:"다음 스토어 평판", repMaxed:"모든 스토어 개방", repNone:"대박·깔끔한 작품으로 평판을 쌓자",
    trendH:"순자산 추이", chPlayers:"플레이어 / 일", chPeak:"최고", chNow:"지금", chNoData:"며칠 해보면 그래프가 생겨",
    /* safe first pick */
    safePick:"추천 첫 작품", safeHint:"싸고 괜찮음 — 첫 구매로 딱",
    /* hint banner */
    hintH:"지금 할 일", hintBuy:"마켓에서 싼 게임 하나 사기.",
    hintPublish:"게임이 있어 — 출시해봐 (스토어·가격 정하기).",
    hintNext:"작품이 돌아가는 중 — 다음 날 눌러서 수익 확인.",
    hintBleed:"적자 작품이 있어 — 홍보/업데이트 하거나, 내려버리기.",
    hintLoan:"현금도 게임도 없음 — 대출로 재기하기.",
    hintDebt:"빚이 쌓이는 중 — 이자에 묻히기 전에 갚자.",
    /* coach / tutorial */
    coachSkip:"건너뛰기", coachNext:"알았어", coachDone:"끝!",
    coach0:"① PC를 열어(💻 버튼 또는 모니터) 마켓에서 싼 게임 하나 사기.",
    coach1:"② '내 작품' 탭을 열어서 출시!",
    coach2:"③ 스토어 고르고, 무료/가격 정하고, 출시!",
    coach3:"④ '다음 날'을 눌러서 돈을 벌어보자.",
    coach4:"⑤ '개요' 탭 확인 — 그게 네 첫 수익이야. 이제 감 잡았지!",
    /* loan UI */
    loanBtn:"은행 💰", loanH:"은행", loanSub:"지금 빌리고, 매일 이자 붙여 갚기.",
    loanTake:"대출받기", loanOwe:"갚을 돈", loanRate:"일 이자", loanDebt:"빚",
    loanRepay:"상환", loanLocked:"잠김 — 필요 순자산", loanCapped:"빚이 이미 너무 많음",
    loanTaken:"대출 승인", loanRepaid:"상환함", loanInterest:"이자",
    /* PC / retro-browser UI */
    pcTitle:"퍼블리셔 OS", pcBtn:"PC", pcOpen:"PC 열기", monitorHint:"모니터를 눌러 PC 열기",
    tabOverview:"개요", tabRealEstate:"부동산", tabMyTitles:"내 작품", tabBank:"은행",
    ovH:"한눈에 보기", back:"◀ 뒤로",
    reBuildings:"사무실 · 건물", reCurrent:"현재", reOwned:"보유",
    reMoveIn:"입주", reNeedPrev:"이전 사무실부터 열어야 함",
    /* status board */
    boardH:"현황판", boardToday:"오늘", boardTitlesH:"내 작품",
    boardNoTitles:"아직 출시작 없음.", boardRent:"사무실", boardDayDash:"— 하루 돌려봐 —",
    /* ---- 작품 수명 ---- */
    lcStageH:"수명", lcLaunch:"출시 급상승", lcSustained:"안정기",
    lcTail:"롱테일", lcDecline:"하락", lcRetired:"은퇴",
    saleBtn:"세일", portBtn:"이식", sequelBtn:"속편",
    saleHintA:"며칠간 가격 −30% · 판매 폭증, 마진은 얇아짐",
    portHintA:"새 스토어에 출시 · 새 관객, 수명 리셋",
    sequelHintA:"이 작품의 팬층·특성을 물려받은 강한 새 게임",
    onSale:"세일 중", saleActive:"세일 중", saleCooldown:"세일 재충전 중",
    portPick:"어느 스토어로 이식할까?", portNoStore:"갈 수 있는 스토어엔 이미 다 있음",
    confirmSequel:"속편을 승인할까? 강한 새 게임이 금고에 들어옴.",
    lcExtendH:"수명 늘리기", lcDiminish:"(쓸수록 효과 체감)",
    saleToast:"세일 시작 — 판매 급증", portToast:"새 스토어로 이식됨",
    sequelToast:"속편 승인 — 금고에 들어옴", portedTag:"이식됨",
    /* ---- 라이벌 ---- */
    rivalContested:"⚡ 경쟁 입찰", rivalContestHint:"라이벌이 노리는 중 — 지금 사야 안 뺏김 (가격에 입찰 경쟁 포함)",
    rivalEyeing:"가 마켓을 노리는 중", rivalSnatched:"계약함", rivalGrabbed:"에게 선수 뺏김",
    rivalLaunch:"가 이번 주", rivalTitle:"작품을 출시함", rivalBuried:"⚠ 경쟁작 등장",
    rivalBuriedHint:"라이벌이 같은 장르 작품을 막 냄 — 이번 주 네 작품이 묻히는 중",
    rivalNewsH:"라이벌 동향",
    /* ---- 목표 / 시상식 / 엔딩 / 프레스티지 ---- */
    goalsH:"목표", goalValuation:"스튜디오 가치(순자산)", goalAwards:"수상 트로피",
    goalDominate:"한 장르 히트작", goalDone:"✔ 달성",
    awardsH:"🏆 연말 시상식", awardYear:"연차", awardBestSeller:"올해의 최다 판매작",
    awardTopRated:"올해의 최고 평점작", awardNone:"올해 자격 작품 없음",
    awardClose:"계속", trophiesL:"트로피",
    winH:"🎉 승리", endingBody:"의미 있는 스튜디오를 세웠어. 업계가 네 이름을 안다.",
    endingVia:"달성 조건", prestigeBtn:"프레스티지 ↻ (새 판, 영구 보너스)",
    prestigeInfo:"영구 보너스를 안고 처음부터 — 프레스티지할수록 커짐.",
    prestigeLvl:"프레스티지", keepPlaying:"계속하기",
    /* ---- 사운드 / 연출 (소리·일일 정산·주간 결산) ---- */
    muteOn:"🔇 소리 꺼짐", muteOff:"🔊 소리 켜짐",
    weeklyH:"📊 주간 결산", weekLbl:"주차", weeklyIncome:"수입", weeklyExpenses:"지출",
    weeklyNet:"순익", weeklyNote:"이번 주 주요 사건", weeklyNone:"조용한 한 주 — 큰 일 없었음",
    weeklyClose:"계속", weeklyBest:"최고 수익작", weeklyHits:"대박", weeklyTap:"눌러서 계속",
    settleBigHit:"대박! 떡상"
  }
};
