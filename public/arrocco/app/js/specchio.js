// Contro te stesso: il tuo stile di gioco fotografato nel tempo e tre avversari costruiti su quelle foto.
import { load, uciOf, esc, plural, pick, clamp, START, phase, VAL, ART, $ } from './util.js';
import { S, save, set, ganci } from './state.js';
import { search } from './engine.js';
import { categoria } from './coach.js';
import { weak, botMove, SPECIALI } from './bots.js';
import { volto, leggiVolto, scriviVolto, BASE } from './volti.js';
import { CAT } from './mentore.js';
import { ic } from './ui.js';
import { go } from './router.js';

export const SERVONO = 20, GIORNI = 14; const FIN = 25, DI = 864e5;
const buone = () => (S.stat || []).filter(x => x.n >= 8), nuovo = x => x.startsWith?.('io-');

/** Forza stimata: il punteggio delle Sfide se è affidabile, altrimenti i risultati contro la CPU. */
export function forza() {
  if ((S.cpu?.n || 0) >= 8) return Math.round(S.cpu.r);
  const L = S.games.filter(g => g.res && g.bot?.elo && !['assistita', 'misura'].includes(g.mode) && ['classica', '960', 'apertura'].includes(g.variant) && g.moves.length >= 16).slice(0, FIN);
  if (L.length < 3) return Math.round(S.cpu?.n ? S.cpu.r : 800); const m = L.reduce((a, g) => a + g.bot.elo, 0) / L.length, p = L.reduce((a, g) => a + (g.res.win === g.color ? 1 : g.res.win ? -1 : 0), 0) / L.length;
  return Math.round(clamp(m + 350 * p, 250, 2850));
}

// Le abitudini che si misurano, con la frequenza media di un giocatore qualunque (misurata su sessanta partite di prova).
const MEDIA = { donna: .11, scambi: .18, scacchi: .07, laterali: .11, cavalli: .155, pedoni: .27, arrocco: .13 };
const tratti = (m, us) => { const o = {}; if (m.piece === 'q') o.donna = 1; if (m.captured) o.scambi = 1; if (/[+#]/.test(m.san)) o.scacchi = 1; if (m.piece === 'p') { o.pedoni = 1; if ('agbh'.includes(m.from[0]) && !m.captured) o.laterali = 1; } if (m.piece === 'n') o.cavalli = 1; return o; };
/** Ricava lo stile da un gruppo di partite. */
export function stile(G) {
  const st = Object.fromEntries(Object.keys(MEDIA).map(k => [k, 0])), bk = []; let n = 0, ar = 0;
  for (const g of G) {
    const c = load(g.start || START), L = []; let a = 0;
    for (const s of g.moves) { const us = c.turn(); let m; try { m = c.move(s); } catch { break; } if (L.length < 12) L.push(m.san); if (us !== g.color) continue; n++; if (/^O/.test(m.san)) a = 1; const t = tratti(m, us); for (const k in t) st[k]++; }
    ar += a; if ((g.start || START) === START && g.variant !== 'apertura') bk.push([g.color, L.join(' ')]);
  }
  for (const k in st) st[k] = Math.round((k === 'arrocco' ? ar / Math.max(1, G.length) : st[k] / Math.max(1, n)) * 1000) / 1000; return { st, bk };
}
/** Foto del gioco attuale: forza, precisione, tipi di errore, abitudini e aperture. */
export function scatta() {
  const V = buone().slice(0, FIN), G = S.games.filter(g => g.res && g.moves.length >= 16 && g.bot?.id !== 'amico' && !nuovo(g.bot?.id || '') && g.variant !== 'posizione').slice(0, FIN); if (V.length < 8 || G.length < 5) return null;
  const c = {}; for (const x of V) for (const k in x.c) c[k] = (c[k] || 0) + x.c[k]; for (const k in c) c[k] = Math.round(c[k] / V.length * 100) / 100;
  const m = f => Math.round(V.reduce((a, x) => a + (f(x) || 0), 0) / V.length * 10) / 10; return { t: Date.now(), n: buone().length, r: forza(), a: m(x => x.a), p: m(x => x.p), c, ...stile(G) };
}
/** Tiene una foto ogni venti partite analizzate; la prima resta sempre. */
export function fotografa() {
  const L = S.prof ||= [], n = buone().length, u = L.at(-1); if (n < SERVONO || u && Date.now() - u.t < DI && n - u.n < 60 || u && contaDopo(u.t) < 20) return; const f = scatta(); if (!f) return;
  L.push(f); if (L.length > 12) L.splice(1 + L.slice(1, -1).reduce((b, x, i, a) => i && x.t - (a[i - 1]?.t || 0) < b[1] ? [i, x.t - a[i - 1].t] : b, [0, Infinity])[0], 1); save('base');
}
const contaDopo = t => buone().filter(x => x.t > t).length;
ganci.analisi.push(fotografa);

export const debole = c => Object.entries(c || {}).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
const NOMI = { ieri: 'Tu di ieri', oggi: 'Tu di oggi', domani: 'Tu di domani' };
/** Stato dei tre avversari: pronti oppure cosa manca. */
export function stato() {
  const n = buone().length, pc = Math.min(100, Math.round(n / SERVONO * 100)), P = S.prof || [], f0 = P[0];
  const ieri = f0 && Date.now() - f0.t >= GIORNI * DI, gg = f0 ? Math.ceil((f0.t + GIORNI * DI - Date.now()) / DI) : 0; return { n, pc, pronto: n >= SERVONO && !!scatta(), ieri, gg, f0 };
}
const memo = {};
function costruisci(k, elo) {
  const s = stato(), f = k === 'ieri' ? s.f0 : (memo.f && memo.n === s.n ? memo.f : (memo.n = s.n, memo.f = scatta())); if (!f) return null;
  const via = k === 'domani' ? debole(f.c) : null, v = leggiVolto(set().av || BASE), av = scriviVolto(k === 'ieri' ? { ...v, sfondo: 6 } : k === 'domani' ? { ...v, sfondo: 7, extra: v.extra || 'corona' } : v);
  return { id: 'io-' + k, name: NOMI[k], elo: elo || clamp(k === 'domani' ? f.r + 200 : f.r, 250, 2850), grp: 5, av, f, via, book: [], bio: k === 'ieri' ? `Com'eri il ${data(f.t)}. Stesse aperture, stessi errori.` : k === 'domani' ? `Il tuo stile, 200 punti in più${via ? ` e un difetto in meno: ${CAT[via][0].toLowerCase()}` : ''}.` : 'Le tue aperture, le tue abitudini, i tuoi errori.', hi: { ieri: 'Sono quello che eri. Fammi vedere quanta strada hai fatto.', oggi: 'Conosco le tue mosse preferite. E tu le mie.', domani: 'Io quel difetto l\'ho corretto. Vieni a prendermi.' }[k] };
}
const data = t => new Date(t).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' });
SPECIALI.io = (id, elo) => costruisci(id.slice(3), elo);
export const disponibili = () => { const s = stato(); return [s.ieri && 'ieri', s.pronto && 'oggi', s.pronto && 'domani'].filter(Boolean).map(k => costruisci(k)).filter(Boolean); };

/** Quanto una mossa somiglia a chi gioca: 1 = neutra. */
export function gusto(m, st, arroccato) { const t = tratti(m); let w = 1; for (const k in t) w *= clamp((st[k] + .02) / (MEDIA[k] + .02), .55, 1.8); if (/^O/.test(m.san) && !arroccato) return clamp(w, .5, 2) * clamp((st.arrocco + .05) / (MEDIA.arrocco + .05), .3, 5); return clamp(w, .4, 2.4); }
/** Mossa dal proprio repertorio, se in questa posizione ci si è già trovati. */
export function repertorio(bk, col, hist, rnd = Math.random) { const o = []; for (const [c, l] of bk || []) { if (c !== col) continue; const L = l.split(' '); if (L.length > hist.length && hist.every((s, i) => s === L[i])) o.push(L[hist.length]); } return o.length ? o[Math.floor(rnd() * o.length)] : null; }
const val = (l, sg) => sg * (l.mate != null ? Math.sign(l.mate) * (3000 - Math.abs(l.mate) * 50) : l.cp);
SPECIALI.mossa = (b, fen, hist) => {
  const c = load(fen), legal = c.moves({ verbose: true }), col = c.turn(), sg = col === 'w' ? 1 : -1, by = new Map(legal.map(m => [uciOf(m), m])), arr = !new RegExp(col === 'w' ? '[KQ]' : '[kq]').test(fen.split(' ')[2]), { st, bk, c: err } = b.f; let job, stop = false;
  const cerca = o => (job = search(o)).promise, G = u => by.has(u) ? gusto(by.get(u), st, arr) : 1;
  const promise = (async () => {
    if (hist && hist.length < 12) { const s = repertorio(bk, col, hist), m = s && legal.find(x => x.san === s); if (m) return uciOf(m); }
    if (b.elo >= 1320) { // forza regolata dal motore; lo stile sceglie tra mosse equivalenti
      const u = await botMove2(b, fen, cerca); if (!u || stop) return null; const r = await cerca({ fen, go: 'depth 9 movetime 250', multipv: Math.min(8, legal.length) }); if (!r || stop) return stop ? null : u;
      const L = r.lines.map(l => ({ u: l.pv[0], v: val(l, sg) })), me = L.find(x => x.u === u); if (!me) return u; if (b.via && L[0].v - me.v >= 150 && categoria(fen, u, { pa: r.lines.find(l => l.pv[0] === u).pv.slice(1).join(' '), pb: r.lines[0].pv.join(' ') }, r.lines[0], r.lines.find(l => l.pv[0] === u))?.c === b.via) return L[0].u; const A = L.filter(x => Math.abs(x.v - me.v) <= 20); return estrai(A, x => G(x.u) ** 1.5 * (x.u === u ? 1.4 : 1))?.u || u;
    }
    const p = weak(Math.max(250, b.elo - (b.via ? COMPENSO[b.via] ?? 40 : 0))), r = await cerca({ fen, go: 'depth ' + p.depth, multipv: Math.min(legal.length, 24) }); if (!r || stop) return null;
    const L = r.lines.map(l => ({ u: l.pv[0], v: val(l, sg), l })), top = L[0].v, pb = r.lines[0].pv.join(' '); for (const x of L) if (top - x.v >= 150) x.k = categoria(fen, x.u, { pa: x.l.pv.slice(1).join(' '), pb }, r.lines[0], x.l)?.c;
    if (Math.random() < p.blunder * SBAGLI) { // si sbaglia come sbagli tu
      const E = L.filter(x => x.k && x.k !== b.via && top - x.v < 1200), x = estrai(E, y => .04 + (err[y.k] || 0)); if (x) return x.u; const Q = legal.filter(m => !b.via || !L.some(x => x.u === uciOf(m) && x.k === b.via)); return uciOf(pick(Q.length ? Q : legal));
    }
    return estrai(L.filter(x => !b.via || x.k !== b.via), x => Math.exp(-Math.min(2500, top - x.v) / p.temp) * G(x.u))?.u || r.best;
  })();
  return { promise, cancel() { stop = true; job?.cancel(); } };
};
export const SBAGLI = 1;
// Togliere un difetto rende più forti: la forza di base scende di quanto basta per restare all'Elo dichiarato (misurato con partite di prova).
export const COMPENSO = { pezzi: 240, doppi: 30, occasioni: 50, mattoSi: 0, mattoNo: 60, apertura: 80, finale: 40, piano: 50 };
const botMove2 = async (b, fen, cerca) => (await cerca({ fen, go: b.elo > 2300 ? 'movetime 900' : 'movetime 500', elo: b.elo }))?.best;
function estrai(L, w) { const W = L.map(w); let r = Math.random() * W.reduce((a, b) => a + b, 0); for (let i = 0; i < L.length; i++) if ((r -= W[i]) <= 0) return L[i]; return L.at(-1); }

/** Le abitudini raccontate in parole. */
export function parole(f) {
  const T = { donna: ['Muovi molto la donna', 'Usi poco la donna'], scambi: ['Scambi volentieri', 'Eviti gli scambi'], scacchi: ['Cerchi spesso lo scacco', 'Dai pochi scacchi'], laterali: ['Spingi i pedoni laterali', null], cavalli: ['Ti affidi ai cavalli', 'Muovi poco i cavalli'], pedoni: ['Giochi molte mosse di pedone', 'Muovi pochi pedoni'], arrocco: ['Arrocchi quasi sempre', 'Arrocchi di rado'] };
  return Object.entries(T).map(([k, t]) => { const q = (f.st[k] + .02) / ((k === 'arrocco' ? .6 : MEDIA[k]) + .02); return [q > 1 ? t[0] : t[1], Math.abs(Math.log(q))]; }).filter(x => x[0] && x[1] > .22).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]);
}
export function specchioView(root) {
  const s = stato(), L = disponibili(), f = s.pronto && scatta(), carta = (k, b, manca) => `<button class="io ${b ? '' : 'no'}" ${b ? `data-io="io-${k}"` : 'disabled'}>${volto(b?.av || set().av || BASE)}<span><b>${NOMI[k]}${b ? ` <i>${b.elo}</i>` : ''}</b><small>${esc(b ? b.bio : manca)}</small></span>${b ? ic('avanti') : ''}</button>`, B = k => L.find(b => b.id === 'io-' + k), presto = `Servono ${plural(Math.max(1, SERVONO - s.n), 'altra partita analizzata', 'altre partite analizzate')}.`;
  root.innerHTML = `<div class="page nar"><h1>Contro te stesso</h1><p class="lead">Tre avversari che giocano come te: stesse aperture, stesse abitudini, stessi errori.</p>${s.pronto ? '' : `<div class="conosco"><b>Ti conosco al ${s.pc}%</b><div class="pbarl"><i style="width:${s.pc}%"></i></div><small>${presto} L'app le rivede da sola dopo che hai giocato.</small></div>`}
  <div class="ios">${carta('ieri', B('ieri'), s.f0 ? `Ti ho fotografato il ${data(s.f0.t)}, a ${s.f0.r}. Sarà pronto tra ${plural(Math.max(1, s.gg), 'giorno', 'giorni')}.` : 'La prima foto arriva quando ti conosco abbastanza. Poi serve un po\' di tempo per cambiare.')}${carta('oggi', B('oggi'), 'Il tuo Elo di adesso, con i tuoi pregi e i tuoi vizi.')}${carta('domani', B('domani'), '200 punti in più e il tuo difetto principale corretto.')}</div>
  ${f ? `<h2>Il tuo stile</h2><ul class="stile">${[...parole(f), debole(f.c) ? `Difetto principale: ${CAT[debole(f.c)][0].toLowerCase()}` : 'Nessun errore che si ripete'].map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}<p class="note">È una somiglianza, non una copia: aperture ed errori tipici si riconoscono, il ragionamento molto meno. Più giochi, più ti assomiglia.</p></div>`;
  root.onclick = e => { const b = e.target.closest('[data-io]'); if (b) { S.settings = { ...S.settings, play: { ...S.settings.play, bot: b.dataset.io }, ts: Date.now() }; save('base'); go('gioca'); } };
}
