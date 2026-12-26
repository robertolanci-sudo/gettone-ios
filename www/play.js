import { sysOf } from './systems.js';
import * as arc from './arcade.js';
import * as db from './db.js';
import { solo, LIB, bytes, load } from './solo.js';
import { convert } from './olddump.js';
import { TouchPad, gamepads } from './pad.js';
import { codeMap, keysOf, keyName, openKeys } from './keys.js';
import { h, sheet, toast, when } from './ui.js';

const $ = id => document.getElementById(id), id = new URLSearchParams(location.search).get('id');
db.applyShell(); $('back').href = LIB;
const rom = await db.get('roms', id), file = rom && await db.get('files', id);
if (!rom || !file) location.replace(LIB);
let sys = sysOf(rom); const arcade = !!rom.set, extra = {}, patched = {}; let conv = null;
let emu, started = false, paused = false, ff = false, menu = null, aspect = sys.aspect, sram = null, leaving = false, players = 0;

/* ---------- comandi ---------- */
const send = (i, v, p = 0) => { if (i > 15) { p = i >> 4; i &= 15; } if (started && (!paused || !v)) emu.gameManager.simulateInput(p, i, v); };
let turbo = null; // fuoco automatico sul primo tasto
const touchSend = (i, v) => {
  if (arcade && rom.turbo && i === sys.face[0]?.id) {
    clearInterval(turbo); send(i, v);
    if (v) { let on = 1; turbo = setInterval(() => send(i, on ^= 1), 50); }
  } else send(i, v);
};
const pad = new TouchPad($('pad'), sys, touchSend);
pad.onpress = () => { if (db.native && db.prefs().haptic) db.tell({ t: 'haptic' }); };
gamepads((i, v, p) => send(i, v, p), n => {
  players = n; $('root').classList.toggle('ext', n > 0); pad.release(); layout();
  if (started && n) toast(n > 1 ? `${n} controller collegati` : 'Controller collegato');
}, () => started && (menu ? menu.close() : openMenu()));
// se si tocca lo schermo con un controller collegato, i comandi touch riappaiono
$('pad').addEventListener('touchstart', () => { if ($('root').classList.contains('ext')) { $('root').classList.remove('ext'); layout(); } }, { capture: true });
let tasti = codeMap(rom.sys); const giu = new Map(); // tasti premuti -> pulsante, così il rilascio torna sempre
const etichette = () => { const k = keysOf(rom.sys); for (const b of pad.items) b.n.dataset.k = k[b.id].map(keyName)[0] || ''; };
etichette();
const lascia = () => { for (const b of giu.values()) touchSend(+b, 0); giu.clear(); };
addEventListener('keydown', e => {
  if (!started || e.metaKey || document.querySelector('.panel input:focus,.panel select:focus')) return;
  const b = tasti[e.code];
  if (menu) { if (e.code === 'Escape' || b === 'menu') { e.preventDefault(); if (!e.repeat) menu.close(); } return; }
  if (b === undefined) return;
  e.preventDefault(); if (e.repeat) return;
  $('root').classList.add('kbd');
  if (b === 'menu') return openMenu();
  if (b === 'ff') return paused || toggleFF();
  giu.set(e.code, b); touchSend(+b, 1);
});
addEventListener('keyup', e => {
  const b = giu.get(e.code); if (b === undefined) return;
  e.preventDefault(); giu.delete(e.code); if (![...giu.values()].includes(b)) touchSend(+b, 0);
});
addEventListener('blur', lascia);

function layout() {
  const r = $('root').getBoundingClientRect(), c = getComputedStyle($('probe')), px = k => parseFloat(c[k]) || 0;
  const ins = { t: px('paddingTop'), r: px('paddingRight'), b: px('paddingBottom'), l: px('paddingLeft') };
  const p = db.prefs(), land = r.width >= r.height, ext = $('root').classList.contains('ext');
  $('root').classList.toggle('land', land); $('root').style.setProperty('--op', p.opacity / 100);
  const o = pad.layout(r.width, r.height, ins, aspect, { size: p.size, wide: p.wide || ext });
  const s = o.screen;
  if (ext && !land) s.y = Math.max(s.y, (r.height - s.h) / 2 - 40);
  Object.assign($('screen').style, { left: s.x + 'px', top: s.y + 'px', width: s.w + 'px', height: s.h + 'px' });
  $('bezel').style.height = s.y + s.h + (r.width > 600 ? 16 : 0) + 'px';
  Object.assign($('menuBtn').style, { left: Math.max(8, o.util.l) + 'px', top: (ext && land ? 10 : o.util.y) + 'px' });
  Object.assign($('ffBtn').style, { right: Math.max(8, o.util.r) + 'px', top: (ext && land ? 10 : o.util.y) + 'px' });
  if (ext && !land) for (const b of ['menuBtn', 'ffBtn']) $(b).style.top = s.y + s.h + 16 + 'px';
}
let lt; const relayout = () => { pad.release(); layout(); clearTimeout(lt); lt = setTimeout(layout, 350); };
addEventListener('resize', relayout); addEventListener('orientationchange', relayout);
layout();
for (const t of ['gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(t, e => e.preventDefault(), { passive: false });

/* ---------- audio: su iOS va sbloccato dentro un tocco ---------- */
let actx; const AC = window.AudioContext || window.webkitAudioContext;
function unlockAudio() {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
  if (!actx && AC && window.AudioContext !== undefined) { actx = new AC(); window.AudioContext = window.webkitAudioContext = function () { return actx; }; }
  if (actx && actx.state !== 'running' && !paused) actx.resume().catch(() => {});
}
for (const t of ['touchend', 'click', 'keydown']) addEventListener(t, () => started && unlockAudio(), true);

/* ---------- avvio ---------- */
const auto = await db.get('saves', id + ':auto');
$('title').textContent = rom.name; document.title = rom.name;
$('sub').textContent = sys.name + (auto ? ` · ultima partita ${when(auto.ts)}` : '');
$('resume').hidden = !auto; $('begin').hidden = false;
if (auto) { $('begin').textContent = 'Ricomincia'; $('begin').classList.remove('act'); }
$('resume').onclick = () => boot(auto); $('begin').onclick = () => boot(null);
if (arcade) await prepare().catch(e => { console.warn(e); });

// Arcade: raccoglie BIOS e ROM madre e dice subito che cosa manca
async function prepare() {
  const c = await arc.catalog(), by = {};
  for (const r of await db.all('roms')) if (r.id !== id) { if (r.sys === 'bios') by[r.name] = r; else if (r.set) by[r.set] = r; }
  for (const n of arc.needs(c, rom.set)) if (by[n]) extra[by[n].file] = await db.get('files', by[n].id);
  const zips = { [rom.set]: new Blob([file]) }; for (const f in extra) zips[f.replace(/\.\w+$/, '')] = new Blob([extra[f]]);
  // Neo Geo senza BIOS: si usa nullbios, il sostituto libero incluso
  const libero = rom.core === 'fbneo' && arc.needs(c, rom.set).includes('neogeo') && !by.neogeo;
  if (libero) patched['neogeo.zip'] = new Uint8Array(await (await load('engine/nullbios.zip')).arrayBuffer());
  if (rom.core === 'fbneo' && rom.set === 'mslug5') {
    conv = await db.get('files', id + ':conv');
    if (!conv) {
      const b = $('begin').hidden, q = $('resume').hidden; $('begin').hidden = $('resume').hidden = true;
      try { conv = await convert(new Blob([file]), x => $('sub').textContent = `Preparo il gioco, solo la prima volta: ${Math.round(x * 100)}%`); if (conv) await db.put('files', id + ':conv', conv); }
      finally { $('begin').hidden = b; $('resume').hidden = q; $('sub').textContent = sys.name; }
    }
    if (conv) patched[conv.set + '.zip'] = conv.data;
  }
  const k = await arc.check(rom.set, zips); let m = '';
  if (libero) k.bios = k.bios.filter(b => b !== 'neogeo');
  if (conv) k.miss = 0;
  if (k.bios.length) m = `Manca ${k.bios.map(b => b + '.zip').join(' e ')}. È un file di sistema: aggiungilo dalla raccolta, come un gioco.`;
  else if (rom.core === 'fbneo' && k.miss) m = k.madre.length ? `Serve anche ${k.madre.map(x => `${x.set}.zip (${x.name})`).join(' e ')}: questa è una sua variante.`
    : `In questo ZIP mancano ${k.miss} file su ${k.tot}. Serve la versione per FinalBurn Neo${rom.both ? ', oppure prova l’altro motore' : ''}.`;
  if (!m) { if (libero) $('sub').append(h('br'), 'Uso il BIOS libero incluso. Se qualcosa non va, aggiungi neogeo.zip.'); return; }
  $('sub').textContent = m; $('begin').classList.remove('act'); $('begin').textContent = 'Prova lo stesso'; $('resume').hidden = true;
  if (rom.both && !k.bios.length) $('begin').before(h('button', { className: 'btn act', textContent: 'Prova con MAME 2003-Plus', onclick: async () => { await db.put('roms', id, { ...rom, core: 'mame2003_plus' }); location.reload(); } }));
}

// Il motore disegna in pixel CSS: gli dichiariamo i pixel reali, così sui display Retina è nitido
function sharp(c) {
  const real = c.getBoundingClientRect.bind(c);
  c.getBoundingClientRect = () => {
    const r = real(), k = Math.max(1, Math.min(devicePixelRatio || 1, 1500 / (r.width || 1)));
    return { left: r.left, top: r.top, x: r.x, y: r.y, width: Math.round(r.width * k), height: Math.round(r.height * k) };
  };
}
// Il motore dà per scontata la registrazione video, che non usiamo
if (!window.MediaRecorder) window.MediaRecorder = class { static isTypeSupported() { return false; } };
async function boot(state) {
  if (!document.createElement('canvas').getContext('webgl')) return fail('Questo browser ha la grafica WebGL spenta: attiva l’accelerazione hardware nelle impostazioni, oppure usa un altro browser.');
  unlockAudio();
  $('resume').hidden = $('begin').hidden = true; $('sub').textContent = arcade ? 'Accendo il cabinato…' : 'Carico la cartuccia…'; for (const b of document.querySelectorAll('#boot button')) b.hidden = true;
  // senza un'uscita audio attiva il motore si ferma ad aspettarla: in quel caso si gioca muti
  if (actx) {
    for (let i = 0; i < 40 && actx.state !== 'running'; i++) await sleep(50);
    if (actx.state !== 'running') { actx = null; window.AudioContext = window.webkitAudioContext = undefined; toast('Audio non disponibile: si gioca senza suono', 5000); }
  }
  const slow = setTimeout(() => $('sub').textContent = 'Il primo avvio scarica il motore della console. Dopo parte anche senza rete.', 5000);
  Object.assign(window, {
    EJS_player: '#game', EJS_core: sys.core, EJS_pathtodata: 'engine/', EJS_gameUrl: URL.createObjectURL(new Blob([conv ? new Uint8Array([80, 75, 5, 6, ...Array(18).fill(0)]) : file])), EJS_gameName: conv ? conv.set + '.zip' : rom.file,
    EJS_startOnLoaded: true, EJS_language: 'en-US', EJS_disableAutoLang: false, EJS_disableLocalStorage: true, EJS_threads: false, EJS_defaultOptions: arcade && sys.core === 'fbneo' ? { 'fbneo-neogeo-mode': patched['neogeo.zip'] ? 'MVS_EUR' : db.prefs().neo, ...(Object.keys(patched).length && { 'fbneo-allow-patched-romsets': 'enabled' }) } : {},
    EJS_defaultControls: { 0: {}, 1: {}, 2: {}, 3: {} }, EJS_volume: db.prefs().volume / 100, EJS_backgroundColor: '#000', EJS_noAutoFocus: true,
    EJS_ready: () => { emu = window.EJS_emulator; sharp(emu.canvas); emu.gamepad.terminate(); emu.checkStarted = () => {};
      // i salvataggi li gestiamo noi: si parte sempre da una cartella pulita
      emu.on('saveDatabaseLoaded', FS => { if (arcade) { FS.mkdirTree('/fbneo/patched'); for (const f in patched) FS.writeFile('/fbneo/patched/' + f, patched[f]); for (const f in extra) FS.writeFile('/' + f, new Uint8Array(extra[f])); return; } const rm = d => { for (const f of FS.readdir(d)) { if (f === '.' || f === '..') continue; const p = d + '/' + f; FS.isDir(FS.stat(p).mode) ? rm(p) : FS.unlink(p); } }; try { rm('/data/saves'); } catch (e) { console.warn(e); } });
    },
    EJS_onGameStart: () => { clearTimeout(slow); onStart(state).catch(e => { console.error(e); toast('Qualcosa non va: ' + e.message); }); },
  });
  let src = 'engine/loader.js';
  if (solo) { // i file del motore sono incorporati: li passiamo come blob e senza scaricare nulla
    const url = (p, extra = '') => URL.createObjectURL(new Blob([bytes(p), extra], { type: p.endsWith('css') ? 'text/css' : 'text/javascript' }));
    window.__bytes = bytes;
    window.EJS_paths = { 'emulator.min.css': url('engine/emulator.min.css'), 'emulator.min.js': url('engine/emulator.min.js', `
;{ const old = EmulatorJS.prototype.downloadFile;
  EmulatorJS.prototype.downloadFile = async function (path, progress, noBase, opts) {
    const d = typeof path === 'string' && !noBase ? window.__bytes('engine/' + path) : null;
    if (!d) return typeof path === 'string' && !noBase && !/^blob:/.test(path) ? -1 : old.call(this, path, progress, noBase, opts);
    const headers = { 'content-length': String(d.length) }; if (opts.method === 'HEAD') return { headers };
    if ((opts.responseType || opts.type || '').toLowerCase() === 'arraybuffer') return { headers, data: d.buffer };
    let data = new TextDecoder().decode(d); try { data = JSON.parse(data); } catch {}
    return { headers, data };
  }; }`) };
    src = url('engine/loader.js');
  }
  document.head.append(h('script', { src, onerror: () => fail('Non riesco a scaricare il motore: controlla la rete.') }));
  setTimeout(() => { if (!started) fail('Ci sta mettendo troppo. Chiudi Gettone del tutto, riaprilo e riprova.'); }, 45000);
  const watch = setInterval(() => {
    const err = document.querySelector('.ejs_error_text');
    if (started) clearInterval(watch);
    else if (err) { clearInterval(watch); clearTimeout(slow); fail(arcade ? 'Il gioco non parte: di solito il romset non è della versione giusta per il motore, o manca un file di sistema.' : 'Questo gioco non parte. Controlla che la console scelta sia giusta e che il file sia integro.'); }
  }, 400);
}
const fail = m => { $('sub').textContent = m; };
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function onStart(state) {
  const gm = emu.gameManager, s = await db.get('saves', id + ':sram');
  if (s) {
    sram = s.data; gm.writeFile(gm.getSaveFilePath(), s.data); gm.loadSaveFiles(); gm.restart();
  }
  await sleep(state ? 450 : 120);
  if (state) try { gm.loadState(state.data); } catch { toast('Non riesco a riprendere la partita'); }
  const a = arcade ? 0 : gm.getVideoDimensions('aspect'); if (a > .4 && a < 3) aspect = a;
  if (db.prefs().crt) emu.enableShader('crt-easymode.glslp');
  started = true; layout(); emu.setVolume(db.prefs().volume / 100);
  $('boot').hidden = true; db.tell({ t: 'play', on: true });
  if (arcade && matchMedia('(hover:hover) and (pointer:fine)').matches && !players) { const k = keysOf(rom.sys), n = b => k[b].map(keyName)[0] || '–'; $('root').classList.add('kbd'); toast(`Gettone: ${n(2)}   ·   1 giocatore: ${n(3)}   ·   2 giocatori: ${n(19)}`, 9000); }
  await db.put('roms', id, Object.assign(rom, { last: Date.now() }));
  navigator.storage?.persist?.().catch(() => {});
  setInterval(() => { if (!paused) saveSram(); }, 8000);
  if (!arcade) setTimeout(() => { const b = gm.getVideoDimensions('aspect'); if (b > .4 && b < 3 && Math.abs(b - aspect) > .01) { aspect = b; layout(); } }, 1500);
}

/* ---------- salvataggi ---------- */
const same = (a, b) => a && b && a.length === b.length && a.every((v, i) => v === b[i]);
async function saveSram() {
  try {
    const d = emu.gameManager.getSaveFile();
    if (d && d.length && !same(d, sram) && (sram || d.some(v => v !== 0 && v !== 255))) { sram = d; await db.putSave(id + ':sram', { data: d, ts: Date.now() }); }
  } catch (e) { console.warn(e); }
}
async function shot() {
  try {
    const png = await Promise.race([emu.gameManager.screenshot(), sleep(900)]); if (!png) return null;
    const bmp = await createImageBitmap(new Blob([png], { type: 'image/png' }));
    const c = h('canvas', { width: 280, height: Math.round(280 / aspect) }); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', .8);
  } catch { return null; }
}
let thumb = null;
async function saveState(slot) {
  const data = emu.gameManager.getState(); // subito, prima di ogni attesa
  await db.putSave(`${id}:${slot}`, { data, thumb, ts: Date.now() });
  if (thumb) { const r = await db.get('roms', id); if (r) await db.put('roms', id, { ...r, thumb, last: Date.now() }); }
}
const saveAll = () => Promise.all([saveSram(), saveState('auto').catch(e => console.warn(e))]);

function setPaused(v) {
  if (!started || paused === v) return;
  if (v) { pad.release(); lascia(); if (ff) toggleFF(); }
  paused = v; emu.gameManager.toggleMainLoop(v ? 0 : 1);
  if (actx) v ? actx.suspend() : actx.resume().catch(() => {});
}
function toggleFF() {
  ff = !ff; emu.gameManager.setFastForwardRatio(3); emu.gameManager.toggleFastForward(ff ? 1 : 0); $('ffBtn').ariaPressed = String(ff);
}
$('ffBtn').onclick = () => started && !paused && toggleFF();
$('menuBtn').onclick = () => openMenu();

let opening = false;
async function openMenu(quick) {
  if (!started || menu || opening) return; opening = true; pad.release();
  if (!quick) thumb = await shot() || thumb;
  setPaused(true); saveAll(); opening = false;
  const saves = {}; for (const n of [1, 2, 3, 4]) saves[n] = await db.get('saves', `${id}:${n}`);
  const slots = load => h('div', { className: 'slots' }, ...[1, 2, 3, 4].map(n => {
    const s = saves[n];
    return h('button', { className: 'slot', disabled: load && !s, ariaLabel: `${load ? 'Carica' : 'Salva'} posizione ${n}`, onclick: async () => {
      if (load) { setPaused(false); emu.gameManager.loadState(s.data); toast(`Caricata la posizione ${n}`); }
      else { await saveState(n); toast(`Salvato nella posizione ${n}`); }
      menu.close();
    } }, h('i', {}, s?.thumb ? h('img', { src: s.thumb, alt: '' }) : String(n)), h('span', { textContent: s ? when(s.ts) : 'Vuota' }));
  }));
  const p = db.prefs(), range = (label, k, min, max, fn) => h('label', { className: 'row' }, label, h('input', { type: 'range', min, max, step: 5, value: p[k], oninput: e => { db.setPref(k, +e.target.value); layout(); fn?.(+e.target.value); } }));
  const check = (label, k, fn) => h('label', { className: 'row' }, label, h('input', { type: 'checkbox', checked: p[k], onchange: e => { db.setPref(k, e.target.checked); layout(); fn?.(e.target.checked); } }));
  menu = sheet(rom.name,
    h('div', { className: 'two' }, h('button', { className: 'btn act', textContent: 'Continua', onclick: () => menu.close() }),
      h('button', { className: 'btn', textContent: 'Esci', onclick: exit })),
    h('button', { className: 'btn', style: 'width:100%;margin-top:9px', textContent: 'Tasti della tastiera…', onclick: () => openKeys(rom.sys, sys, () => { tasti = codeMap(rom.sys); etichette(); }) }),
    h('h3', { textContent: 'Salva la partita' }), slots(false), h('h3', { textContent: 'Carica una partita' }), slots(true),
    h('h3', { textContent: 'Comandi e schermo' }),
    range('Grandezza comandi', 'size', 75, 130), range('Visibilità in orizzontale', 'opacity', 20, 100),
    check('Schermo pieno in orizzontale', 'wide'), check('Effetto vecchio televisore', 'crt', v => emu.enableShader(v ? 'crt-easymode.glslp' : 'disabled')),
    range('Volume', 'volume', 0, 100, v => emu.setVolume(v / 100)),
    ...(db.native ? [check('Vibrazione dei tasti', 'haptic')] : []),
    ...(arcade ? [h('label', { className: 'row' }, 'Fuoco automatico sul primo tasto', h('input', { type: 'checkbox', checked: !!rom.turbo, onchange: e => saveRom({ turbo: e.target.checked }) })),
      h('label', { className: 'row' }, 'Tasti', h('select', { className: 'text', style: 'width:46%', onchange: e => { saveRom({ btnUser: e.target.value === 'auto' ? undefined : isNaN(e.target.value) ? e.target.value : +e.target.value }); sys = sysOf(rom); pad.build(sys); etichette(); layout(); } },
        ...[['auto', 'Come il cabinato'], [1, '1'], [2, '2'], [3, '3'], [4, '4'], ['n', 'A B C D'], [6, '6'], ['s', '6 da picchiaduro']].map(([v, t]) => h('option', { value: v, textContent: t, selected: String(rom.btnUser ?? 'auto') === String(v) }))))] : []),
    h('div', { className: 'stack', style: 'margin-top:14px' }, h('button', { className: 'btn', textContent: 'Riavvia il gioco', onclick: () => { menu.close(); emu.gameManager.restart(); } })));
  menu.onclosed = () => { menu = null; if (!leaving) setPaused(false); };
}
const saveRom = o => { Object.assign(rom, o); return db.get('roms', id).then(r => db.put('roms', id, { ...r, ...o })); };
async function exit() {
  leaving = true; await saveAll(); location.replace(LIB);
}
// iOS può chiudere l'app in qualunque momento quando va in secondo piano
document.addEventListener('visibilitychange', () => { if (document.hidden && started && !paused) openMenu(true); });
addEventListener('pagehide', () => { if (started && !leaving && !paused) saveAll(); });
window.__gt = { pad, get emu() { return emu; }, get started() { return started; } };
