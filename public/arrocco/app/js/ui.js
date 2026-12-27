// Pezzi di interfaccia condivisi: icone, finestre, avvisi, barre.
import { volto, BASE } from './volti.js';
import { h, $, esc, san, fmtEval, winPct, VAL, material, fmtClock } from './util.js';
import { set } from './state.js';
const P = {
  casa: 'M4 11.5 12 5l8 6.500V20h-5.500v-5h-5v5H4z', problemi: 'M9 5a2.200 2.200 0 0 1 4.400 0c0 .700-.200 1-.200 1.500H18v5c-.600 0-.900-.200-1.500-.200a2.200 2.200 0 0 0 0 4.400c.600 0 .900-.200 1.500-.200V20H5V6.500h4.200C9.200 6 9 5.700 9 5z', impara: 'M12 6.500C10 5 7 4.500 4 5v13c3-.500 6 0 8 1.500 2-1.500 5-2 8-1.500V5c-3-.500-6 0-8 1.500zm0 0v13',
  analisi: 'M4 19h16M6 15l4-5 3.500 3L19 6M15 6h4v4', profilo: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.500 20c.500-4 3.500-6 7.500-6s7 2 7.500 6', indietro: 'M14.500 5 8 12l6.500 7', avanti: 'M9.500 5 16 12l-6.500 7', inizio: 'M6 5v14M17 5l-7 7 7 7', fine: 'M18 5v14M7 5l7 7-7 7',
  occhio: 'M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', opzioni: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 4.500v5M8 14.500v5', gira: 'M7 4v13m0 0-3-3m3 3 3-3M17 20V7m0 0-3 3m3-3 3 3', idea: 'M9.500 17h5M10 20h4M12 3.500a6 6 0 0 0-3.500 10.800V17h7v-2.700A6 6 0 0 0 12 3.500z', annulla: 'M8 5 4 9l4 4M4 9h9.500a5 5 0 0 1 0 10H8', resa: 'M6 21V4h11l-2.500 4L17 12H6', patta: 'M5 9h14M5 15h14', altro: 'M5 12h.01M12 12h.01M19 12h.01',
  gioca: 'M8 5.500v13l10.500-6.500z', ok: 'M5 12.500 10 17.500 19 7', no: 'M6 6l12 12M18 6 6 18', stella: 'M12 4l2.500 5.200 5.500.800-4 4 1 5.700-5-2.700-5 2.700 1-5.700-4-4 5.500-.800z', tempo: 'M12 7.500V13l3.500 2M12 21a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17zM9.500 2h5', cerca: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16.200 16.200 20.500 20.500', fuoco: 'M12 3c1 4 5.500 5.500 5.500 11a5.500 5.500 0 0 1-11 0c0-2 1-3.500 2-4.500.300 1.500 1 2 1.800 2.500C10 9 10.500 6 12 3z',
  aspetto: 'M12 4a8 8 0 1 0 0 16c1.500 0 2-1 1.500-2-.700-1.500.300-3 2-3H18a2 2 0 0 0 2-2.200C19.600 8 16 4 12 4zM8 11h.01M11 8h.01M15.500 9h.01', cestino: 'M5 7h14M10 7V4.500h4V7M7 7l1 13h8l1-13', copia: 'M9 9h10v11H9zM5 15V4h10', voce: 'M4 10v4h4l5 4V6L8 10zM16.500 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11', grafico: 'M5 19V11M12 19V5M19 19v-6', dadi: 'M5 5h14v14H5zM9 9h.01M15 9h.01M12 12h.01M9 15h.01M15 15h.01', corsa: 'M13 3 5 13.500h6L10 21l8.500-11H12z', errori: 'M12 8v5M12 16.500h.01M12 3.500 21 20H3z', giorno: 'M5 6h14v14H5zM5 10h14M9 3.500V7M15 3.500V7', finali: 'M9 20h6M12 20v-7M9.500 13h5M12 13c-3-1-4-3-4-5l4 1.500L16 8c0 2-1 4-4 5zM12 6V3M10.500 4.500h3', posizione: 'M4 4h16v16H4zM4 12h16M12 4v16',
};
export const ic = (k, c = '') => `<svg viewBox="0 0 24 24" class="ic ${c}" aria-hidden="true"><path d="${P[k] || ''}"/></svg>`;
export const md = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

export function toast(t) { const e = h(`<div class="toast" role="status">${esc(t)}</div>`); document.body.append(e); setTimeout(() => e.remove(), 2600); }
/** Finestra: body HTML, btns [[testo, valore, classe]]. Ritorna il valore scelto. */
export function dialog(title, body, btns = [['Chiudi', null]], cls = '') {
  return new Promise(ok => {
    const el = h(`<div class="dlg ${cls}"><div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">${title ? `<h2>${esc(title)}</h2>` : ''}<div class="db">${body}</div><div class="btns">${btns.map(([t, , c], i) => `<button class="btn ${c || ''}" data-i="${i}">${t}</button>`).join('')}</div></div></div>`);
    const end = v => { el.remove(); removeEventListener('keydown', key); ok(v); }, key = e => { if (e.key === 'Escape') end(undefined); };
    el.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) return end(btns[b.dataset.i][1]); const v = e.target.closest('[data-v]'); if (v) return end(v.dataset.v); if (e.target === el) end(undefined); });
    addEventListener('keydown', key); document.body.append(el); el.end = end; $('.btn', el)?.focus({ preventScroll: true });
  });
}
export const seg = (id, opts, val) => `<div class="seg" role="radiogroup" data-seg="${id}">${opts.map(([v, t]) => `<button role="radio" aria-checked="${v == val}" data-val="${v}">${t}</button>`).join('')}</div>`;
export function onSeg(root, f) { root.addEventListener('click', e => { const b = e.target.closest('[data-seg] [data-val]'); if (!b) return; const s = b.closest('[data-seg]'); s.querySelectorAll('[data-val]').forEach(x => x.setAttribute('aria-checked', x === b)); f(s.dataset.seg, b.dataset.val); }); }

export function evalBar() {
  const el = h(`<div class="evb" aria-label="Valutazione"><i></i><span>0.0</span></div>`);
  return { el, set(e, flip) { const w = winPct(e); $('i', el).style.width = (flip ? 100 - w : w) + '%'; el.classList.toggle('fl', !!flip); $('span', el).textContent = fmtEval(e); el.classList.toggle('neg', (flip ? 100 - w : w) < 50); } };
}
const SYM = { p: 'P', n: 'N', b: 'B', r: 'R', q: 'Q' };
export function captured(c, col) {
  const { n, diff } = material(c), op = col === 'w' ? 'b' : 'w', full = { p: 8, n: 2, b: 2, r: 2, q: 1 }; let s = '';
  for (const t of ['q', 'r', 'b', 'n', 'p']) { const k = Math.max(0, full[t] - (n[op][t] || 0)); if (k) s += `<span>${`<i class="pc ${op + SYM[t]}"></i>`.repeat(k)}</span>`; }
  const d = col === 'w' ? diff : -diff; return s + (d > 0 ? `<em>+${d}</em>` : '');
}
export const pbar = (av, name, sub, id) => `<div class="pbar" id="${id}"><div class="pav">${av}</div><div class="pn"><b>${esc(name)}</b> <small>${sub}</small><div class="cap"></div></div><div class="clk" hidden></div></div>`;
export const myAv = () => volto(set().av || BASE);
export const myName = () => set().name || 'Tu';
/** Striscia di mosse orizzontale. */
export function strip(moves, cur, first = 1, blackFirst = false) {
  let s = ''; moves.forEach((m, i) => { const k = i + (blackFirst ? 1 : 0); if (k % 2 === 0 || !i) s += `<span>${first + Math.floor(k / 2)}.${k % 2 ? '..' : ''}</span>`; s += `<button data-ply="${i + 1}" class="${i + 1 === cur ? 'on' : ''}">${san(m)}</button>`; });
  return s || '<span>Nessuna mossa</span>';
}
export function keepSeen(box) { const o = $('.on', box); if (o) box.scrollTo({ left: o.offsetLeft - box.clientWidth / 2, top: o.offsetTop - box.clientHeight / 2 }); }
export function spark(v, w = 280, hgt = 64) {
  if (v.length < 2) v = [v[0] || 800, v[0] || 800]; const a = Math.min(...v) - 10, b = Math.max(...v) + 10, X = i => i / (v.length - 1) * (w - 8) + 4, Y = x => hgt - 6 - (x - a) / (b - a) * (hgt - 12);
  const d = v.map((x, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(x).toFixed(1)).join('');
  return `<svg class="spark" viewBox="0 0 ${w} ${hgt}" preserveAspectRatio="none" aria-hidden="true"><path class="a" d="${d}L${w - 4} ${hgt}L4 ${hgt}Z"/><path class="l" d="${d}"/></svg>`;
}
export { fmtClock };

/** Spiega le mosse programmate le prime volte, e dice quando non si possono più giocare. */
export function avvisaCoda(n, ko) {
  if (ko) return toast('Mossa programmata annullata'); if (n !== 1) return; let k = 0; try { k = +localStorage.getItem('arrocco-coda') || 0; localStorage.setItem('arrocco-coda', k + 1); } catch { }
  if (k < 2) toast('Mossa programmata. Per annullarla tocca una casa vuota');
}
