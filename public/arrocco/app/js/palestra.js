// Palestra: partita su misura, rivincite col passato, una regola per partita, la tua storia.
import { load, winPct, esc, plural, today, san, $, hanging, IL, dec, other } from './util.js';
import { S, save, ganci, set } from './state.js';
import { CAT, linea, attivaGrafici } from './mentore.js';
import { BOTS, botById, avatar } from './bots.js';
import { startGame } from './play.js';
import { mini } from './board.js';
import { forza, stato as statoIo } from './specchio.js';
import { riassuntoNina } from './nina.js';
import { ic } from './ui.js';
import { go } from './router.js';
import { ALL } from './lessons.js';
const DI = 864e5;

// ---- Aiuti che svaniscono ----
/** In ordine di uscita: il primo è il primo a sparire. */
export const AIUTI = [['barra', 'la barra di valutazione', 'Barra di valutazione'], ['commento', 'il commento a ogni mossa', 'Commento alle mosse'], ['consigli', 'i suggerimenti', 'Suggerimenti'], ['domande', 'le domande prima di muovere', 'Domande prima di muovere'], ['avviso', "l'avviso sugli errori", 'Avviso sugli errori']];
export const livello = () => S.aiu?.l ?? AIUTI.length;
/** Aiuti attivi in una partita. */
export function aiuti(g) { const l = g.mode === 'assistita' ? 5 : g.mode === 'misura' ? g.aiu ?? livello() : 0, o = {}; AIUTI.forEach(([k], i) => o[k] = i >= AIUTI.length - l); if (g.mode === 'amichevole') o.consigli = true; if (set().domande === false) o.domande = false; o.ritira = g.mode === 'amichevole' || l > 0; return o; }
export const testoAiuti = (l = livello()) => l ? 'Attivi: ' + AIUTI.slice(AIUTI.length - l).map(a => a[2].toLowerCase()).join(', ') + '.' : 'Nessun aiuto: li hai superati tutti.';
/** Dopo una partita su misura: toglie un aiuto se non è servito, lo rimette se manca. Ritorna la frase da dire. */
export function pesaAiuti(g, mie) {
  if (g.mode !== 'misura' || mie < 10) return ''; const A = S.aiu ||= { l: AIUTI.length, b: 0, m: 0 }, avv = g.avv || 0, perso = g.res.win && g.res.win !== g.color, l = g.aiu ?? A.l; A.l = l; A.ts = Date.now();
  const bene = l ? avv <= 1 && (g.help || 0) <= 1 && (!perso || !avv) : !perso, male = l ? avv >= 4 || perso && avv >= 2 : perso; A.b = bene ? A.b + 1 : 0; A.m = male ? A.m + 1 : 0;
  if (A.b >= 2 && l > 0) { A.b = A.m = 0; A.l = l - 1; const a = AIUTI[AIUTI.length - l]; tappa('aiu' + A.l); save('base'); return `Due partite pulite: non ti serve più ${a[1]}. Dalla prossima lo tolgo.`.replace('lo tolgo', /^(la|le) /.test(a[1]) ? a[1].startsWith('le') ? 'le tolgo' : 'la tolgo' : a[1].startsWith('i ') ? 'li tolgo' : 'lo tolgo').replace(/serve più (i|le) /, 'servono più $1 '); }
  if (A.m >= (l ? 2 : 3) && l < AIUTI.length) { A.b = A.m = 0; A.l = l + 1; save('base'); return `Rimetto ${AIUTI[AIUTI.length - l - 1][1]}: ancora un po' di sostegno.`; }
  save('base'); return bene && l ? 'Aiuti quasi mai usati. Un\'altra così e ne tolgo uno.' : '';
}
/** L'avversario più vicino alla tua forza. */
export const allaPari = () => { const f = forza(); return BOTS.reduce((a, b) => Math.abs(b.elo - f) < Math.abs(a.elo - f) ? b : a); };
/** Pezzo messo in pericolo dall'ultima mossa della CPU. prima: posizione precedente. */
export function minaccia(prima, dopo, me) { const v = new Set(hanging(prima, me).filter(x => x.gain >= 2).map(x => x.sq)), L = hanging(dopo, me).filter(x => x.gain >= 2 && x.type !== 'p'); return { tutte: L, nuova: L.some(x => !v.has(x.sq)) }; }

// ---- Una partita, una regola ----
export const REGOLA = { pezzi: 'Prima di muovere, controlla che nessun tuo pezzo resti indifeso.', doppi: 'Guarda se una mossa avversaria può attaccare due tuoi pezzi insieme.', occasioni: 'Dopo ogni mossa avversaria chiediti: ha lasciato qualcosa da prendere?', mattoSi: 'Tieni d\'occhio gli scacchi che può darti, prima di attaccare.', mattoNo: 'Quando il suo re è scoperto, prova prima tutti gli scacchi.', apertura: 'Prime dieci mosse: centro, pezzi fuori, arrocco.', finale: 'Nel finale porta subito il re verso il centro.', piano: 'Se non sai cosa fare, migliora il tuo pezzo peggiore.' };
const PESO = { mattoSi: 4, mattoNo: 3, pezzi: 3, doppi: 3, occasioni: 2, finale: 1.5, apertura: 1.4, piano: 1 };
export function regola(g) {
  const x = (S.stat || []).find(z => z.id === g.id); if (!x || x.n < 8 || g.variant === 'posizione' || S.reg && g.ts <= S.reg.t) return; const R = S.reg, H = S.regs ||= [];
  if (R?.k) { H.unshift({ k: R.k, t: g.ts, ok: x.c[R.k] ? 0 : 1, id: g.id }); H.length = Math.min(H.length, 40); } const k = Object.entries(x.c).sort((a, b) => b[1] * (PESO[b[0]] || 1) - a[1] * (PESO[a[0]] || 1))[0]?.[0] || null; S.reg = { id: g.id, k, t: g.ts };
}
/** Riquadro nell'analisi: com'è andata la regola precedente e quella nuova. */
export function riquadroRegola(g) {
  const p = (S.regs || []).find(r => r.id === g.id), q = S.reg?.id === g.id ? S.reg : null, x = (S.stat || []).find(z => z.id === g.id); if (!p && !q) return '';
  return `<div class="regola">${p ? `<p class="${p.ok ? 'si' : 'no'}">${ic(p.ok ? 'ok' : 'annulla')} <span><b>${p.ok ? 'Regola rispettata' : 'Regola da riprovare'}</b> ${esc(REGOLA[p.k])}</span></p>` : ''}${q ? `<p>${ic('stella')} <span><b>${q.k ? 'Porta con te una cosa sola' : 'Partita pulita'}</b> ${q.k ? esc(REGOLA[q.k]) : 'Nessun errore importante da correggere.'}</span></p>` : ''}</div>`;
}
export const promemoria = () => S.reg?.k ? REGOLA[S.reg.k] : '';

// ---- Rivincita con il passato ----
export const ATTESA = 7;
/** Trova il punto in cui una partita persa era ancora giocabile. */
export function bivio(g) {
  if (!g.rev || !g.res?.win || g.res.win === g.color || !g.bot || g.bot.id === 'amico' || ['posizione', 'cieca'].includes(g.variant)) return null; const c = load(g.start), w = e => g.color === 'w' ? winPct(e) : 100 - winPct(e); let b = null;
  g.moves.forEach((s, i) => { const fen = c.fen(), us = c.turn(), x = g.rev.mv[i]; c.move(s); if (us !== g.color || !x || x.l < 12) return; const p = w(i ? g.rev.mv[i - 1].e : g.rev.e0); if (p >= 42 && (!b || x.l > b.l)) b = { l: x.l, fen, m: s, n: Math.floor(i / 2) + 1, p: Math.round(p) }; }); return b;
}
export function raccogli(g) { const R = S.riv ||= []; if (R.some(x => x.id === g.id)) return; const b = bivio(g); if (!b) return; R.push({ id: g.id, t: g.ts, fen: b.fen, m: b.m, n: b.n, p: b.p, col: g.color, vs: { id: g.bot.id, name: g.bot.name, elo: g.bot.elo }, e: 0, k: 0 }); R.sort((a, b) => a.t - b.t); if (R.length > 60) R.splice(R.findIndex(x => x.e === 1) >= 0 ? R.findIndex(x => x.e === 1) : 0, 1); }
export const pronte = () => (S.riv || []).filter(x => x.e < 1 && Date.now() - x.t >= ATTESA * DI);
const fa = t => { const d = Math.round((Date.now() - t) / DI); return d < 14 ? `${d} giorni fa` : d < 60 ? `${Math.round(d / 7)} settimane fa` : `${Math.round(d / 30)} mesi fa`; };
export function giocaRivincita(id) { const x = (S.riv || []).find(z => z.id === id); if (x) startGame({ bot: x.vs.id, elo: x.vs.elo, col: x.col, tc: 'no', mode: 'sfida', variant: 'posizione' }, x.fen, { riv: x.id }); }
/** Esito di una rivincita: ritorna la frase da mostrare. */
export function esitoRivincita(g) {
  const x = g.riv && (S.riv || []).find(z => z.id === g.riv); if (!x) return ''; const v = g.res.win === g.color ? 1 : g.res.win ? 0 : .5; x.k++; x.ts = Date.now(); if (v > x.e) x.e = v; if (v === 1) tappa('riv'); save('base');
  return v === 1 ? `${maiusc(fa(x.t))} questa posizione l'avevi persa. Oggi no.` : v ? `${maiusc(fa(x.t))} qui avevi perso: oggi hai tenuto la patta.` : 'Il passato vince ancora. Riprovala quando vuoi.';
}
const maiusc = s => s[0].toUpperCase() + s.slice(1);

// ---- La tua storia ----
/** Segna una tappa, una volta sola. */
export function tappa(k, t = Date.now()) { const T = S.tap ||= {}; if (!T[k] || t < T[k]) { const n = !T[k]; T[k] = t; return n; } return false; }
const nomeTappa = k => { let m; if (m = k.match(/^win-(.+)/)) { const b = m[1].startsWith('io-') ? { 'io-ieri': { name: 'il te di ieri' }, 'io-oggi': { name: 'il te di oggi' }, 'io-domani': { name: 'il te di domani' } }[m[1]] : BOTS.find(x => x.id === m[1]); return b && `Prima vittoria contro ${b.name}${b.elo ? ` (${b.elo})` : ''}`; } if (m = k.match(/^puz(\d+)/)) return `Superati i ${m[1]} punti nei problemi`; if (m = k.match(/^cpu(\d+)/)) return `Superati i ${m[1]} punti contro la CPU`; if (m = k.match(/^les(\d+)/)) return `${m[1]} lezioni completate`; if (m = k.match(/^aiu(\d)/)) return +m[1] ? `Un aiuto in meno: ne restano ${m[1]}` : 'Giochi senza nessun aiuto'; if (k === 'riv') return 'Prima rivincita vinta contro il passato'; if (m = k.match(/^nina(\d+)/)) return `Nina ha imparato ${plural(+m[1], 'concetto', 'concetti')} grazie a te`; if (k === 'prima') return 'La prima partita'; return null; };
/** Ricava le tappe dai dati: funziona anche con le partite giocate prima di questa versione. */
export function aggiornaTappe() {
  const G = S.games.filter(g => g.res); if (G.length) tappa('prima', Math.min(...G.map(g => g.ts))); for (const g of G) if (g.res.win === g.color && g.bot && !['amico', 'motore'].includes(g.bot.id) && !['posizione', 'vd', 'vt', 'vc'].includes(g.variant) && !['assistita', 'misura'].includes(g.mode)) tappa('win-' + g.bot.id, g.ts);
  for (let p = 1000; p <= S.puz.best; p += 200) if (!S.tap?.['puz' + p]) tappa('puz' + p); if ((S.cpu?.n || 0) >= 10) for (let p = 1000; p <= S.cpu.r; p += 200) if (!S.tap?.['cpu' + p]) tappa('cpu' + p); const l = ALL.filter(x => S.lessons[x.id]?.done).length; for (const n of [1, 10, 20, 40, 60]) if (l >= n && n > 1 && !S.tap?.['les' + n]) tappa('les' + n);
}
/** Completa i riassunti con avversario, esito e punteggio. */
export function completa(g) { const x = (S.stat || []).find(z => z.id === g.id); if (!x || !g.res || !g.bot) return; x.v ||= g.bot.id; x.nm ||= g.bot.name; x.o ??= g.res.win === g.color ? 1 : g.res.win ? 0 : .5; if (g.rt) x.r = g.rt; }
ganci.analisi.push(g => { completa(g); raccogli(g); regola(g); });
export function recupera() { for (const g of S.games) { completa(g); if (g.rev) raccogli(g); } aggiornaTappe(); }

export function storiaView(root) {
  recupera(); const V = (S.stat || []).slice().reverse(), R = V.filter(x => x.r), T = Object.entries(S.tap || {}).map(([k, t]) => [nomeTappa(k), t]).filter(x => x[0]).sort((a, b) => b[1] - a[1]), D = {}; for (const x of V) if (x.v) { const d = D[x.v] ||= { n: x.nm, w: 0, d: 0, l: 0 }; d[x.o === 1 ? 'w' : x.o ? 'd' : 'l']++; if (x.nm) d.n = x.nm; }
  const righe = Object.entries(D).sort((a, b) => b[1].w + b[1].d + b[1].l - a[1].w - a[1].d - a[1].l), rg = (S.regs || []).slice(0, 10), ok = rg.filter(r => r.ok).length, lab = R.map(x => new Date(x.t).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })), v = R.map(x => x.r), dt = t => new Date(t).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' });
  root.innerHTML = `<div class="page nar"><h1>La tua storia</h1>${v.length >= 4 ? `<h2>Il tuo Elo contro la CPU</h2>${linea('elo', v, lab, { min: Math.floor((Math.min(...v) - 20) / 100) * 100, max: Math.ceil((Math.max(...v) + 20) / 100) * 100, int: 1 })}` : '<p class="lead">Gioca qualche partita in modalità Sfida: qui vedrai salire il tuo Elo.</p>'}
  ${rg.length ? `<p class="note">Una regola per partita: ${ok} rispettate su ${rg.length}${rg.length === 10 ? ', le ultime dieci' : ''}.</p>` : ''}<h2>Scontri diretti</h2>${righe.length ? `<div class="scroll tab"><table><thead><tr><th>Avversario</th><th>Vinte</th><th>Patte</th><th>Perse</th></tr></thead><tbody>${righe.map(([, d]) => `<tr><td>${esc(d.n || '')}</td><td>${d.w}</td><td>${d.d}</td><td>${d.l}</td></tr>`).join('')}</tbody></table></div>` : '<p class="note">Compaiono dopo le prime partite analizzate.</p>'}
  <h2>Le tappe</h2>${T.length ? `<ol class="tappe">${T.map(([n, t]) => `<li><b>${esc(n)}</b><small>${dt(t)}</small></li>`).join('')}</ol>` : '<p class="note">La prima arriva con la prima partita.</p>'}</div>`; attivaGrafici(root);
}

export function palestraView(root) {
  recupera(); const P = pronte(), att = (S.riv || []).filter(x => x.e < 1 && Date.now() - x.t < ATTESA * DI), nx = P[0], io = statoIo(), l = livello(), vinte = (S.riv || []).filter(x => x.e === 1).length, b = allaPari();
  const gg = att.length ? Math.max(1, Math.ceil((att[0].t + ATTESA * DI - Date.now()) / DI)) : 0;
  root.innerHTML = `<div class="page nar palestra"><h1>Palestra</h1><button class="pcard nina" data-x="nina">${avatar(BOTS[0])}<span><b>Insegna a Nina</b><small>${esc(riassuntoNina())}</small></span>${ic('avanti')}</button>
  <button class="pcard" data-x="misura">${avatar(b)}<span><b>Partita su misura</b><small>Contro ${esc(b.name)}, alla tua altezza. ${l ? `${plural(l, 'aiuto attivo', 'aiuti attivi')}: calano quando non servono più` : 'Senza aiuti: li hai superati tutti'}</small></span>${ic('avanti')}</button>
  <button class="pcard" data-x="specchio">${avatar({ av: set().av || undefined }) && ic('profilo', 'big')}<span><b>Contro te stesso</b><small>${io.pronto ? 'Ieri, oggi e domani: sfida il tuo stile' : `Ti conosco al ${io.pc}%. Gioca per sbloccarli`}</small></span>${ic('avanti')}</button>
  <h2>Rivincita con il passato</h2>${nx ? `<section class="rivi">${mini(nx.fen, nx.col === 'b')}<div><p>${maiusc(fa(nx.t))}, contro ${esc(nx.vs.name)}, qui eri ancora in partita. Poi hai giocato <b>${esc(san(nx.m))}</b> e hai perso.</p><button class="btn pri" data-r="${esc(nx.id)}">${ic('gioca')} Rigiocala</button></div></section>${P.length > 1 || vinte ? `<p class="note">${P.length > 1 ? `${plural(P.length - 1, 'altra posizione pronta', 'altre posizioni pronte')}. ` : ''}${vinte ? `${plural(vinte, 'rivincita vinta', 'rivincite vinte')}.` : ''}</p>` : ''}` : `<p class="note">${att.length ? `${plural(att.length, 'partita persa messa da parte', 'partite perse messe da parte')}. La prima torna tra ${plural(gg, 'giorno', 'giorni')}: serve un po' di distanza.` : vinte ? `${plural(vinte, 'rivincita vinta', 'rivincite vinte')}. Per ora non c'è altro da rigiocare.` : 'Le partite che perdi tornano qui dopo una settimana, dal punto in cui si sono decise.'}</p>`}
  <button class="friend" data-x="storia">${ic('grafico')}<span><b>La tua storia</b><small>Elo, scontri diretti e tappe</small></span>${ic('avanti')}</button></div>`;
  root.onclick = e => { const r = e.target.closest('[data-r]'), x = e.target.closest('[data-x]')?.dataset.x; if (r) return giocaRivincita(r.dataset.r); if (x === 'misura') { S.settings = { ...S.settings, play: { col: 'r', tc: 'no', ...S.settings.play, bot: b.id, mode: 'misura', variant: 'classica' }, ts: Date.now() }; save('base'); return go('gioca'); } if (x) go(x); };
}
