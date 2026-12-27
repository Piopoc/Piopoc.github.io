// Perché una mossa è giusta, valida o sbagliata: la confronta con la migliore e lo dice in parole semplici.
import { load, tryMove, san, winPct, other, hanging, VAL, ART } from './util.js';
import { search } from './engine.js';
import { motifs, swing } from './coach.js';

const GO = 'depth 14 movetime 600', memo = new Map();
const legale = fen => { const c = load(fen), k = t => c.findPiece({ type: 'k', color: t }).length === 1; return k('w') && k('b') && !c.isAttacked(c.findPiece({ type: 'k', color: other(c.turn()) })[0], c.turn()); };
/** Valuta la posizione in anticipo, così la spiegazione arriva subito. */
export function prepara(fen) { if (!memo.has(fen)) { if (memo.size > 40) memo.delete(memo.keys().next().value); memo.set(fen, (legale(fen) ? search({ fen, go: GO }).promise : Promise.resolve(null)).then(r => r || (memo.delete(fen), null)).catch(() => { memo.delete(fen); return null; })); } return memo.get(fen); }
const min = t => t[0].toLowerCase() + t.slice(1), mai = t => t[0].toUpperCase() + t.slice(1), unisci = a => a.slice(0, 2).join(/ e /.test(a[0]) ? ', ' : ' e '), TUO = { p: 'il tuo pedone', n: 'il tuo cavallo', b: 'il tuo alfiere', r: 'la tua torre', q: 'la tua donna' }, FORTE = /^(cattura|attacca|dà|apre|inchioda|promuove|mette in salvo|difende)/;
const buoni = (fen, u) => motifs(fen, u).filter(z => !/^cambia/.test(z));
const preda = d => d >= 8 ? 'molto materiale' : d >= 5 ? 'una torre' : d >= 3 ? 'un pezzo' : d >= 2 ? 'materiale' : 'un pedone';
const stato = w => w >= 97 ? 'resti nettamente in vantaggio' : w >= 70 ? 'resti in vantaggio' : w >= 38 ? 'la posizione resta in equilibrio' : 'resti in difficoltà';

/**
 * Giudica la mossa u. Ritorna {k, t, pv, perde} o null se non si può valutare.
 * k: 'valida' (quasi forte come la migliore), 'quasi' (tiene il vantaggio ma spreca qualcosa), 'male'. t non rivela la soluzione.
 */
export async function giudica(fen, u) {
  const a = await prepara(fen), c = load(fen), us = c.turn(), sg = us === 'w' ? 1 : -1, m = tryMove(c, u); if (!a || !m) return null;
  const f2 = c.fen(), N = `**${san(m.san)}**`, W = e => us === 'w' ? winPct(e) : 100 - winPct(e), e0 = a.lines[0];
  if (c.isCheckmate()) return { k: 'valida', t: `${N} è scacco matto.`, pv: [], w0: 100, w1: 100 };
  if (c.isStalemate()) return { k: 'male', t: `${N} è stallo: il re non è sotto scacco ma non ha mosse, quindi è patta.`, pv: [], w0: W(e0), w1: 50 };
  const b = await prepara(f2); if (!b) return null; const e1 = b.lines[0], w0 = W(e0), w1 = W(e1), pv = e1.pv || [], pb = e0.pv || [], R = pv[0] ? tryMove(load(f2), pv[0]) : null, Y = R ? san(R.san) : '';
  const m0 = e0.mate != null && e0.mate * sg > 0 ? Math.abs(e0.mate) : 0, m1 = e1.mate != null && e1.mate * sg > 0 ? Math.abs(e1.mate) || 1 : 0, mc = e1.mate != null && e1.mate * sg < 0 ? Math.abs(e1.mate) : 0, gia = e0.mate != null && e0.mate * sg < 0;
  const cap = m.captured ? VAL[m.captured] : 0, s = pv.length ? swing(f2, pv, us) : { d: 0 }, netto = s.d + cap, best = pb.length ? swing(fen, pb, us).d : 0, Z = buoni(fen, u), fa = Z.length ? unisci(Z) : '', ris = R ? motifs(f2, pv[0]).filter(z => FORTE.test(z)) : [], riprende = R?.captured && m.captured && R.to === m.to, out = { pv, w0, w1, perde: w0 - w1 };
  if (m0 && m1 > m0 && m0 <= 3) return { ...out, k: 'valida', t: `${N} è valida: il matto c'è ancora, ma in ${m1} mosse invece che in ${m0}.` };
  if (w0 - w1 < 5 && !(m0 && !m1)) return { ...out, k: 'valida', t: `${N} è una mossa valida${fa ? `: ${fa}` : w1 < 38 ? ': non peggiora la situazione' : `: ${stato(w1)}`}.` };
  if (m0 && m1) return { ...out, k: 'valida', t: `${N} è valida: il matto c'è ancora, ma in ${m1} mosse invece che in ${m0}.` };
  // Che cosa succede dopo, dalla ragione più grave.
  let no; const h = hanging(f2, us)[0];
  if (mc && !gia) no = mc === 1 ? `permetti il matto in una mossa con ${Y}` : `l'avversario ha un matto forzato in ${mc}, che comincia con ${Y}`;
  else if (netto <= -1 && h && h.gain >= 1 && R?.captured && R.to === h.sq) no = h.sq === m.to ? `${TUO[h.type]} in ${h.sq} può essere pres${'qr'.includes(h.type) ? 'a' : 'o'}: ${Y}` : `${TUO[h.type]} in ${h.sq} resta senza difesa e arriva ${Y}`;
  else if (netto <= -1) no = `dopo ${Y} perdi ${s.first && Math.abs(netto + VAL[s.first]) <= 1 ? ART[s.first] : preda(-netto)}`;
  const manca = m0 ? (m0 === 1 ? "c'era matto in una mossa" : `c'era un matto in ${m0}`) : best >= 1 && best > netto + .5 ? `si poteva guadagnare ${preda(best - Math.max(0, netto))}` : '';
  if (w1 >= 70 && !no) return { ...out, k: 'quasi', t: `${N} si può giocare${fa ? ` (${fa})` : ''} e ${stato(w1)}, però ${manca || (riprende ? `l'avversario riprende con ${Y}: c'era un colpo migliore` : '') || `c'è di più: dopo ${Y} l'avversario ${ris.length ? ris[0] : 'riesce a difendersi'}`}.` };
  if (!no && riprende) no = `l'avversario riprende con ${Y} e ${stato(w1)}`;
  if (!no) no = ris.length ? `l'avversario risponde ${Y}, che ${ris[0]}${/^(dà|apre)/.test(ris[0]) ? `, e ${stato(w1)}` : ""}` : Y ? `dopo ${Y} ${stato(w1)}` : stato(w1);
  return { ...out, k: 'male', t: `${N} ${fa ? `${fa}, ma ${no}` : `non funziona: ${no}`}.${manca && !no.includes('matto') ? ` Invece qui ${manca}.` : ''}` };
}
/** Perché la mossa giusta funziona. seguito: le mosse della soluzione, da questa in poi. */
export function perGiusta(fen, u, seguito = [u]) {
  const c = load(fen), us = c.turn(), m = tryMove(c, u); if (!m) return ''; const N = `**${san(m.san)}**`; if (c.isCheckmate()) return `${N} è scacco matto.`;
  const Z = buoni(fen, u), s = swing(fen, seguito, us, 12), gia = m.captured && /^cattura/.test(Z[0]) && Math.abs(s.d - VAL[m.captured]) <= 1, fine = s.end.isCheckmate() ? 'porta al matto' : s.d >= 1 && !gia ? `alla fine guadagni ${preda(s.d)}` : '';
  if (!Z.length && !fine) return `${N} è la mossa più precisa: prepara il seguito senza dare contromosse.`;
  return `${N} ${Z.length ? unisci(Z) : 'è la mossa chiave'}${fine ? `${seguito.length > 1 ? (fine[0] === 'p' ? ' e ' : ': ') : ': '}${fine}` : ''}.`;
}
/** Un'idea da ricordare per ogni tema. */
const IDEE = {
  fork: 'un pezzo attacca due bersagli insieme, e l\'avversario può salvarne uno solo.', pin: 'un pezzo non può muoversi, perché scoprirebbe il re o un pezzo più prezioso.', skewer: 'il pezzo prezioso sta davanti: quando si sposta, prendi quello dietro.', discoveredAttack: 'muovi un pezzo e quello dietro attacca: due minacce in una mossa.', doubleCheck: 'con due scacchi insieme il re può solo muoversi.',
  hangingPiece: 'prima di calcolare, controlla se c\'è un pezzo senza difesa.', trappedPiece: 'un pezzo senza case di fuga si vince anche senza fretta.', capturingDefender: 'se un pezzo ne difende un altro, elimina il difensore.', deflection: 'obblighi un difensore ad abbandonare il suo compito.', attraction: 'con un sacrificio porti un pezzo sulla casa sbagliata.', clearance: 'liberi una casa o una linea per un altro pezzo.', interference: 'metti un pezzo tra due pezzi avversari che si difendono.', intermezzo: 'prima di riprendere, cerca una mossa con una minaccia più forte.', xRayAttack: 'il tuo pezzo agisce anche attraverso un pezzo avversario.',
  sacrifice: 'dai materiale adesso per averne di più, o il matto, tra poche mosse.', quietMove: 'non sempre serve uno scacco: a volte vince la minaccia tranquilla.', zugzwang: 'l\'avversario starebbe bene fermo, ma deve muovere.', exposedKing: 'un re senza pedoni davanti è il primo bersaglio.', backRankMate: 'il re chiuso dai suoi pedoni cade sull\'ultima traversa.', smotheredMate: 'il re è soffocato dai suoi stessi pezzi e il cavallo lo raggiunge.', promotion: 'un pedone vicino alla promozione vale quasi come una donna.', advancedPawn: 'un pedone avanzato lega i pezzi che devono fermarlo.', defensiveMove: 'prima di attaccare, para la minaccia.',
};
export const idea = (temi, nomi) => { const t = (temi || []).find(x => IDEE[x]); return t ? `<p class="idea"><b>${nomi[t]}.</b> ${mai(IDEE[t])}</p>` : ''; };
/** Temi da mostrare come etichette: quello già spiegato non si ripete. */
export const altri = (temi, n = 3) => { const t = (temi || []).find(x => IDEE[x]); return (temi || []).filter(x => x !== t).slice(0, n); };
export { min as minuscola };
