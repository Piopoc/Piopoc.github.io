// Partita tra due persone con un codice di invito.
import { START, $, h, esc, load, tryMove, san, pick, other, sleep, fmtClock, fen960, clamp, openings, epd } from './util.js';
import { S, set, setting, save, mark, addGame } from './state.js';
import { Board, moveSound } from './board.js';
import { volto } from './volti.js';
import { ic, dialog, seg, onSeg, captured, pbar, myAv, strip, keepSeen, toast, avvisaCoda } from './ui.js';
import { Filo, disponibile, nuovo, mostra, leggi } from './net.js';
import { TC } from './play.js';
import { sound } from './sound.js';
import { go } from './router.js';
export { disponibile };

const VAR = [['classica', 'Classica'], ['960', 'Schieramento casuale'], ['cieca', 'Alla cieca']];
const FRASI = ['Buona partita!', 'Bella mossa!', 'Ops…', 'Ci penso un attimo', 'Che fortuna!', 'Ben giocato!'];
const WHY = { matto: 'scacco matto', stallo: 'stallo', ripetizione: 'triplice ripetizione', cinquanta: 'regola delle cinquanta mosse', materiale: 'materiale insufficiente', resa: 'abbandono', tempo: 'tempo scaduto', accordo: 'accordo' };
const pulito = (s, n = 20) => String(s || '').replace(/[\x00-\x1f]/g, '').trim().slice(0, n);
const amico = (n, av) => av ? volto(av) : `<svg viewBox="0 0 64 64" class="av"><rect width="64" height="64" fill="#35bfc4"/><text x="32" y="43" text-anchor="middle" font-family="Figtree,sans-serif" font-weight="800" font-size="32" fill="#00292b">${esc((n || '?')[0].toUpperCase())}</text></svg>`;

let filo = null, vista = null, rete = [false, false], err = '';
const R = () => S.room, io = () => R().role === 'h' ? R().hc : other(R().hc), lui = () => other(io()), salva = () => save();
const partita = () => { const c = load(R().start); for (const m of R().moves) c.move(m); return c; };
/** Tempo rimasto: l'orologio parte dopo la prima mossa di ciascuno. */
const resta = col => { const r = R(), t = r.moves.length % 2 === 0 ? 'w' : 'b'; return r.clk ? r.clk[col] - (!r.res && t === col && r.moves.length >= 2 ? Date.now() - r.at : 0) : 0; };

function manda() {
  const r = R(); if (!r || !filo) return; const d = { v: 1, name: r.name, av: set().av || '', n: r.n, ep: r.ep, moves: r.moves, clk: r.clk, res: r.res, re: r.re, draw: r.draw, dn: r.dn, tb: r.tb, tn: r.tn, say: r.say };
  if (r.role === 'h') Object.assign(d, { guest: r.opp?.id || null, hc: r.hc, tc: r.tc, inc: r.inc, base: r.base, start: r.start, variant: r.variant }); filo.invia(d);
}
function apri() { filo?.chiudi(false, true); rete = [false, false]; const r = R(); filo = new Filo(r.code, r.role, r.id, { msg: ricevi, rete(a, b) { rete = [a, b]; vista?.rete(); } }); if (r.role === 'h' || r.n) manda(); }
/** All'avvio dell'app riprende la stanza aperta. */
export function riprendi() { if (disponibile && R() && !filo) apri(); }
// Al ritorno in primo piano dopo una pausa rifà il collegamento: quello vecchio può essere caduto in silenzio.
let via0 = 0; document.addEventListener('visibilitychange', () => { if (document.hidden) { via0 = Date.now(); return; } if (filo && R()) Date.now() - via0 > 15000 ? apri() : filo.risveglia(); });
addEventListener('online', () => filo?.risveglia());

function inizia(n, x = {}) { const r = R(); Object.assign(r, { n, ep: 0, moves: [], res: null, draw: 0, dn: 0, tb: 0, tn: 0, saved: false, clk: r.base ? { w: r.base, b: r.base } : null, at: Date.now() }, x); if (r.variant === '960' && r.role === 'h') r.start = fen960(); }
function ricevi(d) {
  const r = R(); if (!r) return; if (d.v !== 1) return toast("Il tuo amico ha una versione diversa dell'app: aggiornatela entrambi");
  if (r.role === 'h') {
    if (!r.opp) { if (d.via) return; r.opp = { id: d.id, name: pulito(d.name) || 'Amico' }; faccia(r, d); inizia(1); salva(); manda(); sound('promo'); if (vista) vista.nuova(); else toast(`${r.opp.name} è entrato nella stanza`); return; }
    if (d.id !== r.opp.id) return;
  } else {
    if (d.guest && d.guest !== r.id) { err = 'piena'; return vista?.rete(); } if (r.opp && d.id !== r.opp.id) return; r.opp = { id: d.id, name: pulito(d.name) || 'Amico' };
    if (!d.guest) { manda(); return; }
    if (d.n > r.n) {
      if (!['w', 'b'].includes(d.hc) || !/^[\w/ -]{20,90}$/.test(d.start || '')) return; try { if (load(d.start).moves().length < 1) return; } catch { return; } const base = +d.base || 0; Object.assign(r, { hc: d.hc, tc: String(d.tc), inc: +d.inc || 0, base, start: d.start, variant: String(d.variant) });
      inizia(d.n, { ep: d.ep | 0 }); r.moves = valide(d.moves); if (d.clk && base) r.clk = orologio(d.clk); r.re = 0; salva(); manda(); sound('promo'); if (vista) vista.nuova(); else toast('Partita iniziata');
    }
  }
  if (d.name) r.opp.name = pulito(d.name) || 'Amico'; faccia(r, d); if (d.via && !r.via) { r.via = true; if (!vista) toast(`${r.opp.name} è uscito dalla stanza`); }
  if (d.n === r.n && r.n) {
    const ep = d.ep | 0; if (ep > r.ep) { r.moves = valide(d.moves); if (vista) vista.accorcia(); r.ep = ep; r.tb = r.draw = 0; r.at = Date.now(); vista?.disegna(); toast('Mossa ritirata'); }
    else if (ep === r.ep && Array.isArray(d.moves) && d.moves.length > r.moves.length && r.moves.every((m, i) => m === d.moves[i])) {
      const c = partita(), prima = r.moves.length; let m; for (const s of d.moves.slice(prima)) { if (c.turn() !== lui()) break; const x = typeof s === 'string' && s.length < 10 && tryMove(c, s); if (!x) break; m = x; r.moves.push(m.san); }
      if (m) { if (r.clk && d.clk) r.clk[lui()] = orologio(d.clk)[lui()]; r.at = Date.now(); r.draw = r.tb = 0; const e = fine(c); if (e && !r.res) r.res = e; if (vista) vista.mossa(c, m); else { sound('mossa'); toast(`${r.opp.name} ha giocato ${san(m.san)}`); } }
    }
    if (d.res && !r.res && (d.res.win === null || d.res.win === 'w' || d.res.win === 'b') && WHY[d.res.why]) { r.res = { win: d.res.win, why: d.res.why }; }
    if (d.say?.t && d.say.k !== r.ultima) { r.ultima = d.say.k; vista?.dice(pulito(d.say.t, 60)); }
    const L = r.moves.length; if (L && d.dn === L && r.draw === L) { r.draw = 0; vista?.dice('Patta rifiutata, si continua.'); } if (L && d.tn === L && r.tb === L) { r.tb = 0; vista?.dice('Preferisce tenere la mossa.'); }
    if (r.res) chiudi(); else if (L) { if (d.draw === L && r.dn !== L) vista?.chiede('patta'); if (d.tb === L && r.tn !== L) vista?.chiede('ritira'); }
  }
  const prima = r.lre; r.lre = d.re || 0; if (r.res && r.lre === r.n + 1 && prima !== r.lre && r.re !== r.n + 1) { vista?.vuole(); toast(`${r.opp.name} vuole la rivincita`); } rivincita(); salva(); vista?.rete();
}
const valide = L => { const c = load(R().start), out = []; for (const s of Array.isArray(L) ? L.slice(0, 700) : []) { const m = typeof s === 'string' && s.length < 10 && tryMove(c, s); if (!m) break; out.push(m.san); } return out; };
const orologio = c => { const f = x => clamp(+x || 0, 0, 36e5 * 6); return { w: f(c.w), b: f(c.b) }; };
function rivincita() { const r = R(); if (r.role === 'h' && r.res && r.re === r.n + 1 && r.lre === r.n + 1) { r.hc = other(r.hc); r.re = 0; r.lre = 0; inizia(r.n + 1); salva(); manda(); sound('promo'); vista?.nuova(); } }
function fine(c) {
  if (c.isCheckmate()) return { win: other(c.turn()), why: 'matto' }; if (c.isStalemate()) return { win: null, why: 'stallo' }; if (c.isInsufficientMaterial()) return { win: null, why: 'materiale' }; if (c.isThreefoldRepetition()) return { win: null, why: 'ripetizione' }; if (c.isDrawByFiftyMoves()) return { win: null, why: 'cinquanta' }; return null;
}
async function chiudi() {
  const r = R(); if (!r.res || r.saved) return; r.saved = true; r.clk &&= { ...r.clk }; const g = { id: 'a' + r.code.toLowerCase() + r.n + (r.id.slice(0, 3)).toLowerCase(), ts: Date.now(), bot: { id: 'amico', name: r.opp.name, elo: 'amico' }, color: io(), mode: 'amico', variant: r.variant, tc: r.tc, start: r.start, moves: [...r.moves], res: { ...r.res } };
  if (g.start === START) { const { byPos } = await openings(), x = load(START); for (const m of g.moves.slice(0, 30)) { x.move(m); const o = byPos.get(epd(x.fen())); if (o) g.op = o.name; } }
  if (g.moves.length) { addGame(g); mark('g'); r.gid = g.id; } else r.gid = null; salva(); if (R() === r) vista?.finita();
}
function termina(res) { const r = R(); if (r.res) return; if (r.clk) { const a = resta('w'), b = resta('b'); r.clk = { w: Math.max(0, a), b: Math.max(0, b) }; } r.res = res; salva(); manda(); chiudi(); }
const faccia = (r, d) => { if (r.opp && typeof d.av === 'string') r.opp.av = d.av.slice(0, 90); };
function esci() { const r = R(), f = filo; filo = null; S.room = null; salva(); if (f) { f.invia({ v: 1, via: true, name: r.name, n: r.n, ep: r.ep, moves: r.moves, clk: r.clk, res: r.res, guest: r.opp?.id || r.id }); setTimeout(() => f.chiudi(!r.opp), 2500); } }

/** Scelta: crea una stanza o entra con un codice. */
export function amicoView(root) {
  if (!disponibile) { root.innerHTML = `<div class="page nar"><h1>Gioca con un amico</h1><p class="lead">Le partite con codice funzionano nell'app Android e in quella per iPad, non in questa pagina.</p></div>`; return; }
  const o = { col: 'r', tc: 'no', variant: 'classica', ...(S.settings.amico || {}) }, r = R();
  root.innerHTML = `<div class="page nar"><h1>Gioca con un amico</h1><p class="lead">Serve solo il codice: niente account e nessuna ricerca di sconosciuti.</p>
  ${r ? `<section class="nextl flat"><small>Stanza ${mostra(r.code)}</small><h2>${r.opp ? esc(r.opp.name) : 'In attesa'}</h2><p>${r.opp ? (r.res ? 'Partita finita' : 'Partita in corso') : 'Il tuo amico non è ancora entrato'}</p><div class="btns"><button class="btn pri" data-a="riprendi">${ic('gioca')} Torna alla stanza</button></div></section>` : ''}
  <label class="fl">Il tuo nome<input id="an" maxlength="20" autocomplete="off" value="${esc(set().name)}" placeholder="Come ti vede l'altro"></label>
  <section class="box"><h2>Ho un codice</h2><div class="cod"><input id="ac" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABC-234" aria-label="Codice della stanza"><button class="btn pri" data-a="entra">Entra</button></div><p class="err" id="ae" hidden></p></section>
  <section class="box"><h2>Crea una stanza</h2><h3>Il tuo colore</h3>${seg('col', [['w', 'Bianco'], ['r', 'A caso'], ['b', 'Nero']], o.col)}<div class="row2"><label>Tempo<select id="at">${TC.map(t => `<option value="${t[0]}" ${t[0] === o.tc ? 'selected' : ''}>${t[1]}</option>`).join('')}</select></label><label>Modalità<select id="av">${VAR.map(t => `<option value="${t[0]}" ${t[0] === o.variant ? 'selected' : ''}>${t[1]}</option>`).join('')}</select></label></div><button class="btn big pri" data-a="crea">${ic('posizione')} Crea e invita</button></section></div>`;
  onSeg(root, (k, v) => o[k] = v); $('#ac', root).addEventListener('keydown', e => { if (e.key === 'Enter') azione('entra'); });
  const libera = async () => { if (!R()) return true; if (R().opp && !R().res && !(await dialog('Hai già una stanza aperta', `<p>Se continui, esci dalla partita con ${esc(R().opp.name)}.</p>`, [['Esci e continua', true, 'dan'], ['Annulla', false]]))) return false; esci(); return true; };
  async function azione(a) {
    if (a === 'riprendi') return go('stanza'); const name = pulito($('#an', root).value) || 'Amico'; if (name !== 'Amico' && name !== set().name) setting('name', name);
    if (a === 'crea') {
      o.tc = $('#at', root).value; o.variant = $('#av', root).value; if (!(await libera())) return; const [b, i] = o.tc === 'no' ? [0, 0] : o.tc.split('+').map(Number); S.settings = { ...S.settings, amico: { ...o }, ts: Date.now() };
      S.room = { code: nuovo(6), role: 'h', id: nuovo(10), name, opp: null, n: 0, ep: 0, hc: o.col === 'r' ? pick(['w', 'b']) : o.col, tc: o.tc, inc: i * 1000, base: b * 1000, variant: o.variant, start: START, moves: [], clk: null, res: null, re: 0, at: 0 };
    } else { const code = leggi($('#ac', root).value), e = $('#ae', root); if (!code) { e.hidden = false; e.textContent = 'Il codice ha sei caratteri, per esempio ABC-234.'; return; } if (R()?.code === code) return go('stanza'); if (!(await libera())) return; S.room = { code, role: 'g', id: nuovo(10), name, opp: null, n: 0, ep: 0, hc: 'w', start: START, moves: [], clk: null, res: null, re: 0, at: 0, t0: Date.now() }; }
    err = ''; salva(); apri(); go('stanza');
  }
  root.onclick = e => { const a = e.target.closest('[data-a]')?.dataset.a; if (a) azione(a); };
}
const invito = () => `Giochiamo a scacchi su Arrocco? Apri l'app, tocca "Gioca con un amico" e inserisci il codice ${mostra(R().code)}`;

export function stanzaView(root) {
  if (!disponibile || !R()) return go('amico'); riprendi(); window.ArroccoApp?.sveglio?.(true);
  let view, bd, tick, dead = false, dlg = null, avviso = 0, attesa; const say = (t, x = '') => { const e = $('#say', root); if (e) e.innerHTML = `<div class="sv">${amico(R().opp?.name, R().opp?.av)}</div><div><p>${t}</p>${x}</div>`; };
  const V = {
    rete() {
      const r = R(); if (!r) return; const st = $('#rs', root); if (!st) return;
      if (!r.n) { const w = $('#wt', root); if (r.role === 'g') { const t = Date.now() - r.t0; w.innerHTML = err === 'piena' ? 'Questa stanza è già occupata da due giocatori.' : !rete[0] ? (t > 15000 ? 'Non riesco a collegarmi. Controlla internet.' : 'Mi collego…') : r.opp ? 'Stanza trovata, avvio la partita…' : t > 12000 ? 'Non trovo la stanza. Controlla il codice con il tuo amico; se è giusto, resto in attesa.' : 'Cerco la stanza…'; } else w.innerHTML = rete[0] ? 'In attesa del tuo amico. Puoi anche chiudere: la stanza resta aperta.' : 'Mi collego…'; }
      st.className = 'rete ' + (rete[0] ? rete[1] ? 'on' : 'mid' : ''); st.textContent = !rete[0] ? 'Connessione…' : r.via ? 'Uscito' : !r.opp ? 'Collegato' : rete[1] ? 'In linea' : 'Non in linea';
    },
    nuova() { if (dlg) { $('.dlg')?.end?.(undefined); dlg = null; } costruisci(); },
    accorcia() { view = R().moves.length; },
    disegna(anim = true) {
      const r = R(), c = load(r.start); let m; r.moves.slice(0, view = Math.min(view, r.moves.length)).forEach(s => m = c.move(s)); const viva = view === r.moves.length; bd.color = viva && !r.res ? io() : null; if (!viva || r.res) bd.annulla(false, true); bd.set(c.fen(), { anim, last: m && [m.from, m.to] });
      $('#strip', root).innerHTML = strip(r.moves, view); keepSeen($('#strip', root)); $('#opp .cap', root).innerHTML = captured(c, lui()); $('#mee .cap', root).innerHTML = captured(c, io()); V.orologi();
    },
    orologi() { const r = R(), t = r.moves.length % 2 ? 'b' : 'w'; for (const [q, col] of [['#opp', lui()], ['#mee', io()]]) { const e = $(q + ' .clk', root); if (!e) return; e.hidden = !r.clk; const ms = resta(col); if (r.clk) { e.textContent = fmtClock(ms); e.classList.toggle('low', ms < 20000); } e.classList.toggle('run', !r.res && t === col); $(q, root).classList.toggle('turn', !r.res && t === col); } },
    mossa(c, m) { view = R().moves.length; bd.arrows([]); V.disegna(); moveSound(c, m); if (R().res) return; const p = bd.takePre(); if (p) setTimeout(() => gioca(p), 60); },
    vuole() { say(`${esc(R().opp.name)} vuole la rivincita.`, bottoni()); },
    dice(t) { say(esc(t)); sound('tic'); },
    chiede(k) { const L = R().moves.length; if (avviso === k + L) return; avviso = k + L; sound('promo'); say(k === 'patta' ? 'Ti propone la patta.' : 'Ti chiede di ritirare la mossa.', `<div class="btns"><button class="btn sm pri" data-t="si-${k}">Accetta</button><button class="btn sm" data-t="no-${k}">Rifiuta</button></div>`); },
    async finita() {
      const r = R(), won = r.res.win === io(), dr = !r.res.win; V.disegna(false); sound(won ? 'vittoria' : 'fine'); say(dr ? 'Patta.' : won ? 'Hai vinto tu.' : `Ha vinto ${esc(r.opp.name)}.`, bottoni()); await sleep(r.res.why === 'matto' ? 1400 : 500); if (dead || R() !== r || !r.res) return;
      dlg = dialog(won ? 'Hai vinto!' : dr ? 'Patta' : 'Hai perso', `<div class="res ${won ? 'win' : dr ? '' : 'lose'}"><div class="rv">${myAv()}<b>${won ? 1 : dr ? '½' : 0}</b></div><span>–</span><div class="rv"><b>${won ? 0 : dr ? '½' : 1}</b>${amico(r.opp.name, r.opp.av)}</div></div><p class="ctr">Per ${WHY[r.res.why]}</p>`, [['Rivincita', 're', 'pri'], ...(r.gid ? [['Analizza la partita', 'ana']] : []), ['Esci dalla stanza', 'esci'], ['Guarda la posizione', null, 'ghost']], 'end'); const v = await dlg; dlg = null; if (v && !dead) act(v);
    },
  };
  const bottoni = () => `<div class="btns"><button class="btn sm pri" data-t="re">Rivincita</button>${R().gid ? '<button class="btn sm" data-t="ana">Analizza</button>' : ''}</div>`;
  function costruisci() {
    const r = R(); clearInterval(tick); if (!r.n) {
      root.innerHTML = `<div class="page nar att"><span id="rs" class="rete"></span>${r.role === 'h' ? `<h1>Invia il codice</h1><div class="codice" aria-label="Codice ${mostra(r.code)}">${mostra(r.code)}</div><p id="wt" class="ctr"></p><button class="btn big pri" data-t="invia">${ic('avanti')} Invia l'invito</button><button class="btn big" data-t="copia">${ic('copia')} Copia il codice</button><p class="note ctr">${TC.find(t => t[0] === r.tc)?.[1]}, ${VAR.find(v => v[0] === r.variant)[1].toLowerCase()}. Il tuo amico deve avere l'app Arrocco aggiornata.</p>` : `<h1>Stanza ${mostra(r.code)}</h1><p id="wt" class="ctr"></p>`}<button class="btn" data-t="esci">Chiudi la stanza</button></div>`;
      tick = setInterval(() => V.rete(), 1000); return V.rete();
    }
    view = r.moves.length; avviso = 0; root.innerHTML = `<div class="stage game"><div class="col">${pbar(amico(r.opp.name, r.opp.av), r.opp.name, '<i id="rs" class="rete"></i>', 'opp')}<div class="bw ${r.variant === 'cieca' ? 'blind' : ''}"></div>${pbar(myAv(), r.name === 'Amico' ? 'Tu' : r.name, '', 'mee')}</div><div class="side"><div class="strip" id="strip"></div><div class="say" id="say" aria-live="polite"></div><div class="tools"><button data-t="menu">${ic('altro')}<span>Opzioni</span></button><button data-t="frasi">${ic('idea')}<span>Saluta</span></button><button data-t="patta">${ic('patta')}<span>Patta</span></button><button data-t="prev">${ic('indietro')}<span>Indietro</span></button><button data-t="next">${ic('avanti')}<span>Avanti</span></button></div></div></div>`;
    bd = new Board($('.bw', root), { flip: io() === 'b', color: io(), premove: true, onCoda: avvisaCoda, onMove: u => gioca(u) }); V.disegna(false); V.rete(); say(r.res ? 'Partita finita.' : r.moves.length ? 'Riprendiamo da dove eravamo.' : `Giochi col ${io() === 'w' ? 'Bianco: tocca a te.' : 'Nero: comincia il tuo amico.'}`, r.res ? bottoni() : '');
    tick = setInterval(() => { const r = R(); if (!r?.clk || r.res) return; V.orologi(); if (r.moves.length < 2) return; const t = r.moves.length % 2 ? 'b' : 'w', ms = resta(t); if (t === io() && ms <= 0) termina({ win: lui(), why: 'tempo' }); else if (t === lui() && ms < -10000) termina({ win: io(), why: 'tempo' }); }, 100);
  }
  async function gioca(u) {
    const r = R(); if (r.res || view !== r.moves.length) return; const c = partita(); if (c.turn() !== io()) return; if (set().confirm && !r.clk) { bd.arrows([[u, 'g']]); const ok = await dialog('Confermi la mossa?', '', [['Gioca', true, 'pri'], ['Annulla', false]]); bd.arrows([]); if (!ok || r.res) return; }
    const ms = resta(io()), m = tryMove(c, u); if (!m) return; if (r.clk) { if (ms <= 0) return; r.clk[io()] = ms + (r.moves.length >= 2 ? r.inc : 0); } r.moves.push(m.san); r.at = Date.now(); r.draw = r.tb = 0; view = r.moves.length; V.disegna(); moveSound(c, m); const e = fine(c); if (e) return termina(e); salva(); manda();
  }
  async function act(t) {
    const r = R(), L = r?.moves.length; if (!r) return;
    if (t === 'invia') { if (window.ArroccoApp?.condividi) window.ArroccoApp.condividi(invito()); else if (navigator.share) navigator.share({ text: invito() }).catch(() => { }); else navigator.clipboard?.writeText(invito()).then(() => toast('Invito copiato')); }
    if (t === 'copia') navigator.clipboard?.writeText(mostra(r.code)).then(() => toast('Codice copiato'), () => { });
    if (t === 'esci') { if (r.n && !r.res && !(await dialog('Uscire dalla stanza?', '<p>La partita in corso finisce qui.</p>', [['Esci', true, 'dan'], ['Resta', false]]))) return; if (r.n && !r.res && r.moves.length > 1) termina({ win: lui(), why: 'resa' }); esci(); return go('casa'); }
    if (t === 'prev' || t === 'next') { view = clamp(view + (t === 'prev' ? -1 : 1), 0, L); return V.disegna(); }
    if (t === 're') { if (!r.res) return; if (r.via) return toast(`${r.opp.name} è uscito dalla stanza`); r.re = r.n + 1; salva(); manda(); say(`Rivincita proposta. Aspetto ${esc(r.opp.name)}.`); return rivincita(); }
    if (t === 'ana') return r.gid && go('analisi', r.gid);
    if (t === 'frasi') { const f = await dialog('Manda un messaggio', `<div class="chips">${FRASI.map(x => `<button data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div>`, [['Chiudi', undefined]]); if (f && R()) { r.say = { t: f, k: Date.now() }; manda(); toast('Inviato: ' + f); } return; }
    if (t === 'si-patta') return termina({ win: null, why: 'accordo' }); if (t === 'no-patta') { r.dn = L; salva(); manda(); return say('Si continua.'); }
    if (t === 'si-ritira') { const c = partita(), via = c.turn() === io() ? 1 : 2; r.moves = r.moves.slice(0, Math.max(0, L - via)); r.ep++; r.draw = r.tb = 0; r.at = Date.now(); view = r.moves.length; V.disegna(); salva(); manda(); return say('Mossa ritirata.'); } if (t === 'no-ritira') { r.tn = L; salva(); manda(); return say('Si continua.'); }
    if (r.res && ['patta', 'resa', 'ritira'].includes(t)) return toast('La partita è finita');
    if (t === 'patta') { if (L < 2) return toast('È ancora presto'); if (r.draw === L) return toast('Già proposta'); r.draw = L; r.tn = 0; salva(); manda(); return say('Hai proposto la patta.'); }
    if (t === 'ritira') { if (L < 1 || L < 2 && io() === 'b') return toast('Niente da ritirare'); r.tb = L; salva(); manda(); return say(`Hai chiesto di ritirare la mossa. Decide ${esc(r.opp.name)}.`); }
    if (t === 'resa') { if (await dialog('Abbandoni la partita?', '', [['Abbandona', true, 'dan'], ['Continua a giocare', false]])) termina({ win: lui(), why: 'resa' }); return; }
    if (t === 'gira') return bd.setFlip(!bd.flip), void $('.col', root).classList.toggle('rev'); if (t === 'aspetto') return go('aspetto');
    if (t === 'menu') { const v = await dialog('Opzioni', `<div class="menu">${r.res ? '' : `${r.clk ? '' : `<button data-v="ritira">${ic('annulla')} Chiedi di ritirare la mossa</button>`}<button data-v="resa">${ic('resa')} Abbandona</button>`}<button data-v="gira">${ic('gira')} Gira la scacchiera</button><button data-v="aspetto">${ic('aspetto')} Aspetto e suoni</button><button data-v="copia">${ic('copia')} Codice ${mostra(r.code)}</button><button data-v="esci">${ic('no')} Esci dalla stanza</button></div>`, [['Chiudi', undefined]]); if (v && !dead) act(v); }
  }
  root.onclick = e => { const t = e.target.closest('[data-t]'); if (t) return act(t.dataset.t); const p = e.target.closest('[data-ply]'); if (p) { view = +p.dataset.ply; V.disegna(); } };
  vista = V; costruisci(); const r = R(); if (r.n && !r.res) { const e = fine(partita()); if (e) termina(e); }
  return () => { dead = true; clearInterval(tick); if (vista === V) vista = null; window.ArroccoApp?.sveglio?.(false); };
}
/** Riga per la Home. */
export const homeRow = () => { if (!disponibile) return ''; const r = R(); let t = 'Crea una stanza o inserisci un codice'; if (r) t = !r.opp || !r.n ? `Stanza ${mostra(r.code)}: in attesa` : r.res ? `Partita con ${esc(r.opp.name)} finita` : `Con ${esc(r.opp.name)}: ${partita().turn() === io() ? 'tocca a te' : 'tocca a lui'}`; return `<button class="friend" data-go="${r ? 'stanza' : 'amico'}">${ic('profilo')}<span><b>Gioca con un amico</b><small>${t}</small></span>${ic('avanti')}</button>`; };
