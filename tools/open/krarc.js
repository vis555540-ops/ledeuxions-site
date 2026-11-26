// 알집 ALZ · EGG — 한국에서만 쓰는 압축 형식. 공개된 구조대로 직접 읽는다.
// 목록은 언제나 보여주고, 「저장(무압축)」·「Deflate」로 묶인 파일은 꺼내서 연다.
// 저장·Deflate·Bzip2(EGG) 는 꺼내고, LZMA·AZO·암호·분할·솔리드 압축은 목록만 보여주고 반디집을 안내한다.

const EOFARC = 0x08e28222;
const M = { FILE: 0x0a8590e3, BLOCK: 0x02b50c13, ENC: 0x08d1470f, WIN: 0x2c86950b, POSIX: 0x1ee922e5, NAME: 0x0a8591ac, COMMENT: 0x04c63672, SPLIT: 0x24f5a262, SOLID: 0x24e5a060, DUMMY: 0x07463307 };
const KNOWN = new Set([EOFARC, ...Object.values(M)]);
const ALG = ['저장', 'Deflate', 'Bzip2', 'AZO', 'LZMA'];

function dec(bytes, cp) {
  try { return new TextDecoder(cp, { fatal: cp === 'utf-8' }).decode(bytes); } catch { return new TextDecoder('euc-kr').decode(bytes); }
}
let bz = null;
async function bunzip(data) {
  bz ||= import(new URL('./lib/bzip2.js?v=1', import.meta.url).href);
  return (await bz).bunzip(data);
}
async function inflateRaw(data) {
  const s = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}

export function parseEgg(u) {
  const dv = new DataView(u.buffer, u.byteOffset, u.byteLength);
  const r32 = (p) => dv.getUint32(p, true);
  let p = 14;
  const arc = { solid: false, split: false, files: [], comment: '' };
  const readExtra = (file) => {
    const magic = r32(p);
    const flag = u[p + 4];
    const big = flag & 1;
    const size = big ? r32(p + 5) : dv.getUint16(p + 5, true);
    let q = p + 5 + (big ? 4 : 2);
    const end0 = q + size;
    if (magic === M.NAME && file) {
      let opt = 0, cp = 'utf-8';
      if (flag & 8) { const loc = dv.getUint16(q, true); cp = loc === 932 ? 'shift_jis' : 'euc-kr'; q += 2; opt += 2; }
      if (flag & 0x10) { q += 4; opt += 4; }
      // 크기가 이름만 뜻하는 경우와 선택 칸까지 뜻하는 경우가 섞여 있다 → 다음 표식으로 확인
      let nameLen = size;
      if (!KNOWN.has(r32(q + nameLen)) && KNOWN.has(r32(q + size - opt))) nameLen = size - opt;
      file.name = dec(u.subarray(q, q + nameLen), cp);
      file.enc = file.enc || !!(flag & 4);
      p = q + nameLen;
      return;
    }
    if (magic === M.ENC && file) file.enc = true;
    if (magic === M.WIN && file) file.dir = !!(u[q + 8] & 0x40);
    if (magic === M.POSIX && file) file.dir = (r32(q) & 0o170000) === 0o040000;
    if (magic === M.SOLID) arc.solid = true;
    if (magic === M.SPLIT) arc.split = true;
    if (magic === M.COMMENT) arc.comment = dec(u.subarray(q, end0), flag & 8 ? 'euc-kr' : 'utf-8');
    p = end0;
  };
  // 머리 뒤 덧붙은 칸들
  while (p + 4 <= u.length && r32(p) !== EOFARC) { if (!KNOWN.has(r32(p))) throw new Error('bad egg'); readExtra(null); }
  p += 4;
  let cur = null;
  while (p + 4 <= u.length) {
    const magic = r32(p);
    if (magic === M.FILE) {
      cur = { id: r32(p + 4), size: Number(dv.getBigUint64(p + 8, true)), name: '', blocks: [], enc: false, dir: false };
      arc.files.push(cur);
      p += 16;
      while (p + 4 <= u.length && r32(p) !== EOFARC) { if (!KNOWN.has(r32(p))) throw new Error('bad egg header'); readExtra(cur); }
      p += 4;
    } else if (magic === M.BLOCK) {
      const b = { alg: u[p + 4], usize: r32(p + 6), csize: r32(p + 10), crc: r32(p + 14) };
      p += 18;
      if (r32(p) === EOFARC) p += 4;
      b.at = p;
      p += b.csize;
      if (cur) cur.blocks.push(b);
    } else if (magic === EOFARC) { p += 4; break; }
    else if (KNOWN.has(magic)) readExtra(cur);
    else break;
  }
  return arc;
}

export function parseAlz(u) {
  const dv = new DataView(u.buffer, u.byteOffset, u.byteLength);
  let p = 8;
  const files = [];
  const rdN = (n) => { let x = 0; for (let i = n - 1; i >= 0; i--) x = x * 256 + u[p + i]; p += n; return x; };
  while (p + 4 <= u.length) {
    const sig = dv.getUint32(p, true);
    if (sig !== 0x015a4c42) break;                       // BLZ\x01 = 파일 하나
    p += 4;
    const nameLen = dv.getUint16(p, true), attr = u[p + 2], desc = u[p + 7];
    p += 9;
    const nb = (desc & 0xf0) >> 4, enc = !!(desc & 1);
    let method = 0, csize = 0, usize = 0;
    if (nb > 0) { method = u[p]; p += 6; csize = rdN(nb); usize = rdN(nb); }
    const name = dec(u.subarray(p, p + nameLen), 'euc-kr'); p += nameLen;
    if (enc) p += 12;
    files.push({ name, dir: !!(attr & 0x10), enc, method, csize, size: usize, at: p });
    p += csize;
  }
  return files;
}

export async function renderKr(ctx, k, { archiveList }) {
  const { L } = ctx;
  const u = new Uint8Array(await ctx.file.arrayBuffer());
  const bandi = L('반디집(무료)으로 풀어 주세요: bandisoft.com', 'Please extract it with Bandizip (free): bandisoft.com');
  if (k.kind === 'alz') {
    let files;
    try { files = parseAlz(u); } catch (e) { console.error(e); files = []; }
    if (!files.length) throw Object.assign(new Error('alz'), { userMessage: L('알집(ALZ) 파일을 읽지 못했어요. 분할 압축(.a00, .a01…)의 일부거나 깨졌을 수 있어요. ', 'Could not read this ALZ file. ') + bandi });
    const unsupported = files.some((f) => !f.dir && (f.enc || (f.method !== 0 && f.method !== 2)));
    const entries = files.map((f) => ({
      path: f.name.replace(/\\/g, '/') + (f.dir ? '/' : ''), dir: f.dir, size: f.size, enc: f.enc,
      get: f.enc || (f.method !== 0 && f.method !== 2) ? null : async () => {
        const d = u.subarray(f.at, f.at + f.csize);
        return f.method === 2 ? inflateRaw(d) : d.slice();
      },
    }));
    return archiveList(ctx, entries, 'ALZ', {
      extra: L('알집', 'ALZip'),
      message: unsupported ? L('일부 파일은 Bzip2 압축이거나 암호가 걸려 여기서는 꺼낼 수 없어요. ', 'Some files use Bzip2 or a password and cannot be extracted here. ') + bandi : null,
      messageKind: 'warn',
    });
  }
  // EGG
  let arc;
  try { arc = parseEgg(u); } catch (e) { console.error(e); arc = null; }
  if (!arc || !arc.files.length) throw Object.assign(new Error('egg'), { userMessage: L('EGG 파일을 읽지 못했어요. ', 'Could not read this EGG file. ') + bandi });
  const okFile = (f) => !arc.solid && !arc.split && !f.enc && f.blocks.every((b) => b.alg <= 2);
  const entries = arc.files.map((f) => ({
    path: f.name.replace(/\\/g, '/') + (f.dir && !/\/$/.test(f.name) ? '/' : ''), dir: f.dir, size: f.size, enc: f.enc,
    get: okFile(f) ? async () => {
      const parts = [];
      for (const b of f.blocks) { const d = u.subarray(b.at, b.at + b.csize); parts.push(b.alg === 1 ? await inflateRaw(d) : b.alg === 2 ? await bunzip(d) : d); }
      const out = new Uint8Array(parts.reduce((a, x) => a + x.length, 0)); let o = 0; for (const x of parts) { out.set(x, o); o += x.length; }
      return out;
    } : null,
  }));
  const algs = [...new Set(arc.files.flatMap((f) => f.blocks.map((b) => ALG[b.alg] || '?')))];
  const why = arc.solid ? L('「통합 압축(솔리드)」으로 묶여 있어 ', 'Solid archive: ')
    : arc.split ? L('여러 개로 나뉜 압축(분할)이라 ', 'Split archive: ')
    : arc.files.some((f) => f.enc) ? L('암호가 걸려 있어 ', 'Password-protected: ')
    : arc.files.some((f) => !okFile(f)) ? L(`${algs.filter((a) => !['저장', 'Deflate', 'Bzip2'].includes(a)).join('·')} 압축은 아직 여기서 못 풀어서 `, 'Unsupported compression: ') : '';
  return archiveList(ctx, entries, 'EGG', {
    extra: algs.join(', '),
    message: why ? why + L('목록만 보여 드려요. ', 'list only. ') + bandi : (arc.comment ? '💬 ' + arc.comment : null),
    messageKind: why ? 'warn' : '',
  });
}
