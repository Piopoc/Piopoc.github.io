// Avversari della CPU: carattere, repertorio, forza.
import { load, pick, uciOf, clamp } from './util.js';
import { search } from './engine.js';

const B = (id, name, elo, grp, av, bio, hi, book) => ({ id, name, elo, grp, av, bio, hi, book });
// av: pelle, capelli, colore capelli, maglia, sfondo, extra
export const BOTS = [
  B('nina', 'Nina', 250, 0, ['#f3c7a5', 'codini', '#5a3221', '#ff8f7a', '#ffd9cf', ''], 'Ha imparato le regole ieri. Muove quello che le piace di più.', 'Ciao! Il cavallo è il mio preferito.', ['e4 e5 Qh5', 'a4', 'h3 e5 a3', 'e5', 'a5', 'h5']),
  B('tobia', 'Tobia', 400, 0, ['#8d5a3a', 'ricci', '#1c1210', '#ffc247', '#ffe9b8', ''], 'Cattura tutto ciò che vede, anche quando non dovrebbe.', 'Se posso mangiare, mangio!', ['e4 e5 Bc4 Nc6 Qf3', 'e5', 'd5']),
  B('carla', 'Zia Carla', 550, 0, ['#f0c4a8', 'chignon', '#c9c4c6', '#8e6bbf', '#e6dcf6', 'occhiali'], 'Gioca la domenica dopo pranzo, con calma.', 'Accomodati, caro. Tocca a te?', ['e4 e5 Nf3 Nc6 Bb5', 'd4 d5 Nf3', 'e5 Nc6', 'd5']),
  B('gino', 'Gino', 700, 0, ['#e6b18c', 'calvo', '#6b4a35', '#3d7ea6', '#cfe5f2', 'baffi'], 'Barista con una sola trappola, che prova sempre.', 'Un caffè e una partita. Occhio a f7!', ['e4 e5 Bc4 Nc6 Qh5', 'e4 e5 Bc4 Nf6 Qf3', 'e5 Nc6 Bc5', 'e5']),
  B('marta', 'Marta', 850, 0, ['#c98e66', 'lunghi', '#2a1a17', '#2fa58e', '#cdeee6', ''], 'Sviluppa i pezzi in ordine, poi si distrae.', 'Prima i pezzi, poi si vede.', ['e4 e5 Nf3 Nc6 Bc4', 'e4 c5 Nf3', 'e5 Nc6 Nf6', 'd5 e6 Nf6']),
  B('elio', 'Elio', 1000, 1, ['#f1c9ad', 'corti', '#b5532a', '#e2574c', '#ffd8d3', ''], 'Attacca appena può. Difendere lo annoia.', 'Il tuo re sta comodo? Ancora per poco.', ['e4 e5 f4', 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4', 'e4 c5 d4', 'c5 d6 Nf6', 'e5 Nc6 Nf6', 'Nf6 g6 Bg7']),
  B('bruna', 'Bruna', 1150, 1, ['#7a4b30', 'afro', '#1a1110', '#f28c3b', '#ffe0c4', ''], 'Solida e paziente: aspetta il tuo errore.', 'Io non ho fretta. Tu?', ['d4 d5 Bf4', 'd4 Nf6 Bf4', 'c6 d5', 'd5 c6 Nf6', 'e6 d5']),
  B('saverio', 'Saverio', 1300, 1, ['#eab890', 'corti', '#3a2a24', '#4a5fa8', '#d6def5', 'barba'], 'Gioca al circolo da vent\'anni e conosce i suoi finali.', 'Al circolo il mercoledì si gioca sul serio.', ['e4 e5 Nf3 Nc6 Bb5', 'e4 c5 Nf3 d6 d4', 'e4 e6 d4 d5', 'e6 d5', 'd5 e6 Nf6 Be7', 'e5 Nc6 Nf6']),
  B('livia', 'Livia', 1450, 1, ['#f5d3bd', 'caschetto', '#1d1b2c', '#d94f8a', '#fbd3e3', 'occhiali'], 'Tattica: vede le forchette a tre mosse di distanza.', 'Cerca bene: qualcosa è sempre indifeso.', ['e4 e5 Nf3 Nc6 d4', 'e4 c5 Nf3 Nc6 d4', 'e4 c6 d4 d5', 'c5 d6 cxd4 Nf6', 'Nf6 g6 Bg7 O-O']),
  B('dario', 'Dario', 1600, 1, ['#b87c54', 'corti', '#15100f', '#23262f', '#d5d7de', 'cuffie'], 'Tremila partite lampo online. Veloce e concreto.', 'Pronto? Io muovo subito.', ['e4 c5 Nf3 d6 d4 cxd4 Nxd4', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4', 'c5 Nc6 cxd4 Nf6', 'Nf6 e6 d5 Be7']),
  B('ines', 'Ines', 1800, 2, ['#efc3a0', 'coda', '#c98b3a', '#1f8a8c', '#c6ecec', ''], 'Pressione costante: ti toglie una casa alla volta.', 'Spazio, poi ancora spazio.', ['d4 Nf6 c4 e6 Nc3', 'd4 d5 c4', 'c4 e5 Nc3', 'c6 d5 dxe4 Bf5', 'Nf6 e6 b6']),
  B('corrado', 'Corrado', 2000, 2, ['#e9bd9b', 'calvo', '#8a8286', '#7b2e3a', '#efcdd2', 'barba'], 'Candidato maestro. Non regala pedoni.', 'Ti avverto: i finali li gioco tutti.', ['e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O', 'd4 d5 c4 e6 Nc3', 'e5 Nc6 a6 Nf6', 'd5 e6 Nf6 Be7 O-O']),
  B('viola', 'Viola', 2200, 2, ['#9c6644', 'treccia', '#241310', '#7d55c7', '#e2d6f7', ''], 'Calcola a lungo e sacrifica volentieri.', 'Un pezzo in meno non mi spaventa.', ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3', 'd4 Nf6 c4 g6 Nc3', 'c5 d6 cxd4 Nf6 a6', 'Nf6 g6 Bg7 O-O d6']),
  B('aldo', 'Maestro Aldo', 2400, 3, ['#eec2a3', 'corti', '#e3dfe0', '#2f3b4c', '#d4dce6', 'occhiali baffi'], 'Maestro della vecchia scuola: piani semplici, tecnica pulita.', 'Prego, inizi pure. La osservo.', ['d4 d5 c4 e6 Nc3 Nf6', 'Nf3 d5 g3', 'c4 Nf6 Nc3', 'e6 d5 Nf6', 'd5 c6 Nf6 dxc4']),
  B('greta', 'Greta', 2600, 3, ['#f7dac6', 'caschetto', '#e8c77a', '#d8352a', '#fbd0cc', ''], 'Grande maestro. Punisce ogni imprecisione.', 'Una sola svista e si chiude.', ['e4 e5 Nf3 Nc6 Bb5', 'd4 Nf6 c4 e6 Nc3 Bb4', 'c5 Nc6', 'e5 Nc6 Nf6']),
  B('ottavio', 'Ottavio', 2850, 3, ['#d9a57e', 'corti', '#0f0c12', '#111318', '#c9c3d6', 'corona'], 'Il campione della casa. Nessuno lo ha mai visto sudare.', 'Vediamo quanto resisti.', ['e4', 'd4 Nf6 c4', 'Nf3', 'c5', 'e5', 'Nf6']),
];
export const GRP = ['Principianti', 'Intermedi', 'Avanzati', 'Maestri'];
export const MOTORE = { id: 'motore', name: 'Motore', grp: 4, av: null, bio: 'Stockfish al livello che scegli tu.', hi: 'Forza impostata. Buona partita.', book: ['e4', 'd4', 'c4', 'Nf3'] };
export const botById = (id, elo) => id === 'motore' ? { ...MOTORE, elo: elo || 3190, name: elo >= 3190 ? 'Motore al massimo' : 'Motore ' + elo } : BOTS.find(b => b.id === id) || BOTS[0];

/** Parametri di gioco sotto la soglia minima di Stockfish (1320). */
export function weak(elo) {
  // correzione tarata con partite tra livelli vicini
  const K = [[250, 380], [400, 540], [550, 640], [700, 735], [850, 830], [1000, 915], [1150, 1010], [1320, 1180]];
  let i = 1; while (i < K.length - 1 && elo > K[i][0]) i++; const [a, x] = K[i - 1], [b, y] = K[i], e = x + (y - x) * (elo - a) / (b - a);
  const t = clamp((e - 250) / 1070, 0, 1);
  return { depth: 1 + Math.round(t * 5), temp: 300 * Math.pow(1 - t, 1.6) + 42, blunder: .42 * Math.pow(1 - t, 1.8) + .025 };
}
export function choose(lines, legal, p, rnd = Math.random) {
  if (rnd() < p.blunder) return legal[Math.floor(rnd() * legal.length)];
  const s = lines.map(l => ({ u: l.pv[0], v: l.v })), top = s[0].v;
  const w = s.map(x => Math.exp(-Math.min(2500, top - x.v) / p.temp)); let r = rnd() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < s.length; i++) if ((r -= w[i]) <= 0) return s[i].u; return s[0].u;
}
/** Sceglie la mossa. hist: mosse SAN dall'inizio normale (o null). */
export function botMove(bot, fen, hist) {
  const c = load(fen), legal = c.moves({ verbose: true }), white = c.turn() === 'w';
  if (hist && hist.length < 12) {
    const opt = []; for (const line of bot.book) {
      const L = line.split(' '), w = isWhiteLine(line);
      if (w && white) { if (L.length > hist.length && hist.every((s, i) => s === L[i])) opt.push(L[hist.length]); }
      else if (!w && !white) { const mine = hist.filter((_, i) => i % 2), k = mine.length; if (k < L.length && mine.every((s, i) => s === L[i])) opt.push(L[k]); }
    }
    const ok = opt.map(s => legal.find(m => m.san.replace(/[+#]/g, '') === s)).filter(Boolean);
    if (ok.length && (bot.elo >= 700 || Math.random() < .7)) {
      const u = uciOf(pick(ok)); // controllo: la mossa di repertorio non deve perdere materiale
      const s = search({ fen, go: 'depth 8', multipv: 1 }); return { promise: s.promise.then(async r => { if (!r) return null; const c2 = load(fen); c2.move({ from: u.slice(0, 2), to: u.slice(2, 4) }); const q = await search({ fen: c2.fen(), go: 'depth 8' }).promise; if (!q) return null; const sg = white ? 1 : -1, v = e => e.mate != null ? 9999 * Math.sign(e.mate) : e.cp; return sg * (v(r.lines[0]) - v(q.lines[0])) > 110 ? r.best : u; }), cancel: s.cancel };
    }
  }
  if (bot.elo >= 1320) { const max = bot.elo >= 3190, s = search({ fen, go: max ? 'movetime 1500' : bot.elo > 2300 ? 'movetime 900' : 'movetime 500', elo: max ? null : bot.elo }); return { promise: s.promise.then(r => r?.best), cancel: s.cancel }; }
  const p = weak(bot.elo), s = search({ fen, go: 'depth ' + p.depth, multipv: Math.min(legal.length, 24) }), sg = white ? 1 : -1;
  return { promise: s.promise.then(r => r && choose(r.lines.map(l => ({ pv: l.pv, v: sg * (l.mate != null ? Math.sign(l.mate) * (3000 - Math.abs(l.mate) * 50) : l.cp) })), legal.map(uciOf), p)), cancel: s.cancel };
}
// I repertori del Nero elencano solo le sue mosse: riconoscibili dalla prima mossa.
const BL = /^(e5|d5|c5|e6|c6|a5|h5|Nf6|d6|g6)\b/; const isWhiteLine = l => !BL.test(l);

export function avatar(b) {
  if (!b || !b.av) return `<svg viewBox="0 0 64 64" class="av"><rect width="64" height="64" fill="#2b2233"/><path d="M20 47h24v5H20zM23 44l2-16h14l2 16zM21 17h5v4h4v-4h4v4h4v-4h5v9H21z" fill="#f6eef5"/><path d="M33 28h6l2 16h-8z" fill="#cdbfd0"/></svg>`;
  const [sk, hair, hc, top, bg, ex] = b.av, X = ex.split(' ');
  const back = { codini: `<circle cx="13" cy="31" r="7"/><circle cx="51" cy="31" r="7"/>`, lunghi: `<path d="M16 26c0-22 32-22 32 0v24H16z"/>`, caschetto: `<path d="M15 27c0-22 34-22 34 0v13c0 3-5 3-5 3H20s-5 0-5-3z"/>`, coda: `<path d="M44 14c14 2 12 22 6 30-3-8-6-16-10-20z"/>`, treccia: `<path d="M44 26c8 6 8 22 3 30l-6-4z"/>`, afro: `<circle cx="32" cy="23" r="20"/>`, ricci: `<circle cx="20" cy="20" r="8"/><circle cx="44" cy="20" r="8"/><circle cx="32" cy="14" r="10"/>`, chignon: `<circle cx="32" cy="8" r="7"/>` }[hair] || '';
  const front = hair === 'calvo' ? '' : { afro: `<path d="M19 25c2-9 24-9 26 0-6-5-20-5-26 0z"/>`, caschetto: `<path d="M18 29c-1-20 29-20 28 0-3-7-9-7-28 0z"/>`, ricci: `<path d="M19 26c0-14 26-14 26 0-4-6-8-3-13-5-5 2-9-1-13 5z"/>` }[hair] || `<path d="M18 28c-2-20 30-20 28 0-1-6-4-9-8-10-6 4-14 3-17 4-2 1-3 3-3 6z"/>`;
  return `<svg viewBox="0 0 64 64" class="av"><rect width="64" height="64" fill="${bg}"/><g fill="${hc}">${back}</g><path d="M8 64c0-13 11-17 24-17s24 4 24 17z" fill="${top}"/><path d="M34 47c12 0 22 5 22 17H38z" fill="#000" opacity=".12"/><path d="M26 40h12v9c-3 4-9 4-12 0z" fill="${sk}"/><path d="M26 43c3 4 9 4 12 0v3c-3 3-9 3-12 0z" fill="#000" opacity=".16"/><path d="M19 27c0-15 26-15 26 0 0 10-5 17-13 17s-13-7-13-17z" fill="${sk}"/><path d="M37 16c6 2 8 6 8 11 0 10-5 17-13 17 8-4 9-18 5-28z" fill="#000" opacity=".07"/><g fill="${hc}">${front}</g><g fill="#2a1a20"><circle cx="26.500" cy="29" r="1.700"/><circle cx="37.500" cy="29" r="1.700"/></g><path d="M28 37c2 2 6 2 8 0" stroke="#2a1a20" stroke-width="1.600" fill="none" stroke-linecap="round"/>${X.includes('occhiali') ? `<g fill="none" stroke="#2a1a20" stroke-width="1.500"><circle cx="26" cy="29" r="4.500"/><circle cx="38" cy="29" r="4.500"/><path d="M30.500 29h3"/></g>` : ''}${X.includes('baffi') ? `<path d="M25 35c3-3 5-2 7-1 2-1 4-2 7 1-3 1-5 1-7 0-2 1-4 1-7 0z" fill="${hc}"/>` : ''}${X.includes('barba') ? `<path d="M19 29c0 9 4 17 13 17s13-8 13-17c-2 5-4 6-7 6-4-1-8-1-12 0-3 0-5-1-7-6zM28 38h8c-1 3-7 3-8 0z" fill="${hc}" fill-rule="evenodd"/>` : ''}${X.includes('cuffie') ? `<path d="M17 29c-2-22 32-22 30 0" fill="none" stroke="#ff6f59" stroke-width="3"/><rect x="13.500" y="25" width="6" height="11" rx="3" fill="#ff6f59"/><rect x="44.500" y="25" width="6" height="11" rx="3" fill="#ff6f59"/>` : ''}${X.includes('corona') ? `<path d="M20 15l-2-11 8 5 6-7 6 7 8-5-2 11z" fill="#f2c230"/><path d="M33 3l5 6 8-5-2 11H34z" fill="#c9951a" opacity=".5"/>` : ''}</svg>`;
}
