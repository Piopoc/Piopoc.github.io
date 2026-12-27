// Impara: percorso, aperture, finali, trappole, coordinate.
import { START, $, $$, esc, load, tryMove, san, uciOf, other, sleep, pick, winPct, terminal, toCp, openings, today, plural, Chess } from './util.js';
import { S, set, save, mark } from './state.js';
import { Board, moveSound, mini } from './board.js';
import { search } from './engine.js';
import { motifs } from './coach.js';
import { UNITS, ALL } from './lessons.js';
import { REP, TRAPS, LV } from './repertoire.js';
import { Solver, nextPuzzle, TH } from './puzzles.js';
import { botMove, MOTORE } from './bots.js';
import { ic, md, dialog, toast, seg, onSeg } from './ui.js';
import { sound } from './sound.js';
import { setFree } from './analysis.js';
import { go, swap } from './router.js';
import { percorso } from './percorso.js';
import { giudica, prepara, perGiusta, minuscola } from './perche.js';
import { tutor } from './tutor.js';
const dice = (c, t) => `${tutor(c)}<div>${md(t)}</div>`;
let vista = 'percorso';

const doneOf = l => S.lessons[l.id]?.done, stepOf = l => S.lessons[l.id]?.step || 0;
export const nextLesson = () => { const lv = S.settings.unit || 0; return ALL.find(l => UNITS.indexOf(l.unit) >= lv && !doneOf(l)) || ALL.find(l => !doneOf(l)); };
const opState = l => S.op[l.id] || { lv: 0 }; const due = l => { const o = S.op[l.id]; return o && o.due <= today(); };
const GAP = [0, 1, 3, 7, 16, 35, 80];

export function learnHub(root, tab) {
  tab = tab || 'percorso'; const nx = nextLesson(), nd = ALL.filter(doneOf).length, dueN = REP.flatMap(o => o.lines).filter(due).length;
  root.innerHTML = `<div class="page"><h1>Impara</h1>${seg('tab', [['percorso', 'Percorso'], ['aperture', 'Aperture'], ['finali', 'Finali'], ['altro', 'Altro']], tab)}<div id="t"></div></div>`; const box = $('#t', root);
  const T = {
    percorso() { return vista === 'elenco' ? `<div class="vis"><button class="lnk" data-x="vista">Torna al percorso</button></div>
      <div class="pbarl"><i style="width:${nd / ALL.length * 100}%"></i></div><p class="note">${nd} lezioni su ${ALL.length}. Tutto è aperto: se conosci già le basi, <button class="lnk" data-x="livello">scegli il tuo livello</button>.</p>
      ${UNITS.map((u, i) => { const k = u.les.filter(l => S.lessons[l.id]?.done).length; return `<details class="unit" ${nx && nx.unit === u ? 'open' : ''}><summary><span class="un">${ic(k === u.les.length ? 'ok' : 'impara')}</span><span><b>${u.name}</b><small>${u.sub}</small></span><em>${u.lvl}<br>${k}/${u.les.length}</em></summary><div class="les">${u.les.map(l => `<button data-l="${l.id}" class="${doneOf(l) ? 'ok' : ''}"><i>${doneOf(l) ? ic('ok') : ''}</i><span><b>${esc(l.name)}</b><small>${esc(l.sub)}</small></span>${stepOf(l) && !doneOf(l) ? `<em>${stepOf(l)}/${l.steps.length}</em>` : ''}</button>`).join('')}</div></details>`; }).join('')}` : `<div id="perc"></div><div class="vis"><button class="lnk" data-x="vista">Elenco di tutte le lezioni</button> <button class="lnk" data-x="livello">Scegli il tuo livello</button></div>`; },
    aperture() {
      return `${dueN ? `<section class="nextl flat"><div><small>Ripasso di oggi</small><h2>${plural(dueN, 'linea', 'linee')}</h2><p>Le linee tornano a intervalli sempre più lunghi, così restano in memoria.</p><button class="btn pri" data-x="ripasso">${ic('gioca')} Ripassa</button></div></section>` : '<p class="lead">Prima studi la linea con le spiegazioni, poi la ripeti a memoria.</p>'}
      ${[['w', 'Col Bianco'], ['b', 'Col Nero']].map(([c, t]) => `<h2>${t}</h2><div class="ops">${REP.filter(o => o.col === c).sort((a, b) => a.lvl - b.lvl).map(o => { const L = o.lines[0], x = new Chess(); L.moves.slice(0, 8).forEach(m => x.move(m)); const k = o.lines.filter(l => opState(l).lv > 0).length; return `<button class="opc" data-o="${o.id}">${mini(x.fen(), c === 'b')}<span><b>${esc(o.name)}</b><small>${LV[o.lvl]}</small><small>${k}/${o.lines.length} linee imparate</small></span></button>`; }).join('')}</div>`).join('')}<h2>Enciclopedia</h2><p class="note">3.865 varianti con nome (raccolta aperta di Lichess, nomi in inglese).</p><input type="search" id="q" placeholder="Cerca: Sicilian, King's Gambit, B90…" autocomplete="off"><div class="list" id="ql"></div>`;
    },
    finali() { const E = ALL.flatMap(l => l.steps.map((s, i) => ({ s, l, i })).filter(x => x.s.k === 'g')); return `<p class="lead">Posizioni da giocare contro il motore finché ti vengono naturali.</p><div class="ops">${E.map(({ s, l, i }) => `<button class="opc" data-e="${l.id}-${i}">${mini(s.fen, s.col === 'b')}<span><b>${esc(l.name)}</b><small>${s.goal === 'win' ? 'Vinci' : 'Tieni la patta'} col ${s.col === 'w' ? 'Bianco' : 'Nero'}</small>${S.eg[l.id + '-' + i] ? `<small class="okk">${ic('ok')} Riuscito</small>` : ''}</span></button>`).join('')}</div>`; },
    altro() { return `<div class="tiles"><button class="tile a" data-x="coord">${ic('posizione')}<b>Coordinate</b><small>Trova la casa in 30 secondi. Record: ${S.eg.coord || 0}</small></button><button class="tile b" data-x="mosse">${ic('impara')}<b>Leggi la mossa</b><small>Gioca la mossa scritta in notazione</small></button></div><h2>Trappole d'apertura</h2><div class="ops">${TRAPS.map(t => { const c = load(t.fen); (t.pre || '').split(' ').filter(Boolean).forEach(m => c.move(m)); return `<button class="opc" data-tr="${t.id}">${mini(c.fen(), t.col === 'b')}<span><b>${esc(t.name)}</b><small>Col ${t.col === 'w' ? 'Bianco' : 'Nero'}</small>${S.eg['tr-' + t.id] ? `<small class="okk">${ic('ok')} Imparata</small>` : ''}</span></button>`; }).join('')}</div>`; },
  };
  let per; const draw = () => { per?.fine(); per = null; box.innerHTML = T[tab](); const pc = $('#perc', box); if (pc) per = percorso(pc, nextLesson()); const q = $('#q', box); if (q) q.oninput = async () => { const { list } = await openings(), v = q.value.trim().toLowerCase(); $('#ql', box).innerHTML = v.length < 2 ? '' : list.filter(o => (o.eco + ' ' + o.name + ' ' + o.en).toLowerCase().includes(v)).slice(0, 40).map(o => `<button class="grow" data-op="${esc(o.moves)}"><span><b>${esc(o.name)}</b><br><small>${o.eco}, ${o.moves.split(' ').map(san).join(' ')}</small></span></button>`).join('') || '<p class="note">Nessuna apertura con questo nome.</p>'; }; };
  draw(); onSeg(root, (k, v) => { if (k === 'tab') { tab = v; swap('impara--' + v); draw(); } });
  root.onclick = async e => {
    if (per?.click(e)) return; const f = k => e.target.closest(`[data-${k}]`)?.dataset[k]; let v; if (v = f('l')) return go('lezione', v); if (v = f('o')) return go('apertura', v); if (v = f('e')) return go('finale', v); if (v = f('tr')) return go('trappola', v); if (v = f('op')) { setFree({ start: START, moves: v.split(' '), quick: 1 }); return go('analisi', 'libera'); }
    v = f('x'); if (v === 'vista') { vista = vista === 'elenco' ? 'percorso' : 'elenco'; draw(); $('#v').scrollTop = 0; return; } if (v === 'coord' || v === 'mosse') return go('coordinate', v); if (v === 'ripasso') return go('ripeti', 'oggi');
    if (v === 'livello') { const r = await dialog('Da dove vuoi partire?', `<div class="menu">${UNITS.map((u, i) => `<button data-v="${i}"><b>${u.name}</b> <small>${u.lvl}</small></button>`).join('')}</div>`); if (r != null) { S.settings = { ...S.settings, unit: +r, ts: Date.now() }; save('base'); draw(); } }
  };
  return () => per?.fine();
}

/** Gioca una posizione contro il motore con un obiettivo. */
function drill(bd, s, say, onEnd) {
  let c = load(s.fen), dead = false, busy = false, n = 0, avviso = ''; const me = s.col, bot = { ...MOTORE, elo: s.elo, book: [] };
  const show = m => { bd.color = null; bd.set(c.fen(), { last: m && [m.from, m.to] }); if (m) moveSound(c, m); };
  const over = () => { if (!c.isGameOver()) { if (s.goal === 'draw' && n >= 25) return true; return null; } if (c.isCheckmate()) return c.turn() !== me; return s.goal === 'draw'; };
  async function cpu() { busy = true; const u = await botMove(bot, c.fen(), null).promise.catch(() => null); if (dead) return; if (!u) return say('ko', 'Il motore non risponde. Ricarica la pagina.'); await sleep(250); if (dead) return; const m = tryMove(c, u); busy = false; show(m); bd.color = me; const r = over(); if (r != null) return fin(r); }
  async function fin(ok) { bd.color = null; dead = true; sound(ok ? 'vittoria' : 'sbagliato'); onEnd(ok, c.isStalemate() && s.goal === 'win' ? 'Stallo: la vittoria è sfumata.' : c.isCheckmate() && c.turn() === me ? 'Hai preso matto.' : ok ? (s.goal === 'win' ? 'Matto! Obiettivo raggiunto.' : 'Patta tenuta.') : c.isDrawByFiftyMoves() ? 'Cinquanta mosse senza progressi: patta.' : `Obiettivo mancato.${avviso ? ' ' + avviso : ''} Tocca **Ricomincia**.`); }
  bd.o.onMove = async u => {
    if (busy || dead) return; const f0 = c.fen(), m = tryMove(c, u); if (!m) return; n++; show(m); const r = over(); if (r != null) return fin(r); busy = true; const g = await giudica(f0, u); if (dead) return; busy = false;
    const perso = g && (s.goal === 'win' ? g.w0 >= 80 && g.w1 < 65 : g.w0 >= 35 && g.w1 < 15); if (perso) { say('ko', `${g.t} ${s.goal === 'win' ? 'La vittoria ti è sfuggita' : 'Così la patta non tiene più'}: tocca **Ritira** e riprova.`); avviso = g.t; } else if (avviso) { say('', ''); avviso = ''; } cpu();
  };
  bd.setFlip(me === 'b'); bd.arrows([]); bd.mark([]); bd.badge = null; bd.set(s.fen, { anim: false }); if (c.turn() === me) bd.color = me; else { bd.color = null; cpu(); }
  return { stop() { dead = true; }, undo() { if (busy || dead || c.history().length < 2) return; c.undo(); c.undo(); bd.set(c.fen()); bd.color = me; }, async hint() { if (busy || dead) return; const r = await search({ fen: c.fen(), go: 'depth 18 movetime 1200' }).promise; if (r?.best && !dead && c.turn() === me) bd.arrows([[r.best, 'g']]); } };
}

const motivi = (fen, u) => { const z = motifs(fen, u).filter(x => !/^cambia/.test(x))[0]; return z ? `: ${z}` : ''; };
export function lessonView(root, id) {
  const les = ALL.find(l => l.id === id); if (!les) return go('impara'); let i = doneOf(les) ? 0 : Math.min(stepOf(les), les.steps.length - 1), dead = false, tk, dr, sv;
  root.innerHTML = `<div class="stage les"><div class="col"><div class="dots2" id="ds"></div><div class="bw"></div></div><div class="side"><div class="ltext" id="tx" aria-live="polite"></div><div class="lbtn" id="lb"></div></div></div>`;
  const bd = new Board($('.bw', root), {}), tx = $('#tx', root), lb = $('#lb', root);
  const text = (t, x = '') => { tx.innerHTML = `<p>${md(t)}</p><div class="fb" id="fb">${x}</div>`; }, fb = (c, t) => { const f = $('#fb', root); if (f) { f.className = 'fb ' + (c ? 'tf ' : '') + c; f.innerHTML = c ? dice(c, t) : md(t); } };
  const btn = (ok, extra = '') => lb.innerHTML = `${i ? `<button class="btn" data-t="prev" aria-label="Passo precedente">${ic('indietro')}</button>` : ''}${extra}<button class="btn big ${ok ? 'pri' : ''}" data-t="next">${ok ? (i === les.steps.length - 1 ? 'Completa' : 'Continua') : 'Salta'}</button>`;
  const solved = t => { fb('ok', t || 'Esatto.'); btn(true); };
  function step() {
    const s = les.steps[i], my = tk = {}; dr?.stop(); dr = null; if (sv) sv.tk = null; sv = null; bd.o.dests = null; bd.o.onTap = null; bd.color = null; bd.pre = null; bd.badge = null; bd.arrows([]); bd.mark([]); $('.bw', root).hidden = false; $$('.star', bd.el).forEach(x => x.remove());
    $('#ds', root).innerHTML = les.steps.map((_, k) => `<i class="${k < i ? 'd' : k === i ? 'c' : ''}"></i>`).join(''); const S0 = S.lessons[id] ||= { step: 0 }; if (i > S0.step) { S0.step = i; save('base'); }
    ({
      t() { text(s.x); bd.setFlip(false); bd.set(s.fen, { anim: false }); bd.arrows(s.a.map(a => [a, 'g'])); bd.mark(s.h.map(q => [q, 'h'])); btn(true); },
      q() { text(s.x, `<div class="quiz">${s.o.map((o, k) => `<button data-q="${k}">${esc(o)}</button>`).join('')}</div>`); if (s.fen) { bd.setFlip(s.fen.split(' ')[1] === 'b'); bd.set(s.fen, { anim: false }); } else $('.bw', root).hidden = !bd.pcs.length || i === 0; btn(false); },
      m() {
        text(s.x); const c0 = load(s.fen), me = c0.turn(); bd.setFlip(me === 'b'); bd.set(s.fen, { anim: false }); bd.color = me; btn(false, `<button class="btn" data-t="hint">${ic('idea')} Aiuto</button>`); let tries = 0; prepara(s.fen);
        bd.o.onMove = async u => {
          const c = load(s.fen), m = tryMove(c, u); if (!m) return; let ok = s.ok[0] === 'ANY' || s.ok.includes(u) || (c.isCheckmate()); bd.color = null; bd.arrows([]); bd.mark([]); bd.set(c.fen(), { last: [m.from, m.to] }); moveSound(c, m);
          if (!ok && s.free) { const g = me === 'w' ? 1 : -1, [a, b] = [await search({ fen: s.fen, go: 'depth 13 movetime 700' }).promise, await search({ fen: c.fen(), go: 'depth 13 movetime 700' }).promise]; if (tk !== my) return; if (a && b && (toCp(a.lines[0]) - toCp(b.lines[0])) * g < 45) { bd.setBadge([m.to, 'buona', '✓']); fb('ok', `Buona mossa anche questa${motivi(s.fen, u)}. Quella del tema era **${san(load(s.fen).move({ from: s.ok[0].slice(0, 2), to: s.ok[0].slice(2, 4), promotion: s.ok[0][4] }).san)}**.`); btn(true); return sound('giusto'); } }
          if (ok) { bd.setBadge([m.to, 'migliore', '✓']); sound('giusto'); return solved(s.win && s.win.length > 24 ? s.win : `${s.win ? s.win + ' ' : ''}${perGiusta(s.fen, u)}`); } tries++; bd.setBadge([m.to, 'teoria', '…']); const g = await giudica(s.fen, u); if (tk !== my) return; const v = g && g.k !== 'male'; bd.setBadge(v ? [m.to, 'imprecisione', '?!'] : [m.to, 'grave', '✕']); sound('sbagliato'); fb(v ? 'val' : 'ko', `${g ? g.t : 'Non è questa.'}${v ? ' Qui però il tema è un altro.' : ''} ${s.hint}`); if (g?.pv[0] && !v) bd.arrows([[g.pv[0], 'r']]); await sleep(g ? 1500 : 700); if (tk !== my) return; bd.arrows([]); bd.badge = null; bd.set(s.fen); bd.color = me;
        };
      },
      l() {
        const M = s.line.split(' '), c = load(s.fen), me = c.turn(); let k = 0; bd.setFlip(me === 'b'); bd.set(s.fen, { anim: false }); text(s.x); btn(false);
        const ask = () => { const m = load(c.fen()).move(M[k]); bd.arrows([[uciOf(m), 'g']]); fb('', `Gioca **${san(M[k])}**. ${s.n[k] || ''}`); bd.color = me; }; ask();
        bd.o.onMove = async u => { const w = load(c.fen()).move(M[k]); if (u !== uciOf(w)) { bd.shake(); fb('val', `Qui seguiamo la linea dell'esempio: gioca **${san(M[k])}**. ${s.n[k] || ''}`); return sound('sbagliato'); } bd.color = null; bd.arrows([]); const m = c.move(M[k++]); bd.set(c.fen(), { last: [m.from, m.to] }); moveSound(c, m); if (k >= M.length) return solved(s.n[k - 1] && /!|matto/i.test(s.n[k - 1]) ? s.n[k - 1] : 'Linea completata.'); await sleep(600); if (tk !== my) return; const r = c.move(M[k++]); bd.set(c.fen(), { last: [r.from, r.to] }); moveSound(c, r); if (k >= M.length) return solved('Linea completata.'); ask(); };
      },
      s() {
        text(s.x); const type = s.pc.toLowerCase(), c = new Chess('8/8/8/8/8/8/8/8 w - - 0 1', { skipValidation: true }); c.put({ type, color: 'w' }, s.from); s.block.forEach(q => c.put({ type: 'p', color: 'w' }, q)); let at = s.from, left = new Set(s.star), n = 0; bd.setFlip(false);
        const F = () => { const p = c.fen().split(' '); p[1] = 'w'; p[3] = '-'; return p.join(' '); }; const put = () => { $$('.star', bd.el).forEach(x => x.remove()); for (const q of left) { const [x, y] = bd.xy(q); bd.el.insertAdjacentHTML('beforeend', `<b class="star" style="left:${x * 12.5}%;top:${y * 12.5}%">${ic('stella')}</b>`); } };
        const dests = q => q === at ? load(F()).moves({ square: at, verbose: true }).map(m => m.to) : []; bd.o.dests = dests; bd.set(F(), { anim: false }); bd.color = 'w'; put(); btn(false);
        bd.o.onMove = u => { n++; const to = u.slice(2, 4); c.remove(at); c.put({ type, color: 'w' }, to); at = to; const hit = left.delete(to); bd.set(F(), { last: [u.slice(0, 2), to] }); put(); sound(hit ? 'stella' : 'mossa'); if (!left.size) { bd.color = null; solved(`Tutte prese in ${plural(n, 'mossa', 'mosse')}.`); sound('giusto'); } };
      },
      p() {
        let n = 0, ok = 0; const skip = new Set(); text(s.x, `<div class="cnt" id="cn"></div>`); btn(false, `<button class="btn" data-t="hint">${ic('idea')} Aiuto</button>`); const cn = () => { const e = $('#cn', root); if (e) e.innerHTML = Array.from({ length: s.n }, (_, k) => `<i class="${k < n ? 'd' : ''}"></i>`).join('') + `<span id="pm"></span>`; }, pm = t => { const e = $('#pm', root); if (e) e.textContent = t; };
        const nxt = async () => { cn(); if (n >= s.n) { mark('p'); text(s.x); return solved(`Finito: ${ok} su ${s.n} al primo tentativo.${ok < s.n * .6 ? ' Se vuoi rifarla, trovi altri problemi dello stesso tipo.' : ''}`); } let z; try { z = await nextPuzzle({ rating: s.min + (s.max - s.min) * n / s.n, theme: s.th === 'mix' ? null : s.th, min: s.min, max: s.max, skip }); } catch { return fb('ko', 'Non riesco a caricare i problemi. Controlla la connessione.'); } if (tk !== my) return; if (!z) { n = s.n; return nxt(); } skip.add(z.id); sv.load(z); };
        sv = new Solver(bd, { ready(me) { pm(me === 'w' ? 'Muove il Bianco' : 'Muove il Nero'); }, good(x, z) { if (z) fb('ok', `Giusto: ${z}. Continua.`); }, valida(x, g) { fb('val', `${g.t} Ma qui c'è una mossa ancora più forte: cercala.`); }, bad(x, f, g) { fb(g?.k === 'quasi' ? 'val' : 'ko', `${g ? g.t : `${san(x.san)} non va.`} Riprova.`); }, solved(g) { if (sv.motivo()) fb('ok', sv.motivo()); if (g) ok++; S.puz.seen[sv.p.id] = g ? 1 : 0; n++; cn(); setTimeout(() => { if (tk === my) nxt(); }, 2200); } }); nxt();
      },
      g() { text(s.x); btn(false, `<button class="btn" data-t="hint" aria-label="Aiuto">${ic('idea')}</button><button class="btn" data-t="undo" aria-label="Ritira">${ic('annulla')}</button>`); dr = drill(bd, s, fb, (ok, t) => { if (tk !== my) return; if (ok) { S.eg[id + '-' + i] = 1; save('base'); solved(t); } else { fb('ko', t); lb.innerHTML = `<button class="btn" data-t="next">Salta</button><button class="btn big pri" data-t="redo">Riprova</button>`; } }); },
    })[s.k]();
  }
  root.onclick = async e => {
    const q = e.target.closest('[data-q]'); if (q) { const s = les.steps[i], ok = +q.dataset.q === s.r; q.classList.add(ok ? 'ok' : 'ko'); sound(ok ? 'giusto' : 'sbagliato'); if (ok) { $$('.quiz button', root).forEach(b => b.disabled = true); $('#fb', root).insertAdjacentHTML('beforeend', `<p class="why">${md(s.w)}</p>`); btn(true); } else q.disabled = true; return; }
    const t = e.target.closest('[data-t]')?.dataset.t; if (!t) return; const s = les.steps[i];
    if (t === 'hint') { if (dr) return dr.hint(); if (sv) return sv.hint(); if (s.ok) { fb('', s.hint); if (s.ok[0] !== 'ANY') bd.mark([[s.ok[0].slice(0, 2), 'h']]); } } if (t === 'undo') dr?.undo(); if (t === 'redo') step(); if (t === 'prev') { i--; step(); }
    if (t === 'next') { if (i < les.steps.length - 1) { i++; return step(); } S.lessons[id] = { step: les.steps.length, done: Date.now() }; mark('l'); save('base'); sound('vittoria'); const nx = ALL[ALL.findIndex(l => l.id === id) + 1]; const v = await dialog('Lezione completata', `<p class="ctr">${esc(les.name)}</p>${nx ? `<p class="ctr note">Prossima: ${esc(nx.name)}</p>` : ''}`, [...(nx ? [['Prossima lezione', 'n', 'pri']] : []), ['Torna al percorso', 'p']]); if (v === 'n') go('lezione', nx.id); else if (v === 'p') go('impara'); }
  };
  step(); return () => { dead = true; tk = null; dr?.stop(); if (sv) sv.tk = null; };
}
export function drillView(root, key) {
  const k = key.lastIndexOf('-'), les = ALL.find(l => l.id === key.slice(0, k)), s = les?.steps[+key.slice(k + 1)]; if (!s) return go('impara', 'finali'); let dr;
  root.innerHTML = `<div class="stage"><div class="col"><div class="bw"></div></div><div class="side"><div class="ltext"><p>${md(s.x)}</p><div class="fb" id="fb">${s.goal === 'win' ? 'Obiettivo: vincere.' : 'Obiettivo: resistere 25 mosse o ottenere la patta.'}</div></div><div class="lbtn"><button class="btn" data-t="hint">${ic('idea')} Aiuto</button><button class="btn" data-t="undo">${ic('annulla')} Ritira</button><button class="btn pri" data-t="redo">Ricomincia</button></div></div></div>`;
  const bd = new Board($('.bw', root), {}), fb = (c, t) => { $('#fb', root).className = 'fb ' + (c ? 'tf ' : '') + c; $('#fb', root).innerHTML = c ? dice(c, t) : md(t); }; const start = () => { dr?.stop(); fb('', s.goal === 'win' ? 'Obiettivo: vincere.' : 'Obiettivo: resistere 25 mosse o ottenere la patta.'); dr = drill(bd, s, fb, (ok, t) => { fb(ok ? 'ok' : 'ko', t); if (ok) { S.eg[key] = 1; save('base'); } }); };
  root.onclick = e => { const t = e.target.closest('[data-t]')?.dataset.t; if (t === 'redo') start(); else if (t) dr[t](); }; start(); return () => dr.stop();
}
export function openingView(root, id) {
  const o = REP.find(x => x.id === id); if (!o) return go('impara', 'aperture'); const c = new Chess(); o.lines[0].moves.slice(0, 8).forEach(m => c.move(m));
  root.innerHTML = `<div class="page nar"><div class="oph">${mini(c.fen(), o.col === 'b')}<div><h1>${esc(o.name)}</h1><p>${md(o.idea)}</p></div></div><h3>Cosa vuoi ottenere</h3><ul>${o.plans.map(p => `<li>${esc(p)}</li>`).join('')}</ul><h2>Linee</h2><div class="list">${o.lines.map(l => { const s = opState(l); return `<div class="lrow"><div><b>${esc(l.n)}</b><small>${l.moves.map((m, i) => (i % 2 ? '' : (i / 2 + 1) + '. ') + san(m)).join(' ')}</small><span class="lv">${[1, 2, 3, 4, 5].map(k => `<i class="${s.lv >= k ? 'd' : ''}"></i>`).join('')}</span></div><div class="btns"><button class="btn sm ${s.lv ? '' : 'pri'}" data-s="${l.id}">Studia</button><button class="btn sm ${s.lv ? 'pri' : ''}" data-r="${l.id}">A memoria</button></div></div>`; }).join('')}</div><button class="btn" data-g="1">${ic('gioca')} Gioca questa apertura contro la CPU</button></div>`;
  root.onclick = async e => { const a = e.target.closest('[data-s]'), b = e.target.closest('[data-r]'); if (a) go('studia', a.dataset.s); if (b) go('ripeti', b.dataset.r); if (e.target.closest('[data-g]')) { const x = new Chess(); o.lines[0].moves.slice(0, 6).forEach(m => x.move(m)); const { playFrom } = await import('./analysis.js'); playFrom(x.fen()); } };
}
export function lineView(root, arg, learn) {
  const all = REP.flatMap(o => o.lines.map(l => ({ ...l, o }))); let Q = arg === 'oggi' ? all.filter(due) : all.filter(l => l.id === arg), qi = 0, tk, k, c, L, miss; if (!Q.length) return go('impara', 'aperture');
  root.innerHTML = `<div class="stage"><div class="col"><div class="turnbar" id="tb"></div><div class="bw"></div></div><div class="side"><div class="ltext" id="tx" aria-live="polite"></div><div class="strip" id="st"></div><div class="lbtn" id="lb"></div></div></div>`; const bd = new Board($('.bw', root), {});
  const say = (t, cls = '') => $('#tx', root).innerHTML = `<div class="fb ${cls ? 'tf ' : ''}${cls}">${cls ? dice(cls, t) : md(t)}</div>`, strip = () => { $('#st', root).innerHTML = L.moves.slice(0, k).map((m, i) => (i % 2 ? '' : `<span>${i / 2 + 1}.</span>`) + `<button class="${i === k - 1 ? 'on' : ''}">${san(m)}</button>`).join('') || '<span>Nessuna mossa</span>'; $('#st', root).scrollLeft = 9999; };
  function start() { L = Q[qi]; tk = {}; k = 0; miss = 0; c = new Chess(); bd.setFlip(L.o.col === 'b'); bd.badge = null; bd.set(START, { anim: false }); $('#tb', root).innerHTML = `<b>${esc(L.o.name)}</b><span>${esc(L.n)}${Q.length > 1 ? `, ${qi + 1}/${Q.length}` : ''}</span>`; $('#lb', root).innerHTML = learn ? `<button class="btn" data-t="redo">Ricomincia</button>` : `<button class="btn" data-t="hint">${ic('idea')} Aiuto</button><button class="btn" data-t="redo">Ricomincia</button>`; strip(); turn(); }
  const adv = () => { const m = c.move(L.moves[k++]); bd.arrows([]); bd.mark([]); bd.set(c.fen(), { last: [m.from, m.to] }); moveSound(c, m); strip(); };
  async function turn() {
    const my = tk; if (k >= L.moves.length) return fin(); if (c.turn() !== L.o.col) { bd.color = null; await sleep(k ? 550 : 350); if (tk !== my) return; adv(); return turn(); }
    bd.color = L.o.col; const m = load(c.fen()).move(L.moves[k]); if (learn) { bd.arrows([[uciOf(m), 'g']]); say(`Gioca **${san(m.san)}**. ${L.notes[k] || ''}`); } else say(k < 2 ? 'Gioca la linea a memoria.' : 'Tocca a te.');
  }
  bd.o.onMove = async u => { const my = tk, m = load(c.fen()).move(L.moves[k]); if (u === uciOf(m)) { const n = L.notes[k]; adv(); if (!learn && n) say(n, 'ok'); bd.color = null; await sleep(learn ? 200 : n ? 700 : 250); if (tk === my) turn(); return; } miss++; bd.shake(); sound('sbagliato'); if (!learn) { const x = tryMove(load(c.fen()), u); const fine = miss > 1 ? ` La mossa della linea è **${san(m.san)}**${L.notes[k] ? `: ${minuscola(L.notes[k])}` : '.'}` : ' Riprova.', k0 = k, f0 = c.fen(); say(`${san(x.san)} non è in questa linea.${fine}`, 'val'); if (miss > 1) bd.arrows([[uciOf(m), 'g']]); const g = await giudica(f0, u); if (tk !== my || k !== k0 || !g) return; say(g.k === 'valida' ? `${g.t} Però non fa parte di questa linea.${fine}` : `${g.t}${fine}`, g.k === 'male' ? 'ko' : 'val'); } };
  function fin() {
    bd.color = null; sound('giusto'); mark('l'); const s = S.op[L.id] || { lv: 0 }; if (learn) { if (!s.lv) S.op[L.id] = { lv: 1, due: today(), ts: Date.now() }; } else { const lv = miss ? Math.max(1, s.lv - 1) : Math.min(6, Math.max(1, s.lv) + 1), d = new Date(); d.setDate(d.getDate() + (miss ? 1 : GAP[lv])); S.op[L.id] = { lv, due: today(d), ts: Date.now() }; } save('base');
    say(learn ? 'Linea completata. Ora prova a ripeterla senza aiuti.' : miss ? `Finita con ${plural(miss, 'errore', 'errori')}. La ritrovi domani.` : `Perfetta. Tornerà tra ${plural(GAP[S.op[L.id].lv], 'giorno', 'giorni')}.`, 'ok'); $('#lb', root).innerHTML = `<button class="btn" data-t="redo">Ripeti</button><button class="btn" data-t="free">Analizza</button>${learn ? `<button class="btn big pri" data-t="mem">A memoria</button>` : qi < Q.length - 1 ? `<button class="btn big pri" data-t="nx">Prossima linea</button>` : `<button class="btn big pri" data-t="end">Fine</button>`}`;
  }
  root.onclick = e => { const t = e.target.closest('[data-t]')?.dataset.t; if (t === 'redo') start(); if (t === 'nx') { qi++; start(); } if (t === 'mem') go('ripeti', L.id); if (t === 'end') go('apertura', L.o.id); if (t === 'free') { setFree({ start: START, moves: L.moves, quick: 1 }); go('analisi', 'libera'); } if (t === 'hint' && k < L.moves.length && c.turn() === L.o.col) { miss++; bd.arrows([[uciOf(load(c.fen()).move(L.moves[k])), 'g']]); } };
  start(); return () => { tk = null; };
}
export function trapView(root, id) {
  const T = TRAPS.find(t => t.id === id); if (!T) return go('impara', 'altro'); let tk, c, k; const M = T.line.split(' ');
  root.innerHTML = `<div class="stage"><div class="col"><div class="bw"></div></div><div class="side"><div class="ltext"><p>${esc(T.x)}</p><div class="fb" id="fb"></div></div><div class="lbtn"><button class="btn" data-t="hint">${ic('idea')} Aiuto</button><button class="btn" data-t="redo">Ricomincia</button></div></div></div>`; const bd = new Board($('.bw', root), {}), fb = (x, t) => { $('#fb', root).className = 'fb ' + (x ? 'tf ' : '') + x; $('#fb', root).innerHTML = x ? dice(x, t) : md(t); };
  async function start() { const my = tk = {}; c = load(T.fen); k = 0; bd.badge = null; bd.arrows([]); bd.color = null; bd.setFlip(T.col === 'b'); bd.set(T.fen, { anim: false }); fb('', 'Guarda come ci si arriva.'); for (const m of (T.pre || '').split(' ').filter(Boolean)) { await sleep(900); if (tk !== my) return; const r = c.move(m); bd.set(c.fen(), { last: [r.from, r.to] }); moveSound(c, r); } bd.color = T.col; fb('', 'Tocca a te: trova la punizione.'); }
  bd.o.onMove = async u => { const my = tk, w = load(c.fen()).move(M[k]); if (u !== uciOf(w)) { bd.shake(); sound('sbagliato'); fb('ko', 'Non è questa. Pensa a scacchi e catture.'); const k0 = k, g = await giudica(c.fen(), u); if (tk === my && k === k0 && g) fb(g.k === 'male' ? 'ko' : 'val', `${g.t} Pensa a scacchi e catture.`); return; } const fu = c.fen(); const go1 = () => { const m = c.move(M[k++]); bd.arrows([]); bd.set(c.fen(), { last: [m.from, m.to] }); moveSound(c, m); }; go1(); bd.color = null; const end = () => { S.eg['tr-' + id] = 1; save('base'); sound('vittoria'); fb('ok', `Trappola scattata! ${perGiusta(fu, uciOf(w))}`); }; if (k >= M.length) return end(); await sleep(600); if (tk !== my) return; go1(); if (k >= M.length) return end(); bd.color = T.col; prepara(c.fen()); fb('ok', `Giusto${motivi(fu, u)}. Continua.`); };
  root.onclick = e => { const t = e.target.closest('[data-t]')?.dataset.t; if (t === 'redo') start(); if (t === 'hint' && bd.color) bd.arrows([[uciOf(load(c.fen()).move(M[k])), 'g']]); }; start(); return () => { tk = null; };
}
export function coordView(root, kind) {
  let n = 0, left = 30, tick, tgt, on = false, col = 'w', c; const mosse = kind === 'mosse';
  root.innerHTML = `<div class="stage"><div class="col"><div class="turnbar rush"><b id="cg">–</b><span></span><em id="ct">${mosse ? '' : '30'}</em></div><div class="bw"></div></div><div class="side"><div class="ltext"><p id="cx">${mosse ? 'Leggi la mossa e giocala sulla scacchiera.' : 'Tocca la casa richiesta. Hai 30 secondi.'}</p></div><div class="lbtn"><button class="btn" data-t="col">Lato: <span id="cl">Bianco</span></button><button class="btn big pri" data-t="go">Inizia</button></div></div></div>`;
  const bd = new Board($('.bw', root), { fen: START, onTap: q => { if (!on || mosse) return; if (q === tgt) { n++; sound('stella'); bd.mark([[q, 'h']]); ask(); } else { sound('sbagliato'); bd.shake(); } $('#ct', root).textContent = `${n} | ${left}`; }, onMove: u => { if (!mosse) return; if (u === tgt) { n++; const m = tryMove(c, u); moveSound(c, m); $('#ct', root).textContent = n; bd.set(c.fen(), { last: [m.from, m.to] }); setTimeout(ask, 350); } else { bd.shake(); sound('sbagliato'); } } });
  function ask() { if (mosse) { if (!c || c.isGameOver() || c.history().length > 40) c = new Chess(); bd.set(c.fen()); bd.setFlip(c.turn() === 'b'); const M = c.moves({ verbose: true }), m = pick(M.filter(x => x.piece !== 'p').length > 2 && Math.random() < .7 ? M.filter(x => x.piece !== 'p') : M); tgt = uciOf(m); bd.color = c.turn(); $('#cg', root).textContent = san(m.san); } else { tgt = pick([...'abcdefgh']) + pick([...'12345678']); $('#cg', root).textContent = tgt; } }
  root.onclick = e => { const t = e.target.closest('[data-t]')?.dataset.t; if (t === 'col') { col = other(col); $('#cl', root).textContent = col === 'w' ? 'Bianco' : 'Nero'; bd.setFlip(col === 'b'); } if (t === 'go') { n = 0; left = 30; on = true; clearInterval(tick); if (!mosse) { bd.el.dataset.coords = 'no'; tick = setInterval(() => { left--; $('#ct', root).textContent = `${n} | ${left}`; if (left <= 0) { on = false; clearInterval(tick); const rec = n > (S.eg.coord || 0); if (rec) { S.eg.coord = n; save('base'); } $('#cg', root).textContent = n; $('#cx', root).textContent = `${n} case trovate${rec ? ': nuovo record!' : `. Record: ${S.eg.coord}.`}`; bd.mark([]); bd.drawCoords(); sound('fine'); } }, 1000); } ask(); } };
  if (mosse) { c = new Chess(); on = true; ask(); } return () => clearInterval(tick);
}
