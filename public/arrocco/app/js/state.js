// Dati dell'utente: subito in localStorage, poi in copia privata nel database della pagina.
import { today } from './util.js';
const KEY = 'scacchi-v1';
const blank = () => ({
  v: 1, settings: { ts: 0 },
  puz: { rating: 800, rd: 350, n: 0, ok: 0, streak: 0, best: 0, hist: [800], seen: {} },
  rush: { m3: 0, m5: 0, surv: 0 }, daily: {}, lessons: {}, op: {}, games: [], days: {}, errs: [], cur: null, eg: {}, cpu: null, room: null, curTs: 0, sync: null,
});
export const DEF = {
  board: 'prugna', pieces: 'cburnett', app: 'auto', accent: 'corallo', sound: 'legno', volume: .6, coords: 'in', legal: true, last: true,
  anim: 200, notation: 'it', evalbar: true, premove: true, autoq: false, confirm: false, name: '', depth: 'normale', arrows: true, sub: 'tutto',
};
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
export function mark(k, n = 1) { const d = S.days[today()] ||= {}; d[k] = (d[k] || 0) + n; save('base'); }
export function streakDays() {
  let n = 0; const d = new Date(); if (!S.days[today(d)]) d.setDate(d.getDate() - 1);
  while (S.days[today(d)]) { n++; d.setDate(d.getDate() - 1); } return n;
}

const plain = x => JSON.parse(JSON.stringify(x));
export const base = () => plain({ v: 1, settings: S.settings, rush: S.rush, daily: S.daily, lessons: S.lessons, op: S.op, days: S.days, eg: S.eg, cpu: S.cpu || null, errs: S.errs, puz: { ...S.puz, seen: Object.entries(S.puz.seen).map(([k, v]) => k + (v ? '1' : '0')).sort().join(' ') } });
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
  const newer = (r.puz?.n || 0) > S.puz.n ? { ...r.puz } : S.puz;
  S.puz = { ...S.puz, ...newer, best: Math.max(S.puz.best, r.puz?.best || 0), seen: { ...seen, ...S.puz.seen } };
  for (const k in r.rush || {}) S.rush[k] = Math.max(S.rush[k] || 0, r.rush[k]);
  for (const k in r.daily || {}) S.daily[k] ||= r.daily[k];
  for (const k in r.lessons || {}) if (!S.lessons[k] || r.lessons[k].step > S.lessons[k].step || (r.lessons[k].done || 0) > (S.lessons[k].done || 0)) S.lessons[k] = { ...r.lessons[k] };
  for (const k in r.op || {}) if (!S.op[k] || r.op[k].ts > S.op[k].ts) S.op[k] = { ...r.op[k] };
  for (const k in r.eg || {}) S.eg[k] = Math.max(S.eg[k] || 0, r.eg[k] || 0);
  if ((r.cpu?.n || 0) > (S.cpu?.n || 0)) S.cpu = { ...r.cpu };
  for (const d in r.days || {}) { const a = S.days[d] ||= {}; for (const k in r.days[d]) a[k] = Math.max(a[k] || 0, r.days[d][k]); }
  const ids = new Set(S.errs.map(x => x.id)); for (const e of r.errs || []) { if (!ids.has(e.id)) S.errs.push({ ...e }); else { const m = S.errs.find(x => x.id === e.id); m.ok = Math.max(m.ok || 0, e.ok || 0); } }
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
export function wipe() { S.sync = null; const ids = S.games.map(g => 'g:' + g.id); S = Object.assign(S, blank()); S.settings.ts = Date.now(); save('base', ...ids); }
export function exportAll() { return JSON.stringify(S); }
export function importAll(t) { const x = JSON.parse(t); if (x.v !== 1 || !x.puz || !Array.isArray(x.games)) throw new Error('formato'); Object.assign(S, blank(), x, { room: null, sync: null }); S.settings.ts = Date.now(); save('base', ...S.games.map(g => 'g:' + g.id)); }
