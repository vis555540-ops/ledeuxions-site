// HEIC(아이폰 사진) → 캔버스. 기기에 있는 HEVC 해독기(WebCodecs VideoDecoder)를 빌려 쓴다.
// 라이브러리 없음. HEIF 상자 구조만 직접 읽는다. 크롬·엣지(윈도·맥·안드로이드 대부분)에서 된다.

function boxes(u, start, end) {
  const out = [];
  const dv = new DataView(u.buffer, u.byteOffset, u.byteLength);
  let p = start;
  while (p + 8 <= end) {
    let size = dv.getUint32(p);
    const type = String.fromCharCode(u[p + 4], u[p + 5], u[p + 6], u[p + 7]);
    let hdr = 8;
    if (size === 1) { size = Number(dv.getBigUint64(p + 8)); hdr = 16; }
    else if (size === 0) size = end - p;
    if (size < hdr || p + size > end) break;
    out.push({ type, start: p, data: p + hdr, end: p + size });
    p += size;
  }
  return out;
}

function parseMeta(u) {
  const dv = new DataView(u.buffer, u.byteOffset, u.byteLength);
  const top = boxes(u, 0, u.length);
  const meta = top.find((b) => b.type === 'meta');
  if (!meta) throw new Error('no meta');
  const mk = boxes(u, meta.data + 4, meta.end);
  const get = (t) => mk.find((b) => b.type === t);
  const res = { primary: 1, items: {}, loc: {}, props: [], assoc: {}, refs: {}, idat: null };
  const pitm = get('pitm');
  if (pitm) res.primary = u[pitm.data] === 0 ? dv.getUint16(pitm.data + 4) : dv.getUint32(pitm.data + 4);
  const iinf = get('iinf');
  if (iinf) {
    const v = u[iinf.data];
    const start = iinf.data + 4 + (v === 0 ? 2 : 4);
    for (const b of boxes(u, start, iinf.end)) {
      if (b.type !== 'infe') continue;
      const iv = u[b.data];
      let p = b.data + 4;
      const id = iv >= 3 ? dv.getUint32(p) : dv.getUint16(p); p += iv >= 3 ? 4 : 2;
      p += 2;
      const type = iv >= 2 ? String.fromCharCode(u[p], u[p + 1], u[p + 2], u[p + 3]) : '';
      res.items[id] = type;
    }
  }
  const iloc = get('iloc');
  if (iloc) {
    const v = u[iloc.data];
    let p = iloc.data + 4;
    const a = u[p], b = u[p + 1]; p += 2;
    const os = a >> 4, ls = a & 15, bs = b >> 4, is = v === 1 || v === 2 ? b & 15 : 0;
    const rd = (n) => { let x = 0; for (let i = 0; i < n; i++) x = x * 256 + u[p + i]; p += n; return x; };
    const count = v < 2 ? rd(2) : rd(4);
    for (let i = 0; i < count; i++) {
      const id = v < 2 ? rd(2) : rd(4);
      const method = v === 1 || v === 2 ? rd(2) & 15 : 0;
      rd(2);
      const baseOff = rd(bs);
      const n = rd(2);
      const ext = [];
      for (let j = 0; j < n; j++) { if (is) rd(is); const off = rd(os); const len = rd(ls); ext.push([baseOff + off, len]); }
      res.loc[id] = { method, ext };
    }
  }
  const idat = get('idat');
  if (idat) res.idat = [idat.data, idat.end];
  const iref = get('iref');
  if (iref) {
    const v = u[iref.data];
    for (const b of boxes(u, iref.data + 4, iref.end)) {
      let p = b.data;
      const rd = () => { const x = v === 0 ? dv.getUint16(p) : dv.getUint32(p); p += v === 0 ? 2 : 4; return x; };
      const from = rd();
      const n = dv.getUint16(p); p += 2;
      const to = []; for (let i = 0; i < n; i++) to.push(rd());
      (res.refs[b.type] ||= {})[from] = to;
    }
  }
  const iprp = get('iprp');
  if (iprp) {
    const ik = boxes(u, iprp.data, iprp.end);
    const ipco = ik.find((b) => b.type === 'ipco');
    if (ipco) res.props = boxes(u, ipco.data, ipco.end);
    for (const ipma of ik.filter((b) => b.type === 'ipma')) {
      const v = u[ipma.data], flags = u[ipma.data + 3];
      let p = ipma.data + 4;
      const n = dv.getUint32(p); p += 4;
      for (let i = 0; i < n; i++) {
        const id = v < 1 ? dv.getUint16(p) : dv.getUint32(p); p += v < 1 ? 2 : 4;
        const c = u[p++];
        const list = res.assoc[id] ||= [];
        for (let j = 0; j < c; j++) {
          let idx;
          if (flags & 1) { idx = dv.getUint16(p) & 0x7fff; p += 2; } else { idx = u[p] & 0x7f; p += 1; }
          list.push(idx);
        }
      }
    }
  }
  return res;
}

function itemData(u, m, id) {
  const l = m.loc[id];
  if (!l) throw new Error('no loc ' + id);
  const parts = l.ext.map(([off, len]) => {
    const b = l.method === 1 && m.idat ? m.idat[0] : 0;
    return u.subarray(b + off, b + off + (len || u.length - off));
  });
  if (parts.length === 1) return parts[0];
  const t = new Uint8Array(parts.reduce((a, x) => a + x.length, 0));
  let o = 0; for (const x of parts) { t.set(x, o); o += x.length; }
  return t;
}
const prop = (u, m, id, type) => (m.assoc[id] || []).map((i) => m.props[i - 1]).find((b) => b && b.type === type);

function codecString(hv) {
  // hvcC → 'hvc1.P.C.Lxx.Bx'
  const b1 = hv[1];
  const space = b1 >> 6, tier = (b1 >> 5) & 1, prof = b1 & 31;
  let compat = (hv[2] << 24 | hv[3] << 16 | hv[4] << 8 | hv[5]) >>> 0;
  let rev = 0; for (let i = 0; i < 32; i++) { rev = (rev << 1) | (compat & 1); compat >>>= 1; }
  const level = hv[12];
  const cons = [...hv.subarray(6, 12)];
  while (cons.length && cons[cons.length - 1] === 0) cons.pop();
  return `hvc1.${['', 'A', 'B', 'C'][space]}${prof}.${(rev >>> 0).toString(16)}.${tier ? 'H' : 'L'}${level}${cons.length ? '.' + cons.map((x) => x.toString(16)).join('.') : '.B0'}`;
}

export async function decodeHeic(u) {
  if (typeof VideoDecoder === 'undefined') throw new Error('no webcodecs');
  const m = parseMeta(u);
  const dv = new DataView(u.buffer, u.byteOffset, u.byteLength);
  const pid = m.primary;
  const ptype = m.items[pid];
  let tiles, outW, outH, cols = 1, rows = 1;
  if (ptype === 'grid') {
    const g = itemData(u, m, pid);
    const big = g[1] & 1;
    rows = g[2] + 1; cols = g[3] + 1;
    const gd = new DataView(g.buffer, g.byteOffset, g.byteLength);
    outW = big ? gd.getUint32(4) : gd.getUint16(4);
    outH = big ? gd.getUint32(8) : gd.getUint16(big ? 8 : 6);
    tiles = (m.refs.dimg || {})[pid] || [];
  } else if (ptype === 'hvc1') {
    tiles = [pid];
  } else throw new Error('unsupported item ' + ptype);
  if (!tiles.length) throw new Error('no tiles');
  const hvcBox = prop(u, m, tiles[0], 'hvcC');
  const ispe = prop(u, m, tiles[0], 'ispe');
  if (!hvcBox) throw new Error('no hvcC');
  const hv = u.slice(hvcBox.data, hvcBox.end);
  const tw = ispe ? dv.getUint32(ispe.data + 4) : 0, th = ispe ? dv.getUint32(ispe.data + 8) : 0;
  if (ptype !== 'grid') { outW = tw; outH = th; }
  const config = { codec: codecString(hv), description: hv, codedWidth: tw || undefined, codedHeight: th || undefined, optimizeForLatency: true };
  const sup = await VideoDecoder.isConfigSupported(config).catch(() => ({ supported: false }));
  if (!sup.supported) throw new Error('hevc not supported: ' + config.codec);

  const canvas = document.createElement('canvas');
  canvas.width = outW; canvas.height = outH;
  const g = canvas.getContext('2d');
  let n = 0;
  const done = new Promise((resolve, reject) => {
    const dec = new VideoDecoder({
      output: (frame) => {
        const i = frame.timestamp;
        const x = (i % cols) * (frame.displayWidth || tw), y = Math.floor(i / cols) * (frame.displayHeight || th);
        g.drawImage(frame, x, y);
        frame.close();
        if (++n === tiles.length) { dec.close(); resolve(); }
      },
      error: (e) => reject(e),
    });
    dec.configure(config);
    tiles.forEach((id, i) => dec.decode(new EncodedVideoChunk({ type: 'key', timestamp: i, data: itemData(u, m, id) })));
    dec.flush().catch(reject);
  });
  await Promise.race([done, new Promise((_, rj) => setTimeout(() => rj(new Error('timeout')), 20000))]);

  // 회전·뒤집기 (irot / imir) — 아이폰 세로 사진
  const irot = prop(u, m, pid, 'irot');
  const imir = prop(u, m, pid, 'imir');
  const rot = irot ? (u[irot.data] & 3) : 0;
  if (!rot && !imir) return canvas;
  const c2 = document.createElement('canvas');
  const swap = rot % 2 === 1;
  c2.width = swap ? outH : outW; c2.height = swap ? outW : outH;
  const g2 = c2.getContext('2d');
  g2.translate(c2.width / 2, c2.height / 2);
  g2.rotate(-rot * Math.PI / 2);   // irot 은 반시계 방향
  if (imir) { if (u[imir.data] & 1) g2.scale(-1, 1); else g2.scale(1, -1); }
  g2.drawImage(canvas, -outW / 2, -outH / 2);
  return c2;
}
