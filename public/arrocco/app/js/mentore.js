// Allenamento su misura: raccoglie gli errori delle partite, trova i punti deboli, prepara la sessione di oggi e misura i progressi.
import { load, tryMove, san, uciOf, today, plural, esc, $, sleep, pick, START } from './util.js';
import { S, ganci, set, save, mark, addGame } from './state.js';
import { review, categoria, errorsToPuzzles, BAD } from './coach.js';
import { Solver, nextPuzzle, TH, vedi } from './puzzles.js';
import { idea, altri } from './perche.js';
import { tutor } from './tutor.js';
import { Board } from './board.js';
import { ic, md, toast, dialog } from './ui.js';
import { ALL } from './lessons.js';
import { sound } from './sound.js';
import { go } from './router.js';

/** Categorie di errore: nome, frase, temi dei problemi, lezioni collegate. */
export const CAT = {
  pezzi: ['Pezzi in presa', 'lasci materiale indifeso', ['hangingPiece', 'trappedPiece', 'capturingDefender'], ['indifesi', 'contare']],
  doppi: ['Doppi attacchi subiti', 'subisci forchette, inchiodature o scoperte', ['fork', 'pin', 'discoveredAttack'], ['forchetta', 'inchiodatura', 'scoperta']],
  occasioni: ['Colpi non visti', 'ti sfugge un colpo che vince materiale', ['fork', 'pin', 'hangingPiece', 'discoveredAttack', 'deflection'], ['difensore', 'infilata', 'deviazione']],
  mattoSi: ['Matti subiti', 'non vedi arrivare il matto', ['defensiveMove', 'backRankMate', 'mateIn2'], ['corridoio', 'attacco']],
  mattoNo: ['Matti non visti', 'hai il matto e non lo giochi', ['mateIn1', 'mateIn2', 'mateIn3'], ['matto1', 'matto2', 'schemi']],
  apertura: ['Apertura', "perdi terreno nell'apertura", ['opening', 'attackingF2F7'], ['principi', 'profilassi']],
  finale: ['Finali', 'sbagli nei finali', ['pawnEndgame', 'rookEndgame', 'endgame'], ['opposizione', 'casechiave', 'lucena']],
  piano: ['Piani nel mediogioco', 'scegli il piano sbagliato', ['quietMove', 'exposedKing', 'kingsideAttack'], ['peggiore', 'scambi', 'avamposto']],
};
const PESO = { mattoSi: 1.3, mattoNo: 1.2, pezzi: 1.2, doppi: 1.2, occasioni: 1, finale: 1, apertura: .9, piano: .7 };

/** Riassunto compatto di una partita analizzata: resta anche quando l'analisi completa viene alleggerita. */
export function registra(g) {
  if (!g.rev || !g.bot) return; const c = load(g.start), o = { id: g.id, t: g.ts, a: g.rev.acc[g.color], n: 0, p: 0, g: 0, c: {} };
  g.moves.forEach((s, i) => { const fen = c.fen(), us = c.turn(), m = c.move(s), x = g.rev.mv[i]; if (us !== g.color) return; o.n++; if (!['errore', 'persa', 'grave'].includes(x.k) || !x.pa) return; const k = categoria(fen, uciOf(m), x, i ? g.rev.mv[i - 1].e : g.rev.e0, x.e); if (!k) return; o.c[k.c] = (o.c[k.c] || 0) + 1; if (k.p) o.p++; if (x.k === 'grave') o.g++; });
  S.stat = [o, ...(S.stat || []).filter(x => x.id !== g.id)].sort((a, b) => b.t - a.t).slice(0, 300);
}
/** Salva l'esito di un'analisi: partita, riassunto, problemi dagli errori. */
export function archivia(g, r) {
  g.rev = r; addGame(g); S.games.sort((a, b) => b.ts - a.ts); registra(g); const have = new Set(S.errs.map(x => x.id)); S.errs = [...errorsToPuzzles(g, r).filter(x => !have.has(x.id)), ...S.errs].slice(0, 200); for (const f of ganci.analisi) f(g); save('base');
}
const valide = () => (S.stat || []).filter(x => x.n >= 8);
/** Punti deboli, dal più pesante. Le partite recenti contano di più, i problemi risolti alleggeriscono. */
export function punti() {
  const L = valide().slice(0, 25), out = {}; let tot = 0; L.forEach((x, i) => { const w = .94 ** i; tot += w; for (const k in x.c) if (CAT[k]) (out[k] ||= { k, v: 0, n: 0 }).v += w * x.c[k]; if (i < 10) for (const k in x.c) if (out[k]) out[k].n += x.c[k]; });
  return Object.values(out).map(o => { const e = CAT[o.k][2].map(t => S.th?.[t]).filter(Boolean), bravo = e.length ? e.reduce((a, x) => a + x[1], 0) / e.length : .5; return { ...o, v: o.v / Math.max(1, tot) * PESO[o.k] * (1.35 - .7 * bravo) }; }).filter(o => o.v > .02).sort((a, b) => b.v - a.v);
}
/** Esito di un problema, per tema: media mobile dei successi. */
export function esito(themes, ok) { S.th ||= {}; for (const t of themes || []) if (TH[t]) { const [n, e] = S.th[t] || [0, .5]; S.th[t] = [n + 1, Math.round((e + (ok - e) * (n < 6 ? .3 : .15)) * 1000) / 1000]; } }
const GG = [1, 3, 7, 21, 60];
export function ripassa(e, ok) { e.ok = ok ? (e.ok || 0) + 1 : 0; const d = new Date(); d.setDate(d.getDate() + (ok ? GG[Math.min(e.ok - 1, 4)] : 1)); e.due = today(d); }
export const daRipassare = () => S.errs.filter(e => (e.ok || 0) < 5 && (!e.due || e.due <= today()));

/** La sessione di oggi, uguale per tutto il giorno. */
export function piano() {
  const d = today(); if (S.plan?.d === d && S.plan.it?.length) return S.plan; const w = punti(), it = [], due = daRipassare().slice(0, 3);
  for (const e of due) it.push({ k: 'e', id: e.id });
  if (w.length) { const [a, b = a] = w; for (let i = 0; i < 5; i++) it.push({ k: 'p', c: a.k, t: CAT[a.k][2][i % 3 ? i % CAT[a.k][2].length : 0] }); if (b !== a) for (let i = 0; i < 3; i++) it.push({ k: 'p', c: b.k, t: CAT[b.k][2][i % CAT[b.k][2].length] }); }
  else for (const [c, t] of [['pezzi', 'hangingPiece'], ['mattoNo', 'mateIn1'], ['doppi', 'fork'], ['doppi', 'pin'], ['mattoNo', 'mateIn2'], ['occasioni', 'discoveredAttack'], ['finale', 'pawnEndgame'], ['mattoSi', 'defensiveMove']]) it.push({ k: 'p', c, t });
  while (it.length < 8) it.push({ k: 'p', c: 'occasioni', t: pick(['fork', 'pin', 'skewer']) });
  const les = (w.length ? w.slice(0, 3).flatMap(x => CAT[x.k][3]) : ['indifesi']).find(id => !S.lessons[id]?.done) || null; S.plan = { d, it, i: 0, ok: 0, les, foc: w.slice(0, 2).map(x => x.k), ts: Date.now() }; save('base'); return S.plan;
}
/** Riquadro in Home. */
export function riquadro() {
  const P = piano(), n = P.it.length, fatto = P.i >= n, f = P.foc.map(k => CAT[k]?.[0].toLowerCase()).filter(Boolean);
  return `<button class="oggi ${fatto ? 'ok' : ''}" data-go="allenamento"><svg viewBox="0 0 44 44" class="ring" aria-hidden="true"><circle cx="22" cy="22" r="18"/><circle class="v" cx="22" cy="22" r="18" pathLength="100" stroke-dasharray="${P.i / n * 100} 100"/></svg><span><b>${fatto ? 'Allenamento di oggi completato' : P.i ? 'Riprendi l\'allenamento' : 'Allenamento di oggi'}</b><small>${fatto ? `${P.ok} giusti su ${n}. Domani ne trovi uno nuovo` : `${n - P.i} esercizi su misura${f.length ? ': ' + esc(f.join(', ')) : ', per capire da dove partire'}`}</small></span>${ic(fatto ? 'ok' : 'avanti')}</button>`;
}
export function allenamentoView(root) {
  const P = piano(); let dead = false, p, it, segnato; if (P.i >= P.it.length) return riepilogo(root, P);
  root.innerHTML = `<div class="stage"><div class="col"><div class="dots2" id="ds"></div><div class="turnbar" id="tb"></div><div class="bw"></div></div><div class="side"><div class="say" id="say" aria-live="polite"></div><div class="tools" id="tl"></div></div></div>`;
  const bd = new Board($('.bw', root), {}), say = (c, t, x = '') => { $('#say', root).className = 'say ' + c; $('#say', root).innerHTML = `${tutor(c || 'val')}<div><p>${t}</p>${x}</div>`; };
  const tools = fine => $('#tl', root).innerHTML = fine ? `<button data-t="next" class="pri">${ic('avanti')}<span>${P.i >= P.it.length ? 'Vedi com\'è andata' : 'Continua'}</span></button>` : `<button data-t="hint">${ic('idea')}<span>Aiuto</span></button><button data-t="sol">${ic('ok')}<span>Soluzione</span></button><button data-t="skip">${ic('avanti')}<span>Salta</span></button>`;
  const segna = ok => { if (segnato) return; segnato = true; if (it.k === 'e') { const e = S.errs.find(x => x.id === it.id); if (e) ripassa(e, ok); } else { esito(p.themes, ok ? 1 : 0); S.puz.seen[p.id] = ok ? 1 : 0; } if (ok) P.ok++; P.i++; P.ts = Date.now(); S.plan = P; mark('p'); if (P.i === P.it.length) mark('a'); };
  const sv = new Solver(bd, {
    ready(me) { tools(false); $('#tb', root).innerHTML = `<i class="${me}"></i><b>${me === 'w' ? 'Muove il Bianco' : 'Muove il Nero'}</b><span>${it.k === 'e' ? 'Dalle tue partite' : esc(CAT[it.c][0])}</span>`; say('', it.k === 'e' ? `Contro ${esc(p.vs)} qui avevi giocato <b>${san(p.played)}</b>. Trova di meglio.` : P.foc.includes(it.c) ? `Su misura: nelle ultime partite ${CAT[it.c][1]}. Trova la mossa migliore.` : 'Trova la mossa migliore.'); },
    good(x, z) { say('ok', `${z ? `Giusto: ${z}. ` : ''}${pick(['Continua.', 'E adesso?'])}`); }, valida(x, g) { say('val', `${md(g.t)} Ma qui c'è una mossa ancora più forte: cercala.`); }, bad(x, first, g) { if (first) segna(false); say(g?.k === 'quasi' ? 'val' : 'ko', `${g ? md(g.t) : `<b>${san(x.san)}</b> non è la mossa giusta.`} Riprova.`, vedi(g)); },
    solved(ok) { segna(ok); tools(true); say(ok ? 'ok' : 'val', ok ? pick(['Risolto!', 'Perfetto.', 'Colpo trovato!']) : sv.shown ? 'Ecco la soluzione: guardala bene, tornerà.' : 'Trovata, anche se non al primo colpo.', `<p class="idea">${md(sv.motivo())}</p>` + (it.k === 'p' ? `${idea(p.themes, TH)}<div class="chips sm">${altri(p.themes.filter(t => TH[t] && !['middlegame', 'endgame', 'opening'].includes(t))).map(t => `<span>${TH[t]}</span>`).join('')}</div>` : '')); },
  });
  let carico = false;
  async function next() { if (carico) return; carico = true; try { return await prossimo(); } finally { carico = false; } }
  async function prossimo() {
    $('#tl', root).innerHTML = ''; sv.done = true; bd.color = null; if (P.i >= P.it.length) { save('base'); sound('vittoria'); return riepilogo(root, P); } segnato = false; it = P.it[P.i]; $('#ds', root).innerHTML = P.it.map((_, k) => `<i class="${k < P.i ? 'd' : k === P.i ? 'c' : ''}"></i>`).join(''); say('', 'Preparo la posizione…');
    if (it.k === 'e') { const e = S.errs.find(x => x.id === it.id); if (!e) { P.it.splice(P.i, 1); return prossimo(); } p = { ...e, own: true, moves: [e.sol] }; }
    else try { p = await nextPuzzle({ rating: S.puz.rating - 60 + Math.random() * 120, theme: it.t }) || await nextPuzzle({ rating: S.puz.rating }); } catch { if (!dead) say('ko', 'Non riesco a caricare gli esercizi. Controlla la connessione.', '<button class="btn sm pri" data-t="next">Riprova</button>'); return; }
    if (!dead) sv.load(p);
  }
  root.onclick = e => { const t = e.target.closest('[data-t]')?.dataset.t; if (!t || carico) return; if (t === 'next') next(); if (t === 'vedi') sv.mostra(); if (t === 'hint') { const x = sv.hint(); if (x) say('', x); } if (t === 'sol' && !sv.done) { segna(false); sv.solution(); } if (t === 'skip') { segna(false); next(); } }; next();
  return () => { dead = true; sv.tk = null; save('base'); };
}
function riepilogo(root, P) {
  const n = P.it.length, l = ALL.find(x => x.id === P.les && !S.lessons[x.id]?.done), q = P.ok / n;
  root.innerHTML = `<div class="page nar fineall"><h1>${q >= .8 ? 'Ottimo allenamento' : q >= .5 ? 'Buon allenamento' : 'Allenamento fatto'}</h1><div class="res win"><b class="num">${P.ok}</b><span>su ${n}</span></div><p class="ctr">${q >= .8 ? 'Domani alzo un po\' l\'asticella.' : 'Quelli sbagliati tornano tra qualche giorno, finché non diventano facili.'}</p>${l ? `<section class="nextl flat"><small>Per fissare le idee</small><h2>${esc(l.name)}</h2><p>${esc(l.sub)}</p><button class="btn pri" data-l="${l.id}">${ic('impara')} Apri la lezione</button></section>` : ''}<div class="btns wrap"><button class="btn ${l ? '' : 'pri'}" data-x="gioca">${ic('gioca')} Gioca una partita</button><button class="btn" data-x="progressi">Vedi i progressi</button><button class="btn" data-x="altri">Altri esercizi</button></div></div>`;
  root.onclick = e => { const a = e.target.closest('[data-l]'), x = e.target.closest('[data-x]')?.dataset.x; if (a) go('lezione', a.dataset.l); if (x === 'altri') { const w = punti()[0]; go('problema', w ? 'tema-' + CAT[w.k][2][0] : 'classificati'); } else if (x) go(x); };
}

/** Analizza da sola, con calma, le partite non ancora riviste: mai mentre si gioca. */
let attivo = false;
export async function analisiAutomatica(fatto) {
  for (const g of S.games.slice(0, 40)) if (g.rev && g.bot && !(S.stat || []).some(x => x.id === g.id)) registra(g);
  if (attivo || !set().auto) return; attivo = true;
  try {
    for (;;) {
      const g = S.games.slice(0, 30).find(x => !x.rev && !x.noan && x.moves.length >= 12); if (!g) break; const libero = () => !document.hidden && !['partita', 'stanza', 'analisi', 'allenamento', 'problema', 'corsa', 'lezione', 'finale'].includes(document.body.dataset.view);
      while (!libero()) await sleep(1500); const r = review(g.start, g.moves, 'rapida', () => { if (!libero()) r.cancel(); }), x = await r.promise.catch(() => { g.noan = 1; return null; }); if (x && !g.rev) { x.auto = 1; archivia(g, x); fatto(g); } else await sleep(1500);
    }
  } finally { attivo = false; }
}

/** Confronto tra le prime e le ultime partite. */
const al = n => (/^(8|11,)/.test(n) ? "all'" : 'al ') + n;
export function andamento() {
  const L = valide().slice().reverse(), k = Math.min(10, Math.floor(L.length / 2)); if (L.length < 6) return null; const m = (a, f) => a.reduce((x, y) => x + f(y), 0) / a.length, A = L.slice(0, k), B = L.slice(-k);
  return { k, prima: { p: m(A, x => x.p), a: m(A, x => x.a || 0) }, ora: { p: m(B, x => x.p), a: m(B, x => x.a || 0) }, L };
}
const vir = x => x.toFixed(1).replace('.', ',');
export function linea(id, vals, lab, { min, max, unit = '', int }) {
  const vir = x => int ? Math.round(x) : x.toFixed(1).replace('.', ',');
  const W = 320, H = 120, X = i => 6 + i / Math.max(1, vals.length - 1) * (W - 12), Y = v => H - 8 - (v - min) / Math.max(.001, max - min) * (H - 20);
  return `<div class="gr" data-g="${id}" data-v="${vals.join(',')}" data-u="${unit}" data-i="${int ? 1 : ''}" data-l="${esc(lab.join('|'))}"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path class="g" d="M0 ${Y(min)}H${W}M0 ${Y((min + max) / 2)}H${W}M0 ${Y(max)}H${W}"/><path class="l" d="${vals.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join('')}"/></svg><em style="top:${Y(max) / H * 100}%">${vir(max)}${unit}</em><em style="top:${Y(min) / H * 100}%">${vir(min)}${unit}</em><i class="pt" style="left:${X(vals.length - 1) / W * 100}%;top:${Y(vals.at(-1)) / H * 100}%"></i><b class="tip" hidden></b></div>`;
}
export function progressiView(root) {
  const t = andamento(), w = punti(), V = valide(), max = w[0]?.v || 1; let testa, sotto = '';
  if (t) { const d = t.prima.p - t.ora.p; testa = d > .15 ? `Regali meno pezzi: da ${vir(t.prima.p)} a ${vir(t.ora.p)} a partita` : d < -.15 ? `Ultimamente regali più pezzi: da ${vir(t.prima.p)} a ${vir(t.ora.p)} a partita` : `Perdi in media ${vir(t.ora.p)} pezzi a partita`; const e = t.ora.a - t.prima.a; sotto = `La precisione è ${Math.abs(e) < 1 ? 'stabile intorno' : `${e > 0 ? 'salita' : 'scesa'} d${al(vir(t.prima.a))}%`} ${al(vir(t.ora.a))}%. Confronto tra le prime e le ultime ${t.k} partite.`; }
  else testa = V.length ? `Ancora ${plural(6 - V.length, 'partita', 'partite')} per vedere l'andamento` : 'Gioca per vedere i tuoi progressi';
  const mm = (L, f, n = 5) => L.map((_, i) => { const a = L.slice(Math.max(0, i - n + 1), i + 1); return a.reduce((x, y) => x + f(y), 0) / a.length; }), lab = t ? t.L.map(x => new Date(x.t).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })) : [], pz = t && mm(t.L, x => x.p), pr = t && mm(t.L, x => x.a || 0), sa = (S.stat || []).reduce((a, x) => a + (x.c.occasioni || 0), 0);
  root.innerHTML = `<div class="page nar"><h1>${testa}</h1><p class="lead">${sotto || 'Dopo ogni partita l\'app la rivede da sola e raccoglie qui gli errori che si ripetono.'}</p>
  ${t ? `<h2>Pezzi persi a partita</h2>${linea('pz', pz, lab, { min: 0, max: Math.max(1, Math.ceil(Math.max(...pz) * 2) / 2) })}<h2>Precisione</h2>${linea('pr', pr, lab, { min: Math.max(0, Math.floor(Math.min(...pr) / 10) * 10), max: Math.min(100, Math.ceil(Math.max(...pr) / 10) * 10), unit: '%' })}<p class="note">Media mobile su cinque partite.</p><details class="tab"><summary>Vedi i numeri</summary><div class="scroll"><table><thead><tr><th>Partita</th><th>Pezzi persi</th><th>Errori gravi</th><th>Precisione</th></tr></thead><tbody>${t.L.slice().reverse().slice(0, 40).map((x, i) => `<tr><td>${lab[lab.length - 1 - i]}</td><td>${x.p}</td><td>${x.g}</td><td>${x.a ?? '–'}%</td></tr>`).join('')}</tbody></table></div></details>` : ''}
  <h2>Dove perdi di più</h2>${w.length ? `<div class="deb">${w.slice(0, 6).map(o => `<div><div class="dh"><b>${CAT[o.k][0]}</b><small>${o.n ? plural(o.n, 'volta', 'volte') + ' nelle ultime 10' : 'in passato'}</small></div><div class="dbar"><i style="width:${Math.max(4, o.v / max * 100)}%"></i></div><div class="btns"><button class="btn sm" data-t="${CAT[o.k][2][0]}">Allena</button><button class="btn sm" data-l="${CAT[o.k][3].find(id => !S.lessons[id]?.done) || CAT[o.k][3][0]}">Lezione</button></div></div>`).join('')}</div>` : `<p class="note">${V.length ? 'Nessun errore che si ripete: complimenti.' : 'Ancora nessun dato.'}</p>`}
  <div class="btns wrap"><button class="btn big pri" data-x="allenamento">Allenamento di oggi</button><button class="btn big" data-x="storia">La tua storia</button></div></div>`;
  root.onclick = e => { const a = e.target.closest('[data-t]'), l = e.target.closest('[data-l].btn'), x = e.target.closest('[data-x]'); if (a) go('problema', 'tema-' + a.dataset.t); if (l) go('lezione', l.dataset.l); if (x) go(x.dataset.x); };
  attivaGrafici(root);
}
/** Etichetta che segue il dito sui grafici. */
export function attivaGrafici(root) {
  root.querySelectorAll('.gr').forEach(g => { const v = g.dataset.v.split(',').map(Number), l = g.dataset.l.split('|'), tip = $('.tip', g), pt = $('.pt', g), f = +pt.style.left.replace('%', ''), y0 = pt.style.top, svg = $('.l', g).getAttribute('d').split(/[ML]/).filter(Boolean).map(s => s.split(' ').map(Number)); const show = e => { const r = g.getBoundingClientRect(), i = Math.max(0, Math.min(v.length - 1, Math.round((e.clientX - r.left) / r.width * (v.length - 1)))); pt.style.left = svg[i][0] / 320 * 100 + '%'; pt.style.top = svg[i][1] / 120 * 100 + '%'; tip.hidden = false; tip.textContent = `${l[i]}: ${g.dataset.i ? Math.round(v[i]) : vir(v[i])}${g.dataset.u}`; tip.style.left = Math.min(78, Math.max(18, svg[i][0] / 320 * 100)) + '%'; }; g.addEventListener('pointermove', show); g.addEventListener('pointerdown', show); g.addEventListener('pointerleave', () => { tip.hidden = true; pt.style.left = f + '%'; pt.style.top = y0; }); });
}
