// Pulsanti libretro: 0 B · 1 Y · 2 Select · 3 Start · 4-7 croce · 8 A · 9 X · 10 L · 11 R · 12 L2 · 13 R2
// Posizioni dei pulsanti (x,y) in unità del gruppo, da -1 a 1; r = raggio.
const DUE = (a, b, la = 'A', lb = 'B') => [
  { id: a, l: la, x: .5, y: -.3, r: .44 }, { id: b, l: lb, x: -.5, y: .3, r: .44 }];
const ROMBO = (n, e, s, w, cls = []) => [
  { id: 9, l: n, x: 0, y: -.64, r: .345, c: cls[0] }, { id: 8, l: e, x: .64, y: 0, r: .345, c: cls[1] },
  { id: 0, l: s, x: 0, y: .64, r: .345, c: cls[2] }, { id: 1, l: w, x: -.64, y: 0, r: .345, c: cls[3] }];
const LR = [{ id: 10, l: 'L', side: 'l' }, { id: 11, l: 'R', side: 'r' }];
const SS = [{ id: 2, l: 'Select' }, { id: 3, l: 'Start' }];

// Gli id da 16 in su sono del secondo giocatore: 16 + pulsante
const COIN = [{ id: 2, l: 'Gettone', c: 'coin' }, { id: 3, l: '1P Start' }, { id: 19, l: '2P Start' }];
export const SOLI = ['gb', 'gba', 'gg', 'ngp', 'ws']; // portatili: un giocatore
// Tasti arcade. Ordine di FBNeo e MAME: 1 B · 2 A · 3 Y · 4 X · 5 R · 6 L; i picchiaduro a sei tasti hanno pugni sopra e calci sotto.
const SEI = (ids, l) => [[-.68, -.36], [0, -.5], [.68, -.62], [-.66, .42], [.02, .28], [.7, .16]].map(([x, y], i) => ({ id: ids[i], l: l[i], x, y, r: .31, c: i < 3 ? 'top' : '' }));
const QUATTRO = (l, c = []) => [{ id: 0, l: l[0], x: -.5, y: .56, r: .4, c: c[0] }, { id: 8, l: l[1], x: .42, y: .36, r: .4, c: c[1] }, { id: 1, l: l[2], x: -.44, y: -.36, r: .4, c: c[2] }, { id: 9, l: l[3], x: .5, y: -.56, r: .4, c: c[3] }];
export function tasti(k) {
  if (k === 'n') return QUATTRO(['A', 'B', 'C', 'D'], ['rosso', 'giallo', 'verde', 'blu']);
  if (k === 's') return SEI([1, 9, 10, 0, 8, 11], ['P1', 'P2', 'P3', 'K1', 'K2', 'K3']);
  if (k >= 5) return SEI([0, 8, 1, 9, 11, 10], ['1', '2', '3', '4', '5', '6']).slice(0, k === 5 ? 5 : 6);
  if (k === 4) return QUATTRO(['1', '2', '3', '4']);
  if (k === 3) return [{ id: 0, l: '1', x: -.6, y: .5, r: .42 }, { id: 8, l: '2', x: .02, y: -.3, r: .42 }, { id: 1, l: '3', x: .62, y: .5, r: .42 }];
  if (k === 1) return [{ id: 0, l: '1', x: 0, y: 0, r: .6 }];
  if (k === 0) return [];
  return DUE(8, 0, '2', '1');
}
// Console o cabinato di un gioco, con la sua disposizione dei tasti
export function sysOf(rom) {
  const s = SYSTEMS[rom.sys]; if (!rom.set) return s;
  const k = rom.btnUser ?? rom.btn;
  return { ...s, core: rom.core || s.core, face: tasti(k), wide: k === 's' || k >= 5, aspect: rom.vert ? 3 / 4 : 4 / 3 };
}
export const SYSTEMS = {
  nes:   { name: 'NES', short: 'NES', core: 'fceumm', ext: ['nes', 'unf', 'unif'], tint: '#B8433A', aspect: 4 / 3, face: DUE(8, 0), mid: SS },
  snes:  { name: 'Super Nintendo', short: 'SNES', core: 'snes9x', ext: ['sfc', 'smc', 'fig', 'swc'], tint: '#6C5BA7', aspect: 4 / 3, face: ROMBO('X', 'A', 'B', 'Y'), top: LR, mid: SS },
  gb:    { name: 'Game Boy / Color', short: 'GB', core: 'gambatte', ext: ['gb', 'gbc', 'dmg'], tint: '#6F8A3A', aspect: 10 / 9, face: DUE(8, 0), mid: SS },
  gba:   { name: 'Game Boy Advance', short: 'GBA', core: 'mgba', ext: ['gba', 'agb'], tint: '#3F62B5', aspect: 3 / 2, face: DUE(8, 0), top: LR, mid: SS },
  md:    { name: 'Mega Drive', short: 'MD', core: 'genesis_plus_gx', ext: ['md', 'gen', 'smd', '68k'], tint: '#2E3138', aspect: 4 / 3, wide: true, mid: [{ id: 2, l: 'Mode' }, { id: 3, l: 'Start' }],
           face: [{ id: 10, l: 'X', x: -.72, y: -.3, r: .29 }, { id: 9, l: 'Y', x: -.02, y: -.48, r: .29 }, { id: 11, l: 'Z', x: .68, y: -.62, r: .29 },
                  { id: 1, l: 'A', x: -.66, y: .5, r: .34 }, { id: 0, l: 'B', x: .04, y: .3, r: .34 }, { id: 8, l: 'C', x: .74, y: .13, r: .34 }] },
  sms:   { name: 'Master System', short: 'SMS', core: 'genesis_plus_gx', ext: ['sms', 'sg'], tint: '#A83232', aspect: 4 / 3, face: DUE(8, 0, '2', '1'), mid: [{ id: 3, l: 'Pausa' }] },
  gg:    { name: 'Game Gear', short: 'GG', core: 'genesis_plus_gx', ext: ['gg'], tint: '#1F6E8C', aspect: 4 / 3, face: DUE(8, 0, '2', '1'), mid: [{ id: 3, l: 'Start' }] },
  ps1:   { name: 'PlayStation', short: 'PS1', core: 'pcsx_rearmed', ext: ['chd', 'pbp', 'cue', 'm3u', 'exe'], tint: '#5B6470', aspect: 4 / 3, face: ROMBO('△', '○', '✕', '□'), mid: SS,
           top: [{ id: 12, l: 'L2', side: 'l' }, { id: 10, l: 'L1', side: 'l' }, { id: 11, l: 'R1', side: 'r' }, { id: 13, l: 'R2', side: 'r' }] },
  pce:   { name: 'PC Engine', short: 'PCE', core: 'mednafen_pce', ext: ['pce'], tint: '#C76B28', aspect: 4 / 3, face: DUE(8, 0, 'I', 'II'), mid: [{ id: 2, l: 'Select' }, { id: 3, l: 'Run' }], swap: true },
  neo:   { name: 'Neo Geo', short: 'NEO', core: 'fbneo', ext: [], tint: '#23262B', aspect: 4 / 3, face: tasti('n'), mid: COIN },
  arc:   { name: 'Arcade', short: 'ARC', core: 'fbneo', ext: [], tint: '#A07A1C', aspect: 4 / 3, face: tasti(4), mid: COIN },
  a26:   { name: 'Atari 2600', short: '2600', core: 'stella2014', ext: ['a26'], tint: '#8A5A34', aspect: 4 / 3, face: [{ id: 0, l: '', x: 0, y: 0, r: .6 }], mid: [{ id: 2, l: 'Select' }, { id: 3, l: 'Reset' }] },
  a78:   { name: 'Atari 7800', short: '7800', core: 'prosystem', ext: ['a78'], tint: '#7C4A3A', aspect: 4 / 3, face: DUE(8, 0, '2', '1'), mid: SS },
  ngp:   { name: 'Neo Geo Pocket', short: 'NGP', core: 'mednafen_ngp', ext: ['ngp', 'ngc', 'npc'], tint: '#2C7A78', aspect: 160 / 152, face: DUE(8, 0, 'B', 'A'), mid: [{ id: 3, l: 'Option' }] },
  ws:    { name: 'WonderSwan', short: 'WS', core: 'mednafen_wswan', ext: ['ws', 'wsc'], tint: '#7B8C96', aspect: 224 / 144, face: DUE(8, 0), top: LR, mid: [{ id: 3, l: 'Start' }] },
};
export const extOf = n => (n.includes('.') ? n.split('.').pop() : '').toLowerCase();
export function systemFor(name) {
  const e = extOf(name);
  for (const k in SYSTEMS) if (SYSTEMS[k].ext.includes(e)) return k;
  return null;
}
// Legge l'indice di uno ZIP (nomi e CRC) senza scompattarlo
export async function zipDir(blob) {
  const tail = new DataView(await blob.slice(Math.max(0, blob.size - 65600)).arrayBuffer());
  let i = tail.byteLength - 22;
  while (i >= 0 && tail.getUint32(i, true) !== 0x06054b50) i--;
  if (i < 0) return [];
  const size = tail.getUint32(i + 12, true), off = tail.getUint32(i + 16, true);
  const dv = new DataView(await blob.slice(off, off + size).arrayBuffer()), out = [];
  for (let p = 0; p + 46 <= dv.byteLength && dv.getUint32(p, true) === 0x02014b50;) {
    const n = dv.getUint16(p + 28, true);
    out.push({ name: new TextDecoder().decode(new Uint8Array(dv.buffer, p + 46, n)), crc: dv.getUint32(p + 16, true), m: dv.getUint16(p + 10, true), locked: !!(dv.getUint16(p + 8, true) & 1), size: dv.getUint32(p + 20, true), at: dv.getUint32(p + 42, true) });
    p += 46 + n + dv.getUint16(p + 30, true) + dv.getUint16(p + 32, true);
  }
  return out;
}

// Estrae un solo file da uno ZIP
export async function unzipOne(blob, e) {
  const v = new DataView(await blob.slice(e.at, e.at + 30).arrayBuffer()), from = e.at + 30 + v.getUint16(26, true) + v.getUint16(28, true);
  const raw = blob.slice(from, from + e.size), name = e.name.split('/').pop();
  if (e.m === 0) return new File([raw], name);
  if (e.m !== 8 || !globalThis.DecompressionStream) throw new Error('compressione non gestita');
  return new File([await new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()], name);
}
// Mette più file in uno ZIP senza comprimerli né caricarli in memoria (serve per .cue e .bin)
export function zipStore(files, name) {
  const parts = [], dir = []; let at = 0; const enc = new TextEncoder();
  const head = (sig, f, n, extra) => { const u = new Uint8Array((sig === 0x02014b50 ? 46 : 30) + n.length), v = new DataView(u.buffer), c = sig === 0x02014b50 ? 2 : 0; v.setUint32(0, sig, true); v.setUint16(4, 20, true); if (c) v.setUint16(6, 20, true); v.setUint16(6 + c, 0x800, true); v.setUint32(18 + c, f.size, true); v.setUint32(22 + c, f.size, true); v.setUint16(26 + c, n.length, true); if (c) v.setUint32(42, extra, true); u.set(n, c ? 46 : 30); return u; };
  for (const f of files) { const n = enc.encode(f.name), l = head(0x04034b50, f, n); parts.push(l, f); dir.push(head(0x02014b50, f, n, at)); at += l.length + f.size; }
  const size = dir.reduce((a, d) => a + d.length, 0), end = new Uint8Array(22), v = new DataView(end.buffer);
  v.setUint32(0, 0x06054b50, true); v.setUint16(8, dir.length, true); v.setUint16(10, dir.length, true); v.setUint32(12, size, true); v.setUint32(16, at, true);
  return new File([...parts, ...dir, end], name);
}
// Riconosce la console dal contenuto quando l'estensione non basta (.bin, .rom, nessuna)
export async function sniff(f) {
  const b = new Uint8Array(await f.slice(0, 0x210).arrayBuffer()), t = (a, n) => String.fromCharCode(...b.slice(a, a + n));
  if (t(0, 3) === 'NES') return 'nes';
  if (t(0x100, 4) === 'SEGA' || t(0x101, 4) === 'SEGA') return 'md';
  if (b[0x104] === 0xce && b[0x105] === 0xed && b[0x106] === 0x66) return 'gb';
  if (b[0xb2] === 0x96 && b[4] === 0x24 && b[5] === 0xff) return 'gba';
  if (t(1, 9) === 'ATARI7800') return 'a78';
  if (t(0, 8) === 'PS-X EXE') return 'ps1';
  return null;
}
