import { S } from './state.js';
// Navigazione tramite l'ancora della pagina: #vista oppure #vista--parametro
let R = {}, off, cur; const stack = [];
export const routes = r => { R = r; };
export const here = () => { const [n, ...p] = location.hash.slice(1).split('--'); return [R[n] ? n : 'casa', p.join('--')]; };
export function go(n, p = '') { const t = n + (p ? '--' + p : ''); if (location.hash.slice(1) === t) render(); else location.hash = t; }
export function render() {
  const H = location.hash.slice(1) || 'casa'; if (stack.at(-2) === H) stack.pop(); else if (stack.at(-1) !== H) stack.push(H); if (stack.length > 60) stack.shift();
  const [n, p] = here(), r = R[n], v = document.getElementById('v'); off?.(); off = null; cur = n; document.querySelectorAll('.dlg').forEach(d => d.end?.(undefined));
  const root = document.createElement('div'); root.className = 'view'; v.replaceChildren(root); v.scrollTop = 0; document.body.dataset.view = n; document.body.classList.toggle('focus', !!r.focus); document.body.classList.toggle('sub', !!r.up && r.up !== n);
  const nav = r.nav || n; document.querySelectorAll('[data-nav]').forEach(a => a.setAttribute('aria-current', a.dataset.nav === nav ? 'page' : 'false'));
  document.getElementById('ttl').textContent = typeof r.title === 'function' ? r.title(p) : r.title; off = r.view(root, p) || null;
}
export const current = () => cur;
/** Torna alla vista precedente, o a quella superiore se non c'è. */
export const back = () => { const t = stack.at(-2), r = R[here()[0]]; if (t && !(t === 'partita' && !S.cur) && !(['partita', 'stanza', 'amico'].includes(t) && r.up === 'casa')) location.hash = t; else { stack.length = 0; go(r.up || 'casa'); } };
export const swap = h => { history.replaceState(null, '', '#' + h); stack[Math.max(0, stack.length - 1)] = h; };
addEventListener('hashchange', render);
