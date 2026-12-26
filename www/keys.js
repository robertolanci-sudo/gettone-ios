// Tastiera: tasti predefiniti e scelta dei propri, separata per ogni console.
import { prefs, setPref } from './db.js';
import { h, sheet, toast } from './ui.js';
import { SOLI } from './systems.js';
// pulsante -> tasti. 'menu' e 'ff' sono azioni di Gettone
const DEF = { 4: ['ArrowUp'], 5: ['ArrowDown'], 6: ['ArrowLeft'], 7: ['ArrowRight'], 0: ['KeyZ'], 8: ['KeyX'], 1: ['KeyA'], 9: ['KeyS'], 10: ['KeyQ'], 11: ['KeyW'], 12: ['KeyE'], 13: ['KeyR'],
  3: ['Digit1', 'Enter'], 2: ['Digit5', 'ShiftRight', 'ShiftLeft'],
  // giocatore 2
  20: ['KeyI'], 21: ['KeyK'], 22: ['KeyJ'], 23: ['KeyL'], 16: ['KeyN'], 24: ['KeyM'], 17: ['Comma'], 25: ['Period'], 26: ['KeyU'], 27: ['KeyO'], 28: ['KeyY'], 29: ['KeyP'], 19: ['Digit2'], 18: ['Digit6'], menu: ['Escape'], ff: ['Tab'] };
const NOMI = { Comma: ',', Period: '.', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Space: 'Spazio', Enter: 'Invio', NumpadEnter: 'Invio num.', Escape: 'Esc', Tab: 'Tab', Backspace: 'Cancella', ShiftLeft: '⇧ sx', ShiftRight: '⇧ dx',
  ControlLeft: 'ctrl', ControlRight: 'ctrl destro', AltLeft: '⌥ sx', AltRight: '⌥ dx', CapsLock: 'Blocco maiuscole' };
const mine = sys => (prefs().keys || {})[sys] || {};
// i tasti scelti dall'utente vincono su quelli predefiniti
export const keysOf = sys => {
  const m = mine(sys), presi = new Set(Object.values(m).flat()), o = {};
  for (const b in DEF) o[b] = m[b] || DEF[b].filter(c => !presi.has(c)); return o;
};
export const keyName = c => NOMI[c] || (prefs().keyNames || {})[c] || c.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');
// tasto -> pulsante
export const codeMap = sys => { const o = {}, k = keysOf(sys); for (const b in k) for (const c of k[b]) o[c] = b; return o; };

export function openKeys(sysKey, sys, onchange) {
  const due = !SOLI.includes(sysKey), arcade = sys.mid.some(b => b.id === 19);
  const lato = n => [[n + 4, 'Su'], [n + 5, 'Giù'], [n + 6, 'Sinistra'], [n + 7, 'Destra'], ...[...sys.face].sort((a, b) => a.l.localeCompare(b.l)).map(b => [n + b.id, b.l ? 'Tasto ' + b.l : 'Tasto']), ...(sys.top || []).map(b => [n + b.id, 'Tasto ' + b.l])];
  const g1 = [...sys.mid.filter(b => b.id < 16).map(b => [b.id, b.l]), ...lato(0)];
  const g2 = !due ? [] : arcade ? [[18, 'Gettone 2'], [19, '2P Start'], ...lato(16)] : [...sys.mid.map(b => [16 + b.id, b.l]), ...lato(16)];
  const gruppi = [['Giocatore 1', g1], ...(due ? [['Giocatore 2', g2]] : []), ['Gettone', [['ff', 'Avanti veloce'], ['menu', 'Menu']]]], righe = gruppi.flatMap(g => g[1]);
  const box = h('div'); let attesa = null;
  const save = m => { setPref('keys', { ...prefs().keys, [sysKey]: m }); onchange?.(); paint(); };
  function paint() {
    const k = keysOf(sysKey);
    box.replaceChildren(...gruppi.flatMap(([titolo, r]) => [h('h3', { textContent: titolo === 'Gettone' ? 'App' : titolo }), h('div', { className: 'keys' }, ...r.map(([id, nome]) => h('button', { className: 'keyrow', ariaLabel: `${nome}: ${k[id].map(keyName).join(' o ') || 'nessuno'}. Cambia`, ariaPressed: String(attesa === id), onclick: () => { attesa = attesa === id ? null : id; paint(); } },
      h('span', { textContent: nome }), h('kbd', { textContent: attesa === id ? 'Premi un tasto…' : k[id].map(keyName).join(' o ') || 'Nessuno' }))))]));
  }
  const onkey = e => {
    if (attesa === null) { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); s.close(); } return; }
    e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return;
    if (/^(Meta|OS|Fn)/.test(e.code) || !e.code || e.metaKey) return toast('Il tasto ⌘ serve al Mac: scegline un altro');
    if (e.code === 'CapsLock') return toast('Blocco maiuscole non segnala quando lo rilasci: scegline un altro');
    if (e.key.length === 1 && e.key !== ' ') setPref('keyNames', { ...prefs().keyNames, [e.code]: e.key.toUpperCase() });
    const m = { ...mine(sysKey) }, k = keysOf(sysKey), id = attesa; let tolto = null;
    for (const [b, nome] of righe) if (String(b) !== String(id) && k[b].includes(e.code)) { m[b] = k[b].filter(c => c !== e.code); if (!m[b].length) tolto = nome + (b >= 16 && due ? ' (giocatore 2)' : ''); }
    m[id] = [e.code]; attesa = null; save(m);
    if (tolto) toast(`${keyName(e.code)} era assegnato a “${tolto}”, che ora non ha un tasto`, 4500);
  };
  addEventListener('keydown', onkey, true);
  const s = sheet('Tasti della tastiera', h('p', { textContent: `Valgono per ${sys.name}. Tocca una riga e premi il tasto che vuoi.` }), box,
    h('div', { className: 'two', style: 'margin-top:14px' }, h('button', { className: 'btn', textContent: 'Ripristina', onclick: () => { attesa = null; save({}); toast('Tasti predefiniti ripristinati'); } }), h('button', { className: 'btn act', textContent: 'Fatto', onclick: () => s.close() })));
  s.onclosed = () => removeEventListener('keydown', onkey, true);
  paint(); return s;
}
