// hd.js — 재미나이 매끈한 그림 (형 12/31 「픽셀 맞추지 말고 그대로」). 그림은 img/hd/ (hd_prep.py 로 2배 크기로 줄임), 기준점은 img/hd/hd.json
// 맨 뒤에 읽힘: 그리는 함수(drawDog·drawPal·drawDogAt·drawSheepSpr·drawSheepCol·headPt·바닥 짓기)를 덮어씀. 그림이 없으면 옛 픽셀 그림 그대로 (옛 것은 안 지움)
// 크기·부딪힘은 그대로: 개는 옛 48칸 안에 들게, 양은 옛 32칸 안에 들게. 그림은 왼쪽을 봄 (옛 것과 같음) → 오른쪽은 뒤집기
'use strict';
const HD = { ok: false, J: null, bl: {}, head: new WeakMap() };
function hdHeadOf(d) { const h = HD.ok && HD.head.get(d); return h && G.time - h[3] < 0.1 ? h : null; } // 이번에 그린 머리 꼭대기 [x, y, 머리폭]
const HD_BREEDS = ['보더콜리', '코기', '진도견', '삽살개', '골든리트리버', '저먼셰퍼드'];
const HD_DOG_FR = ['가만1', '가만2', '걷기1', '걷기2', '걷기3', '걷기4', '달리기1_펴기', '달리기2_모으기', '달리기3_펴기', '달리기4_모으기', '앉기1', '앉기2', '하품1', '하품2', '짖기1', '짖기2', '자기1', '자기2', '터그', '얼굴_기본', '얼굴_기쁨'];
// 옛 시트 줄 → 새 그림 (0가만 1걷기 2달리기 3하품 4앉기 5짖기, 6 = 잠)
const HD_ROWS = [['가만1', '가만2'], ['걷기1', '걷기2', '걷기3', '걷기4'], ['달리기1_펴기', '달리기2_모으기', '달리기3_펴기', '달리기4_모으기'], ['하품1', '하품2', '하품2', '하품1'], ['앉기1', '앉기2'], ['짖기1', '짖기2'], ['자기1', '자기2']];
const HD_PUP = 0.7;      // 아기 강아지: 어른 그림 0.7배 (아기 그림은 아직 없음)
const HD_DOG_FIT = 46;   // 가만1 이 옛 48칸 안에 (긴 쪽 46)
const HD_SHEEP_FIT = 31; // 양 가만(보통)이 옛 32칸 안에
const HD_MISC = ['꾸미기/리본', '꾸미기/모자', '꾸미기/목걸이', '꾸미기/스카프', '꾸미기/양리본', '꾸미기/양모자', '꾸미기/화관', '꾸미기/양목걸이', '꾸미기/깃발목줄',
  '꾸미기/얼룩_흙1', '꾸미기/얼룩_흙2', '꾸미기/얼룩_풀1', '꾸미기/털뭉치', '꾸미기/빗', '꾸미기/솔',
  '마당/통나무집_낮', '마당/통나무집_밤', '마당/개집', '마당/밥그릇_빈', '마당/밥그릇_가득', '마당/물통_빈', '마당/물통_가득', '마당/나무_활엽', '마당/나무_침엽', '마당/나무_큰활엽',
  '마당/덤불', '마당/바위1', '마당/바위2', '마당/꽃1', '마당/꽃2', '마당/꽃3', '마당/울타리_조각', '마당/울타리_기둥',
  '바닥/풀_짧은', '바닥/풀_꽃섞인', '바닥/잔디_대회장', '바닥/흙', ...Array.from({ length: 16 }, (_, i) => '바닥/흙길_' + (i < 10 ? '0' : '') + i)];
// 강아지 꾸미기: 양 가게의 4개 + 스카프 (모자와 같이 열림). 개마다 d.deco 하나 (양의 ref.deco 와 같은 꼴)
const DOG_DECOS = DECOS.concat([{ id: 'scarf', ko: '스카프', en: 'Scarf', wool: 6, coin: 25, open: { 탄: 10 } }]);
const DOG_DECO_IMG = { ribbon: '리본', hat: '모자', necklace: '목걸이', scarf: '스카프', crown: '화관' };

function hdImg(name) { return new Promise(res => { const im = new Image(); im.onload = () => { IMG['hd/' + name] = im; res(true); }; im.onerror = () => { console.warn('hd 그림 없음', name); res(false); }; im.src = 'img/hd/' + name + '.png'; }); }
function hdLoadBreed(b) {
  if (HD.bl[b]) return HD.bl[b].p; const st = HD.bl[b] = { ok: false };
  st.p = Promise.all(HD_DOG_FR.map(f => hdImg('개/' + b + '/' + f))).then(r => { st.ok = r.every(Boolean); });
  return st.p;
}
function hdLoad() {
  return fetch('img/hd/hd.json').then(r => r.json()).then(j => {
    HD.J = j;
    const sheep = Object.keys(j.sheep).map(n => '양/' + n);
    return Promise.all([...HD_MISC, ...sheep].map(hdImg)).then(r => {
      if (!r.every(Boolean)) return;
      const need = new Set(save.dogs.filter(d => !d.gift).map(d => d.breed)); if (DOG_DEBUG) need.add(DOG_DEBUG.replace(/_아기$/, ''));
      return Promise.all([...need].filter(b => HD_BREEDS.includes(b)).map(hdLoadBreed)).then(() => { HD.ok = true; });
    });
  }).catch(e => { console.warn('hd', e); HD.ok = false; });
}
// ---- 그리기 도우미 ----
function hdSmooth(on) { const p = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = on; if (on) ctx.imageSmoothingQuality = 'high'; return p; }
// 그림 name 을 가로 w 로 (세로는 비율대로), 아래 가운데가 (cx, by)
function hdPutW(name, cx, by, w, flip) {
  const im = IMG['hd/' + name]; if (!im) return false; const h = w * im.height / im.width, p = hdSmooth(true);
  if (flip) { ctx.save(); ctx.translate(cx, 0); ctx.scale(-1, 1); ctx.drawImage(im, -w / 2, by - h, w, h); ctx.restore(); } else ctx.drawImage(im, cx - w / 2, by - h, w, h);
  ctx.imageSmoothingEnabled = p; return true;
}
function hdPutH(name, cx, by, h, flip) { const im = IMG['hd/' + name]; if (!im) return false; return hdPutW(name, cx, by, h * im.width / im.height, flip); }

// ---- 강아지 ----
function hdDogOf(d) { // 그릴 수 있으면 { b, pup, key }
  if (!HD.ok || !d || d.gift) return null; const k = dogKeyOf(d); if (!k || k.slice(0, 2) !== '개/') return null;
  const nm = k.slice(2), pup = nm.endsWith('_아기'), b = nm.replace(/_아기$/, '');
  if (!HD_BREEDS.includes(b) || !HD.J.dog[b]) return null;
  const st = HD.bl[b]; if (!st) { hdLoadBreed(b); return null; } if (!st.ok) return null;
  return { b, pup };
}
function hdDogScale(b) { return HD_DOG_FIT / HD.J.dog[b].fit; } // 그림 1px → 게임 몇 px
function hdRule(b, item, face) { // 강아지_기준점.json 「권장」: 기본 → 견종 → 얼굴. 화관은 리본 자리에 조금 넓게
  const R = HD.J.dogRule, bk = { 진도견: '진도', 골든리트리버: '골든' }[b] || b, src = item === '화관' ? '리본' : item;
  const r = Object.assign({ dx: 0, dy: 0 }, R.기본[src], (R.견종[bk] || {})[src] || {});
  if (item === '화관') { r.폭 = 0.8; r.dy += 0.06; }
  if (face) { Object.assign(r, (R.얼굴 || {})[src] || {}); if (item === '스카프') { r.dy += 0.25; r.폭 = 0.62; } } // 얼굴 가까이: 스카프가 입을 가려서 머리폭 25% 내림
  return r;
}
function hdDeco(e, name, rule, flipNo) { // 그림 칸 좌표(원점=그림 왼쪽 위)에 꾸미기 하나
  const im = IMG['hd/꾸미기/' + name]; if (!im || !e.hw) return;
  const w = rule.폭 * e.hw, h = w * im.height / im.width, px = (rule.기준 === '목' ? e.nx : e.hx) + rule.dx * e.hw, py = (rule.기준 === '목' ? e.ny : e.hy) + rule.dy * e.hw;
  ctx.drawImage(im, px - w / 2, rule.앵커 === 'c' ? py - h / 2 : py - h, w, h);
}
// d 를 그림 fr 로, 발이 (cx, fy), 배율 k (옛 정수 배), flip = 오른쪽 봄
function hdDrawDog(d, fr, cx, fy, k, flip, face) {
  const o = hdDogOf(d); if (!o) return false;
  const e = HD.J.dog[o.b].fr[fr]; if (!e) return false;
  const im = coatSheet('hd/개/' + o.b + '/' + fr, d.coat | 0); if (!im) return false;
  const s = face ? k : hdDogScale(o.b) * k * (o.pup ? HD_PUP : 1);
  const p = hdSmooth(true); ctx.save(); ctx.translate(cx, fy); if (flip) ctx.scale(-1, 1); ctx.scale(s, s); ctx.translate(-e.w / 2, -e.f);
  ctx.drawImage(im, 0, 0, e.w, e.h);
  const dn = DOG_DECO_IMG[d.deco]; if (dn) hdDeco(e, dn, hdRule(o.b, dn, face));
  HD.head.set(d, [cx + (flip ? -1 : 1) * (e.hx - e.w / 2) * s, fy - (e.f - e.hy) * s, e.hw * s, G.time]);
  ctx.restore(); ctx.imageSmoothingEnabled = p; return true;
}
function hdFrame(row, f) { const L = HD_ROWS[row] || HD_ROWS[0]; return L[((f | 0) % L.length + L.length) % L.length]; }
function hdDogW(d, fr, k) { const o = hdDogOf(d); if (!o) return 0; const e = HD.J.dog[o.b].fr[fr]; return e.w * hdDogScale(o.b) * k * (o.pup ? HD_PUP : 1); }

const _drawDog = drawDog;
drawDog = function (cx, cy) {
  const d = G.dog; if (!hdDogOf(save.dog)) return _drawDog(cx, cy);
  const R = DOG_ROWS[d.mode] || DOG_ROWS.idle; let f = Math.floor(d.anim) % R[1], row = R[0];
  if (d.mode === 'yawn') f = Math.min(3, Math.floor(d.anim * 1.8));
  if (G.mode === 'yard' && G.sleepy && d.mode === 'sit' && G.ai && G.ai.feed === 0) { row = 6; f = Math.floor(G.time * 0.7) % 2; } // 밤: 개집 앞에서 잠
  const x = Math.round(d.x) - cx + (G.mode === 'yard' && G.dogW && G.dogW.leanT > 0 ? G.dogW.lean | 0 : 0), y = Math.round(d.y) - cy;
  const pup = dogFS() !== 48; shadow(x, y, pup ? 18 : 26);
  hdDrawDog(save.dog, hdFrame(row, f), x, y - 1 - (d.bob || 0), 1, d.face < 0);
};
const _drawPal = drawPal;
drawPal = function (p, cx, cy) {
  const d = p.ref; if (!hdDogOf(d)) return _drawPal(p, cx, cy);
  if (p.inHouse) return;
  const R = p.mode === 'walk' ? DOG_ROWS.walk : p.mode === 'sit' ? DOG_ROWS.sit : DOG_ROWS.idle, FS = dogFSOf(d);
  let row = R[0], f = Math.floor(p.anim) % R[1]; if (G.sleepy) { row = 6; f = Math.floor(G.time * 0.7 + p.anim) % 2; }
  const hop = p.hop > 0 ? Math.round(Math.sin(p.hop / 0.45 * Math.PI) * 6) : 0;
  const x = Math.round(p.x) - cx + (p.shiver > 0 ? (Math.floor(G.time * 12) % 2 ? 1 : -1) : 0) + (p.leanT > 0 ? p.lean | 0 : p.petT > 0 ? 2 : 0) + (p.ref.days < 2 && p.mode === 'walk' ? (Math.floor(G.time * 6) % 2 ? 1 : -1) : 0), y = Math.round(p.y) - cy;
  shadow(x, y, FS === 48 ? 26 : 18);
  hdDrawDog(d, hdFrame(row, f), x, y - 1 - hop, 1, p.face < 0);
  if (p.tagT > 0) { const n = dogLabel(d); txt(n.length > 4 ? n.slice(0, 4) + '…' : n, x, y - FS - 8, 11, '#fff', 'center'); }
  if (G.sleepy && Math.floor(G.time * 1.2 + p.anim) % 2 === 0) txt('z', x + 10, y - FS + 4 - Math.floor((G.time * 5) % 6), 11, '#c8d8ff', 'center');
};
const _drawDogAt = drawDogAt;
drawDogAt = function (d, row, f, cx, by, k, flip) { // 바닥 가운데(cx,by), 옛 칸 S = FS×k 의 바닥
  const FS = dogFSOf(d);
  if (!hdDrawDog(d, hdFrame(row, f), Math.round(cx), by - Math.round(4 * k * FS / 48), k, flip)) _drawDogAt(d, row, f, cx, by, k, flip);
};
// 쓰담: 얼굴이 가까이 옴 (옛 48칸 ×2→×4 를 부드럽게). 눌렀거나 다 하면 기쁜 얼굴
function hdPetFace(cd, c, hop) {
  const o = hdDogOf(cd); if (!o) return false;
  const on = Math.min(1, (G.time - (c.t0 || 0)) / 0.28), k = 2 + 2 * (1 - (1 - on) * (1 - on)), S = 48 * k, breathe = Math.sin(G.time * 2.2) * 2;
  const fr = c.done || input.down ? '얼굴_기쁨' : '얼굴_기본', e = HD.J.dog[o.b].fr[fr], s = S * 0.72 / Math.max(e.w, e.h); // 옛 얼굴은 칸 아래 ¾만 채웠음 → 제목을 안 가리게
  return hdDrawDog(cd, fr, 180, 296 + 6 - hop + breathe - (e.h - e.f) * s, s, false, true);
}
// 터그: 이빨로 뼈를 문 그림. 돌려줌 = 줄이 시작할 입(뼈 끝) 자리
function hdTugDog(d, g, dx, ry, S) {
  const o = hdDogOf(d); if (!o) return null;
  const fr = g.st === 'win' ? hdFrame(5, Math.floor(G.time * 6)) : g.st === 'lose' ? hdFrame(2, Math.floor(G.time * 10)) : '터그';
  const K = 1.7, e = HD.J.dog[o.b].fr[fr], s = hdDogScale(o.b) * K * (o.pup ? HD_PUP : 1), w = e.w * s; // 뼈 문 그림은 몸이 길어서 조금 작게
  const cx = dx + w / 2, fy = ry + 9 - (g.st === 'win' ? (Math.floor(G.time * 6) % 2) * 6 : 0);
  ctx.fillStyle = 'rgba(20,40,25,0.25)'; ctx.beginPath(); ctx.ellipse(dx + w / 2, ry + 12, Math.max(2, w / 2 - 10), 2.6, 0, 0, Math.PI * 2); ctx.fill(); // softfx: 둥근 그림자
  hdDrawDog(d, fr, cx, fy, K, true);
  if (fr === '터그') return [Math.round(cx + (e.w / 2 - e.bx) * s), Math.round(fy - (e.f - e.by) * s)];
  return [Math.round(cx + (e.w / 2 - e.hx + e.hw * 0.4) * s), Math.round(fy - (e.f - e.hy - e.hw * 0.7) * s)];
}

// ---- 양 ----
function hdSheepName(ref, row, f) {
  const w = ref ? ref.wool : 50, v = w >= LONG ? '긴' : w < SHORN ? '깎은' : '보통';
  let p = row === 1 ? ((f | 0) % 4 < 2 ? '걷기1' : '걷기2') : row === 2 ? '먹기' : row === 3 ? '앉기' : row === 4 ? ((ref && ref.id | 0) % 2 ? '자기b' : '자기') : row === 5 ? '놀람' : '가만';
  if (v === '긴' && (p === '걷기1' || p === '걷기2' || p === '앉기')) return '양_' + p + '_긴2';
  return '양_' + p + '_' + v;
}
function hdSheepS() { return HD_SHEEP_FIT / Math.max(HD.J.sheep['양_가만_보통'].w, HD.J.sheep['양_가만_보통'].h); }
const HD_SHEEP_DECO = { // 머리폭 배수. b = 아래끝을 점에, c = 가운데를 점에
  ribbon: ['양리본', { 기준: '머리', 폭: 0.5, dx: -0.12, dy: 0.14, 앵커: 'b' }], hat: ['양모자', { 기준: '머리', 폭: 0.88, dx: 0, dy: 0.2, 앵커: 'b' }],
  crown: ['화관', { 기준: '머리', 폭: 0.92, dx: 0, dy: 0.3, 앵커: 'b' }], necklace: ['양목걸이', { 기준: '목', 폭: 0.62, dx: 0.05, dy: 0.16, 앵커: 'c' }] }; // 목 점 = 턱 → 입을 안 가리게 아래로
const HD_FLAG = ['깃발목줄', { 기준: '목', 폭: 0.78, dx: 0.08, dy: 0.14, 앵커: 'c' }];
const HD_DIRT = [['얼룩_흙1', 0.3, -0.12], ['얼룩_풀1', 0.75, 0.12], ['얼룩_흙2', 0.05, 0.3]]; // 더러울수록 얼룩 수가 늘어남 (색 말고 개수로도 앎)
function hdSheep(ref, row, f, dx, dy, flip, k, flag, onlyFlag, tint) {
  if (!HD.ok) return false; const n = hdSheepName(ref, row, f), e = HD.J.sheep[n], im0 = IMG['hd/양/' + n]; if (!e || !im0) return false;
  const im = tint ? tintSheet(im0, tint) : im0, s = hdSheepS() * k, p = hdSmooth(true);
  ctx.save(); ctx.translate(dx + 16 * k, dy + 30 * k); if (flip) ctx.scale(-1, 1); ctx.scale(s, s); ctx.translate(-e.w / 2, -e.f);
  if (!onlyFlag) {
    ctx.drawImage(im, 0, 0, e.w, e.h);
    if (ref && ref.clean < 92 && e.hw) { const cnt = ref.clean < 50 ? 3 : ref.clean < 72 ? 2 : 1, sz = e.hw * 0.34; ctx.globalAlpha = Math.min(1, 0.45 + (92 - ref.clean) / 60);
      for (let i = 0; i < cnt; i++) { const [nm, ox, oy] = HD_DIRT[i], di = IMG['hd/꾸미기/' + nm]; if (di) ctx.drawImage(di, e.bx + ox * e.hw - sz / 2, e.by + oy * e.hw - sz / 2, sz, sz * di.height / di.width); }
      ctx.globalAlpha = 1; }
    if (ref && HD_SHEEP_DECO[ref.deco]) hdDeco(e, HD_SHEEP_DECO[ref.deco][0], HD_SHEEP_DECO[ref.deco][1]);
  }
  if (flag) hdDeco(e, HD_FLAG[0], HD_FLAG[1]);
  ctx.restore(); ctx.imageSmoothingEnabled = p; return true;
}
const _drawSheepSpr = drawSheepSpr;
drawSheepSpr = function (ref, row, f, dx, dy, flip, k, flag) { if (!hdSheep(ref, row, f, dx, dy, flip, k, flag)) _drawSheepSpr(ref, row, f, dx, dy, flip, k, flag); };
const _drawSheepCol = drawSheepCol;
drawSheepCol = function (s, x, y, row, f, hop, limpBob) { // 색깔 양 (●▲■ 모양 표는 그대로)
  if (!hdSheep(s.ref, row[0], f, x - 16, y - 30 - hop + limpBob, s.face < 0, 1, s.flag, false, s.col)) return _drawSheepCol(s, x, y, row, f, hop, limpBob);
  if (!s.penned) shapeMark(x, y - 40 - hop, s.col | 0, false);
};
function hdFlagTop(s, x, y) { return hdSheep(s.ref, s.bangRow, s.bangF, x, y, s.face < 0, 1, true, true); }
const _headPt = headPt;
headPt = function (row, f) { if (!HD.ok) return _headPt(row, f); const e = HD.J.sheep[hdSheepName(null, row, f)], s = hdSheepS(); return e && e.hw ? [16 + (e.hx - e.w / 2) * s, 30 - (e.f - e.hy) * s] : _headPt(row, f); };
function hdTool(kind, x, y) { return HD.ok && hdPutW('꾸미기/' + (kind === 'brush' ? '솔' : '빗'), Math.round(x), Math.round(y) - 14, kind === 'brush' ? 30 : 40, false); }

// ---- 마당·들판 소품 ----
const HD_FIELD_PROP = { '나무_활엽': ['마당/나무_활엽', 'h', 94, 93], '나무_침엽': ['마당/나무_침엽', 'h', 96, 93], '덤불_둥근': ['마당/덤불', 'w', 32, 22], '덤불_뾰족': ['마당/덤불', 'w', 30, 22, true],
  '바위_40x28': ['마당/바위1', 'w', 38, 25], '바위_24x20': ['마당/바위2', 'w', 27, 18] }; // [그림, 맞출 쪽, 크기, 발 y(그림 칸 위에서)]
const HD_FLAT = { '꽃_데이지': '마당/꽃1', '꽃_튤립': '마당/꽃2', '풀무더기': '마당/꽃3' };
function hdDefaultDoghouse() { return !DOGH_LIST.some(h => h.code === save.doghouse); } // 산 집이 없을 때만 새 개집 (산 집은 그 집 그림 그대로)
function hdProp(o, cx, cy) {
  if (!HD.ok) return false; const x = o.x - cx, y = o.y - cy;
  if (o.kind === 'fence') return hdPutW('마당/울타리_조각', x + 16, y + 24, 32);
  if (o.kind === 'post') return hdPutH('마당/울타리_기둥', x + 6.5, y + 24, 25);
  if (o.kind === 'spr') {
    switch (o.img) {
      case '마당/옛집': return hdPutW(nightTint() ? '마당/통나무집_밤' : '마당/통나무집_낮', x + 63, y + 108, 132);
      case '마당/밥그릇': return hdPutW(o.sx ? '마당/밥그릇_가득' : '마당/밥그릇_빈', x + 12, y + 15, 28);
      case '마당/물통': return hdPutW(o.sx ? '마당/물통_가득' : '마당/물통_빈', x + 12, y + 16, 32);
      case '마당/나무_침엽': return hdPutH('마당/나무_침엽', x + 32, y + 94, 96);
      case '마당/나무_활엽': return hdPutH('마당/나무_활엽', x + 32, y + 94, 94);
      case '마당/나무_큰활엽': return hdPutH('마당/나무_큰활엽', x + 48, y + 138, 138);
      case '개집/g_wood': return hdDefaultDoghouse() && hdPutW('마당/개집', x + 32, y + 63, 68, o.flip);
    }
    return false;
  }
  const m = HD_FIELD_PROP[o.kind]; if (!m) return false; const K = PROP_KIND[o.kind];
  return m[1] === 'h' ? hdPutH(m[0], x + K.w / 2, y + m[3], m[2], m[4]) : hdPutW(m[0], x + K.w / 2, y + m[3], m[2], m[4]);
}
function hdFlat(f, x, y) { const n = HD_FLAT[f.kind]; return !!n && HD.ok && hdPutW(n, x + 8, y + 16, 19, (f.x * 7 + f.y) % 2 === 0); }

// ---- 바닥 (2배 캔버스, 타일 120칸 = 2배로 240px). 흙길 16갈래: 북1 동2 남4 서8 (미리보기_흙길16.png 의 4×4 차례) ----
const HD_GK = 2, HD_T = 120;
function hdCanvas(w, h) { const c = document.createElement('canvas'); c.width = w * HD_GK; c.height = h * HD_GK; c.hdK = HD_GK; const g = c.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.scale(HD_GK, HD_GK); return [c, g]; }
function hdTile(g, name, x, y) { g.drawImage(IMG['hd/바닥/' + name], x, y, HD_T + 0.5, HD_T + 0.5); } // 반 px 겹쳐 이음매 없앰
function hdPathGround(w, h, ox, oy, isD, seed) {
  const [c, g] = hdCanvas(w, h), r = mulberry(seed);
  for (let ty = 0; oy + ty * HD_T < h; ty++) for (let tx = 0; ox + tx * HD_T < w; tx++) {
    const x = ox + tx * HD_T, y = oy + ty * HD_T;
    if (isD(tx, ty)) { const m = (isD(tx, ty - 1) ? 1 : 0) | (isD(tx + 1, ty) ? 2 : 0) | (isD(tx, ty + 1) ? 4 : 0) | (isD(tx - 1, ty) ? 8 : 0); hdTile(g, '흙길_' + (m < 10 ? '0' : '') + m, x, y); }
    else hdTile(g, r() < 0.14 ? '풀_꽃섞인' : '풀_짧은', x, y);
  }
  return c;
}
const _buildGround = buildGround;
buildGround = function () {
  if (!HD.ok) return _buildGround();
  const D = new Set(['2,1', '6,3', '1,11', '7,10']); // 흙 자리 (외딴 동그라미)
  for (let x = 1; x <= 7; x++) D.add(x + ',7'); for (let y = 3; y <= 6; y++) D.add('2,' + y); D.add('5,8'); D.add('5,9'); // 가로 흙길 + 갈래 둘
  groundCv = groundField = hdPathGround(1080, 1560, 0, 0, (x, y) => D.has(x + ',' + y), 20261230);
};
const _buildYard = buildYard;
buildYard = function () { // 집 앞 흙길: 문(가운데 x≈121)에서 아래로 (옛 흙길 자리)
  if (!HD.ok) return _buildYard();
  groundYard = hdPathGround(VW, VH, -60, 0, (x, y) => x === 1 && y >= 1 && y <= 4, 1230);
};
const _buildTrialArt = buildTrialArt;
buildTrialArt = function () {
  _buildTrialArt(); if (!HD.ok) return;
  const [c, g] = hdCanvas(1080, TRIAL_H);
  for (let y = 0; y < TRIAL_H; y += HD_T) for (let x = 0; x < 1080; x += HD_T) hdTile(g, '잔디_대회장', x, y);
  g.save(); g.beginPath(); g.rect(0, TR.fence + 10, 96, TRIAL_H); g.clip(); // 관중 자리: 흙 띠
  for (let y = TR.fence + 10; y < TRIAL_H; y += HD_T) hdTile(g, '흙', 0, y); g.restore();
  g.fillStyle = 'rgba(60,40,20,0.35)'; g.fillRect(95, TR.fence + 10, 2, TRIAL_H);
  groundTrial = c;
};
// 바닥 캔버스 그리기 (옛 1배 · 새 2배 둘 다)
function drawGround(cv0, sx, sy) { const k = cv0.hdK || 1, p = hdSmooth(k !== 1); ctx.drawImage(cv0, sx * k, sy * k, VW * k, VH * k, 0, 0, VW, VH); ctx.imageSmoothingEnabled = p; }

// ---- 강아지 상세: 꾸미기 고르기 (양 가게와 같은 값·같은 열림. 산 것은 양·강아지 같이 씀) ----
function hdDecoChips(d) {
  if (!hdDogOf(d)) return;
  DOG_DECOS.forEach((it, i) => {
    const x = i < 3 ? 32 : VW - 80, y = 103 + (i % 3) * 39, w = 48, h = 36, owned = !!save.owned[it.id], on = d.deco === it.id, lock = !owned && it.open && !isOpen(it.open);
    uiBtn(x, y, w, h, '', '', () => {
      if (on) { d.deco = ''; writeSave(); return; }
      if (lock) { toast('🔒 ' + openTxt(it.open).join(' ')); return; }
      if (!owned) {
        if (save.wool >= it.wool) save.wool -= it.wool; else if (save.coins >= it.coin) save.coins -= it.coin;
        else { toast(LG('🧶·💰가 모자라요 (🧶' + it.wool + ' / 💰' + it.coin + ')', 'Need 🧶' + it.wool + ' or 💰' + it.coin)); return; }
        save.owned[it.id] = true; sfx.coin();
      }
      d.deco = it.id; sparkle(VW / 2, 160, 14); writeSave();
    }, { sel: on, col: on ? '#ffe9a8' : '#fff3d6', name: 'dogdeco ' + it.id });
    hdPutH('꾸미기/' + DOG_DECO_IMG[it.id], x + w / 2, y + 20, 14);
    ltxt(on ? '✓' : owned ? (LANG === 'ko' ? it.ko : it.en).slice(0, 4) : lock ? '🔒' : '💰' + it.coin, x + w / 2, y + 21, 10, '#3a2a1e', 'center');
  });
}
const _scrDogDraw = SCR.dog.draw;
SCR.dog.draw = function () { _scrDogDraw.call(this); hdDecoChips(G.scrArg); };

// ---- hd3 (1/1): 남은 그림 — 늑대·여우 · 우편함 · 개집 · 대회(관중·농부·깃대·우리문) · 뽑기상자 ----
// 한 장씩 따로: 못 받은 그림만 옛 픽셀로 (HD.ok 는 안 건드림). 크기·기준점은 hd.json 「hd3」 (hd_prep.py), 묶음 안은 같은 배율
const HD3 = ['적/늑대_걷기', '적/늑대_도망', '적/늑대_으르렁예고', '적/여우_걷기', '적/여우_도망', '마당/우편함_깃발내림', '마당/우편함_깃발올림', '마당/개집_옛느낌', '마당/개집_파랑지붕',
  '대회/관중_곰인형', '대회/관중_밀짚모자아저씨', '대회/관중_아이', '대회/관중_할머니', '대회/대회농부_서있기', '대회/대회농부_손뼉', '대회/깃대_가로줄', '대회/깃대_점무늬', '대회/우리문_닫힘', '대회/우리문_열림',
  '뽑기/뽑기상자_닫힘', '뽑기/뽑기상자_열림'];
const hd3_load = hdLoad;
hdLoad = function () { return hd3_load().then(() => HD.J && HD.J.hd3 ? Promise.all(HD3.map(hdImg)) : null); };
// dig (1/1): 🥏 원반 · 🕳 구덩이 1~3 — 이음이 그리면 hd_prep.py 가 hd.json hd3 에 적음 → 그때만 읽음 (없는 파일은 안 부름 = 404 없음). 없으면 yard2.js 의 부드러운 코드 그림
const HD_DIG = ['마당/원반', '마당/구덩이_1', '마당/구덩이_2', '마당/구덩이_3', '마당/메운자리', '마당/나무팻말', // tama: 메운 자리 · 밭 팻말 · 밭가꾸기 그림 (hd_prep.py --tama)
  ...['빈밭', '물뿌리개', '씨봉투', '캔당근', '캔무', '캔딸기', ...['당근', '무', '딸기'].flatMap(c => ['싹', '중간', '다자람'].map(g => c + '_' + g))].map(n => '밭/' + n)];
const hdDig_load = hdLoad;
hdLoad = function () { return hdDig_load().then(() => HD.J && HD.J.hd3 ? Promise.all(HD_DIG.filter(n => HD.J.hd3[n]).map(hdImg)) : null); };
function hd3E(n) { return HD.ok && HD.J.hd3 && IMG['hd/' + n] ? HD.J.hd3[n] : null; }
function hd3K(ref, side, size) { const e = HD.J.hd3[ref]; return e ? size / e[side] : 0; } // 묶음 배율: 기준 그림의 가로(w)·세로(h) → 게임 px
// 그림 n 을 배율 s 로, 기준점 (ax = 그림 칸 x, 아래 끝) 이 (x, by). flip = 좌우 뒤집기 (기준점은 그대로)
function hd3Put(n, x, by, s, flip, ax, cut) { // cut = [그림 칸 x0, x1]: 가로로 그만큼만 (ax 는 x0 기준)
  const e = hd3E(n); if (!e || !s) return false; const im = IMG['hd/' + n], h = e.h * s, p = hdSmooth(true), a = (ax == null ? e.w / 2 : ax) * s, x0 = cut ? cut[0] : 0, cw = cut ? cut[1] - cut[0] : e.w, kx = im.width / e.w;
  ctx.save(); ctx.translate(x, 0); if (flip) ctx.scale(-1, 1); ctx.drawImage(im, x0 * kx, 0, cw * kx, im.height, -a, by - h, cw * s, h); ctx.restore(); ctx.imageSmoothingEnabled = p; return true;
}
// 🐺🦊 그림은 오른쪽을 봄 (옛 픽셀은 왼쪽 → face<0 이면 뒤집었음). 들어온 뒤 1.3초·양 곁에서 버틸 때 = 으르렁 · 움직임 = 걷기 · 쫓겨남 = 도망
const HD_WOLF_W = 34, HD_FOX_W = 36; // 걷기 그림 가로 (옛 32칸 안팎, 대장은 ×2)
function hdWolf(w, x, y, k) {
  if (!HD.ok) return false; const fox = w.kind === '여우', pre = fox ? '적/여우_' : '적/늑대_';
  const fr = w.st === 'flee' ? '도망' : !fox && (w.t < WOLF_WARN_T || w.timer > 0) ? '으르렁예고' : '걷기', n = pre + fr;
  const s = hd3K(pre + '걷기', 'w', (fox ? HD_FOX_W : HD_WOLF_W) * k); if (!hd3E(n)) return false;
  const moving = fr !== '으르렁예고' && !(w.timer > 0), bob = moving ? Math.abs(Math.sin(w.t * (fr === '도망' ? 14 : 10))) * (fr === '도망' ? 2 : 1.4) * k : 0;
  const shake = !moving && w.timer > 0 ? (Math.floor(G.time * 14) % 2 ? 0.6 : -0.6) : 0;
  return hd3Put(n, x + shake, y + 2 - bob, s, !(w.face < 0));
}
// 📮 깃발 내림 = 편지 없음 · 올림 = 새 편지 (모양으로 앎). 옛 24×44 자리, 기둥 아래 가운데 그대로
function hdMailbox(flag, x, y) { const s = hd3K('마당/우편함_깃발내림', 'h', 44); return hd3Put(flag ? '마당/우편함_깃발올림' : '마당/우편함_깃발내림', x + 12, y + 44, s, false); }
// 🏠 개집: 산 집 없음 = 옛느낌 · 가게 「나무 집」 = 파랑지붕
function hdDoghouseName() { return hdDefaultDoghouse() ? '마당/개집_옛느낌' : save.doghouse === 'basic' ? '마당/개집_파랑지붕' : ''; }
function hdDoghouse(x, by, w, flip, code) {
  const n = code === 'basic' ? '마당/개집_파랑지붕' : code === undefined ? hdDoghouseName() : ''; if (!n) return false;
  const e = hd3E(n); return !!e && hd3Put(n, x, by, w / HD.J.hd3['마당/개집_옛느낌'].w, flip);
}
function hdHousePrev(code, cx, by, flip) { return code === 'basic' && hdDoghouse(cx, by, 62, flip, 'basic'); } // house.js 가게 미리보기
// 🏆 대회장
const HD_FAN_H = 66; // 관중 키 (밀짚모자 아저씨 기준, 옛 34 → ×1.9, polish1)
const HD_FANS = ['대회/관중_밀짚모자아저씨', '대회/관중_아이', '대회/관중_할머니', '대회/관중_곰인형'];
const HD_GATE_FLAG = { '대회장/깃대_삼각': ['대회/깃대_점무늬', 1], '대회장/깃대_네모': ['대회/깃대_가로줄', 0] }; // [그림, 모양 0 ■ 1 ▲] — 깃발 천에 옛 모양 표를 그대로
function hdShapeOn(x, y, sh) { // 작은 흰 ▲/■ (검은 테) — 색 말고 모양으로 어느 문인지
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineWidth = 1.6; ctx.strokeStyle = '#2a1e16'; ctx.fillStyle = '#fff'; ctx.beginPath();
  if (sh) { ctx.moveTo(x, y - 3.6); ctx.lineTo(x + 3.8, y + 2.8); ctx.lineTo(x - 3.8, y + 2.8); ctx.closePath(); } else ctx.rect(x - 2.9, y - 2.9, 5.8, 5.8);
  ctx.stroke(); ctx.fill(); ctx.restore();
}
function hdTrialProp(o, x, y) {
  switch (o.img) {
    case '대회장/관중_A': case '대회장/관중_B': case '대회장/관중_C': { // 4명 중 하나 (자리로 정함 → 늘 같은 사람) · 환호 = 폴짝
      const n = HD_FANS[o.fan != null ? o.fan % 4 : ((o.x * 31 + o.y * 17) % 4 + 4) % 4]; return hd3Put(n, x + 12, y + 31 - (o.sx ? 4 : 0), hd3K('대회/관중_밀짚모자아저씨', 'h', HD_FAN_H), o.flip); }
    case '대회장/주인': return hd3Put(o.sx ? '대회/대회농부_손뼉' : '대회/대회농부_서있기', x + 16, y + 47, hd3K('대회/대회농부_서있기', 'h', 48), false);
    case '대회장/깃대_삼각': case '대회장/깃대_네모': {
      const [n, sh] = HD_GATE_FLAG[o.img], e = hd3E(n); if (!e) return false; const s = hd3K('대회/깃대_가로줄', 'h', 44), px = x + 6, by = y + 39;
      if (!hd3Put(n, px, by, s, o.flip, e.px)) return false;
      hdShapeOn(px + (o.flip ? -1 : 1) * (e.fx - e.px) * s * 0.92, by - (e.h - e.fy) * s, sh); return true; }
    case '대회장/우리입구': { // sx 0 = 열림 · 64 = 닫힘. 두 기둥 바깥 끝이 옛 64칸 양 끝에 · 기둥 밖 가로대 토막은 잘라냄 (옆 울타리와 겹침)
      const n = o.sx ? '대회/우리문_닫힘' : '대회/우리문_열림', e = hd3E(n); if (!e) return false; const c = HD.J.hd3['대회/우리문_닫힘'], s = 62 / (c.pr - c.pl);
      return hd3Put(n, x + 1, y + 40, s, false, 0, [e.pl, e.pr + 1]); }
  }
  return false;
}
const hd3_prop = hdProp;
hdProp = function (o, cx, cy) {
  if (HD.ok && o.kind === 'spr') {
    const x = o.x - cx, y = o.y - cy;
    if (o.img === '개집/g_wood' && hdDoghouse(x + 32, y + 63, 68, o.flip)) return true;
    if (o.img.startsWith('대회장/') && hdTrialProp(o, x, y)) return true;
  }
  return hd3_prop(o, cx, cy);
};
// 🎁 뽑기상자 (meta.js chest: 180 좌표 ×2 안). 닫힘 = 흔들림·폴짝 그대로 · 뚜껑이 날아가기 시작하면 = 열림 그림
const hd3_chest = chest;
chest = function (cx, floor, dx, lidDy, lidA) {
  const open = lidA < 1, n = open ? '뽑기/뽑기상자_열림' : '뽑기/뽑기상자_닫힘', s = HD.ok && HD.J.hd3 ? hd3K('뽑기/뽑기상자_닫힘', 'w', 70) : 0;
  if (!hd3E(n)) return hd3_chest(cx, floor, dx, lidDy, lidA);
  ctx.fillStyle = 'rgba(14,18,38,0.45)'; ctx.beginPath(); ctx.ellipse(cx + dx, floor + 1.5, 32, 2.6, 0, 0, Math.PI * 2); ctx.fill();
  const pop = open ? 1 + 0.06 * Math.max(0, 1 - (1 - lidA) * 3) : 1; // 열리는 순간 살짝 커짐
  return hd3Put(n, cx + dx, floor + 2 + (open ? 0 : Math.min(0, lidDy)), s * pop, false);
};

// ---- hd4 (1/1): 남은그림2 — 가게 집 10채 · 집 안 가구 6 · 대회(심판 체크깃발 · 관중쪽 울타리) ----
// hd3 처럼 한 장씩 따로: 못 받은 그림만 옛 픽셀로. 크기는 옛 그림이 차지하던 칸 그대로 (집 = 옛 64칸 안 그림 크기, 가구 = 옛 가구 크기·자리). 기준점 hd.json 「hd4」
// 장난감 = 장난감_공 (장난감은 하나뿐). 장난감_인형 은 img/hd/가구/ 에만 둠 (나중에 둘째 장난감이 생기면)
const HD4_HOUSE = { // 코드 → [그림, 뒤집기(문이 오른쪽 = 옛 판처럼), 옛 그림 가로, 세로 (64칸 안)]. 💐 정원 있는 집은 코드 그림 그대로
  box: ['박스_집', true, 47, 42], basic: ['나무_집', true, 50, 43], red: ['빨간지붕_집', true, 42, 38], '예쁜': ['동화_속_집', true, 52, 51], log: ['통나무_집', true, 58, 49],
  '별빛': ['다락방_집', true, 58, 49], garden: ['테라스_집', true, 64, 48], glass: ['유리_집', true, 64, 50], castle: ['작은_성', false, 64, 50], '별의집': ['궁전_집', true, 62, 54] };
const HD4_FURN = { 방석: '방석', 밥그릇: '밥그릇', 장난감: '장난감_공', 액자: '액자', 러그: '러그', 램프: '램프' };
const HD4 = [...Object.values(HD4_HOUSE).map(m => '가게/' + m[0]), ...Object.values(HD4_FURN).map(n => '가구/' + n), '대회/심판_체크깃발', '대회/관중울타리'];
const hd4_load = hdLoad;
hdLoad = function () { return hd4_load().then(() => HD.J && HD.J.hd4 ? Promise.all(HD4.map(hdImg)) : null); };
function hd4E(n) { return HD.ok && HD.J.hd4 && IMG['hd/' + n] ? HD.J.hd4[n] : null; }
// 그림 n 의 칸 (sx,sy,sw,sh: 그림 json 좌표, 없으면 통째) 을 (x,y,w,h) 에. flip = (x..x+w) 안에서 좌우 뒤집기
function hd4Draw(n, x, y, w, h, flip, src) {
  const e = hd4E(n); if (!e) return false; const im = IMG['hd/' + n], kx = im.width / e.w, ky = im.height / e.h, [sx, sy, sw, sh] = src || [0, 0, e.w, e.h], p = hdSmooth(true);
  if (flip) { ctx.save(); ctx.translate(x + w, y); ctx.scale(-1, 1); ctx.drawImage(im, sx * kx, sy * ky, sw * kx, sh * ky, 0, 0, w, h); ctx.restore(); }
  else ctx.drawImage(im, sx * kx, sy * ky, sw * kx, sh * ky, x, y, w, h);
  ctx.imageSmoothingEnabled = p; return true;
}
// 🏠 가게 집: 아래 가운데 (cx, by) — 옛 그림 크기 안에 (비율 그대로)
// fit 없음 = 옛 칸 안 (min) · 'yard' = 옛 칸 넓이만큼 (키 큰 성도 다른 집과 같은 무게, polish1) · 숫자 = 긴 쪽을 그 크기로, by 는 가운데 y (가게 미리보기)
const HD4_YARD_K = {}; // 집마다 더 키우거나 줄일 때 (기본 1)
function hd4House(code, cx, by, fit) {
  const m = HD4_HOUSE[code]; if (!m) return false; const n = '가게/' + m[0], e = hd4E(n); if (!e) return false;
  let s = Math.min(m[2] / e.w, m[3] / e.h);
  if (fit === 'yard') s = Math.sqrt(m[2] * m[3] / (e.w * e.h)) * (HD4_YARD_K[code] || 1);
  else if (typeof fit === 'number') s = fit / Math.max(e.w, e.h);
  const w = e.w * s, h = e.h * s; if (typeof fit === 'number') by += h / 2; return hd4Draw(n, cx - w / 2, by - h, w, h, m[1]);
}
const hd4_prev = hdHousePrev;
hdHousePrev = function (code, cx, by, flip, fit) { return (fit ? hd4House(code, cx, fit.cy, fit.max) : hd4House(code, cx, by)) || hd4_prev(code, cx, by, flip); }; // 가게 목록 미리보기 (fit = {cy, max}: 칸 가운데에 긴 쪽 max) · 못 받으면 hd3 → 옛 픽셀
// 🛋 집 안 가구 (house.js drawFurn: ctx.scale(2) 안 옛 180 좌표, (x,y) = 가운데 바닥). 크기 = 옛 가구 크기
const HD4_FSZ = { 방석: [48], 밥그릇: [26], 장난감: [18], 액자: [0, 42], 러그: [112, 40, -6], 램프: [0, 76] }; // [가로, 세로(0 = 비율), 가운데 y 옮김]
function hd4Furn(code, x, y, k, lit) {
  const n = '가구/' + HD4_FURN[code], e = hd4E(n), z = HD4_FSZ[code]; if (!e || !z) return false;
  let w = (z[0] || z[1] * e.w / e.h) * k, h = (z[1] || z[0] * e.h / e.w) * k; if (z[2] != null) y += z[2] * k + h / 2;
  const x0 = x - w / 2, y0 = y - h, s = w / e.w;
  if (code === '램프' && lit) { ctx.save(); ctx.globalAlpha *= 0.35; ctx.fillStyle = '#ffe9a0'; ctx.beginPath(); ctx.arc(x0 + e.sx * s, y0 + e.sy * s, 19 * k, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
  hd4Draw(n, x0, y0, w, h, false);
  if (code === '액자') { // 안 그림: 형 딸 그림(FRAME_PIC) · 없으면 해·언덕·양 (매끈하게)
    const ix = x0 + e.ix0 * s, iy = y0 + e.iy0 * (h / e.h), iw = (e.ix1 - e.ix0) * s, ih = (e.iy1 - e.iy0) * (h / e.h);
    ctx.save(); ctx.beginPath(); ctx.rect(ix, iy, iw, ih); ctx.clip();
    if (framePic && framePic.complete && framePic.naturalWidth) { const c = Math.max(iw / framePic.naturalWidth, ih / framePic.naturalHeight), fw = framePic.naturalWidth * c, fh = framePic.naturalHeight * c;
      const p = hdSmooth(true); ctx.drawImage(framePic, ix + (iw - fw) / 2, iy + (ih - fh) / 2, fw, fh); ctx.imageSmoothingEnabled = p; }
    else {
      ctx.fillStyle = '#bfe4f8'; ctx.fillRect(ix, iy, iw, ih);
      ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(ix + iw * 0.72, iy + ih * 0.2, iw * 0.13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#6aa84a'; ctx.beginPath(); ctx.moveTo(ix, iy + ih * 0.66); ctx.quadraticCurveTo(ix + iw * 0.5, iy + ih * 0.5, ix + iw, iy + ih * 0.64); ctx.lineTo(ix + iw, iy + ih); ctx.lineTo(ix, iy + ih); ctx.fill();
      const sx = ix + iw * 0.45, sy = iy + ih * 0.7; ctx.fillStyle = '#2b2b2b'; ctx.fillRect(sx - iw * 0.14, sy, iw * 0.04, ih * 0.08); ctx.fillRect(sx + iw * 0.08, sy, iw * 0.04, ih * 0.08);
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(sx, sy, iw * 0.22, ih * 0.065, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2b2b2b'; ctx.beginPath(); ctx.ellipse(sx + iw * 0.22, sy - ih * 0.03, iw * 0.07, ih * 0.04, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore(); }
  return true;
}
const hd4_furn = drawFurn;
drawFurn = function (code, x, y, k, lit) { if (!hd4Furn(code, x, y, k, lit)) hd4_furn(code, x, y, k, lit); };
// 🏁 심판 체크깃발: 받침 가운데가 옛 깃발 발 (TR.flag). sx 16 = 깃발 내림 → 천만 깃대 아래쪽으로 내려옴 (모양으로 앎)
function hd4Judge(o, x, y) {
  const n = '대회/심판_체크깃발', e = hd4E(n); if (!e) return false; const s = 34 / e.h, w = e.w * s, h = 34, x0 = x + 8 - e.px * s, y0 = y + 32 - h;
  if (!o.sx) return hd4Draw(n, x0, y0, w, h, false);
  hd4Draw(n, x0, y0, e.cl * s, h, false, [0, 0, e.cl, e.h]); // 깃대
  const dy = e.h * 0.66 - e.cb; return hd4Draw(n, x0 + e.cl * s, y0 + (e.ct + dy) * s, (e.cr - e.cl) * s, (e.cb - e.ct) * s, false, [e.cl, e.ct, e.cr - e.cl, e.cb - e.ct]);
}
// 🌲 관중쪽 울타리 (세로, x=100 · 12×32 칸마다): 가로 한 칸(기둥→다음 기둥)을 90° 돌려 TR.fence 부터 이어 그림. 칸 안만 그려서 Y 정렬 그대로 · 기둥 소품은 이 안에 있음
const HD4_FENCE_L = 48, HD4_FENCE_W = 16;
function hd4Fence(o, x, y) {
  const n = '대회/관중울타리', e = hd4E(n); if (!e) return false; const im = IMG['hd/' + n], kx = im.width / e.w, U = e.p1 - e.p0, top = y - (o.y - TR.fence), p = hdSmooth(true);
  ctx.save(); ctx.beginPath(); ctx.rect(x - 6, y, 24, 32); ctx.clip();
  for (let i = Math.floor((y - top) / HD4_FENCE_L); top + i * HD4_FENCE_L < y + 32; i++) {
    ctx.save(); ctx.translate(x + 6 + HD4_FENCE_W / 2, top + i * HD4_FENCE_L); ctx.rotate(Math.PI / 2); // 그림 가로 → 화면 아래로, 그림 위(기둥 꼭대기) → 오른쪽
    ctx.drawImage(im, e.p0 * kx, 0, U * kx, im.height, 0, 0, HD4_FENCE_L + 0.4, HD4_FENCE_W); ctx.restore(); }
  ctx.restore(); ctx.imageSmoothingEnabled = p; return true;
}
function hd4Yard(o, x, y) { // 마당 개집: 산 집만 (산 집 없음 = hd3 옛느낌)
  if (hdDefaultDoghouse()) return false; const h = DOGH_LIST.find(d => d.code === save.doghouse); if (!h || '개집/' + h.img !== o.img) return false;
  return hd4House(h.code, x + 32, y + 63, 'yard');
}
const hd4_prop = hdProp;
hdProp = function (o, cx, cy) {
  if (HD.ok && o.kind === 'spr') {
    const x = o.x - cx, y = o.y - cy;
    if (o.img.startsWith('개집/') && hd4Yard(o, x, y)) return true;
    if (o.img === '대회장/심판깃발' && hd4Judge(o, x, y)) return true;
    if (o.img === '대회장/울타리_세로' && hd4Fence(o, x, y)) return true;
    if (o.img === '대회장/울타리_기둥' && hd4E('대회/관중울타리')) return true;
  }
  return hd4_prop(o, cx, cy);
};
