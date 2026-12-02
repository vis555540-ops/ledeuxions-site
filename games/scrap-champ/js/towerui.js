// 탑 화면 (design/tower.md 1·2·6절, plan T4·T5·T8 의 서버 없는 부분). 규칙은 js/tower.js, 로봇은 js/towerbots.js.
// 입구(로비) → 층 대결 → (이기면) 층 사이 정비 한 번 → … → 5층 층지기 → 저장점. 지면 묶음 첫 층부터.
// 화면은 가만히 있는 패널(움직임은 싸움·정비 같은 사건 때만). 탑 이름 글자는 TOWER_NAME 한 곳에서만 온다.
import { SLOTS, SLOT_NAME } from './data.js';
import { TOWER_NAME, CLASS_NAME, TOWER_PAINTS, TOWER_TITLES, classOf, classCap, towerState, sigOf, blockFloors, startRun, runValid, runFloor, floorWon, floorLost, floorPrize, repairTime, roundSecs, towerTitle, recommendStyle, BLOCK } from './tower.js';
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
    const floors = blockFloors(t, h.cls, h.block, h.week), first = floors[0].f, nextF = floors[h.at].f;
    const stale = t.run && !h.resume;   // 로봇·체급·주가 바뀜 → 그 묶음은 첫 층부터
    const cards = floors.map((fl, i) => `<div class="tfl ${i < h.at ? 'done' : i === h.at ? 'next' : ''} ${fl.keeper ? 'keeper' : ''}" data-fl="${i}">
        <b class="tfn">${fl.f}${T('층', 'F')}</b>${fl.keeper ? face(fl) : ''}
        <canvas width="116" height="124"></canvas>
        <span class="tname">${fl.human ? ghostIcon('tghost sm') : ''}${T(...fl.robot)}</span>
        <small>${fl.keeper ? `${T('층지기', 'Keeper')} · ${T(...fl.owner)}` : styleTxt(fl.style)}</small>
        ${i < h.at ? '<i class="tok">✓</i>' : ''}</div>`).join('');
    const nextColor = TOWER_PAINTS[t.colors], title = towerTitle(t), nextTitle = TOWER_TITLES.find(n => !t.titles[n]);
    const mine = t.entry[h.cls];
    A.overlay(`<div class="thead">${badge()}<div><h2>${name()}</h2>
        <p class="tcls">${A.iconImg('icon_weight', 'wt')}${T(...CLASS_NAME[h.cls])} · ${T('한도', 'cap')} ${classCap(h.cls)}kg · ${T('내 무게', 'Yours')} ${h.wt.toFixed(1)}kg${title ? ` · <span class="tag">${T(...title)}</span>` : ''}</p></div>
        <div class="tbest">${[1, 2, 3].map(c => `<span class="${c === h.cls ? 'on' : ''}">${T(CLASS_NAME[c][0].replace(' 체급', ''), CLASS_NAME[c][1].replace(' class', ''))} <b>${t.best[c] || 0}</b>${T('층', 'F')}</span>`).join('')}<em>${T('최고 층', 'Best floor')}</em></div></div>
      <p class="dim">${T('층마다 다른 로봇이 서 있어요. 같은 체급끼리만 만나요. 5층이 한 묶음 — 묶음 안에서는 고장이 이어지고, 5층째는 층지기. 지면 묶음 첫 층부터.', 'A different robot waits on every floor, same weight class only. Floors come in blocks of 5: damage carries over inside a block, a keeper guards the 5th. Lose and you restart the block.')}</p>
      ${note ? `<p class="warn">${note}</p>` : stale ? `<p class="warn">${T('로봇(또는 주)이 바뀌어서 이 묶음은 첫 층부터 다시 올라요.', 'Your robot (or the week) changed, so this block restarts from its first floor.')}</p>` : ''}
      <div class="tfloors">${cards}</div>
      <p class="trew">🎁 ${T('층 상금', 'Floor prize')} ${A.money(floorPrize(nextF))}${nextColor ? ` · ${T('이 묶음을 깨면 스프레이 색', 'Clear this block for spray colour')} <i class="tsw" style="background:${nextColor.c}"></i>${T(...nextColor.name)}` : ''}${nextTitle ? ` · ${nextTitle}${T('층에서 칭호', 'F: title')}` : ''}</p>
      <div class="row"><button class="big" id="tgo">▶ ${h.at ? T(`${nextF}층 이어 오르기`, `Continue at F${nextF}`) : T(`${first}층부터 오르기`, `Climb from F${first}`)}</button>
        <button id="treg">${ghostIcon('tghost sm')}${mine ? T('내 로봇 세워 둠 ✓', 'My robot is posted ✓') : T('내 로봇도 탑에 세우기', 'Post my robot too')}</button>
        <button id="bk">${T('나가기', 'Leave')}</button></div>
      <p class="dim tnote">${ghostIcon('tghost sm')}${T('= 다른 사람이 조립한 로봇. 지금은 우리가 넣어 둔 로봇만 나와요(탑 서버가 아직 없음).', '= a robot someone else built. For now only our bundled robots appear (no tower server yet).')}</p>`, 'towerp');
    A.ui.querySelectorAll('.tfl').forEach(el => drawBot(el.querySelector('canvas'), floors[+el.dataset.fl], 0.56));
    $('#tgo').onclick = () => { if (!h.resume) { startRun(t, h.cls, A.eqParts(), h.sig, h.week); A.store(); } pre(); };
    $('#treg').onclick = register;
    $('#bk').onclick = A.leave;
  }

  // ── 층 대결 앞
  function floorNow() { const t = tw(), run = t.run; return { t, run, fl: blockFloors(t, run.cls, run.block, run.week)[run.i] }; }
  function pre() {
    A.setMode('menu');
    const { run, fl } = floorNow();
    const hurt = SLOTS.filter(s => run.parts[s].cond < 100), broken = hurt.filter(s => run.parts[s].cond <= 0).length;
    A.overlay(`<h2 class="tfloor">${badge(64, 'tbadge sm')}${name()} · ${fl.f}${T('층', 'F')}${fl.keeper ? ` <span class="tag">${T('층지기', 'Keeper')}</span>` : ''}</h2>
      <div class="vs">
        <div class="vscol"><canvas width="220" height="230" id="vsA"></canvas><b>${A.botName()}</b></div>
        <div class="vsx">VS</div>
        <div class="vscol">${fl.keeper ? face(fl, 'vsface') : ''}<canvas width="220" height="230" id="vsB"></canvas><b>${fl.human ? ghostIcon('tghost sm') : ''}${T(...fl.robot)}</b><small>${fl.keeper ? T(...fl.owner) : styleTxt(fl.style)}${fl.build.custom.length ? ` · ★ ${T(`직접 만든 기술 ${fl.build.custom.length}개`, `${fl.build.custom.length} handmade move(s)`)}` : ''}</small></div></div>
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
    if (!win) {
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
    s.money += r.prize; s.wins++; A.store();
    const dmg = SLOTS.filter(k => parts[k].cond < 100);
    const extra = `${r.title ? `<p class="big gold">${badge(128, 'tbadge')} ${T('칭호 획득', 'Title earned')}: ${T(`${TOWER_NAME[0]} ${r.title}층`, `${TOWER_NAME[1]} F${r.title}`)}!</p>` : ''}
      ${r.color ? `<p class="big">🎨 ${T('스프레이 색이 열렸어요', 'Spray colour unlocked')}: <i class="tsw" style="background:${r.color.c}"></i>${T(...r.color.name)}</p>` : ''}`;
    if (r.blockDone) {
      A.overlay(`<h1 class="win">${T(`${r.floor}층 돌파!`, `Floor ${r.floor} cleared!`)}</h1>
        ${face(fl, 'bossportrait')}<p class="quote">${T(...fl.win)}</p>
        <p>${T('상금', 'Prize')} <b>+${A.money(r.prize)}</b> · 💾 ${T(`저장점: 다음엔 ${r.floor + 1}층부터`, `Checkpoint: next time you start at F${r.floor + 1}`)}</p>
        ${extra}
        <p class="dim">${T('부품은 묶음에 들어올 때 상태 그대로 마을에 있어요.', 'Your parts in town are just as they were before this block.')}</p>
        <div class="row"><button class="big" id="lob">${T(`${r.floor + 1}층으로`, `On to F${r.floor + 1}`)}</button><button id="ok">${T('마을로', 'To town')}</button></div>`, 'result');
      $('#lob').onclick = () => { A.endFight(); lobby(); };
      $('#ok').onclick = () => { A.endFight(); A.goVillage(); };
      return;
    }
    const nf = runFloor(run), rt = repairTime(nf);
    A.overlay(`<h1 class="win">${T(`${r.floor}층 통과!`, `Floor ${r.floor} cleared!`)}</h1>
      <p>${T('상금', 'Prize')} <b>+${A.money(r.prize)}</b>${r.newBest ? ` · 🏁 ${T('최고 층 갱신', 'New best floor')}` : ''}</p>
      ${extra}
      ${dmg.length ? `<div class="dmg"><h4>${T('다친 부품 (다음 층으로 이어짐)', 'Damaged parts (carried to the next floor)')}</h4>${dmg.map(k => `<span class="${parts[k].cond <= 0 ? 'broke' : ''}">${T(...SLOT_NAME[k])} ${parts[k].cond <= 0 ? T('고장!', 'BROKEN!') : Math.round(parts[k].cond) + '%'}</span>`).join('')}</div>` : `<p class="dim">${T('다친 데 없음!', 'No damage!')}</p>`}
      <div class="row"><button class="big" id="fix">🔧 ${T(`정비 ${rt}초 → ${nf}층`, `${rt}s repair → F${nf}`)}</button><button id="skip">${T(`바로 ${nf}층`, `Straight to F${nf}`)}</button><button id="lob">${T('쉬었다 가기', 'Take a break')}</button></div>`, 'result');
    $('#fix').onclick = () => { A.endFight(); A.repair(parts, rt, T(`${nf}층으로 ▶`, `To F${nf} ▶`), pre); };
    $('#skip').onclick = () => { A.endFight(); pre(); };
    $('#lob').onclick = () => { A.endFight(); lobby(); };
  }

  // ── 내 로봇 탑에 세우기 (T5). 성향·이름 낱말·색을 골라 기기에 저장. 서버가 없어서 아직 어디로도 안 보낸다.
  function register() {
    A.setMode('menu');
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
        <p class="${msg ? 'big' : 'dim'}" id="rgMsg">${msg || (cur ? T('이 체급에 세워 둔 로봇이 있어요. 바꾸려면 다시 세우기.', 'You already have a robot posted in this class. Post again to replace it.') : T('지금은 이 기기에만 저장돼요. 탑 서버가 열리면 다른 사람 탑에 나옵니다(그때 한 번 더 물어봄).', 'Saved on this device only for now. When the tower server opens it can appear in other players\' towers (we will ask again then).'))}</p>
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
        t.entry[v.cls] = v.entry; A.store();
        draw(T(`✓ 「${botNameOf(st.bn)[0]}」 을(를) ${CLASS_NAME[v.cls][0]}에 세웠어요.`, `✓ "${botNameOf(st.bn)[1]}" is posted in the ${CLASS_NAME[v.cls][1]}.`));
      };
      if ($('#rgDel')) $('#rgDel').onclick = () => { delete t.entry[cls]; A.store(); register(); };
      $('#bk').onclick = () => lobby();
    };
    draw();
  }
  return { open: lobby, pre, result, register };
}
