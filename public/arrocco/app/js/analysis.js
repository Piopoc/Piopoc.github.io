// Analisi: revisione delle partite e scacchiera libera, senza limiti.
import { plural, dec, nomeOp, START, $, $$, h, esc, load, tryMove, san, uciOf, pvSan, fmtEval, winPct, openings, epd, clamp, other, Chess } from './util.js';
import { S, set, save, addGame } from './state.js';
import { Board, moveSound, mini } from './board.js';
import { search, engineInfo } from './engine.js';
import { review, explain, CLS, BAD, firstSan, categoria, piani, racconto } from './coach.js';
import { archivia, CAT } from './mentore.js';
import { leggi, zitto, haVoce } from './voce.js';
import { ALL } from './lessons.js';
import { ic, dialog, seg, evalBar, toast, keepSeen, md, onSeg } from './ui.js';
import { giudica } from './perche.js';
import { riquadroRegola } from './palestra.js';
import { resText, whyText, startGame, TC } from './play.js';
import { sound } from './sound.js';
import { go } from './router.js';

const date = ts => new Date(ts).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
export const gameRow = g => { const w = g.res?.win; return `<button class="grow" data-g="${g.id}"><i class="rs ${!w ? 'd' : w === g.color ? 'w' : 'l'}">${!w ? '½' : w === g.color ? '1' : '0'}</i><span><b>${esc(g.bot.name)}</b> <small>${g.bot.elo}</small><br><small>${resText(g)} per ${whyText(g)}, ${plural(Math.ceil(g.moves.length / 2), 'mossa', 'mosse')}${g.op ? ', ' + esc(nomeOp(g.op).split(':')[0]) : ''}</small></span><em>${g.rev ? dec(g.rev.acc[g.color] ?? '–') + '%' : date(g.ts)}</em></button>`; };

export function analysisHub(root) {
  const gs = S.games.slice(0, 40);
  root.innerHTML = `<div class="page"><h1>Analisi</h1><p class="lead">Ogni partita, tutte le volte che vuoi, alla profondità che vuoi.</p><div class="tiles"><button class="tile a" data-a="libera">${ic('posizione')}<b>Scacchiera libera</b><small>Muovi e guarda cosa ne pensa il motore</small></button><button class="tile b" data-a="import">${ic('copia')}<b>Importa</b><small>Incolla una partita PGN o una posizione FEN</small></button><button class="tile c" data-a="editor">${ic('aspetto')}<b>Crea posizione</b><small>Metti i pezzi e gioca da lì</small></button></div><h2>Le tue partite</h2><div class="list">${gs.length ? gs.map(gameRow).join('') : `<div class="empty"><p>Qui compaiono le partite finite contro la CPU.</p><button class="btn pri" data-a="gioca">${ic('gioca')} Gioca la prima</button></div>`}</div></div>`;
  root.onclick = async e => {
    const r = e.target.closest('[data-g]'); if (r) return go('analisi', r.dataset.g); const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
    if (a === 'gioca') return go('gioca'); if (a === 'libera') { free = { start: START, moves: [] }; return go('analisi', 'libera'); } if (a === 'editor') return go('posizione');
    let txt = ''; const p = dialog('Importa', `<p>Incolla una partita (PGN) oppure una posizione (FEN).</p><textarea id="imp" rows="7" spellcheck="false"></textarea><p class="err" id="ie" hidden></p>`, [['Apri', 'ok', 'pri'], ['Annulla', null]]); const ta = $('#imp'); ta.focus(); ta.oninput = () => txt = ta.value;
    if (await p !== 'ok' || !txt.trim()) return; const o = parse(txt.trim()); if (!o) return toast('Non riesco a leggere questo testo'); free = o; go('analisi', 'libera');
  };
}
let posto = null; // dove riprendere tornando da una lezione aperta qui
export let free = { start: START, moves: [] };
export const setFree = o => { free = o; };
export function parse(t) {
  try { if (/^[rnbqkpRNBQKP1-8/]+\s+[wb]\b/.test(t)) { const p = t.split(/\s+/); return { start: new Chess([p[0], p[1], p[2] || '-', p[3] || '-', p[4] || 0, p[5] || 1].join(' ')).fen(), moves: [] }; } const c = new Chess(); c.loadPgn(t); const H = c.getHeaders(), m = c.history(); if (!m.length) return null; return { start: H.FEN || START, moves: m, head: H.White && H.White !== '?' ? `${H.White} – ${H.Black}` : '' }; } catch { return null; }
}
const pgn = (g, name) => { const c = load(g.start); let s = ''; if (g.start !== START) s += `[SetUp "1"]\n[FEN "${g.start}"]\n`; const n0 = c.moveNumber(), b = c.turn() === 'b'; if (g.bot) s = `[Event "${g.bot.id === 'amico' ? 'Partita tra amici' : 'Partita contro la CPU'}"]\n[Date "${new Date(g.ts).toISOString().slice(0, 10).replace(/-/g, '.')}"]\n[White "${g.color === 'w' ? name : g.bot.name}"]\n[Black "${g.color === 'b' ? name : g.bot.name}"]\n[Result "${g.res.win ? g.res.win === 'w' ? '1-0' : '0-1' : '1/2-1/2'}"]\n` + s; return s + '\n' + g.moves.map((m, i) => { const k = i + b; return (k % 2 ? (i ? '' : n0 + '... ') : (n0 + k / 2) + '. ') + m; }).join(' ') + (g.res ? ' ' + (g.res.win ? g.res.win === 'w' ? '1-0' : '0-1' : '1/2-1/2') : ' *'); };

export function analysisView(root, param) {
  const isFree = param === 'libera', g = isFree ? free : S.games.find(x => x.id === param); if (!g) return go('analisi');
  const me = g.color || 'w'; let rev = g.rev || null, dead = false, eng = null, job = null, multi = 3, flip = me === 'b', retry = null, tab = rev ? 'riep' : 'mosse';
  let detto = '', raccontoT = '', startShown = false, dep = set().depth, rj = null, N = 0; const node = (fen, s, u, p) => ({ id: N++, fen, san: s, uci: u, p, kids: [], ply: p ? p.ply + 1 : 0 });
  const rootN = node(g.start), byId = [rootN]; let main = [rootN];
  { const c = load(g.start); let n = rootN; for (const s of g.moves) { const m = c.move(s), k = node(c.fen(), m.san, uciOf(m), n); byId.push(k); n.kids.push(k); n = k; main.push(k); } }
  let cur = isFree ? main.at(-1) : rev && posto?.id === g.id && main[posto.ply] || rootN; posto = null;
  root.innerHTML = `<div class="stage anl"><div class="col"><div id="ev"></div><div class="bw"></div></div><div class="side"><div class="say coach" id="say" hidden></div><div class="ctl"><button data-t="first" aria-label="Inizio">${ic('inizio')}</button><button data-t="prev" aria-label="Indietro">${ic('indietro')}</button><button data-t="next" aria-label="Avanti">${ic('avanti')}</button><button data-t="last" aria-label="Fine">${ic('fine')}</button><button data-t="flip" aria-label="Gira">${ic('gira')}</button><button data-t="engine" aria-pressed="false" aria-label="Motore" class="eng">Motore</button><button data-t="more" aria-label="Altro">${ic('altro')}</button></div><div id="tabs"></div><div class="lines" id="lines" hidden></div><div class="opn" id="opn"></div><div id="panel"></div></div></div>`;
  const eb = evalBar(); $('#ev', root).append(eb.el);
  const bd = new Board($('.bw', root), { fen: cur.fen, flip, color: 'both', onMove: (u, m) => play(u) });
  const isMain = n => main.includes(n), rvOf = n => rev && isMain(n) && n.p ? rev.mv[n.ply - 1] : null;
  function play(u) {
    if (retry) return tryRetry(u); const c = load(cur.fen), m = tryMove(c, u); if (!m) return; let k = cur.kids.find(x => x.uci === uciOf(m)); if (!k) { k = node(c.fen(), m.san, uciOf(m), cur); byId.push(k); cur.kids.push(k); if (isFree && main.at(-1) === cur) { main.push(k); } }
    moveSound(c, m); to(k); if (rev && !isMain(k) && !eng) { eng = true; showEngine(); }
  }
  function to(n, anim = true) {
    cur = n; const last = n.uci && [n.uci.slice(0, 2), n.uci.slice(2, 4)], rv = rvOf(n); bd.badge = rv ? [last[1], rv.k, CLS[rv.k][1]] : null; bd.set(n.fen, { last, anim }); let arr = [];
    const next = n.kids[0] && isMain(n) ? rvOf(n.kids[0]) : null; const e = rv ? rv.e : rev && n === rootN ? rev.e0 : n.ev; if (e) eb.set(e, bd.flip);
    const sy = $('#say', root); if (rev && isMain(n)) {
      sy.hidden = false; if (rv) {
        const pb = n.p.p ? rvOf(n.p) : null, txt = explain({ fen: n.p.fen, uci: n.uci, cls: rv.k, e0: n.p.p ? pb.e : rev.e0, e1: rv.e, best: rv.b, pvBest: rv.pb ? rv.pb.split(' ') : [], pvAfter: rv.pa ? rv.pa.split(' ') : [], opening: rv.o }), mine = load(n.p.fen).turn() === me || isFree;
        const cat = mine && ['errore', 'persa', 'grave'].includes(rv.k) && rv.pa ? categoria(n.p.fen, n.uci, rv, n.p.p ? pb.e : rev.e0, rv.e) : null, lez = cat && CAT[cat.c] && ALL.find(l => l.id === (CAT[cat.c][3].find(i => !S.lessons[i]?.done) || CAT[cat.c][3][0])), idea = !BAD.includes(rv.k) && n.ply > 7 && rv.e.mate == null && !rv.e.over ? piani(n.fen, me)[0] : null; detto = `${san(n.san)}. ${txt}${idea ? ' Il tuo piano: ' + idea[0] : ''}`; if (set().voce) leggi(detto);
        sy.className = 'say coach k-' + rv.k; sy.innerHTML = `<div class="sv kb ${rv.k}">${CLS[rv.k][1]}</div><div><p><b class="k ${rv.k}">${san(n.san)}, ${CLS[rv.k][0].toLowerCase()}</b> <span class="ev">${fmtEval(rv.e)}</span>${haVoce() ? `<button class="vo" data-t="voce" aria-label="Ascolta">${ic('voce')}</button>` : ''}<br>${esc(txt)}</p>${idea ? `<p class="idea"><b>Il tuo piano.</b> ${esc(idea[0])}</p>` : ''}<div class="btns">${BAD.includes(rv.k) ? `${mine ? `<button class="btn sm pri" data-t="retry">Riprova</button>` : ''}<button class="btn sm" data-t="line">Mostra la linea</button>` : ''}${lez ? `<button class="btn sm" data-lez="${lez.id}">Lezione: ${esc(lez.name)}</button>` : ''}<button class="btn sm" data-t="key">Prossimo</button></div></div>`;
        if (BAD.includes(rv.k) && rv.b && set().arrows) arr.push([rv.b, 'g']);
      } else { sy.className = 'say coach'; sy.innerHTML = `<div class="sv kb teoria">${ic('avanti')}</div><div><p>Scorri le mosse, oppure salta subito ai momenti in cui la partita è cambiata.</p><div class="btns"><button class="btn sm pri" data-t="key">Primo momento chiave</button></div></div>`; }
    } else sy.hidden = true;
    bd.arrows(arr); $('#lines', root).hidden = !eng; if (eng) think(); else job?.cancel(); moves(); graphCursor();
    openings().then(({ byPos }) => { if (dead || cur !== n) return; let x = n, o; while (x && !(o = byPos.get(epd(x.fen)))) x = x.p; $('#opn', root).textContent = o && g.start.startsWith('rnbqkbnr') ? `${o.eco}  ${o.name}` : ''; });
  }
  function think() {
    job?.cancel(); const n = cur; const box = $('#lines', root); if (!box.children.length) box.innerHTML = '<p class="note">Il motore sta pensando…</p>';
    const show = (ls, d) => { if (dead || cur !== n || !eng) return; n.ev = ls[0]; eb.set(ls[0], bd.flip); box.innerHTML = ls.map((l, i) => `<button class="ln" data-pv="${l.pv.slice(0, 1).join('')}"><b class="${winPct(l) >= 50 ? 'pos' : 'neg'}">${fmtEval(l)}</b><span>${pvSan(n.fen, l.pv, 9)}</span></button>`).join('') + `<p class="note">${esc(engineInfo)}, profondità ${d}</p>`; if (ls[0].pv[0] && set().arrows && !(rvOf(n))) bd.arrows(ls.slice(0, 2).map((l, i) => l.pv[0] && [l.pv[0], i ? 'b2' : 'b1'])); };
    let t = 0; job = search({ fen: n.fen, go: 'depth 24 movetime 15000', multipv: multi, onInfo: (ls, d) => { const now = performance.now(); if (d > 7 && now - t > 180) { t = now; show(ls.map(x => ({ ...x })), d); } } });
    job.promise.then(r => { if (r) show(r.lines, r.lines[0].depth); }).catch(() => { box.innerHTML = '<p class="err">Il motore non è partito. Ricarica la pagina con la connessione attiva.</p>'; });
  }
  function showEngine() { const b = $('.eng', root); b.setAttribute('aria-pressed', !!eng); $('#lines', root).innerHTML = ''; $('#lines', root).hidden = !eng; if (eng) think(); else { job?.cancel(); bd.arrows([]); } }
  function movesHtml() {
    const n0 = load(g.start).moveNumber(), b0 = load(g.start).turn() === 'b' ? 1 : 0, num = n => { const k = n.ply - 1 + b0; return [n0 + Math.floor(k / 2), k % 2]; };
    const one = (n, force) => { const [q, b] = num(n), rv = rvOf(n); return `${!b ? `<i>${q}.</i>` : force ? `<i>${q}…</i>` : ''}<button data-n="${n.id}" class="${n === cur ? 'on' : ''} ${rv && (BAD.includes(rv.k) || ['geniale', 'grande'].includes(rv.k)) ? 'kc ' + rv.k : ''}">${san(n.san)}${rv && (BAD.includes(rv.k) || ['geniale', 'grande'].includes(rv.k)) ? `<sup>${CLS[rv.k][1]}</sup>` : ''}</button>`; };
    const walk = (n, force) => { let s = ''; while (n.kids.length) { const [a, ...alt] = n.kids; s += one(a, force); force = false; for (const v of alt) { s += `<span class="var">(${one(v, true)}${walk(v)})</span>`; force = true; } n = a; } return s; };
    return walk(rootN, true) || '<p class="note">Muovi un pezzo per cominciare.</p>';
  }
  function moves() { if (!rev && !startShown && g.moves.length) return; if (tab === 'mosse') { const p = $('#panel', root); let m = $('.mvs', p); if (!m) { p.innerHTML = '<div class="mvs"></div>'; m = $('.mvs', p); } m.innerHTML = movesHtml(); keepSeen(m); } }
  function graph() {
    const E = [rev.e0, ...rev.mv.map(x => x.e)].map(winPct), W = 300, H = 70, X = i => i / Math.max(1, E.length - 1) * W, Y = v => H - v / 100 * H;
    return `<svg class="graph" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Andamento della partita"><path class="w" d="M0 ${H}${E.map((v, i) => `L${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join('')}L${W} ${H}Z"/><path class="m" d="M0 ${H / 2}H${W}"/><path class="c" id="gc" d=""/></svg><div class="gd">${rev.mv.map((x, i) => ['errore', 'grave', 'persa', 'geniale', 'grande'].includes(x.k) ? `<i class="${x.k}" style="left:${X(i + 1) / W * 100}%;top:${100 - E[i + 1]}%"></i>` : '').join('')}</div>`;
  }
  function graphCursor() { const c = $('#gc', root); if (c && isMain(cur)) { const x = cur.ply / Math.max(1, main.length - 1) * 300; c.setAttribute('d', `M${x} 0V70`); } }
  function panel() {
    const tb = $('#tabs', root), p = $('#panel', root); tb.innerHTML = rev ? seg('tab', [['riep', 'Riepilogo'], ['mosse', 'Mosse']], tab) : '';
    if (!rev && !startShown && g.moves.length) return startPanel(); if (tab === 'mosse') { p.innerHTML = ''; return moves(); }
    const cnt = q => { const o = {}; rev.mv.forEach((x, i) => { if ((load(main[i].fen).turn()) === q) o[x.k] = (o[x.k] || 0) + 1; }); return o; }, a = cnt('w'), b = cnt('b'), nm = q => g.bot ? (q === me ? 'Tu' : esc(g.bot.name)) : q === 'w' ? 'Bianco' : 'Nero';
    const errs = g.bot ? S.errs.filter(x => x.id.startsWith(g.id + '-')).length : 0;
    const rac = g.bot ? racconto(g, rev) : []; raccontoT = rac.join(' ');
    p.innerHTML = `${rac.length ? `<div class="rac"><h3>Com'è andata${haVoce() ? `<button class="vo" data-t="voceR" aria-label="Ascolta il racconto">${ic('voce')}</button>` : ''}</h3><p>${rac.map(esc).join(' ')}</p></div>` : ''}${g.bot ? riquadroRegola(g) : ''}<div class="gw">${graph()}</div><div class="accs"><div class="cw"><small>${nm('w')}</small><b>${dec(rev.acc.w ?? '–')}</b><small>precisione</small></div><div class="cb"><small>${nm('b')}</small><b>${dec(rev.acc.b ?? '–')}</b><small>precisione</small></div></div>
    <table class="cls"><tbody>${Object.keys(CLS).filter(k => a[k] || b[k]).map(k => `<tr><td class="n">${a[k] || 0}</td><td><i class="kb ${k}">${CLS[k][1]}</i> ${CLS[k][0]}</td><td class="n">${b[k] || 0}</td></tr>`).join('')}</tbody></table>
    <h3>Per fase di gioco</h3><div class="ph">${['apertura', 'mediogioco', 'finale'].map(f => rev.ph.w[f] == null && rev.ph.b[f] == null ? '' : `<div><span>${f[0].toUpperCase() + f.slice(1)}</span><b>${dec(rev.ph.w[f] ?? '–')}</b><b>${dec(rev.ph.b[f] ?? '–')}</b></div>`).join('')}</div>${rev.op ? `<p class="note">Apertura: ${esc(nomeOp(rev.op.name))} (${rev.op.eco})</p>` : ''}
    <div class="btns wrap"><button class="btn pri" data-t="key">Rivedi le mosse</button>${errs ? `<button class="btn" data-t="errs">Allena ${errs === 1 ? "l'errore" : `i ${errs} errori`}</button>` : ''}<button class="btn" data-t="redo">Analizza più a fondo</button></div>`; graphCursor();
  }
  function startPanel() {
    const p = $('#panel', root); p.innerHTML = `<div class="startp"><h2>${g.head ? esc(g.head) : g.bot ? `${resText(g)} contro ${esc(g.bot.name)}` : 'Partita importata'}</h2><p>Il motore rivede ogni mossa e ti spiega dove è cambiata la partita.</p>${seg('dep', [['rapida', 'Rapida'], ['normale', 'Normale'], ['profonda', 'Profonda']], dep)}<div class="btns"><button class="btn big pri" data-t="run">Analizza</button><button class="btn" data-t="skip">Solo le mosse</button></div></div>`;
  }
  async function run() {
    eng = false; showEngine(); const p = $('#panel', root); $('#tabs', root).innerHTML = ''; p.innerHTML = `<div class="startp"><h2>Analisi in corso</h2><div class="prog"><i></i></div><p class="note" id="pt">Avvio del motore…</p><button class="btn" data-t="stop">Interrompi</button></div>`;
    rj = review(g.start, g.moves, dep, (i, n, e) => { if (dead) return; const bar = $('.prog i', root); if (bar) bar.style.width = i / n * 100 + '%'; const t = $('#pt', root); if (t) t.textContent = `Posizione ${i} di ${n}`; if (e) eb.set(e, bd.flip); const m = main[i - 1]; bd.badge = null; bd.set(m.fen, { last: m.uci && [m.uci.slice(0, 2), m.uci.slice(2, 4)] }); });
    let r; try { r = await rj.promise; } catch (e) { if (!dead) p.innerHTML = `<div class="startp"><p class="err">Il motore non è partito. Ricarica la pagina con la connessione attiva e riprova.</p><button class="btn pri" data-t="run">Riprova</button></div>`; return; }
    if (dead) return; if (!r) { startShown = false; panel(); return to(rootN); } rev = r; startShown = true; tab = 'riep'; sound('giusto');
    if (g.bot) { archivia(g, r); } else free.rev = r;
    panel(); to(rootN);
  }
  function key() { const i = isMain(cur) ? cur.ply : 0; let j = rev.mv.findIndex((x, k) => k >= i && ['imprecisione', 'errore', 'persa', 'grave', 'geniale', 'grande'].includes(x.k)); if (j < 0) { if (i === main.length - 1) j = rev.mv.findIndex(x => BAD.includes(x.k)); else { toast('Non ci sono altri momenti chiave'); return to(main.at(-1)); } if (j < 0) return toast('Partita senza errori: complimenti!'); } tab = 'mosse'; panel(); to(main[j + 1]); }
  async function tryRetry(u) {
    const { n, rv } = retry, sy = $('#say', root), c = load(n.p.fen), m = tryMove(c, u); if (!m) return; bd.set(c.fen(), { last: [m.from, m.to] }); moveSound(c, m); bd.color = null;
    let ok = u === rv.b; if (!ok) { const r = await search({ fen: c.fen(), go: 'depth 13 movetime 900' }).promise; if (dead || !r) return; const w = e => m.color === 'w' ? winPct(e) : 100 - winPct(e), b0 = n.p.p ? rvOf(n.p).e : rev.e0; ok = w(b0) - w(r.lines[0]) < 5; }
    const gz = ok ? null : await giudica(n.p.fen, u); if (dead || retry?.n !== n) return;
    sound(ok ? 'giusto' : 'sbagliato'); if (ok) { retry = null; bd.color = 'both'; sy.className = 'say coach k-migliore'; sy.innerHTML = `<div class="sv kb migliore">✓</div><div><p><b>${san(m.san)}</b> va benissimo${u === rv.b ? ': è la scelta del motore' : ''}.</p><div class="btns"><button class="btn sm pri" data-t="key2">Prossimo momento chiave</button></div></div>`; }
    else { sy.innerHTML = `<div class="sv kb errore">?</div><div><p>${gz ? md(gz.t) : `<b>${san(m.san)}</b> non basta.`} Riprova.</p><div class="btns"><button class="btn sm" data-t="sol">Mostra la soluzione</button></div></div>`; setTimeout(() => { if (!dead && retry) { bd.set(n.p.fen); bd.color = 'both'; } }, 600); }
  }
  async function act(t, e) {
    if (retry && ['first', 'prev', 'next', 'last', 'key', 'sol', 'line'].includes(t)) { const n = retry.n; retry = null; bd.color = 'both'; if (t === 'sol') { to(n); return; } }
    if (t === 'first') to(rootN); if (t === 'prev' && cur.p) to(cur.p); if (t === 'next' && cur.kids[0]) { const m = tryMove(load(cur.fen), cur.kids[0].uci), c = load(cur.kids[0].fen); moveSound(c, m); to(cur.kids[0]); } if (t === 'last') { let n = cur; while (n.kids[0]) n = n.kids[0]; to(n); }
    if (t === 'flip') { bd.setFlip(!bd.flip); const x = rvOf(cur)?.e || cur.ev; if (x) eb.set(x, bd.flip); } if (t === 'engine') { eng = !eng; startShown = true; showEngine(); }
    if (t === 'voce') leggi(detto); if (t === 'voceR') leggi(raccontoT);
    if (t === 'run') run(); if (t === 'stop') rj?.cancel(); if (t === 'skip') { startShown = true; tab = 'mosse'; panel(); to(rootN); } if (t === 'key' || t === 'key2') key(); if (t === 'errs') go('problema', 'errori');
    if (t === 'redo') { rev = null; startShown = false; dep = 'profonda'; panel(); to(rootN); }
    if (t === 'retry') { const n = cur, rv = rvOf(cur); retry = { n, rv }; bd.badge = null; bd.arrows([]); bd.set(n.p.fen, { last: n.p.uci && [n.p.uci.slice(0, 2), n.p.uci.slice(2, 4)] }); const sy = $('#say', root); sy.className = 'say coach'; sy.innerHTML = `<div class="sv kb teoria">?</div><div><p>Trova qualcosa di meglio di <b>${san(n.san)}</b>.</p><div class="btns"><button class="btn sm" data-t="sol">Mostra la soluzione</button></div></div>`; }
    if (t === 'line') { const rv = rvOf(cur), c = load(cur.p.fen); let n = cur.p; for (const u of rv.pb.split(' ').slice(0, 6)) { const m = tryMove(c, u); if (!m) break; let k = n.kids.find(x => x.uci === uciOf(m)); if (!k) { k = node(c.fen(), m.san, uciOf(m), n); byId.push(k); n.kids.push(k); } n = k; } tab = 'mosse'; panel(); const first = cur.p.kids.find(x => x.uci === rv.b); if (first) to(first); toast('Linea del motore: scorri con Avanti'); }
    if (t === 'more') {
      const v = await dialog('Altro', `<div class="menu"><button data-v="play">${ic('gioca')} Gioca da questa posizione</button><button data-v="pgn">${ic('copia')} Copia la partita (PGN)</button><button data-v="fen">${ic('copia')} Copia la posizione (FEN)</button><button data-v="multi">${ic('opzioni')} Varianti mostrate: ${multi}</button>${cur.p && !isMain(cur) ? `<button data-v="del">${ic('cestino')} Elimina la variante</button>` : ''}</div>`);
      const line = () => { const m = []; let n = cur; if (isMain(cur)) n = main.at(-1); while (n.p) { m.unshift(n.san); n = n.p; } return m; };
      if (v === 'play') playFrom(cur.fen); if (v === 'multi') { multi = multi % 5 + 1; toast(`Varianti: ${multi}`); if (eng) think(); } if (v === 'del') { let n = cur; while (!isMain(n.p) || n.p.kids[0] === n) n = n.p; n.p.kids = n.p.kids.filter(x => x !== n); to(n.p); }
      if (v === 'pgn' || v === 'fen') { const s = v === 'fen' ? cur.fen : pgn({ ...g, moves: line(), res: isMain(cur) ? g.res : null, ...(isMain(cur) ? {} : { bot: null }) }, set().name || 'Io'); navigator.clipboard?.writeText(s).then(() => toast('Copiato'), () => dialog('Copia da qui', `<textarea rows="8" readonly>${esc(s)}</textarea>`)); }
    }
  }
  /** Su schermo stretto la scacchiera sta sopra: se scegli una mossa più in basso, torna in vista. */
  const mostra = () => { const v = $('#v'), b = $('.bw', root).getBoundingClientRect(); if (b.top + b.height * .4 < v.getBoundingClientRect().top) v.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); };
  const click = e => { const lz = e.target.closest('[data-lez]'); if (lz) { posto = { id: g.id, ply: cur.ply }; return go('lezione', lz.dataset.lez); } const n = e.target.closest('[data-n]'); if (n) { to(byId.find(x => x.id === +n.dataset.n)); return mostra(); } const l = e.target.closest('[data-pv]'); if (l && l.dataset.pv) return play(l.dataset.pv); const gr = e.target.closest('.gw'); if (gr) { const r = gr.getBoundingClientRect(); to(main[clamp(Math.round((e.clientX - r.left) / r.width * (main.length - 1)), 0, main.length - 1)]); return mostra(); } const t = e.target.closest('[data-t]'); if (t) { act(t.dataset.t, e); if (['key', 'key2', 'line', 'retry'].includes(t.dataset.t)) mostra(); } };
  const keyb = e => { if (e.target.closest('input,textarea,select') || $('.dlg')) return; const k = { ArrowLeft: 'prev', ArrowRight: 'next', ArrowUp: 'first', ArrowDown: 'last', f: 'flip' }[e.key]; if (k) { e.preventDefault(); act(k); } };
  root.addEventListener('click', click); addEventListener('keydown', keyb); onSeg(root, (k, v) => { if (k === 'dep') dep = v; if (k === 'tab') { tab = v; panel(); } });
  if (isFree && g.quick) cur = rootN; if (isFree && (g.quick || !g.moves.length) && !free.rev) { startShown = true; tab = 'mosse'; eng = true; showEngine(); } if (free.rev && isFree) { rev = free.rev; tab = 'riep'; } panel(); to(cur, false);
  return () => { dead = true; zitto(); job?.cancel(); rj?.cancel(); removeEventListener('keydown', keyb); };
}
export async function playFrom(fen) {
  if (load(fen).isGameOver()) return toast('La posizione è già conclusa'); const o = { bot: 'motore', elo: 1500, tc: 'no', mode: 'amichevole', variant: 'classica' }, t = load(fen).turn();
  let elo = 1500; const p = dialog('Gioca da qui', `<label class="rng">Forza della CPU <output>1500</output><input type="range" min="250" max="3190" step="20" value="1500" id="pfe"></label>`, [['Con il Bianco', 'w', 'pri'], ['Con il Nero', 'b', 'pri']]); $('#pfe').oninput = e => { elo = +e.target.value; e.target.previousElementSibling.textContent = elo; };
  const v = await p; if (v) startGame({ ...o, elo, col: v }, fen);
}
/** Editor di posizioni. */
export function editorView(root) {
  const c = load(START); let tool = 'move', turn = 'w'; const cast = { K: true, Q: true, k: true, q: true };
  const row = col => ['K', 'Q', 'R', 'B', 'N', 'P'].map(t => `<button data-p="${col}${t}" class="tp"><i class="pc ${col}${t}"></i></button>`).join('');
  root.innerHTML = `<div class="stage"><div class="col"><div class="pal">${row('b')}</div><div class="bw"></div><div class="pal">${row('w')}</div></div><div class="side pad"><div class="pal2"><button class="btn sm" data-p="move">Sposta</button><button class="btn sm" data-p="del">Cancella</button><button class="btn sm" data-e="vuota">Svuota</button><button class="btn sm" data-e="inizio">Iniziale</button></div><h3>Tocca a</h3>${seg('turn', [['w', 'Bianco'], ['b', 'Nero']], 'w')}<h3>Arrocchi possibili</h3><div class="chk">${[['K', 'Bianco corto'], ['Q', 'Bianco lungo'], ['k', 'Nero corto'], ['q', 'Nero lungo']].map(([k, t]) => `<label><input type="checkbox" id="ca-${k}" data-c="${k}" checked> ${t}</label>`).join('')}</div><p class="err" id="ee" hidden></p><div class="btns"><button class="btn big pri" data-e="gioca">Gioca da qui</button><button class="btn" data-e="analizza">Analizza</button></div></div></div>`;
  const bd = new Board($('.bw', root), { fen: START, color: null, onTap: tap, dests: () => [] }); let from = null; const draw = () => { bd.set(c.fen()); bd.mark(from ? [[from, 'h']] : []); $$('[data-p]', root).forEach(b => b.setAttribute('aria-pressed', b.dataset.p === tool)); };
  function tap(sq) { if (tool === 'move') { if (from) { const p = c.get(from); c.remove(from); if (from !== sq) { c.remove(sq); } c.put(p, sq); from = null; } else if (c.get(sq)) from = sq; } else if (tool === 'del') c.remove(sq); else { const p = { color: tool[0], type: tool[1].toLowerCase() }, x = c.get(sq); c.remove(sq); if (!(x && x.type === p.type && x.color === p.color)) { if (p.type === 'k') c.findPiece(p).forEach(q => c.remove(q)); c.put(p, sq); } } draw(); }
  const fen = () => { const at = (s, t, col) => { const p = c.get(s); return p?.type === t && p.color === col; }; let cr = ''; for (const k of 'KQkq') { const w = k < 'a', r = w ? '1' : '8', col = w ? 'w' : 'b'; if (cast[k] && at('e' + r, 'k', col) && at((k.toLowerCase() === 'k' ? 'h' : 'a') + r, 'r', col)) cr += k; } return `${c.fen().split(' ')[0]} ${turn} ${cr || '-'} - 0 1`; };
  root.addEventListener('click', e => {
    const p = e.target.closest('[data-p]'); if (p) { tool = p.dataset.p; from = null; return draw(); } const a = e.target.closest('[data-e]')?.dataset.e; if (!a) return; if (a === 'vuota') { c.clear(); return draw(); } if (a === 'inizio') { c.load(START); return draw(); }
    const er = $('#ee', root), f = fen(); let msg = ''; try { const x = new Chess(f), o = other(turn); if (x.isAttacked(x.findPiece({ type: 'k', color: o })[0], turn)) msg = 'Il re di chi non muove è sotto scacco: posizione impossibile.'; else if (!x.moves().length) msg = 'Chi deve muovere non ha mosse legali.'; } catch { msg = 'Servono un re per parte e nessun pedone in prima o ottava traversa.'; }
    er.hidden = !msg; er.textContent = msg; if (msg) return; if (a === 'gioca') playFrom(f); else { free = { start: f, moves: [] }; go('analisi', 'libera'); }
  });
  onSeg(root, (k, v) => turn = v); root.addEventListener('change', e => { if (e.target.dataset.c) cast[e.target.dataset.c] = e.target.checked; }); draw();
}
