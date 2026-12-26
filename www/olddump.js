// Dump vecchi che i motori non riconoscono: stessi dati, disposti in modo diverso. Qui si riordinano soltanto.
import { zipDir, unzipOne } from './systems.js';
const M = 1 << 20;
const T = new Int32Array(256).map((_, i) => { for (let k = 0; k < 8; k++) i = i & 1 ? i >>> 1 ^ 0xEDB88320 : i >>> 1; return i; });
const crc32 = u => { let c = -1; for (let i = 0; i < u.length; i++) c = T[(c ^ u[i]) & 255] ^ c >>> 8; return ~c >>> 0; };
const pausa = () => new Promise(r => setTimeout(r));
async function zip(entries, step) {
  const parts = [], dir = []; let at = 0; const enc = new TextEncoder();
  for (const [name, make] of entries) {
    await pausa(); const u = make(), crc = crc32(u), n = enc.encode(name);
    const d = new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
    const h = new Uint8Array(46 + n.length), v = new DataView(h.buffer);
    v.setUint32(0, 0x02014b50, true); v.setUint16(4, 20, true); v.setUint16(6, 20, true); v.setUint16(10, 8, true); v.setUint32(16, crc, true); v.setUint32(20, d.length, true); v.setUint32(24, u.length, true); v.setUint16(28, n.length, true); v.setUint32(42, at, true); h.set(n, 46);
    const l = new Uint8Array(30 + n.length); l.set(h.subarray(6, 32), 4); new DataView(l.buffer).setUint32(0, 0x04034b50, true); l.set(n, 30);
    parts.push(l, d); dir.push(h); at += l.length + d.length; step(name);
  }
  const size = dir.reduce((a, d) => a + d.length, 0), e = new Uint8Array(22), v = new DataView(e.buffer);
  v.setUint32(0, 0x06054b50, true); v.setUint16(8, dir.length, true); v.setUint16(10, dir.length, true); v.setUint32(12, size, true); v.setUint32(16, at, true);
  return new Uint8Array(await new Blob([...parts, ...dir, e]).arrayBuffer());
}
// Metal Slug 5, dump "ms5_*.rom" già in chiaro. Il motore ha una variante con lo stesso chip di cartuccia (PVC) e dati in chiaro: adottiamo la sua disposizione.
const MS5 = { p1: 0x19958410, s1: 0x64952683, m1: 0x6fa01c9a, c1: 0x969c0d62, c2: 0xc69ae867, c3: 0xd7beaeaf, c4: 0xe1b1131b, c5: 0x2fa1a5ad, c6: 0x6de89589, c7: 0x97bd0c0a, c8: 0xc0d5bc20, v1: 0xc3540e0d, v2: 0x077bd2f4, v3: 0x39b14567, v4: 0x969ff3b2 };
export async function convert(blob, onstep) {
  const dir = await zipDir(blob), f = {};
  for (const k in MS5) if (!(f[k] = dir.find(e => e.crc === MS5[k]))) return null;
  const get = async k => new Uint8Array(await (await unzipOne(blob, f[k])).arrayBuffer());
  const src = {}; for (const k in MS5) src[k] = await get(k);
  const half = a => { const o = new Uint8Array(a.length), h = a.length / 2; o.set(a.subarray(h)); o.set(a.subarray(0, h), h); return o; };
  const prog = () => {
    const p = new Uint8Array(8 * M), o = new Uint8Array(8 * M); p.set(src.p1);
    const k = Array.from({ length: 256 }, (_, j) => { const b = n => j >> n & 1; return b(7) << 7 | b(2) << 6 | b(1) << 5 | b(4) << 4 | b(3) << 3 | b(6) << 2 | b(5) << 1 | b(0); });
    for (let i = 1; i < 8; i++) { const r = i === 7 ? 0 : i * M; for (let j = 0; j < M; j++) o[i * M + (j & ~255 | k[j & 255])] = p[r + j]; }
    return o;
  };
  const idx = [0, 1, 0, 1, 2, 3, 2, 3, 3, 4, 3, 4, 4, 5, 4, 5], tbl = [[3, 0, 1, 2], [2, 3, 0, 1], [1, 2, 3, 0], [0, 1, 2, 3], [3, 2, 1, 0], [3, 0, 2, 1]];
  const perm = tbl.map(b => Array.from({ length: 16 }, (_, j) => b.reduce((s, x, q) => s | (j >> x & 1) << q, 0)));
  const chr = a => { const o = new Uint8Array(a.length); for (let n = 0; n < a.length / 64; n++) { const g = n >> 4, s = g << 4 | perm[idx[g >> 4 & 15]][n & 15]; o.set(a.subarray(n * 64, n * 64 + 64), s * 64); } return o; };
  const swap = a => { const o = new Uint8Array(a.length); for (let i = 0; i < a.length; i += 2) { o[i] = a[i + 1]; o[i + 1] = a[i]; } return o; };
  const list = [['svc-p1.bin', prog], ['svc-s1.bin', () => half(src.s1)], ['svc-m1.bin', () => half(src.m1)]];
  for (let i = 1; i < 9; i++) list.push([`svc-c${i}.bin`, () => chr(src['c' + i])]);
  ['v2', 'v1', 'v4', 'v3'].forEach((n, i) => list.push([`svc-${n}.bin`, () => swap(src['v' + (i + 1)])]));
  let done = 0; return { set: 'svcboot', data: await zip(list, () => onstep?.(++done / list.length)) };
}
