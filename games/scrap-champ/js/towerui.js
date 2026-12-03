// 탑 화면 (design/tower.md 1·2·6절, plan T4·T5·T8 의 서버 없는 부분). 규칙은 js/tower.js, 로봇은 js/towerbots.js.
// 입구(로비) → 층 대결 → (이기면) 층 사이 정비 한 번 → … → 5층 층지기 → 저장점. 지면 묶음 첫 층부터.
// 화면은 가만히 있는 패널(움직임은 싸움·정비 같은 사건 때만). 탑 이름 글자는 TOWER_NAME 한 곳에서만 온다.
import { SLOTS, SLOT_NAME, PARTS } from './data.js';
import { SCRAP } from './scrap.js';
import { mergeFloors } from './tower_net.js';
import { TOWER_NAME, CLASS_NAME, TOWER_PAINTS, TOWER_TITLES, classOf, classCap, towerState, sigOf, blockFloors, startRun, runValid, runFloor, floorWon, floorLost, floorPrize, repairTime, roundSecs, towerTitle, recommendStyle, defenseReport, BLOCK } from './tower.js';
import { weekNo } from './towerbots.js';
import { exportBuild, validateEntry, ghostCfg, TV, PAINTS, BN_A, BN_B, botNameOf, GHOST_STYLES } from './ghost.js';

export const TVER = '?v=20261202a'; // 탑 그림(tools/build_tower.py)을 바꾸면 올림
const STYLE_NAME = {
  rusher: ['돌격형', 'Rusher', '계속 밀고 들어감', 'keeps pushing in'], speedy: ['속도형', 'Speedy', '치고 빠짐', 'hit and run'],
  turtle: ['수비형', 'Turtle', '막고 버티다 한 방', 'blocks, then hits'], counter: ['반격형', 'Counter', '헛치면 받아침', 'punishes whiffs'], boss: ['강타형', 'Slugger', '', ''],
};
// 그림이 없거나 안 받아지면 점선 「그림 준비 중」 칸 (새 그림을 코드로 그리지 않음)
const WANT = `this.outerHTML='<span class=&quot;twant&quot;>그림 준비 중</span>'`;
const pic = (src, cls) => `<img class="${cls}" src="${src}${TVER}" alt="" onerror="${WANT}">`;

export function initTower(A) {
  const T = A.T, $ = s => A.ui.querySelector(s);
  const tw = () => towerState(A.getSave());
  // 서버(없어도 됨). 꺼져 있거나 못 닿으면 전부 조용히 넘어가고 넣어 둔 로봇으로 논다.
  const net = A.net || { on: false, cached: () => null, stale: () => false };
  let tick = 0, retried = false;
  const inLobby = n => n === tick && !!A.ui.querySelector('.tfloors');
  // 층 목록 = 넣어 둔 로봇 + (받아 둔 것이 있으면) 사람 로봇. only = 이 묶음을 시작할 때 있던 사람 로봇만(도중에 상대가 안 바뀜)
  const floorsFor = (t, cls, block, week, only) => { const c = net.cached(cls, block, week); return mergeFloors(blockFloors(t, cls, block, week), c ? c.floors : [], only); };
  const who = fl => fl.human ? `🌍 ${fl.name} · ` : '';
  const name = () => T(...TOWER_NAME);
  const badge = (n = 64, cls = 'tbadge') => pic(`assets/badges/badge_tower_${n}.webp`, cls);
  const ghostIcon = (cls = 'tghost') => pic('assets/icons/icon_ghost.webp', cls);
  const face = (fl, cls = 'tface') => fl.face ? pic(`assets/faces/${fl.face}.webp`, cls) : '';
  const oppParts = fl => ghostCfg(fl.build);
  const styleTxt = st => T(STYLE_NAME[st][0], STYLE_NAME[st][1]);
  const here = () => {                     // 지금 내 로봇으로 보는 탑: 체급·묶음·이어 오르기
    const s = A.getSave(), t = tw(), wt = A.robotWeight(), cls = classOf(wt), week = weekNo();
    const sig = sigOf(A.eqParts(), s.attach, s.custom), resume = runValid(t.run, cls, sig, week);
    const block = resume ? t.run.block : (t.cp[cls] || 0);
    return { s, t, wt, cls, week, sig, resume, block, at: resume ? t.run.i : 0 };
  };
  const drawBot = (cn, fl, scale) => { const c = oppParts(fl); A.preview(cn, () => c.parts, scale, { f: -1, paint: fl.paint, attach: c.attach, still: true }); };

  // ── 로비
  function lobby(note = '') {
    A.setMode('menu');
    const h = here(), t = h.t;
    if (!h.cls) {
      A.overlay(`<div class="thead">${badge()}<h2>${name()}</h2></div>
        <p class="warn">⚖ ${T(`로봇이 너무 무거워요(${h.wt.toFixed(1)}kg). 탑은 26kg 까지. 차고에서 고철을 떼고 오세요.`, `Your robot is too heavy (${h.wt.toFixed(1)}kg). The tower allows up to 26kg.`)}</p>
        <div class="row"><button id="bk">${T('나가기', 'Leave')}</button></div>`, 'towerp');
      $('#bk').onclick = A.leave; return;
    }
    const myTick = ++tick;
    const floors = floorsFor(t, h.cls, h.block, h.week, h.resume ? (t.run.hum || []) : null), first = floors[0].f, nextF = floors[h.at].f;
    const anyHuman = floors.some(fl => fl.human);
    const stale = t.run && !h.resume;   // 로봇·체급·주가 바뀜 → 그 묶음은 첫 층부터
    const cards = floors.map((fl, i) => `<div class="tfl ${i < h.at ? 'done' : i === h.at ? 'next' : ''} ${fl.keeper ? 'keeper' : ''}" data-fl="${i}">
        <b class="tfn">${fl.f}${T('층', 'F')}</b>${fl.keeper ? face(fl) : ''}
        <canvas width="116" height="124"></canvas>
        <span class="tname">${fl.human ? ghostIcon('tghost sm') : ''}${T(...fl.robot)}</span>
        <small>${fl.keeper ? `${T('층지기', 'Keeper')} · ${T(...fl.owner)}` : who(fl) + styleTxt(fl.style)}</small>
        ${i < h.at ? '<i class="tok">✓</i>' : ''}</div>`).join('');
    const nextColor = TOWER_PAINTS[t.colors], title = towerTitle(t), nextTitle = TOWER_TITLES.find(n => !t.titles[n]);
    const mine = t.entry[h.cls], posted = mine && (mine.up || !net.on);
    A.overlay(`<div class="thead">${badge()}<div><h2>${name()}</h2>
        <p class="tcls">${A.iconImg('icon_weight', 'wt')}${T(...CLASS_NAME[h.cls])} · ${T('한도', 'cap')} ${classCap(h.cls)}kg · ${T('내 무게', 'Yours')} ${h.wt.toFixed(1)}kg${title ? ` · <span class="tag">${T(...title)}</span>` : ''}</p></div>
        <div class="tbest">${[1, 2, 3].map(c => `<span class="${c === h.cls ? 'on' : ''}">${T(CLASS_NAME[c][0].replace(' 체급', ''), CLASS_NAME[c][1].replace(' class', ''))} <b>${t.best[c] || 0}</b>${T('층', 'F')}</span>`).join('')}<em>${T('최고 층', 'Best floor')}</em></div></div>
      <p class="dim">${T('층마다 다른 로봇이 서 있어요. 같은 체급끼리만 만나요. 5층이 한 묶음 — 묶음 안에서는 고장이 이어지고, 5층째는 층지기. 지면 묶음 첫 층부터.', 'A different robot waits on every floor, same weight class only. Floors come in blocks of 5: damage carries over inside a block, a keeper guards the 5th. Lose and you restart the block.')}</p>
      ${note ? `<p class="warn">${note}</p>` : stale ? `<p class="warn">${T('로봇(또는 주)이 바뀌어서 이 묶음은 첫 층부터 다시 올라요.', 'Your robot (or the week) changed, so this block restarts from its first floor.')}</p>` : ''}
      <div class="tfloors">${cards}</div>
      <p class="trew">🎁 ${T('층 상금', 'Floor prize')} ${A.money(floorPrize(nextF))}${nextColor ? ` · ${T('이 묶음을 깨면 스프레이 색', 'Clear this block for spray colour')} <i class="tsw" style="background:${nextColor.c}"></i>${T(...nextColor.name)}` : ''}${nextTitle ? ` · ${nextTitle}${T('층에서 칭호', 'F: title')}` : ''}</p>
      <div class="row"><button class="big" id="tgo">▶ ${h.at ? T(`${nextF}층 이어 오르기`, `Continue at F${nextF}`) : T(`${first}층부터 오르기`, `Climb from F${first}`)}</button>
        <button id="treg">${ghostIcon('tghost sm')}${posted ? T('내 로봇 세워 둠 ✓', 'My robot is posted ✓') : T('내 로봇도 탑에 세우기', 'Post my robot too')}</button>
        <button id="tboard">🏆 ${T('최고 층 순위', 'Best floors')}</button>
        <button id="bk">${T('나가기', 'Leave')}</button></div>
      <p class="dim tnote">${ghostIcon('tghost sm')}🌍 ${anyHuman ? T('= 다른 사람이 조립한 로봇(조종은 컴퓨터). 표시 없는 층은 우리가 넣어 둔 로봇.', '= a robot someone else built (the computer pilots it). Unmarked floors are our bundled robots.') : net.on ? T('= 다른 사람이 조립한 로봇. 이 묶음에는 아직 없어서 우리가 넣어 둔 로봇이 나와요.', '= a robot someone else built. None for this block yet, so our bundled robots appear.') : T('= 다른 사람이 조립한 로봇. 지금은 우리가 넣어 둔 로봇만 나와요(탑 서버에 안 붙음).', '= a robot someone else built. Only our bundled robots for now (not connected to the tower server).')}</p>`, 'towerp');
    A.ui.querySelectorAll('.tfl').forEach(el => drawBot(el.querySelector('canvas'), floors[+el.dataset.fl], 0.56));
    $('#tgo').onclick = () => { if (!h.resume) { startRun(t, h.cls, A.eqParts(), h.sig, h.week).hum = floors.filter(fl => fl.human).map(fl => fl.id); A.store(); } pre(); };
    $('#treg').onclick = register;
    $('#tboard').onclick = () => board(h.cls);
    $('#bk').onclick = A.leave;
    if (!net.on) return;
    // ── 여기부터는 뒤에서 조용히. 화면은 이미 떠 있고, 답이 늦거나 안 와도 그대로 논다.
    // 사람 로봇 받기: 아직 시작 안 한 묶음만. 왔을 때 아직 입구면 다시 그림.
    if (!h.resume && net.stale(h.cls, h.block, h.week)) net.fetchBlock(t.key, h.cls, h.block, h.week).then(got => { if (got && got.length && inLobby(myTick)) lobby(note); });
    // 방어 기록: 여섯 시간에 한 번 물어봄
    if (Object.keys(t.entry).some(c => t.entry[c].up) && Date.now() - (t.meAt || 0) > 6 * 3600e3) {
      t.meAt = Date.now(); A.store();
      net.me(t.key).then(j => {
        if (!j || !Array.isArray(j.bots)) return;
        const tt = tw(), d = defenseReport(tt, j.bots, new Date().toISOString().slice(0, 10));
        if (d.pay) A.getSave().money += d.pay;
        A.store();
        if (d.fights && inLobby(myTick)) lobby(`${T(`🛡 네 로봇이 그동안 ${d.fights}번 싸워 ${d.held}번 막았어!`, `🛡 Your robot fought ${d.fights} time(s) and held the floor ${d.held} time(s)!`)}${d.pay ? ` +${A.money(d.pay)}` : ''}`);
      });
    }
    // 못 올린 것·못 내린 것 한 번 더 (누른 적이 있는 것만)
    if (!retried) {
      retried = true;
      for (const c of Object.keys(t.entry)) { const e = t.entry[c]; if (e.want && !e.up) net.upload(t.key, e).then(j => { if (j && j.ok && tw().entry[c] === e) { posted_(tw(), c, j); A.store(); } }); }
      for (const c of Object.keys(t.pendDel || {})) net.remove(t.key, +c).then(ok => { if (ok) { delete tw().pendDel[c]; A.store(); } });
    }
  }
  const posted_ = (t, cls, j) => { const e = t.entry[cls]; e.up = { id: j.id, at: Date.now() }; delete e.want; t.def = t.def || {}; if (!t.def[cls] || t.def[cls].id !== j.id) t.def[cls] = { id: j.id, w: 0, l: 0 }; };

  // ── 최고 층 순위판 (체급별 10위). 서버에 못 닿으면 이 기기 기록만.
  function board(cls) {
    A.setMode('menu'); const myTick = ++tick, t = tw(), me = A.boardName();
    const draw = (rows, state) => {
      A.overlay(`<div class="thead">${badge()}<div><h2>🏆 ${name()} · ${T('최고 층', 'Best floors')}</h2><p class="tcls">${[1, 2, 3].map(c => `<button data-cls="${c}" class="${c === cls ? 'on' : ''}">${T(...CLASS_NAME[c])}</button>`).join(' ')}</p></div></div>
        <p class="dim" id="tbState">${state}</p>
        <ol class="tboard">${rows.map((r, i) => `<li class="${r.n === me ? 'me' : ''}"><i>${i + 1}</i> ${r.n} <b>${r.f}${T('층', 'F')}</b></li>`).join('') || `<li class="dim">${T('아직 기록이 없어요', 'No records yet')}</li>`}</ol>
        <p>${T('내 최고 층', 'My best')}: <b>${t.best[cls] || 0}${T('층', 'F')}</b></p>
        <div class="row"><button id="bk">${T('돌아가기', 'Back')}</button></div>`, 'towerp');
      A.ui.querySelectorAll('[data-cls]').forEach(b => b.onclick = () => board(+b.dataset.cls));
      $('#bk').onclick = () => lobby();
    };
    const local = t.best[cls] ? [{ n: me || 'YOU', f: t.best[cls] }] : [], off = T('오프라인 · 이 기기 기록만 보여요', 'Offline · showing this device only');
    if (!net.on) return draw(local, off);
    draw(local, T('불러오는 중…', 'Loading…'));
    net.top(cls).then(rows => { if (myTick === tick && $('#tbState')) draw(rows || local, rows ? T('세계 순위', 'World ranking') : off); });
  }

  // ── 층 대결 앞
  function floorNow() { const t = tw(), run = t.run; return { t, run, fl: floorsFor(t, run.cls, run.block, run.week, run.hum || [])[run.i] }; }
  // 묶음이 끝남(짐 / 다 깸): 사람 로봇과의 승패 + 내 최고 층을 한 번 보냄. 답은 안 기다림.
  function report(t, run) {
    const res = run.res || {}; run.res = {};
    if (net.on && net.result) net.result(t.key, run.cls, run.block, run.week, res, t.best[run.cls] || 0, A.boardName());
  }
  function pre() {
    ++tick; A.setMode('menu');
    const { run, fl } = floorNow();
    const hurt = SLOTS.filter(s => run.parts[s].cond < 100), broken = hurt.filter(s => run.parts[s].cond <= 0).length;
    A.overlay(`<h2 class="tfloor">${badge(64, 'tbadge sm')}${name()} · ${fl.f}${T('층', 'F')}${fl.keeper ? ` <span class="tag">${T('층지기', 'Keeper')}</span>` : ''}</h2>
      <div class="vs">
        <div class="vscol"><canvas width="220" height="230" id="vsA"></canvas><b>${A.botName()}</b></div>
        <div class="vsx">VS</div>
        <div class="vscol">${fl.keeper ? face(fl, 'vsface') : ''}<canvas width="220" height="230" id="vsB"></canvas><b>${fl.human ? ghostIcon('tghost sm') : ''}${T(...fl.robot)}</b><small>${fl.keeper ? T(...fl.owner) : who(fl) + styleTxt(fl.style)}${fl.build.custom.length ? ` · ★ ${T(`직접 만든 기술 ${fl.build.custom.length}개`, `${fl.build.custom.length} handmade move(s)`)}` : ''}</small></div></div>
      ${fl.keeper ? `<p class="quote">${T(...fl.pre)}</p>` : ''}
      ${hurt.length ? `<p class="${broken ? 'warn' : 'dim'}">🔧 ${T('이어진 고장', 'Carried damage')}: ${hurt.map(s => `${T(...SLOT_NAME[s])} ${run.parts[s].cond <= 0 ? T('고장!', 'BROKEN!') : Math.round(run.parts[s].cond) + '%'}`).join(' · ')}</p>` : ''}
      <p class="dim">${fl.keeper ? T('3판 2선승 · 라운드 사이 코너 정비', 'Best of 3 · corner repair between rounds') : T('한 라운드', 'One round')} · ${roundSecs(fl.f)}${T('초', 's')} · ${T('상금', 'Prize')} ${A.money(floorPrize(fl.f))}</p>
      <div class="row"><button class="big" id="go">${T('시작!', 'Start!')}</button><button id="bk">${T('나중에', 'Later')}</button></div>`, 'vsp');
    A.preview($('#vsA'), () => run.parts, 1.05);
    drawBot($('#vsB'), fl, 1.05);
    $('#go').onclick = () => A.startFight(run, fl);
    $('#bk').onclick = () => lobby();
  }

  // ── 층 결과 (main.js result() 가 부름)
  function result(win) {
    const s = A.getSave(), { t, run, fl } = floorNow();
    if (fl.human) (run.res = run.res || {})[fl.id] = win ? 1 : 0;
    const bp = fl.human && win ? `<button id="bp">📐 ${T('설계도 보기', 'See blueprint')}</button>` : '';
    if (!win) {
      report(t, run);
      const l = floorLost(t, run); s.losses++; A.store();
      A.overlay(`<h1 class="lose">${T(`${l.floor}층에서 졌다…`, `Lost on floor ${l.floor}…`)}</h1>
        ${fl.keeper ? `<p class="quote">${T(...fl.lose)}</p>` : ''}
        <p>${T(`이 묶음 첫 층(${l.restart}층)부터 다시. 부품은 묶음에 들어올 때 상태로 돌아왔어요.`, `Back to floor ${l.restart}. Your parts are restored to how they were when you entered this block.`)}</p>
        <p class="dim">${T('탑에서 진 고장은 마을까지 따라오지 않아요. 같은 주에는 같은 로봇이 다시 나와요 — 배워서 다시!', 'Tower damage never follows you to town. The same robots return all week — learn and retry!')}</p>
        <div class="row"><button class="big" id="re">${T(`${l.restart}층부터 다시`, `Retry from F${l.restart}`)}</button><button id="lob">${T('탑 입구로', 'Tower lobby')}</button><button id="ok">${T('마을로', 'To town')}</button></div>`, 'result');
      $('#re').onclick = () => { A.endFight(); pre(); };
      $('#lob').onclick = () => { A.endFight(); lobby(); };
      $('#ok').onclick = () => { A.endFight(); A.goVillage(); };
      return;
    }
    const parts = run.parts, r = floorWon(t, run);
    if (r.blockDone) report(t, run);
    s.money += r.prize; s.wins++; A.store();
    const dmg = SLOTS.filter(k => parts[k].cond < 100);
    const extra = `${r.title ? `<p class="big gold">${badge(128, 'tbadge')} ${T('칭호 획득', 'Title earned')}: ${T(`${TOWER_NAME[0]} ${r.title}층`, `${TOWER_NAME[1]} F${r.title}`)}!</p>` : ''}
      ${r.color ? `<p class="big">🎨 ${T('스프레이 색이 열렸어요', 'Spray colour unlocked')}: <i class="tsw" style="background:${r.color.c}"></i>${T(...r.color.name)}</p>` : ''}`;
    if (r.blockDone) {
      const show = () => {
      A.overlay(`<h1 class="win">${T(`${r.floor}층 돌파!`, `Floor ${r.floor} cleared!`)}</h1>
        ${face(fl, 'bossportrait')}<p class="quote">${T(...fl.win)}</p>
        <p>${T('상금', 'Prize')} <b>+${A.money(r.prize)}</b> · 💾 ${T(`저장점: 다음엔 ${r.floor + 1}층부터`, `Checkpoint: next time you start at F${r.floor + 1}`)}</p>
        ${extra}
        <p class="dim">${T('부품은 묶음에 들어올 때 상태 그대로 마을에 있어요.', 'Your parts in town are just as they were before this block.')}</p>
        <div class="row"><button class="big" id="lob">${T(`${r.floor + 1}층으로`, `On to F${r.floor + 1}`)}</button>${bp}<button id="ok">${T('마을로', 'To town')}</button></div>`, 'result');
      if (bp) $('#bp').onclick = () => blueprint(fl, show);
      $('#lob').onclick = () => { A.endFight(); lobby(); };
      $('#ok').onclick = () => { A.endFight(); A.goVillage(); };
      };
      return show();
    }
    const nf = runFloor(run), rt = repairTime(nf);
    const show = () => {
    A.overlay(`<h1 class="win">${T(`${r.floor}층 통과!`, `Floor ${r.floor} cleared!`)}</h1>
      <p>${T('상금', 'Prize')} <b>+${A.money(r.prize)}</b>${r.newBest ? ` · 🏁 ${T('최고 층 갱신', 'New best floor')}` : ''}</p>
      ${extra}
      ${dmg.length ? `<div class="dmg"><h4>${T('다친 부품 (다음 층으로 이어짐)', 'Damaged parts (carried to the next floor)')}</h4>${dmg.map(k => `<span class="${parts[k].cond <= 0 ? 'broke' : ''}">${T(...SLOT_NAME[k])} ${parts[k].cond <= 0 ? T('고장!', 'BROKEN!') : Math.round(parts[k].cond) + '%'}</span>`).join('')}</div>` : `<p class="dim">${T('다친 데 없음!', 'No damage!')}</p>`}
      <div class="row"><button class="big" id="fix">🔧 ${T(`정비 ${rt}초 → ${nf}층`, `${rt}s repair → F${nf}`)}</button><button id="skip">${T(`바로 ${nf}층`, `Straight to F${nf}`)}</button>${bp}<button id="lob">${T('쉬었다 가기', 'Take a break')}</button></div>`, 'result');
    if (bp) $('#bp').onclick = () => blueprint(fl, show);
    $('#fix').onclick = () => { A.endFight(); A.repair(parts, rt, T(`${nf}층으로 ▶`, `To F${nf} ▶`), pre); };
    $('#skip').onclick = () => { A.endFight(); pre(); };
    $('#lob').onclick = () => { A.endFight(); lobby(); };
    };
    show();
  }

  // ── 설계도 보기 (이긴 사람 로봇): 부품·덧붙인 고철·직접 만든 기술 구경 + 신고
  function blueprint(fl, back) {
    ++tick;
    const b = fl.build, scraps = {}; for (const a of b.attach) { const n = a.type === 'forged' ? T('대장간 조각', 'Forged piece') : T(...SCRAP[a.type].name); scraps[n] = (scraps[n] || 0) + 1; }
    A.overlay(`<div class="thead">${ghostIcon()}<div><h2>📐 ${T(...fl.robot)}</h2><p class="tcls">🌍 ${fl.name} · ${styleTxt(fl.style)} · ${fl.wt.toFixed(1)}kg · ${fl.f}${T('층', 'F')}</p></div></div>
      <div class="treg"><div class="tregL"><canvas width="170" height="190" id="bpBot"></canvas></div>
        <div class="tregR"><h4>${T('부품', 'Parts')}</h4><p class="tbp">${SLOTS.map(k => `<span>${T(...SLOT_NAME[k])}: <b>${T(...PARTS[b.parts[k]].name)}</b></span>`).join('')}</p>
          <h4>${T('덧붙인 고철', 'Bolted scrap')} ${b.attach.length}</h4><p class="tbp">${Object.entries(scraps).map(([n, c]) => `<span>${n} ×${c}</span>`).join('') || `<span class="dim">${T('없음', 'none')}</span>`}</p>
          <h4>${T('직접 만든 기술', 'Handmade moves')} ${b.custom.length}</h4><p class="tbp">${b.custom.map((c, i) => `<span>${T(`기술 ${i + 1}`, `Move ${i + 1}`)} · ${T('자세', 'poses')} ${c.keys.length}</span>`).join('') || `<span class="dim">${T('없음', 'none')}</span>`}</p></div></div>
      <p class="dim" id="bpMsg">${T('다른 사람이 조립한 로봇이에요. 보기 싫은 모양이면 알려 주세요.', 'Someone else built this robot. Tell us if it looks nasty.')}</p>
      <div class="row"><button class="big" id="bk">${T('돌아가기', 'Back')}</button><button id="rep">🚩 ${T('이 로봇 신고', 'Report this robot')}</button></div>`, 'towerp');
    drawBot($('#bpBot'), fl, 0.82);
    $('#bk').onclick = () => back ? back() : lobby();
    $('#rep').onclick = () => { $('#rep').disabled = true; $('#bpMsg').textContent = T('알려 줘서 고마워요. 살펴볼게요.', 'Thanks for telling us. We will take a look.'); if (net.on) net.report(tw().key, fl.id); };
  }

  // ── 내 로봇 탑에 세우기 (T5·T7). 성향·이름 낱말·색을 골라 기기에 저장하고, 서버가 붙어 있으면 재료를 올린다(누를 때만).
  function register() {
    ++tick; A.setMode('menu');
    const s = A.getSave(), t = tw(), wt = A.robotWeight(), cls = classOf(wt);
    if (!cls) return lobby();
    const rec = recommendStyle(t.stat), cur0 = t.entry[cls];
    const colors = [...PAINTS, ...TOWER_PAINTS.slice(0, t.colors).map(p => p.c)];
    const st = { style: (cur0 && cur0.style) || rec.style, bn: (cur0 && cur0.bn.slice()) || [(wt * 7 | 0) % 32, (s.uid || 3) % 32], paint: (cur0 && cur0.paint) || PAINTS[0], bias: (cur0 && { ...cur0.bias }) || { jump: 0, throw: 0, special: 0 } };
    const BIAS = [['jump', ['점프', 'Jumps']], ['throw', ['잡기', 'Throws']], ['special', ['필살기', 'Specials']]];
    const draw = (msg = '') => {
      const cur = t.entry[cls];
      A.overlay(`<div class="thead">${ghostIcon()}<div><h2>${T('내 로봇 탑에 세우기', 'Post my robot on the tower')}</h2>
          <p class="tcls">${T(...CLASS_NAME[cls])} · ${wt.toFixed(1)}kg · ${T('체급마다 한 대', 'one per weight class')}</p></div></div>
        <p class="dim">${T('부품·덧붙인 고철·직접 만든 기술이 그대로 올라가요(숫자는 안 올라감). 조종은 컴퓨터가 하고, 손의 날카로움은 층이 정해요.', 'Your parts, bolted scrap and handmade moves go up as they are (no stats). The computer pilots it; how sharp it plays depends on the floor.')}</p>
        <div class="treg">
          <div class="tregL"><canvas width="170" height="190" id="rgBot"></canvas><b id="rgName">${T(...botNameOf(st.bn))}</b></div>
          <div class="tregR">
            <h4>${T('이렇게 싸워', 'It fights like this')} ${rec.enough ? `<small>(${T('최근 판으로 본 추천', 'suggested from recent fights')}: ${styleTxt(rec.style)})</small>` : `<small>(${T('아직 기록이 적어요', 'not enough fights yet')})</small>`}</h4>
            <div class="tstyles">${GHOST_STYLES.map(k => `<button data-st="${k}" class="${k === st.style ? 'on' : ''}"><b>${styleTxt(k)}</b><small>${T(STYLE_NAME[k][2], STYLE_NAME[k][3])}</small>${rec.enough && k === rec.style ? `<i>${T('추천', 'pick')}</i>` : ''}</button>`).join('')}</div>
            <div class="tbias">${BIAS.map(([k, n]) => `<span>${T(...n)} <button data-b="${k}" data-d="-1" class="${st.bias[k] < 0 ? 'on' : ''}">−</button><button data-b="${k}" data-d="0" class="${!st.bias[k] ? 'on' : ''}">·</button><button data-b="${k}" data-d="1" class="${st.bias[k] > 0 ? 'on' : ''}">+</button></span>`).join('')}</div>
            <h4>${T('이름 (낱말 두 칸)', 'Name (two words)')}</h4>
            <div class="tbn"><select id="bnA">${BN_A.map((w, i) => `<option value="${i}" ${i === st.bn[0] ? 'selected' : ''}>${T(...w)}</option>`).join('')}</select><select id="bnB">${BN_B.map((w, i) => `<option value="${i}" ${i === st.bn[1] ? 'selected' : ''}>${T(...w)}</option>`).join('')}</select></div>
            <h4>${T('색', 'Colour')}</h4>
            <div class="tcols">${colors.map(c => `<button data-c="${c}" class="${c === st.paint ? 'on' : ''}" style="background:${c}"></button>`).join('')}</div>
          </div></div>
        <p class="${msg ? 'big' : 'dim'}" id="rgMsg">${msg || (!net.on ? T('지금은 이 기기에만 저장돼요(탑 서버에 안 붙음).', 'Saved on this device only for now (not connected to the tower server).') : cur && cur.up ? T('이 체급에 세워 둔 로봇이 있어요. 바꾸려면 다시 세우기.', 'You already have a robot posted in this class. Post again to replace it.') : T('세우면 부품·덧붙인 고철·직접 만든 기술·색·순위판 이름 3글자가 탑 서버에 올라가 다른 사람 탑에 나와요. 「탑에서 내리기」 로 지울 수 있어요.', 'Posting sends your parts, bolted scrap, handmade moves, colour and 3-letter board name to the tower server so it can appear in other players\' towers. "Take it down" removes it.'))}</p>
        <div class="row"><button class="big" id="rgSave">${cur ? T('다시 세우기', 'Post again') : T('탑에 세우기', 'Post it')}</button>${cur ? `<button id="rgDel">${T('탑에서 내리기', 'Take it down')}</button>` : ''}<button id="bk">${T('돌아가기', 'Back')}</button></div>`, 'towerp');
      A.preview($('#rgBot'), A.eqParts, 0.82, { paint: st.paint, attach: s.attach, still: true });
      A.ui.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { st.style = b.dataset.st; draw(); });
      A.ui.querySelectorAll('[data-b]').forEach(b => b.onclick = () => { st.bias[b.dataset.b] = +b.dataset.d; draw(); });
      A.ui.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { st.paint = b.dataset.c; draw(); });
      $('#bnA').onchange = e => { st.bn[0] = +e.target.value; draw(); };
      $('#bnB').onchange = e => { st.bn[1] = +e.target.value; draw(); };
      $('#rgSave').onclick = () => {
        const prog = ['c4', 'd5', 'r5', 'w5'].filter(id => s.beaten[id]).length;
        const v = validateEntry({ tv: TV, name: A.boardName() || 'AAA', bn: st.bn, paint: st.paint, style: st.style, bias: st.bias, prog, build: exportBuild({ parts: A.eqParts(), attach: s.attach, custom: s.custom }) }, { paints: TOWER_PAINTS.map(p => p.c) });
        if (!v.ok) return draw(T(`세울 수 없어요 (${v.err})`, `Cannot post (${v.err})`));
        const okMsg = T(`✓ 「${botNameOf(st.bn)[0]}」 을(를) ${CLASS_NAME[v.cls][0]}에 세웠어요.`, `✓ "${botNameOf(st.bn)[1]}" is posted in the ${CLASS_NAME[v.cls][1]}.`);
        const e = t.entry[v.cls] = { ...v.entry, want: net.on || undefined }; A.store();
        if (!net.on) return draw(okMsg);
        // 기기에는 이미 저장됨. 서버 답은 뒤에서 기다리고(4초), 못 닿으면 다음에 탑에 들어올 때 다시 올린다.
        const myTick = tick; draw(okMsg + ' ' + T('탑 서버에 올리는 중…', 'Sending to the tower server…'));
        net.upload(t.key, e).then(j => {
          if (tw().entry[v.cls] !== e) return;
          if (j && j.ok) { posted_(tw(), v.cls, j); A.store(); }
          else if (j && j.status === 422) { delete e.want; A.store(); }
          if (myTick !== tick || !$('#rgMsg')) return;
          draw(j && j.ok ? okMsg + ' ' + T('🌍 이제 다른 사람 탑에 나와요.', '🌍 It can now appear in other players\' towers.')
            : j && j.status === 422 ? T(`탑 서버가 받지 않았어요 (${j.f || j.error}). 이 기기에는 저장됐어요.`, `The tower server did not accept it (${j.f || j.error}). It is saved on this device.`)
            : j && j.status === 426 ? T('게임이 새 판으로 바뀌었어요. 새로고침한 뒤 다시 세워 주세요.', 'The game was updated. Reload, then post again.')
            : okMsg + ' ' + T('지금은 탑 서버에 못 닿아서 이 기기에만 있어요. 다음에 탑에 올 때 다시 올릴게요.', 'The tower server is unreachable, so it is on this device only. We will retry next time you visit the tower.'));
        });
      };
      if ($('#rgDel')) $('#rgDel').onclick = () => {
        const had = t.entry[cls]; delete t.entry[cls];
        if (had && (had.up || had.want) && net.on) { (t.pendDel = t.pendDel || {})[cls] = 1; net.remove(t.key, cls).then(ok => { if (ok) { delete tw().pendDel[cls]; A.store(); } }); }
        A.store(); register();
      };
      $('#bk').onclick = () => lobby();
    };
    draw();
  }
  return { open: lobby, pre, result, register, board, blueprint };
}
