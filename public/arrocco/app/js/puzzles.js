// Problemi: classificati, a tema, del giorno, corsa, dai propri errori. Nessun limite.
import { $, $$, h, esc, load, tryMove, san, uciOf, other, sleep, pick, clamp, today, winPct, fmtClock, plural } from './util.js';
import { S, set, save, mark } from './state.js';
import { Board, moveSound, mini } from './board.js';
import { search } from './engine.js';
import { motifs, firstSan } from './coach.js';
import { ic, md, dialog, toast, spark, seg } from './ui.js';
import { sound } from './sound.js';
import { setFree } from './analysis.js';
import { esito, ripassa, daRipassare } from './mentore.js';
import { go } from './router.js';
import { sosta, stelle, SOSTA } from './percorso.js';
import { tutor } from './tutor.js';
import { giudica, prepara, perGiusta, idea, altri } from './perche.js';

export const TH = {
  fork: 'Forchetta', pin: 'Inchiodatura', skewer: 'Infilata', discoveredAttack: 'Attacco di scoperta', doubleCheck: 'Scacco doppio', hangingPiece: 'Pezzo indifeso', trappedPiece: 'Pezzo intrappolato', capturingDefender: 'Eliminare il difensore', deflection: 'Deviazione', attraction: 'Adescamento', clearance: 'Sgombero', interference: 'Interferenza', intermezzo: 'Mossa intermedia', xRayAttack: 'Raggi X', sacrifice: 'Sacrificio', quietMove: 'Mossa silenziosa', defensiveMove: 'Difesa', zugzwang: 'Zugzwang', exposedKing: 'Re esposto', kingsideAttack: 'Attacco al re', queensideAttack: 'Attacco sul lato di donna', attackingF2F7: 'Attacco a f2 e f7', advancedPawn: 'Pedone avanzato', promotion: 'Promozione', underPromotion: 'Sottopromozione', enPassant: 'Presa al varco',
  mateIn1: 'Matto in 1', mateIn2: 'Matto in 2', mateIn3: 'Matto in 3', mateIn4: 'Matto in 4', mateIn5: 'Matto in 5 o più', backRankMate: 'Matto del corridoio', smotheredMate: 'Matto affogato', anastasiaMate: 'Matto di Anastasia', arabianMate: 'Matto arabo', hookMate: 'Matto a uncino', operaMate: "Matto dell'Opera", pillsburysMate: 'Matto di Pillsbury', epauletteMate: 'Matto delle spalline', dovetailMate: 'Matto a coda di rondine',
  opening: 'Apertura', middlegame: 'Mediogioco', endgame: 'Finale', pawnEndgame: 'Finale di pedoni', rookEndgame: 'Finale di torri', bishopEndgame: 'Finale di alfieri', knightEndgame: 'Finale di cavalli', queenEndgame: 'Finale di donne', queenRookEndgame: 'Finale di donna e torre',
};
const GR = [['Motivi tattici', ['fork', 'pin', 'skewer', 'discoveredAttack', 'hangingPiece', 'trappedPiece', 'capturingDefender', 'deflection', 'attraction', 'sacrifice', 'intermezzo', 'interference', 'clearance', 'xRayAttack', 'doubleCheck', 'quietMove', 'defensiveMove', 'zugzwang']], ['Matti', ['mateIn1', 'mateIn2', 'mateIn3', 'mateIn4', 'backRankMate', 'smotheredMate', 'anastasiaMate', 'arabianMate', 'hookMate', 'operaMate', 'pillsburysMate', 'epauletteMate', 'dovetailMate']], ['Attacco', ['kingsideAttack', 'exposedKing', 'queensideAttack', 'attackingF2F7']], ['Fasi e finali', ['opening', 'middlegame', 'endgame', 'pawnEndgame', 'rookEndgame', 'bishopEndgame', 'knightEndgame', 'queenEndgame', 'queenRookEndgame']], ['Pedoni', ['advancedPawn', 'promotion', 'underPromotion', 'enPassant']]];

let man; const files = {}; export const manifest = () => man ||= fetch('data/puzzles.json').then(r => r.json()).catch(e => { man = null; throw e; });
const band = f => files[f] ||= fetch('data/' + f).then(r => r.text()).then(t => t.trim().split('\n').slice(1).map(l => { const [id, fen, moves, rating, themes] = l.split(','); return { id, fen, moves: moves.split(' '), rating: +rating, themes: themes ? themes.split(' ') : [] }; })).catch(e => { delete files[f]; throw e; });
/** Prossimo problema vicino a un punteggio, non ancora visto. */
export async function nextPuzzle({ rating = 1000, theme = null, min = 0, max = 9999, skip = null, seen = S.puz.seen }) {
  const M = (await manifest()).filter(b => b.max > min && b.min <= max && (!theme || b.themes[theme])), dist = b => rating < b.min ? b.min - rating : rating >= b.max ? rating - b.max + 1 : 0; M.sort((a, b) => dist(a) - dist(b));
  for (const pass of [0, 1]) for (const b of M) {
    let L = (await band(b.file)).filter(p => p.rating >= min && p.rating <= max && (!theme || p.themes.includes(theme)) && !skip?.has(p.id) && (pass || seen[p.id] === undefined)); if (!L.length) continue;
    L.sort((x, y) => Math.abs(x.rating - rating) - Math.abs(y.rating - rating)); return pick(L.slice(0, Math.max(12, Math.min(60, L.length >> 3))));
  }
  return null;
}
export async function dailyPuzzle(day) {
  let x = 2166136261; for (const ch of 'arrocco' + day) x = Math.imul(x ^ ch.charCodeAt(0), 16777619) >>> 0; const M = await manifest(), b = M[3 + x % 4], L = await band(b.file); return L[(x >>> 3) % L.length];
}
/** Fa risolvere un problema su una scacchiera. on: {ready, good, bad, valida, solved, muto}. bad e valida ricevono anche il giudizio sulla mossa. */
export class Solver {
  constructor(bd, on) { this.bd = bd; this.on = on; bd.o.onMove = (u, m) => this.user(u, m); }
  async load(p) {
    const tk = this.tk = {}; this.p = p; this.i = 0; this.failed = false; this.shown = false; this.done = false; this.hints = 0; this.busy = true; this.ult = null; this.inizio = null; const bd = this.bd; bd.color = null; bd.arrows([]); bd.mark([]); bd.badge = null;
    this.c = load(p.fen); this.me = p.own ? this.c.turn() : other(this.c.turn()); bd.setFlip(this.me === 'b'); bd.set(p.fen, { anim: false }); this.on.ready?.(this.me); if (!p.own) { await sleep(450); if (this.tk !== tk) return; this.auto(); } this.inizio = [this.c.fen(), this.i]; this.busy = false; bd.color = this.me; this.pronta();
  }
  auto() { const m = this.c.move(mvo(this.p.moves[this.i++])); this.bd.set(this.c.fen(), { last: [m.from, m.to] }); moveSound(this.c, m); }
  pronta() { if (!this.on.muto) prepara(this.c.fen()); }
  /** Perché la soluzione funziona, dalla prima mossa. */
  motivo() { if (!this.inizio) return ''; const [f, i] = this.inizio, S = this.p.own && this.p.pv ? this.p.pv.split(' ') : this.p.moves.slice(i); return perGiusta(f, this.p.moves[i], S); }
  async user(u, m) {
    if (this.busy || this.done) return; const tk = this.tk, want = this.p.moves[this.i], c = load(this.c.fen()), x = tryMove(c, u); let ok = u === want || c.isCheckmate();
    const prima = this.c.fen(); this.bd.arrows([]); this.bd.mark([]); this.bd.set(c.fen(), { last: [x.from, x.to] });
    if (!ok) {
      this.busy = true; let g = null; const first = !this.failed;
      if (!this.on.muto) { this.bd.setBadge([x.to, 'teoria', '…']); g = await giudica(prima, u); if (this.tk !== tk || this.done) return; }
      if (g?.k === 'valida' && this.p.own) ok = true;
      else {
        const val = g?.k === 'valida'; this.bd.setBadge(val ? [x.to, 'buona', '✓'] : g?.k === 'quasi' ? [x.to, 'imprecisione', '?!'] : [x.to, 'grave', '✕']); sound(val ? 'mossa' : 'sbagliato'); this.ult = g && { fen: prima, u, pv: g.pv };
        if (val && this.on.valida) this.on.valida(x, g); else { this.failed = true; this.on.bad?.(x, first, g); }
        if (g?.pv[0] && !val) this.bd.arrows([[g.pv[0], 'r']]); await sleep(g ? 1500 : 650); if (this.tk !== tk || this.done) return; this.bd.arrows([]); this.bd.badge = null; this.bd.set(this.c.fen()); this.busy = false; return;
      }
      this.busy = false;
    }
    this.c = c; this.i++; this.bd.setBadge([x.to, 'migliore', '✓']);
    if (this.i >= this.p.moves.length || c.isCheckmate()) { this.finish(); sound('giusto'); return; }
    moveSound(c, x); this.on.good?.(x, motifs(prima, u).filter(z => !/^cambia/.test(z))[0]); this.busy = true; await sleep(480); if (this.tk !== tk) return; this.bd.badge = null; this.auto(); this.busy = false; this.pronta();
  }
  /** Fa vedere sulla scacchiera come viene punita l'ultima mossa sbagliata. */
  async mostra() {
    const z = this.ult; if (!z || this.busy) return; const tk = this.tk, fine = this.c.fen(), col = this.bd.color; this.busy = true; this.bd.color = null; this.bd.arrows([]); this.bd.mark([]); this.bd.badge = null; const c = load(z.fen); this.bd.set(z.fen);
    for (const u of [z.u, ...z.pv.slice(0, 3)]) { await sleep(750); if (this.tk !== tk) return; const m = tryMove(c, u); if (!m) break; this.bd.set(c.fen(), { last: [m.from, m.to] }); moveSound(c, m); }
    await sleep(1300); if (this.tk !== tk) return; this.bd.set(fine); this.bd.color = col; this.busy = false;
  }
  finish() { this.done = true; this.bd.color = null; this.on.solved?.(!this.failed && !this.hints); }
  hint() { if (this.done || this.busy) return null; const u = this.p.moves[this.i], n = ++this.hints; if (n === 1) { this.bd.mark([[u.slice(0, 2), 'h']]); const m = motifs(this.c.fen(), u); return m.length ? `Muovi il pezzo evidenziato: ${m[0]}.` : 'Muovi il pezzo evidenziato.'; } this.bd.arrows([[u, 'g']]); return `La mossa è ${firstSan(this.c.fen(), [u])}.`; }
  async solution() { if (this.done || !this.p) return; const tk = this.tk = {}; this.shown = true; this.failed = true; this.busy = true; this.done = true; this.bd.color = null; this.bd.arrows([]); this.bd.mark([]); this.bd.badge = null; this.bd.set(this.c.fen()); while (this.i < this.p.moves.length) { await sleep(650); if (this.tk !== tk) return; this.auto(); } this.on.solved?.(false); }
}
/** Bottone che mostra la risposta dell'avversario. */
export const vedi = g => g?.pv?.length ? `<div class="btns"><button class="btn sm" data-t="vedi">${ic('occhio')} Fammi vedere</button></div>` : '';
const mvo = u => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
export function rate(p, ok) {
  const z = S.puz, ex = 1 / (1 + 10 ** ((p.rating - z.rating) / 400)), k = 14 + z.rd / 350 * 70, d = Math.round(k * ((ok ? 1 : 0) - ex)); z.rating = Math.max(200, z.rating + d); z.rd = Math.max(45, z.rd * .94); z.n++; if (ok) { z.ok++; z.streak++; } else z.streak = 0; z.best = Math.max(z.best, z.rating); z.hist = [...z.hist, z.rating].slice(-80); z.seen[p.id] = ok ? 1 : 0; mark('p'); return d;
}
export function puzzleHub(root) {
  const z = S.puz, d = today(), e = daRipassare().length;
  root.innerHTML = `<div class="page"><section class="hero puz"><div><h1>Problemi</h1><p>Il tuo punteggio</p><b class="num">${Math.round(z.rating)}</b><p class="s">${plural(z.n, 'risolto o tentato', 'risolti o tentati')}, ${z.n ? Math.round(z.ok / z.n * 100) : 0}% giusti al primo colpo</p><button class="btn big pri" data-go="classificati">${ic('gioca')} Risolvi</button></div>${spark(z.hist)}</section>
  <div class="tiles"><button class="tile a" data-go="giorno">${ic('giorno')}<b>Problema del giorno</b><small>${S.daily[d] ? 'Risolto. Puoi fare quelli passati' : 'Più tutti quelli passati'}</small></button><button class="tile b" data-go="corsa">${ic('corsa')}<b>Corsa</b><small>Record: ${S.rush.m3} in 3 min, ${S.rush.m5} in 5, ${S.rush.surv} sopravvivenza</small></button><button class="tile c" data-go="errori">${ic('errori')}<b>I tuoi errori</b><small>${e ? plural(e, 'posizione', 'posizioni') + ' da ripassare oggi' : S.errs.length ? 'Per oggi sei a posto' : 'Gioca una partita per crearli'}</small></button></div>
  <h2>Per tema</h2>${GR.map(([t, k]) => `<h3>${t}</h3><div class="chips">${k.map(x => `<button data-go="tema-${x}">${TH[x]}</button>`).join('')}</div>`).join('')}<p class="note">Oltre 42.000 problemi presi dal database aperto di Lichess (CC0). Li fai quando vuoi, quanti ne vuoi.</p></div>`;
  root.onclick = async ev => {
    const b = ev.target.closest('[data-go]')?.dataset.go; if (!b) return; if (b === 'giorno') return go('calendario'); if (b === 'errori' && !S.errs.length) return toast('Gioca una partita: gli errori finiscono qui');
    if (b === 'corsa') { const v = await dialog('Corsa', `<p>Più ne risolvi, più diventano difficili. Tre errori e finisce.</p><div class="menu"><button data-v="m3">${ic('tempo')} 3 minuti</button><button data-v="m5">${ic('tempo')} 5 minuti</button><button data-v="surv">${ic('fuoco')} Sopravvivenza, senza tempo</button></div>`); if (v) go('corsa', v); return; } go('problema', b);
  };
}
export function calendarView(root) {
  let d = new Date(); d.setDate(1); const draw = () => {
    const y = d.getFullYear(), m = d.getMonth(), n = new Date(y, m + 1, 0).getDate(), off = (new Date(y, m, 1).getDay() + 6) % 7, t = today(); let s = '<i></i>'.repeat(off);
    for (let i = 1; i <= n; i++) { const k = today(new Date(y, m, i)); s += `<button data-d="${k}" ${k > t ? 'disabled' : ''} class="${S.daily[k] ? 'ok' : ''} ${k === t ? 'og' : ''}">${i}${S.daily[k] ? ic('ok') : ''}</button>`; }
    root.innerHTML = `<div class="page nar"><h1>Problema del giorno</h1><div class="calh"><button data-m="-1" aria-label="Mese precedente">${ic('indietro')}</button><b>${d.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' })}</b><button data-m="1" aria-label="Mese successivo">${ic('avanti')}</button></div><div class="cal">${['L', 'M', 'M', 'G', 'V', 'S', 'D'].map(x => `<small>${x}</small>`).join('')}${s}</div><button class="btn big pri" data-d="${t}">${ic('gioca')} ${S.daily[t] ? 'Rivedi quello di oggi' : 'Risolvi quello di oggi'}</button></div>`;
  }; draw();
  root.onclick = e => { const m = e.target.closest('[data-m]'); if (m) { d.setMonth(d.getMonth() + +m.dataset.m); return draw(); } const b = e.target.closest('[data-d]'); if (b) go('problema', 'giorno-' + b.dataset.d); };
}
export function puzzleView(root, mode) {
  const theme = mode.startsWith('tema-') ? mode.slice(5) : null, day = mode.startsWith('giorno-') ? mode.slice(7) : null, own = mode === 'errori', so = mode.startsWith('sosta-') ? sosta(mode.slice(6)) : null, rated = mode === 'classificati'; let fatti = so && stelle(so.id) < SOSTA ? stelle(so.id) : 0; let dead = false, p, scored, ownQ = own ? daRipassare().sort((a, b) => a.ok - b.ok) : [], qi = 0;
  root.innerHTML = `<div class="stage"><div class="col"><div class="turnbar" id="tb"></div><div class="bw"></div></div><div class="side"><div class="say" id="say" aria-live="polite"></div><div class="tools" id="tl"></div></div></div>`;
  const bd = new Board($('.bw', root), {}), say = (cls, t, x = '') => { $('#say', root).className = 'say ' + cls; $('#say', root).innerHTML = `${tutor(cls || 'val')}<div><p>${t}</p>${x}</div>`; };
  const tools = done => $('#tl', root).innerHTML = done ? `<button data-t="ana">${ic('analisi')}<span>Analizza</span></button><button data-t="again">${ic('annulla')}<span>Rifai</span></button><button data-t="next" class="pri">${ic('avanti')}<span>${day ? 'Calendario' : 'Prossimo'}</span></button>` : `<button data-t="hint">${ic('idea')}<span>Aiuto</span></button><button data-t="sol">${ic('ok')}<span>Soluzione</span></button><button data-t="next">${ic('avanti')}<span>Salta</span></button>`;
  const score = ok => { if (scored) return null; scored = true; if (own) { const x = S.errs.find(e => e.id === p.id); if (x) ripassa(x, ok); mark('p'); return null; } esito(p.themes, ok ? 1 : 0); if (day) { if (ok) S.daily[day] = 1; S.puz.seen[p.id] = ok ? 1 : 0; mark('p'); return null; } const d = rated ? rate(p, ok) : (S.puz.seen[p.id] = ok ? 1 : 0, mark('p'), null); save('base'); return d; };
  const sv = new Solver(bd, {
    ready(me) { tools(false); $('#tb', root).innerHTML = `<i class="${me}"></i><b>${me === 'w' ? 'Muove il Bianco' : 'Muove il Nero'}</b><span>${so ? `Sosta, ${Math.min(fatti + 1, SOSTA)} di ${SOSTA}` : rated ? `Punteggio ${Math.round(S.puz.rating)}` : theme ? TH[theme] : day ? new Date(day + 'T12:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'long' }) : `Contro ${esc(p.vs)}`}</span>`; say('', own ? `Qui avevi giocato <b>${san(p.played)}</b>. Trova di meglio.` : 'Trova la mossa migliore.'); },
    good(x, z) { say('ok', `${z ? `Giusto: ${z}. ` : ''}${pick(['Continua.', 'E adesso?', 'Non fermarti.'])}`); }, valida(x, g) { say('val', `${md(g.t)} Ma qui c'è una mossa ancora più forte: cercala.`); }, bad(x, first, g) { const d = first ? score(false) : null; say(g?.k === 'quasi' ? 'val' : 'ko', `${g ? md(g.t) : `<b>${san(x.san)}</b> non è la mossa giusta.`} Riprova.${d ? ` <em>${d}</em>` : ''}`, vedi(g)); },
    solved(ok) { const d = score(ok); if (so && !sv.shown && !contato) { contato = true; fatti++; if (fatti > stelle(so.id)) { S.eg['so-' + so.id] = fatti; save('base'); } } tools(true); const T = altri(p.themes?.filter(t => TH[t] && !['middlegame', 'endgame', 'opening'].includes(t))); say(sv.failed || sv.hints ? 'val' : 'ok', `${sv.shown ? 'Ecco la soluzione.' : sv.failed ? 'Trovata, anche se non al primo colpo.' : sv.hints ? 'Risolto con un aiuto.' : pick(['Risolto!', 'Perfetto.', 'Colpo trovato!'])}${d ? ` <em class="up">${d > 0 ? '+' : ''}${d}</em>` : ''}${S.puz.streak > 2 && rated ? ` ${S.puz.streak} di fila.` : ''}`, `<p class="idea">${md(sv.motivo())}</p>${idea(p.themes, TH)}${T.length ? `<div class="chips sm">${T.map(t => `<span>${TH[t]}</span>`).join('')}</div>` : ''}${p.rating ? `<p class="note">Difficoltà ${p.rating}</p>` : ''}`); },
  });
  let carico = false, contato = false;
  async function next() {
    if (carico) return; if (so && fatti >= SOSTA) { sound('vittoria'); await dialog('Sosta completata', `<div class="promoz st">${ic('stella')}</div><p class="ctr">La stella è tua. Il percorso continua.</p>`, [['Torna al percorso', 'p', 'pri']]); if (!dead) go('impara'); return; } carico = true; try { await prossimo(); } finally { carico = false; }
  }
  async function prossimo() {
    scored = false; contato = false; $('#tl', root).innerHTML = ''; sv.done = true; bd.color = null; say('', 'Carico il problema…'); try {
      if (own) { if (!ownQ.length) { say('ok', 'Per oggi hai ripassato tutto. Gli errori tornano nei prossimi giorni, finché non li sai a memoria.'); $('#tl', root).innerHTML = ''; return; } if (qi >= ownQ.length) { ownQ = []; return prossimo(); } const e = ownQ[qi++]; p = { ...e, own: true, moves: [e.sol] }; }
      else if (day) p = await dailyPuzzle(day); else if (so) p = await nextPuzzle({ rating: Math.min(so.max - 100, Math.max(S.puz.rating, so.max - 400)), max: so.max, theme: so.temi[fatti % so.temi.length] }); else p = await nextPuzzle({ rating: S.puz.rating + (rated ? Math.random() * 160 - 80 : 0), theme });
    } catch { if (!dead) say('ko', 'Non riesco a caricare i problemi. Controlla la connessione.', `<button class="btn sm pri" data-t="next">Riprova</button>`); return; } if (!dead) sv.load(p);
  }
  root.onclick = e => { const t = e.target.closest('[data-t]')?.dataset.t; if (!t || carico && t !== 'next') return; if (t === 'vedi') sv.mostra(); if (t === 'hint') { const x = sv.hint(); if (x) say('', x); } if (t === 'sol') { score(false); sv.solution(); } if (t === 'again') { scored = true; sv.load(p); } if (t === 'next') { if (day && p) return go('calendario'); next(); } if (t === 'ana') { const c = load(p.fen), mv = []; for (const u of p.own ? p.pv.split(' ') : p.moves) { const m = tryMove(c, u); if (!m) break; mv.push(m.san); } setFree({ start: p.fen, moves: mv, quick: 1 }); go('analisi', 'libera'); } };
  next(); return () => { dead = true; sv.tk = null; save('base'); };
}
export function rushView(root, kind) {
  let dead = false, n = 0, err = 0, left = kind === 'm3' ? 180000 : kind === 'm5' ? 300000 : null, r = 500, p, tick, over = false, q = []; const skip = new Set();
  root.innerHTML = `<div class="stage"><div class="col"><div class="turnbar rush"><b id="rn">0</b><span id="rx"></span><em id="rt">${left ? fmtClock(left) : '∞'}</em></div><div class="bw"></div></div><div class="side"><div class="say" id="say"></div><div class="rlog" id="rl"></div></div></div>`;
  const bd = new Board($('.bw', root), {}), st = () => { $('#rn', root).textContent = n; $('#rx', root).innerHTML = [0, 1, 2].map(i => `<i class="${i < err ? 'x' : ''}">${ic('no')}</i>`).join(''); };
  const log = ok => $('#rl', root).insertAdjacentHTML('beforeend', `<i class="${ok ? 'ok' : 'ko'}">${p.rating}</i>`);
  const sv = new Solver(bd, { muto: true, ready(me) { $('#say', root).innerHTML = `<div><p>${me === 'w' ? 'Muove il Bianco' : 'Muove il Nero'}</p></div>`; }, bad() { log(false); err++; st(); S.puz.seen[p.id] = 0; mark('p'); if (err >= 3) return end(); setTimeout(next, 500); }, solved(ok) { if (sv.failed) return; n++; r += n < 10 ? 45 : 32; log(true); st(); S.puz.seen[p.id] = 1; mark('p'); setTimeout(next, 260); } });
  const get = () => nextPuzzle({ rating: r, skip, seen: {} }).then(x => { if (x) skip.add(x.id); return x; });
  async function next() { if (dead || over) return; try { p = await (q.shift() || get()); } catch { $('#say', root).innerHTML = '<div><p class="err">Connessione assente: non riesco a caricare i problemi.</p></div>'; over = true; return; } if (dead || over) return; if (!p) return end(); sv.load(p); q.push(get()); if (left && !tick) { let t0 = performance.now(); tick = setInterval(() => { const z = performance.now(); left -= z - t0; t0 = z; $('#rt', root).textContent = fmtClock(left); if (left <= 0) end(); }, 100); } }
  async function end() { if (over) return; over = true; clearInterval(tick); sv.tk = null; bd.color = null; const rec = n > S.rush[kind]; if (rec) S.rush[kind] = n; save('base'); sound(rec ? 'vittoria' : 'fine'); await sleep(500); if (dead) return; const v = await dialog(rec ? 'Nuovo record!' : 'Corsa finita', `<div class="res win"><b class="num">${n}</b></div><p class="ctr">${n === 1 ? 'problema risolto' : 'problemi risolti'}. Record: ${S.rush[kind]}</p>`, [['Ancora', 1, 'pri'], ['Torna ai problemi', 0]]); if (v === 1) go('corsa', kind); else if (v === 0) go('problemi'); }
  st(); next(); return () => { dead = true; over = true; clearInterval(tick); sv.tk = null; };
}
