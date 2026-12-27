// Insegna a Nina: lei muove, tu giudichi, dimostri e spieghi. Gli errori sono veri: la mossa che apre ogni problema.
import { $, $$, esc, load, tryMove, san, uciOf, other, sleep, pick, winPct, plural, NOME, clamp } from './util.js';
import { S, save, mark } from './state.js';
import { Board, moveSound } from './board.js';
import { search } from './engine.js';
import { motifs } from './coach.js';
import { nextPuzzle } from './puzzles.js';
import { botById, avatar } from './bots.js';
import { volto, leggiVolto } from './volti.js';
import { ic } from './ui.js';
import { sound } from './sound.js';
import { go } from './router.js';

/** Concetti da insegnare: temi dei problemi, nome, spiegazione detta da lei, lezione. */
export const CON = {
  matto: ['Il matto', ['mateIn1', 'mateIn2'], 'Ho lasciato il re senza difese: è matto.', 'matto1'], indifeso: ['Pezzi indifesi', ['hangingPiece'], 'Ho lasciato un pezzo senza difesa.', 'indifesi'], forchetta: ['La forchetta', ['fork'], 'Ho permesso un attacco a due pezzi insieme.', 'forchetta'],
  corridoio: ["Il matto del corridoio", ['backRankMate'], 'Il mio re è chiuso dietro ai suoi pedoni: matto sull\'ultima traversa.', 'corridoio'], inchiodatura: ["L'inchiodatura", ['pin'], 'Un mio pezzo non può muoversi, perché dietro ce n\'è uno più importante.', 'inchiodatura'], scoperta: ['La scoperta', ['discoveredAttack'], 'Spostando un pezzo, me ne attaccano un altro con quello che c\'era dietro.', 'scoperta'],
  infilata: ["L'infilata", ['skewer'], 'Devo spostare il pezzo davanti e perdo quello dietro.', 'infilata'], promozione: ['Il pedone che corre', ['promotion'], 'Ho lasciato arrivare un pedone alla promozione.', 'passato'], trappola: ['Il pezzo in trappola', ['trappedPiece'], 'Un mio pezzo non ha più case dove scappare.', 'indifesi'], difensore: ['Il difensore', ['capturingDefender'], 'Mi tolgono il pezzo che difendeva tutto.', 'difensore'],
};
const ORDINE = Object.keys(CON), PEZZI = 5, SA = 3;
const D = () => S.nina ||= { n: 0, ok: 0, c: {} };
export const imparati = () => ORDINE.filter(k => (D().c[k]?.[1] || 0) >= SA);
export const riassuntoNina = () => { const d = D(), n = imparati().length; return !d.n ? 'Lei gioca e sbaglia. Tu devi accorgertene e spiegarle perché' : n === ORDINE.length ? 'Ha imparato tutto quello che sai. Ripassate insieme' : `Ha imparato ${n} concetti su ${ORDINE.length} grazie a te`.replace('imparato 1 concetti', 'imparato 1 concetto'); };
/** Concetti di un problema: quelli dichiarati più quelli che la soluzione mostra. */
export function concetti(p) {
  const o = new Set(ORDINE.filter(k => CON[k][1].some(t => p.themes.includes(t)))); if (p.themes.some(t => /mate/i.test(t))) o.add('matto'); if (o.has('corridoio')) o.delete('matto'); return o;
}
/** Spiegazioni che si potrebbero difendere anche se non sono la principale: non vanno usate come risposte sbagliate. */
export function ambigui(p) {
  const o = concetti(p), c = load(p.fen); tryMove(c, p.moves[0]); let i = 1; const mt = p.themes.some(t => /mate/i.test(t)); if (mt || o.has('corridoio')) { o.add('matto'); o.add('corridoio'); }
  for (; i < p.moves.length; i += 2) { const f = c.fen(), z = motifs(f, p.moves[i]).join(' '); if (/insieme/.test(z)) o.add('forchetta'); if (/inchioda/.test(z)) { o.add('inchiodatura'); o.add('infilata'); } if (/scoperta/.test(z)) o.add('scoperta'); if (/indifes/.test(z)) o.add('indifeso'); if (/promuove/.test(z)) o.add('promozione'); const m = tryMove(c, p.moves[i]); if (m?.captured && !mt) { o.add('indifeso'); o.add('difensore'); o.add('trappola'); } if (p.moves[i + 1]) tryMove(c, p.moves[i + 1]); }
  if (p.themes.includes('advancedPawn')) o.add('promozione'); for (const [t, k] of [['deflection', 'difensore'], ['attraction', 'difensore'], ['discoveredCheck', 'scoperta'], ['doubleCheck', 'scoperta'], ['xRayAttack', 'infilata']]) if (p.themes.includes(t)) o.add(k); if (o.has('forchetta')) o.add('indifeso'); return o;
}
/** Prossimo concetto: prima quelli non ancora capiti, dal più semplice, senza ripetere l'ultimo. */
export function scegli(ultimo) { const c = D().c, da = ORDINE.filter(k => (c[k]?.[1] || 0) < SA).slice(0, 3), L = (da.length ? da : ORDINE).filter(k => k !== ultimo); return pick(L.length ? L : ORDINE); }
/** L'errore deve essere davvero suo: prima della mossa la posizione teneva, dopo no. */
async function colpaSua(p) {
  const c = load(p.fen), us = c.turn(), w = e => us === 'w' ? winPct(e) : 100 - winPct(e), a = await search({ fen: p.fen, go: 'depth 11 movetime 350' }).promise; if (!a) return false; tryMove(c, p.moves[0]); const b = await search({ fen: c.fen(), go: 'depth 11 movetime 350' }).promise; return !!b && w(a.lines[0]) - w(b.lines[0]) >= 15;
}
export async function caso(k, skip, sbaglia) {
  const base = clamp(S.puz.rating - 250, 500, 1500), t = CON[k][1]; let p = null;
  for (let i = 0; i < 14; i++) { const q = await nextPuzzle({ rating: base + Math.random() * 250 - 60, theme: pick(t), max: 1900, skip, seen: {} }); if (!q) break; skip.add(q.id); const o = concetti(q); if (o.has(k) && o.size === 1 && (!sbaglia || ORDINE.filter(x => !ambigui(q).has(x)).length >= 2)) { if (sbaglia && ['matto', 'corridoio'].includes(k) && !await colpaSua(q)) continue; p = q; break; } } if (!p) return null;
  return { p, k, fen: p.fen, u: p.moves[0], ris: p.moves[1], err: true };
}
const FR = ['Io muoverei così. Va bene?', 'Mi piace questa. Che ne dici?', 'Ho pensato a questa mossa. È giusta?', 'Gioco questa! O no?'], VOLTO = { n: {}, felice: { occhi: 'happy', bocca: 'bigSmile' }, triste: { occhi: 'open', bocca: 'frown' }, oh: { occhi: 'open', bocca: 'surprise' } };
const faccia = k => volto({ ...leggiVolto(botById('nina').av), ...VOLTO[k] });

export function ninaView(root) {
  let dead = false, tk, i = 0, x, passo, pulito, giusti = 0, fatti = 0, spiegati = [], ultimo, carico = true, prove = 0; const skip = new Set(), piano = [1, 1, 1, 1, 1]; for (const j of [pick([1, 2]), pick([0, 1]) ? pick([3, 4]) : -1]) if (j >= 0) piano[j] = 0;
  root.innerHTML = `<div class="stage nin"><div class="col"><div class="dots2" id="ds"></div><div class="turnbar" id="tb"></div><div class="bw"></div></div><div class="side"><div class="say" id="say" aria-live="polite"></div><div class="scelte" id="sc"></div></div></div>`;
  const bd = new Board($('.bw', root), { onMove: u => risposta(u) }), dice = (f, t, cls = '') => { $('#say', root).className = 'say ' + cls; $('#say', root).innerHTML = `<div class="sv">${faccia(f)}</div><div><p>${t}</p></div>`; }, scelte = L => { $('#sc', root).innerHTML = L.map(([v, t, c]) => `<button class="btn ${c || ''}" data-v="${v}">${t}</button>`).join(''); };
  const punti = () => { $('#ds', root).innerHTML = piano.map((_, k) => `<i class="${k < i ? 'd' : k === i ? 'c' : ''}"></i>`).join(''); };
  /** Trova il caso numero n: si può chiamare in anticipo, mentre si ragiona su quello prima. */
  let pronto = null; async function prepara(n) { const k = scegli(ultimo); ultimo = k; let y = await caso(k, skip, piano[n]) || await caso('forchetta', skip, piano[n]); if (y && !piano[n]) { const r = await search({ fen: y.fen, go: 'depth 13 movetime 900' }).promise; if (r?.best) y = { ...y, u: r.best, err: false }; } return y; }
  async function next() {
    if (i >= PEZZI) return fine(); const my = tk = {}; carico = true; punti(); passo = ''; pulito = true; prove = 0; bd.color = null; bd.badge = null; bd.arrows([]); bd.mark([]); scelte([]); dice('n', 'Aspetta, sistemo i pezzi…');
    let y; try { y = await (pronto || prepara(i)); } catch { y = null; } pronto = null;
    if (dead || tk !== my) return; if (!y) { dice('triste', 'Non trovo la scacchiera. Riproviamo?'); return scelte([['next', 'Riprova', 'pri']]); } x = y; const c = load(x.fen), us = c.turn(); bd.setFlip(us === 'b'); bd.set(x.fen, { anim: false }); $('#tb', root).innerHTML = `<i class="${us}"></i><b>Nina muove col ${us === 'w' ? 'Bianco' : 'Nero'}</b><span>${i + 1} di ${PEZZI}</span>`;
    dice('n', 'Vediamo…'); await sleep(1100); if (dead || tk !== my) return; mossa(); await sleep(350); if (dead || tk !== my) return; carico = false; passo = 'giudizio'; if (i + 1 < PEZZI) { pronto = prepara(i + 1); pronto.catch(() => { pronto = null; }); } dice('n', `<b>${san(x.san)}</b>. ${pick(FR)}`); scelte([['bene', `${ic('ok')} Va bene`], ['male', `${ic('no')} È un errore`], ['rivedi', `${ic('annulla')} Rivedi`, 'pic']]);
  }
  function mossa() { const c = load(x.fen), m = tryMove(c, x.u); x.san = m.san; x.f1 = c.fen(); bd.set(x.f1, { last: [m.from, m.to] }); moveSound(c, m); }
  const chiudi = () => { fatti++; if (pulito) giusti++; const d = D(); d.n++; if (pulito) d.ok++; if (x.err) { const c = d.c[x.k] ||= [0, 0], a = c[1] >= SA; c[0]++; if (pulito) c[1]++; if (!a && c[1] >= SA) x.nuovo = true; if (!spiegati.includes(x.k)) spiegati.push(x.k); } d.ts = Date.now(); mark('p'); i++; save('base'); passo = 'fatto'; scelte([['next', i >= PEZZI ? 'Finisci la lezione' : 'Avanti', 'pri']]); punti(); };
  async function giudizio(v) {
    if (v === 'rivedi') { const my = tk; carico = true; bd.set(x.fen); await sleep(700); if (dead || tk !== my) return; mossa(); carico = false; return; }
    if (!x.err) { const z = motifs(x.fen, x.u).slice(0, 1); if (v === 'male') pulito = false; sound(v === 'bene' ? 'giusto' : 'sbagliato'); dice(v === 'bene' ? 'felice' : 'oh', v === 'bene' ? `Evviva! ${z.length ? `Volevo proprio questo: ${esc(z[0])}.` : 'Ci avevo pensato bene.'}` : `Ma no, questa era buona${z.length ? `: ${esc(z[0])}` : ''}. Anche il motore è con me!`, v === 'bene' ? 'ok' : 'ko'); return chiudi(); }
    if (v === 'bene') { pulito = false; sound('sbagliato'); dice('triste', 'Sicuro? Guarda bene: qui c\'è un problema. Che cosa mi succede adesso? <b>Gioca tu la risposta.</b>', 'ko'); } else { sound('mossa'); dice('oh', 'Davvero? Fammi vedere: <b>gioca tu la risposta</b> che mi punisce.'); }
    passo = 'prova'; bd.color = other(load(x.fen).turn()); scelte([['aiuto', `${ic('idea')} Dammi un indizio`]]);
  }
  const scampo = (f, u) => { const r = u && tryMove(load(f), u); if (!r) return 'me la cavo'; const z = motifs(f, u).filter(q => !/^(cambia|sviluppa)/.test(q))[0]; return `rispondo ${esc(san(r.san))} e me la cavo${z ? `: ${esc(z)}` : ''}`; };
  let uB; async function risposta(u) {
    if (passo !== 'prova' || carico) return; const my = tk, c = load(x.f1), m = tryMove(c, u); if (!m) return; bd.arrows([]); bd.mark([]); bd.set(c.fen(), { last: [m.from, m.to] }); let ok = u === x.ris || c.isCheckmate();
    if (!ok) { carico = true; bd.color = null; const sg = m.color, a = await search({ fen: x.f1, go: 'depth 12 movetime 700' }).promise, b = a && await search({ fen: c.fen(), go: 'depth 12 movetime 700' }).promise; if (dead || tk !== my) return; carico = false; uB = b?.lines[0].pv?.[0]; const w = e => sg === 'w' ? winPct(e) : 100 - winPct(e); ok = !!b && w(a.lines[0]) - w(b.lines[0]) < 4 && !(a.lines[0].mate != null && b.lines[0].mate == null); }
    if (!ok) { pulito = false; prove++; sound('sbagliato'); bd.setBadge([m.to, 'grave', '✕']); dice('n', `Dopo <b>${san(m.san)}</b> ${scampo(c.fen(), uB)}. Prova ancora.`, 'ko'); carico = true; await sleep(800); if (dead || tk !== my) return; bd.badge = null; bd.set(x.f1); bd.color = m.color; carico = false; if (prove >= 2) bd.mark([[x.ris.slice(0, 2), 'h']]); return; }
    sound('giusto'); spiega(c, m);
  }
  function spiega(c, m) { x.f2 = c.fen(); bd.color = null; bd.mark([]); bd.arrows([]); bd.set(x.f2, { last: [m.from, m.to] }); bd.setBadge([m.to, 'migliore', '✓']); passo = 'perche'; const no = ambigui(x.p), alt = ORDINE.filter(k => k !== x.k && !no.has(k)).sort(() => Math.random() - .5).slice(0, 2), L = [x.k, ...alt].sort(() => Math.random() - .5); dice('triste', 'Oh no… E quindi <b>che cosa ho sbagliato?</b>'); scelte(L.map(k => ['k-' + k, esc(CON[k][2]), 'lun'])); }
  function perche(k) {
    if (k !== x.k) { pulito = false; sound('sbagliato'); dice('n', 'Mmm, non mi sembra. Riguarda la mossa sulla scacchiera.', 'ko'); $(`[data-v="k-${k}"]`, root)?.setAttribute('disabled', ''); return; }
    sound('promo'); chiudi(); const n = D().c[x.k][1]; dice('felice', x.nuovo ? `Ho capito! <b>${esc(CON[x.k][0])}</b>: non ci casco più. Grazie!` : pulito ? `Ah, ecco! Me lo scrivo sul quaderno: <b>${esc(CON[x.k][0].toLowerCase())}</b>. ${n < SA ? `Rifammelo vedere ${plural(SA - n, 'volta', 'volte')} e me lo ricordo.` : ''}` : `Ah, ecco: <b>${esc(CON[x.k][0].toLowerCase())}</b>. L'abbiamo capito insieme.`, 'ok');
  }
  function indizio() { pulito = false; prove++; if (prove === 1) { bd.mark([[x.ris.slice(0, 2), 'h']]); dice('n', `Guarda ${{ p: 'questo pedone', n: 'questo cavallo', b: 'questo alfiere', r: 'questa torre', q: 'questa donna', k: 'questo re' }[load(x.f1).get(x.ris.slice(0, 2)).type]}…`); } else bd.arrows([[x.ris, 'g']]); }
  function fine() {
    const d = D(), im = imparati(); root.innerHTML = `<div class="page nar fineall"><div class="ninab">${faccia(giusti >= 3 ? 'felice' : 'n')}</div><h1>${giusti >= 4 ? 'Sei un ottimo maestro' : giusti >= 2 ? 'Bella lezione' : 'Avete studiato insieme'}</h1><p class="ctr">${giusti} su ${PEZZI} spiegati al primo colpo.</p><h2>Il quaderno di Nina</h2><div class="quad">${ORDINE.map(k => { const c = d.c[k] || [0, 0], n = Math.min(SA, c[1]); return `<button data-l="${CON[k][3]}" class="${n >= SA ? 'si' : ''}"><b>${esc(CON[k][0])}</b><span aria-label="${n} su ${SA}">${'●'.repeat(n)}${'○'.repeat(SA - n)}</span></button>`; }).join('')}</div><p class="note">Un concetto è imparato dopo tre spiegazioni al primo colpo. Tocca un concetto per ripassarne la lezione.</p><div class="btns wrap"><button class="btn big pri" data-v="ancora">Altra lezione</button><button class="btn big" data-v="palestra">Palestra</button></div></div>`; if (im.length) { S.tap ||= {}; for (const n of [1, 5, 10]) if (im.length >= n) S.tap['nina' + n] ||= Date.now(); } save('base'); sound('vittoria');
  }
  root.onclick = e => { const l = e.target.closest('[data-l]'); if (l) return go('lezione', l.dataset.l); const v = e.target.closest('[data-v]')?.dataset.v; if (!v) return; if (v === 'ancora') return go('nina'); if (v === 'palestra') return go('palestra'); if (v === 'next') { if (passo === 'fatto' || !passo) next(); return; } if (carico) return; if (passo === 'giudizio') return giudizio(v); if (passo === 'prova' && v === 'aiuto') return indizio(); if (passo === 'perche' && v.startsWith('k-')) perche(v.slice(2)); };
  next(); return () => { dead = true; tk = null; save('base'); };
}
