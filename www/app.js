import { SYSTEMS, systemFor, zipDir, unzipOne, zipStore, sniff, extOf } from './systems.js';
import * as arc from './arcade.js';
import * as db from './db.js';
import { solo, GAME } from './solo.js';
import { h, sheet, toast } from './ui.js';

const $ = id => document.getElementById(id);
db.applyShell();
if (!solo && 'serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(console.warn);
const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const installed = db.native || navigator.standalone || matchMedia('(display-mode:standalone),(display-mode:fullscreen)').matches;
const COIN = `<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="64" r="52" fill="#00000030"/><circle cx="60" cy="60" r="52" fill="var(--act)"/><circle cx="60" cy="60" r="43" fill="none" stroke="var(--actink)" stroke-opacity=".28" stroke-width="3" stroke-dasharray="3 5.4"/><path fill="var(--actink)" d="M50 32q0-3 3-3h14q3 0 3 3v18h18q3 0 3 3v14q0 3-3 3H70v18q0 3-3 3H53q-3 0-3-3V70H32q-3 0-3-3V53q0-3 3-3h18z"/></svg>`;
let filter = null;

async function render() {
  const roms = (await db.all('roms')).filter(r => r.sys !== 'bios').sort((a, b) => (b.last || b.added) - (a.last || a.added)), out = [];
  if (ios && !installed && !sessionStorage.nohint) out.push(h('div', { className: 'hint' },
    h('p', {}, h('b', { textContent: 'Prima installala: ' }), 'tocca Condividi, poi “Aggiungi alla schermata Home”. L’app installata ha una memoria sua, quindi carica i giochi da lì.'),
    h('button', { textContent: '×', ariaLabel: 'Chiudi', onclick: () => { sessionStorage.nohint = 1; render(); } })));
  if (!roms.length) {
    const e = h('div', { className: 'empty' }); e.innerHTML = COIN;
    e.append(h('h2', { textContent: 'Inserisci la prima cartuccia' }), h('p', { textContent: 'Scegli le ROM dall’app File o da iCloud Drive. Restano solo su questo dispositivo.' }),
      h('button', { className: 'btn act', textContent: 'Scegli i file', onclick: () => $('pick').click() }),
      h('small', { textContent: Object.values(SYSTEMS).map(s => s.name).join(', ') }));
    out.push(e);
  } else {
    const used = [...new Set(roms.map(r => r.sys))]; if (!used.includes(filter)) filter = null;
    if (used.length > 1) out.push(h('div', { className: 'chips' }, ...[null, ...used].map(k => h('button', { textContent: k ? SYSTEMS[k].name : 'Tutti', ariaPressed: String(filter === k), onclick: () => { filter = k; render(); } }))));
    out.push(h('div', { className: 'grid' }, ...roms.filter(r => !filter || r.sys === filter).map(card)));
  }
  $('main').replaceChildren(...out);
}
function card(r) {
  const s = SYSTEMS[r.sys], c = h('div', { className: 'cart' },
    h('button', { className: 'go', onclick: () => location.href = GAME + r.id },
      h('span', { className: 'body' }, h('span', { className: 'label hw' }, r.thumb ? h('img', { src: r.thumb, alt: '' }) : s.short)),
      h('span', { className: 'name', textContent: r.name }), h('span', { className: 'sys', textContent: [s.name, r.year].filter(Boolean).join(' · ') })),
    h('button', { className: 'more', textContent: '⋯', ariaLabel: 'Opzioni per ' + r.name, onclick: () => options(r) }));
  c.style.setProperty('--t', s.tint); return c;
}
function options(r) {
  const inp = h('input', { className: 'text', value: r.name, ariaLabel: 'Nome del gioco' });
  const sh = sheet(r.name, h('div', { className: 'stack' }, ...[inp,
    h('button', { className: 'btn act', textContent: 'Salva il nome', onclick: async () => { if (inp.value.trim()) await db.put('roms', r.id, { ...r, name: inp.value.trim() }); sh.close(); render(); } }),
    h('button', { className: 'btn', textContent: 'Cambia console', onclick: async () => { sh.close(); const k = await ask(r.file); if (k) { const { set, core, btn, vert, both, btnUser, ...base } = r; await db.put('roms', r.id, r.set && ['neo', 'arc'].includes(k) ? { ...r, sys: k } : { ...base, sys: k }); render(); } } }),
    r.both ? h('button', { className: 'btn', textContent: r.core === 'fbneo' ? 'Usa il motore MAME 2003-Plus' : 'Usa il motore FinalBurn Neo', onclick: async () => { await db.put('roms', r.id, { ...r, core: r.core === 'fbneo' ? 'mame2003_plus' : 'fbneo' }); sh.close(); toast('Motore cambiato. I salvataggi rapidi del motore di prima non valgono più'); render(); } }) : null,
    h('button', { className: 'btn danger', textContent: 'Elimina il gioco…', onclick: () => { sh.close(); confirmDel(r); } })].filter(Boolean)));
}
function confirmDel(r) {
  const rm = async saves => {
    await db.del('files', r.id); await db.del('files', r.id + ':conv'); await db.del('roms', r.id);
    if (saves) for (const k of await db.keys('saves')) if (k.startsWith(r.id + ':')) await db.del('saves', k);
    sh.close(); render(); toast('Gioco eliminato');
  };
  const sh = sheet(`Elimini ${r.name}?`, h('p', { textContent: 'Se tieni i salvataggi, li ritrovi ricaricando la stessa ROM.' }), h('div', { className: 'stack' },
    h('button', { className: 'btn act', textContent: 'Elimina, tieni i salvataggi', onclick: () => rm(false) }),
    h('button', { className: 'btn danger', textContent: 'Elimina tutto', onclick: () => rm(true) }), h('button', { className: 'btn', textContent: 'Annulla', onclick: () => sh.close() })));
}
const ask = file => new Promise(ok => {
  let v = null; const sh = sheet('Per quale console è?', h('p', { textContent: file }),
    h('div', { className: 'opts' }, ...Object.entries(SYSTEMS).map(([k, s]) => h('button', { className: 'btn', textContent: s.name, onclick: () => { v = k; sh.close(); } }))));
  sh.onclosed = () => ok(v);
});

// Archivio arcade: gioco, BIOS o altro?
async function arcade(f, e) {
  if (e !== 'zip' && e !== '7z') return null;
  const hit = await arc.identify(f); if (!hit) return null;
  if (hit.set && e === 'zip') { // "1942.zip" può contenere la versione per console
    const d = await zipDir(f); if (d.length && d.some(x => systemFor(x.name)) && d.length < 3) return null;
  }
  return hit;
}
const SKIP = ['txt', 'jpg', 'jpeg', 'png', 'pdf', 'sav', 'srm', 'ips', 'bps', 'nfo'];
// Scioglie gli archivi con più giochi e riunisce i dischi in più file. bad raccoglie i motivi dei rifiuti.
async function expand(files, bad, deep = 0) {
  const out = [], cues = files.filter(f => extOf(f.name) === 'cue'), used = new Set();
  for (const c of cues) {
    const names = [...(await c.text()).matchAll(/FILE\s+"?([^"\r\n]+?)"?\s+(?:BINARY|WAVE|MP3)/gi)].map(m => m[1].split(/[\\/]/).pop());
    const tracks = names.map(n => files.find(f => f.name.toLowerCase() === n.toLowerCase())); used.add(c);
    if (!names.length || tracks.includes(undefined)) { bad.push([c.name, 'Selezionalo insieme a ' + (names.filter((n, i) => !tracks[i]).join(', ') || 'i suoi file .bin') + ', nella stessa scelta.']); continue; }
    tracks.forEach(t => used.add(t)); out.push(Object.assign(zipStore([c, ...tracks], c.name.replace(/\.cue$/i, '.zip')), { sys: 'ps1' }));
  }
  for (const f of files) {
    if (used.has(f)) continue;
    const e = extOf(f.name);
    if (SKIP.includes(e)) { bad.push([f.name, 'Non è un gioco.']); continue; }
    if (e === 'm3u') { bad.push([f.name, 'Le liste di dischi non sono gestite: aggiungi i dischi uno per uno.']); continue; }
    if (!f.size) { bad.push([f.name, 'Il file è vuoto. Se sta su iCloud, scaricalo prima sul dispositivo.']); continue; }
    if (e !== 'zip') { out.push(f); continue; }
    try {
      const dir = (await zipDir(f)).filter(x => !x.name.endsWith('/') && !/(^|\/)(__MACOSX|\.)/.test(x.name));
      if (!dir.length) { bad.push([f.name, 'Lo ZIP è vuoto, incompleto o rovinato.']); continue; }
      if (dir.some(x => x.locked)) { bad.push([f.name, 'Lo ZIP è protetto da password.']); continue; }
      const hit = await arcade(f, e); if (hit) { out.push(Object.assign(f, { hit })); continue; }
      if (dir.some(x => extOf(x.name) === 'cue')) { out.push(Object.assign(f, { sys: 'ps1' })); continue; }
      const games = dir.filter(x => systemFor(x.name)), zips = dir.filter(x => extOf(x.name) === 'zip'), rest = dir.filter(x => !SKIP.includes(extOf(x.name)));
      if (deep < 2 && (games.length > 1 || zips.length)) {
        const inner = []; for (const x of [...games, ...zips]) inner.push(await unzipOne(f, x));
        out.push(...await expand(inner, bad, deep + 1));
      } else if (!games.length && rest.length === 1) out.push(await unzipOne(f, rest[0]));
      else out.push(f);
    } catch (err) { bad.push([f.name, 'Non riesco ad aprire lo ZIP: ' + err.message + '.']); }
  }
  return out;
}
async function add(files) {
  let ok = 0, last, neo = false, bios = 0; const bad = [];
  if (files.length > 3 || files.some(f => f.size > 2e7)) toast('Importo…', 60000);
  try { files = await expand([...files], bad); } catch (err) { bad.push(['Importazione', err.message]); files = []; }
  for (const f of files) {
    const e = extOf(f.name); let sys = f.sys || systemFor(f.name);
    try {
      const hit = f.hit || (e === '7z' ? await arcade(f, e) : null);
      if (hit?.bios) {
        const id = 'bios:' + hit.bios;
        await db.put('files', id, new Uint8Array(await f.arrayBuffer()));
        await db.put('roms', id, { id, sys: 'bios', file: hit.bios + '.' + e, name: hit.bios, size: f.size, added: Date.now() }); bios++; last ||= hit.bios + '.' + e; continue;
      }
      const meta = hit && arc.info(await arc.catalog(), hit.set); if (meta) { sys = meta.sys; neo ||= sys === 'neo'; }
      if (!sys && e === 'zip') for (const n of await zipDir(f)) if (sys = systemFor(n.name)) break;
      if (e === 'nes' && await f.slice(0, 3).text() !== 'NES') { bad.push([f.name, 'Il file è rovinato: non ha l’intestazione dei giochi NES.']); continue; }
      sys ||= await sniff(f) || await ask(f.name); if (!sys) { bad.push([f.name, 'Nessuna console scelta.']); continue; }
      const id = await db.romId(f), old = await db.get('roms', id);
      const name = f.name.replace(/\.[^.]+$/, '').replace(/\s*[([][^)\]]*[)\]]/g, '').replace(/_/g, ' ').trim() || f.name;
      // file piccoli come byte (più affidabile su WebKit), immagini di CD come Blob per non saturare la memoria
      await db.put('files', id, f.size > 64e6 ? new Blob([f]) : new Uint8Array(await f.arrayBuffer()));
      await db.put('roms', id, { ...(old || { id, name, added: Date.now() }), file: meta ? meta.set + '.' + e : f.name, sys, size: f.size, ...(meta || {}), ...(old && { name: old.name, core: old.core || meta?.core }) });
      ok++; last = meta?.name || name;
    } catch (err) {
      console.warn(err); const full = err?.name === 'QuotaExceededError';
      bad.push([f.name, full ? 'Spazio esaurito: libera memoria e riprova.' : `Errore: ${err?.message || err?.name || 'salvataggio non riuscito'}.`]); if (full) break;
    }
  }
  navigator.storage?.persist?.().catch(() => {});
  await render();
  const done = ok > 1 ? `${ok} giochi aggiunti` : ok ? `${last}: aggiunto` : bios ? `${last}: file di sistema aggiunto` : 'Nessun gioco aggiunto';
  toast(done);
  if (bad.length) sheet(done, h('p', { textContent: bad.length > 1 ? `${bad.length} file non sono entrati:` : 'Un file non è entrato:' }),
    ...bad.slice(0, 30).map(([n, m]) => h('p', {}, h('b', { textContent: n, style: 'color:var(--ink);overflow-wrap:anywhere' }), h('br'), m)));
}
// App iOS: file aperti da File, Mail o AirDrop con “Apri in Gettone”
window.gtOpen = async () => {
  const l = await (await fetch('__inbox')).json(), fs = [];
  for (let i = 0; i < l.length; i++) fs.push(new File([await (await fetch('__inbox/' + i)).arrayBuffer()], l[i]));
  db.tell({ t: 'inboxDone' }); if (fs.length) await add(fs);
};
$('add').onclick = () => $('pick').click();
$('pick').onchange = async e => { const f = [...e.target.files]; await add(f); e.target.value = ''; };
addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => { e.preventDefault(); add([...e.dataTransfer.files]); });

$('set').onclick = async () => {
  const est = await navigator.storage?.estimate?.().catch(() => null), cols = { petrolio: '#155259', corallo: '#c94a3d', ghiaccio: '#c6d1d4', viola: '#51418a', notte: '#24262c' };
  const box = h('div', { className: 'shells' }), paint = () => box.replaceChildren(...Object.entries(cols).map(([k, c]) => { const b = h('button', { ariaLabel: k, ariaPressed: String(db.prefs().shell === k), onclick: () => { db.setPref('shell', k); db.applyShell(); paint(); } }); b.style.setProperty('--c', c); return b; }));
  paint();
  const sysf = (await db.all('roms')).filter(r => r.sys === 'bios'), neoSel = h('select', { className: 'text', ariaLabel: 'BIOS Neo Geo', onchange: e => db.setPref('neo', e.target.value) },
    ...[['MVS_EUR', 'Sala giochi, Europa'], ['MVS_USA', 'Sala giochi, USA'], ['MVS_JAP', 'Sala giochi, Giappone'], ['AES_EUR', 'Console di casa, Europa'], ['AES_JAP', 'Console di casa, Giappone'], ['UNIBIOS', 'Universe BIOS']].map(([v, t]) => h('option', { value: v, textContent: t })));
  neoSel.value = db.prefs().neo;
  sheet('Impostazioni', h('h3', { textContent: 'Colore del guscio' }), box,
    h('h3', { textContent: 'Neo Geo e arcade' }), neoSel,
    h('p', { style: 'margin-top:10px', textContent: sysf.length ? 'File di sistema presenti: ' + sysf.map(b => b.file).join(', ') : 'Per il Neo Geo uso nullbios, il BIOS libero incluso. Se hai neogeo.zip aggiungilo come un gioco: con l’originale la compatibilità è migliore.' }), h('h3', { textContent: 'Salvataggi' }),
    h('p', { textContent: db.native ? 'Ogni salvataggio viene copiato anche nell’app File, nella cartella Gettone.' : 'Fai una copia ogni tanto: se elimini l’app dalla Home, iOS cancella anche giochi e salvataggi.' }),
    h('div', { className: 'stack' }, h('button', { className: 'btn act', textContent: 'Esporta i salvataggi', onclick: exportAll }), h('button', { className: 'btn', textContent: 'Importa una copia', onclick: () => $('pickSave').click() })),
    est?.usage ? h('p', { style: 'margin-top:16px', textContent: `Spazio usato: ${(est.usage / 1048576).toFixed(0)} MB` }) : null);
};
async function exportAll() {
  const { count, blob } = await db.exportSaves(); if (!count) return toast('Non ci sono ancora salvataggi');
  const f = new File([blob], `gettone-salvataggi-${new Date().toISOString().slice(0, 10)}.gettone`, { type: 'application/octet-stream' });
  if (ios && navigator.canShare?.({ files: [f] })) return navigator.share({ files: [f] }).catch(() => {});
  const a = h('a', { href: URL.createObjectURL(f), download: f.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9e3);
}
$('pickSave').onchange = async e => {
  try { const n = await db.importSaves(e.target.files[0]); toast(n ? `${n} salvataggi importati` : 'Hai già i salvataggi più recenti'); } catch { toast('Questo file non è una copia di Gettone'); }
  e.target.value = '';
};
addEventListener('pageshow', e => e.persisted && render());
if (db.native) { document.documentElement.classList.add('native'); await db.restoreNative().catch(console.warn); }
try { await db.all('roms'); await render(); } catch (err) {
  console.warn(err); $('add').hidden = $('set').hidden = true;
  $('main').replaceChildren(h('div', { className: 'empty' }, h('h2', { textContent: 'Qui non posso salvare i giochi' }),
    h('p', { textContent: 'Sembra un’anteprima o una finestra privata, dove il browser nega la memoria. Scarica Gettone.html e aprilo in una finestra normale di Chrome, Safari o Firefox.' })));
}
db.tell({ t: 'play', on: false }); db.tell({ t: 'ready' });
