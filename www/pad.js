// Controller touch: una sola superficie che assegna ogni dito al pulsante più vicino.
// Così il pollice può scivolare da un tasto all'altro, premerne due insieme e fare le diagonali.
const el = (c, t) => { const d = document.createElement('div'); d.className = c; if (t) d.textContent = t; return d; };
const CROSS = `<svg viewBox="-100 -100 200 200" aria-hidden="true"><circle r="98" class="well"/><path class="cross" d="M-30-88q0-8 8-8h44q8 0 8 8v58h58q8 0 8 8v44q0 8-8 8h-58v58q0 8-8 8h-44q-8 0-8-8v-58h-58q-8 0-8-8v-44q0-8 8-8h58z"/><path class="tick" data-d="4" d="M0-80l11 17h-22z"/><path class="tick" data-d="5" d="M0 80l11-17h-22z"/><path class="tick" data-d="6" d="M-80 0l17-11v22z"/><path class="tick" data-d="7" d="M80 0l-17-11v22z"/><circle r="13" class="dimple"/></svg>`;

export class TouchPad {
  constructor(layer, sys, send) {
    Object.assign(this, { layer, sys, send, touches: new Map(), down: new Set(), items: [] });
    this.dpad = el('dpad'); this.dpad.innerHTML = CROSS; layer.append(this.dpad);
    this.build(sys);
    const on = (t, f) => layer.addEventListener(t, f, { passive: false });
    const each = f => e => { e.preventDefault(); for (const t of e.changedTouches) f(t.identifier, t.clientX, t.clientY); this.update(); };
    on('touchstart', each((id, x, y) => this.start(id, x, y)));
    on('touchmove', each((id, x, y) => this.move(id, x, y)));
    on('touchend', each(id => this.touches.delete(id))); on('touchcancel', each(id => this.touches.delete(id)));
    // mouse, per provarlo al computer
    on('mousedown', e => { this.start('m', e.clientX, e.clientY); this.update(); });
    addEventListener('mousemove', e => { if (this.touches.has('m')) { this.move('m', e.clientX, e.clientY); this.update(); } });
    addEventListener('mouseup', () => { if (this.touches.delete('m')) this.update(); });
  }
  build(sys) {
    this.sys = sys; this.items.forEach(b => b.n.remove()); this.items = [];
    const add = (b, kind) => { const n = el(`key ${kind} ${b.c || ''}`, b.l); n.dataset.id = b.id; this.layer.append(n); this.items.push({ ...b, kind, n }); };
    sys.face.forEach(b => add(b, 'face')); (sys.top || []).forEach(b => add(b, 'shoulder')); sys.mid.forEach(b => add(b, 'pill'));
  }
  start(id, x, y) {
    const d = this.D;
    if (Math.hypot(x - d.x, y - d.y) < d.s * .72) { this.touches.set(id, { kind: 'dpad', x, y }); return; }
    let best = null, bd = 1e9;
    for (const b of this.items) {
      const dx = Math.max(0, Math.abs(x - b.cx) - b.hw), dy = Math.max(0, Math.abs(y - b.cy) - b.hh), k = Math.hypot(dx, dy);
      if (k < bd) { bd = k; best = b; }
    }
    if (best && bd < Math.max(20, best.hh * .8)) this.touches.set(id, { kind: best.kind, b: best, x, y });
  }
  move(id, x, y) { const t = this.touches.get(id); if (t) { t.x = x; t.y = y; } }
  update() {
    const now = new Set();
    for (const t of this.touches.values()) {
      if (t.kind === 'dpad') {
        const dx = t.x - this.D.x, dy = t.y - this.D.y;
        if (Math.hypot(dx, dy) < this.D.s * .09) continue;
        // direzioni dritte 54°, diagonali 36°: meno diagonali involontarie
        const a = Math.abs(Math.atan2(Math.abs(dy), Math.abs(dx))) * 180 / Math.PI;
        if (a < 63) now.add(dx > 0 ? 7 : 6);
        if (a > 27) now.add(dy > 0 ? 5 : 4);
      } else if (t.kind === 'face') {
        const f = this.items.filter(b => b.kind === 'face').map(b => ({ b, k: Math.hypot(t.x - b.cx, t.y - b.cy) / b.hw })).sort((p, q) => p.k - q.k);
        if (f[0]?.k < 2) now.add(f[0].b.id);
        if (f[1] && f[1].k < 1.6 && f[1].k - f[0].k < .38) now.add(f[1].b.id);
      } else now.add(t.b.id);
    }
    for (const i of this.down) if (!now.has(i)) this.set(i, 0);
    for (const i of now) if (!this.down.has(i)) this.set(i, 1);
    this.down = now;
  }
  set(i, v) {
    this.send(i, v); if (v) this.onpress?.();
    for (const b of this.items) if (b.id === i) b.n.classList.toggle('on', !!v);
    if (i >= 4 && i <= 7) this.dpad.classList.toggle('d' + i, !!v);
  }
  release() { this.touches.clear(); this.update(); }

  // Calcola schermo e comandi per qualunque dimensione e orientamento.
  layout(W, H, ins, aspect, { size, wide }) {
    const k = size / 100, portrait = H > W, sys = this.sys, out = {};
    const fit = (w, h) => { const s = Math.min(w / aspect, h); return [Math.floor(s * aspect), Math.floor(s)]; };
    const wf = sys.wide ? 1.2 : 1;
    let S, dx, fx, cy, shY, pillY, sh, shW;
    if (portrait) {
      const tablet = W > 600, gap = tablet ? 20 : 0;
      const [sw, shh] = fit(W - gap * 2, (H - ins.t - ins.b) * (aspect < 1 ? .55 : tablet ? .56 : .5));
      const top = ins.t + (tablet ? 16 : 0);
      out.screen = { x: (W - sw) / 2, y: top, w: sw, h: shh };
      const y0 = top + shh, area = H - ins.b - y0;
      S = Math.min(W * (sys.wide ? .4 : .43), area * .5, 230) * Math.min(k, 1.15);
      sh = tablet ? 52 : 42; shW = sys.top?.length > 2 ? S * .47 : S * .8;
      const m = Math.max(14, tablet ? W * .07 : W * .035);
      dx = m + S / 2; fx = W - m - S * wf / 2;
      out.util = { y: y0 + 14, l: m, r: m };
      const rowTop = y0 + 14 + 36 + (sys.top ? 12 + sh : 0), rowBot = H - ins.b - (tablet ? 90 : 62);
      cy = Math.max(rowTop + S / 2 + 10, Math.min((rowTop + rowBot) / 2, rowBot - S / 2 - 6));
      shY = Math.max(y0 + 62 + sh / 2, cy - S / 2 - 20 - sh / 2);
      pillY = Math.min(H - ins.b - 28, cy + S / 2 + (tablet ? 60 : 46));
      this.pills(W / 2, pillY, W);
    } else {
      const tablet = H > 560, inl = Math.max(ins.l, 10), inr = Math.max(ins.r, 10);
      S = Math.min(tablet ? 190 : 150, Math.max(116, H * .37)) * k;
      const gut = S * wf + (tablet ? 28 : 12);
      const avail = wide ? W : W - 2 * (gut + Math.max(inl, inr));
      const [sw, shh] = fit(Math.max(avail, W * .4), H - (tablet ? ins.t + ins.b : 0));
      out.screen = { x: (W - sw) / 2, y: (H - shh) / 2, w: sw, h: shh };
      const m = tablet ? 14 : 6;
      dx = inl + m + S / 2 + (S * wf - S) / 2 * (tablet ? 1 : 0); fx = W - inr - m - S * wf / 2;
      sh = tablet ? 50 : 40; shW = sys.top?.length > 2 ? S * .47 : S * .86;
      const pill = 30, top = Math.max(ins.t, 8), bot = H - Math.max(ins.b, 10);
      const blockAbove = 34 + 10 + (sys.top ? sh + 10 : 0), total = blockAbove + S + 16 + pill;
      const y0 = Math.max(top, tablet ? H * .6 - S / 2 - blockAbove : (top + bot - total) / 2);
      shY = y0 + sh / 2;
      out.util = { y: y0 + (sys.top ? sh + 10 : 0), l: dx - 26, r: W - fx - 26 };
      cy = Math.min(y0 + blockAbove + S / 2, bot - pill - 12 - S / 2);
      pillY = Math.min(cy + S / 2 + 16 + pill / 2, bot - pill / 2);
      const ps = this.items.filter(b => b.kind === 'pill');
      if (ps.length === 3) { // arcade: gettone a sinistra, 1P e 2P a destra
        const w = Math.max(60, (S * wf - 6) / 2); this.place(ps[0], dx, pillY, 78, pill);
        this.place(ps[1], fx - w / 2 - 3, pillY, w, pill); this.place(ps[2], fx + w / 2 + 3, pillY, w, pill);
      } else ps.forEach((b, i) => this.place(b, ps.length > 1 && !i ? dx : fx, pillY, 78, pill));
    }
    this.D = { x: dx, y: cy, s: S };
    Object.assign(this.dpad.style, { left: dx - S / 2 + 'px', top: cy - S / 2 + 'px', width: S + 'px', height: S + 'px' });
    for (const b of this.items) if (b.kind === 'face') this.place(b, fx + b.x * S / 2 * wf, cy + b.y * S / 2 * wf, b.r * S * wf, b.r * S * wf);
    for (const side of ['l', 'r']) {
      const g = this.items.filter(b => b.side === side), c = side === 'l' ? dx : fx;
      g.forEach((b, i) => this.place(b, g.length > 1 ? c + (i ? 1 : -1) * (shW / 2 + 4) : c, shY, shW, sh));
    }
    return out;
  }
  pills(cx, y) {
    const p = this.items.filter(b => b.kind === 'pill'), w = 84, g = 16;
    p.forEach((b, i) => this.place(b, cx + (i - (p.length - 1) / 2) * (w + g), y, w, 34));
  }
  place(b, cx, cy, w, h) {
    Object.assign(b, { cx, cy, hw: w / 2, hh: h / 2 });
    Object.assign(b.n.style, { left: cx - w / 2 + 'px', top: cy - h / 2 + 'px', width: w + 'px', height: h + 'px', fontSize: b.kind === 'face' ? Math.max(13, w * .36) + 'px' : '' });
  }
}

// Controller Bluetooth (PlayStation, Xbox, 8BitDo, Backbone...), fino a 4 giocatori.
const MAP = { 0: 0, 1: 8, 2: 1, 3: 9, 4: 10, 5: 11, 6: 12, 7: 13, 8: 2, 9: 3, 12: 4, 13: 5, 14: 6, 15: 7 };
export function gamepads(send, onChange, onMenu) {
  const prev = {}; let n = 0;
  const tick = () => {
    requestAnimationFrame(tick);
    const list = [...(navigator.getGamepads?.() || [])].filter(Boolean);
    if (list.length !== n) {
      for (let p = list.length; p < n; p++) for (const i in prev[p] || {}) if (prev[p][i]) { send(+i, 0, p); prev[p][i] = 0; }
      n = list.length; onChange(n);
    }
    list.slice(0, 4).forEach((g, p) => {
      const now = {}, was = prev[p] ||= {};
      for (const b in MAP) if (g.buttons[b]?.pressed) now[MAP[b]] = 1;
      const [x = 0, y = 0] = g.axes;
      if (x < -.5) now[6] = 1; if (x > .5) now[7] = 1; if (y < -.5) now[4] = 1; if (y > .5) now[5] = 1;
      for (let i = 0; i < 14; i++) if (!!now[i] !== !!was[i]) send(i, now[i] ? 1 : 0, p);
      const m = !!g.buttons[10]?.pressed; if (m && !was.m) onMenu(); now.m = m;
      prev[p] = now;
    });
  };
  tick();
}
