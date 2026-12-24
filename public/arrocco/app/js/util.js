// Funzioni comuni: DOM, notazione, valutazioni, aperture.
import { Chess } from '../lib/chess.js';
export { Chess };
export const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const h = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const other = c => c === 'w' ? 'b' : 'w';
export const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
export const NOME = { p: 'pedone', n: 'cavallo', b: 'alfiere', r: 'torre', q: 'donna', k: 're' };
export const ART = { p: 'un pedone', n: 'un cavallo', b: 'un alfiere', r: 'una torre', q: 'la donna', k: 'il re' };
export const IL = { p: 'il pedone', n: 'il cavallo', b: "l'alfiere", r: 'la torre', q: 'la donna', k: 'il re' };

let notation = 'it';
export const setNotation = n => { notation = n; };
const IT = { K: 'R', Q: 'D', R: 'T', B: 'A', N: 'C' };
const FIG = { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘' };
export const san = s => notation === 'en' ? s : String(s).replace(/[KQRBN]/g, c => (notation === 'fig' ? FIG : IT)[c]);

export const uciOf = m => m.from + m.to + (m.promotion || '');
export const mv = u => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
export const epd = fen => fen.split(' ').slice(0, 3).join(' ');
export function load(fen) { return new Chess(fen, { skipValidation: true }); }
export function tryMove(c, m) { try { return c.move(typeof m === 'string' && /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m) ? mv(m) : m); } catch { return null; } }

/** Da una lista di mosse UCI a SAN leggibile, con i numeri di mossa. */
export function pvSan(fen, pv, max = 8) {
  const c = load(fen), out = [];
  for (const u of pv.slice(0, max)) {
    const n = c.moveNumber(), t = c.turn(), m = tryMove(c, u); if (!m) break;
    out.push((t === 'w' ? n + '. ' : out.length ? '' : n + '… ') + san(m.san));
  }
  return out.join(' ');
}

// Punteggi: sempre dal punto di vista del bianco. {cp} oppure {mate}
export const toCp = e => !e ? 0 : e.mate != null ? (e.mate > 0 || Object.is(e.mate, 0) && e.win === 'w' ? 10000 : -10000) - 0 : e.cp;
export const winPct = e => { const cp = clamp(toCp(e), -1500, 1500); return e && e.mate != null ? (cp > 0 ? 100 : 0) : 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1); };
export const fmtEval = e => !e ? '0.0' : e.over ? e.over : e.mate != null ? (e.mate < 0 ? '−' : '') + 'M' + Math.abs(e.mate) : (e.cp > 0 ? '+' : e.cp < 0 ? '−' : '') + (Math.abs(e.cp) / 100).toFixed(Math.abs(e.cp) >= 1000 ? 0 : 1);

/** Valutazione di una posizione già finita. */
export function terminal(c) {
  if (c.isCheckmate()) return { mate: 0, win: other(c.turn()), over: c.turn() === 'w' ? '0-1' : '1-0' };
  if (c.isStalemate() || c.isInsufficientMaterial()) return { cp: 0, over: '½' };
  return null;
}

/** Cambio statico: quanto guadagna il colore side catturando sulla casa sq (attacchi, raggi X e inchiodature). */
export function see(fen, sq, side) {
  const c = load(fen); side ||= c.turn();
  const go = (who, d) => {
    const t = c.get(sq); if (!t || d > 12) return 0;
    const from = c.attackers(sq, who).sort((a, b) => (VAL[c.get(a).type] || 20) - (VAL[c.get(b).type] || 20));
    for (const f of from) {
      const p = c.get(f); c.remove(f); c.remove(sq); c.put(p, sq); const k = c.findPiece({ type: 'k', color: who })[0];
      const ok = !k || !c.isAttacked(k, other(who)), g = ok ? VAL[t.type] - go(other(who), d + 1) : 0;
      c.remove(sq); c.put(t, sq); c.put(p, f); if (ok) return Math.max(0, g);
    }
    return 0;
  };
  return go(side, 0);
}
/** Pezzi di colore col che l'avversario può vincere, dal più prezioso. */
export function hanging(fen, col) {
  const c = load(fen), op = other(col), out = [];
  for (const r of c.board()) for (const p of r) if (p && p.color === col && p.type !== 'k' && c.isAttacked(p.square, op)) { const g = see(fen, p.square, op); if (g > 0) out.push({ sq: p.square, type: p.type, gain: g }); }
  return out.sort((a, b) => b.gain - a.gain);
}
export function material(c) {
  const n = { w: {}, b: {} }; let d = 0;
  for (const row of c.board()) for (const p of row) if (p) { n[p.color][p.type] = (n[p.color][p.type] || 0) + 1; d += (p.color === 'w' ? 1 : -1) * VAL[p.type]; }
  return { n, diff: d };
}
export function phase(c) { let s = 0; for (const r of c.board()) for (const p of r) if (p && 'nbrq'.includes(p.type)) s += VAL[p.type]; return s <= 26 ? 'finale' : c.moveNumber() <= 11 ? 'apertura' : 'mediogioco'; }

// Aperture (dataset lichess-org/chess-openings, CC0)
let ops;
export function openings() {
  return ops ||= fetch('data/openings.csv').then(r => r.text()).then(t => {
    const list = t.trim().split('\n').slice(1).map(l => { const [eco, name, moves, pos] = l.split('|'); return { eco, name, moves, pos }; });
    const byPos = new Map(); for (const o of list) byPos.set(o.pos, o);
    return { list, byPos };
  }).catch(() => ({ list: [], byPos: new Map() }));
}
export const tradNome = n => n; // i nomi restano quelli internazionali

export function fmtClock(ms) {
  ms = Math.max(0, ms); const s = Math.floor(ms / 1000), m = Math.floor(s / 60);
  return ms < 10000 ? `0:0${s}.${Math.floor(ms % 1000 / 100)}` : `${m}:${String(s % 60).padStart(2, '0')}`;
}
export const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;

/** Posizione di partenza casuale in stile 960 (senza arrocco). */
export function fen960() {
  const a = Array(8).fill(null), free = () => a.map((x, i) => x ? -1 : i).filter(i => i >= 0);
  a[pick([0, 2, 4, 6])] = 'b'; a[pick([1, 3, 5, 7])] = 'b'; a[pick(free())] = 'q'; a[pick(free())] = 'n'; a[pick(free())] = 'n';
  const [x, y, z] = free(); a[x] = 'r'; a[y] = 'k'; a[z] = 'r';
  const r = a.join(''); return `${r}/pppppppp/8/8/8/8/PPPPPPPP/${r.toUpperCase()} w - - 0 1`;
}
