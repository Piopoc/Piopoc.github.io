// L'allenatore: classifica le mosse e le spiega in italiano.
import { load, tryMove, san, winPct, toCp, terminal, see, hanging, VAL, ART, IL, NOME, other, uciOf, epd, openings, phase, clamp } from './util.js';
import { search } from './engine.js';

export const CLS = {
  geniale: ['Geniale', '!!', 'una mossa geniale'], grande: ['Grande mossa', '!', 'una grande mossa'], migliore: ['Migliore', '★', 'la mossa migliore'], eccellente: ['Eccellente', '✓', 'una mossa eccellente'],
  buona: ['Buona', '•', 'una buona mossa'], teoria: ['Teoria', '≡', 'una mossa di teoria'], obbligata: ['Obbligata', '→', "l'unica mossa legale"], imprecisione: ['Imprecisione', '?!', "un'imprecisione"],
  errore: ['Errore', '?', 'un errore'], persa: ['Occasione persa', '✕', "un'occasione persa"], grave: ['Errore grave', '??', 'un errore grave'],
};
export const BAD = ['imprecisione', 'errore', 'persa', 'grave'];

const ctr = q => Math.max(Math.abs(q.charCodeAt(0) - 100.5), Math.abs(+q[1] - 4.5));
/** Motivi tattici della mossa u nella posizione fen. */
export function motifs(fen, u) {
  const c = load(fen), out = [], us = c.turn(), them = other(us), tgt = c.get(u.slice(2, 4)), wasHang = hanging(fen, us);
  const m = tryMove(c, u); if (!m) return out; const f2 = c.fen(), to = m.to;
  if (c.isCheckmate()) return ['dà scacco matto'];
  const safe = see(f2, to) === 0;
  if (m.captured) {
    const g = VAL[m.captured] - see(f2, to); if (g > 0) out.push(see(fen, to) >= VAL[m.captured] && safe ? `cattura ${ART[m.captured]} indifes${m.captured === 'q' || m.captured === 'r' ? 'a' : 'o'} in ${to}` : `cattura ${ART[m.captured]} in ${to} e ci guadagna`); else out.push(`cambia ${IL[m.captured]} in ${to}`);
  }
  if (m.promotion) out.push(`promuove a ${NOME[m.promotion]}`);
  // doppio attacco
  const att = [];
  if (safe) for (const r of c.board()) for (const x of r) if (x && x.color === them && x.type !== 'k' && c.attackers(x.square, us).includes(to) && (m.piece !== 'k' && VAL[x.type] > VAL[m.piece] || see(f2, x.square, us) > 0)) att.push(x.type);
  if (!att.some(t => t !== 'p')) att.length = 0;
  const chk = c.isCheck(), direct = chk && c.attackers(c.findPiece({ type: 'k', color: them })[0], us).includes(to);
  const uniq = [...new Set(att)].sort((a, b) => VAL[b] - VAL[a]);
  if (safe && (att.length > 1 || att.length && direct)) out.push(direct ? `dà scacco e attacca insieme ${IL[uniq[0]]}` : att[0] === att[1] && uniq.length === 1 ? `attacca due pezzi insieme` : `attacca insieme ${uniq.slice(0, 2).map(t => IL[t]).join(' e ')}`);
  else if (chk) out.push(direct ? 'dà scacco' : 'apre uno scacco di scoperta');
  else if (safe && att.length) out.push(`attacca ${IL[uniq[0]]}`);
  // inchiodatura
  if (safe && 'brq'.includes(m.piece) && !chk) {
    const k = c.findPiece({ type: 'k', color: them })[0], dx = Math.sign(k.charCodeAt(0) - to.charCodeAt(0)), dy = Math.sign(k[1] - to[1]), DX = Math.abs(k.charCodeAt(0) - to.charCodeAt(0)), DY = Math.abs(k[1] - to[1]);
    if ((DX === DY && m.piece !== 'r') || ((!DX || !DY) && m.piece !== 'b')) {
      let hit = []; for (let i = 1; i < Math.max(DX, DY); i++) { const p = c.get(String.fromCharCode(to.charCodeAt(0) + dx * i) + (+to[1] + dy * i)); if (p) hit.push(p); }
      if (hit.length === 1 && hit[0].color === them && hit[0].type !== 'p') out.push(`inchioda ${IL[hit[0].type]} al re`);
    }
  }
  const nowHang = hanging(f2, us); if (wasHang.length && wasHang[0].gain >= 2 && !nowHang.some(x => x.gain >= 2) && !m.captured) out.push(wasHang[0].sq === m.from ? `mette in salvo ${IL[wasHang[0].type]}` : `difende ${IL[wasHang[0].type]} in ${wasHang[0].sq}`);
  if (/^O-O/.test(m.san)) out.push("mette al sicuro il re con l'arrocco");
  if (!out.length) {
    const home = us === 'w' ? '1' : '8';
    if ('nb'.includes(m.piece) && m.from[1] === home && c.moveNumber() < 15) out.push(`sviluppa ${IL[m.piece]}`);
    else if (m.piece === 'p' && ['e4', 'd4', 'e5', 'd5'].includes(to)) out.push('occupa il centro');
    else if (m.piece === 'r' && !c.board().some(r => r.some(p => p && p.type === 'p' && p.square[0] === to[0]))) out.push(`porta la torre sulla colonna aperta ${to[0]}`);
    else if (m.piece === 'p' && +(us === 'w' ? to[1] : 9 - to[1]) >= 6) out.push('spinge il pedone verso la promozione');
    else if (m.piece === 'k' && phase(c) === 'finale' && ctr(to) < ctr(m.from)) out.push('attiva il re');
  }
  return out;
}
/** Differenza di materiale lungo la variante, dal lato di col. */
function swing(fen, pv, col, n = 6) {
  const c = load(fen); let d = 0, first = null, at = null, k = 0;
  for (const u of pv.slice(0, n)) { const m = tryMove(c, u); if (!m) break; k++; const s = m.color === col ? 1 : -1; if (m.captured) { d += s * VAL[m.captured]; if (s < 0 && !first) { first = m.captured; at = m.to; } } if (m.promotion) d += s * (VAL[m.promotion] - 1); }
  return { d, first, at, end: c, k };
}
const list = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' e ' + a.at(-1) : a[0];

/** Spiega una mossa analizzata. x: {fen, uci, cls, e0, e1, best, pvBest, pvAfter} */
export function explain(x) {
  const c = load(x.fen), us = c.turn(), sg = us === 'w' ? 1 : -1, m = tryMove(c, x.uci); if (!m) return '';
  const f2 = c.fen(), mine = motifs(x.fen, x.uci), nome = san(m.san); let t = '';
  if (c.isCheckmate()) return 'Scacco matto. Partita finita!';
  if (c.isStalemate()) return toCp(x.e0) * sg > 300 ? 'Stallo: il re non è sotto scacco ma non ha mosse. La vittoria diventa patta!' : 'Stallo: la partita finisce patta.';
  if (x.cls === 'teoria') return `${nome} è una mossa di teoria${x.opening ? `: ${x.opening}` : ''}.`;
  if (x.cls === 'obbligata') return `${nome} era l'unica mossa legale.`;
  if (BAD.includes(x.cls)) {
    const m0 = x.e0.mate != null && x.e0.mate * sg > 0 ? Math.abs(x.e0.mate) : 0, m1 = x.e1.mate != null && x.e1.mate * sg < 0 ? Math.abs(x.e1.mate) : 0;
    if (m1) t = m1 === 1 ? `Così permetti il matto in una mossa: ${san(load(f2).move({ from: x.pvAfter[0].slice(0, 2), to: x.pvAfter[0].slice(2, 4), promotion: x.pvAfter[0][4] }).san)}.` : `Così l'avversario ha un matto forzato in ${m1}.`;
    else if (m0) t = `C'era un matto forzato in ${m0}.`;
    else {
      const s = x.pvAfter?.length ? swing(f2, x.pvAfter, us) : { d: 0 }, b = x.pvBest?.length ? swing(x.fen, x.pvBest, us) : { d: 0 };
      const cap = m.captured ? VAL[m.captured] : 0, h = hanging(f2, us)[0];
      if (h && h.gain >= 1 && s.first && s.d + cap < -0.5) t = h.sq === m.to ? `${IL[h.type][0].toUpperCase() + IL[h.type].slice(1)} in ${h.sq} può essere catturat${'qr'.includes(h.type) ? 'a' : 'o'}: dopo ${firstSan(f2, x.pvAfter)} perdi materiale.` : `Lascia ${IL[h.type]} in ${h.sq} senza difesa sufficiente: arriva ${firstSan(f2, x.pvAfter)}.`;
      else if (s.d + cap <= -2) t = `Dopo ${firstSan(f2, x.pvAfter)} perdi ${s.first ? ART[s.first] : 'materiale'}.`;
      else if (b.d >= 2 && b.d > s.d + cap) t = 'Qui potevi guadagnare materiale.';
      else { const th = x.pvAfter?.[0] ? motifs(f2, x.pvAfter[0]).filter(z => !/^cambia/.test(z)) : []; t = th.length ? `Permette ${firstSan(f2, x.pvAfter)}, che ${th[0]}.` : toCp(x.e1) * sg < -80 ? "Cede l'iniziativa e la posizione peggiora." : 'Non rovina la posizione, ma c\'era di meglio.'; }
    }
    if (x.best && x.best !== x.uci) { const bm = motifs(x.fen, x.best); t += ` Meglio ${firstSan(x.fen, [x.best])}${bm.length ? ', che ' + list(bm.slice(0, 2)) : ''}.`; }
    return t;
  }
  const why = mine.length ? ` ${mine[0][0].toUpperCase() + mine[0].slice(1)}${mine[1] ? ' e ' + mine[1] : ''}.` : '';
  if (x.cls === 'geniale') return `${nome} è un sacrificio che funziona!${why}`;
  if (x.cls === 'grande') return `${nome} era l'unica mossa forte.${why}`;
  if (x.cls === 'migliore') return `${nome} è la prima scelta del motore.${why}`;
  if (x.cls === 'eccellente') return `${nome} vale quasi quanto la migliore.${why}`;
  return `${nome} è una buona mossa.${why}${x.best && x.best !== x.uci ? ` Un po' più precisa era ${firstSan(x.fen, [x.best])}.` : ''}`;
}
export function firstSan(fen, pv) { const m = pv?.[0] && tryMove(load(fen), pv[0]); return m ? san(m.san) : '…'; }

/** Classifica: confronto delle probabilità di vittoria prima e dopo. */
export function classify({ fen, uci, a, b, prevLoss = 0, book }) {
  const c = load(fen), us = c.turn(), n = c.moves().length, w = e => us === 'w' ? winPct(e) : 100 - winPct(e);
  const e0 = a.lines[0], e1 = b.lines[0], w0 = w(e0), w1 = w(e1), loss = Math.max(0, w0 - w1), isBest = a.best === uci;
  if (book && loss < 8) return { cls: 'teoria', loss }; if (n === 1) return { cls: 'obbligata', loss: 0 };
  const m = tryMove(c, uci), f2 = c.fen(), end = c.isCheckmate();
  if (end) return { cls: 'migliore', loss: 0 };
  if (isBest || loss < 1) {
    const second = a.lines[1] ? w(a.lines[1]) : w0, taken = m.captured ? VAL[m.captured] : 0;
    const h = hanging(f2, us).filter(x => x.type !== 'p')[0], sac = h && h.gain - taken >= 2;
    if (sac && w1 >= 48 && second < 97 && w0 < 99.5) return { cls: 'geniale', loss };
    const recapture = taken && see(fen, m.to, us) >= taken - .1 && taken >= 1;
    if (isBest && w0 - second >= 12 && w1 >= 40 && second < 95 && !recapture) return { cls: 'grande', loss };
    return { cls: isBest ? 'migliore' : 'eccellente', loss };
  }
  if (loss < 2.5) return { cls: 'eccellente', loss }; if (loss < 6) return { cls: 'buona', loss };
  if (prevLoss >= 12 && loss >= 10 && w1 > 38) return { cls: 'persa', loss };
  return { cls: loss < 11 ? 'imprecisione' : loss < 21 ? 'errore' : 'grave', loss };
}
export const acc = loss => clamp(103.1668 * Math.exp(-0.04354 * loss) - 3.1669 + 1, 0, 100);
/** Precisione complessiva: media tra media semplice e armonica. */
export function accuracy(ls) { if (!ls.length) return null; const a = ls.map(acc), m = a.reduce((x, y) => x + y, 0) / a.length, hm = a.length / a.reduce((x, y) => x + 1 / Math.max(y, 5), 0); return Math.round((m + hm) / 2 * 10) / 10; }

export const DEPTH = { rapida: 'depth 10 movetime 400', normale: 'depth 14 movetime 1200', profonda: 'depth 19 movetime 5000' };
/** Analizza l'intera partita. Ritorna {promise, cancel}. */
export function review(start, sans, depth, onStep) {
  let cur, stop = false;
  const promise = (async () => {
    const { byPos } = await openings(), c = load(start), fens = [c.fen()], ucis = [];
    for (const s of sans) { ucis.push(uciOf(c.move(s))); fens.push(c.fen()); }
    const R = []; for (let i = 0; i < fens.length; i++) { if (stop) return null; cur = search({ fen: fens[i], go: DEPTH[depth], multipv: 2 }); const r = await cur.promise; if (!r) return null; R.push(r); onStep(i + 1, fens.length, r.lines[0]); }
    const mv = []; let book = start.startsWith('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq'), prev = 0, op = null;
    for (let i = 0; i < ucis.length; i++) {
      const o = byPos.get(epd(fens[i + 1])); if (o) op = o; if (book && !o) { let later = false; for (let j = i + 2; j < Math.min(i + 4, fens.length); j++) if (byPos.has(epd(fens[j]))) later = true; if (!later) book = false; }
      const k = classify({ fen: fens[i], uci: ucis[i], a: R[i], b: R[i + 1], prevLoss: prev, book }); prev = k.loss;
      const strip = e => e.mate != null ? { mate: e.mate, ...(e.win && { win: e.win, over: e.over }) } : { cp: e.cp, ...(e.over && { over: e.over }) };
      mv.push({ k: k.cls, l: Math.round(k.loss * 10) / 10, e: strip(R[i + 1].lines[0]), b: R[i].best, ...(BAD.includes(k.cls) && { pb: R[i].lines[0].pv.slice(0, 8).join(' '), pa: R[i + 1].lines[0].pv.slice(0, 8).join(' ') }), ...(k.cls === 'teoria' && op && { o: op.name }) });
    }
    const e0 = R[0].lines[0], first = load(start).turn(), side = i => (i % 2 === 0) === (first === 'w') ? 'w' : 'b', L = q => mv.filter((_, i) => q(i)).map(x => x.l);
    const ph = { w: {}, b: {} }; for (const col of 'wb') for (const p of ['apertura', 'mediogioco', 'finale']) { const l = L(i => side(i) === col && phase(load(fens[i])) === p); if (l.length) ph[col][p] = accuracy(l); }
    return { d: depth, e0: e0.mate != null ? { mate: e0.mate } : { cp: e0.cp }, mv, op: op && { eco: op.eco, name: op.name }, acc: { w: accuracy(L(i => side(i) === 'w')), b: accuracy(L(i => side(i) === 'b')) }, ph };
  })();
  return { promise, cancel() { stop = true; cur?.cancel(); } };
}
/** Problemi creati dai propri errori: posizione prima dell'errore, soluzione del motore. */
export function errorsToPuzzles(g, rev) {
  const c = load(g.start), out = [];
  g.moves.forEach((s, i) => {
    const fen = c.fen(), us = c.turn(), x = rev.mv[i]; c.move(s);
    if (us === g.color && ['errore', 'persa', 'grave'].includes(x.k) && x.b) { const t = tryMove(load(fen), x.b); if (t) out.push({ id: g.id + '-' + i, fen, sol: x.b, pv: x.pb, played: s, k: x.k, vs: g.bot.name, ts: g.ts, ok: 0 }); }
  });
  return out;
}
