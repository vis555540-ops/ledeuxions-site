// 입력: 키보드 + 마우스 + 게임패드 + 터치 → 한 묶음
const KEY = {
  ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd',
  KeyU: 'lp', KeyI: 'hp', KeyJ: 'lk', KeyK: 'hk', KeyL: 'sp', Semicolon: 'sk', KeyH: 'sh', KeyO: 'su',
};
const down = new Set();
const mouse = { lp: false, hp: false };
export const touch = {};
const edges = [];
let lastPad = {};
export let usingTouch = false, usingPad = false;

export function initInput(fightCanvas) {
  addEventListener('keydown', e => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
    if (KEY[e.code] || e.code === 'Space') e.preventDefault();
    if (!e.repeat) {
      if (e.code === 'Enter' || e.code === 'Space') edges.push('ok');
      if (e.code === 'Escape' || e.code === 'KeyP') edges.push('pause');
      if (e.code === 'Escape' || e.code === 'Backspace') edges.push('back');
    }
    down.add(e.code); usingTouch = false;
  });
  addEventListener('keyup', e => down.delete(e.code));
  addEventListener('blur', () => down.clear());
  if (fightCanvas) {
    fightCanvas.addEventListener('mousedown', e => { if (e.button === 0) mouse.lp = true; if (e.button === 2) mouse.hp = true; if (e.button === 1) mouse.sp = true; });
    addEventListener('mouseup', e => { if (e.button === 0) mouse.lp = false; if (e.button === 2) mouse.hp = false; if (e.button === 1) mouse.sp = false; });
    fightCanvas.addEventListener('contextmenu', e => e.preventDefault());
  }
  addEventListener('touchstart', () => { usingTouch = true; document.body.classList.add('touch'); }, { passive: true });
}
export function mouseOn(v) { if (!v) { mouse.lp = mouse.hp = mouse.sp = false; } mouse.enabled = v; }

function pad() {
  const gp = (navigator.getGamepads ? [...navigator.getGamepads()] : []).find(g => g && g.connected);
  if (!gp) return {};
  const b = i => gp.buttons[i] && gp.buttons[i].pressed, ax = gp.axes;
  const o = {
    l: b(14) || ax[0] < -0.5, r: b(15) || ax[0] > 0.5, u: b(12) || ax[1] < -0.6, d: b(13) || ax[1] > 0.5,
    lp: b(2), hp: b(3), lk: b(0), hk: b(1), sp: b(5), sk: b(4), sh: b(6), su: b(7), start: b(9),
  };
  if (Object.values(o).some(v => v)) usingPad = true;
  if (o.lk && !lastPad.lk) edges.push('ok');
  if (o.hk && !lastPad.hk) edges.push('back');
  if (o.start && !lastPad.start) edges.push('pause');
  lastPad = o;
  return o;
}

export function held() {
  const p = pad(), h = {};
  for (const c of down) if (KEY[c]) h[KEY[c]] = true;
  if (mouse.enabled) { if (mouse.lp) h.lp = true; if (mouse.hp) h.hp = true; if (mouse.sp) h.sp = true; }
  for (const k in p) if (p[k]) h[k] = true;
  for (const k in touch) if (touch[k]) h[k] = true;
  return h;
}
export function takeEdges() { pad(); const e = edges.splice(0); return e; }

// 터치 조작판 (조이스틱 + 버튼)
export function buildTouch(root) {
  root.innerHTML = `
  <div class="stick" id="tStick"><div class="nub"></div></div>
  <div class="tbtns" id="tBtns">
    <button data-k="lp">약손</button><button data-k="hp">강손</button><button data-k="sp" class="sp">팔필살</button>
    <button data-k="lk">약발</button><button data-k="hk">강발</button><button data-k="sk" class="sp">발필살</button>
    <button data-k="sh" class="sp">머리몸</button><button data-k="su" class="su">초필</button>
  </div>`;
  const stick = root.querySelector('#tStick'), nub = stick.querySelector('.nub');
  let sid = null;
  const setDir = (dx, dy) => {
    touch.l = dx < -18; touch.r = dx > 18; touch.u = dy < -26; touch.d = dy > 22;
    nub.style.transform = `translate(${Math.max(-40, Math.min(40, dx))}px,${Math.max(-40, Math.min(40, dy))}px)`;
  };
  stick.addEventListener('touchstart', e => { e.preventDefault(); const t = e.changedTouches[0]; sid = t.identifier; const r = stick.getBoundingClientRect(); stick.cx = r.left + r.width / 2; stick.cy = r.top + r.height / 2; setDir(t.clientX - stick.cx, t.clientY - stick.cy); }, { passive: false });
  stick.addEventListener('touchmove', e => { e.preventDefault(); for (const t of e.changedTouches) if (t.identifier === sid) setDir(t.clientX - stick.cx, t.clientY - stick.cy); }, { passive: false });
  const end = e => { for (const t of e.changedTouches) if (t.identifier === sid) { sid = null; setDir(0, 0); } };
  stick.addEventListener('touchend', end); stick.addEventListener('touchcancel', end);
  root.querySelectorAll('.tbtns button').forEach(b => {
    const k = b.dataset.k;
    b.addEventListener('touchstart', e => { e.preventDefault(); touch[k] = true; b.classList.add('on'); }, { passive: false });
    const up = e => { e.preventDefault(); touch[k] = false; b.classList.remove('on'); };
    b.addEventListener('touchend', up); b.addEventListener('touchcancel', up);
  });
}
export function relabelTouch(root, T) {
  const L = { lp: T('약손', 'LP'), hp: T('강손', 'HP'), lk: T('약발', 'LK'), hk: T('강발', 'HK'), sp: T('팔필살', 'ARM SP'), sk: T('발필살', 'LEG SP'), sh: T('머리몸', 'HEAD SP'), su: T('초필', 'SUPER') };
  root.querySelectorAll('.tbtns button').forEach(b => b.textContent = L[b.dataset.k]);
}
