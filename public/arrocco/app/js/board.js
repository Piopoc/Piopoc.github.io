// Scacchiera: disegno, trascinamento, tocco, frecce, promozione.
import { load, h, $, uciOf } from './util.js';
import { S, set } from './state.js';
import { sound } from './sound.js';

export const BOARDS = {
  prugna: ['Prugna', '#efe1ea', '#93618a'], noce: ['Noce', '#ecd3ac', '#a9713f'], oceano: ['Oceano', '#dfe9f2', '#5684ab'],
  marmo: ['Marmo', '#f0efec', '#8d9299'], corallo: ['Corallo', '#ffe6dc', '#e07a5f'], bosco: ['Bosco', '#e6e8d0', '#6d8a5b'],
  notte: ['Notte', '#8089a0', '#3d455c'], ghiaccio: ['Ghiaccio', '#f3fafc', '#9cc3d2'], sabbia: ['Sabbia', '#f6ead0', '#cfae78'],
  lavanda: ['Lavanda', '#edeafb', '#8c7cc3'], inchiostro: ['Inchiostro', '#ffffff', '#b9b9bd'], ciliegia: ['Ciliegia', '#f7dcd9', '#a33b47'],
};
export const PIECES = { avorio: 'Avorio', cburnett: 'Classici', merida: 'Merida', chessnut: 'Tornio', fantasy: 'Fantasia', celtic: 'Celtici', spatial: 'Spaziali', rhosgfx: 'Tondi', 'kiwen-suwi': 'Moderni' };
const cache = {};
export function pieceSet(name) {
  return cache[name] ||= fetch(`pieces/${name}.json`).then(r => r.json()).then(o => {
    for (const k in o) o[k] = `url("data:image/svg+xml,${encodeURIComponent(o[k])}")`; return o;
  }).catch(() => { delete cache[name]; return {}; });
}
let current = {};
export async function applyPieces(name) {
  current = await pieceSet(name); let st = $('#pezzi-css'); if (!st) { st = document.createElement('style'); st.id = 'pezzi-css'; document.head.append(st); }
  st.textContent = Object.entries(current).map(([k, u]) => `.pc.${k}{background-image:${u}}`).join('');
}
const F = 'abcdefgh';

export class Board {
  /** o: {fen, flip, color:'w'|'b'|'both'|null, onMove(uci, move), free:bool} */
  constructor(host, o = {}) {
    this.o = o; this.flip = !!o.flip; this.color = o.color ?? null; this.pcs = []; this.arr = []; this.marks = []; this.pre = null;
    this.el = h(`<div class="board" role="application" aria-label="Scacchiera"><div class="hl"></div><div class="crd" aria-hidden="true"></div><div class="onde"></div><div class="pcs"></div><svg class="arr" viewBox="0 0 800 800" aria-hidden="true"></svg><div class="dots"></div></div>`);
    host.append(this.el); this.L = k => $('.' + k, this.el);
    this.el.addEventListener('pointerdown', e => this.down(e)); this.el.addEventListener('pointermove', e => this.move(e));
    this.el.addEventListener('pointerup', e => this.up(e)); this.el.addEventListener('pointercancel', () => this.drop());
    this.el.addEventListener('contextmenu', e => e.preventDefault());
    this.set(o.fen || '8/8/8/8/8/8/8/8 w - - 0 1', { anim: false }); this.drawCoords();
  }
  xy(sq) { let x = F.indexOf(sq[0]), y = 8 - +sq[1]; return this.flip ? [7 - x, 7 - y] : [x, y]; }
  at(e) {
    const r = this.el.getBoundingClientRect(); let x = Math.floor((e.clientX - r.left) / r.width * 8), y = Math.floor((e.clientY - r.top) / r.height * 8);
    if (x < 0 || y < 0 || x > 7 || y > 7) return null; if (this.flip) { x = 7 - x; y = 7 - y; } return F[x] + (8 - y);
  }
  place(p) { const [x, y] = this.xy(p.sq); p.el.style.transform = `translate(${x * 100}%,${y * 100}%)${p.giu ? ' rotate(78deg)' : ''}`; }
  set(fen, { anim = true, last = null, quiet = false } = {}) {
    this.fen = fen; this.c = load(fen); this.last = last; this.sel = null;
    const want = []; for (const row of this.c.board()) for (const p of row) if (p) want.push({ sq: p.square, k: p.color + p.type.toUpperCase() });
    const old = this.pcs, keep = [], rest = [];
    for (const w of want) { const i = old.findIndex(p => p.sq === w.sq && p.k === w.k); if (i >= 0) keep.push(old.splice(i, 1)[0]); else rest.push(w); }
    const D = (a, b) => Math.hypot(a.charCodeAt(0) - b.charCodeAt(0), a[1] - b[1]);
    const ms = anim ? set().anim : 0; this.el.style.setProperty('--an', ms + 'ms');
    for (const w of rest) {
      let b = -1, bd = 99; old.forEach((p, i) => { const same = p.k === w.k || (last && p.sq === last[0] && w.sq === last[1]); if (same && D(p.sq, w.sq) < bd) { bd = D(p.sq, w.sq); b = i; } });
      if (b >= 0) { const p = old.splice(b, 1)[0]; if (p.k !== w.k) { p.el.className = 'pc ' + w.k; p.k = w.k; } p.sq = w.sq; p.el.classList.add('mv'); this.place(p); keep.push(p); }
      else { const el = h(`<div class="pc ${w.k}"></div>`); const p = { ...w, el }; this.L('pcs').append(el); this.place(p); keep.push(p); }
    }
    old.forEach(p => { if (ms) { p.el.classList.add('out'); setTimeout(() => p.el.remove(), ms); } else p.el.remove(); });
    this.pcs = keep; setTimeout(() => keep.forEach(p => p.el.classList.remove('mv')), ms + 30);
    this.paint(); this.scacco(anim);
  }
  /** Lo scacco si vede: il re trema, chi dà scacco si illumina; col matto il re cade. */
  scacco(anim) {
    for (const p of this.pcs) if (p.giu) { p.giu = false; this.place(p); }
    const k = this.c.isCheck() && this.c.findPiece({ type: 'k', color: this.c.turn() })[0]; if (!k) { this.sk = null; return; }
    const nuovo = this.sk !== this.fen, re = this.pcs.find(p => p.sq === k), matto = this.c.isCheckmate(), an = set().anim, calmo = matchMedia('(prefers-reduced-motion:reduce)').matches; this.sk = this.fen; if (!re) return;
    if (matto) { re.giu = true; this.place(re); } if (!anim || !nuovo || calmo) return;
    const muovi = (p, f, o) => { const [x, y] = this.xy(p.sq), b = `translate(${x * 100}%,${y * 100}%)`; p.el.animate?.(f.map(([at, t]) => ({ offset: at, transform: `${b} ${t}` })), { delay: an, fill: matto && p === re ? 'backwards' : 'none', ...o }); };
    const chi = this.c.attackers(k, this.c.turn() === 'w' ? 'b' : 'w'); this.L('onde').innerHTML = this.sqDiv(k, 'onda') + chi.map(q => this.sqDiv(q, 'onda da')).join('');
    clearTimeout(this.to); this.to = setTimeout(() => { this.L('onde').innerHTML = ''; }, 1500 + an);
    for (const p of this.pcs) if (chi.includes(p.sq)) muovi(p, [[0, 'scale(1)'], [.5, 'scale(1.16)'], [1, 'scale(1)']], { duration: 420 });
    muovi(re, matto ? [[0, 'rotate(0deg)'], [.25, 'rotate(-10deg)'], [.8, 'rotate(84deg)'], [1, 'rotate(78deg)']] : [0, -11, 11, -9, 7, 0].map((g, i) => [i / 5, `rotate(${g}deg)`]), { duration: matto ? 750 : 520, easing: 'ease-in-out' });
  }
  setFlip(f) { if (f === this.flip) return; this.flip = f; this.el.style.setProperty('--an', '0ms'); this.pcs.forEach(p => this.place(p)); this.drawCoords(); this.paint(); this.drawArrows(); }
  drawCoords() {
    const m = set().coords; let s = ''; this.el.dataset.coords = m;
    if (m !== 'no') for (let i = 0; i < 8; i++) {
      const f = this.flip ? 7 - i : i, dk = (i + 7) % 2 === 1;
      s += `<i style="left:${i * 12.5}%;top:87.5%" class="f ${i % 2 ? 'd' : 'l'}">${F[f]}</i><i style="left:0;top:${i * 12.5}%" class="r ${i % 2 ? 'l' : 'd'}">${this.flip ? i + 1 : 8 - i}</i>`;
    }
    this.L('crd').innerHTML = s;
  }
  sqDiv(sq, cls, inner = '') { const [x, y] = this.xy(sq); return `<b class="${cls}" style="left:${x * 12.5}%;top:${y * 12.5}%">${inner}</b>`; }
  paint() {
    let s = ''; if (this.last && set().last) s += this.last.map(q => this.sqDiv(q, 'last')).join('');
    if (this.pre) s += [this.pre.slice(0, 2), this.pre.slice(2, 4)].map(q => this.sqDiv(q, 'prem')).join('');
    for (const [q, c] of this.marks) s += this.sqDiv(q, 'mark ' + (c || ''));
    if (this.sel) s += this.sqDiv(this.sel, 'sel');
    const k = this.c.findPiece({ type: 'k', color: this.c.turn() })[0]; if (k && this.c.isCheck()) s += this.sqDiv(k, 'chk');
    this.L('hl').innerHTML = s; let d = '';
    if (this.sel && set().legal) for (const m of this.dests(this.sel)) d += this.sqDiv(m, this.c.get(m) ? 'ring' : 'dot');
    if (this.badge) d += this.sqDiv(this.badge[0], 'bdg ' + this.badge[1], this.badge[2]);
    this.L('dots').innerHTML = d;
  }
  dests(sq) {
    if (this.o.dests) return this.o.dests(sq);
    const p = this.c.get(sq); if (!p || p.color !== this.c.turn()) return [];
    return [...new Set(this.c.moves({ square: sq, verbose: true }).map(m => m.to))];
  }
  /** Re scelto e poi torre toccata: è un arrocco, se è legale. */
  torre(k, t) { const a = this.c.get(k), b = this.c.get(t); return !this.o.dests && this.myTurn() && a?.type === 'k' && b?.type === 'r' && a.color === b.color && this.c.moves({ square: k, verbose: true }).some(m => m.san.startsWith('O') && m.to[0] === (t[0] > k[0] ? 'g' : 'c')); }
  mine(sq) { const p = this.c.get(sq); return p && (this.color === 'both' ? p.color === this.c.turn() : p.color === this.color); }
  myTurn() { return this.color === 'both' || this.color === this.c.turn(); }
  down(e) {
    if (e.button > 0 || this.promo) return; const sq = this.at(e); if (!sq) return;
    this.o.onTap?.(sq); if (!this.color) return;
    if (this.pre) { this.pre = null; this.paint(); }
    if (this.sel && this.torre(this.sel, sq)) { const f = this.sel; this.sel = null; this.paint(); return this.attempt(f, sq); }
    if (this.sel && this.sel !== sq && !(this.mine(sq) && !this.dests(this.sel).includes(sq))) { const f = this.sel; this.sel = null; this.paint(); return this.attempt(f, sq); }
    if (!this.mine(sq)) { this.sel = null; return this.paint(); }
    e.preventDefault(); this.was = this.sel === sq; this.sel = sq; this.paint();
    const p = this.pcs.find(x => x.sq === sq); this.drag = { p, sq, x: e.clientX, y: e.clientY, on: false }; try { this.el.setPointerCapture(e.pointerId); } catch { }
  }
  move(e) {
    const d = this.drag; if (!d) return; if (!d.on && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return;
    d.on = true; const r = this.el.getBoundingClientRect(), z = r.width / 8; d.p.el.classList.add('drag');
    const lift = e.pointerType === 'touch' ? z * .55 : 0;
    d.p.el.style.transform = `translate(${e.clientX - r.left - z / 2}px,${e.clientY - r.top - z / 2 - lift}px) scale(${lift ? 1.5 : 1.08})`;
    const q = this.at(e); let o = $('.over', this.L('hl')); if (!q) return o?.remove(); if (!o) { o = document.createElement('b'); o.className = 'over'; this.L('hl').append(o); }
    const [x, y] = this.xy(q); o.style.left = x * 12.5 + '%'; o.style.top = y * 12.5 + '%';
  }
  drop() { const d = this.drag; this.drag = null; if (d) { d.p.el.classList.remove('drag'); this.place(d.p); } $('.over', this.L('hl'))?.remove(); return d; }
  up(e) {
    const d = this.drop(); if (!d) return; const sq = this.at(e);
    if (d.on) { this.sel = null; this.paint(); if (sq && sq !== d.sq) this.attempt(d.sq, sq, true); }
    else if (this.was) { this.sel = null; this.paint(); }
  }
  async attempt(from, to, dragged) {
    if (!this.myTurn()) { if (set().premove && this.o.premove) { this.pre = from + to; this.paint(); } return; }
    if (this.o.dests) { if (this.o.dests(from).includes(to)) this.o.onMove(from + to, null, dragged); return; }
    // toccare la torre per arroccare
    const k = this.c.get(from), t = this.c.get(to); if (k?.type === 'k' && t?.type === 'r' && t.color === k.color) to = (to[0] > from[0] ? 'g' : 'c') + from[1];
    const ms = this.c.moves({ square: from, verbose: true }).filter(m => m.to === to); if (!ms.length) return;
    let m = ms[0]; if (m.promotion) { const q = set().autoq ? 'q' : await this.choose(to, m.color); if (!q) return; m = ms.find(x => x.promotion === q); }
    if (dragged) this.pcs.find(p => p.sq === from)?.el.classList.add('nomv');
    this.o.onMove?.(uciOf(m), m, dragged); this.pcs.forEach(p => p.el.classList.remove('nomv'));
  }
  /** Esegue la premossa se è legale; ritorna l'uci. */
  takePre() { const p = this.pre; this.pre = null; if (!p) return null; const m = this.c.moves({ verbose: true }).find(m => m.from + m.to === p && (!m.promotion || m.promotion === 'q')); this.paint(); return m ? uciOf(m) : null; }
  choose(sq, col) {
    return new Promise(ok => {
      const [x, y] = this.xy(sq), up = y > 3; const el = h(`<div class="promo"><div style="left:${x * 12.5}%;${up ? 'bottom:0' : 'top:0'}">${(up ? ['b', 'r', 'n', 'q'] : ['q', 'n', 'r', 'b']).map(t => `<button data-t="${t}" aria-label="${t}" class="pc ${col + t.toUpperCase()}"></button>`).join('')}</div></div>`);
      this.promo = el; this.el.append(el); const end = v => { el.remove(); this.promo = null; ok(v); };
      setTimeout(() => el.addEventListener('click', e => { e.stopPropagation(); end(e.target.dataset.t || null); }), 30);
    });
  }
  arrows(a = []) { this.arr = a.filter(Boolean).map(x => typeof x === 'string' ? [x, ''] : x); this.drawArrows(); }
  drawArrows() {
    this.L('arr').innerHTML = this.arr.map(([u, c]) => {
      const P = q => { const [x, y] = this.xy(q); return [x * 100 + 50, y * 100 + 50]; }, [x1, y1] = P(u.slice(0, 2)), [x2, y2] = P(u.slice(2, 4));
      const d = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / d, uy = (y2 - y1) / d, ex = x2 - ux * 12, ey = y2 - uy * 12, bx = ex - ux * 42, by = ey - uy * 42, t = d < 150 ? 6 : 28, sx = x1 + ux * t, sy = y1 + uy * t;
      return `<g class="ar ${c}"><line x1="${sx}" y1="${sy}" x2="${bx + ux * 4}" y2="${by + uy * 4}"/><path d="M${ex} ${ey}L${bx - uy * 28} ${by + ux * 28}L${bx + uy * 28} ${by - ux * 28}Z"/></g>`;
    }).join('');
  }
  mark(m = []) { this.marks = m.map(x => typeof x === 'string' ? [x, ''] : x); this.paint(); }
  setBadge(b) { this.badge = b; this.paint(); }
  shake() { this.el.classList.remove('shake'); void this.el.offsetWidth; this.el.classList.add('shake'); }
}
/** Suono adatto a una mossa appena giocata. */
export function moveSound(c, m) { sound(c.isGameOver() ? 'fine' : c.isCheck() ? 'scacco' : m.captured ? 'cattura' : m.san?.startsWith('O') ? 'arrocco' : m.promotion ? 'promo' : 'mossa'); }
/** Miniatura statica. */
export function mini(fen, flip, last) {
  const c = load(fen); let s = ''; const xy = sq => { let x = F.indexOf(sq[0]), y = 8 - +sq[1]; return flip ? [7 - x, 7 - y] : [x, y]; };
  if (last) for (const q of last) { const [x, y] = xy(q); s += `<b class="last" style="left:${x * 12.5}%;top:${y * 12.5}%"></b>`; }
  for (const r of c.board()) for (const p of r) if (p) { const [x, y] = xy(p.square); s += `<div class="pc ${p.color + p.type.toUpperCase()}" style="transform:translate(${x * 100}%,${y * 100}%)"></div>`; }
  return `<div class="board mini" aria-hidden="true"><div class="hl">${s}</div></div>`;
}
