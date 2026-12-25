// Avviso di nuova versione. Cosa fare cambia con l'installazione: APK da scaricare, app in Home o browser da riavviare.
import { h, esc, $ } from './util.js';
import { S } from './state.js';
import { V, NOVITA } from './versione.js';
import { ic, dialog, toast } from './ui.js';
export const SITO = 'https://piopoc.github.io/arrocco/'; const K = 'arrocco-agg';
let M = {}; try { M = JSON.parse(localStorage.getItem(K)) || {}; } catch { } const tieni = () => { try { localStorage.setItem(K, JSON.stringify(M)); } catch { } };
export const tipo = () => window.ArroccoApp ? 'apk' : window.ARROCCO_RETE && 'serviceWorker' in navigator ? (matchMedia('(display-mode:standalone)').matches || navigator.standalone ? 'home' : 'browser') : 'altro';
export const nuova = (a, b) => { const p = x => String(x).split('.').map(Number), A = p(a), B = p(b); for (let i = 0; i < 3; i++) if ((A[i] || 0) !== (B[i] || 0)) return (A[i] || 0) > (B[i] || 0); return false; };
export let disponibileV = null; let pronta = false;

function barra(testo, btn, fai) { $('.agg')?.remove(); const e = h(`<div class="agg" role="status"><span>${testo}</span><button class="btn sm pri">${btn}</button><button class="x" aria-label="Più tardi">${ic('no')}</button></div>`); e.querySelector('.pri').onclick = () => fai(e); e.querySelector('.x').onclick = () => { M.dopo = Date.now(); tieni(); e.remove(); }; document.getElementById('app').append(e); }
async function scarica(e) {
  const N = disponibileV; if (await dialog(`Arrocco ${N.v}`, `${N.novita?.length ? `<ul class="nov">${N.novita.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}<ol class="passi"><li>Tocca Scarica: si apre il browser.</li><li>Apri il file scaricato.</li><li>Tocca Installa (o Aggiorna).</li></ol><p class="s">Partite e punteggi restano: si installa sopra questa versione.</p>`, [['Scarica', 1, 'pri'], ['Più tardi', 0]])) { e?.remove(); location.href = SITO + 'Arrocco.apk'; }
}
const riavvia = () => location.reload();
/** Chiede al sito se c'è una versione più recente. Solo per l'APK: le altre si aggiornano da sole. */
export async function controlla(forza) {
  const t = tipo();
  if (t === 'apk') { try { const r = await fetch(SITO + 'versione.json?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw 0; const d = await r.json(); if (!/^\d+(\.\d+){1,2}$/.test(d.v)) throw 0; M.visto = Date.now(); tieni(); disponibileV = nuova(d.v, V) ? { v: d.v, novita: (Array.isArray(d.novita) ? d.novita : []).slice(0, 8).map(x => String(x).slice(0, 120)) } : null; } catch { return 'errore'; } if (disponibileV && (forza || Date.now() - (M.dopo || 0) > 864e5)) forza ? scarica() : barra(`C'è una versione nuova: <b>${esc(disponibileV.v)}</b>`, 'Aggiorna', scarica); return disponibileV ? 'nuova' : 'ok'; }
  if (t === 'home' || t === 'browser') { try { await (await navigator.serviceWorker.getRegistration())?.update(); } catch { return 'errore'; } if (forza && !pronta) await new Promise(r => setTimeout(r, 2500)); if (forza && pronta) riavvia(); return pronta ? 'nuova' : 'ok'; } return 'ok';
}
/** Riga nel Profilo. */
export const rigaVersione = () => `<h2>Versione</h2><div class="ver"><span><b>Arrocco ${V}</b><small>${disponibileV ? `Disponibile la ${esc(disponibileV.v)}` : pronta ? 'Aggiornamento pronto: riavvia' : { apk: 'App Android', home: 'App nella schermata Home', browser: 'Versione nel browser', altro: 'Versione di prova' }[tipo()]}</small></span><button class="btn" data-a="agg">${disponibileV || pronta ? 'Aggiorna' : 'Cerca aggiornamenti'}</button></div>`;
export async function cerca() { toast('Controllo…'); const r = await controlla(true); if (r === 'ok') toast('Hai già l\'ultima versione'); if (r === 'errore') toast('Non riesco a controllare: serve internet'); }
export function avviaAggiornamenti() {
  const t = tipo(), prima = M.v; if (prima !== V) { M.v = V; tieni(); if (prima || S.games.length || S.puz.n) setTimeout(() => { if (!document.body.classList.contains('focus') && !$('.dlg')) dialog(`Novità della ${V}`, `<ul class="nov">${NOVITA.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`, [['Ho capito', 1, 'pri']]); }, 700); }
  if (t === 'home' || t === 'browser') { const c0 = navigator.serviceWorker.controller; navigator.serviceWorker.addEventListener('controllerchange', () => { if (!c0 || pronta) return; pronta = true; barra('È pronta una versione nuova', 'Riavvia', riavvia); }); }
  const giro = () => { if (!document.hidden && Date.now() - (M.giro || 0) > 36e5) { M.giro = Date.now(); tieni(); controlla(); } }; if (t !== 'altro') { setTimeout(() => { M.giro = Date.now(); tieni(); controlla(); }, 2500); document.addEventListener('visibilitychange', giro); }
}
