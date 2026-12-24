// Motore: Stockfish 19 Lite in un Web Worker, con coda e annullamento.
import { load, terminal } from './util.js';

const BASE = new URL('../engine/', import.meta.url).href;
let worker, booting, listeners = new Set(), chain = Promise.resolve(), opts = {};
export let engineInfo = 'in avvio';

function post(c) { worker.postMessage(c); }
function until(test, ms) {
  return new Promise((ok, ko) => {
    let t; const f = l => { if (test(l)) { listeners.delete(f); clearTimeout(t); ok(l); } };
    listeners.add(f); if (ms) t = setTimeout(() => { listeners.delete(f); ko(new Error('tempo scaduto')); }, ms);
  });
}
async function start(make, ms) {
  const w = await make(); worker = w;
  w.onmessage = e => { const l = typeof e.data === 'string' ? e.data : ''; for (const f of [...listeners]) f(l); };
  const err = new Promise((_, ko) => { w.onerror = e => { e.preventDefault?.(); ko(new Error(e.message || 'worker')); }; });
  try { const ok = until(l => l === 'uciok', ms); post('uci'); await Promise.race([ok, err]); }
  catch (e) { w.terminate(); throw e; }
}
/** Tre strade, dalla più veloce alla più compatibile. */
export function boot() {
  return booting ||= (async () => {
    const js = BASE + 'stockfish-19-lite-single.js', wasm = BASE + 'stockfish-19-lite-single.wasm';
    const ways = [
      ['Stockfish 19 Lite', 15000, () => new Worker(js + '#' + encodeURIComponent(wasm))],
      ['Stockfish 19 Lite', 20000, async () => {
        const [a, b] = await Promise.all([fetch(js).then(r => r.blob()), fetch(wasm).then(r => r.arrayBuffer())]);
        const u = x => URL.createObjectURL(x);
        return new Worker(u(new Blob([a], { type: 'text/javascript' })) + '#' + encodeURIComponent(u(new Blob([b], { type: 'application/wasm' }))));
      }],
      ['Stockfish 19 (compatibile)', 40000, () => new Worker(BASE + 'stockfish-19-asm.js')],
    ];
    if (window.ArroccoApp) ways.unshift(ways.splice(1, 1)[0]); // nell'app Android la via con i blob è la più sicura
    let last;
    for (const [name, ms, make] of ways) {
      try { await start(make, ms); post('setoption name Hash value 32'); engineInfo = name; return true; } catch (e) { last = e; }
    }
    booting = null; engineInfo = 'non disponibile'; throw last;
  })();
}
function setOpt(k, v) { if (opts[k] !== v) { opts[k] = v; post(`setoption name ${k} value ${v}`); } }

/**
 * Cerca la mossa. go: 'depth 14 movetime 800'. Ritorna {promise, cancel}.
 * promise → {best, lines:[{cp|mate, pv, depth}]} con punteggi dal lato del bianco, o null se annullata.
 */
export function search({ fen, go = 'depth 14', multipv = 1, elo = null, skill = 20, onInfo }) {
  let cancelled = false, running = false;
  const job = async () => {
    if (cancelled) return null;
    const c = load(fen), end = terminal(c);
    if (end || !c.moves().length) return { best: null, lines: [{ ...(end || { cp: 0 }), pv: [], depth: 0 }] };
    await boot(); if (cancelled) return null;
    setOpt('MultiPV', multipv); setOpt('UCI_LimitStrength', !!elo); if (elo) setOpt('UCI_Elo', elo); setOpt('Skill Level', skill);
    const sign = c.turn() === 'w' ? 1 : -1, lines = [];
    const info = l => {
      if (!l.startsWith('info ') || !l.includes(' pv ') || / (lower|upper)bound /.test(l)) return;
      const d = +l.match(/ depth (\d+)/)[1], k = +(l.match(/ multipv (\d+)/)?.[1] || 1), s = l.match(/score (cp|mate) (-?\d+)/); if (!s) return;
      lines[k - 1] = { [s[1]]: sign * +s[2] || 0, pv: l.split(' pv ')[1].trim().split(' '), depth: d };
      if (onInfo && !cancelled) onInfo(lines.filter(Boolean), d);
    };
    listeners.add(info); running = true;
    const done = until(l => l.startsWith('bestmove'));
    post('position fen ' + fen); post('go ' + go);
    if (cancelled) post('stop');
    const b = await done; running = false; listeners.delete(info);
    if (cancelled) return null;
    const best = b.split(' ')[1];
    return { best: best === '(none)' ? null : best, lines: lines.filter(Boolean) };
  };
  const promise = chain.then(job, job); chain = promise.catch(() => { });
  return { promise, cancel() { if (!cancelled) { cancelled = true; if (running) post('stop'); } } };
}
export const analyse = o => search(o).promise;
