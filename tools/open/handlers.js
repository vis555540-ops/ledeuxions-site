// 형식별 처리기. 라이브러리는 그 형식 파일이 들어왔을 때만 받는다(첫 화면을 가볍게).
// 모두 브라우저 안에서만 돈다. 서버로 보내는 것 없음.
const V = '2';
const RHWP = '/tools/hwp/lib/rhwp.js?v=0.8.6';     // HWP 뷰어와 같은 엔진 (판 올릴 때 여기도)
const RHWP_WASM = '/tools/hwp/lib/rhwp_bg.wasm';

const libCache = {};
const lib = (name) => (libCache[name] ||= import(new URL(`./lib/${name}?v=${V}`, import.meta.url).href));
const mod = (name) => (libCache[name] ||= import(new URL(`./${name}?v=${V}`, import.meta.url).href));

const fail = (ko, en) => { const e = new Error(en || ko); e.userMessage = ko; e.userMessageEn = en; return e; };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtSize = (n) => (n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : n < 1073741824 ? (n / 1048576).toFixed(1) + ' MB' : (n / 1073741824).toFixed(2) + ' GB');
export { fmtSize, esc };

// ── 글자 인코딩: UTF-8 이 아니면 한국 파일은 거의 EUC-KR(CP949) ──
export function decodeText(buf) {
  const u = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  if (u[0] === 0xef && u[1] === 0xbb && u[2] === 0xbf) return new TextDecoder('utf-8').decode(u.subarray(3));
  if (u[0] === 0xff && u[1] === 0xfe) return new TextDecoder('utf-16le').decode(u.subarray(2));
  if (u[0] === 0xfe && u[1] === 0xff) return new TextDecoder('utf-16be').decode(u.subarray(2));
  try { return new TextDecoder('utf-8', { fatal: true }).decode(u); } catch {}
  try { return new TextDecoder('euc-kr').decode(u); } catch { return new TextDecoder('utf-8').decode(u); }
}

// ── 형식 알아보기: 확장자보다 파일 앞부분(매직 바이트)을 먼저 본다 ──
const TEXT_EXT = new Set('txt log ini cfg conf yaml yml toml sql js mjs ts css html htm py java c cpp h cs go rs rb php sh bat ps1 properties env tex nfo diz'.split(' '));
const has = (u, sig, at = 0) => sig.every((b, i) => u[at + i] === b);
const ascii = (u, a, b) => String.fromCharCode(...u.subarray(a, b));

export async function sniff(file) {
  const u = new Uint8Array(await file.slice(0, 4096).arrayBuffer());
  const ext = ((file.name || '').match(/\.([^./\\]+)$/) || [])[1]?.toLowerCase() || '';
  const s = ascii(u, 0, Math.min(u.length, 512));
  const K = (kind, label, extra) => ({ kind, label, ext, ...extra });

  if (s.startsWith('%PDF')) return K('pdf', 'PDF');
  if (has(u, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) return K('cfb', ext.toUpperCase() || 'OLE');
  if (has(u, [0x50, 0x4b, 0x03, 0x04]) || has(u, [0x50, 0x4b, 0x05, 0x06])) return K('zipish', ext.toUpperCase() || 'ZIP');
  if (s.startsWith('HWP Document File')) return K('hwp3', 'HWP 3.0');
  if (has(u, [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c])) return K('archive', '7Z');
  if (s.startsWith('Rar!\x1a\x07')) return K('archive', 'RAR');
  if (s.startsWith('ALZ\x01')) return K('alz', 'ALZ');
  if (s.startsWith('EGGA')) return K('egg', 'EGG');
  if (has(u, [0x1f, 0x8b])) return K(/\.(tar\.gz|tgz)$/i.test(file.name) ? 'archive' : 'gz', 'GZIP');
  if (s.startsWith('BZh')) return K('archive', 'BZIP2');
  if (has(u, [0xfd, 0x37, 0x7a, 0x58, 0x5a, 0x00])) return K('archive', 'XZ');
  if (ascii(u, 257, 262) === 'ustar') return K('archive', 'TAR');
  if (s.startsWith('MSCF')) return K('archive', 'CAB');
  if (ascii(u, 2, 5) === '-lh') return K('archive', 'LZH');
  if (has(u, [0xff, 0xd8, 0xff])) return K('image', 'JPEG');
  if (has(u, [0x89, 0x50, 0x4e, 0x47])) return K('image', 'PNG');
  if (s.startsWith('GIF8')) return K('image', 'GIF');
  if (s.startsWith('RIFF') && ascii(u, 8, 12) === 'WEBP') return K('image', 'WEBP');
  if (s.startsWith('RIFF') && ascii(u, 8, 12) === 'WAVE') return K('media', 'WAV', { media: 'audio' });
  if (s.startsWith('RIFF') && ascii(u, 8, 11) === 'AVI') return K('media', 'AVI', { media: 'video' });
  if (ascii(u, 4, 8) === 'ftyp') {
    const brand = ascii(u, 8, 12);
    const brands = ascii(u, 8, Math.min(64, u.length));
    if (/avif|avis/.test(brand)) return K('image', 'AVIF');
    if (/heic|heix|heim|heis|hevc|hevx|mif1|msf1/.test(brand) || /heic|mif1/.test(brands) && !/mp4|isom|qt /.test(brand)) return K('heic', 'HEIC');
    if (/M4A |M4B |M4P /.test(brand) || ext === 'm4a') return K('media', 'M4A', { media: 'audio' });
    if (brand === 'qt  ') return K('media', 'MOV', { media: 'video' });
    if (/3gp/.test(brand)) return K('media', '3GP', { media: 'video' });
    return K('media', 'MP4', { media: 'video' });
  }
  if (has(u, [0x1a, 0x45, 0xdf, 0xa3])) return K('media', /webm/.test(s) ? 'WEBM' : 'MKV', { media: 'video' });
  if (s.startsWith('ID3') || (u[0] === 0xff && (u[1] & 0xe0) === 0xe0 && ext !== 'aac')) return K('media', 'MP3', { media: 'audio' });
  if (s.startsWith('OggS')) return K('media', 'OGG', { media: 'audio' });
  if (s.startsWith('fLaC')) return K('media', 'FLAC', { media: 'audio' });
  if (u[0] === 0xff && (u[1] & 0xf6) === 0xf0) return K('media', 'AAC', { media: 'audio' });
  if (has(u, [0x49, 0x49, 0x2a, 0x00]) || has(u, [0x4d, 0x4d, 0x00, 0x2a])) {
    if (/^(cr2|nef|arw|dng|orf|rw2|pef|srw)$/.test(ext)) return K('raw', ext.toUpperCase());
    return K('tiff', 'TIFF');
  }
  if (s.startsWith('8BPS')) return K('psd', 'PSD');
  if (s.startsWith('BM') && u.length > 26) return K('image', 'BMP');
  if (has(u, [0x00, 0x00, 0x01, 0x00]) && ext === 'ico') return K('image', 'ICO');
  if (has(u, [0x00, 0x01, 0x00, 0x00, 0x00]) || s.startsWith('true') || s.startsWith('OTTO')) return K('font', s.startsWith('OTTO') ? 'OTF' : 'TTF');
  if (s.startsWith('wOFF') || s.startsWith('wOF2')) return K('font', s.startsWith('wOF2') ? 'WOFF2' : 'WOFF');
  if (s.startsWith('ttcf')) return K('font', 'TTC');
  if (s.startsWith('{\\rtf')) return K('rtf', 'RTF');
  if (s.startsWith('SQLite format 3')) return K('unknown', 'SQLite', { hint: 'sqlite' });
  if (s.startsWith('MZ')) return K('unknown', 'EXE', { hint: 'exe' });
  if (s.startsWith('\x7fELF')) return K('unknown', 'ELF', { hint: 'elf' });
  if (has(u, [0xca, 0xfe, 0xba, 0xbe]) || has(u, [0xcf, 0xfa, 0xed, 0xfe])) return K('unknown', 'Mach-O', { hint: 'macho' });

  // 글자 파일들
  const looksText = isMostlyText(u);
  const t = looksText ? decodeText(u).replace(/^\ufeff/, '') : '';
  const T = t.trimStart();
  if (looksText) {
    if (/^BEGIN:VCARD/i.test(T)) return K('vcf', 'vCard');
    if (/^BEGIN:VCALENDAR/i.test(T)) return K('ics', 'iCalendar');
    if (/^<SAMI/i.test(T) || ext === 'smi' || ext === 'sami') return K('subtitle', 'SMI', { sub: 'smi' });
    if (/^WEBVTT/.test(T)) return K('subtitle', 'VTT', { sub: 'vtt' });
    if (ext === 'srt' || /^\d+\s*\r?\n\d\d:\d\d:\d\d[,.]\d+\s*-->/.test(T)) return K('subtitle', 'SRT', { sub: 'srt' });
    if (ext === 'ass' || ext === 'ssa' || /^\[Script Info\]/.test(T)) return K('subtitle', 'ASS', { sub: 'ass' });
    if (ext === 'eml' || ext === 'mht' || ext === 'mhtml' || /^(Received|Return-Path|From|MIME-Version|Delivered-To|Message-ID|X-[\w-]+):/im.test(T.slice(0, 300)) && /\r?\n(Subject|From|To|Date):/i.test(t)) return K('eml', ext === 'mht' || ext === 'mhtml' ? 'MHT' : 'EML');
    if (ext === 'csv' || ext === 'tsv') return K('csv', ext.toUpperCase());
    if (ext === 'md' || ext === 'markdown') return K('md', 'Markdown');
    if (ext === 'json' || ext === 'geojson' || ((T[0] === '{' || T[0] === '[') && ext !== 'txt')) return K('json', 'JSON');
    if (ext === 'svg' || /^(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)?(<!DOCTYPE svg[^>]*>\s*)?<svg[\s>]/i.test(T)) return K('svg', 'SVG');
    if (ext === 'xml' || ext === 'plist' || ext === 'kml' || ext === 'gpx' || /^<\?xml/.test(T)) return K('xml', 'XML');
    return K('text', ext ? ext.toUpperCase() : 'TEXT');
  }
  // 확장자로 마지막 추측
  if (ext === 'hwp') return K('cfb', 'HWP');
  if (/^(mp4|m4v|mov|mkv|webm|avi|wmv|flv|ts|mts|m2ts|3gp)$/.test(ext)) return K('media', ext.toUpperCase(), { media: 'video' });
  if (/^(mp3|m4a|wav|ogg|oga|opus|flac|aac|wma|amr)$/.test(ext)) return K('media', ext.toUpperCase(), { media: 'audio' });
  if (/^(dwg|dxf)$/.test(ext)) return K('unknown', ext.toUpperCase(), { hint: 'none' });
  return K('unknown', ext ? ext.toUpperCase() : '?', { hint: guessByExt(ext) });
}

function isMostlyText(u) {
  if (!u.length) return true;
  let bad = 0;
  const n = Math.min(u.length, 4096);
  for (let i = 0; i < n; i++) { const c = u[i]; if (c === 0) return false; if (c < 9 || (c > 13 && c < 32 && c !== 27)) bad++; }
  return bad / n < 0.02;
}
const guessByExt = (e) => e;

// ── 나눠 보내기 ──
export async function render(k, ctx) {
  const map = {
    pdf: renderPdf, cfb: renderCfb, zipish: renderZipish, hwp3: renderHwp3,
    archive: renderLibarchive, alz: renderKrArc, egg: renderKrArc, gz: renderGz,
    image: renderImage, heic: renderHeic, tiff: renderTiff, psd: renderPsd, svg: renderSvg, raw: renderRaw,
    media: renderMedia, font: renderFont, rtf: renderRtf, vcf: renderVcf, ics: renderIcs, subtitle: renderSub,
    eml: renderEml, csv: renderCsv, md: renderMd, json: renderJson, xml: renderXml, text: renderText,
    unknown: renderUnknown,
  };
  const fn = map[k.kind] || renderUnknown;
  await fn(ctx, k);
}

// ── 쪽 묶음 (HWP·PDF·PPTX 공통) ──
// pages: [{w,h}] · draw(i, el) 로 그린다. 보이는 쪽만 그린다.
export function pagedView(ctx, pages, draw, unit = ['쪽', 'pages']) {
  const { h, L } = ctx;
  const n = pages.length;
  const show = ctx.limit(n);
  const wrap = h('div', { class: 'pages' });
  const done = new Set();
  const els = [];
  const single = !ctx.full && n === 1;
  for (let i = 0; i < show; i++) {
    const { w, h: ph } = pages[i];
    const el = h('div', { class: 'page' + (single ? ' half' : ''), style: `--pw:${w}px;--ph:${ph}px;--r:${w / (single ? ph / 2 : ph)};aspect-ratio:${w}/${single ? ph / 2 : ph}` },
      h('div', { class: 'ph' }, `${i + 1}`));
    el.dataset.i = i;
    els.push(el);
    wrap.append(el);
  }
  ctx.out.append(wrap);
  // 인쇄 용지를 첫 쪽 크기에 맞춘다 (가로 슬라이드는 가로로)
  let ps = document.getElementById('pagesize');
  if (!ps) { ps = document.createElement('style'); ps.id = 'pagesize'; document.head.append(ps); }
  ps.textContent = `@media print{@page{size:${pages[0].w}px ${pages[0].h}px;margin:0}}`;
  const go = async (i) => {
    if (done.has(i)) return; done.add(i);
    try { await draw(i, els[i], single); } catch (e) { console.error(e); els[i].innerHTML = `<div class="perr">${L(`${i + 1}쪽을 그리지 못했어요.`, `Could not draw page ${i + 1}.`)}</div>`; }
  };
  const io = new IntersectionObserver((ents) => { for (const en of ents) if (en.isIntersecting) go(+en.target.dataset.i); }, { rootMargin: '1500px 0px' });
  els.forEach((el) => io.observe(el));
  ctx.beforePrint = async () => { for (let i = 0; i < show; i++) await go(i); };
  if (show < n) ctx.gate(n - show, unit[0], unit[1], n);
  else if (single) ctx.gate(0);
  ctx.note(L(`전체 ${n}${unit[0]}`, `${n} ${unit[1]} total`));
}

// ── HWP / HWPX (rhwp) ──
let rhwpReady = null;
async function rhwp() {
  if (!rhwpReady) rhwpReady = (async () => {
    const m = await import(RHWP);
    let mctx = null, last = '';
    globalThis.measureTextWidth = (font, text) => {
      if (!mctx) mctx = document.createElement('canvas').getContext('2d');
      if (font !== last) { mctx.font = font; last = font; }
      return mctx.measureText(text).width;
    };
    await m.default({ module_or_path: RHWP_WASM });
    return m;
  })();
  return rhwpReady;
}
function scopeIds(svg, i) {
  const p = `p${i}_`;
  return svg.replace(/\bid="([^"]+)"/g, (_, id) => `id="${p}${id}"`)
    .replace(/url\(#([^)]+)\)/g, (_, id) => `url(#${p}${id})`)
    .replace(/(xlink:href|href)="#([^"]+)"/g, (_, a, id) => `${a}="#${p}${id}"`);
}
async function renderHwp(ctx, buf) {
  ctx.setBusy(true, ctx.L('한글 엔진 불러오는 중… (처음 한 번 약 10MB)', 'Loading HWP engine… (first time ~10 MB)'));
  const m = await rhwp();
  let doc;
  try { doc = new m.HwpDocument(new Uint8Array(buf)); if (!doc.pageCount()) throw new Error('empty'); }
  catch (e) {
    const s = String(e && (e.message || e)).toLowerCase();
    if (/암호|password|encrypt/.test(s)) throw fail('암호가 걸린 한글 문서라 열 수 없어요.', 'This HWP document is password-protected.');
    if (/배포|distribut/.test(s)) throw fail('배포용(보호된) 한글 문서라 열 수 없어요.', 'This is a protected (distribution) HWP document.');
    throw fail('한글 문서를 읽지 못했어요. 파일이 깨졌을 수 있어요.', 'Could not read this HWP document.');
  }
  const n = doc.pageCount();
  const pages = [];
  for (let i = 0; i < n; i++) { let w = 794, hh = 1123; try { const p = JSON.parse(doc.getPageInfo(i)); w = p.width || w; hh = p.height || hh; } catch {} pages.push({ w, h: hh }); }
  pagedView(ctx, pages, (i, el, single) => {
    el.innerHTML = scopeIds(doc.renderPageSvg(i), i);
    const svg = el.querySelector('svg');
    if (svg) {
      svg.removeAttribute('width'); svg.removeAttribute('height');
      if (single) { const vb = (svg.getAttribute('viewBox') || `0 0 ${pages[i].w} ${pages[i].h}`).split(/[\s,]+/).map(Number); svg.setAttribute('viewBox', `${vb[0]} ${vb[1]} ${vb[2]} ${vb[3] / 2}`); }
    }
  });
  ctx.note(ctx.L('본 제품은 한컴의 HWP 문서 파일(.hwp) 공개 문서를 참고하여 개발하였습니다. 한글 전용 글꼴은 비슷한 글꼴로 보여 줄바꿈이 조금 다를 수 있어요.', 'Developed with reference to Hancom\'s published HWP format documents. Hangul-only fonts are substituted, so line breaks may differ slightly.'), 'small');
}

// ── PDF (pdf.js) ──
async function renderPdf(ctx) {
  ctx.setBusy(true, ctx.L('PDF 엔진 불러오는 중…', 'Loading PDF engine…'));
  const pdfjs = await lib('pdfjs/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = ctx.lib('pdfjs/pdf.worker.min.mjs');
  const data = new Uint8Array(await ctx.file.arrayBuffer());
  const task = pdfjs.getDocument({
    data, cMapUrl: ctx.lib('pdfjs/cmaps/'), cMapPacked: true, standardFontDataUrl: ctx.lib('pdfjs/standard_fonts/'),
    wasmUrl: ctx.lib('pdfjs/wasm/'), isEvalSupported: false, enableScripting: false,
  });
  task.onPassword = (cb, reason) => {
    const p = prompt(reason === 2 ? ctx.L('암호가 틀렸어요. 다시 넣어 주세요.', 'Wrong password. Try again.') : ctx.L('암호가 걸린 PDF예요. 암호를 넣어 주세요.', 'This PDF is password-protected. Enter the password.'));
    if (p == null) { task.destroy(); } else cb(p);
  };
  let pdf;
  try { pdf = await task.promise; } catch (e) { throw fail('PDF를 읽지 못했어요. 파일이 깨졌거나 암호를 넣지 않았어요.', 'Could not read this PDF.'); }
  const pages = [];
  const sizes = await Promise.all(Array.from({ length: Math.min(pdf.numPages, 2000) }, (_, i) => i < 400 ? pdf.getPage(i + 1).then((p) => p.getViewport({ scale: 96 / 72 })) : null));
  const first = sizes[0];
  for (let i = 0; i < pdf.numPages; i++) { const v = sizes[i] || first; pages.push({ w: Math.round(v.width), h: Math.round(v.height) }); }
  pagedView(ctx, pages, async (i, el, single) => {
    const page = await pdf.getPage(i + 1);
    const base = page.getViewport({ scale: 96 / 72 });
    const scale = (96 / 72) * Math.min(3, Math.max(1.5, (window.devicePixelRatio || 1) * 1.25));
    const vp = page.getViewport({ scale });
    const c = document.createElement('canvas');
    c.width = Math.ceil(vp.width); c.height = Math.ceil(single ? vp.height / 2 : vp.height);
    await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
    c.style.width = '100%'; c.style.height = '100%';
    el.replaceChildren(c);
    void base;
  });
}

// ── OLE 묶음 파일: HWP / DOC / XLS / PPT / MSG 를 안쪽 이름으로 가른다 ──
async function renderCfb(ctx, k) {
  const buf = await ctx.file.arrayBuffer();
  const { default: CFB } = await lib('cfb.js');
  let cfb;
  try { cfb = CFB.read(new Uint8Array(buf), { type: 'array' }); } catch { throw fail('파일 안쪽 구조가 깨져서 열지 못했어요.', 'The file structure is damaged.'); }
  const names = new Set(cfb.FullPaths.map((p) => p.replace(/^[^/]*\//, '').replace(/\/$/, '')));
  const any = (re) => [...names].some((n) => re.test(n));
  if (names.has('FileHeader') && any(/^BodyText/)) return renderHwp(ctx, buf);
  if (any(/__substg1\.0_/)) return renderMsg(ctx, buf);
  if (names.has('Workbook') || names.has('Book')) return renderSheet(ctx, buf, 'XLS');
  if (names.has('WordDocument')) { k.label = 'DOC'; return renderDoc(ctx, CFB, cfb); }
  if (names.has('PowerPoint Document')) return renderPpt(ctx, CFB, cfb);
  if (names.has('EncryptedPackage')) throw fail('암호가 걸린 오피스 문서예요. 워드·엑셀에서 암호를 넣고 열어야 해요.', 'This is a password-protected Office document.');
  throw fail('오래된 MS 오피스 계열(OLE) 파일인데 종류를 알아보지 못했어요.', 'An OLE (old MS Office family) file of an unknown kind.');
}

// DOC (워드 97~2003): 글자만 꺼낸다 (서식·그림은 못 살림)
async function renderDoc(ctx, CFB, cfb) {
  const { h, L } = ctx;
  const wd = CFB.find(cfb, 'WordDocument');
  const W = u8(wd.content);
  const dv = new DataView(W.buffer, W.byteOffset, W.byteLength);
  if (dv.getUint16(0, true) !== 0xa5ec) throw fail('워드 문서 형식이 아니에요.', 'Not a Word document.');
  const flags = dv.getUint16(0x0a, true);
  if (flags & 0x0100) throw fail('암호가 걸린 워드 문서예요.', 'This Word document is password-protected.');
  const table = CFB.find(cfb, (flags & 0x0200) ? '1Table' : '0Table');
  if (!table) throw fail('워드 문서의 표 정보가 없어요.', 'Missing table stream.');
  const T = u8(table.content);
  const tv = new DataView(T.buffer, T.byteOffset, T.byteLength);
  const ccpText = dv.getUint32(0x4c, true);
  const fcClx = dv.getUint32(0x01a2, true), lcbClx = dv.getUint32(0x01a6, true);
  let p = fcClx, text = '';
  const end = fcClx + lcbClx;
  while (p < end) {
    const t = T[p];
    if (t === 1) { p += 3 + tv.getInt16(p + 1, true); continue; }
    if (t !== 2) break;
    const lcb = tv.getUint32(p + 1, true); p += 5;
    const n = (lcb - 4) / 12;
    const cps = []; for (let i = 0; i <= n; i++) cps.push(tv.getUint32(p + i * 4, true));
    const pcdAt = p + (n + 1) * 4;
    for (let i = 0; i < n && text.length < ccpText; i++) {
      const fcRaw = tv.getUint32(pcdAt + i * 8 + 2, true);
      const len = cps[i + 1] - cps[i];
      if (fcRaw & 0x40000000) {
        const off = (fcRaw & ~0x40000000) / 2;
        text += new TextDecoder('windows-1252').decode(W.subarray(off, off + len));
      } else {
        text += new TextDecoder('utf-16le').decode(W.subarray(fcRaw, fcRaw + len * 2));
      }
    }
    break;
  }
  text = text.slice(0, ccpText)
    .replace(/\x13[^\x14\x15]*\x14([^\x15]*)\x15/g, '$1').replace(/\x13[^\x15]*\x15/g, '')
    .replace(/[\x01\x08]/g, '').replace(/\x07/g, '\t').replace(/\x0b/g, '\n').replace(/\x0c/g, '\n\n');
  if (!text.trim()) throw fail('워드 문서에서 글자를 꺼내지 못했어요.', 'No text could be extracted.');
  const sheet = h('div', { class: 'sheet doc' });
  for (const para of text.split('\r')) sheet.append(h('p', {}, para || '\u00a0'));
  ctx.note(L('옛 워드(.doc)는 글자만 보여 드려요. 서식·그림은 빠집니다.', 'Old Word (.doc): text only, formatting and images are not shown.'), 'small');
  ctx.out.append(sheet);
  if (ctx.cutFlow(sheet)) ctx.gate(0);
  ctx.action(L('글자만 저장(.txt)', 'Save text (.txt)'), () => ctx.download(new Blob([text.replace(/\r/g, '\r\n')], { type: 'text/plain' }), base(ctx.file.name) + '.txt'));
}
async function renderPpt(ctx, CFB, cfb) {
  // 옛 파워포인트: 글자 조각만 꺼낸다 (TextCharsAtom 0x0FA0 / TextBytesAtom 0x0FA8)
  const s = CFB.find(cfb, 'PowerPoint Document');
  const u = u8(s.content), dv = new DataView(u.buffer, u.byteOffset, u.byteLength);
  const texts = [];
  for (let p = 0; p + 8 <= u.length;) {
    const verInst = dv.getUint16(p, true), type = dv.getUint16(p + 2, true), len = dv.getUint32(p + 4, true);
    if ((verInst & 0xf) === 0xf) { p += 8; continue; }   // 담는 상자 → 안으로
    if (type === 0x0fa0) texts.push(new TextDecoder('utf-16le').decode(u.subarray(p + 8, p + 8 + len)));
    else if (type === 0x0fa8) texts.push(new TextDecoder('windows-1252').decode(u.subarray(p + 8, p + 8 + len)));
    p += 8 + len;
  }
  if (!texts.length) throw fail('옛 파워포인트(.ppt)에서 글자를 찾지 못했어요. 무료 「LibreOffice Impress」로 열어 보세요.', 'No text found in this old PowerPoint file. Try LibreOffice Impress.');
  const { h, L } = ctx;
  const sheet = h('div', { class: 'sheet doc' });
  texts.forEach((t) => sheet.append(h('p', {}, t.replace(/\r/g, '\n'))));
  ctx.note(L('옛 파워포인트(.ppt)는 글자만 보여 드려요. 화면 그대로 보려면 무료 LibreOffice Impress를 쓰세요.', 'Old PowerPoint (.ppt): text only. For the real layout use free LibreOffice Impress.'), 'small');
  ctx.out.append(sheet);
  if (ctx.cutFlow(sheet)) ctx.gate(0);
}
const u8 = (c) => (c instanceof Uint8Array ? c : new Uint8Array(c));
const base = (n) => (n || 'file').replace(/\.[^.]+$/, '');

// ── ZIP 계열: DOCX / XLSX / PPTX / ODF / EPUB / HWPX / 그냥 ZIP ──
async function renderZipish(ctx, k) {
  const buf = await ctx.file.arrayBuffer();
  const { default: JSZip } = await lib('zip.js');
  let zip;
  try { zip = await JSZip.loadAsync(buf, { decodeFileName: decodeZipName }); } catch { return renderLibarchive(ctx, k); }
  const mt = zip.file('mimetype') ? (await zip.file('mimetype').async('string')).trim() : '';
  const f = (n) => !!zip.file(n);
  if (mt === 'application/hwp+zip' || f('Contents/content.hpf')) { k.label = 'HWPX'; return renderHwp(ctx, buf); }
  if (f('word/document.xml')) { k.label = 'DOCX'; return renderDocx(ctx, buf); }
  if (f('xl/workbook.xml') || f('xl/workbook.bin')) { k.label = 'XLSX'; return renderSheet(ctx, buf, 'XLSX'); }
  if (f('ppt/presentation.xml')) { k.label = 'PPTX'; const m = await mod('pptx.js'); return m.renderPptx(ctx, zip); }
  if (mt === 'application/vnd.oasis.opendocument.spreadsheet') { k.label = 'ODS'; return renderSheet(ctx, buf, 'ODS'); }
  if (mt === 'application/vnd.oasis.opendocument.text') { k.label = 'ODT'; return renderOdt(ctx, zip); }
  if (mt === 'application/vnd.oasis.opendocument.presentation') { k.label = 'ODP'; const m = await mod('pptx.js'); return m.renderOdp(ctx, zip); }
  if (mt === 'application/epub+zip' || f('META-INF/container.xml') && /\.epub$/i.test(ctx.file.name)) { k.label = 'EPUB'; return renderEpub(ctx, zip); }
  return renderZipList(ctx, zip, k);
}
function decodeZipName(bytes) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return new TextDecoder('euc-kr').decode(bytes); }
}

// DOCX (docx-preview)
async function renderDocx(ctx, buf) {
  ctx.setBusy(true, ctx.L('워드 문서 그리는 중…', 'Rendering Word document…'));
  const { renderAsync } = await lib('docx.js');
  const box = ctx.h('div', { class: 'docxbox' });
  ctx.out.append(box);
  await renderAsync(buf, box, null, { className: 'docx', inWrapper: true, breakPages: true, ignoreLastRenderedPageBreak: false, experimental: true, useBase64URL: true, renderComments: false });
  const pages = [...box.querySelectorAll('section.docx')];
  if (ctx.full) return;
  if (pages.length > 1) {
    const show = ctx.limit(pages.length);
    pages.slice(show).forEach((p) => p.remove());
    ctx.gate(pages.length - show, '쪽', 'pages', pages.length);
  } else if (pages.length === 1) {
    if (cutFlowIn(pages[0])) ctx.gate(0);
  }
}
// 한 쪽짜리 문서 안쪽을 반으로 자른다
function cutFlowIn(el) {
  const total = el.scrollHeight;
  if (total < 200) return false;
  const cut = total / 2, top0 = el.getBoundingClientRect().top;
  const walk = (node) => {
    for (const c of [...node.children]) {
      const r = c.getBoundingClientRect();
      if (r.top - top0 >= cut) c.remove();
      else if (r.bottom - top0 > cut && c.children.length) walk(c);
    }
  };
  walk(el);
  el.style.minHeight = '0'; el.style.height = cut + 'px'; el.style.overflow = 'hidden';
  el.classList.add('cut');
  return true;
}

// 표 (XLSX·XLS·ODS·CSV) — SheetJS
async function renderSheet(ctx, input, label, opts = {}) {
  const { h, L } = ctx;
  ctx.setBusy(true, L('표 읽는 중…', 'Reading spreadsheet…'));
  const XLSX = await lib('xlsx.js');
  let wb;
  try { wb = typeof input === 'string' ? XLSX.read(input, { type: 'string', raw: true, ...opts }) : XLSX.read(new Uint8Array(input), { type: 'array', cellDates: true, dense: false }); }
  catch (e) { if (/password|encrypt/i.test(String(e))) throw fail('암호가 걸린 엑셀 파일이에요.', 'Password-protected spreadsheet.'); throw fail('표 파일을 읽지 못했어요.', 'Could not read the spreadsheet.'); }
  const tabs = h('div', { class: 'tabs', role: 'tablist' });
  const area = h('div', { class: 'sheetarea' });
  ctx.out.append(tabs, area);
  const MAXR = 3000;
  const show = (name, btn) => {
    tabs.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === btn));
    const ws = wb.Sheets[name];
    area.replaceChildren();
    if (!ws || !ws['!ref']) { area.append(h('p', { class: 'vnote2' }, L('빈 시트예요.', 'Empty sheet.'))); return; }
    const r = XLSX.utils.decode_range(ws['!ref']);
    const rows = r.e.r - r.s.r + 1;
    const keep = ctx.limit(rows);
    const vis = Math.min(keep, MAXR);
    const rr = { s: r.s, e: { r: r.s.r + vis - 1, c: Math.min(r.e.c, r.s.c + 200) } };
    const html = sheetHtml(XLSX, ws, rr);
    const wrap = h('div', { class: 'tablewrap', html });
    area.append(wrap);
    if (keep < rows) {
      const g = ctx.gate(rows - keep, '줄', 'rows', rows);
      if (g) area.append(g);
    } else if (vis < keep) area.append(h('p', { class: 'vnote2' }, L(`처음 ${MAXR}줄만 보여요. 전체는 「CSV로 저장」으로 받으세요.`, `Showing the first ${MAXR} rows. Use “Save as CSV” for everything.`)));
  };
  wb.SheetNames.forEach((n, i) => {
    const b = h('button', { role: 'tab', onclick: () => show(n, b) }, n);
    tabs.append(b);
    if (i === 0) setTimeout(() => show(n, b));
  });
  if (wb.SheetNames.length < 2) tabs.hidden = true;
  await new Promise((r) => setTimeout(r, 0));
  ctx.action(L('CSV로 저장', 'Save as CSV'), () => {
    const name = tabs.querySelector('.on')?.textContent || wb.SheetNames[0];
    const csv = XLSX.utils.sheet_to_csv(wb.Sheets[name]);
    ctx.download(new Blob(['\ufeff' + csv], { type: 'text/csv' }), base(ctx.file.name) + (wb.SheetNames.length > 1 ? '_' + name : '') + '.csv');
  });
  if (label !== 'XLSX') ctx.action(L('엑셀(.xlsx)로 저장', 'Save as .xlsx'), () => {
    const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
    ctx.download(new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), base(ctx.file.name) + '.xlsx');
  });
}
function sheetHtml(XLSX, ws, range) {
  const merges = ws['!merges'] || [];
  let s = '<table class="grid"><thead><tr><th></th>';
  for (let c = range.s.c; c <= range.e.c; c++) s += `<th>${XLSX.utils.encode_col(c)}</th>`;
  s += '</tr></thead><tbody>';
  const skip = new Set();
  for (let r = range.s.r; r <= range.e.r; r++) {
    s += `<tr><th>${r + 1}</th>`;
    for (let c = range.s.c; c <= range.e.c; c++) {
      if (skip.has(r + ':' + c)) continue;
      const m = merges.find((m) => m.s.r === r && m.s.c === c);
      let span = '';
      if (m) {
        const rs = Math.min(m.e.r, range.e.r) - r + 1, cs = m.e.c - c + 1;
        span = `${rs > 1 ? ` rowspan="${rs}"` : ''}${cs > 1 ? ` colspan="${cs}"` : ''}`;
        for (let rr = r; rr <= Math.min(m.e.r, range.e.r); rr++) for (let cc = c; cc <= m.e.c; cc++) if (rr !== r || cc !== c) skip.add(rr + ':' + cc);
      }
      const cell = ws[XLSX.utils.encode_cell({ r, c })];
      const v = cell ? (cell.w ?? (cell.v instanceof Date ? cell.v.toLocaleDateString() : cell.v)) : '';
      const num = cell && cell.t === 'n';
      s += `<td${span}${num ? ' class="n"' : ''}>${esc(v)}</td>`;
    }
    s += '</tr>';
  }
  return s + '</tbody></table>';
}
async function renderCsv(ctx, k) {
  const text = decodeText(await ctx.file.arrayBuffer());
  return renderSheet(ctx, text, k.label, k.label === 'TSV' ? { FS: '\t' } : {});
}

// ODT — 글·제목·표·목록·그림
async function renderOdt(ctx, zip) {
  const { h, L } = ctx;
  const xml = await zip.file('content.xml').async('string');
  const dom = new DOMParser().parseFromString(xml, 'application/xml');
  const sheet = h('div', { class: 'sheet doc odt' });
  const imgs = {};
  const imgUrl = async (href) => {
    if (imgs[href]) return imgs[href];
    const f = zip.file(href.replace(/^\.\//, ''));
    if (!f) return '';
    return (imgs[href] = URL.createObjectURL(new Blob([await f.async('uint8array')], { type: mimeOf(href) })));
  };
  const conv = async (node, parent) => {
    for (const c of node.childNodes) {
      if (c.nodeType === 3) { parent.append(c.nodeValue); continue; }
      if (c.nodeType !== 1) continue;
      const n = c.localName;
      let el = null;
      if (n === 'h') el = h('h' + Math.min(6, +(c.getAttribute('text:outline-level') || 2)));
      else if (n === 'p') el = h('p');
      else if (n === 'span' || n === 'a') el = h('span');
      else if (n === 's') { parent.append('\u00a0'.repeat(+(c.getAttribute('text:c') || 1))); continue; }
      else if (n === 'tab') { parent.append('\t'); continue; }
      else if (n === 'line-break') { parent.append(h('br')); continue; }
      else if (n === 'list') el = h('ul');
      else if (n === 'list-item') el = h('li');
      else if (n === 'table') el = h('table', { class: 'grid' });
      else if (n === 'table-row') el = h('tr');
      else if (n === 'table-cell') { el = h('td'); const cs = c.getAttribute('table:number-columns-spanned'); if (cs) el.colSpan = +cs; }
      else if (n === 'image') { const href = c.getAttribute('xlink:href'); if (href) { parent.append(h('img', { src: await imgUrl(href), class: 'inimg', alt: '' })); } continue; }
      else if (/^(annotation|tracked-changes|sequence-decls|forms|bookmark|soft-page-break|table-columns|table-column)$/.test(n)) continue;
      if (el) { await conv(c, el); parent.append(el); } else await conv(c, parent);
    }
  };
  const body = dom.getElementsByTagNameNS('urn:oasis:names:tc:opendocument:xmlns:office:1.0', 'text')[0];
  if (!body) throw fail('ODT 본문을 찾지 못했어요.', 'ODT body not found.');
  await conv(body, sheet);
  ctx.out.append(sheet);
  if (ctx.cutFlow(sheet)) ctx.gate(0);
  ctx.note(L('ODT 문서는 글·표·그림 위주로 보여 드려요. 세밀한 서식은 다를 수 있어요.', 'ODT: text, tables and images; detailed formatting may differ.'), 'small');
}
export function mimeOf(name) {
  const e = (name.match(/\.([^.]+)$/) || [])[1]?.toLowerCase();
  return ({ png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', svg: 'image/svg+xml', webp: 'image/webp', bmp: 'image/bmp', css: 'text/css', xhtml: 'application/xhtml+xml', html: 'text/html', htm: 'text/html', ttf: 'font/ttf', otf: 'font/otf', woff: 'font/woff', woff2: 'font/woff2', emf: 'image/emf', wmf: 'image/wmf', tif: 'image/tiff', tiff: 'image/tiff' })[e] || 'application/octet-stream';
}

// EPUB — 장(章) 하나씩, 안전 상자(iframe, 스크립트 금지) 안에서
async function renderEpub(ctx, zip) {
  const { h, L } = ctx;
  const cont = await zip.file('META-INF/container.xml')?.async('string');
  const opfPath = cont && (cont.match(/full-path="([^"]+)"/) || [])[1];
  if (!opfPath) throw fail('전자책 목차(OPF)를 찾지 못했어요.', 'EPUB package file not found.');
  const opf = new DOMParser().parseFromString(await zip.file(opfPath).async('string'), 'application/xml');
  const dir = opfPath.includes('/') ? opfPath.replace(/[^/]+$/, '') : '';
  const manifest = {};
  for (const it of opf.getElementsByTagName('item')) manifest[it.getAttribute('id')] = { href: it.getAttribute('href'), type: it.getAttribute('media-type') };
  const spine = [...opf.getElementsByTagName('itemref')].map((r) => manifest[r.getAttribute('idref')]).filter((x) => x && /html/.test(x.type || x.href));
  const title = opf.getElementsByTagName('dc:title')[0]?.textContent || '';
  const author = opf.getElementsByTagName('dc:creator')[0]?.textContent || '';
  if (!spine.length) throw fail('전자책에 본문이 없어요.', 'No chapters found.');
  if (zip.file('META-INF/encryption.xml') && /EncryptedData/.test(await zip.file('META-INF/encryption.xml').async('string')) && !/font/i.test(await zip.file('META-INF/encryption.xml').async('string'))) throw fail('DRM(복제 방지)이 걸린 전자책이라 열 수 없어요. 산 곳의 전용 앱으로 여세요.', 'This e-book is DRM-protected.');
  const blobs = {};
  const resolve = (from, href) => { try { return decodeURIComponent(new URL(href, 'http://x/' + from).pathname.slice(1)); } catch { return href; } };
  const urlFor = async (path) => {
    if (blobs[path]) return blobs[path];
    const f = zip.file(path); if (!f) return '';
    let data = await f.async('uint8array');
    if (/\.css$/i.test(path)) {
      let css = new TextDecoder().decode(data);
      css = await replaceAsync(css, /url\(\s*['"]?([^'")]+)['"]?\s*\)/g, async (m, u) => /^(data:|https?:)/.test(u) ? m : `url("${await urlFor(resolve(path, u))}")`);
      data = new TextEncoder().encode(css);
    }
    return (blobs[path] = URL.createObjectURL(new Blob([data], { type: mimeOf(path) })));
  };
  const n = spine.length, allow = ctx.limit(n);
  const head = h('div', { class: 'epubhead' }, h('b', {}, title), author ? h('span', {}, ' · ' + author) : '');
  const sel = h('select', { class: 'chap', 'aria-label': L('장 고르기', 'Chapter') });
  spine.forEach((s, i) => sel.append(h('option', { value: i, disabled: i >= allow ? true : null }, `${i + 1}. ${s.href.replace(/^.*\//, '').replace(/\.x?html?$/i, '')}${i >= allow ? ' 🔒' : ''}`)));
  const prev = h('button', { class: 'ib' }, '‹'), next = h('button', { class: 'ib' }, '›');
  const frame = h('iframe', { class: 'epubframe', sandbox: 'allow-same-origin', title: 'epub' });
  ctx.out.append(head, h('div', { class: 'epubnav' }, prev, sel, next), frame);
  const gateBox = h('div');
  ctx.out.append(gateBox);
  const show = async (i) => {
    if (i < 0 || i >= n) return;
    if (i >= allow) { ctx.payView(); return; }
    sel.value = i;
    const path = resolve(dir, spine[i].href);
    let html = await zip.file(path).async('string');
    html = await replaceAsync(html, /(<(?:img|image|link)\b[^>]*?\s(?:src|href|xlink:href)=)(["'])([^"']+)\2/gi, async (m, a, q, u) => /^(data:|https?:|#)/.test(u) ? m : `${a}${q}${await urlFor(resolve(path, u))}${q}`);
    html = html.replace(/<script[\s\S]*?<\/script>/gi, '');
    const csp = '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src blob: data:; style-src blob: \'unsafe-inline\'; font-src blob: data:">';
    html = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (m) => m + csp + '<style>body{font-family:-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;line-height:1.7;padding:16px 20px;max-width:720px;margin:0 auto}img{max-width:100%;height:auto}</style>') : csp + html;
    frame.srcdoc = html;
    await new Promise((r) => (frame.onload = r));
    const d = frame.contentDocument;
    gateBox.replaceChildren();
    const fit = () => { frame.style.height = Math.max(300, Math.ceil(d.body.getBoundingClientRect().bottom + 24)) + 'px'; };
    fit(); setTimeout(fit, 300);
    if (!ctx.full && n === 1) {
      if (cutFlowIn(d.body)) { fit(); const g = ctx.gate(0); if (g) gateBox.append(g); }
    } else if (i === allow - 1 && allow < n) { const g = ctx.gate(n - allow, '장', 'chapters', n); if (g) gateBox.append(g); }
    ctx.out.closest('main')?.scrollIntoView?.();
  };
  sel.onchange = () => show(+sel.value);
  prev.onclick = () => show(+sel.value - 1);
  next.onclick = () => show(+sel.value + 1);
  await show(0);
  ctx.beforePrint = null;
}
async function replaceAsync(str, re, fn) {
  const jobs = []; str.replace(re, (...a) => { jobs.push(fn(...a)); return a[0]; });
  const res = await Promise.all(jobs); let i = 0;
  return str.replace(re, () => res[i++]);
}

// ZIP 목록 (JSZip)
async function renderZipList(ctx, zip, k) {
  const entries = [];
  zip.forEach((path, f) => entries.push({ path, dir: f.dir, size: f._data?.uncompressedSize ?? null, date: f.date, enc: false, get: () => f.async('uint8array') }));
  if (/^apk$/i.test(k.ext) || zip.file('AndroidManifest.xml')) ctx.note(ctx.L('안드로이드 앱 설치 파일(APK)이에요. 믿을 수 있는 곳에서 받은 것만 설치하세요.', 'An Android app package (APK). Install only from sources you trust.'), 'warn');
  return archiveList(ctx, entries, k.label || 'ZIP');
}

// 압축파일 공통 목록 — 목록은 전부 무료, 안쪽 파일을 열면 같은 규칙으로 보여준다
export function archiveList(ctx, entries, label, opts = {}) {
  const { h, L } = ctx;
  const files = entries.filter((e) => !e.dir);
  const total = files.reduce((a, e) => a + (e.size || 0), 0);
  ctx.out.append(ctx.info([
    [L('종류', 'Type'), label + (opts.extra ? ' · ' + opts.extra : '')],
    [L('파일 수', 'Files'), String(files.length)],
    [L('풀면 크기', 'Unpacked size'), total ? fmtSize(total) : '—'],
  ]));
  if (opts.message) ctx.note(opts.message, opts.messageKind || '');
  const tbl = h('table', { class: 'list' }, h('thead', {}, h('tr', {}, h('th', {}, L('이름', 'Name')), h('th', { class: 'n' }, L('크기', 'Size')), h('th', {}, ''))));
  const tb = h('tbody');
  const MAX = 3000;
  files.slice(0, MAX).forEach((e) => {
    const name = e.path.split('/').pop();
    const folder = e.path.slice(0, -name.length);
    const tr = h('tr', {},
      h('td', { class: 'nm' }, folder ? h('span', { class: 'dim' }, folder) : '', name, e.enc ? ' 🔐' : ''),
      h('td', { class: 'n' }, e.size != null ? fmtSize(e.size) : ''),
      h('td', { class: 'act' }));
    const act = tr.lastChild;
    if (e.get && !e.enc && !opts.noOpen) {
      act.append(
        h('button', { class: 'ib sm', onclick: async () => {
          ctx.setBusy(true, L('꺼내는 중…', 'Extracting…'));
          try { const d = await e.get(); ctx.openInner(new File([d], name, { lastModified: e.date ? +e.date : Date.now() })); }
          catch (err) { console.error(err); ctx.setBusy(false); alert(err.userMessage || L('이 파일은 꺼내지 못했어요.', 'Could not extract this file.')); }
        } }, L('열기', 'Open')),
        h('button', { class: 'ib sm ghost', title: L('저장 (이용권)', 'Save (pass)'), onclick: async () => {
          if (!ctx.unlocked()) return ctx.pay();
          const d = await e.get(); ctx.download(new Blob([d]), name);
        } }, '⤓'));
    }
    tb.append(tr);
  });
  tbl.append(tb);
  ctx.out.append(h('div', { class: 'tablewrap' }, tbl));
  if (files.length > MAX) ctx.note(L(`처음 ${MAX}개만 보여요.`, `Showing first ${MAX}.`));
  ctx.note(L('목록은 무료예요. 안쪽 파일은 「열기」로 이 화면에서 바로 봅니다 (꺼낸 파일도 기기 밖으로 안 나가요).', 'The list is free. Tap “Open” to view a file inside right here (still never uploaded).'), 'small');
}

// 7Z·RAR·TAR 등 (libarchive.js)
async function renderLibarchive(ctx, k) {
  const { L } = ctx;
  ctx.setBusy(true, L('압축 엔진 불러오는 중…', 'Loading archive engine…'));
  const { Archive } = await lib('archive/libarchive.js');
  Archive.init({ workerUrl: ctx.lib('archive/worker-bundle.js') });
  let arc;
  try { arc = await Archive.open(ctx.file); } catch (e) { console.error(e); throw fail('압축파일을 읽지 못했어요. 깨졌거나 여러 개로 나뉜 압축(분할 압축)의 일부일 수 있어요.', 'Could not read this archive. It may be damaged or one part of a split archive.'); }
  let enc = null;
  try { enc = await arc.hasEncryptedData(); } catch {}
  let list;
  try { list = await arc.getFilesArray(); } catch (e) { throw fail('압축 목록을 읽지 못했어요.', 'Could not list the archive.'); }
  const entries = list.map(({ file, path }) => ({ path: (path || '') + file.name, size: file.size, date: file.lastModified ? new Date(file.lastModified) : null, enc: !!enc, get: async () => new Uint8Array(await (await file.extract()).arrayBuffer()) }));
  archiveList(ctx, entries, k.label, enc ? { message: L('암호가 걸린 압축파일이에요. 목록만 보여 드려요.', 'This archive is password-protected; showing the list only.'), messageKind: 'warn' } : {});
}
async function renderGz(ctx) {
  const ds = new DecompressionStream('gzip');
  const data = new Uint8Array(await new Response(ctx.file.stream().pipeThrough(ds)).arrayBuffer());
  const name = ctx.file.name.replace(/\.gz$/i, '') || 'file';
  if (ascii(data, 257, 262) === 'ustar') return renderLibarchive(ctx, { label: 'TAR.GZ' });
  archiveList(ctx, [{ path: name, size: data.length, get: async () => data }], 'GZIP');
}
async function renderKrArc(ctx, k) {
  const m = await mod('krarc.js');
  return m.renderKr(ctx, k, { archiveList });
}
async function renderHwp3(ctx) {
  throw fail('아주 오래된 한글 3.0(1990년대) 형식이에요. 한컴의 무료 「한컴오피스 뷰어」나 「한글」 최신판에서 열고 새로 저장하세요.', 'This is a very old HWP 3.0 file. Open it with Hancom Office Viewer (free) and re-save.');
}

// ── 그림 ──
async function loadImg(blob) {
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.decoding = 'async';
  img.src = url;
  try { await img.decode(); } catch { URL.revokeObjectURL(url); return null; }
  return img;
}
function showBitmap(ctx, src, w, hh, extra = []) {
  const { h, L } = ctx;
  const box = h('div', { class: 'imgbox' });
  if (ctx.full && src instanceof HTMLImageElement) { src.className = 'img'; box.append(src); }
  else box.append(ctx.halfCanvas(src, w, hh));
  ctx.out.append(box);
  if (!ctx.full) ctx.gate(0);
  ctx.out.append(ctx.info([[L('크기', 'Size'), `${w} × ${hh} px`], [L('파일 크기', 'File size'), fmtSize(ctx.file.size)], ...extra]));
  const save = (type, ext) => async () => {
    const c = document.createElement('canvas'); c.width = w; c.height = hh;
    const g = c.getContext('2d');
    if (type === 'image/jpeg') { g.fillStyle = '#fff'; g.fillRect(0, 0, w, hh); }
    g.drawImage(src, 0, 0, w, hh);
    c.toBlob((b) => ctx.download(b, base(ctx.file.name) + ext), type, 0.92);
  };
  ctx.action(L('JPG로 저장', 'Save as JPG'), save('image/jpeg', '.jpg'));
  ctx.action(L('PNG로 저장', 'Save as PNG'), save('image/png', '.png'));
}
async function renderImage(ctx, k) {
  const img = await loadImg(ctx.file);
  if (!img) {
    if (k.label === 'AVIF' || k.label === 'WEBP') throw fail(`이 브라우저는 ${k.label} 그림을 못 그려요. 크롬·엣지·사파리 최신판에서 열어 보세요.`, `This browser cannot decode ${k.label}. Try the latest Chrome, Edge or Safari.`);
    throw fail('그림을 그리지 못했어요. 파일이 깨졌을 수 있어요.', 'Could not decode this image.');
  }
  showBitmap(ctx, img, img.naturalWidth, img.naturalHeight, [[ctx.L('형식', 'Format'), k.label]]);
}
async function renderSvg(ctx) {
  // <img> 로 그리면 SVG 안의 스크립트·외부 연결이 돌지 않는다
  const img = await loadImg(new Blob([await ctx.file.arrayBuffer()], { type: 'image/svg+xml' }));
  if (!img) return renderXml(ctx);
  const w = img.naturalWidth || 800, hh = img.naturalHeight || 600;
  showBitmap(ctx, img, w, hh, [[ctx.L('형식', 'Format'), 'SVG']]);
}
async function renderHeic(ctx) {
  const { L } = ctx;
  // 1) 사파리 등 브라우저가 직접 그릴 수 있으면 그게 제일 빠르다
  const img = await loadImg(ctx.file);
  if (img && img.naturalWidth) return showBitmap(ctx, img, img.naturalWidth, img.naturalHeight, [[L('형식', 'Format'), 'HEIC']]);
  // 2) 크롬·엣지: 기기의 HEVC 해독기(WebCodecs)로 직접 푼다
  ctx.setBusy(true, L('아이폰 사진 푸는 중…', 'Decoding iPhone photo…'));
  const m = await mod('heic.js');
  let canvas = null, why = '';
  try { canvas = await m.decodeHeic(new Uint8Array(await ctx.file.arrayBuffer())); } catch (e) { why = String(e && e.message); console.warn('webcodecs heic', e); }
  // 3) 그래도 안 되면 사이트의 HEIC 변환기와 같은 해독기(heic2any)
  if (!canvas) {
    try {
      await loadScript('/web-projects/iphone-heic/vendor/heic2any.min.js');
      let b = await window.heic2any({ blob: ctx.file, toType: 'image/png' });
      if (Array.isArray(b)) b = b[0];
      const i2 = await loadImg(b);
      if (i2) return showBitmap(ctx, i2, i2.naturalWidth, i2.naturalHeight, [[L('형식', 'Format'), 'HEIC']]);
    } catch (e) { console.warn('heic2any', e, why); }
    throw fail('이 기기에서는 HEIC 사진을 풀지 못했어요. 아이폰 「설정 › 카메라 › 포맷 › 높은 호환성」으로 찍으면 JPG로 저장돼요.', 'Could not decode this HEIC photo on this device.');
  }
  showBitmap(ctx, canvas, canvas.width, canvas.height, [[L('형식', 'Format'), 'HEIC']]);
}
const scripts = {};
function loadScript(src) {
  return (scripts[src] ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); }));
}
async function renderTiff(ctx) {
  const { default: UTIF } = await lib('utif.js');
  const buf = await ctx.file.arrayBuffer();
  const ifds = UTIF.decode(buf).filter((d) => d.t256 && d.t257);
  if (!ifds.length) throw fail('TIFF 그림을 찾지 못했어요.', 'No image found in TIFF.');
  const toCanvas = (ifd) => {
    UTIF.decodeImage(buf, ifd);
    const rgba = UTIF.toRGBA8(ifd);
    const c = document.createElement('canvas'); c.width = ifd.width; c.height = ifd.height;
    c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(rgba.buffer, rgba.byteOffset, ifd.width * ifd.height * 4), ifd.width, ifd.height), 0, 0);
    return c;
  };
  if (ifds.length === 1) { const c = toCanvas(ifds[0]); return showBitmap(ctx, c, c.width, c.height, [[ctx.L('형식', 'Format'), 'TIFF']]); }
  // 여러 쪽 TIFF (팩스·스캔)
  const pages = ifds.map((d) => ({ w: d.t256[0], h: d.t257[0] }));
  pagedView(ctx, pages, (i, el, single) => {
    const c = toCanvas(ifds[i]);
    const out = single ? ctx.halfCanvas(c, c.width, c.height) : c;
    out.style.width = '100%'; out.style.height = '100%';
    el.replaceChildren(out);
  });
}
async function renderPsd(ctx) {
  ctx.setBusy(true, ctx.L('포토샵 파일 읽는 중…', 'Reading Photoshop file…'));
  const { readPsd } = await lib('psd.js');
  let psd;
  try { psd = readPsd(await ctx.file.arrayBuffer(), { skipLayerImageData: true, skipThumbnail: true, useImageData: false }); }
  catch (e) { console.error(e); throw fail('포토샵 파일을 읽지 못했어요. (16/32비트·CMYK 일부는 안 돼요)', 'Could not read this PSD (some 16/32-bit or CMYK files are not supported).'); }
  if (!psd.canvas) throw fail('합쳐진 그림이 없는 PSD예요. 포토샵에서 「호환성 최대화」로 저장하면 보여요.', 'This PSD has no composite image. Save with “Maximize compatibility”.');
  const layers = (psd.children || []).length;
  showBitmap(ctx, psd.canvas, psd.width, psd.height, [[ctx.L('형식', 'Format'), 'PSD'], [ctx.L('레이어', 'Layers'), String(layers)]]);
}
async function renderRaw(ctx, k) {
  // 카메라 RAW 는 대개 안에 JPEG 미리보기가 있다 → 가장 큰 것을 꺼낸다
  const u = new Uint8Array(await ctx.file.arrayBuffer());
  let best = null;
  for (let i = 0; i < u.length - 3; i++) {
    if (u[i] === 0xff && u[i + 1] === 0xd8 && u[i + 2] === 0xff) {
      let j = i + 2;
      for (; j < u.length - 1; j++) if (u[j] === 0xff && u[j + 1] === 0xd9) break;
      if (!best || j - i > best[1] - best[0]) best = [i, j + 2];
      i = j;
    }
  }
  const img = best && await loadImg(new Blob([u.subarray(best[0], best[1])], { type: 'image/jpeg' }));
  if (!img) throw fail(`카메라 RAW(${k.label}) 파일이에요. 미리보기를 찾지 못했어요. 무료 「RawTherapee」나 「darktable」로 여세요.`, `Camera RAW (${k.label}). No preview found; try RawTherapee or darktable.`);
  ctx.note(ctx.L('카메라 RAW 안에 들어 있는 미리보기 사진을 보여 드려요.', 'Showing the preview JPEG embedded in the RAW file.'), 'small');
  showBitmap(ctx, img, img.naturalWidth, img.naturalHeight, [[ctx.L('형식', 'Format'), k.label]]);
}

// ── 영상·소리 ──
async function renderMedia(ctx, k) {
  const { h, L } = ctx;
  const isVideo = k.media === 'video';
  const url = URL.createObjectURL(ctx.file);
  const el = h(isVideo ? 'video' : 'audio', { controls: true, preload: 'metadata', playsinline: true, class: 'media' });
  const box = h('div', { class: 'mediabox' }, el);
  ctx.out.append(box);
  const meta = h('div');
  ctx.out.append(meta);
  const ok = await new Promise((res) => {
    el.onloadedmetadata = () => res(true);
    el.onerror = () => res(false);
    el.src = url;
    setTimeout(() => res(el.readyState > 0), 6000);
  });
  if (!ok || (isVideo && el.videoWidth === 0 && !/audio/.test(k.media))) {
    if (!ok) {
      box.remove();
      ctx.out.append(h('div', { class: 'errbox' },
        h('b', {}, L(`이 브라우저는 이 ${k.label} 파일을 못 틀어요.`, `This browser cannot play this ${k.label} file.`)),
        h('p', {}, L('코덱(압축 방식)이 브라우저가 모르는 것이에요. 무료 「VLC 미디어 플레이어」나 「팟플레이어」는 거의 모든 영상·소리를 틀어요.', 'Its codec is not supported by the browser. Free VLC media player plays almost everything.'))));
      ctx.out.append(ctx.info([[L('형식', 'Format'), k.label], [L('파일 크기', 'File size'), fmtSize(ctx.file.size)]]));
      return;
    }
  }
  const dur = el.duration;
  meta.append(ctx.info([
    [L('형식', 'Format'), k.label],
    [L('길이', 'Length'), isFinite(dur) ? fmtTime(dur) : '—'],
    isVideo && el.videoWidth ? [L('화면', 'Resolution'), `${el.videoWidth} × ${el.videoHeight}`] : null,
    [L('파일 크기', 'File size'), fmtSize(ctx.file.size)],
  ]));
  if (!ctx.full && isFinite(dur) && dur > 4) {
    const stop = dur / 2;
    let gated = false;
    const guard = () => {
      if (el.currentTime > stop) {
        el.pause(); el.currentTime = stop;
        if (!gated) { gated = true; const g = ctx.gate(0); if (g) { g.querySelector('span').textContent = L(`무료로는 앞 절반(${fmtTime(stop)})까지 틀어요. 끝까지는 하루 이용권으로.`, `Free playback stops at the halfway point (${fmtTime(stop)}).`); box.after(g); } }
      }
    };
    el.addEventListener('timeupdate', guard);
    el.addEventListener('seeking', guard);
    ctx.note(L(`무료 미리보기: 앞 절반 ${fmtTime(stop)}까지`, `Free preview: first half (${fmtTime(stop)})`), 'small');
  }
}
const fmtTime = (s) => { s = Math.round(s); const hh = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, ss = s % 60; return (hh ? hh + ':' + String(m).padStart(2, '0') : m) + ':' + String(ss).padStart(2, '0'); };

// ── 글꼴 ──
async function renderFont(ctx, k) {
  const { h, L } = ctx;
  if (k.label === 'TTC') throw fail('여러 글꼴을 묶은 TTC 파일이에요. 브라우저는 이 묶음을 직접 못 보여요. 윈도는 파일을 두 번 눌러 「설치」, 맥은 「서체 관리자」로 보세요.', 'TTC font collections cannot be previewed in the browser. Double-click to preview/install.');
  const buf = await ctx.file.arrayBuffer();
  const fam = 'f' + Math.random().toString(36).slice(2);
  const face = new FontFace(fam, buf);
  try { await face.load(); } catch { throw fail('브라우저가 이 글꼴 파일을 받아들이지 않았어요. 아주 오래된 형식(맥 전용 등)이거나 손상된 글꼴일 수 있어요. 윈도는 파일을 두 번 눌러 「글꼴 미리 보기」, 맥은 「서체 관리자」로 보세요.', 'The browser rejected this font (very old/Mac-only format or damaged).'); }
  document.fonts.add(face);
  const names = /TTF|OTF/.test(k.label) ? fontNames(new Uint8Array(buf)) : {};
  ctx.out.append(ctx.info([[L('이름', 'Name'), names.full || names.family || base(ctx.file.name)], [L('형식', 'Format'), k.label], [L('만든 곳', 'Designer'), names.designer || names.maker], [L('판', 'Version'), names.version], [L('저작권', 'Copyright'), names.copyright], [L('사용 조건', 'License'), names.license]]));
  const lines = [
    ['다람쥐 헌 쳇바퀴에 타고파. 키스의 고유조건은 입술끼리 만나야 하고 특별한 기술은 필요치 않다.', 48],
    ['The quick brown fox jumps over the lazy dog.', 40],
    ['가나다라마바사아자차카타파하 ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz 0123456789', 28],
    ['동해 물과 백두산이 마르고 닳도록 하느님이 보우하사 우리나라 만세', 24],
    ['!@#$%^&*()_+-=[]{};:\'",.<>/?~ ₩€£¥ ①②③ ㈜ ※', 22],
    ['무궁화 삼천리 화려 강산 대한 사람 대한으로 길이 보전하세. Sphinx of black quartz, judge my vow.', 18],
    ['작은 글씨: 본문에 쓸 때 이렇게 보입니다. Small text looks like this in body copy.', 14],
    ['12pt 가나다 ABC abc 123', 12],
  ];
  const show = ctx.limit(lines.length);
  const spec = h('div', { class: 'sheet fontspec', style: `font-family:${fam}` });
  const custom = h('div', { class: 'fontcustom', contenteditable: 'true', spellcheck: 'false', style: `font-family:${fam};font-size:36px` }, L('여기를 눌러 직접 써 보세요', 'Tap here and type'));
  if (ctx.full) spec.append(custom);
  lines.slice(0, show).forEach(([t, sz]) => spec.append(h('div', { class: 'fl' }, h('small', {}, sz + 'px'), h('div', { style: `font-size:${sz}px` }, t))));
  ctx.out.append(spec);
  if (show < lines.length) { ctx.gate(lines.length - show, '줄', 'lines'); }
}
function fontNames(u) {
  try {
    const dv = new DataView(u.buffer, u.byteOffset, u.byteLength);
    const n = dv.getUint16(4);
    let off = -1;
    for (let i = 0; i < n; i++) { const r = 12 + i * 16; if (ascii(u, r, r + 4) === 'name') { off = dv.getUint32(r + 8); break; } }
    if (off < 0) return {};
    const count = dv.getUint16(off + 2), so = off + dv.getUint16(off + 4);
    const pick = {};
    for (let i = 0; i < count; i++) {
      const r = off + 6 + i * 12;
      const pid = dv.getUint16(r), lid = dv.getUint16(r + 4), nid = dv.getUint16(r + 6), len = dv.getUint16(r + 8), o = dv.getUint16(r + 10);
      const raw = u.subarray(so + o, so + o + len);
      let s = pid === 3 || pid === 0 ? new TextDecoder('utf-16be').decode(raw) : ascii(raw, 0, raw.length);
      const score = (pid === 3 ? 2 : 0) + (lid === 0x412 ? 4 : lid === 0x409 ? 1 : 0);
      if (!pick[nid] || pick[nid][1] < score) pick[nid] = [s, score];
    }
    const g = (id) => pick[id] && pick[id][0];
    return { copyright: g(0), family: g(1), full: g(4), version: g(5), maker: g(8), designer: g(9), license: g(13) };
  } catch { return {}; }
}

// ── 글자 파일들 ──
function preBlock(ctx, text, cls = '') {
  const { h, L } = ctx;
  const MAX = 400000;
  const cut = !ctx.full && text.length > 300;          // 아주 짧은 글은 그냥 다 보여준다
  let shown = cut ? text.slice(0, Math.ceil(text.length / 2)) : text;
  if (cut) { const nl = shown.lastIndexOf('\n'); if (nl > shown.length * 0.6) shown = shown.slice(0, nl); }
  const tooBig = shown.length > MAX;
  if (tooBig) shown = shown.slice(0, MAX);
  ctx.out.append(h('div', { class: 'sheet pre' + (cut ? ' cut' : '') }, h('pre', { class: 'textview ' + cls }, shown)));
  if (cut) {
    const lines = (text.match(/\n/g) || []).length + 1;
    const shownL = (shown.match(/\n/g) || []).length + 1;
    ctx.gate(lines > 3 ? lines - shownL : 0, '줄', 'lines', lines > 3 ? lines : 0);
  } else if (tooBig) ctx.note(L('파일이 커서 앞부분만 보여요. 전체는 「UTF-8 글자로 저장」으로 받으세요.', 'Large file: showing the beginning only.'));
}
async function renderText(ctx, k) {
  const buf = await ctx.file.arrayBuffer();
  const text = decodeText(buf);
  const enc = guessEncName(new Uint8Array(buf));
  ctx.out.append(ctx.info([[ctx.L('형식', 'Format'), k.label], [ctx.L('글자 인코딩', 'Encoding'), enc], [ctx.L('줄 수', 'Lines'), String((text.match(/\n/g) || []).length + 1)]]));
  preBlock(ctx, text);
  ctx.action(ctx.L('UTF-8 글자로 저장', 'Save as UTF-8 text'), () => ctx.download(new Blob([text], { type: 'text/plain;charset=utf-8' }), base(ctx.file.name) + '.utf8.txt'));
}
function guessEncName(u) {
  if (u[0] === 0xef && u[1] === 0xbb) return 'UTF-8 (BOM)';
  if (u[0] === 0xff && u[1] === 0xfe) return 'UTF-16 LE';
  if (u[0] === 0xfe && u[1] === 0xff) return 'UTF-16 BE';
  try { new TextDecoder('utf-8', { fatal: true }).decode(u); return 'UTF-8'; } catch { return 'EUC-KR (CP949)'; }
}
async function renderJson(ctx) {
  const text = decodeText(await ctx.file.arrayBuffer());
  let pretty = text;
  try { pretty = JSON.stringify(JSON.parse(text), null, 2); } catch {
    // 한 줄에 하나씩인 JSON(JSONL)
    try { pretty = text.split(/\r?\n/).filter(Boolean).map((l) => JSON.stringify(JSON.parse(l), null, 2)).join('\n\n'); } catch { ctx.note(ctx.L('JSON 문법에 틀린 곳이 있어서 원문 그대로 보여 드려요.', 'Invalid JSON; showing raw text.'), 'warn'); }
  }
  preBlock(ctx, pretty, 'code');
}
async function renderXml(ctx) {
  const text = decodeText(await ctx.file.arrayBuffer());
  const dom = new DOMParser().parseFromString(text, 'application/xml');
  let pretty = text;
  if (!dom.getElementsByTagName('parsererror').length) pretty = prettyXml(dom.documentElement, 0);
  preBlock(ctx, pretty, 'code');
}
function prettyXml(n, d) {
  const pad = '  '.repeat(d);
  if (n.nodeType === 3) { const t = n.nodeValue.trim(); return t ? pad + t + '\n' : ''; }
  if (n.nodeType === 8) return pad + '<!--' + n.nodeValue + '-->\n';
  if (n.nodeType === 4) return pad + '<![CDATA[' + n.nodeValue + ']]>\n';
  if (n.nodeType !== 1) return '';
  const attrs = [...n.attributes].map((a) => ` ${a.name}="${a.value}"`).join('');
  const kids = [...n.childNodes].filter((c) => !(c.nodeType === 3 && !c.nodeValue.trim()));
  if (!kids.length) return `${pad}<${n.nodeName}${attrs}/>\n`;
  if (kids.length === 1 && kids[0].nodeType === 3) return `${pad}<${n.nodeName}${attrs}>${kids[0].nodeValue.trim()}</${n.nodeName}>\n`;
  return `${pad}<${n.nodeName}${attrs}>\n${kids.map((c) => prettyXml(c, d + 1)).join('')}${pad}</${n.nodeName}>\n`;
}
async function renderMd(ctx) {
  const text = decodeText(await ctx.file.arrayBuffer());
  const { marked } = await lib('marked.js');
  const html = marked.parse(text, { gfm: true, breaks: false });
  await sandboxHtml(ctx, html, { css: 'body{max-width:760px;margin:0 auto;padding:20px}pre{background:#f4f2ec;padding:12px;overflow:auto;border-radius:8px}code{background:#f4f2ec;padding:1px 4px;border-radius:4px}table{border-collapse:collapse}td,th{border:1px solid #ddd;padding:4px 8px}blockquote{border-left:4px solid #ddd;margin:0;padding-left:12px;color:#555}img{max-width:100%}' });
}

// HTML 을 안전 상자에 넣는다: 스크립트 금지, 바깥 그림·연결 차단 (메일 추적 그림도 막힘)
async function sandboxHtml(ctx, html, { css = '', parts = {} } = {}) {
  const { h } = ctx;
  const csp = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: blob:; style-src 'unsafe-inline'; font-src data:">`;
  const style = `<style>body{font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif;line-height:1.6;color:#1F1E1B;margin:0;padding:16px;word-break:break-word}img{max-width:100%;height:auto}${css}</style>`;
  let doc = html;
  doc = doc.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<meta[^>]+http-equiv=["']?refresh[^>]*>/gi, '');
  doc = /<head[^>]*>/i.test(doc) ? doc.replace(/<head[^>]*>/i, (m) => m + csp + style) : `<!doctype html><html><head><meta charset="utf-8">${csp}${style}</head><body>${doc}</body></html>`;
  const frame = h('iframe', { class: 'htmlframe', sandbox: 'allow-same-origin', title: 'content', referrerpolicy: 'no-referrer' });
  ctx.out.append(frame);
  frame.srcdoc = doc;
  await new Promise((r) => { frame.onload = r; setTimeout(r, 4000); });
  const d = frame.contentDocument;
  const fit = () => { if (d && d.body) frame.style.height = Math.max(160, Math.ceil(d.body.getBoundingClientRect().bottom + 20)) + 'px'; };
  fit();
  if (d) [...d.images].forEach((im) => im.addEventListener('load', fit));
  setTimeout(fit, 400);
  d?.querySelectorAll('a[href]').forEach((a) => { a.target = '_blank'; a.rel = 'noopener noreferrer'; });
  if (!ctx.full && d && d.body && cutFlowIn(d.body)) { fit(); ctx.gate(0); }
  return frame;
}

// ── RTF ──
async function renderRtf(ctx) {
  const u = new Uint8Array(await ctx.file.arrayBuffer());
  const { paras, images } = parseRtf(ascii8(u));
  const { h, L } = ctx;
  const sheet = h('div', { class: 'sheet doc' });
  paras.forEach((p) => sheet.append(h('p', {}, p || '\u00a0')));
  images.forEach((b) => sheet.append(h('img', { src: URL.createObjectURL(b), class: 'inimg', alt: '' })));
  ctx.out.append(sheet);
  await Promise.all([...sheet.querySelectorAll('img')].map((i) => i.decode().catch(() => {})));
  if (ctx.cutFlow(sheet)) ctx.gate(0);
  ctx.note(L('RTF 문서는 글과 그림 위주로 보여 드려요.', 'RTF: text and images only.'), 'small');
}
const ascii8 = (u) => { let s = ''; for (let i = 0; i < u.length; i += 65536) s += String.fromCharCode.apply(null, u.subarray(i, i + 65536)); return s; };
export function parseRtf(s) {
  const paras = []; const images = [];
  let cur = ''; let bytes = [];
  let cp = 'windows-1252';
  const m = s.match(/\\ansicpg(\d+)/); if (m) cp = m[1] === '949' ? 'euc-kr' : m[1] === '932' ? 'shift_jis' : m[1] === '936' ? 'gbk' : 'windows-' + m[1];
  const fontCp = {};
  const flush = () => { if (bytes.length) { try { cur += new TextDecoder(curCp()).decode(new Uint8Array(bytes)); } catch { cur += String.fromCharCode(...bytes); } bytes = []; } };
  const stack = [];
  let st = { skip: false, uc: 1, font: null, pict: null };
  const curCp = () => (st.font != null && fontCp[st.font]) || cp;
  let ucSkip = 0;
  const SKIP = new Set(['fonttbl', 'colortbl', 'stylesheet', 'info', 'header', 'footer', 'headerl', 'headerr', 'footerl', 'footerr', 'xmlnstbl', 'listtable', 'listoverridetable', 'rsidtbl', 'generator', 'themedata', 'colorschememapping', 'latentstyles', 'datastore', 'fldinst', 'object', 'filetbl', 'revtbl', 'pgdsctbl', 'mmathPr']);
  // 글꼴 표에서 \fN \fcharsetNNN 만 따로 읽는다
  const ft = s.match(/\{\\fonttbl([\s\S]*?)\}\s*(?:\{\\colortbl|\{\\\*?\\?stylesheet|\{\\info)/);
  if (ft) for (const f of ft[1].matchAll(/\\f(\d+)[^{};]*?\\fcharset(\d+)/g)) { const cs = +f[2]; if (cs === 129) fontCp[f[1]] = 'euc-kr'; else if (cs === 128) fontCp[f[1]] = 'shift_jis'; else if (cs === 134) fontCp[f[1]] = 'gbk'; }
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '{') { flush(); stack.push(st); st = { ...st, pict: null }; continue; }
    if (c === '}') {
      flush();
      if (st.pict && st.pict.hex) { const hex = st.pict.hex.replace(/[^0-9a-f]/gi, ''); const b = new Uint8Array(hex.length >> 1); for (let j = 0; j < b.length; j++) b[j] = parseInt(hex.substr(j * 2, 2), 16); if (st.pict.type) images.push(new Blob([b], { type: st.pict.type })); }
      st = stack.pop() || st; continue;
    }
    if (c === '\\') {
      const n = s[i + 1];
      if (n === '\\' || n === '{' || n === '}') { if (!st.skip) { flush(); cur += n; } i++; continue; }
      if (n === "'") { const b = parseInt(s.substr(i + 2, 2), 16); i += 3; if (ucSkip > 0) { ucSkip--; continue; } if (!st.skip) bytes.push(b); continue; }
      if (n === '*') { st.skip = true; i++; continue; }
      if (n === '~') { if (!st.skip) { flush(); cur += '\u00a0'; } i++; continue; }
      if (n === '\n' || n === '\r') { if (!st.skip) { flush(); paras.push(cur); cur = ''; } i++; continue; }
      const mm = /^([a-zA-Z]+)(-?\d+)? ?/.exec(s.slice(i + 1, i + 40));
      if (!mm) { i++; continue; }
      i += mm[0].length;
      const w = mm[1], arg = mm[2] != null ? +mm[2] : null;
      if (SKIP.has(w)) { st.skip = true; continue; }
      if (w === 'pict') { st.pict = { hex: '', type: null }; st.skip = true; continue; }
      if (st.pict) { if (w === 'pngblip') st.pict.type = 'image/png'; else if (w === 'jpegblip') st.pict.type = 'image/jpeg'; continue; }
      if (w === 'f') { flush(); st.font = arg; continue; }
      if (w === 'uc') { st.uc = arg; continue; }
      if (st.skip) continue;
      if (w === 'u') { flush(); cur += String.fromCharCode(arg < 0 ? arg + 65536 : arg); ucSkip = st.uc; continue; }
      if (w === 'par' || w === 'line' || w === 'sect' || w === 'page') { flush(); paras.push(cur); cur = ''; continue; }
      if (w === 'tab') { flush(); cur += '\t'; continue; }
      if (w === 'cell') { flush(); cur += '\t'; continue; }
      if (w === 'row') { flush(); paras.push(cur); cur = ''; continue; }
      if (w === 'emdash') { flush(); cur += '—'; continue; } if (w === 'endash') { flush(); cur += '–'; continue; }
      if (w === 'lquote') { flush(); cur += '‘'; continue; } if (w === 'rquote') { flush(); cur += '’'; continue; }
      if (w === 'ldblquote') { flush(); cur += '“'; continue; } if (w === 'rdblquote') { flush(); cur += '”'; continue; }
      if (w === 'bullet') { flush(); cur += '•'; continue; }
      continue;
    }
    if (c === '\r' || c === '\n') continue;
    if (st.pict) { st.pict.hex += c; continue; }
    if (ucSkip > 0) { ucSkip--; continue; }
    if (st.skip) continue;
    flush(); cur += c;
  }
  flush(); if (cur) paras.push(cur);
  while (paras.length && !paras[paras.length - 1].trim()) paras.pop();
  return { paras, images };
}

// ── 연락처 (VCF) ──
function unfold(text) { return text.replace(/\r?\n[ \t]/g, '').replace(/=\r?\n/g, (m, o, s) => m); }
function qpDecode(v, charset) {
  const bytes = []; v = v.replace(/=\r?\n/g, '');
  for (let i = 0; i < v.length; i++) { if (v[i] === '=' && /[0-9A-F]{2}/i.test(v.substr(i + 1, 2))) { bytes.push(parseInt(v.substr(i + 1, 2), 16)); i += 2; } else bytes.push(v.charCodeAt(i)); }
  try { return new TextDecoder(charset || 'utf-8').decode(new Uint8Array(bytes)); } catch { return v; }
}
function propLines(text) {
  // QUOTED-PRINTABLE 는 줄 끝 = 로 이어진다
  const raw = text.replace(/\r\n/g, '\n').replace(/=\n/g, '=\u0001').replace(/\n[ \t]/g, '').split('\n');
  return raw.map((l) => {
    l = l.replace(/=\u0001/g, '=\n');
    const i = l.indexOf(':'); if (i < 0) return null;
    const [name, ...params] = l.slice(0, i).split(';');
    const p = {}; params.forEach((x) => { const [k, v] = x.split('='); p[(k || '').toUpperCase()] = v ?? k; });
    let val = l.slice(i + 1);
    if (/QUOTED-PRINTABLE/i.test(p.ENCODING || '') || params.some((x) => /QUOTED-PRINTABLE/i.test(x))) val = qpDecode(val, p.CHARSET);
    return { name: name.toUpperCase().replace(/^ITEM\d+\./, ''), p, val: val.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1') };
  }).filter(Boolean);
}
async function renderVcf(ctx) {
  const { h, L } = ctx;
  const text = decodeText(await ctx.file.arrayBuffer());
  const cards = text.split(/BEGIN:VCARD/i).slice(1).map((c) => propLines(c.split(/END:VCARD/i)[0]));
  const show = ctx.limit(cards.length);
  ctx.out.append(ctx.info([[L('연락처 수', 'Contacts'), String(cards.length)]]));
  const tb = h('tbody');
  cards.slice(0, show).forEach((c) => {
    const g = (n) => c.filter((x) => x.name === n).map((x) => x.val);
    let name = g('FN')[0] || (g('N')[0] || '').split(';').filter(Boolean).reverse().join(' ');
    const photo = c.find((x) => x.name === 'PHOTO');
    let img = '';
    if (photo && /^[A-Za-z0-9+/=\s]+$/.test(photo.val) && photo.val.length > 100) img = h('img', { class: 'avatar', src: 'data:image/jpeg;base64,' + photo.val.replace(/\s/g, ''), alt: '' });
    tb.append(h('tr', {}, h('td', {}, img, h('b', {}, name || '—')), h('td', {}, g('TEL').join('\n')), h('td', {}, g('EMAIL').join('\n')), h('td', {}, [g('ORG')[0]?.replace(/;/g, ' '), g('TITLE')[0]].filter(Boolean).join(' · ')), h('td', {}, g('NOTE').join(' '))));
  });
  ctx.out.append(h('div', { class: 'tablewrap' }, h('table', { class: 'list contacts' }, h('thead', {}, h('tr', {}, ...[L('이름', 'Name'), L('전화', 'Phone'), L('메일', 'Email'), L('회사', 'Org'), L('메모', 'Note')].map((t) => h('th', {}, t)))), tb)));
  if (show < cards.length) ctx.gate(cards.length - show, '명', 'contacts', cards.length);
  ctx.action(L('엑셀용 CSV로 저장', 'Save as CSV'), () => {
    const rows = [['이름', '전화', '메일', '회사']].concat(cards.map((c) => { const g = (n) => c.filter((x) => x.name === n).map((x) => x.val).join(' / '); return [g('FN'), g('TEL'), g('EMAIL'), g('ORG').replace(/;/g, ' ')]; }));
    ctx.download(new Blob(['\ufeff' + rows.map((r) => r.map((v) => '"' + String(v).replace(/"/g, '""') + '"').join(',')).join('\r\n')], { type: 'text/csv' }), base(ctx.file.name) + '.csv');
  });
}

// ── 일정 (ICS) ──
function icsDate(v, p) {
  if (!v) return null;
  const m = v.match(/^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)?(Z)?)?/);
  if (!m) return null;
  if (!m[4]) return { d: new Date(+m[1], m[2] - 1, +m[3]), allDay: true };
  const args = [+m[1], m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)];
  return { d: m[7] ? new Date(Date.UTC(...args)) : new Date(...args), allDay: false };
}
async function renderIcs(ctx) {
  const { h, L } = ctx;
  const text = decodeText(await ctx.file.arrayBuffer());
  const evs = text.split(/BEGIN:VEVENT/i).slice(1).map((c) => {
    const props = propLines(c.split(/END:VEVENT/i)[0]);
    const g = (n) => props.find((x) => x.name === n);
    return { sum: g('SUMMARY')?.val || '', loc: g('LOCATION')?.val || '', desc: g('DESCRIPTION')?.val || '', s: icsDate(g('DTSTART')?.val), e: icsDate(g('DTEND')?.val), rr: g('RRULE')?.val };
  }).sort((a, b) => (a.s?.d || 0) - (b.s?.d || 0));
  const fmt = (x) => x ? x.d.toLocaleString(L('ko-KR', 'en-US'), x.allDay ? { year: 'numeric', month: 'short', day: 'numeric', weekday: 'short' } : { year: 'numeric', month: 'short', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit' }) : '';
  const show = ctx.limit(evs.length);
  ctx.out.append(ctx.info([[L('일정 수', 'Events'), String(evs.length)], [L('달력 이름', 'Calendar'), (text.match(/X-WR-CALNAME:(.*)/) || [])[1]]]));
  const list = h('div', { class: 'events' });
  evs.slice(0, show).forEach((e) => list.append(h('div', { class: 'ev' },
    h('div', { class: 'evd' }, fmt(e.s), e.e ? ' – ' + fmt(e.e) : ''),
    h('b', {}, e.sum || L('(제목 없음)', '(no title)')),
    e.loc ? h('div', { class: 'dim' }, '📍 ' + e.loc) : '',
    e.rr ? h('div', { class: 'dim' }, '🔁 ' + e.rr) : '',
    e.desc ? h('div', { class: 'evdesc' }, e.desc) : '')));
  ctx.out.append(list);
  if (show < evs.length) ctx.gate(evs.length - show, '개', 'events', evs.length);
}

// ── 자막 (SRT · SMI · VTT · ASS) ──
async function renderSub(ctx, k) {
  const { h, L } = ctx;
  const text = decodeText(await ctx.file.arrayBuffer());
  let cues = [];
  const t2s = (t) => { const m = t.trim().match(/(?:(\d+):)?(\d+):(\d+)[,.](\d+)/); return m ? (+(m[1] || 0)) * 3600 + +m[2] * 60 + +m[3] + +('0.' + m[4]) : 0; };
  if (k.sub === 'smi') {
    const parts = text.split(/<sync/i).slice(1);
    for (let i = 0; i < parts.length; i++) {
      const st = +((parts[i].match(/start\s*=\s*["']?(\d+)/i) || [])[1] || 0) / 1000;
      const body = parts[i].replace(/^[^>]*>/, '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/gi, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim();
      if (body) cues.push({ s: st, t: body });
    }
  } else if (k.sub === 'ass') {
    for (const l of text.split(/\r?\n/)) {
      if (!/^Dialogue:/i.test(l)) continue;
      const f = l.slice(9).split(',');
      cues.push({ s: t2s(f[1] + '.0'), e: t2s(f[2] + '.0'), t: f.slice(9).join(',').replace(/\{[^}]*\}/g, '').replace(/\\N/g, '\n') });
    }
  } else {
    for (const b of text.replace(/\r/g, '').split(/\n\s*\n/)) {
      const m = b.match(/([\d:.,]+)\s*-->\s*([\d:.,]+)[^\n]*\n([\s\S]*)/);
      if (m) cues.push({ s: t2s(m[1]), e: t2s(m[2]), t: m[3].replace(/<[^>]+>/g, '').trim() });
    }
  }
  if (!cues.length) return renderText(ctx, k);
  const show = ctx.limit(cues.length);
  ctx.out.append(ctx.info([[L('형식', 'Format'), k.label], [L('자막 수', 'Cues'), String(cues.length)], [L('끝 시간', 'Ends at'), fmtTime(cues[cues.length - 1].e || cues[cues.length - 1].s)], [L('글자 인코딩', 'Encoding'), guessEncName(new Uint8Array(await ctx.file.slice(0, 65536).arrayBuffer()))]]));
  const tb = h('tbody');
  cues.slice(0, show).forEach((c) => tb.append(h('tr', {}, h('td', { class: 'n dim' }, fmtTime(c.s)), h('td', { class: 'sub' }, c.t))));
  ctx.out.append(h('div', { class: 'tablewrap' }, h('table', { class: 'list' }, tb)));
  if (show < cues.length) ctx.gate(cues.length - show, '줄', 'cues', cues.length);
  const srt = () => cues.map((c, i) => { const f = (s) => { const ms = Math.round(s * 1000); return `${String(Math.floor(ms / 3600000)).padStart(2, '0')}:${String(Math.floor(ms / 60000) % 60).padStart(2, '0')}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`; }; const e = c.e || (cues[i + 1] ? cues[i + 1].s : c.s + 3); return `${i + 1}\n${f(c.s)} --> ${f(e)}\n${c.t}\n`; }).join('\n');
  if (k.sub !== 'srt') ctx.action(L('SRT(UTF-8)로 저장', 'Save as SRT (UTF-8)'), () => ctx.download(new Blob([srt()], { type: 'text/plain;charset=utf-8' }), base(ctx.file.name) + '.srt'));
  else ctx.action(L('UTF-8로 저장', 'Save as UTF-8'), () => ctx.download(new Blob([srt()], { type: 'text/plain;charset=utf-8' }), base(ctx.file.name) + '.utf8.srt'));
}

// ── 메일 (EML · MSG) ──
async function renderEml(ctx) {
  const { PostalMime } = await lib('postal.js');
  const mail = await PostalMime.parse(await ctx.file.arrayBuffer());
  const atts = (mail.attachments || []).map((a) => ({ name: a.filename || 'attachment', type: a.mimeType, data: a.content instanceof ArrayBuffer ? new Uint8Array(a.content) : typeof a.content === 'string' ? new TextEncoder().encode(a.content) : a.content, cid: a.contentId && a.contentId.replace(/[<>]/g, ''), inline: a.disposition === 'inline' }));
  const addr = (x) => (x ? (Array.isArray(x) ? x : [x]).map((a) => a.group ? a.group.map((g) => g.name || g.address).join(', ') : (a.name ? `${a.name} <${a.address}>` : a.address)).join(', ') : '');
  await mailView(ctx, { subject: mail.subject, from: addr(mail.from), to: addr(mail.to), cc: addr(mail.cc), date: mail.date ? new Date(mail.date) : null, html: mail.html, text: mail.text, atts });
}
async function renderMsg(ctx, buf) {
  const { MsgReader } = await lib('msg.js');
  const r = new MsgReader(buf);
  const d = r.getFileData();
  if (d.error) throw fail('아웃룩 메일(.msg)을 읽지 못했어요.', 'Could not read this Outlook message.');
  const atts = (d.attachments || []).map((a) => {
    try { const x = r.getAttachment(a); return { name: x.fileName || a.fileName || 'attachment', data: x.content, cid: a.pidContentId, inline: false }; } catch { return null; }
  }).filter(Boolean);
  let html = d.bodyHtml || (d.html ? decodeText(d.html) : '');
  const to = (d.recipients || []).filter((x) => x.recipType !== 'cc').map((x) => x.name && x.email ? `${x.name} <${x.email}>` : x.email || x.name).join(', ');
  const cc = (d.recipients || []).filter((x) => x.recipType === 'cc').map((x) => x.email || x.name).join(', ');
  await mailView(ctx, { subject: d.subject, from: d.senderName ? `${d.senderName}${d.senderEmail ? ` <${d.senderEmail}>` : ''}` : d.senderEmail, to, cc, date: d.messageDeliveryTime ? new Date(d.messageDeliveryTime) : d.clientSubmitTime ? new Date(d.clientSubmitTime) : null, html, text: d.body, atts });
}
async function mailView(ctx, m) {
  const { h, L } = ctx;
  ctx.out.append(h('div', { class: 'mailhead' },
    h('h2', {}, m.subject || L('(제목 없음)', '(no subject)')),
    ctx.info([[L('보낸 사람', 'From'), m.from], [L('받는 사람', 'To'), m.to], [L('참조', 'Cc'), m.cc], [L('날짜', 'Date'), m.date && !isNaN(m.date) ? m.date.toLocaleString(L('ko-KR', 'en-US')) : '']])));
  // 첨부 목록 (보기 무료 — 안쪽 파일은 같은 규칙으로 열린다)
  const atts = m.atts.filter((a) => !(a.inline && a.cid && m.html && m.html.includes('cid:' + a.cid)));
  if (atts.length) {
    const box = h('div', { class: 'atts' }, h('b', {}, L(`첨부 ${atts.length}개`, `${atts.length} attachment(s)`)));
    atts.forEach((a) => box.append(h('div', { class: 'att' },
      h('span', { class: 'nm' }, '📎 ' + a.name), h('span', { class: 'dim' }, fmtSize(a.data?.length || 0)),
      h('button', { class: 'ib sm', onclick: () => ctx.openInner(new File([a.data], a.name, { type: a.type || '' })) }, L('열기', 'Open')),
      h('button', { class: 'ib sm ghost', title: L('저장 (이용권)', 'Save (pass)'), onclick: () => { if (!ctx.unlocked()) return ctx.pay(); ctx.download(new Blob([a.data], { type: a.type || '' }), a.name); } }, '⤓'))));
    ctx.out.append(box);
  }
  if (m.html) {
    let html = m.html;
    for (const a of m.atts) if (a.cid && a.data) html = html.split('cid:' + a.cid).join(URL.createObjectURL(new Blob([a.data], { type: a.type || mimeOf(a.name) })));
    const blocked = /<img[^>]+src=["']?https?:/i.test(html);
    await sandboxHtml(ctx, html);
    if (blocked) ctx.note(L('🛡️ 메일 속 바깥 그림은 막아 두었어요. (보낸 사람이 「읽었는지」 알아채는 추적 그림 차단)', '🛡️ Remote images are blocked (prevents read-tracking pixels).'), 'small');
  } else {
    preBlock(ctx, m.text || '');
  }
}

// ── 모르는 파일: 무엇인지, 어떤 무료 프로그램으로 여는지 ──
const KNOWN = {
  exe: ['윈도 실행 파일(프로그램)이에요. 문서가 아니라 「실행」하는 파일입니다. 메일로 받은 거라면 열지 마세요(악성코드일 수 있어요).', 'A Windows program (executable). If it came by email, do not run it.'],
  msi: ['윈도 설치 파일이에요. 믿을 수 있는 곳에서 받은 것만 실행하세요.', 'A Windows installer. Run only if trusted.'],
  dmg: ['맥 설치 디스크 파일이에요. 맥에서 두 번 누르면 열려요.', 'A macOS disk image. Double-click on a Mac.'],
  elf: ['리눅스 실행 파일이에요.', 'A Linux executable.'],
  macho: ['맥 실행 파일이에요.', 'A macOS executable.'],
  sqlite: ['SQLite 데이터베이스예요. 무료 「DB Browser for SQLite」로 열 수 있어요.', 'A SQLite database. Use the free “DB Browser for SQLite”.'],
  iso: ['CD·DVD 디스크 이미지예요. 윈도10 이상·맥은 두 번 누르면 열리고, 반디집·7-Zip으로도 풀 수 있어요.', 'A disc image. Windows 10+/macOS mount it on double-click; 7-Zip can extract it.'],
  ppt: ['옛 파워포인트 파일이에요. 무료 「LibreOffice Impress」로 열 수 있어요.', 'An old PowerPoint file. Use free LibreOffice Impress.'],
  key: ['맥 「키노트」 발표 파일이에요. 아이클라우드(icloud.com)의 키노트에서 무료로 열 수 있어요.', 'An Apple Keynote file. Open free at icloud.com.'],
  pages: ['맥 「페이지스」 문서예요. icloud.com 의 Pages 에서 무료로 열 수 있어요.', 'An Apple Pages document. Open free at icloud.com.'],
  numbers: ['맥 「넘버스」 표예요. icloud.com 의 Numbers 에서 무료로 열 수 있어요.', 'An Apple Numbers file. Open free at icloud.com.'],
  ai: ['일러스트레이터 파일이에요. 대개 안에 PDF가 들어 있어 확장자를 .pdf 로 바꾸면 보일 때가 많아요. 무료 「Inkscape」도 열 수 있어요.', 'An Illustrator file. Often renaming to .pdf works; free Inkscape can open it too.'],
  indd: ['인디자인 파일이에요. 어도비 인디자인이 필요해요. 보내 준 사람에게 PDF로 달라고 하세요.', 'An InDesign file. Ask the sender for a PDF.'],
  xd: ['어도비 XD 파일이에요.', 'An Adobe XD file.'],
  sketch: ['스케치(Sketch) 디자인 파일이에요.', 'A Sketch design file.'],
  torrent: ['토렌트 파일이에요. 파일 자체가 아니라 「받을 목록」입니다.', 'A torrent descriptor, not the content itself.'],
  apk: ['안드로이드 앱 설치 파일이에요.', 'An Android app package.'],
  hwt: ['한글 서식 파일이에요. 이름을 .hwp 로 바꾸면 이 도구로 볼 수 있어요.', 'An HWP template. Rename to .hwp to view here.'],
  hml: ['한글 XML 문서예요. 한컴오피스 뷰어(무료)로 열어 보세요.', 'An HWP XML document. Use Hancom Office Viewer.'],
  cell: ['한컴 「한셀」 표 파일이에요. 엑셀로 저장해 달라고 하거나 한컴오피스 뷰어(무료)로 여세요.', 'A Hancom Cell spreadsheet. Use Hancom Office Viewer (free).'],
  show: ['한컴 「한쇼」 발표 파일이에요. 한컴오피스 뷰어(무료)로 열 수 있어요.', 'A Hancom Show presentation. Use Hancom Office Viewer (free).'],
  nxl: ['넥셀 표 파일일 수 있어요.', 'Possibly a Nexcel spreadsheet.'],
  gul: ['훈민정음 문서예요. 아주 오래된 형식이라 보내 준 사람에게 PDF로 달라고 하세요.', 'A Hunminjeongeum document (very old). Ask for a PDF.'],
  xps: ['XPS 문서예요. 윈도의 「XPS 뷰어」로 열 수 있어요.', 'An XPS document. Use Windows XPS Viewer.'],
  oxps: ['XPS 문서예요. 윈도의 「XPS 뷰어」로 열 수 있어요.', 'An XPS document.'],
  djvu: ['DjVu 스캔 문서예요. 무료 「SumatraPDF」로 열 수 있어요.', 'A DjVu scan. Use free SumatraPDF.'],
  mobi: ['킨들 전자책이에요. 무료 「Calibre」로 열 수 있어요.', 'A Kindle e-book. Use free Calibre.'],
  azw3: ['킨들 전자책이에요. 무료 「Calibre」로 열 수 있어요.', 'A Kindle e-book. Use free Calibre.'],
  dat: ['.dat 는 「아무 데이터」라는 뜻이라 종류가 정해져 있지 않아요. 메일 첨부 winmail.dat 라면 보낸 사람 아웃룩 설정 문제예요.', '.dat is generic data. If it is winmail.dat, it comes from an Outlook setting.'],
  none: ['이 형식은 이 도구에서 지원하지 않아요.', 'This format is not supported by this tool.'],
};
async function renderUnknown(ctx, k) {
  const { h, L } = ctx;
  const u = new Uint8Array(await ctx.file.slice(0, 256).arrayBuffer());
  const hint = KNOWN[k.hint] || KNOWN[k.ext];
  ctx.out.append(h('div', { class: 'errbox info' },
    h('b', {}, hint ? L(`이 파일은 ${k.label} 형식으로 보여요.`, `This looks like a ${k.label} file.`) : L('어떤 형식인지 알아보지 못했어요.', 'Could not recognize this format.')),
    h('p', {}, hint ? L(hint[0], hint[1]) : L('확장자가 바뀌었거나 특정 프로그램 전용 파일일 수 있어요. 보내 준 사람에게 어떤 프로그램으로 만들었는지 물어보거나, PDF로 다시 달라고 하는 게 가장 빨라요.', 'The extension may be wrong or it is a program-specific file. Ask the sender which program made it, or ask for a PDF.'))));
  ctx.out.append(ctx.info([[L('파일 이름', 'Name'), ctx.file.name], [L('크기', 'Size'), fmtSize(ctx.file.size)], [L('앞부분 표식', 'Signature'), [...u.slice(0, 8)].map((b) => b.toString(16).padStart(2, '0')).join(' ')]]));
  const hex = [];
  for (let i = 0; i < u.length; i += 16) hex.push(i.toString(16).padStart(4, '0') + '  ' + [...u.slice(i, i + 16)].map((b) => b.toString(16).padStart(2, '0')).join(' ').padEnd(48) + '  ' + [...u.slice(i, i + 16)].map((b) => (b > 31 && b < 127 ? String.fromCharCode(b) : '.')).join(''));
  ctx.out.append(h('details', { class: 'hex' }, h('summary', {}, L('파일 앞부분 보기 (전문가용)', 'Show first bytes (advanced)')), h('pre', {}, hex.join('\n'))));
}
