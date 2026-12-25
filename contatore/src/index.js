// Contatore anonimo di Arrocco. Per ogni persona conserva solo un numero casuale, il primo e l'ultimo giorno d'uso.
const ORIGINI = ['https://piopoc.github.io', 'https://appassets.androidplatform.net'];
const TABELLE = ['CREATE TABLE IF NOT EXISTS persone (id TEXT PRIMARY KEY, primo TEXT NOT NULL, ultimo TEXT NOT NULL)', 'CREATE TABLE IF NOT EXISTS alias (vecchio TEXT PRIMARY KEY, nuovo TEXT NOT NULL)', 'CREATE INDEX IF NOT EXISTS alias_nuovo ON alias (nuovo)'];
const giorno = (n = 0) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10), valido = x => typeof x === 'string' && /^[a-z0-9]{24}$/.test(x);

async function conta(db) {
  const [t, m, s] = await db.batch([db.prepare('SELECT COUNT(*) n, MIN(primo) da FROM persone'), db.prepare('SELECT COUNT(*) n FROM persone WHERE ultimo > ?').bind(giorno(30)), db.prepare('SELECT primo d, COUNT(*) n FROM persone WHERE primo > ? GROUP BY primo').bind(giorno(84))]);
  const sett = Array(12).fill(0), oggi = Date.parse(giorno()); for (const r of s.results) { const i = 11 - Math.floor((oggi - Date.parse(r.d)) / 6048e5); if (i >= 0 && i < 12) sett[i] += r.n; }
  return { totale: t.results[0].n, da: t.results[0].da, mese: m.results[0].n, settimane: sett };
}
async function segna(db, x) {
  const vero = async id => (await db.prepare('SELECT nuovo FROM alias WHERE vecchio = ?').bind(id).first())?.nuovo || id;
  const id = await vero(x.id);
  if (x.via === true) return db.batch([db.prepare('DELETE FROM persone WHERE id = ?').bind(id), db.prepare('DELETE FROM alias WHERE nuovo = ?').bind(id)]);
  const Q = [db.prepare('INSERT INTO persone (id, primo, ultimo) VALUES (?1, ?2, ?2) ON CONFLICT(id) DO UPDATE SET ultimo = ?2').bind(id, giorno())];
  // Dispositivi collegati: le schede vecchie si fondono in una e resta il primo giorno.
  for (const o of new Set((Array.isArray(x.vecchi) ? x.vecchi : []).filter(valido).slice(0, 10))) if (o !== id && await vero(o) !== id) Q.push(
    db.prepare('UPDATE persone SET primo = MIN(primo, COALESCE((SELECT primo FROM persone WHERE id = ?2), primo)) WHERE id = ?1').bind(id, o), db.prepare('DELETE FROM persone WHERE id = ?').bind(o),
    db.prepare('UPDATE alias SET nuovo = ?1 WHERE nuovo = ?2').bind(id, o), db.prepare('INSERT INTO alias (vecchio, nuovo) VALUES (?2, ?1) ON CONFLICT(vecchio) DO UPDATE SET nuovo = ?1').bind(id, o));
  return db.batch(Q);
}
const pronte = async (db, f) => { try { return await f(); } catch (e) { if (!/no such table/i.test(String(e?.message) + e?.cause)) throw e; await db.batch(TABELLE.map(q => db.prepare(q))); return f(); } };

export default {
  async fetch(req, env, ctx) {
    const o = req.headers.get('Origin'), via = new URL(req.url).pathname, H = { 'Access-Control-Allow-Origin': ORIGINI.includes(o) ? o : ORIGINI[0], Vary: 'Origin', 'X-Content-Type-Options': 'nosniff' }, dai = (x, s = 200, h = {}) => new Response(x === null ? null : JSON.stringify(x), { status: s, headers: { ...H, 'Content-Type': 'application/json', ...h } });
    try {
      if (req.method === 'GET' && via === '/') {
        const chiave = new Request(new URL('/conta', req.url)); let r = await caches.default.match(chiave), x = r && await r.json();
        if (!x) { x = await pronte(env.DB, () => conta(env.DB)); ctx.waitUntil(caches.default.put(chiave, new Response(JSON.stringify(x), { headers: { 'Cache-Control': 'public, max-age=300' } }))); }
        return dai(x, 200, { 'Cache-Control': 'public, max-age=300' });
      }
      if (req.method === 'POST' && via === '/') {
        if (!ORIGINI.includes(o)) return dai({ errore: 'origine' }, 403);
        if (env.LIMITE && !(await env.LIMITE.limit({ key: req.headers.get('CF-Connecting-IP') || '-' })).success) return dai({ errore: 'troppe richieste' }, 429);
        const t = await req.text(); let x; try { x = t.length < 1000 && JSON.parse(t); } catch { } if (!x || !valido(x.id)) return dai({ errore: 'dati' }, 400);
        await pronte(env.DB, () => segna(env.DB, x)); return new Response(null, { status: 204, headers: H });
      }
      return dai({ errore: 'non trovato' }, 404);
    } catch (e) { console.error(e); return dai({ errore: 'servizio' }, 500); }
  },
};
