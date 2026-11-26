// 파워포인트(PPTX)·오픈오피스 발표(ODP) 간이 그리기. 글상자·그림·표·도형 색 위주.
// 슬라이드 하나 = SVG(foreignObject) 하나 → 화면 폭에 맞춰 저절로 줄고 늘어난다.
import { pagedView, mimeOf } from './handlers.js?v=1';

const NS_A = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const NS_P = 'http://schemas.openxmlformats.org/presentationml/2006/main';
const NS_R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const EMU = 9525; // 1px = 9525 EMU
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const xml = (s) => new DOMParser().parseFromString(s, 'application/xml');
const kids = (el, ns, name) => (el ? [...el.children].filter((c) => c.localName === name && (!ns || c.namespaceURI === ns)) : []);
const kid = (el, ns, name) => kids(el, ns, name)[0] || null;
const desc = (el, name) => (el ? el.getElementsByTagNameNS('*', name)[0] || null : null);
const resolve = (from, target) => { const b = from.split('/'); b.pop(); for (const p of target.split('/')) { if (p === '..') b.pop(); else if (p !== '.') b.push(p); } return b.join('/'); };

async function readRels(zip, path) {
  const rp = path.replace(/([^/]+)$/, '_rels/$1.rels');
  const f = zip.file(rp);
  const map = {};
  if (!f) return map;
  for (const r of xml(await f.async('string')).getElementsByTagName('Relationship')) {
    map[r.getAttribute('Id')] = { target: r.getAttribute('TargetMode') === 'External' ? null : resolve(path, r.getAttribute('Target')), type: r.getAttribute('Type') };
  }
  return map;
}

function colorMods(hex, el) {
  let [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.substr(i, 2), 16));
  for (const m of el.children) {
    const v = +m.getAttribute('val') / 100000;
    if (m.localName === 'lumMod') { r *= v; g *= v; b *= v; }
    else if (m.localName === 'lumOff') { r += 255 * v; g += 255 * v; b += 255 * v; }
    else if (m.localName === 'tint') { r = r + (255 - r) * (1 - v); g = g + (255 - g) * (1 - v); b = b + (255 - b) * (1 - v); }
    else if (m.localName === 'shade') { r *= v; g *= v; b *= v; }
  }
  const alpha = kid(el, NS_A, 'alpha');
  const c = (x) => Math.max(0, Math.min(255, Math.round(x)));
  return alpha ? `rgba(${c(r)},${c(g)},${c(b)},${+alpha.getAttribute('val') / 100000})` : `rgb(${c(r)},${c(g)},${c(b)})`;
}
function colorOf(fill, theme) {
  if (!fill) return null;
  const s = kid(fill, NS_A, 'srgbClr');
  if (s) return colorMods(s.getAttribute('val'), s);
  const sc = kid(fill, NS_A, 'schemeClr');
  if (sc) {
    const map = { bg1: 'lt1', tx1: 'dk1', bg2: 'lt2', tx2: 'dk2' };
    const v = sc.getAttribute('val');
    const hex = theme[map[v] || v] || '000000';
    return colorMods(hex, sc);
  }
  const sys = kid(fill, NS_A, 'sysClr');
  if (sys) return colorMods(sys.getAttribute('lastClr') || '000000', sys);
  const p = kid(fill, NS_A, 'prstClr');
  if (p) return p.getAttribute('val');
  return null;
}

export async function renderPptx(ctx, zip) {
  const pres = xml(await zip.file('ppt/presentation.xml').async('string'));
  const sz = desc(pres, 'sldSz');
  const W = Math.round(+(sz?.getAttribute('cx') || 9144000) / EMU), H = Math.round(+(sz?.getAttribute('cy') || 6858000) / EMU);
  const prels = await readRels(zip, 'ppt/presentation.xml');
  const slides = [...pres.getElementsByTagNameNS(NS_P, 'sldId')].map((s) => prels[s.getAttributeNS(NS_R, 'id')]?.target).filter(Boolean);
  if (!slides.length) throw Object.assign(new Error('no slides'), { userMessage: ctx.L('슬라이드가 없어요.', 'No slides.') });
  // 테마 색
  const theme = {};
  const themeRel = Object.values(prels).find((r) => /theme$/.test(r.type));
  if (themeRel && zip.file(themeRel.target)) {
    const t = xml(await zip.file(themeRel.target).async('string'));
    const cs = desc(t, 'clrScheme');
    if (cs) for (const c of cs.children) { const v = c.firstElementChild; theme[c.localName] = v?.getAttribute('val') || v?.getAttribute('lastClr') || '000000'; }
  }
  const media = {};
  const mediaUrl = async (path) => {
    if (!path) return '';
    if (media[path]) return media[path];
    const f = zip.file(path); if (!f) return '';
    return (media[path] = URL.createObjectURL(new Blob([await f.async('uint8array')], { type: mimeOf(path) })));
  };
  const parts = {};
  const part = async (path) => (parts[path] ||= (async () => ({ path, doc: xml(await zip.file(path).async('string')), rels: await readRels(zip, path) }))());

  pagedView(ctx, slides.map(() => ({ w: W, h: H })), async (i, el, single) => {
    const s = await part(slides[i]);
    const layoutP = Object.values(s.rels).find((r) => /slideLayout$/.test(r.type));
    const layout = layoutP ? await part(layoutP.target) : null;
    const masterP = layout && Object.values(layout.rels).find((r) => /slideMaster$/.test(r.type));
    const master = masterP ? await part(masterP.target) : null;
    const chain = [s, layout, master].filter(Boolean);
    // 배경
    let bg = '#fff', bgImg = '';
    for (const p of chain) {
      const bgPr = desc(p.doc, 'bgPr');
      if (bgPr) {
        const sf = kid(bgPr, NS_A, 'solidFill'); if (sf) { bg = colorOf(sf, theme) || bg; break; }
        const bf = kid(bgPr, NS_A, 'blipFill'); if (bf) { const id = desc(bf, 'blip')?.getAttributeNS(NS_R, 'embed'); bgImg = await mediaUrl(p.rels[id]?.target); break; }
        const gf = kid(bgPr, NS_A, 'gradFill'); if (gf) { const st = [...gf.getElementsByTagNameNS(NS_A, 'gs')].map((g) => colorOf(g, theme)).filter(Boolean); if (st.length) { bg = `linear-gradient(${st.join(',')})`; break; } }
      }
      const bgRef = desc(p.doc, 'bgRef'); if (bgRef) { bg = colorOf(bgRef, theme) || bg; break; }
    }
    const findPh = (ph) => {
      if (!ph) return null;
      const type = ph.getAttribute('type') || 'body', idx = ph.getAttribute('idx');
      for (const p of [layout, master]) {
        if (!p) continue;
        for (const sp of p.doc.getElementsByTagNameNS(NS_P, 'sp')) {
          const q = desc(sp, 'ph'); if (!q) continue;
          if ((idx != null && q.getAttribute('idx') === idx) || ((q.getAttribute('type') || 'body') === type && (type !== 'body' || idx == null))) {
            const x = desc(kid(sp, NS_P, 'spPr'), 'xfrm'); if (x) return { sp, xfrm: x };
          }
        }
      }
      return null;
    };
    const html = [];
    const showMaster = s.doc.documentElement.getAttribute('showMasterSp') !== '0';
    if (showMaster && master) html.push(await tree(desc(master.doc, 'spTree'), master, { skipPh: true }));
    if (showMaster && layout) html.push(await tree(desc(layout.doc, 'spTree'), layout, { skipPh: true }));
    html.push(await tree(desc(s.doc, 'spTree'), s, {}));

    async function tree(root, p, opt, tf = (x) => x) {
      if (!root) return '';
      let out = '';
      for (const c of root.children) {
        const n = c.localName;
        if (n === 'grpSp') {
          const x = desc(kid(c, NS_P, 'grpSpPr'), 'xfrm');
          let t2 = tf;
          if (x) {
            const off = kid(x, NS_A, 'off'), ext = kid(x, NS_A, 'ext'), co = kid(x, NS_A, 'chOff'), ce = kid(x, NS_A, 'chExt');
            if (off && ext && co && ce) {
              const sx = +ext.getAttribute('cx') / (+ce.getAttribute('cx') || 1), sy = +ext.getAttribute('cy') / (+ce.getAttribute('cy') || 1);
              t2 = (b) => tf({ x: +off.getAttribute('x') + (b.x - +co.getAttribute('x')) * sx, y: +off.getAttribute('y') + (b.y - +co.getAttribute('y')) * sy, w: b.w * sx, h: b.h * sy, rot: b.rot });
            }
          }
          out += await tree(c, p, opt, t2);
          continue;
        }
        if (!/^(sp|pic|graphicFrame|cxnSp)$/.test(n)) continue;
        const ph = desc(c, 'ph');
        if (opt.skipPh && ph) continue;
        const spPr = kid(c, NS_P, 'spPr');
        let xf = n === 'graphicFrame' ? kid(c, NS_P, 'xfrm') : desc(spPr, 'xfrm');
        let inherited = null;
        if (!xf && ph) { inherited = findPh(ph); xf = inherited?.xfrm; }
        if (!xf) continue;
        const off = kid(xf, NS_A, 'off'), ext = kid(xf, NS_A, 'ext');
        if (!off || !ext) continue;
        const b = tf({ x: +off.getAttribute('x'), y: +off.getAttribute('y'), w: +ext.getAttribute('cx'), h: +ext.getAttribute('cy'), rot: +(xf.getAttribute('rot') || 0) / 60000 });
        const pos = `left:${b.x / EMU}px;top:${b.y / EMU}px;width:${b.w / EMU}px;height:${b.h / EMU}px;${b.rot ? `transform:rotate(${b.rot}deg);` : ''}`;
        if (n === 'pic') {
          const id = desc(c, 'blip')?.getAttributeNS(NS_R, 'embed');
          const u = await mediaUrl(p.rels[id]?.target);
          if (u) out += `<img src="${u}" style="position:absolute;${pos}object-fit:fill">`;
          continue;
        }
        if (n === 'cxnSp') {
          const ln = kid(spPr, NS_A, 'ln'); const col = colorOf(kid(ln, NS_A, 'solidFill'), theme) || '#888';
          const wpx = Math.max(1, +(ln?.getAttribute('w') || 12700) / EMU);
          const fh = xf.getAttribute('flipH') === '1', fv = xf.getAttribute('flipV') === '1';
          out += `<svg style="position:absolute;${pos}overflow:visible" viewBox="0 0 ${Math.max(1, b.w / EMU)} ${Math.max(1, b.h / EMU)}" preserveAspectRatio="none"><line x1="${fh ? b.w / EMU : 0}" y1="${fv ? b.h / EMU : 0}" x2="${fh ? 0 : b.w / EMU}" y2="${fv ? 0 : b.h / EMU}" stroke="${col}" stroke-width="${wpx}"/></svg>`;
          continue;
        }
        if (n === 'graphicFrame') {
          const tbl = desc(c, 'tbl');
          if (tbl) {
            const cols = [...tbl.getElementsByTagNameNS(NS_A, 'gridCol')].map((g) => +g.getAttribute('w') / EMU);
            let t = `<table style="position:absolute;${pos}height:auto;border-collapse:collapse;table-layout:fixed;font-size:14px"><colgroup>${cols.map((w) => `<col style="width:${w}px">`).join('')}</colgroup>`;
            for (const tr of kids(tbl, NS_A, 'tr')) {
              t += `<tr style="height:${+tr.getAttribute('h') / EMU}px">`;
              for (const tc of kids(tr, NS_A, 'tc')) {
                if (tc.getAttribute('hMerge') === '1' || tc.getAttribute('vMerge') === '1') continue;
                const gs = tc.getAttribute('gridSpan'), rs = tc.getAttribute('rowSpan');
                const fill = colorOf(kid(kid(tc, NS_A, 'tcPr'), NS_A, 'solidFill'), theme);
                t += `<td${gs ? ` colspan="${gs}"` : ''}${rs ? ` rowspan="${rs}"` : ''} style="border:1px solid #bbb;padding:4px 6px;vertical-align:top;${fill ? `background:${fill};` : ''}">${paras(kid(tc, NS_A, 'txBody'), 14, false)}</td>`;
              }
              t += '</tr>';
            }
            out += t + '</table>';
          } else {
            out += `<div style="position:absolute;${pos}border:1px dashed #bbb;display:flex;align-items:center;justify-content:center;color:#999;font-size:14px">${desc(c, 'chart') ? ctx.L('차트', 'Chart') : ctx.L('개체', 'Object')}</div>`;
          }
          continue;
        }
        // 도형 + 글
        const geom = desc(spPr, 'prstGeom')?.getAttribute('prst');
        let fill = colorOf(kid(spPr, NS_A, 'solidFill'), theme);
        const blipFill = kid(spPr, NS_A, 'blipFill');
        let bgimg = '';
        if (blipFill) { const id = desc(blipFill, 'blip')?.getAttributeNS(NS_R, 'embed'); const u = await mediaUrl(p.rels[id]?.target); if (u) bgimg = `background:url(${u}) center/100% 100%;`; }
        if (!fill && !kid(spPr, NS_A, 'noFill')) { const st = desc(c, 'style'); const fr = st && kid(st, NS_A, 'fillRef'); if (fr && +fr.getAttribute('idx') > 0 && geom && !ph) fill = colorOf(fr, theme); }
        const ln = kid(spPr, NS_A, 'ln');
        let border = '';
        if (ln && !kid(ln, NS_A, 'noFill')) { const lc = colorOf(kid(ln, NS_A, 'solidFill'), theme); if (lc) border = `border:${Math.max(1, +(ln.getAttribute('w') || 12700) / EMU)}px solid ${lc};`; }
        else if (!ln && geom && !ph) { const st = desc(c, 'style'); const lr = st && kid(st, NS_A, 'lnRef'); if (lr && +lr.getAttribute('idx') > 0) { const lc = colorOf(lr, theme); if (lc) border = `border:1px solid ${lc};`; } }
        const radius = geom === 'ellipse' ? 'border-radius:50%;' : geom === 'roundRect' ? 'border-radius:12px;' : '';
        const body = kid(c, NS_P, 'txBody');
        const bodyPr = kid(body, NS_A, 'bodyPr');
        const anchor = bodyPr?.getAttribute('anchor') || (ph && /title|ctrTitle/.test(ph.getAttribute('type') || '') ? 'ctr' : 't');
        const phType = ph ? (ph.getAttribute('type') || 'body') : '';
        const defSz = /title|ctrTitle/.test(phType) ? (phType === 'ctrTitle' ? 44 : 36) : phType === 'subTitle' ? 24 : phType === 'body' || phType === 'obj' ? 22 : 18;
        const bullets = (phType === 'body' || phType === 'obj') && !/subTitle/.test(phType);
        const ins = (a, d) => +(bodyPr?.getAttribute(a) ?? d) / EMU;
        const txt = paras(body, defSz, bullets);
        const vert = bodyPr?.getAttribute('vert');
        out += `<div style="position:absolute;${pos}${fill ? `background:${fill};` : ''}${bgimg}${border}${radius}box-sizing:border-box;display:flex;flex-direction:column;justify-content:${anchor === 'ctr' ? 'center' : anchor === 'b' ? 'flex-end' : 'flex-start'};padding:${ins('tIns', 45720)}px ${ins('rIns', 91440)}px ${ins('bIns', 45720)}px ${ins('lIns', 91440)}px;overflow:visible;${vert && vert !== 'horz' ? 'writing-mode:vertical-rl;' : ''}${/title|ctrTitle/.test(phType) && !body?.textContent.trim() ? 'display:none;' : ''}">${txt}</div>`;
      }
      return out;
    }
    function paras(body, defSz, bullets) {
      if (!body) return '';
      let out = '';
      for (const p of kids(body, NS_A, 'p')) {
        const pPr = kid(p, NS_A, 'pPr');
        const algn = { ctr: 'center', r: 'right', just: 'justify', dist: 'justify' }[pPr?.getAttribute('algn')] || 'left';
        const lvl = +(pPr?.getAttribute('lvl') || 0);
        let line = '';
        let firstSz = null;
        for (const r of p.children) {
          if (r.localName === 'br') { line += '<br>'; continue; }
          if (r.localName !== 'r' && r.localName !== 'fld') continue;
          const rPr = kid(r, NS_A, 'rPr');
          const sz = rPr?.getAttribute('sz') ? +rPr.getAttribute('sz') / 100 : defSz;
          if (firstSz == null) firstSz = sz;
          const col = colorOf(kid(rPr, NS_A, 'solidFill'), theme);
          const st = `font-size:${sz * 96 / 72}px;${rPr?.getAttribute('b') === '1' ? 'font-weight:700;' : ''}${rPr?.getAttribute('i') === '1' ? 'font-style:italic;' : ''}${rPr?.getAttribute('u') && rPr.getAttribute('u') !== 'none' ? 'text-decoration:underline;' : ''}${col ? `color:${col};` : ''}`;
          line += `<span style="${st}">${esc(kid(r, NS_A, 't')?.textContent || '')}</span>`;
        }
        const endSz = kid(p, NS_A, 'endParaRPr')?.getAttribute('sz');
        const fs = (firstSz ?? (endSz ? +endSz / 100 : defSz)) * 96 / 72;
        const buNone = pPr && kid(pPr, NS_A, 'buNone');
        const buChar = pPr && kid(pPr, NS_A, 'buChar');
        const bullet = line && !buNone && (buChar || bullets) ? `<span style="display:inline-block;width:1em">${esc(buChar?.getAttribute('char') || '•')}</span>` : '';
        out += `<p style="margin:0;text-align:${algn};font-size:${fs}px;line-height:1.2;padding-left:${lvl * 1.2}em;white-space:pre-wrap;word-break:keep-all;overflow-wrap:anywhere">${bullet}${line || '&#8203;'}</p>`;
      }
      return out;
    }
    const bgCss = bgImg ? `background:url(${bgImg}) center/cover` : `background:${bg}`;
    el.innerHTML = slideSvg(W, H, single, `<div xmlns="http://www.w3.org/1999/xhtml" style="position:relative;width:${W}px;height:${H}px;overflow:hidden;${bgCss};font-family:-apple-system,'Apple SD Gothic Neo','Malgun Gothic','Noto Sans KR',sans-serif;color:#${theme.dk1 || '000'}">${html.join('')}</div>`);
  }, ['장', 'slides']);
  ctx.note(ctx.L('파워포인트는 글·그림·표·도형 위주로 간단히 그려요. 애니메이션·차트·특수 글꼴은 다르게 보일 수 있어요.', 'PowerPoint is drawn simply (text, images, tables, shapes). Animations, charts and special fonts may look different.'), 'small');
}

function slideSvg(W, H, single, inner) {
  const vh = single ? H / 2 : H;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${vh}" style="display:block;width:100%;height:100%"><foreignObject x="0" y="0" width="${W}" height="${H}">${inner}</foreignObject></svg>`;
}

// ── ODP ──
const toPx = (v) => { if (!v) return 0; const m = String(v).match(/^(-?[\d.]+)(cm|mm|in|pt|px)?$/); if (!m) return 0; const n = +m[1]; return { cm: n * 96 / 2.54, mm: n * 96 / 25.4, in: n * 96, pt: n * 96 / 72, px: n }[m[2] || 'px']; };
export async function renderOdp(ctx, zip) {
  const content = xml(await zip.file('content.xml').async('string'));
  const styles = zip.file('styles.xml') ? xml(await zip.file('styles.xml').async('string')) : null;
  const pl = styles && styles.getElementsByTagNameNS('*', 'page-layout-properties')[0];
  const W = Math.round(toPx(pl?.getAttribute('fo:page-width')) || 1058), H = Math.round(toPx(pl?.getAttribute('fo:page-height')) || 595);
  const pages = [...content.getElementsByTagNameNS('*', 'page')].filter((p) => p.namespaceURI.includes('drawing'));
  if (!pages.length) throw Object.assign(new Error('no pages'), { userMessage: ctx.L('슬라이드가 없어요.', 'No slides.') });
  const media = {};
  const mediaUrl = async (href) => { if (media[href]) return media[href]; const f = zip.file(href.replace(/^\.\//, '')); if (!f) return ''; return (media[href] = URL.createObjectURL(new Blob([await f.async('uint8array')], { type: mimeOf(href) }))); };
  const text = (el) => [...el.getElementsByTagNameNS('*', 'p'), ...el.getElementsByTagNameNS('*', 'h')].map((p) => `<p style="margin:0 0 .2em;white-space:pre-wrap">${esc(p.textContent)}</p>`).join('');
  pagedView(ctx, pages.map(() => ({ w: W, h: H })), async (i, el, single) => {
    let out = '';
    for (const f of pages[i].children) {
      const pos = `left:${toPx(f.getAttribute('svg:x'))}px;top:${toPx(f.getAttribute('svg:y'))}px;width:${toPx(f.getAttribute('svg:width'))}px;height:${toPx(f.getAttribute('svg:height'))}px;`;
      if (f.localName === 'frame') {
        const img = f.getElementsByTagNameNS('*', 'image')[0];
        const tb = f.getElementsByTagNameNS('*', 'text-box')[0];
        if (img && img.getAttribute('xlink:href')) { const u = await mediaUrl(img.getAttribute('xlink:href')); if (u) out += `<img src="${u}" style="position:absolute;${pos}">`; }
        else if (tb) {
          const cls = f.getAttribute('presentation:class') || '';
          out += `<div style="position:absolute;${pos}font-size:${cls === 'title' ? 40 : 24}px;${cls === 'title' ? 'display:flex;flex-direction:column;justify-content:center;font-weight:600;' : ''}">${text(tb)}</div>`;
        } else if (f.getElementsByTagNameNS('*', 'table')[0]) {
          out += `<div style="position:absolute;${pos}font-size:16px">${text(f)}</div>`;
        }
      } else if (/^(custom-shape|rect|ellipse)$/.test(f.localName)) {
        out += `<div style="position:absolute;${pos}border:1px solid #999;${f.localName === 'ellipse' ? 'border-radius:50%;' : ''}display:flex;flex-direction:column;justify-content:center;text-align:center;font-size:20px">${text(f)}</div>`;
      }
    }
    el.innerHTML = slideSvg(W, H, single, `<div xmlns="http://www.w3.org/1999/xhtml" style="position:relative;width:${W}px;height:${H}px;overflow:hidden;background:#fff;font-family:-apple-system,'Apple SD Gothic Neo','Malgun Gothic','Noto Sans KR',sans-serif">${out}</div>`);
  }, ['장', 'slides']);
  ctx.note(ctx.L('ODP 발표 파일은 글·그림 위주로 간단히 그려요.', 'ODP is drawn simply (text and images).'), 'small');
}
