// Stesso profilo su più dispositivi, collegati con un codice.
import { S, base, merge, save, quandoSalva } from './state.js';
import { Cassetta, disponibile, nuovo } from './net.js';
import { $, esc } from './util.js';
import { dialog, toast } from './ui.js';
import { render } from './router.js';
export { disponibile };
let box = null, rete = false, timer, ultimi = {}, dentro = false, cambia = () => { }, visti = new Set(), t0 = 0;

export const mostraP = c => c.match(/.{4}/g).join('-');
export function leggiP(t) { t = String(t).toUpperCase(); const m = t.match(/(?:^|[^A-Z0-9])([A-HJKMNP-Z2-9]{4})\s*[-–]\s*([A-HJKMNP-Z2-9]{4})\s*[-–]\s*([A-HJKMNP-Z2-9]{4})(?![A-Z0-9])/); if (m) return m[1] + m[2] + m[3]; const s = t.replace(/[^A-Z0-9]/g, ''); return /^[A-HJKMNP-Z2-9]{12}$/.test(s) ? s : null; }

const snella = (g, i) => { if (i < 25 || !g.rev) return g; const { rev, ...x } = g; return x; };
const parti = () => ({ profilo: { ...base(), cur: S.cur, curTs: S.curTs || 0 }, partite: S.games.slice(0, 300).map(snella) });
function manda(subito) {
  if (!box || dentro) return; clearTimeout(timer); timer = setTimeout(() => { if (!box) return; const P = parti(); for (const k in P) { const j = JSON.stringify(P[k]); if (j !== ultimi[k]) { ultimi[k] = j; box.invia(k, P[k]); } } }, subito ? 0 : 2500);
}
function dati(dev, k, x) {
  if (!x || typeof x !== 'object') return; const nuovoDev = !visti.has(dev); visti.add(dev); dentro = true; const prima = JSON.stringify(k === 'partite' ? S.games.map(g => g.id + (g.rev ? 1 : 0)) : parti().profilo), inPartita = document.body.dataset.view === 'partita'; let salto = false;
  try {
    if (k === 'profilo' && x.v === 1) { merge(x); if ((x.curTs || 0) > (S.curTs || 0)) { salto = inPartita && JSON.stringify(x.cur) !== JSON.stringify(S.cur); S.cur = x.cur || null; S.curTs = x.curTs; } }
    if (k === 'partite' && Array.isArray(x)) { const M = new Map(S.games.map(g => [g.id, g])); for (const g of x) { if (!g || typeof g.id !== 'string' || !Array.isArray(g.moves) || !g.bot || !g.res) continue; const m = M.get(g.id); if (!m) S.games.push(g); else if (g.rev && !m.rev) m.rev = g.rev; } S.games.sort((a, b) => b.ts - a.ts); S.games.length = Math.min(300, S.games.length); }
    if (S.sync) S.sync.ts = Date.now(); save();
  } finally { dentro = false; }
  const dopo = JSON.stringify(k === 'partite' ? S.games.map(g => g.id + (g.rev ? 1 : 0)) : parti().profilo); if (nuovoDev && k === 'profilo' && t0) { toast('Profilo collegato'); t0 = 0; } if (salto) { toast("Aggiornata dall'altro dispositivo"); render(); } else if (prima !== dopo) cambia(); else riga(); manda();
}
function accendi() { box?.chiudi(); rete = false; ultimi = {}; box = new Cassetta(S.sync.code, S.sync.dev, { dati, rete(x) { rete = x; riga(); } }); manda(true); }
/** All'avvio. f viene chiamata quando arrivano novità da mostrare. */
export function avvia(f) { cambia = f; if (disponibile && S.sync) accendi(); }
let curJ = JSON.stringify(S.cur);
quandoSalva(() => { if (!dentro) { const j = JSON.stringify(S.cur); if (j !== curJ) S.curTs = Date.now(); curJ = j; } else curJ = JSON.stringify(S.cur); manda(); });
let via = 0; document.addEventListener('visibilitychange', () => { if (document.hidden) { via = Date.now(); manda(true); } else if (S.sync && box && Date.now() - via > 15000) accendi(); });

function collega(code) { S.sync = { code, dev: nuovo(8), ts: 0 }; visti = new Set(); t0 = Date.now(); save(); accendi(); }
const invito = () => `Codice del mio profilo Arrocco: ${mostraP(S.sync.code)}\nSull'altro dispositivo: Profilo, Ho già un codice.`;
async function mostraCodice() {
  const v = await dialog('Collega un dispositivo', `<p>Sull'altro dispositivo apri Arrocco, vai in Profilo, tocca <b>Ho già un codice</b> e inserisci:</p><div class="codice pic">${mostraP(S.sync.code)}</div><p class="note">Lascia questa app aperta finché l'altro dispositivo non è collegato. Chi ha il codice può vedere e modificare il tuo profilo: non darlo ad altri.</p>`, [['Invia a me stesso', 'inv', 'pri'], ['Copia il codice', 'cop'], ['Chiudi', null, 'ghost']]);
  if (v === 'inv') { if (window.ArroccoApp?.condividi) window.ArroccoApp.condividi(invito()); else if (navigator.share) navigator.share({ text: invito() }).catch(() => { }); else navigator.clipboard?.writeText(invito()).then(() => toast('Copiato')); }
  if (v === 'cop') navigator.clipboard?.writeText(mostraP(S.sync.code)).then(() => toast('Codice copiato'), () => { });
}
async function inserisci() {
  let t = ''; const p = dialog('Ho già un codice', `<p>Inserisci il codice che vedi sull'altro dispositivo. I progressi dei due si uniscono, non si perde nulla.</p><input id="sc" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCD-EFGH-2345">`, [['Collega', 1, 'pri'], ['Annulla', 0]]); $('#sc').oninput = e => t = e.target.value; $('#sc').focus();
  if (!(await p)) return; const c = leggiP(t); if (!c) return toast('Il codice ha dodici caratteri, per esempio ABCD-EFGH-2345'); collega(c); cambia();
}
export async function azioneSync(a) {
  if (a === 'nuovo') { if (!S.sync) { collega(nuovo(12)); t0 = 0; } cambia(); return mostraCodice(); } if (a === 'mostra') return mostraCodice(); if (a === 'ho') return inserisci();
  if (a === 'via' && await dialog('Scollegare questo dispositivo?', '<p>I progressi restano qui, ma non si aggiornano più insieme agli altri.</p>', [['Scollega', 1, 'dan'], ['Annulla', 0]])) { box?.chiudi(true); box = null; S.sync = null; save(); cambia(); }
}
function testo() { if (!rete) return t0 && Date.now() - t0 > 20000 ? 'Non riesco a collegarmi. Controlla internet.' : 'Mi collego…'; if (!visti.size) return t0 ? (Date.now() - t0 > 15000 ? "Non trovo ancora il profilo. Apri Arrocco sull'altro dispositivo e lascialo aperto." : 'Cerco il profilo…') : "In attesa dell'altro dispositivo"; return `Collegato con ${visti.size === 1 ? 'un altro dispositivo' : visti.size + ' dispositivi'}. Ultimo aggiornamento ${new Date(S.sync.ts).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}`; }
function riga() { const e = $('#syn'); if (e && S.sync) { e.textContent = testo(); e.className = 'rete ' + (rete ? visti.size ? 'on' : 'mid' : ''); } }
setInterval(riga, 3000);
/** Sezione del Profilo. */
export const sezione = () => !disponibile ? '' : `<h2>I tuoi dispositivi</h2>${S.sync ? `<p><span id="syn" class="rete ${rete ? visti.size ? 'on' : 'mid' : ''}">${esc(testo())}</span></p><div class="btns wrap"><button class="btn" data-s="mostra">Mostra il codice</button><button class="btn" data-s="via">Scollega</button></div>` : `<p class="note">Stesso profilo su telefono, iPad e computer: punteggi, partite, lezioni e impostazioni.</p><div class="btns wrap"><button class="btn pri" data-s="nuovo">Collega un altro dispositivo</button><button class="btn" data-s="ho">Ho già un codice</button></div>`}`;
/** Riga in Home per chi parte da zero su un secondo dispositivo. */
export const primo = () => disponibile && !S.sync && !S.games.length && !S.puz.n && !Object.values(S.lessons).some(l => l.done) ? `<p class="note ctr"><button class="lnk" data-s="ho">Hai già Arrocco su un altro dispositivo? Collega il profilo</button></p>` : '';
