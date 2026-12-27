// Il percorso: sei gradi, dal pedone al re, su una scacchiera vista di sbieco. Ogni grado avanza a modo suo.
import { $, $$, esc, sleep, plural } from './util.js';
import { S, save } from './state.js';
import { UNITS, ALL } from './lessons.js';
import { pieceSet } from './board.js';
import { ic, dialog } from './ui.js';
import { sound } from './sound.js';
import { go } from './router.js';

export const GRADI = [['P', 'Pedone', [0]], ['N', 'Cavallo', [1]], ['B', 'Alfiere', [2]], ['R', 'Torre', [3, 4]], ['Q', 'Donna', [5, 6]], ['K', 'Re', [7]]].map(([p, nome, u]) => ({ p, nome, u: u.map(i => UNITS[i]) }));
/** Temi delle soste, scelti tra quelli delle lezioni appena fatte, e difficoltà massima. */
const TEMI = { u1: [700, ['hangingPiece'], ['promotion'], ['mateIn1'], ['mateIn1', 'hangingPiece']], u2: [950, ['hangingPiece'], ['mateIn1'], ['mateIn1', 'mateIn2']], u3: [1200, ['fork', 'pin', 'skewer'], ['discoveredAttack', 'backRankMate', 'mateIn2']], u4: [1200, ['pawnEndgame'], ['pawnEndgame', 'advancedPawn']], u5: [1400, ['trappedPiece', 'defensiveMove'], ['kingsideAttack', 'exposedKing']], u6: [1600, ['deflection', 'attraction'], ['intermezzo', 'sacrifice', 'mateIn3']], u7: [1600, ['rookEndgame'], ['queenEndgame', 'bishopEndgame']], u8: [1900, ['quietMove', 'zugzwang'], ['defensiveMove', 'sacrifice']] };
export const SOSTA = 3;
const fatta = l => !!S.lessons[l.id]?.done;
/** Passi sulla scacchiera di sbieco, in mezze case: [a destra, in su]. */
const PASSI = { P: [[1, 1], [1, 1], [-1, 1], [-1, 1], [-1, 1], [-1, 1], [1, 1], [1, 1]], N: [[1, 3], [-3, 1], [1, 3], [3, 1], [-1, 3], [-1, 3]], B: [[0, 2], [2, 0], [2, 0], [0, 2], [-2, 0], [-2, 0]], R: [[2, 2], [-2, 2], [-2, 2], [2, 2]], Q: [[2, 2], [0, 2], [-2, 0], [-2, 2], [0, 2], [2, 2]], K: [[1, 1], [0, 2], [-1, 1], [-1, 1], [0, 2], [1, 1]] };
const NODI = GRADI.map(g => {
  const N = []; for (const u of g.u) { let k = 0; u.les.forEach((l, i) => { N.push({ t: 'l', l, u }); const n = i + 1, r = u.les.length - n; if (r === 0 || n % 3 === 0 && r > 1) { const [max, ...T] = TEMI[u.id]; N.push({ t: 's', id: `${u.id}-${k}`, u, max, temi: T[Math.min(k, T.length - 1)] }); k++; } }); }
  N.push({ t: 'c' }); let x = g.p === 'B' ? -2 : 0, y = 0; const P = PASSI[g.p]; N.forEach((n, i) => { n.x = x; n.y = y; const [a, b] = P[i % P.length]; x += a; y += b; }); return N;
});
export const sosta = id => NODI.flat().find(n => n.id === id);
export const stelle = id => Math.min(SOSTA, S.eg['so-' + id] || 0);
/** Grado e casa in cui si trova il pezzo. */
export function posto(nx) { if (!nx) return { g: GRADI.length - 1, n: NODI.at(-1).length - 1, tutto: true }; const g = GRADI.findIndex(x => x.u.includes(nx.unit)); return { g, n: NODI[g].findIndex(n => n.l?.id === nx.id) }; }
export const grado = nx => GRADI[posto(nx).g];

let messo; /** I pezzi del percorso sono sempre gli stessi, qualunque set si usi in partita. */
export const pezziPercorso = () => messo ||= pieceSet('avorio').then(o => { const st = document.createElement('style'); st.textContent = Object.entries(o).filter(([k]) => k[0] === 'w').map(([k, u]) => `.av-${k[1]}{background-image:${u}}`).join(''); document.head.append(st); if (!o.wP) messo = null; });
const K = 'arrocco-passo', leggi = () => { try { return JSON.parse(localStorage.getItem(K)); } catch { return null; } }, scrivi = p => { try { localStorage.setItem(K, JSON.stringify(p)); } catch { } };
const fermo = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const PEZ = { torre: 'R', alfiere: 'B', donna: 'Q', re: 'K', cavallo: 'N', pedone: 'P' }, ICO = { u1: 'impara', u2: 'idea', u3: 'fuoco', u4: 'finali', u5: 'posizione', u6: 'fuoco', u7: 'finali', u8: 'analisi' };

/** Disegna il percorso in box. nx: prossima lezione. */
export function percorso(box, nx) {
  pezziPercorso(); const qui = posto(nx), prima = leggi(); let gi = qui.g, sel, vivo = true; const Z = [];
  const completo = g => GRADI[g].u.every(u => u.les.every(fatta));
  box.innerHTML = `<div class="gradi" role="group" aria-label="Gradi">${GRADI.map((g, i) => `<button data-gr="${i}" class="${completo(i) ? 'ok' : ''}"><i class="pzb av-${g.p}"></i><small>${g.nome}</small></button>`).join('')}</div><p class="gtx" id="gtx"></p><div class="iso" id="iso"></div><div class="tappa" id="tappa" aria-live="polite"></div>`;
  const iso = $('#iso', box), px = (n, H) => [`calc(50% + ${n.x} * var(--u))`, `calc(${H - n.y} * var(--h))`];

  function disegna(g, dove) {
    gi = g; const N = NODI[g], G = GRADI[g], top = N.at(-1).y + 3, H = top, set = new Set(N.map(n => n.x + ',' + n.y)); $$('[data-gr]', box).forEach(b => b.setAttribute('aria-pressed', +b.dataset.gr === g));
    const k = G.u.flatMap(u => u.les), f = k.filter(fatta).length; $('#gtx', box).innerHTML = `<b>${G.nome}</b> ${G.u.map(u => u.name).join(' e ')}, ${f} su ${k.length}`;
    let q = ''; for (let y = -3; y <= top + 2; y++) for (let x = -5; x <= 5; x++) if ((x - N[0].x + y) % 2 === 0) { const a = (y + 40) % 2; q += `<path class="${a ? 'a' : 'b'}" d="M${x * 50} ${(H - y) * 31 - 31}l50 31l-50 31l-50-31z"/>`; }
    // Pezzi bianchi ai lati, solo dove non coprono una tappa.
    const D = []; for (let y = N[0].y + 1; y < top - 2 && D.length < 7; y++) for (const x of (D.length % 2 ? [2, -2, 1, -1, 0] : [-2, 2, -1, 1, 0])) { if ((x - N[0].x + y) % 2 !== 0) continue; if ([[0, 0], [0, 2], [0, 1], [1, 1], [-1, 1], [0, 3]].some(([a, b]) => set.has((x + a) + ',' + (y + b))) || D.some(d => Math.abs(d.y - y) < 4)) continue; D.push({ x, y, p: 'RBNQK'.replace(G.p, '')[(D.length * 3 + g) % (g ? 4 : 5)] }); break; }
    const cur = N[dove];
    iso.style.setProperty('--r', H + 1.4); iso.innerHTML = `<svg class="terra" viewBox="-250 0 500 ${(H + 1.4) * 31}" preserveAspectRatio="xMidYMin slice" aria-hidden="true">${q}</svg>${[...N.map((n, i) => ({ y: n.y, h: tappa(n, i, i === dove && g === qui.g, H) })), ...D.map(d => { const [l, t] = px(d, H); return { y: d.y - .1, h: `<i class="orn pzb av-${d.p}" style="left:${l};top:${t}"></i>` }; })].sort((a, b) => b.y - a.y).map(x => x.h).join('')}${g === qui.g ? `<i class="mio" id="mio"><i class="pzb av-${G.p}"></i></i>` : ''}`;
    if (cur) metti(cur, H); scegli(g === qui.g ? dove : Math.max(0, N.findIndex(n => n.t === 'l' && !fatta(n.l))));
  }
  function tappa(n, i, on, H) {
    const [l, t] = px(n, H), st = n.t === 's' ? stelle(n.id) : 0, ok = n.t === 'l' ? fatta(n.l) : n.t === 's' ? st >= SOSTA : completo(gi), nome = n.t === 'l' ? n.l.name : n.t === 's' ? 'Sosta con problemi' : gi < 5 ? 'Promozione' : 'Traguardo';
    const segno = n.t === 'c' ? `<i class="pzb av-${GRADI[Math.min(5, gi + 1)].p}"></i>` : n.t === 'l' && !ok && PEZ[n.l.id] ? `<i class="pzb pic av-${PEZ[n.l.id]}"></i>` : ic(n.t === 's' ? 'stella' : ok ? 'ok' : ICO[n.u.id]);
    const forma = n.t === 's' ? '<ellipse class="lato" cx="50" cy="41" rx="34" ry="23"/><ellipse class="su" cx="50" cy="33" rx="34" ry="23"/>' : '<path class="lato" d="M13 31L50 7L87 31V39L50 63L13 39Z"/><path class="su" d="M50 7L87 31L50 55L13 31Z"/>';
    return `<button class="tp-${n.t} ${ok ? 'ok' : ''} ${on ? 'on' : ''}" data-n="${i}" style="left:${l};top:${t}" aria-label="${esc(nome)}${ok ? ', completata' : on ? ', sei qui' : ''}"><svg viewBox="0 0 100 70" aria-hidden="true">${forma}</svg><span>${segno}</span></button>`;
  }
  const metti = (n, H) => { const io = $('#mio', iso); if (!io) return; [io.style.left, io.style.top] = px(n, H); };
  function scegli(i) {
    sel = i; const n = NODI[gi][i], T = $('#tappa', box); if (!n) return; $$('[data-n]', iso).forEach(b => b.toggleAttribute('aria-current', +b.dataset.n === i));
    if (n.t === 'l') { const s = S.lessons[n.l.id], ok = fatta(n.l); T.innerHTML = `<div><b>${esc(n.l.name)}</b><small>${esc(n.l.sub)}</small></div><button class="btn pri" data-l="${n.l.id}">${ok ? 'Ripassa' : s?.step ? 'Riprendi' : 'Inizia'}</button>`; }
    else if (n.t === 's') { const k = stelle(n.id); T.innerHTML = `<div><b>Sosta: ${SOSTA} problemi</b><small>${k >= SOSTA ? 'Stella conquistata. Puoi rifarla quando vuoi.' : `Facoltativa, sul tema appena studiato.${k ? ` Ne hai risolti ${k}.` : ''}`}</small></div><button class="btn pri" data-so="${n.id}">${k >= SOSTA ? 'Rifai' : k ? 'Riprendi' : 'Inizia'}</button>`; }
    else { const m = GRADI[gi].u.flatMap(u => u.les).filter(l => !fatta(l)).length; T.innerHTML = `<div><b>${gi < 5 ? `Qui diventi ${GRADI[gi + 1].nome.toLowerCase()}` : 'La fine del percorso'}</b><small>${m ? `${m === 1 ? 'Manca' : 'Mancano'} ${plural(m, 'lezione', 'lezioni')}.` : gi < 5 ? 'Grado completato.' : 'Hai finito tutto: complimenti.'}</small></div>${!m && gi < 5 ? `<button class="btn" data-gr="${gi + 1}">Avanti</button>` : ''}`; }
  }
  /** Fa camminare il pezzo di tappa in tappa. */
  async function cammina(g, da, a) {
    const N = NODI[g], H = N.at(-1).y + 3, io = $('#mio', iso); if (!io) return; const inizio = Math.max(da, a - 5); metti(N[inizio], H); mostra('auto'); await sleep(350);
    for (let i = inizio + 1; i <= a && vivo; i++) { const q0 = io.getBoundingClientRect(); metti(N[i], H); const q1 = io.getBoundingClientRect(), dx = q0.left - q1.left, dy = q0.top - q1.top, su = g === 1 ? 46 : 20; mostra('smooth'); sound('mossa'); await io.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: `translate(${dx / 2}px,${dy / 2 - su}px)`, easing: 'ease-in' }, { transform: 'none' }], { duration: 380, easing: 'ease-out' }).finished.catch(() => { }); }
  }
  const mostra = b => { const v = $('#v'), io = $('#mio', iso); if (!io) return; const r = io.getBoundingClientRect(), q = v.getBoundingClientRect(), T = $('#tappa', box).offsetHeight; if (b === 'auto' || r.top < q.top + 70 || r.bottom > q.bottom - T - 30) v.scrollTo({ top: Math.max(0, v.scrollTop + r.top - q.top - q.height * .5), behavior: b }); };
  const promozione = g => dialog(g < 6 ? 'Promozione!' : 'Percorso completato!', `<div class="promoz"><i class="pzb av-${GRADI[g - 1].p}"></i><i class="pzb av-${GRADI[Math.min(5, g)].p}"></i></div><p class="ctr">${g < 6 ? `Hai completato il grado ${GRADI[g - 1].nome}. Ora sei <b>${GRADI[g].nome}</b>.` : 'Dal pedone al re, tutte le lezioni. Un pedone vero non potrebbe farlo.'}</p>`, [['Avanti', 'x', 'pri']]);

  async function via() {
    const salta = !prima || fermo() || prima.g > qui.g || prima.g === qui.g && prima.n >= qui.n, fine = prima && prima.g < qui.g && completo(prima.g), arrivo = prima && qui.tutto && !prima.tutto; scrivi(qui);
    if (fine && !salta) { const g0 = qui.g; qui.g = prima.g; const u = NODI[prima.g].length - 1; disegna(prima.g, u); await cammina(prima.g, prima.n, u); qui.g = g0; if (!vivo) return; sound('vittoria'); await promozione(prima.g + 1); if (!vivo) return; disegna(qui.g, qui.n); mostra('auto'); return; }
    disegna(qui.g, qui.n); if (!salta && prima.g === qui.g) await cammina(qui.g, prima.n, qui.n); else mostra('auto');
    if (vivo && (fine || arrivo)) { sound('vittoria'); await promozione(arrivo ? 6 : prima.g + 1); }
  }
  requestAnimationFrame(() => { if (box.isConnected) via().catch(e => { console.error('percorso', e); }); });
  return { click(e) { const g = e.target.closest('[data-gr]'); if (g) { disegna(+g.dataset.gr, +g.dataset.gr === qui.g ? qui.n : -1); return true; } const n = e.target.closest('[data-n]'); if (n) { scegli(+n.dataset.n); return true; } const s = e.target.closest('[data-so]'); if (s) { go('problema', 'sosta-' + s.dataset.so); return true; } return false; }, fine() { vivo = false; } };
}
