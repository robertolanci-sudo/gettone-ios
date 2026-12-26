// Tutto resta sul dispositivo: giochi, salvataggi e impostazioni in IndexedDB.
let dbp;
const open = () => dbp ||= new Promise((ok, ko) => {
  const r = indexedDB.open('gettone', 1);
  r.onupgradeneeded = () => ['roms', 'files', 'saves'].forEach(s => r.result.createObjectStore(s));
  r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error);
});
const run = async (store, mode, fn) => {
  const db = await open();
  return new Promise((ok, ko) => {
    const tx = db.transaction(store, mode), rq = fn(tx.objectStore(store));
    tx.oncomplete = () => ok(rq && rq.result); tx.onerror = tx.onabort = () => ko(tx.error);
  });
};
export const get = (s, k) => run(s, 'readonly', o => o.get(k));
export const put = (s, k, v) => run(s, 'readwrite', o => o.put(v, k));
export const del = (s, k) => run(s, 'readwrite', o => o.delete(k));
export const all = s => run(s, 'readonly', o => o.getAll());
export const keys = s => run(s, 'readonly', o => o.getAllKeys());

const DEF = { shell: 'petrolio', size: 100, opacity: 85, wide: false, crt: false, haptic: true, neo: 'MVS_EUR', volume: 100 };
export const prefs = () => { try { return { ...DEF, ...JSON.parse(localStorage.gettone || '{}') }; } catch { return { ...DEF }; } };
export const setPref = (k, v) => { const p = prefs(); p[k] = v; try { localStorage.gettone = JSON.stringify(p); } catch {} return p; };
export const applyShell = () => {
  document.documentElement.dataset.shell = prefs().shell;
  const m = document.querySelector('meta[name=theme-color]');
  if (m) m.content = getComputedStyle(document.documentElement).getPropertyValue('--shell').trim();
};
// Senza HTTPS il browser non offre la funzione di impronta: stesso calcolo, fatto a mano
export function sha1(m) {
  const n = m.length, b = new Uint8Array(((n + 72) >> 6) << 6), v = new DataView(b.buffer), w = new Int32Array(80); b.set(m); b[n] = 128;
  v.setUint32(b.length - 8, n / 0x20000000); v.setUint32(b.length - 4, n << 3);
  const H = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0], rol = (x, k) => x << k | x >>> 32 - k;
  for (let p = 0; p < b.length; p += 64) {
    for (let i = 0; i < 80; i++) w[i] = i < 16 ? v.getInt32(p + i * 4) : rol(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
    let [a, c, d, e, f] = H;
    for (let i = 0; i < 80; i++) { const t = rol(a, 5) + f + w[i] + (i < 20 ? (c & d | ~c & e) + 0x5a827999 : i < 40 ? (c ^ d ^ e) + 0x6ed9eba1 : i < 60 ? (c & d | c & e | d & e) + 0x8f1bbcdc : (c ^ d ^ e) + 0xca62c1d6) | 0; f = e; e = d; d = rol(c, 30); c = a; a = t; }
    [a, c, d, e, f].forEach((x, i) => H[i] = H[i] + x | 0);
  }
  const o = new DataView(new ArrayBuffer(20)); H.forEach((x, i) => o.setInt32(i * 4, x)); return o.buffer;
}
// Identità del gioco = impronta del contenuto: i salvataggi si ritrovano anche ricaricando la ROM.
export async function romId(blob) {
  const M = 1 << 20, parts = blob.size <= 2 * M ? [blob] : [blob.slice(0, M), blob.slice(-M)];
  const buf = await new Blob([...parts, String(blob.size)]).arrayBuffer();
  const h = globalThis.crypto?.subtle ? await crypto.subtle.digest('SHA-1', buf) : sha1(new Uint8Array(buf));
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 20);
}
// Backup: [lunghezza indice][indice JSON][dati...]
export async function exportSaves() {
  const ks = await keys('saves'), head = [], parts = [];
  for (const k of ks) {
    const s = await get('saves', k);
    head.push({ k, ts: s.ts, n: s.data.byteLength }); parts.push(s.data);
  }
  const h = new TextEncoder().encode(JSON.stringify({ v: 1, saves: head }));
  return { count: ks.length, blob: new Blob([new Uint32Array([h.length]), h, ...parts], { type: 'application/octet-stream' }) };
}
export async function importSaves(file) {
  const buf = await file.arrayBuffer(), n = new DataView(buf).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
  if (head.v !== 1) throw new Error('formato');
  let p = 4 + n, done = 0;
  for (const s of head.saves) {
    const data = new Uint8Array(buf.slice(p, p + s.n)); p += s.n;
    const cur = await get('saves', s.k);
    if (!cur || cur.ts < s.ts) { await put('saves', s.k, { data, ts: s.ts }); done++; }
  }
  return done;
}

// ---- App iOS: il guscio nativo offre vibrazione, copia dei salvataggi in File e file aperti da altre app
const h = globalThis.webkit?.messageHandlers?.gettone;
export const native = !!h;
export const tell = m => { try { h?.postMessage(m); } catch {} };
const b64 = u => new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1] || ''); r.readAsDataURL(new Blob([u])); });
export async function putSave(k, v) {
  await put('saves', k, v);
  if (native) tell({ t: 'save', key: k, ts: v.ts, data: await b64(v.data) });
}
export async function restoreNative() {
  if (!native) return 0;
  let n = 0;
  for (const { k, ts } of await (await fetch('__saves')).json()) {
    const cur = await get('saves', k);
    if (!cur) { await put('saves', k, { data: new Uint8Array(await (await fetch('__saves/' + encodeURIComponent(k))).arrayBuffer()), ts }); n++; }
  }
  return n;
}
