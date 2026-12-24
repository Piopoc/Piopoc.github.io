// I volti: avversari e profilo sono composti con gli stessi pezzi, colorati al momento.
import { CORPO, PARTI } from './volti-dati.js';

export const COL = {
  pelle: ['#ffdbb4', '#edb98a', '#d08b5b', '#ae5d29', '#7a4526', '#4f2f20'],
  capelli: ['#0f0c12', '#4a2c1d', '#8a4b22', '#c8502a', '#e0ab4e', '#b9b6bd', '#7d55c7', '#2f8fa5', '#e0568f'],
  maglia: ['#ff705b', '#ffc247', '#2fa58e', '#4a86d8', '#7d55c7', '#e0568f', '#f4efe6', '#2b2738'],
  sfondo: ['#ffd9cf', '#ffe9b8', '#cdeee6', '#cfe5f2', '#e2d6f7', '#fbd3e3', '#d5d7de', '#3a1d47'],
};
const CORONA = '<g transform="translate(268 -2) rotate(4)"><path d="M12 136 2 34l54 42L92 8l40 66 52-44-6 106c-50 14-116 14-166 0Z" fill="#ffc247" stroke="#000" stroke-width="11" stroke-linejoin="round"/><path d="M14 110c50 13 114 13 164 0" fill="none" stroke="#000" stroke-width="8"/><circle cx="93" cy="84" r="11" fill="#ff705b" stroke="#000" stroke-width="6"/></g>';
const CUFFIE = '<path d="M243 330C196 96 470 14 508 196" fill="none" stroke="#000" stroke-width="40" stroke-linecap="round"/><path d="M243 330C196 96 470 14 508 196" fill="none" stroke="#ff705b" stroke-width="20" stroke-linecap="round"/><rect x="206" y="284" width="74" height="122" rx="35" fill="#ff705b" stroke="#000" stroke-width="11" transform="rotate(-6 243 345)"/>';
const EXTRA = { corona: CORONA, cuffie: CUFFIE };
export const SCELTE = { testa: Object.keys(PARTI.head), viso: Object.keys(PARTI.face), barba: ['', ...Object.keys(PARTI.facialHair)], extra: ['', ...Object.keys(PARTI.accessories), 'cuffie', 'corona'], ...Object.fromEntries(Object.entries(COL).map(([k, v]) => [k, v.map((_, i) => i)])) };
export const ORD = ['testa', 'viso', 'barba', 'extra', 'pelle', 'capelli', 'maglia', 'sfondo'];
export const BASE = 'short4,smile,,,1,2,0,1';

/** Dal codice alle scelte. Accetta solo valori conosciuti: il codice può arrivare da un'altra persona. */
export function leggiVolto(s) {
  const p = typeof s === 'string' && s.length < 90 ? s.split(',') : [], b = BASE.split(','), o = {};
  ORD.forEach((k, i) => { const v = i < 4 ? p[i] : +p[i]; o[k] = p.length === ORD.length && SCELTE[k].includes(v) ? v : i < 4 ? b[i] : +b[i]; }); return o;
}
export const scriviVolto = o => ORD.map(k => o[k]).join(',');

const memo = new Map();
/** Immagine già pronta: il browser la disegna una volta e la riusa. */
export function volto(s) {
  const o = typeof s === 'string' ? leggiVolto(s) : s, k = scriviVolto(o); let u = memo.get(k);
  if (!u) {
    const hc = COL.capelli[o.capelli], tinta = t => t.includes('@H') || !o.capelli || ['noHair1', 'bear'].includes(o.testa) ? t : t.replace(/fill="#000"/g, `fill="${scuro(hc)}"`), testa = tinta(PARTI.head[o.testa]), barba = o.barba ? tinta(PARTI.facialHair[o.barba]) : '';
    const x = `${CORPO}<g transform="translate(156 62)">${testa}</g><g transform="translate(315 248)">${PARTI.face[o.viso]}</g><g transform="translate(279 400)">${barba}</g>${EXTRA[o.extra] || (o.extra ? `<g transform="translate(203 303)">${PARTI.accessories[o.extra]}</g>` : '')}`.replace(/@S/g, COL.pelle[o.pelle]).replace(/@C/g, COL.maglia[o.maglia]).replace(/@H/g, hc);
    u = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 704 704" fill="none"><path fill="${COL.sfondo[o.sfondo]}" d="M0 0h704v704H0z"/>${x}</svg>`);
    if (memo.size > 90) memo.delete(memo.keys().next().value); memo.set(k, u);
  }
  return `<img class="av" alt="" draggable="false" decoding="async" src="${u}">`;
}
// Nei tagli disegnati in nero anche il contorno è dello stesso colore: una tinta più scura lo tiene leggibile.
const scuro = h => '#' + [1, 3, 5].map(i => Math.round(parseInt(h.slice(i, i + 2), 16) * .62).toString(16).padStart(2, '0')).join('');
