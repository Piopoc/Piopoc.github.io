// I volti: avversari e profilo sono composti con gli stessi pezzi, colorati al momento.
import { CORPO, PARTI } from './volti-dati.js';

export const COL = {
  pelle: ['#ffd9c2', '#eeb48f', '#d8976a', '#b1704a', '#875037', '#5d3a2a'],
  capelli: ['#2b2438', '#5c3b30', '#94562f', '#d1583a', '#ecb552', '#dfe1ef', '#e56a92', '#7d5fd0', '#35a3a8'],
  maglia: ['#ff705b', '#f6b73c', '#35ab8e', '#4b84ea', '#7a5bd0', '#ea5f90', '#f7f1ea', '#38314a'],
  sfondo: ['#ffd9cf', '#ffe9b8', '#cdeee6', '#cfe5f2', '#e2d6f7', '#fbd3e3', '#d5d7de', '#4a2a5a'],
};
const EXTRA = {
  cuffie: '<path d="M17.500 28C16 4 48 4 46.500 28" fill="none" stroke="#38314a" stroke-width="3.200" stroke-linecap="round"/><rect x="13.600" y="23.500" width="7" height="12" rx="3.500" fill="#ff705b"/><rect x="43.400" y="23.500" width="7" height="12" rx="3.500" fill="#ff705b"/><path d="M17.100 23.500a3.500 3.500 0 0 1 3.500 3.500v5a3.500 3.500 0 0 1-3.500 3.500zM43.400 27a3.500 3.500 0 0 1 3.500-3.500v12a3.500 3.500 0 0 1-3.500-3.500z" fill="#000" opacity=".14"/>',
  corona: '<path d="M21.500 14.500 19.500 4l6.300 4.300L32 1.500l6.200 6.800L44.500 4l-2 10.500c-6 2-15 2-21 0Z" fill="#ffc53d"/><path d="M21.500 14.500 21 11.700c6 2 16 2 22 0l-.5 2.800c-6 2-15 2-21 0Z" fill="#ea9a1f"/><circle cx="32" cy="8.800" r="1.500" fill="#ff705b"/>',
};
const P = PARTI, K = Object.keys;
export const SCELTE = { testa: K(P.hair), occhi: K(P.eyes), bocca: K(P.mouth), naso: K(P.nose), barba: ['', ...K(P.facialHair)], abito: K(P.clothes), extra: ['', ...K(EXTRA)], ...Object.fromEntries(Object.entries(COL).map(([k, v]) => [k, v.map((_, i) => i)])) };
export const ORD = K(SCELTE);
export const BASE = 'shortCombover,open,smile,mediumRound,,rounded,,1,1,0,1';

/** Dal codice alle scelte. Accetta solo valori conosciuti: il codice può arrivare da un'altra persona. */
export function leggiVolto(s) {
  const p = typeof s === 'string' && s.length < 130 ? s.split(',') : [], b = BASE.split(','), o = {};
  ORD.forEach((k, i) => { const n = !!COL[k], v = n ? +p[i] : p[i]; o[k] = p.length === ORD.length && SCELTE[k].includes(v) ? v : n ? +b[i] : b[i]; }); return o;
}
export const scriviVolto = o => ORD.map(k => o[k]).join(',');

const memo = new Map();
/** Immagine già pronta: il browser la disegna una volta e la riusa. */
export function volto(s) {
  const o = typeof s === 'string' ? leggiVolto(s) : s, k = scriviVolto(o); let u = memo.get(k);
  if (!u) {
    const pz = { hair: P.hair[o.testa], eyes: P.eyes[o.occhi], mouth: P.mouth[o.bocca], nose: P.nose[o.naso], clothes: P.clothes[o.abito], facialHair: P.facialHair[o.barba] || '' };
    const x = CORPO.replace(/\{(\w+)\}/g, (_, n) => pz[n] || '').replace(/@S/g, COL.pelle[o.pelle]).replace(/@C/g, COL.maglia[o.maglia]).replace(/@H/g, COL.capelli[o.capelli]);
    u = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none"><path fill="${COL.sfondo[o.sfondo]}" d="M0 0h64v64H0z"/>${x}${EXTRA[o.extra] || ''}</svg>`);
    if (memo.size > 90) memo.delete(memo.keys().next().value); memo.set(k, u);
  }
  return `<img class="av" alt="" draggable="false" decoding="async" src="${u}">`;
}
