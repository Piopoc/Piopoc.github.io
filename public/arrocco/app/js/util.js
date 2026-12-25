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
export const fmtEval = e => !e || e.mate == null && !e.over && Math.abs(e.cp) < 5 ? '0.0' : e.over ? e.over : e.mate != null ? (e.mate < 0 ? '−' : '') + 'M' + Math.abs(e.mate) : (e.cp > 0 ? '+' : e.cp < 0 ? '−' : '') + (Math.abs(e.cp) / 100).toFixed(Math.abs(e.cp) >= 1000 ? 0 : 1);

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
    const list = t.trim().split('\n').slice(1).map(l => { const [eco, name, moves, pos] = l.split('|'); return { eco, en: name, get name() { const v = nomeOp(name); Object.defineProperty(this, 'name', { value: v }); return v; }, moves, pos }; });
    const byPos = new Map(); for (const o of list) byPos.set(o.pos, o);
    return { list, byPos };
  }).catch(() => ({ list: [], byPos: new Map() }));
}
/** Virgola nei numeri mostrati a chi legge. */
export const dec = x => String(x).replace('.', ',');
// Nomi delle aperture in italiano: prima le famiglie note, poi le forme regolari. I nomi propri restano.
const FAM = { 'Sicilian Defense': 'Difesa Siciliana', 'French Defense': 'Difesa Francese', 'Ruy Lopez': 'Partita Spagnola', 'Italian Game': 'Partita Italiana', 'Scotch Game': 'Partita Scozzese', 'Vienna Game': 'Partita Viennese', 'Four Knights Game': 'Partita dei quattro cavalli', 'Three Knights Opening': 'Partita dei tre cavalli', 'Center Game': 'Partita del centro', "King's Pawn Game": 'Partita di Re', "Queen's Pawn Game": 'Partita di Donna', "Bishop's Opening": "Apertura d'Alfiere", 'English Opening': 'Partita Inglese', 'Catalan Opening': 'Partita Catalana', 'Bird Opening': 'Apertura Bird', 'Polish Opening': 'Apertura Polacca', 'Hungarian Opening': 'Apertura Ungherese', "Queen's Gambit": 'Gambetto di Donna', "King's Gambit": 'Gambetto di Re', "Bishop's Gambit": "Gambetto d'Alfiere", 'Vienna Gambit': 'Gambetto Viennese', 'Scotch Gambit': 'Gambetto Scozzese', 'Danish Gambit': 'Gambetto Danese', 'Latvian Gambit': 'Gambetto Lettone', 'Portuguese Gambit': 'Gambetto Portoghese', 'Wing Gambit': "Gambetto d'ala", "King's Indian Defense": 'Difesa Est-Indiana', "King's Indian Attack": 'Attacco Est-Indiano', "Queen's Indian Defense": 'Difesa Ovest-Indiana', 'Nimzo-Indian Defense': 'Difesa Nimzo-Indiana', 'Bogo-Indian Defense': 'Difesa Bogo-Indiana', 'Old Indian Defense': 'Difesa Vecchia Indiana', 'Indian Defense': 'Difesa Indiana', 'Anglo-Indian Defense': 'Difesa Anglo-Indiana', 'Dutch Defense': 'Difesa Olandese', 'Slav Defense': 'Difesa Slava', 'Semi-Slav Defense': 'Difesa Semi-Slava', 'Scandinavian Defense': 'Difesa Scandinava', "Petrov's Defense": 'Difesa Russa', 'Two Knights Defense': 'Difesa dei due cavalli', 'Modern Defense': 'Difesa Moderna', 'Berlin Defense': 'Difesa Berlinese', 'Classical Defense': 'Difesa Classica', 'Orthodox Defense': 'Difesa Ortodossa', 'Open Defense': 'Difesa Aperta', 'Closed Defense': 'Difesa Chiusa', 'Accelerated Dragon': 'Dragone accelerato', 'London System': 'Sistema Londra', 'Main Line': 'linea principale', 'Four Pawns Attack': 'attacco dei quattro pedoni', 'English Attack': 'attacco inglese', 'Yugoslav Attack': 'attacco jugoslavo', 'Austrian Attack': 'attacco austriaco', 'Poisoned Pawn Variation': 'variante del pedone avvelenato', 'Closed': 'chiusa', 'Open': 'aperta', 'Classical': 'classica', 'Sicilian': 'siciliana', 'Black Knights Tango': 'Tango dei cavalli neri' };
const AGG = { Classical: 'classica', Exchange: 'di cambio', Advance: 'di spinta', Fianchetto: 'del fianchetto', Symmetrical: 'simmetrica', Normal: 'normale', Modern: 'moderna', Dragon: 'del Dragone', Spanish: 'spagnola', 'Four Knights': 'dei quattro cavalli', 'Three Knights': 'dei tre cavalli', 'Two Knights': 'dei due cavalli', Orthodox: 'ortodossa', Scandinavian: 'scandinava', Retreat: 'della ritirata', Positional: 'posizionale', Russian: 'russa', Czech: 'ceca', Closed: 'chiusa', Open: 'aperta', Traditional: 'tradizionale', Quiet: 'tranquilla', Scotch: 'scozzese', Dutch: 'olandese', Central: 'centrale', Moscow: 'di Mosca', Leningrad: 'Leningrado', "King's English": 'inglese di re', 'Anglo-Slav': 'anglo-slava', 'St. Petersburg': 'di San Pietroburgo', Yugoslav: 'jugoslava', Hungarian: 'ungherese', Portuguese: 'portoghese', Swiss: 'svizzera', Italian: 'italiana', French: 'francese', Berlin: 'berlinese', Vienna: 'viennese', Indian: 'indiana', Slav: 'slava', English: 'inglese' };
const FORMA = [['Countergambit', 'controgambetto'], ['Variation', 'variante'], ['Defense', 'difesa'], ['Attack', 'attacco'], ['Gambit', 'gambetto'], ['Opening', 'apertura'], ['System', 'sistema'], ['Line', 'linea'], ['Game', 'partita']], FEMM = ['variante', 'difesa', 'apertura', 'linea', 'partita'];
export const nomeOp = n => !n ? '' : n.split(': ').map((a, i) => a.split(', ').map((x, j) => {
  let co = ''; x = x.replace(/ (Accepted|Declined|Deferred|Reversed|Refused)$/, (_, k) => { co = { Accepted: ' accettato', Declined: ' rifiutato', Refused: ' rifiutato', Deferred: ' differito', Reversed: ' a colori invertiti' }[k]; return ''; });
  let r = FAM[x]; if (!r) { const f = FORMA.find(([e]) => x.endsWith(' ' + e)); if (!f) r = x.replace(/^with /, 'con '); else { const q = x.slice(0, -f[0].length - 1), g = AGG[q]; r = f[1] + ' ' + (g && (FEMM.includes(f[1]) || /^d(i|el|ei|ella) /.test(g)) ? g : g ? g.replace(/a$/, 'o') : q.replace(/'s$/, '')); } }
  if (/^(Difesa|Partita|Apertura|difesa|variante|apertura|partita)/.test(r)) co = co.replace(/ato$/, 'ata'); r += co; return i || j ? r[0].toLowerCase() === r[0] || !/^(Difesa|Partita|Apertura|Attacco|Gambetto|Sistema) /.test(r) ? r : r[0].toLowerCase() + r.slice(1) : r[0].toUpperCase() + r.slice(1);
}).join(', ')).join(': ');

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
