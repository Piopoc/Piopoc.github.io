// Dati dell'utente: subito in localStorage, poi in copia privata nel database della pagina.
import { today } from './util.js';
const KEY = 'scacchi-v1';
const blank = () => ({
  v: 1, settings: { ts: 0 },
  puz: { rating: 800, rd: 350, n: 0, ok: 0, streak: 0, best: 0, hist: [800], seen: {} },
  rush: { m3: 0, m5: 0, surv: 0 }, daily: {}, lessons: {}, op: {}, games: [], days: {}, errs: [], cur: null, eg: {}, cpu: null, rs: { cpu: 0, puz: 0 }, room: null, curTs: 0, sync: null, th: {}, stat: [], plan: null, prof: [], riv: [], reg: null, regs: [], aiu: null, tap: {}, nina: null, uid: null, uidv: [],
});
export const DEF = {
  board: 'prugna', pieces: 'cburnett', app: 'auto', accent: 'corallo', sound: 'legno', volume: .6, coords: 'in', legal: true, last: true,
  anim: 200, notation: 'it', evalbar: true, premove: true, autoq: false, confirm: false, name: '', depth: 'normale', auto: true, voce: false, arrows: true, domande: true, conta: true, sub: 'tutto',
};
/** Azioni da eseguire quando una partita è stata analizzata (riempito dagli altri moduli). */
export const ganci = { analisi: [] };
export let S = blank();
try { const x = JSON.parse(localStorage.getItem(KEY)); if (x?.v) S = { ...S, ...x, puz: { ...S.puz, ...x.puz }, rush: { ...S.rush, ...x.rush } }; } catch { }
export const set = () => ({ ...DEF, ...S.settings });

let remote, dirty = new Set(), timer; export let syncState = 'solo su questo dispositivo';
const ascolto = new Set(); /** Avvisa a ogni salvataggio. */ export const quandoSalva = f => ascolto.add(f);
export function save(...parts) {
  ascolto.forEach(f => f());
  try { localStorage.setItem(KEY, JSON.stringify({ ...S, games: S.games.slice(0, 120).map((g, i) => { if (i < 40 || !g.rev) return g; const { rev, ...x } = g; return x; }) })); } catch { }
  parts.forEach(p => dirty.add(p)); if (remote) { clearTimeout(timer); timer = setTimeout(flush, 1500); }
}
export function setting(k, v) { S.settings = { ...S.settings, [k]: v, ts: Date.now() }; save('base'); }
/** Riparte da un nuovo punteggio. I problemi già visti restano segnati. */
export function azzera(cosa, da) {
  const t = Date.now(); S.rs = { cpu: 0, puz: 0, ...S.rs };
  if (cosa !== 'puz') { S.cpu = { r: da, n: 0 }; S.rs.cpu = t; } if (cosa !== 'cpu') { S.puz = { ...S.puz, rating: da, rd: 350, n: 0, ok: 0, streak: 0, best: 0, hist: [da] }; S.rs.puz = t; } save('base');
}
export function mark(k, n = 1) { const d = S.days[today()] ||= {}; d[k] = (d[k] || 0) + n; save('base'); }
export function streakDays() {
  let n = 0; const d = new Date(); if (!S.days[today(d)]) d.setDate(d.getDate() - 1);
  while (S.days[today(d)]) { n++; d.setDate(d.getDate() - 1); } return n;
}

const plain = x => JSON.parse(JSON.stringify(x));
export const base = () => plain({ v: 1, settings: S.settings, rush: S.rush, daily: S.daily, lessons: S.lessons, op: S.op, days: S.days, eg: S.eg, cpu: S.cpu || null, rs: S.rs || { cpu: 0, puz: 0 }, th: S.th || {}, stat: S.stat || [], plan: S.plan || null, prof: S.prof || [], riv: S.riv || [], reg: S.reg || null, regs: S.regs || [], aiu: S.aiu || null, tap: S.tap || {}, nina: S.nina || null, uid: S.uid || null, uidv: S.uidv || [], errs: S.errs, puz: { ...S.puz, seen: Object.entries(S.puz.seen).map(([k, v]) => k + (v ? '1' : '0')).sort().join(' ') } });
let busy = false;
async function flush() {
  if (!remote || busy) return; busy = true;
  const d = [...dirty]; dirty.clear();
  try {
    if (d.some(x => !x.startsWith?.('g:'))) await remote.doc('base').set(base());
    for (const g of d.filter(x => x.startsWith('g:'))) {
      const o = S.games.find(x => 'g:' + x.id === g);
      if (o) await remote.doc(g.slice(2)).set(plain(o)); else await remote.doc(g.slice(2)).delete();
    }
    syncState = 'salvati anche nel tuo account';
  } catch { d.forEach(x => dirty.add(x)); syncState = 'solo su questo dispositivo (copia non riuscita)'; }
  busy = false; if (dirty.size) { clearTimeout(timer); timer = setTimeout(flush, 15000); }
}
/** Unisce i dati di un altro dispositivo: vince il più avanti, niente viene tolto. */
export function merge(r) {
  if ((r.settings?.ts || 0) > (S.settings.ts || 0)) S.settings = { ...r.settings };
  const seen = {}; for (const t of (r.puz?.seen || '').split(' ')) if (t) seen[t.slice(0, -1)] = +t.at(-1);
  // Un punteggio azzerato vince su quello di prima, anche se l'altro dispositivo ha giocato di più.
  const rs = S.rs ||= { cpu: 0, puz: 0 }, ro = r.rs || {}, dopo = k => (ro[k] || 0) - (rs[k] || 0), dp = dopo('puz'), dc = dopo('cpu'); if (dp > 0) rs.puz = ro.puz; if (dc > 0) rs.cpu = ro.cpu;
  const newer = dp > 0 ? { ...r.puz } : dp < 0 ? S.puz : (r.puz?.n || 0) > S.puz.n ? { ...r.puz } : S.puz;
  S.puz = { ...S.puz, ...newer, best: dp > 0 ? r.puz.best || 0 : dp < 0 ? S.puz.best : Math.max(S.puz.best, r.puz?.best || 0), seen: { ...seen, ...S.puz.seen } };
  for (const k in r.rush || {}) S.rush[k] = Math.max(S.rush[k] || 0, r.rush[k]);
  for (const k in r.daily || {}) S.daily[k] ||= r.daily[k];
  for (const k in r.lessons || {}) if (!S.lessons[k] || r.lessons[k].step > S.lessons[k].step || (r.lessons[k].done || 0) > (S.lessons[k].done || 0)) S.lessons[k] = { ...r.lessons[k] };
  for (const k in r.op || {}) if (!S.op[k] || r.op[k].ts > S.op[k].ts) S.op[k] = { ...r.op[k] };
  for (const k in r.eg || {}) S.eg[k] = Math.max(S.eg[k] || 0, r.eg[k] || 0);
  if (dc > 0) S.cpu = r.cpu ? { ...r.cpu } : null; else if (!dc && (r.cpu?.n || 0) > (S.cpu?.n || 0)) S.cpu = { ...r.cpu };
  for (const d in r.days || {}) { const a = S.days[d] ||= {}; for (const k in r.days[d]) a[k] = Math.max(a[k] || 0, r.days[d][k]); }
  S.th ||= {}; for (const k in r.th || {}) if (Array.isArray(r.th[k]) && r.th[k][0] > (S.th[k]?.[0] || 0)) S.th[k] = [...r.th[k]];
  if (Array.isArray(r.stat)) { const h = new Set((S.stat ||= []).map(x => x.id)); S.stat = [...S.stat, ...r.stat.filter(x => x?.id && x.c && !h.has(x.id))].sort((a, b) => b.t - a.t || (a.id < b.id ? -1 : 1)).slice(0, 300); }
  if (r.plan?.it && (!S.plan || r.plan.d > S.plan.d || r.plan.d === S.plan.d && r.plan.i > S.plan.i)) S.plan = { ...r.plan, it: r.plan.it.map(x => ({ ...x })) };
  // Riassunti: quello più completo vince (avversario, esito, punteggio).
  for (const x of r.stat || []) { const m = x?.id && S.stat.find(z => z.id === x.id); if (m) for (const k of ['v', 'nm', 'o', 'r']) if (m[k] == null && x[k] != null) m[k] = x[k]; }
  if (Array.isArray(r.prof)) { const h = new Set((S.prof ||= []).map(x => x.t)); S.prof = [...S.prof, ...r.prof.filter(x => x?.t && x.st && !h.has(x.t))].sort((a, b) => a.t - b.t); if (S.prof.length > 12) S.prof = [S.prof[0], ...S.prof.slice(-11)]; }
  if (Array.isArray(r.riv)) { S.riv ||= []; for (const x of r.riv) { if (!x?.id || !x.fen) continue; const m = S.riv.find(z => z.id === x.id); if (!m) S.riv.push({ ...x }); else { m.e = Math.max(m.e, x.e); m.k = Math.max(m.k, x.k); } } S.riv = S.riv.sort((a, b) => a.t - b.t || (a.id < b.id ? -1 : 1)).slice(-60); }
  if (Array.isArray(r.regs)) { const h = new Set((S.regs ||= []).map(x => x.id)); S.regs = [...S.regs, ...r.regs.filter(x => x?.id && !h.has(x.id))].sort((a, b) => b.t - a.t).slice(0, 40); } if (r.reg && (!S.reg || r.reg.t > S.reg.t)) S.reg = { ...r.reg };
  if (r.aiu && (r.aiu.ts || 0) > (S.aiu?.ts || 0)) S.aiu = { ...r.aiu };
  S.tap ||= {}; for (const k in r.tap || {}) if (!S.tap[k] || r.tap[k] < S.tap[k]) S.tap[k] = r.tap[k];
  if (r.nina?.c) { const a = S.nina ||= { n: 0, ok: 0, c: {} }; if (r.nina.n > a.n) { a.n = r.nina.n; a.ok = r.nina.ok; a.ts = r.nina.ts; } for (const k in r.nina.c) { const m = a.c[k] ||= [0, 0]; m[0] = Math.max(m[0], r.nina.c[k][0]); m[1] = Math.max(m[1], r.nina.c[k][1]); } }
  // Numero anonimo del conteggio: tra due dispositivi collegati resta il più vecchio.
  if (r.uid?.id) { const a = S.uid, b = r.uid, v = new Set([...(S.uidv || []), ...(r.uidv || [])]); if (!a || b.ts < a.ts || b.ts === a.ts && b.id < a.id) S.uid = { ...b }; for (const x of [a, b]) if (x) v.add(x.id); v.delete(S.uid.id); S.uidv = [...v].sort().slice(0, 10); }
  const ids = new Set(S.errs.map(x => x.id)); for (const e of r.errs || []) { if (!ids.has(e.id)) S.errs.push({ ...e }); else { const m = S.errs.find(x => x.id === e.id); if ((e.due || '') > (m.due || '')) { m.ok = e.ok; m.due = e.due; } } }
  S.errs = S.errs.sort((a, b) => (b.ts || 0) - (a.ts || 0) || (a.id < b.id ? -1 : 1)).slice(0, 200);
}
export async function connect(onChange) {
  try {
    const [db, user] = await Promise.all([window.claude?.use('db'), window.claude?.use('user')]);
    if (!db || !user) return; const id = await user.id(); if (!id) return;
    const col = db.collection('data/users/' + id), q = await col.get();
    if (q.metadata?.fromCache) return;
    let have = new Set(), touched = false;
    for (const d of q.docs) {
      const x = plain(d.data()); if (d.id === 'base') { merge(x); touched = true; continue; }
      have.add(d.id); const mine = S.games.find(g => g.id === d.id);
      if (!mine) { S.games.push(x); touched = true; } else if (x.rev && !mine.rev) { mine.rev = x.rev; touched = true; }
    }
    S.games.sort((a, b) => b.ts - a.ts);
    remote = { doc: k => db.doc('data/users/' + id + '/' + k) };
    S.games.forEach(g => { if (!have.has(g.id)) dirty.add('g:' + g.id); });
    save('base'); syncState = 'salvati anche nel tuo account'; if (touched) onChange();
  } catch { }
}
export function addGame(g) { S.games = S.games.filter(x => x.id !== g.id); S.games.unshift(g); while (S.games.length > 300) save('g:' + S.games.pop().id); save('g:' + g.id); }
export function delGame(id) { S.games = S.games.filter(g => g.id !== id); save('g:' + id); }
export function wipe() { S.sync = null; const ids = S.games.map(g => 'g:' + g.id); const { uid, uidv } = S; S = Object.assign(S, blank(), { uid, uidv }); S.settings.ts = Date.now(); save('base', ...ids); }
export function exportAll() { return JSON.stringify(S); }
export function importAll(t) { const x = JSON.parse(t); if (x.v !== 1 || !x.puz || !Array.isArray(x.games)) throw new Error('formato'); const mio = S.uid, miei = S.uidv || [], uid = x.uid || mio; Object.assign(S, blank(), x, { room: null, sync: null, uid, uidv: [...new Set([...(x.uidv || []), ...miei, ...(mio ? [mio.id] : [])])].filter(i => i !== uid?.id).sort().slice(0, 10) }); S.settings.ts = Date.now(); save('base', ...S.games.map(g => 'g:' + g.id)); }
