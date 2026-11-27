// 아무 파일 열기 / Open Any File — 파일은 이 브라우저 안에서만 연다. 어디에도 올리지 않는다.
// 무료/유료 나누기는 아래 CONFIG.mode 한 줄로 바꾼다.
//   'half'      = 앞 절반만 무료로 보기. 나머지 보기·인쇄·PDF 저장·변환 저장은 하루 이용권.
//   'view_free' = 보기는 전부 무료. 인쇄·PDF 저장·변환 저장만 하루 이용권.
export const CONFIG = {
  mode: 'half',
  passCheck: 'https://api.ledeuxions.com/pass/check',   // pdf300 과 같은 하루 이용권 열쇠
  buy: 'https://payhip.com/b/Bj4Ze',                     // $0.99 하루 이용권 (기존 상품)
  priceKo: '$0.99 (약 1,400원)', priceEn: '$0.99',
  // 안드로이드 앱(TWA, com.ledeuxions.openany) 안에서는 결제를 안 보이고 전부 연다.
  // Play 는 앱 안 디지털 상품을 외부 결제(Payhip)로 파는 걸 막는다 → 'free' 로 둔다. (웹은 그대로 mode 를 따름)
  appMode: 'free',
};
const V = '2';

// 앱 안인지: 시작 주소 ?app=1 · TWA 첫 진입 referrer · 같은 탭 기억(sessionStorage — 크롬 웹과 안 섞임)
export const IN_APP = (() => {
  let on = false;
  try { on = new URLSearchParams(location.search).has('app') || document.referrer.startsWith('android-app://com.ledeuxions.openany') || sessionStorage.getItem('open_app') === '1'; } catch {}
  if (on) { try { sessionStorage.setItem('open_app', '1'); } catch {} document.documentElement.classList.add('app'); }
  return on;
})();

const $ = (s, r = document) => r.querySelector(s);
const h = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat(Infinity)) if (k != null && k !== false) e.append(k.nodeType ? k : String(k));
  return e;
};

// ── 말 (한국어 먼저, 영어 전환) ──
let lang = 'ko';
try { lang = localStorage.getItem('open_lang') || 'ko'; } catch {}
if (document.documentElement.dataset.forceLang) lang = document.documentElement.dataset.forceLang;
export const L = (ko, en) => (lang === 'en' ? (en ?? ko) : ko);
function applyLang() {
  document.documentElement.dataset.lang = lang;
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-en]').forEach((el) => {
    if (!el.dataset.ko) el.dataset.ko = el.innerHTML;
    el.innerHTML = lang === 'en' ? el.dataset.en : el.dataset.ko;
  });
  document.querySelectorAll('.langbtn').forEach((b) => (b.textContent = lang === 'en' ? '한국어' : 'English'));
}

// ── 하루 이용권 ──
const PASS_KEY = 'ld_daypass';
const pass = {
  get() {
    try {
      const p = JSON.parse(localStorage.getItem(PASS_KEY) || 'null');
      if (p && p.code && new Date(p.endsAt).getTime() > Date.now()) return p;
      if (p) localStorage.removeItem(PASS_KEY);
    } catch {}
    return null;
  },
  async check(code) {
    const r = await fetch(CONFIG.passCheck, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: String(code || '').trim() }),
    });
    const d = await r.json().catch(() => ({}));
    if (d && d.ok) { try { localStorage.setItem(PASS_KEY, JSON.stringify({ code: d.code, endsAt: d.endsAt })); } catch {} }
    return d;
  },
};
export const unlocked = () => (IN_APP && CONFIG.appMode === 'free') || !!pass.get();
const viewFull = () => CONFIG.mode === 'view_free' || unlocked();

// ── 결제 안내창 ──
function payDialog(why) {
  if ($('.pay-back')) return;
  const msg = h('p', { class: 'pay-msg', role: 'status' });
  const input = h('input', { class: 'pay-key', placeholder: 'PDF300-XXXX-XXXX-XXXX-XXXX', autocomplete: 'off', spellcheck: 'false', 'aria-label': L('이용권 열쇠', 'Pass key') });
  const go = async () => {
    const v = input.value.trim();
    if (!v) { msg.textContent = L('구매 메일에 온 열쇠를 넣어 주세요.', 'Enter the key from your purchase email.'); return; }
    msg.textContent = L('확인 중…', 'Checking…');
    try {
      const d = await pass.check(v);
      if (d && d.ok) {
        msg.textContent = L('열렸어요! 지금부터 24시간 동안 전부 볼 수 있어요.', 'Unlocked! Everything is open for 24 hours.');
        setTimeout(() => { back.remove(); refreshPassUi(); if (current) openFile(current, { keepHistory: true }); }, 700);
      } else if (d && d.reason === 'expired') {
        msg.textContent = L('이 열쇠는 24시간이 지났어요. (처음 넣은 때부터 24시간)', 'This key has expired (24 h from first use).');
      } else {
        msg.textContent = L('열쇠를 찾지 못했어요. 글자를 다시 확인해 주세요.', 'Key not found. Please check for typos.');
      }
    } catch { msg.textContent = L('서버에 닿지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.', 'Could not reach the server. Check your connection and try again.'); }
  };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
  const back = h('div', { class: 'pay-back', onclick: (e) => { if (e.target === back) back.remove(); } },
    h('div', { class: 'pay-card', role: 'dialog', 'aria-modal': 'true' },
      h('h3', {}, why === 'print' ? L('인쇄 · PDF 저장 · 내려받기', 'Print · Save as PDF · Download') : L('나머지 보기', 'See the rest')),
      h('p', {}, L(`하루 이용권 ${CONFIG.priceKo} 하나로 24시간 동안:`, `One day pass ${CONFIG.priceEn} unlocks for 24 hours:`)),
      h('ul', {},
        h('li', {}, L('모든 파일 전체 보기 (쪽 수 제한 없음)', 'Full view of every file')),
        h('li', {}, L('인쇄 · PDF로 저장 · 변환해서 내려받기', 'Print · save as PDF · download converted')),
        h('li', {}, L('워터마크 없음 · 가입 없음 · 파일은 여전히 기기 밖으로 안 나가요', 'No watermark · no sign-up · files still never leave your device')),
      ),
      h('div', { class: 'pay-row' },
        h('a', { class: 'btn', href: CONFIG.buy, target: '_blank', rel: 'noopener' }, L('하루 이용권 사기', 'Buy day pass')),
        h('button', { class: 'btn ghost', onclick: () => back.remove() }, L('닫기', 'Close')),
      ),
      h('div', { class: 'pay-keybox' },
        h('p', {}, L('이미 샀어요 — 열쇠 넣기 (PDF300 이용권 열쇠도 그대로 돼요)', 'Already bought? Enter your key (PDF300 pass keys work too)')),
        h('div', { class: 'pay-row' }, input, h('button', { class: 'btn', onclick: go }, L('열기', 'Unlock'))),
        msg,
      ),
    ));
  document.body.append(back);
  setTimeout(() => input.focus(), 50);
}
export const askPay = payDialog;

function refreshPassUi() {
  const p = pass.get();
  document.querySelectorAll('.passstate').forEach((el) => {
    el.textContent = p
      ? L(`이용권 사용 중 · ${new Date(p.endsAt).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}까지`, `Pass active until ${new Date(p.endsAt).toLocaleString()}`)
      : '';
  });
}

// ── 화면 ──
const out = () => $('#out');
let current = null;      // 지금 연 파일
let navStack = [];       // 압축파일·첨부 안에서 연 파일 → 뒤로가기
const say = (m, err) => { const s = $('#status'); if (s) { s.textContent = m || ''; s.classList.toggle('err', !!err); } };

function setBusy(on, text) {
  const b = $('#busy');
  if (!b) return;
  b.hidden = !on;
  if (text) b.querySelector('span').textContent = text;
}

// 무료 미리보기를 자를 때 쓰는 도구 묶음 — 각 형식 처리기(handlers.js)에 넘긴다
function makeCtx(file, view) {
  const full = viewFull();
  const actions = $('#actions');
  actions.innerHTML = '';
  const ctx = {
    file, full, L, h, CONFIG, unlocked,
    pay: () => payDialog('print'), payView: () => payDialog('view'),
    out: view,
    lib: (p) => new URL('./lib/' + p, import.meta.url).href,
    url: (p) => new URL(p, import.meta.url).href,
    // n 개 중 몇 개를 보여줄까
    limit: (n) => (full ? n : Math.max(1, Math.ceil(n / 2))),
    // 나머지 안내 상자
    gate(hidden, unitKo = '쪽', unitEn = 'pages', total) {
      if (full) return null;
      const g = h('div', { class: 'gate' },
        h('div', { class: 'gate-in' },
          h('b', {}, L('🔒 여기까지 무료 미리보기', '🔒 Free preview ends here')),
          h('span', {}, hidden > 0
            ? L(`나머지 ${hidden}${unitKo}${total ? ` (전체 ${total}${unitKo})` : ''}는 하루 이용권으로 볼 수 있어요.`, `${hidden} more ${unitEn}${total ? ` of ${total}` : ''} with a day pass.`)
            : L('아래 절반은 하루 이용권으로 볼 수 있어요.', 'The rest is available with a day pass.')),
          h('button', { class: 'btn', onclick: () => payDialog('view') }, L('나머지 보기', 'See the rest')),
        ));
      view.append(g);
      return g;
    },
    // 흐르는 글(문서·메일·텍스트)의 아래 절반을 실제로 잘라낸다
    cutFlow(root, doc) {
      if (full) return false;
      return cutFlow(root);
    },
    // 그림 위쪽 절반만 남긴 캔버스
    halfCanvas(src, w, hgt) {
      const c = document.createElement('canvas');
      const hh = full ? hgt : Math.ceil(hgt / 2);
      c.width = w; c.height = hh;
      c.getContext('2d').drawImage(src, 0, 0, w, hgt, 0, 0, w, hgt);
      c.className = 'img' + (full ? '' : ' cut-img');
      return c;
    },
    // 돈 내면 쓰는 단추 (저장·변환)
    action(label, fn, { paid = true } = {}) {
      const b = h('button', { class: 'ib wide', onclick: async () => {
        if (paid && !unlocked()) return payDialog('print');
        try { await fn(); } catch (e) { console.error(e); say(L('저장하지 못했어요.', 'Could not save.'), true); }
      } }, label);
      actions.append(b);
      return b;
    },
    download(blob, name) {
      const a = h('a', { href: URL.createObjectURL(blob), download: name });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    },
    // 압축파일·메일 첨부 안의 파일을 같은 화면에서 연다
    openInner(f) { navStack.push(current); openFile(f, { inner: true }); },
    info(rows) {
      return h('dl', { class: 'meta' }, rows.filter((r) => r && r[1] != null && r[1] !== '').map(([k, v]) => [h('dt', {}, k), h('dd', {}, v)]));
    },
    note(msg, kind = '') { const p = h('p', { class: 'vnote2 ' + kind }, msg); view.append(p); return p; },
    say, setBusy,
    beforePrint: null,    // 처리기가 인쇄 전에 남은 쪽을 다 그리게 할 때
  };
  return ctx;
}

// 아래 절반을 DOM 에서 실제로 지운다 (개발자도구로 봐도 없도록)
function cutFlow(root) {
  const total = root.scrollHeight;
  if (total < 120) return false;
  const cut = Math.max(80, Math.round(total / 2));
  const top0 = root.getBoundingClientRect().top - root.scrollTop;
  const walk = (el) => {
    for (const c of [...el.children]) {
      const r = c.getBoundingClientRect();
      const t = r.top - top0, b = r.bottom - top0;
      if (t >= cut) c.remove();
      else if (b > cut && c.children.length) walk(c);
    }
  };
  walk(root);
  root.style.maxHeight = cut + 'px';
  root.classList.add('cut');
  return true;
}

let ctxNow = null;
let handlersMod = null;
async function handlers() {
  if (!handlersMod) handlersMod = await import(`./handlers.js?v=${V}`);
  return handlersMod;
}

export async function openFile(file, opts = {}) {
  if (!file) return;
  current = file;
  if (!opts.inner && !opts.keepHistory) navStack = [];
  document.body.classList.add('viewing');
  if (!opts.keepHistory && !opts.inner) { try { history.pushState({ v: 1 }, ''); } catch {} }
  $('#fname').textContent = file.name || L('파일', 'file');
  $('#back').title = navStack.length ? L('뒤로', 'Back') : L('다른 파일 열기', 'Open another file');
  const view = h('div', { class: 'view' });
  out().replaceChildren(view);
  document.getElementById('pagesize')?.remove();
  $('#zoomv').textContent = '100%';
  out().style.setProperty('--z', 1); zoom = 1;
  setBusy(true, L('여는 중…', 'Opening…'));
  window.scrollTo(0, 0);
  const ctx = makeCtx(file, view);
  ctxNow = ctx;
  refreshPassUi();
  const modeNote = $('#modenote');
  modeNote.textContent = (IN_APP && CONFIG.appMode === 'free') ? '' : ctx.full
    ? (unlocked() ? L('전체 보기 · 이용권 사용 중', 'Full view · pass active') : L('전체 보기 무료 · 인쇄·저장은 이용권', 'Viewing is free · print/save need a pass'))
    : L('앞 절반 무료 미리보기', 'Free preview: first half');
  try {
    const H = await handlers();
    const kind = await H.sniff(file);
    $('#ftype').textContent = kind.label || '';
    await H.render(kind, ctx);
  } catch (e) {
    console.error(e);
    view.append(h('div', { class: 'errbox' },
      h('b', {}, L('이 파일은 열지 못했어요.', 'Could not open this file.')),
      h('p', {}, String(e && e.userMessage ? (lang === 'en' && e.userMessageEn ? e.userMessageEn : e.userMessage) : L('파일이 깨졌거나, 아직 지원하지 않는 형식이에요.', 'The file may be damaged or the format is not supported yet.'))),
    ));
  } finally { setBusy(false); }
}

let zoom = 1;
function setZoom(z) {
  zoom = Math.max(0.4, Math.min(3, z));
  out().style.setProperty('--z', zoom);
  $('#zoomv').textContent = Math.round(zoom * 100) + '%';
}

function closeView() {
  if (navStack.length) { const prev = navStack.pop(); openFile(prev, { inner: true, keepHistory: true }); return; }
  document.body.classList.remove('viewing');
  out().replaceChildren();
  current = null; ctxNow = null;
  const fi = $('#file'); if (fi) fi.value = '';
}

async function doPrint() {
  if (!unlocked()) return payDialog('print');
  if (ctxNow && ctxNow.beforePrint) { setBusy(true, L('인쇄 준비 중…', 'Preparing…')); try { await ctxNow.beforePrint(); } finally { setBusy(false); } }
  const t = document.title;
  if (current) document.title = current.name.replace(/\.[^.]+$/, '');
  window.print();
  setTimeout(() => (document.title = t), 1000);
}

function init() {
  applyLang();
  refreshPassUi();
  const fi = $('#file');
  fi.addEventListener('change', (e) => openFile(e.target.files[0]));
  const drop = $('#drop');
  let depth = 0;
  window.addEventListener('dragenter', (e) => { e.preventDefault(); depth++; document.body.classList.add('dragging'); });
  window.addEventListener('dragover', (e) => e.preventDefault());
  window.addEventListener('dragleave', () => { if (--depth <= 0) { depth = 0; document.body.classList.remove('dragging'); } });
  window.addEventListener('drop', (e) => {
    e.preventDefault(); depth = 0; document.body.classList.remove('dragging');
    const f = e.dataTransfer && e.dataTransfer.files[0];
    if (f) openFile(f);
  });
  drop.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fi.click(); } });
  $('#back').onclick = () => { if (navStack.length) closeView(); else if (history.state && history.state.v) history.back(); else closeView(); };
  window.addEventListener('popstate', () => { if (document.body.classList.contains('viewing')) { navStack = []; closeView(); } });
  $('#print').onclick = doPrint;
  $('#zin').onclick = () => setZoom(zoom * 1.2);
  $('#zout').onclick = () => setZoom(zoom / 1.2);
  $('#zoomv').onclick = () => setZoom(1);
  document.querySelectorAll('.langbtn').forEach((b) => (b.onclick = () => {
    lang = lang === 'en' ? 'ko' : 'en';
    try { localStorage.setItem('open_lang', lang); } catch {}
    applyLang(); refreshPassUi();
    if (current) openFile(current, { keepHistory: true, inner: navStack.length > 0 });
  }));
  document.querySelectorAll('.passbtn').forEach((b) => (b.onclick = () => payDialog('view')));
  window.addEventListener('beforeprint', () => { if (!unlocked()) document.body.classList.add('noprint-all'); });
  window.addEventListener('afterprint', () => document.body.classList.remove('noprint-all'));
  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'p' && document.body.classList.contains('viewing')) { e.preventDefault(); doPrint(); }
  });
  // 안드로이드 「공유」로 받은 파일 — 서비스워커가 잠깐 기기 안 캐시에 넣어둔 것을 꺼낸다 (서버로 안 감)
  const qs = new URLSearchParams(location.search);
  if (qs.has('shared') && 'caches' in window) {
    (async () => {
      try {
        const c = await caches.open('open-share');
        const r = await c.match('shared-file');
        if (r) {
          const name = decodeURIComponent(r.headers.get('X-File-Name') || 'shared');
          const blob = await r.blob();
          await c.delete('shared-file');
          openFile(new File([blob], name, { type: blob.type }));
        } else say(L('공유받은 파일을 찾지 못했어요. 파일을 직접 골라 주세요.', 'Could not find the shared file. Please pick it directly.'), true);
      } catch (e) { console.error(e); }
    })();
  }
  if (qs.has('shared') || qs.has('app')) { try { history.replaceState(null, '', location.pathname); } catch {} }
  // 설치한 앱(PWA·안드로이드 앱)에서 「연결 프로그램 / 다른 앱으로 열기」로 열었을 때
  if ('launchQueue' in window) {
    window.launchQueue.setConsumer(async (p) => { if (p.files && p.files.length) openFile(await p.files[0].getFile()); });
  }
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register(new URL('./sw.js', import.meta.url).href, { scope: new URL('./', import.meta.url).pathname }).catch(() => {});
  }
  say(L('준비됐어요. 파일을 끌어다 놓거나 고르세요.', 'Ready. Drop a file or pick one.'));
  // 첫 화면 뒤에 처리기를 미리 받아 둔다 (작다)
  setTimeout(() => handlers().catch(() => {}), 1500);
}

// 시험용 (Playwright)
window.__open = { openFile, CONFIG, unlocked };
init();
