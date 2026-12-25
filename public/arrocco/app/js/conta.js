// Conteggio anonimo di chi usa l'app: un numero casuale e il giorno, nient'altro. Si può spegnere dal Profilo.
import { S, set, setting, save } from './state.js';
import { today } from './util.js';
import { tipo } from './aggiorna.js';
import { toast } from './ui.js';
export const CONTA = 'https://arrocco-contatore.filippo-corradi2003.workers.dev/';
const K = 'arrocco-conta', attivo = () => CONTA && tipo() !== 'altro', usata = () => S.games.length || Object.keys(S.days).length;
let D = {}; try { D = JSON.parse(localStorage.getItem(K)) || {}; } catch { } const tieni = () => { try { localStorage.setItem(K, JSON.stringify(D)); } catch { } };
const numero = () => [...crypto.getRandomValues(new Uint8Array(24))].map(x => 'abcdefghijklmnopqrstuvwxyz012345'[x & 31]).join('');
const manda = x => fetch(CONTA, { method: 'POST', body: JSON.stringify(x), keepalive: true, credentials: 'omit' }).then(r => r.ok);
let occupato = false;
async function segna() {
  if (!attivo() || occupato || !usata()) return; occupato = true;
  try {
    if (!set().conta) { if (S.uid && D.via !== S.uid.id && await manda({ id: S.uid.id, via: true })) { D.via = S.uid.id; D.k = ''; tieni(); } return; }
    if (!S.uid) { S.uid = { id: numero(), ts: Date.now() }; save('base'); } if (D.via) { D.via = ''; tieni(); }
    const vecchi = S.uidv || [], k = [today(), S.uid.id, ...vecchi].join(); if (k !== D.k && await manda({ id: S.uid.id, vecchi })) { D.k = k; tieni(); }
  } catch { } finally { occupato = false; }
}
export function avviaConta() { if (!attivo()) return; setTimeout(segna, 4000); setInterval(segna, 6e4); }
export const rigaConta = () => attivo() ? `<div class="sww"><label class="sw"><span><b>Conta anche me</b><small>Invia un numero casuale e il giorno d'uso, per sapere quante persone usano Arrocco. Niente nome o partite.</small></span><input type="checkbox" data-a="conta" ${set().conta ? 'checked' : ''}><i></i></label></div>` : '';
export function cambiaConta(e) { const i = e.closest('label')?.querySelector('input') || e; setTimeout(() => { setting('conta', i.checked); toast(i.checked ? 'Grazie' : 'Non sei più nel conteggio'); segna(); }, 0); }
