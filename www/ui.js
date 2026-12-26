export const h = (tag, props = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const k in props) k in n ? n[k] = props[k] : n.setAttribute(k, props[k]);
  n.append(...kids.filter(x => x != null)); return n;
};
export function sheet(title, ...kids) {
  const p = h('div', { className: 'panel', role: 'dialog', ariaModal: 'true', ariaLabel: title }, h('h2', { textContent: title }), ...kids);
  const s = h('div', { className: 'sheet' }, p);
  s.close = () => { s.remove(); s.onclosed?.(); };
  s.onclick = e => { if (e.target === s) s.close(); };
  document.body.append(s); return s;
}
let tt;
export function toast(msg, ms = 2400) {
  let t = document.querySelector('.toast'); if (!t) document.body.append(t = h('div', { className: 'toast', role: 'status' }));
  t.textContent = msg; t.classList.remove('off'); clearTimeout(tt); tt = setTimeout(() => t.classList.add('off'), ms);
}
export const when = ts => { const d = new Date(ts); return d.toLocaleDateString('it', { day: 'numeric', month: 'short' }) + ' ' + d.toLocaleTimeString('it', { hour: '2-digit', minute: '2-digit' }); };
