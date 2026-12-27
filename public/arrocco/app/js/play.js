// Scelta dell'avversario e partita contro la CPU.
import { IL, START, $, $$, h, esc, load, tryMove, san, pick, other, sleep, fmtClock, fen960, phase, winPct, uciOf, clamp, today, openings, epd } from './util.js';
import { S, set, save, mark, addGame } from './state.js';
import { Board, moveSound } from './board.js';
import { BOTS, GRP, MOTORE, botById, avatar, botMove } from './bots.js';
import { search } from './engine.js';
import { classify, explain, CLS, motifs, firstSan, piani } from './coach.js';
import { leggi, zitto } from './voce.js';
import { aiuti, pesaAiuti, minaccia, testoAiuti, livello, allaPari, esitoRivincita, promemoria, aggiornaTappe } from './palestra.js';
import { disponibili } from './specchio.js';
import { ic, dialog, seg, onSeg, evalBar, avvisaCoda, captured, pbar, myAv, myName, strip, keepSeen, toast } from './ui.js';
import { sound } from './sound.js';
import { go, swap, render } from './router.js';

export const TC = [['no', 'Senza tempo'], ['60+0', '1 min'], ['60+1', '1 | 1'], ['180+0', '3 min'], ['180+2', '3 | 2'], ['300+0', '5 min'], ['600+0', '10 min'], ['900+10', '15 | 10'], ['1800+0', '30 min']];
const VAR = [['classica', 'Classica', 'Le regole di sempre'], ['960', 'Schieramento casuale', 'Pezzi mischiati in prima traversa, senza arrocco'], ['cieca', 'Alla cieca', 'I pezzi sono invisibili: segui le mosse'], ['vd', 'Vantaggio di donna', 'La CPU parte senza donna'], ['vt', 'Vantaggio di torre', 'La CPU parte senza una torre'], ['vc', 'Vantaggio di cavallo', 'La CPU parte senza un cavallo'], ['apertura', "Da un'apertura", 'Scegli la posizione di partenza']];
const MODE = [['sfida', 'Sfida', 'Nessun aiuto. Conta per il tuo punteggio.'], ['amichevole', 'Amichevole', 'Suggerimenti e mosse da ritirare quando vuoi.'], ['assistita', 'Assistita', "Valutazione, commento a ogni mossa e avviso sugli errori."], ['misura', 'Su misura', '']];
const OPN = [['Partita Italiana', 'e4 e5 Nf3 Nc6 Bc4 Bc5'], ['Partita Spagnola', 'e4 e5 Nf3 Nc6 Bb5'], ['Partita Scozzese', 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4'], ['Siciliana aperta', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3'], ['Difesa Francese', 'e4 e6 d4 d5'], ['Caro-Kann', 'e4 c6 d4 d5'], ['Scandinava', 'e4 d5 exd5 Qxd5'], ['Gambetto di Donna', 'd4 d5 c4 e6'], ['Sistema Londra', 'd4 d5 Bf4'], ['Est Indiana', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6'], ['Nimzo-Indiana', 'd4 Nf6 c4 e6 Nc3 Bb4'], ['Gambetto di Re', 'e4 e5 f4'], ['Inglese', 'c4 e5 Nc3']];

export function setupView(root) {
  const last = S.settings.play || {}; const o = { bot: 'elio', elo: 1500, col: 'r', tc: 'no', mode: 'amichevole', variant: 'classica', op: 0, ...last }, io = disponibili(); if (o.bot.startsWith('io-') && !io.some(b => b.id === o.bot)) o.bot = 'elio';
  root.innerHTML = `<div class="page gioca"><section class="scelto" id="scelto"></section><div id="opz"></div><div id="lista"></div><div class="fixbtn"><button class="btn big pri" id="via">${ic('gioca')} Gioca</button></div></div>`;
  const draw = () => {
    const b = botById(o.bot, o.bot === 'motore' ? o.elo : null);
    $('#scelto', root).innerHTML = `<div class="sava">${avatar(b)}</div><div><h1>${esc(b.name)} <span>${b.elo}</span></h1><p>${esc(b.bio)}</p></div>${o.bot === 'motore' ? `<label class="rng">Forza <output>${b.elo}</output><input type="range" id="elo" min="250" max="3190" step="20" value="${o.elo}"></label>` : ''}`;
    $$('[data-bot]', root).forEach(x => x.setAttribute('aria-pressed', x.dataset.bot === o.bot));
  };
  $('#opz', root).innerHTML = `<div class="optgrid"><div><h3>Colore</h3>${seg('col', [['w', 'Bianco'], ['r', 'A caso'], ['b', 'Nero']], o.col)}</div>
   <div><h3>Aiuti</h3>${seg('mode', MODE.map(m => [m[0], m[1]]), o.mode)}<p class="note" id="mn"></p></div></div>
   <details class="piu" ${o.tc !== 'no' || o.variant !== 'classica' ? 'open' : ''}><summary><b>Tempo e modalità</b><span id="pv"></span>${ic('avanti')}</summary><div class="row2"><label>Tempo<select id="tc">${TC.map(t => `<option value="${t[0]}" ${t[0] === o.tc ? 'selected' : ''}>${t[1]}</option>`).join('')}</select></label><label>Modalità<select id="var">${VAR.map(t => `<option value="${t[0]}" ${t[0] === o.variant ? 'selected' : ''}>${t[1]}</option>`).join('')}</select></label></div>
   <p class="note" id="vn"></p><label id="opl" hidden>Apertura<select id="ops">${OPN.map((t, i) => `<option value="${i}" ${i == o.op ? 'selected' : ''}>${t[0]}</option>`).join('')}</select></label></details>`;
  $('#lista', root).innerHTML = GRP.map((g, i) => `<section><h2>${g}</h2><div class="bots">${BOTS.filter(b => b.grp === i).map(card).join('')}${i === 3 ? card({ ...MOTORE, elo: 'da 250 a 3190' }) : ''}</div></section>`).join('') + (io.length ? `<section><h2>Te stesso</h2><div class="bots">${io.map(card).join('')}</div></section>` : '');
  function card(b) { const w = S.games.filter(g => g.bot.id === b.id && g.res && g.res.win === g.color).length; return `<button class="bot" data-bot="${b.id}">${avatar(b)}<b>${esc(b.name)}</b><small>${b.elo}</small>${w && b.id !== 'motore' ? `<i class="won" title="Battuto">${ic('ok')}</i>` : ''}</button>`; }
  const notes = () => { $('#mn', root).textContent = o.mode === 'misura' ? testoAiuti() + (livello() ? ' Calano da soli quando non ti servono più.' : '') : MODE.find(m => m[0] === o.mode)[2]; $('#vn', root).textContent = VAR.find(m => m[0] === o.variant)[2]; $('#opl', root).hidden = o.variant !== 'apertura'; $('#pv', root).textContent = `${TC.find(m => m[0] === o.tc)[1]}, ${VAR.find(m => m[0] === o.variant)[1].toLowerCase()}`; };
  notes(); draw(); { const L = $('#lista', root), x = $(`[data-bot="${o.bot}"]`, L); requestAnimationFrame(() => { if (x) L.scrollLeft = x.getBoundingClientRect().left - L.getBoundingClientRect().left - L.clientWidth / 2 + 45; }); }
  onSeg(root, (k, v) => { o[k] = v; if (k === 'mode' && v === 'misura') { o.bot = allaPari().id; draw(); } notes(); });
  root.addEventListener('click', e => { const b = e.target.closest('[data-bot]'); if (b) { o.bot = b.dataset.bot; draw(); if (innerWidth >= 600) $('#scelto', root).scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } });
  root.addEventListener('input', e => { if (e.target.id === 'elo') { o.elo = +e.target.value; $('output', root).textContent = o.elo; $('h1 span', root).textContent = o.elo; } });
  root.addEventListener('change', e => { if (e.target.id === 'tc') o.tc = e.target.value; if (e.target.id === 'var') o.variant = e.target.value; if (e.target.id === 'ops') o.op = +e.target.value; notes(); });
  $('#via', root).onclick = async () => {
    if (S.cur && S.cur.moves.length > 1 && !(await dialog('Partita in corso', `<p>Hai una partita aperta contro ${esc(S.cur.bot.name)}. Se ne inizi una nuova, quella viene abbandonata.</p>`, [['Nuova partita', true, 'pri'], ['Torna alla scelta', false]]))) return;
    S.settings = { ...S.settings, play: { ...o }, ts: Date.now() }; startGame({ ...o, elo: o.bot === 'motore' ? o.elo : null });
  };
}
export function startGame(o, fen, extra) {
  const b = botById(o.bot, o.elo); let start = fen || START, moves = [], color = o.col === 'r' ? pick(['w', 'b']) : o.col; const cpu = other(color);
  if (!fen) {
    if (o.variant === '960') start = fen960();
    if (o.variant[0] === 'v') { const rank = cpu === 'w' ? 7 : 0, R = START.split(' ')[0].split('/'), L = { vd: ['q', 3], vt: ['r', 0], vc: ['n', 1] }[o.variant]; const a = [...R[rank]]; a[L[1]] = '1'; R[rank] = a.join('').replace(/11/, '2'); let cr = 'KQkq'; if (o.variant === 'vt') cr = cr.replace(cpu === 'w' ? 'Q' : 'q', ''); start = R.join('/') + ' w ' + cr + ' - 0 1'; }
    if (o.variant === 'apertura') moves = OPN[o.op][1].split(' ');
  }
  const [ba, inc] = o.tc === 'no' ? [0, 0] : o.tc.split('+').map(Number);
  S.cur = { id: 'g' + Date.now().toString(36), ts: Date.now(), bot: { id: b.id, name: b.name, elo: b.elo }, color, mode: o.mode, variant: fen ? 'posizione' : o.variant, tc: o.tc, inc: inc * 1000, clk: ba ? { w: ba * 1000, b: ba * 1000 } : null, start, moves, pre: moves.length, help: 0, ...(o.mode === 'misura' && { aiu: livello() }), ...extra };
  save('base'); go('partita');
}
const WHY = { matto: 'scacco matto', stallo: 'stallo', ripetizione: 'triplice ripetizione', cinquanta: 'regola delle cinquanta mosse', materiale: 'materiale insufficiente', resa: 'abbandono', tempo: 'tempo scaduto', accordo: 'accordo' };
export const resText = g => !g.res ? 'In corso' : g.res.win ? (g.res.win === g.color ? 'Vinta' : 'Persa') : 'Patta';
export const whyText = g => g.res ? WHY[g.res.why] : '';

export function gameView(root) {
  const g = S.cur; if (!g) { setTimeout(() => { swap('casa'); render(); }); return; }
  const bot = botById(g.bot.id, g.bot.elo), me = g.color, cpu = other(me), H = aiuti(g), assist = H.barra || H.commento || H.avviso, free = H.ritira, blind = g.variant === 'cieca';
  let domanda = null, c = load(g.start); g.moves.forEach(m => c.move(m)); let view = g.moves.length, dead = false, over = false, thinking = null, evals = {}, coachJob = null, tick, lastT = performance.now(), paused = false;
  root.innerHTML = `<div class="stage game"><div class="col">${pbar(avatar(bot), bot.name, bot.elo, 'opp')}<div id="ev"></div><div class="bw ${blind ? 'blind' : ''}"></div>${pbar(myAv(), myName(), S.cpu?.n ? Math.round(S.cpu.r) : '', 'mee')}</div>
  <div class="side"><div class="strip" id="strip"></div><div class="say" id="say" aria-live="polite"></div><div class="tools"><button data-t="menu">${ic('altro')}<span>Opzioni</span></button>${free ? `${H.consigli ? `<button data-t="hint">${ic('idea')}<span>Aiuto</span></button>` : ''}<button data-t="undo">${ic('annulla')}<span>Ritira</span></button>` : `<button data-t="draw">${ic('patta')}<span>Patta</span></button><button data-t="resign">${ic('resa')}<span>Resa</span></button>`}<button data-t="prev" aria-label="Mossa precedente">${ic('indietro')}<span>Indietro</span></button><button data-t="next" aria-label="Mossa successiva">${ic('avanti')}<span>Avanti</span></button></div></div></div>`;
  const bd = new Board($('.bw', root), { flip: me === 'b', color: me, premove: true, onCoda: avvisaCoda, onMove: u => user(u) }), eb = H.barra && set().evalbar ? evalBar() : null; if (eb) { $('#ev', root).append(eb.el); eb.set({ cp: 0 }, me === 'b'); }
  const say = (t, cls = '', extra = '') => { root.classList.toggle('pausa', paused || /data-t="(retry|nessuno)"/.test(extra)); $('#say', root).className = 'say ' + cls; $('#say', root).innerHTML = `<div class="sv">${avatar(bot)}</div><div><p>${t}</p>${extra}</div>`; if (H.commento && set().voce) leggi(t); };
  const at = n => { const x = load(g.start); let m; g.moves.slice(0, n).forEach(s => m = x.move(s)); return [x, m]; };
  function draw(anim = true) {
    const [x, m] = at(view), live = view === g.moves.length; bd.color = live && !over ? me : null; if (!live) bd.annulla(false, true); bd.set(x.fen(), { anim, last: m && [m.from, m.to] });
    $('#strip', root).innerHTML = strip(g.moves, view, load(g.start).moveNumber(), load(g.start).turn() === 'b'); keepSeen($('#strip', root));
    $('#opp .cap', root).innerHTML = captured(x, cpu); $('#mee .cap', root).innerHTML = captured(x, me); clocks();
  }
  function clocks() {
    for (const [id, col] of [['#opp', cpu], ['#mee', me]]) { const e = $(id + ' .clk', root); if (!e) return; e.hidden = !g.clk; if (g.clk) { e.textContent = fmtClock(g.clk[col]); e.classList.toggle('run', !over && c.turn() === col); e.classList.toggle('low', g.clk[col] < 20000); } $(id, root).classList.toggle('turn', !over && c.turn() === col); }
  }
  if (g.clk) tick = setInterval(() => {
    const n = performance.now(), d = n - lastT; lastT = n; if (over || paused || g.moves.length < g.pre + 2) return;
    g.clk[c.turn()] -= Math.min(d, 1500); clocks(); if (g.clk[c.turn()] <= 0) { g.clk[c.turn()] = 0; const w = other(c.turn()); end({ win: w, why: 'tempo' }); }
  }, 100);
  function check() {
    if (c.isCheckmate()) return { win: other(c.turn()), why: 'matto' }; if (c.isStalemate()) return { win: null, why: 'stallo' };
    if (c.isInsufficientMaterial()) return { win: null, why: 'materiale' }; if (c.isThreefoldRepetition()) return { win: null, why: 'ripetizione' }; if (c.isDrawByFiftyMoves()) return { win: null, why: 'cinquanta' };
  }
  function apply(u) {
    const m = tryMove(c, u); if (!m) return null; if (g.clk && g.moves.length >= g.pre + 1) g.clk[m.color] += g.inc; g.moves.push(m.san); view = g.moves.length; bd.arrows([]); draw(); moveSound(c, m); save(); return m;
  }
  const evalAt = (fen, depth = 11) => evals[fen] ||= search({ fen, go: `depth ${depth} movetime 700`, multipv: 2 }).promise.then(r => { if (!r) delete evals[fen]; return r; });
  async function user(u, prog) {
    if (over || thinking || paused || view !== g.moves.length || c.turn() !== me) return; if (set().confirm && !g.clk && !prog) { bd.arrows([[u, 'g']]); const ok = await dialog('Confermi la mossa?', '', [['Gioca', true, 'pri'], ['Annulla', false]]); bd.arrows([]); if (!ok) return; }
    const f0 = c.fen(), m = apply(u); if (!m) return; const r = check(); if (r) return end(r);
    if (assist) {
      const tok = thinking = {}, f1 = c.fen(), a = await evalAt(f0), b = a && await evalAt(f1); if (dead || over || thinking !== tok) return; if (!a || !b) { thinking = null; return cpuTurn(); }
      const k = await judge(f0, uciOf(m), a, b); if (dead || over || thinking !== tok) return; thinking = null; eb?.set(b.lines[0], me === 'b'); const bad = ['errore', 'grave', 'persa'].includes(k.cls);
      if (bad && H.avviso) g.avv = (g.avv || 0) + 1; if (H.commento || bad && H.avviso) say(`<b class="k ${k.cls}">${CLS[k.cls][0]}</b> ${esc(k.txt)}`, 'k-' + k.cls, bad && H.avviso ? `<div class="btns"><button class="btn sm pri" data-t="retry">Ritira la mossa</button><button class="btn sm" data-t="goon">Continua</button></div>` : '');
      if (bad && H.avviso) { paused = true; bd.color = null; return; }
    }
    cpuTurn();
  }
  async function judge(fen, uci, a, b) {
    const { byPos } = await openings(), x = load(fen); tryMove(x, uci); const o = g.start === START && g.moves.length < 24 && byPos.get(epd(x.fen())), k = classify({ fen, uci, a, b, book: !!o });
    return { ...k, txt: explain({ fen, uci, cls: k.cls, e0: a.lines[0], e1: b.lines[0], best: a.best, pvBest: a.lines[0].pv, pvAfter: b.lines[0].pv, opening: o?.name }) };
  }
  async function cpuTurn() {
    if (over || dead || c.turn() !== cpu) return; const t0 = performance.now(), job = thinking = botMove(bot, c.fen(), g.start === START ? c.history() : null); $('#opp', root).classList.add('think');
    let u; try { u = await job.promise; } catch { if (!dead) say('Il motore non si è avviato. Controlla la connessione e riapri la pagina.'); thinking = null; return; }
    if (dead || over || thinking !== job) return;
    const n = g.moves.length, want = g.clk ? clamp(g.clk[cpu] / 45, 150, 3500) * (.5 + Math.random()) : n < 10 ? 450 : 500 + Math.random() * 900; await sleep(Math.max(0, want - (performance.now() - t0)));
    if (dead || over || thinking !== job) return; thinking = null; $('#opp', root).classList.remove('think'); if (!u) return; view = g.moves.length;
    const f0 = c.fen(), m = apply(u); if (!m) return; const r = check(); if (r) return end(r);
    const pre = bd.takePre(); if (pre) return void setTimeout(() => user(pre, true), 80); if (H.domande && !g.clk && chiedi(f0)) { if (eb) evalAt(c.fen()).then(b => { if (!dead && b) eb.set(b.lines[0], me === 'b'); }); return; }
    if (assist) { const n1 = g.moves.length, b = await evalAt(c.fen()); if (!dead && b && !over && g.moves.length === n1) { eb?.set(b.lines[0], me === 'b'); if (c.turn() === me && H.commento) { const mo = motifs(f0, u).filter(x => !/^(cambia|sviluppa)/.test(x)); if (mo.length) say(`${esc(san(m.san))}: ${esc(mo.slice(0, 2).join(' e '))}.`); } } }
    else if (m.captured && 'qrbn'.includes(m.captured) && Math.random() < .35) say(pick(['Questo lo prendo io.', 'Grazie, non serviva più?', 'Un pezzo in meno.', 'Interessante scambio.']));
    else if (c.isCheck() && Math.random() < .4) say(pick(['Scacco.', 'Attento al re.']));
  }
  /** Prima di muovere: quale pezzo è in pericolo? Solo quando la minaccia è nuova, e ogni tanto senza minaccia. */
  function chiedi(f0) {
    const D = g.dom ||= { n: 0, ok: 0, u: -9 }, f = c.fen(); if (D.n >= 5 || g.moves.length - D.u < 8 || c.isCheck() || g.moves.length < g.pre + 4) return false; const M = minaccia(f0, f, me); if (!M.nuova && (M.tutte.length || Math.random() > .08)) return false;
    D.u = g.moves.length; D.n++; paused = true; bd.color = null; domanda = M.tutte; bd.o.onTap = q => rispondi(q); say('<b>Prima di muovere:</b> quale tuo pezzo è in pericolo? Toccalo sulla scacchiera.', 'dom', '<div class="btns"><button class="btn sm" data-t="nessuno">Nessuno</button></div>'); return true;
  }
  function rispondi(q) {
    if (!domanda) return; const p = q && c.get(q); if (q && (!p || p.color !== me)) return; const L = domanda, ok = q ? L.some(x => x.sq === q) : !L.length; domanda = null; bd.o.onTap = null; paused = false; if (ok) g.dom.ok++; view = g.moves.length; draw(); bd.mark(L.map(x => [x.sq, 'h'])); const N = L.slice(0, 2).map(x => `${IL[x.type]} in ${x.sq}`).join(' e ');
    sound(ok ? 'giusto' : 'sbagliato'); say(ok ? (L.length ? `Esatto: ${N}. Adesso scegli come rispondere.` : 'Esatto, nessun pericolo. Pensa al tuo piano.') : L.length ? `Attento: in pericolo c'è ${N}.` : 'Tranquillo, qui nessun pezzo è in pericolo.', ok ? 'ok' : 'ko'); save();
  }
  async function end(res) {
    if (over) return; over = true; thinking?.cancel?.(); thinking = null; g.res = res; g.end = Date.now(); bd.annulla(false, true); draw(false); const won = res.win === me, drawn = !res.win; sound(won ? 'vittoria' : 'fine');
    const { byPos } = await openings(); if (g.start === START) { const x = load(START); for (const m of g.moves.slice(0, 30)) { x.move(m); const o = byPos.get(epd(x.fen())); if (o) g.op = o.name; } }
    let d = null; if (g.mode === 'sfida' && ['classica', 'cieca', '960'].includes(g.variant)) { const p = S.cpu ||= { r: 800, n: 0 }, ex = 1 / (1 + 10 ** ((bot.elo - p.r) / 400)), k = p.n < 10 ? 80 : 28; d = Math.round(k * ((won ? 1 : drawn ? .5 : 0) - ex)); p.r = Math.max(100, p.r + d); p.n++; g.rt = p.r; }
    const fr = esitoRivincita(g) || pesaAiuti(g, Math.ceil((g.moves.length - g.pre) / 2)); domanda = null; bd.o.onTap = null; const { help, dom, avv, aiu, ...rec } = g; S.cur = null; addGame({ ...rec }); aggiornaTappe(); mark('g'); if (won) mark('w');
    say(won ? pick(['Ben giocato.', 'Complimenti, meritata.', 'Questa la voglio rivedere.']) : drawn ? 'Patta. Ci riproviamo?' : pick(['Bella partita. Guarda dove è girata.', 'Alla prossima andrà meglio.', "Analizzala: c'è da imparare."]), '', `<div class="btns"><button class="btn sm pri" data-t="review">Analizza</button><button class="btn sm" data-t="again">Rivincita</button></div>`);
    await sleep(res.why === 'matto' ? 1400 : 700); if (dead) return;
    const v = await dialog(won ? 'Hai vinto!' : drawn ? 'Patta' : 'Hai perso', `<div class="res ${won ? 'win' : drawn ? '' : 'lose'}"><div class="rv">${myAv()}<b>${won ? 1 : drawn ? '½' : 0}</b></div><span>–</span><div class="rv"><b>${won ? 0 : drawn ? '½' : 1}</b>${avatar(bot)}</div></div><p class="ctr">Per ${WHY[res.why]}${d != null ? `. Punteggio ${Math.round(S.cpu.r)} (${d >= 0 ? '+' : ''}${d})` : ''}</p>${fr ? `<p class="ctr frase">${esc(fr)}</p>` : ''}`, [['Analizza la partita', 'review', 'pri'], ['Rivincita', 'again'], ['Nuovo avversario', 'new'], ['Guarda la posizione', null, 'ghost']], 'end');
    if (v) act(v);
  }
  async function act(t) {
    if (t === 'review') return go('analisi', g.id); if (t === 'new') return go('gioca');
    if (t === 'again') return startGame({ bot: g.bot.id, elo: g.bot.elo, col: g.variant === 'posizione' ? me : other(me), tc: g.tc, mode: g.mode, variant: g.variant === 'posizione' ? 'classica' : g.variant, op: S.settings.play?.op || 0 }, g.variant === 'posizione' ? g.start : null, g.riv ? { riv: g.riv } : null);
    if (t === 'prev' || t === 'next') { view = clamp(view + (t === 'prev' ? -1 : 1), 0, g.moves.length); draw(); if (domanda) bd.color = null; return; }
    if (t === 'nessuno') return rispondi(null); if (domanda && ['hint', 'undo'].includes(t)) return toast('Prima rispondi alla domanda');
    if (over) { if (t === 'menu') return menu(); if (t === 'undo' || t === 'hint') toast('La partita è finita'); return; }
    if (t === 'goon') { paused = false; draw(); say('Va bene, si continua.'); return cpuTurn(); }
    if (t === 'undo' && bd.annulla()) return; if (t === 'undo' || t === 'retry') {
      bd.annulla(false, true);
      if (g.moves.length <= g.pre) return toast('Niente da ritirare'); thinking?.cancel?.(); thinking = null; paused = false; $('#opp', root).classList.remove('think');
      do { g.moves.pop(); c.undo(); } while (g.moves.length > g.pre && c.turn() !== me); view = g.moves.length; g.help++; bd.arrows([]); draw(); save(); say('Mossa ritirata. Ripensaci con calma.'); if (c.turn() !== me) cpuTurn(); return;
    }
    if (t === 'hint') {
      if (paused) return toast('Scegli prima se ritirare la mossa'); if (c.turn() !== me || thinking) return toast('Aspetta la sua mossa'); if (view !== g.moves.length) { view = g.moves.length; draw(); } const f = c.fen(); say('Vediamo…'); const r = await evalAt(f, 13); if (dead || over || c.fen() !== f) return; if (!r?.best) return say('Non riesco a trovare un consiglio. Riprova.'); g.help++; const n = bd.hint === f ? 2 : 1; bd.hint = f;
      const mo = motifs(f, r.best); if (n === 1) { bd.mark([[r.best.slice(0, 2), 'h']]); say(`Guarda questo pezzo${mo.length ? `: una sua mossa ${esc(mo[0])}` : ''}. ${esc(piani(f, me)[0][0])}`, '', `<div class="btns"><button class="btn sm" data-t="hint">Mostra la mossa</button></div>`); } else { bd.mark([]); bd.arrows([[r.best, 'g']]); say(`${firstSan(f, [r.best])}${mo.length ? ': ' + esc(mo.slice(0, 2).join(' e ')) : ''}.`); } return;
    }
    if (t === 'resign') { if (await dialog('Abbandoni la partita?', '', [['Abbandona', true, 'dan'], ['Continua a giocare', false]])) end({ win: cpu, why: 'resa' }); return; }
    if (t === 'draw') { if (g.moves.length < 30) return say('È presto per la patta. Giochiamo ancora un po\'.'); if (thinking) return; const r = await evalAt(c.fen()); if (!r || over || dead) return; const w = winPct(r.lines[0]), mine = cpu === 'w' ? w : 100 - w; return mine <= 52 ? end({ win: null, why: 'accordo' }) : say('No, grazie: sto meglio io.'); }
    if (t === 'menu') return menu();
  }
  async function menu() {
    const v = await dialog('Opzioni', `<div class="menu"><button data-v="flip">${ic('gira')} Gira la scacchiera</button>${free ? `<button data-v="draw">${ic('patta')} Proponi patta</button><button data-v="resign">${ic('resa')} Abbandona</button>` : ''}<button data-v="look">${ic('aspetto')} Aspetto e suoni</button><button data-v="fen">${ic('copia')} Copia la posizione (FEN)</button></div>`);
    if (v === 'flip') { bd.setFlip(!bd.flip); const a = $('.col', root); a.classList.toggle('rev'); } else if (v === 'look') go('aspetto'); else if (v === 'fen') navigator.clipboard?.writeText(c.fen()).then(() => toast('Posizione copiata'), () => dialog('FEN', `<p class="mono">${c.fen()}</p>`)); else if (v) act(v);
  }
  const click = e => { const t = e.target.closest('[data-t]'); if (t) return act(t.dataset.t); const p = e.target.closest('[data-ply]'); if (p) { view = +p.dataset.ply; draw(); } };
  const key = e => { if (e.target.closest('input,select,textarea') || $('.dlg')) return; if (e.key === 'ArrowLeft') act('prev'); if (e.key === 'ArrowRight') act('next'); };
  root.addEventListener('click', click); addEventListener('keydown', key);
  const rg = g.riv ? '' : promemoria(); draw(false); say(g.moves.length > g.pre ? 'Riprendiamo da dove eravamo.' : g.riv ? 'Ci eravamo fermati qui. Vediamo se stavolta va diversamente.' : esc(bot.hi), '', rg && g.moves.length === g.pre ? `<p class="promem"><b>Ricorda:</b> ${esc(rg)}</p>` : ''); const r0 = check(); if (r0) end(r0); else if (c.turn() === cpu) setTimeout(cpuTurn, 500); else if (assist) evalAt(c.fen());
  return () => { dead = true; zitto(); thinking?.cancel?.(); clearInterval(tick); removeEventListener('keydown', key); root.removeEventListener('click', click); save('base'); };
}
