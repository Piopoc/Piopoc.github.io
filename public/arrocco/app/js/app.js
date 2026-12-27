// Avvio, home, profilo, aspetto.
import { dec, $, $$, esc, load, today, plural, setNotation, START, san } from './util.js';
import { S, set, setting, save, connect, streakDays, syncState, wipe, azzera, exportAll, importAll, delGame } from './state.js';
import { BOARDS, PIECES, applyPieces, pieceSet, mini } from './board.js';
import { BOTS, botById, avatar } from './bots.js';
import { boot, engineInfo } from './engine.js';
import { ic, dialog, seg, onSeg, spark, toast, myAv, myName } from './ui.js';
import { setupView, gameView, resText } from './play.js';
import { analysisHub, analysisView, editorView, gameRow } from './analysis.js';
import { puzzleHub, puzzleView, rushView, calendarView, TH } from './puzzles.js';
import { learnHub, lessonView, drillView, openingView, lineView, trapView, coordView, nextLesson } from './learn.js';
import { amicoView, stanzaView, homeRow, riprendi } from './online.js';
import { sezione, primo, azioneSync, avvia } from './sync.js';
import { ALL } from './lessons.js';
import { REP } from './repertoire.js';
import { riquadro, allenamentoView, progressiView, analisiAutomatica } from './mentore.js';
import { haVoce, leggi } from './voce.js';
import { volto, leggiVolto, scriviVolto, SCELTE, COL, BASE } from './volti.js';
import { palestraView, storiaView, recupera } from './palestra.js';
import { specchioView, fotografa } from './specchio.js';
import { ninaView } from './nina.js';
import { avviaAggiornamenti, rigaVersione, cerca } from './aggiorna.js';
import { grado, pezziPercorso } from './percorso.js';
import { avviaConta, rigaConta, cambiaConta } from './conta.js';
import { sound } from './sound.js';
import { routes, render, go, back } from './router.js';

const ACC = { corallo: ['Corallo', '#ff6f59', '#2a0d08'], fucsia: ['Fucsia', '#f0529c', '#2b0418'], sole: ['Sole', '#f4c02f', '#2b1f00'], acqua: ['Acqua', '#35bfc4', '#00292b'], cobalto: ['Cobalto', '#5b8cff', '#04113a'], lilla: ['Lilla', '#b48cff', '#1c0a3d'] };
const APPS = { auto: 'Automatico', chiaro: 'Chiaro', scuro: 'Scuro', notte: 'Notte blu', bordeaux: 'Bordeaux', nero: 'Nero puro' };
export function applyLook() {
  const s = set(), r = document.documentElement, [, l, d] = BOARDS[s.board] || BOARDS.prugna, [, a, on] = ACC[s.accent] || ACC.corallo; r.dataset.app = s.app;
  for (const [k, v] of Object.entries({ '--sq-l': l, '--sq-d': d, '--acc': a, '--on-acc': on })) r.style.setProperty(k, v); r.style.setProperty('--bd', `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8" shape-rendering="crispEdges"><path fill="${l}" d="M0 0h8v8H0z"/><path fill="${d}" d="${[0, 1, 2, 3, 4, 5, 6, 7].map(y => [0, 1, 2, 3].map(x => `M${x * 2 + 1 - y % 2} ${y}h1v1h-1z`).join('')).join('')}"/></svg>`)}")`); setNotation(s.notation); applyPieces(PIECES[s.pieces] ? s.pieces : 'cburnett'); bars();
}

const hex = c => { const x = document.createElement('i'); x.style.color = c; document.body.append(x); const v = getComputedStyle(x).color.match(/\d+/g).slice(0, 3).map(Number); x.remove(); return '#' + v.map(n => n.toString(16).padStart(2, '0')).join(''); };
function bars() { if (!window.ArroccoApp) return; const a = hex('var(--deep)'), b = hex('var(--sf)'); window.ArroccoApp.barre(a, b, parseInt(b.slice(1, 3), 16) > 128); }

function home(root) {
  const g = S.cur, nx = nextLesson(), z = S.puz, sd = streakDays(), lastBot = botById(S.settings.play?.bot || 'elio', S.settings.play?.elo), t = S.days[today()] || {};
  let hero; if (g) { const c = load(g.start); let m; g.moves.forEach(x => m = c.move(x)); hero = `<section class="hero home"><div><h1>La tua partita ti aspetta</h1><p>Contro ${esc(g.bot.name)}, mossa ${c.moveNumber()}. ${c.turn() === g.color ? 'Tocca a te.' : ''}</p><button class="btn big pri" data-go="partita">${ic('gioca')} Riprendi</button><button class="btn big" data-go="gioca">Nuova partita</button></div>${mini(c.fen(), g.color === 'b', m && [m.from, m.to])}</section>`; }
  else hero = `<section class="hero home vuota"><div><h1>Gioca contro la CPU</h1><p>Sedici avversari, dal primo giorno al grande maestro.</p><button class="btn big pri" data-go="gioca">${ic('gioca')} Gioca</button><div class="faces">${BOTS.filter((_, i) => i % 3 === 0).map(avatar).join('')}</div></div>${mini('r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', false, ['g8', 'f6'])}</section>`;
  root.innerHTML = `<div class="page">${hero}${riquadro()}${homeRow()}${primo()}<div class="tiles big"><button class="tile b" data-go="problema--classificati">${ic('problemi')}<b>Problemi</b><small>Punteggio ${Math.round(z.rating)}, senza limite</small></button>${nx ? `<button class="tile c" data-go="lezione--${nx.id}"><i class="pzb gpz av-${grado(nx).p}"></i><b>${esc(nx.name)}</b><small>Prossima lezione: ${esc(nx.sub.toLowerCase())}</small></button>` : `<button class="tile c" data-go="impara">${ic('impara')}<b>Ripassa</b><small>Percorso completato</small></button>`}<button class="tile a" data-go="problema--giorno-${today()}">${ic('giorno')}<b>Problema del giorno</b><small>${S.daily[today()] ? 'Risolto' : 'Da risolvere'}</small></button><button class="tile d" data-go="palestra">${ic('fuoco')}<b>Palestra</b><small>Insegna a Nina, sfida te stesso</small></button></div>
  <button class="day" data-go="progressi"><span><b>${sd}</b> ${sd === 1 ? 'giorno' : 'giorni'} di fila</span><span><b>${t.p || 0}</b> problemi oggi</span><span><b>${t.g || 0}</b> partite oggi</span>${ic('grafico')}</button>${S.games.length ? `<h2>Ultime partite</h2><div class="list">${S.games.slice(0, 4).map(gameRow).join('')}</div>` : ''}</div>`;
  root.onclick = e => { const s = e.target.closest('[data-s]'); if (s) return azioneSync(s.dataset.s); const b = e.target.closest('[data-go]'); if (b) { const [n, ...p] = b.dataset.go.split('--'); go(n, p.join('--')); } const r = e.target.closest('[data-g]'); if (r) go('analisi', r.dataset.g); };
}
function profile(root) {
  const gs = S.games, w = gs.filter(g => g.res.win === g.color).length, d = gs.filter(g => !g.res.win).length, l = gs.length - w - d, best = BOTS.filter(b => gs.some(g => g.bot.id === b.id && g.res.win === g.color)).at(-1), rv = gs.filter(g => g.rev && g.rev.acc[g.color] != null), av = rv.length ? (rv.reduce((a, g) => a + g.rev.acc[g.color], 0) / rv.length).toFixed(1) : '–';
  const les = ALL.filter(x => S.lessons[x.id]?.done).length, op = REP.flatMap(o => o.lines).filter(x => S.op[x.id]?.lv).length, days = []; for (let i = 83; i >= 0; i--) { const x = new Date(); x.setDate(x.getDate() - i); const k = S.days[today(x)] || {}; days.push([today(x), (k.p || 0) + (k.g || 0) * 5 + (k.l || 0) * 5]); }
  root.innerHTML = `<div class="page"><div class="me"><button class="sava" data-a="volto" aria-label="Cambia il tuo volto">${myAv()}<i>${ic('aspetto')}</i></button><div><h1>${esc(set().name || 'Il tuo profilo')}</h1><button class="lnk" data-a="volto">Cambia volto</button> <button class="lnk" data-a="name">Cambia nome</button></div><button class="mioG" data-a="per" aria-label="Il tuo grado: ${grado(nextLesson()).nome}"><i class="pzb av-${grado(nextLesson()).p}"></i><small>${grado(nextLesson()).nome}</small></button></div>
  <div class="stats"><div><small>Contro la CPU</small><b class="num">${S.cpu?.n ? Math.round(S.cpu.r) : '–'}</b><small>solo in modalità Sfida</small></div><div><small>Problemi</small><b class="num">${Math.round(S.puz.rating)}</b><small>massimo ${Math.round(S.puz.best) || '–'}</small></div><div><small>Precisione media</small><b class="num">${dec(av)}</b><small>${plural(rv.length, 'partita analizzata', 'partite analizzate')}</small></div><div><small>Lezioni</small><b class="num">${les}</b><small>su ${ALL.length}, più ${plural(op, 'linea', 'linee')} di apertura</small></div></div>
  <button class="friend" data-a="pro">${ic('grafico')}<span><b>I tuoi progressi</b><small>Pezzi persi, precisione e punti deboli</small></span>${ic('avanti')}</button>${sezione()}<h2>Risultati</h2>${gs.length ? `<div class="wdl"><i class="w" style="flex:${w}"></i><i class="d" style="flex:${d}"></i><i class="l" style="flex:${l}"></i></div><p class="note">${plural(w, 'vinta', 'vinte')}, ${plural(d, 'patta', 'patte')}, ${plural(l, 'persa', 'perse')}${best ? `. Avversario più forte battuto: ${best.name} (${best.elo})` : ''}</p>` : '<p class="note">Nessuna partita finita, per ora.</p>'}
  <h2>Ultime dodici settimane</h2><div class="heat">${days.map(([k, n]) => `<i title="${k}" class="h${n ? Math.min(4, 1 + Math.floor(n / 8)) : 0}"></i>`).join('')}</div>
  <h2>Tutte le partite</h2><div class="list">${gs.slice(0, 100).map(gameRow).join('') || '<p class="note">Vuoto.</p>'}</div>
  ${rigaVersione()}<h2>Dati</h2><p class="note">I progressi sono ${esc(S.sync ? 'su tutti i dispositivi collegati' : syncState)}.</p><div class="btns wrap"><button class="btn" data-a="exp">${ic('copia')} Copia un backup</button><button class="btn" data-a="imp">Ripristina</button><button class="btn" data-a="elo">Azzera i punteggi</button><button class="btn dan" data-a="del">Azzera tutto</button></div>${rigaConta()}
  <p class="note cred">Motore: Stockfish 19 Lite, adattato al browser da Nathan Rugg (GPLv3, <a href="https://github.com/nmrugg/stockfish.js">codice sorgente</a>). Regole: chess.js (BSD-2). Rete: MQTT.js (MIT). Problemi e nomi delle aperture: Lichess (CC0). Volti: <a href="https://personas.draftbit.com/">Personas</a> di Draftbit, ricolorati (<a href="https://creativecommons.org/licenses/by/4.0/deed.it">CC BY 4.0</a>). Pezzi: Colin Burnett e Armando H. Marroquin (GPLv2+), Alexis Luengas (Apache 2.0), Maurizio Monge (MIT), RhosGFX (CC0), neverRare (CC BY 4.0). I pezzi Avorio e il percorso sono disegnati per Arrocco.</p></div>`;
  root.onclick = async e => {
    const r = e.target.closest('[data-g]'); if (r) return go('analisi', r.dataset.g); const s = e.target.closest('[data-s]'); if (s) return azioneSync(s.dataset.s); const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return; if (a === 'agg') { await cerca(); return; } if (a === 'conta') return cambiaConta(e.target); if (a === 'pro') return go('progressi'); if (a === 'per') return go('impara'); if (a === 'volto') return go('volto'); if (a === 'look') go('aspetto');
    if (a === 'name') { let v = set().name; const p = dialog('Come ti chiami?', `<input id="nm" maxlength="20" value="${esc(v)}">`, [['Salva', 1, 'pri'], ['Annulla', 0]]); $('#nm').oninput = x => v = x.target.value; $('#nm').focus(); if (await p) { setting('name', v.trim()); render(); } }
    if (a === 'exp') { const t = exportAll(); navigator.clipboard?.writeText(t).then(() => toast('Backup copiato: incollalo in una nota'), () => dialog('Backup', `<p>Copia questo testo e conservalo.</p><textarea rows="8" readonly>${esc(t)}</textarea>`)); }
    if (a === 'imp') { let v = ''; const p = dialog('Ripristina un backup', `<p>Incolla il testo del backup. Sostituisce i dati attuali.</p><textarea id="bk" rows="7"></textarea>`, [['Ripristina', 1, 'pri'], ['Annulla', 0]]); $('#bk').oninput = x => v = x.target.value; if (await p) try { importAll(v); applyLook(); render(); toast('Dati ripristinati'); } catch { toast('Questo testo non è un backup valido'); } }
    if (a === 'elo') {
      let k = 'tutti', d = 800; const p = dialog('Azzera i punteggi', `<p>Partite, lezioni ed errori restano. Cambia solo il punteggio.</p><h3>Quale</h3>${seg('ek', [['tutti', 'Tutti e due'], ['cpu', 'Contro la CPU'], ['puz', 'Problemi']], k)}<h3>Riparti da</h3>${seg('ed', [[400, '400'], [800, '800'], [1200, '1200'], [1600, '1600']], d)}<p class="s">400 se hai appena imparato, 800 se giochi ogni tanto, 1200 se giochi spesso, 1600 se giochi in un circolo.</p>`, [['Azzera', 1, 'pri'], ['Annulla', 0]]);
      onSeg($('.dlg'), (x, v) => { if (x === 'ek') k = v; else d = +v; }); if (await p) { azzera(k, d); render(); toast(`Riparti da ${d}`); } return;
    }
    if (a === 'del' && await dialog('Azzerare tutto?', '<p>Partite, punteggi e lezioni vengono cancellati. Non si può annullare.</p>', [['Cancella tutto', 1, 'dan'], ['Annulla', 0]])) { wipe(); applyLook(); render(); }
  };
}
// Le scelte sul volto sono salvate a ogni tocco: si torna indietro e basta.
let scheda = 'testa';
function voltoView(root) {
  let o = leggiVolto(set().av || BASE); const NC = { pelle: 'Pelle', capelli: 'Capelli', maglia: 'Vestito', sfondo: 'Sfondo', occhi: 'Occhi', bocca: 'Bocca', naso: 'Naso', testa: 'Taglio', barba: 'Barba', abito: 'Vestito', extra: 'Accessori' }, TB = [['testa', 'Capelli'], ['viso', 'Viso'], ['barba', 'Barba'], ['stile', 'Stile'], ['colori', 'Colori']], GR = { testa: ['testa'], viso: ['occhi', 'bocca', 'naso'], barba: ['barba'], stile: ['abito', 'extra'] };
  root.innerHTML = `<div class="page nar vv"><div class="vtop"><div class="vbig"></div><button class="btn" data-caso>${ic('dadi')} A caso</button></div>${seg('sk', TB, scheda)}<div id="vg"></div></div>`;
  const grande = () => { $('.vbig', root).innerHTML = volto(o); }, griglia = () => {
    $('#vg', root).innerHTML = scheda === 'colori' ? Object.entries(COL).map(([k, L]) => `<h3>${NC[k]}</h3><div class="vc">${L.map((c, i) => `<button data-p="${k}" data-v="${i}" aria-label="${NC[k]} ${i + 1}" aria-pressed="${o[k] === i}" style="background:${c}"></button>`).join('')}</div>`).join('')
      : GR[scheda].map((k, j, L) => `${L.length > 1 ? `<h3>${NC[k]}</h3>` : ''}<div class="vg">${SCELTE[k].map((v, i) => `<button data-p="${k}" data-v="${v}" aria-label="${v ? NC[k] + ' ' + (i + 1) : 'Niente'}" aria-pressed="${o[k] === v}">${volto({ ...o, [k]: v })}</button>`).join('')}</div>`).join(''); };
  const cambia = () => { setting('av', scriviVolto(o)); grande(); }; grande(); griglia();
  onSeg(root, (k, v) => { scheda = v; griglia(); });
  root.onclick = e => {
    if (e.target.closest('[data-caso]')) { const c = a => a[Math.floor(Math.random() * a.length)], r = Math.random; o = Object.fromEntries(Object.entries(SCELTE).map(([k, a]) => [k, c(a)])); if (r() < .6) o.barba = ''; if (r() < .7) o.extra = ''; if (o.bocca === 'pacifier' || r() < .3) o.bocca = 'smile'; cambia(); return griglia(); }
    const b = e.target.closest('[data-p]'); if (!b) return; const k = b.dataset.p; o = { ...o, [k]: COL[k] ? +b.dataset.v : b.dataset.v }; cambia(); $$(`[data-p="${k}"]`, root).forEach(x => x.setAttribute('aria-pressed', x === b));
  };
}
function look(root) {
  const s = set(), row = (id, t, sub) => `<label class="sw"><span><b>${t}</b>${sub ? `<small>${sub}</small>` : ''}</span><input type="checkbox" id="o-${id}" data-k="${id}" ${s[id] ? 'checked' : ''}><i></i></label>`;
  root.innerHTML = `<div class="page nar"><div class="prev">${mini('r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQK2R w KQkq - 1 5', false, ['f8', 'c5'])}</div><h2>Scacchiera</h2><div class="sws">${Object.entries(BOARDS).map(([k, [n, a, b]]) => `<button data-set="board:${k}" aria-pressed="${s.board === k}"><i style="background:conic-gradient(${b} 25%,${a} 0 50%,${b} 0 75%,${a} 0)"></i>${n}</button>`).join('')}</div>
  <h2>Pezzi</h2><div class="sws pz">${Object.entries(PIECES).map(([k, n]) => `<button data-set="pieces:${k}" aria-pressed="${s.pieces === k}"><i data-pz="${k}"></i>${n}</button>`).join('')}</div>
  <h2>Applicazione</h2><div class="sws app">${Object.entries(APPS).map(([k, n]) => `<button data-set="app:${k}" aria-pressed="${s.app === k}"><i class="ap-${k}"></i>${n}</button>`).join('')}</div><h3>Colore d'accento</h3><div class="sws ac">${Object.entries(ACC).map(([k, [n, a]]) => `<button data-set="accent:${k}" aria-pressed="${s.accent === k}"><i style="background:${a}"></i>${n}</button>`).join('')}</div>
  <h2>Suoni</h2>${seg('sound', [['legno', 'Legno'], ['digitale', 'Digitale'], ['morbido', 'Morbido'], ['no', 'Muto']], s.sound)}<label class="rng">Volume <output>${Math.round(s.volume * 100)}%</output><input type="range" id="vol" min="0" max="100" value="${s.volume * 100}"></label>
  <h2>Gioco</h2><h3>Notazione</h3>${seg('notation', [['it', 'RDTAC'], ['en', 'KQRBN'], ['fig', '♔♕♖♗♘']], s.notation)}<h3>Coordinate</h3>${seg('coords', [['in', 'Visibili'], ['no', 'Nascoste']], s.coords)}<h3>Velocità dei pezzi</h3>${seg('anim', [[0, 'Subito'], [120, 'Rapida'], [200, 'Normale'], [400, 'Lenta']], s.anim)}<h3>Profondità dell'analisi</h3>${seg('depth', [['rapida', 'Rapida'], ['normale', 'Normale'], ['profonda', 'Profonda']], s.depth)}
  <div class="sww">${row('legal', 'Mostra le mosse possibili')}${row('last', "Evidenzia l'ultima mossa")}${row('premove', 'Premosse', 'Prepara la risposta mentre la CPU pensa')}${row('autoq', 'Promuovi sempre a donna')}${row('confirm', 'Conferma ogni mossa', 'Solo nelle partite senza tempo')}${row('evalbar', 'Barra di valutazione', 'In modalità Assistita')}${row('domande', 'Domande prima di muovere', 'Quale pezzo è in pericolo? In Assistita e Su misura')}${row('auto', 'Rivedi le partite da sola', 'Quando non stai giocando, per trovare gli errori che ripeti')}${haVoce() ? row('voce', 'Leggi a voce le spiegazioni', 'In modalità Assistita e nell\'analisi') : ''}${row('arrows', "Frecce del motore nell'analisi")}</div></div>`;
  $$('[data-pz]', root).forEach(async e => { const p = await pieceSet(e.dataset.pz); e.style.backgroundImage = `${p.wN},${p.bQ}`; });
  const redraw = () => { const y = $('#v').scrollTop; render(); $('#v').scrollTop = y; };
  root.onclick = e => { const b = e.target.closest('[data-set]'); if (!b) return; const [k, v] = b.dataset.set.split(':'); setting(k, v); applyLook(); $$(`[data-set^="${k}:"]`, root).forEach(x => x.setAttribute('aria-pressed', x === b)); };
  onSeg(root, (k, v) => { setting(k, k === 'anim' ? +v : v); applyLook(); if (k === 'sound') setTimeout(() => sound('cattura'), 30); }); root.addEventListener('input', e => { if (e.target.id === 'vol') { $('.rng output', root).textContent = e.target.value + '%'; setting('volume', e.target.value / 100); } if (e.target.dataset.k) { setting(e.target.dataset.k, e.target.checked); if (e.target.dataset.k === 'voce' && e.target.checked) leggi('Ti leggo le spiegazioni.'); } }); root.addEventListener('change', e => { if (e.target.id === 'vol') sound('mossa'); });
}
const T = (x, f) => p => { const o = f.find(z => z.id === p); return o ? o.name : x; };
routes({
  casa: { title: 'Arrocco', view: home }, gioca: { title: 'Nuova partita', view: setupView, nav: 'casa', up: 'casa' }, partita: { title: 'Partita', view: gameView, focus: 1, nav: 'casa', up: 'casa' },
  amico: { title: 'Gioca con un amico', view: amicoView, nav: 'casa', up: 'casa' }, stanza: { title: 'Partita con un amico', view: stanzaView, focus: 1, nav: 'casa', up: 'casa' },
  allenamento: { title: 'Allenamento di oggi', view: allenamentoView, focus: 1, nav: 'casa', up: 'casa' }, progressi: { title: 'I tuoi progressi', view: progressiView, nav: 'profilo', up: 'profilo' },
  palestra: { title: 'Palestra', view: palestraView, nav: 'casa', up: 'casa' }, nina: { title: 'Insegna a Nina', view: ninaView, focus: 1, nav: 'casa', up: 'palestra' }, specchio: { title: 'Contro te stesso', view: specchioView, nav: 'casa', up: 'palestra' }, storia: { title: 'La tua storia', view: storiaView, nav: 'profilo', up: 'profilo' },
  problemi: { title: 'Problemi', view: puzzleHub }, problema: { title: p => p.startsWith('tema-') ? TH[p.slice(5)] || 'Problemi' : p.startsWith('giorno') ? 'Problema del giorno' : p === 'errori' ? 'I tuoi errori' : p.startsWith('sosta-') ? 'Sosta' : 'Problemi', view: puzzleView, focus: 1, nav: 'problemi', up: 'problemi' }, corsa: { title: 'Corsa', view: rushView, focus: 1, nav: 'problemi', up: 'problemi' }, calendario: { title: 'Problema del giorno', view: calendarView, nav: 'problemi', up: 'problemi' },
  impara: { title: 'Impara', view: learnHub }, lezione: { title: T('Lezione', ALL), view: lessonView, focus: 1, nav: 'impara', up: 'impara' }, finale: { title: 'Finale', view: drillView, focus: 1, nav: 'impara', up: 'impara' }, apertura: { title: 'Apertura', view: openingView, nav: 'impara', up: 'impara' }, studia: { title: 'Studia la linea', view: (r, p) => lineView(r, p, true), focus: 1, nav: 'impara', up: 'impara' }, ripeti: { title: 'A memoria', view: (r, p) => lineView(r, p, false), focus: 1, nav: 'impara', up: 'impara' }, trappola: { title: T('Trappola', []), view: trapView, focus: 1, nav: 'impara', up: 'impara' }, coordinate: { title: 'Coordinate', view: coordView, focus: 1, nav: 'impara', up: 'impara' },
  analisi: { title: 'Analisi', view: (r, p) => { document.body.classList.toggle('focus', !!p); document.body.classList.toggle('sub', !!p); return p ? analysisView(r, p) : analysisHub(r); }, up: 'analisi' }, posizione: { title: 'Crea posizione', view: editorView, focus: 1, nav: 'analisi', up: 'analisi' },
  profilo: { title: 'Profilo', view: profile }, volto: { title: 'Il tuo volto', view: voltoView, nav: 'profilo', up: 'profilo' }, aspetto: { title: 'Aspetto', view: look, nav: 'profilo', up: 'profilo' },
});
$('#nav').innerHTML = [['casa', 'Home'], ['problemi', 'Problemi'], ['impara', 'Impara'], ['analisi', 'Analisi'], ['profilo', 'Profilo']].map(([k, t]) => `<a href="#${k}" data-nav="${k}">${ic(k)}<span>${t}</span></a>`).join('');
$('#bk').onclick = back;
// App Android: tasto Indietro, colori delle barre di sistema, appunti
window.arroccoIndietro = () => { const d = $$('.dlg').at(-1); if (d) { d.end?.(undefined); return true; } if (document.body.dataset.view === 'casa') return false; if (['problemi', 'impara', 'profilo'].includes(document.body.dataset.view) || location.hash === '#analisi') go('casa'); else back(); return true; };
if (window.ArroccoApp) try { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async t => window.ArroccoApp.copia(t) } }); } catch { }
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => bars());
$('#lk').onclick = () => go('aspetto'); $('#bk').innerHTML = ic('indietro'); $('#lk').innerHTML = ic('aspetto');
recupera(); fotografa(); applyLook(); pezziPercorso(); render(); avviaAggiornamenti(); avviaConta(); const rivedi = () => setTimeout(() => analisiAutomatica(() => { if (['casa', 'progressi', 'profilo'].includes(document.body.dataset.view) && !document.querySelector('.dlg')) { const y = $('#v').scrollTop; render(); $('#v').scrollTop = y; } }), 1500); addEventListener('hashchange', rivedi); rivedi(); riprendi(); boot().catch(() => { });
avvia(() => { applyLook(); if (['casa', 'problemi', 'impara', 'analisi', 'profilo', 'aspetto'].includes(document.body.dataset.view) && !document.querySelector('.dlg') && !document.body.classList.contains('focus')) { const y = $('#v').scrollTop; render(); $('#v').scrollTop = y; } });
connect(() => { applyLook(); if (['casa', 'problemi', 'impara', 'profilo'].includes(document.body.dataset.view)) render(); });
