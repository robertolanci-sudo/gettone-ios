// Catalogo arcade ricavato dai motori: titolo, ROM madre, BIOS, orientamento e tasti di ogni gioco.
// Voce: [titolo, madre, BIOS, verticale, tasti ('n' Neo Geo, 's' sei tasti da picchiaduro, o numero), anno, produttore, motori (1 FBNeo, 2 MAME) + 4 se imperfetto]
import { zipDir } from './systems.js';
import { load } from './solo.js';
let cat, crcs;
export const catalog = () => cat ||= load('engine/arcade.json').then(r => r.json()).then(c => { c.fb = Object.keys(c.g); Object.assign(c.g, c.m); return c; });
const crcTable = () => crcs ||= Promise.all([catalog(), load('engine/arcade-crc.bin').then(r => r.arrayBuffer())]).then(([c, b]) => {
  const v = new DataView(b), out = {}; let p = 0;
  for (const n of c.fb) { const k = v.getUint16(p, true); p += 2; const l = out[n] = new Array(k); for (let j = 0; j < k; j++, p += 4) l[j] = v.getUint32(p, true); }
  return out;
});
export const setName = f => f.toLowerCase().replace(/\.(zip|7z)$/, '').replace(/[\s_-]*\(\d+\)$/, '').replace(/ \d$/, '').trim();
export const shortTitle = t => t.replace(/\s*\((?![^)]*(?:Hack|hack))[^)]*\)/g, '').split(' / ')[0].trim() || t;
export const isBios = (c, n) => c.bios.includes(n) || ['qsound', 'qsound_hle', 'nmk004', 'ym2608', 'cchip', 'acpsx'].includes(n);

// Riconosce un romset dal nome o, se è stato rinominato, dal contenuto
export async function identify(file) {
  const c = await catalog(), n = setName(file.name);
  if (isBios(c, n)) return { bios: n };
  if (c.g[n]) return { set: n };
  if (!/\.zip$/i.test(file.name)) return null;
  const have = new Set((await zipDir(file)).map(e => e.crc)); if (!have.size) return null;
  const t = await crcTable(); let best = null, score = 0;
  for (const k in t) { const l = t[k]; if (!l.length) continue; let h = 0; for (const x of l) if (have.has(x)) h++; const s = h / l.length - (c.g[k][1] ? .01 : 0); if (h > 1 && s > score) { score = s; best = k; } }
  return score > .85 ? { set: best } : null;
}
export function info(c, set) {
  const g = c.g[set]; if (!g) return null;
  const neo = g[4] === 'n' || g[2] === 'neogeo';
  return { set, sys: neo ? 'neo' : 'arc', name: shortTitle(g[0]), vert: !!g[3], btn: neo ? 'n' : g[4], year: g[5], maker: g[6], core: g[7] & 1 ? 'fbneo' : 'mame2003_plus', both: (g[7] & 3) === 3 };
}
// Tutti gli archivi che servono oltre al gioco
export function needs(c, set) {
  const out = []; for (let n = set, i = 0; n && i < 4; i++) { const g = c.g[n]; if (!g) break; for (const x of [g[1], g[2]]) if (x && !out.includes(x)) out.push(x); n = g[1]; }
  return out;
}
// Prima di partire controlla che ci sia tutto. files: { nome: Blob }
export async function check(set, files) {
  const c = await catalog(), g = c.g[set], req = (await crcTable())[set] || [];
  const need = needs(c, set), bios = need.filter(n => isBios(c, n) && !files[n]);
  const have = new Set(); let blind = false;
  for (const n in files) { const d = await zipDir(files[n]); if (!d.length) blind = true; d.forEach(e => have.add(e.crc)); }
  const miss = blind ? 0 : req.filter(x => !have.has(x)).length;
  const madre = miss ? need.filter(n => !isBios(c, n) && !files[n]) : [];
  return { bios, miss, tot: req.length, madre: madre.map(n => ({ set: n, name: shortTitle(c.g[n]?.[0] || n) })), mame: !!(g && g[7] & 2) };
}
