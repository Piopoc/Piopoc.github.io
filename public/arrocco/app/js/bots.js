// Avversari della CPU: carattere, repertorio, forza.
import { load, pick, uciOf, clamp } from './util.js';
import { search } from './engine.js';
import { volto } from './volti.js';

const B = (id, name, elo, grp, av, bio, hi, book) => ({ id, name, elo, grp, av, bio, hi, book });
// av: il volto, vedi volti.js
export const BOTS = [
  B('nina', 'Nina', 250, 0, 'pigtails,open,bigSmile,smallRound,,rounded,,1,3,5,0', 'Ha imparato le regole ieri. Muove quello che le piace di più.', 'Ciao! Il cavallo è il mio preferito.', ['e4 e5 Qh5', 'a4', 'h3 e5 a3', 'e5', 'a5', 'h5']),
  B('tobia', 'Tobia', 400, 0, 'curlyHighTop,happy,bigSmile,smallRound,,checkered,,3,0,1,1', 'Cattura tutto ciò che vede, anche quando non dovrebbe.', 'Se posso mangiare, mangio!', ['e4 e5 Bc4 Nc6 Qf3', 'e5', 'd5']),
  B('carla', 'Zia Carla', 550, 0, 'straightBun,glasses,smile,wrinkles,,small,,0,5,4,4', 'Gioca la domenica dopo pranzo, con calma.', 'Accomodati, caro. Tocca a te?', ['e4 e5 Nf3 Nc6 Bb5', 'd4 d5 Nf3', 'e5 Nc6', 'd5']),
  B('gino', 'Gino', 700, 0, 'balding,happy,smile,mediumRound,walrus,squared,,1,1,3,3', 'Barista con una sola trappola, che prova sempre.', 'Un caffè e una partita. Occhio a f7!', ['e4 e5 Bc4 Nc6 Qh5', 'e4 e5 Bc4 Nf6 Qf3', 'e5 Nc6 Bc5', 'e5']),
  B('marta', 'Marta', 850, 0, 'long,wink,smile,smallRound,,rounded,,2,1,2,2', 'Sviluppa i pezzi in ordine, poi si distrae.', 'Prima i pezzi, poi si vede.', ['e4 e5 Nf3 Nc6 Bc4', 'e4 c5 Nf3', 'e5 Nc6 Nf6', 'd5 e6 Nf6']),
  B('elio', 'Elio', 1000, 1, 'fade,open,smirk,mediumRound,,squared,,0,3,0,0', 'Attacca appena può. Difendere lo annoia.', 'Il tuo re sta comodo? Ancora per poco.', ['e4 e5 f4', 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4', 'e4 c5 d4', 'c5 d6 Nf6', 'e5 Nc6 Nf6', 'Nf6 g6 Bg7']),
  B('bruna', 'Bruna', 1150, 1, 'curly,sleep,smile,mediumRound,,rounded,,4,0,1,3', 'Solida e paziente: aspetta il tuo errore.', 'Io non ho fretta. Tu?', ['d4 d5 Bf4', 'd4 Nf6 Bf4', 'c6 d5', 'd5 c6 Nf6', 'e6 d5']),
  B('saverio', 'Saverio', 1300, 1, 'shortComboverChops,open,smile,mediumRound,beardMustache,checkered,,1,1,3,6', 'Gioca al circolo da vent\'anni e conosce i suoi finali.', 'Al circolo il mercoledì si gioca sul serio.', ['e4 e5 Nf3 Nc6 Bb5', 'e4 c5 Nf3 d6 d4', 'e4 e6 d4 d5', 'e6 d5', 'd5 e6 Nf6 Be7', 'e5 Nc6 Nf6']),
  B('livia', 'Livia', 1450, 1, 'bobBangs,glasses,smirk,smallRound,,squared,,0,0,5,5', 'Tattica: vede le forchette a tre mosse di distanza.', 'Cerca bene: qualcosa è sempre indifeso.', ['e4 e5 Nf3 Nc6 d4', 'e4 c5 Nf3 Nc6 d4', 'e4 c6 d4 d5', 'c5 d6 cxd4 Nf6', 'Nf6 g6 Bg7 O-O']),
  B('dario', 'Dario', 1600, 1, 'buzzcut,open,smirk,mediumRound,shadow,rounded,cuffie,2,0,7,6', 'Tremila partite lampo online. Veloce e concreto.', 'Pronto? Io muovo subito.', ['e4 c5 Nf3 d6 d4 cxd4 Nxd4', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4', 'c5 Nc6 cxd4 Nf6', 'Nf6 e6 d5 Be7']),
  B('ines', 'Ines', 1800, 2, 'extraLong,open,smile,smallRound,,small,,1,4,2,2', 'Pressione costante: ti toglie una casa alla volta.', 'Spazio, poi ancora spazio.', ['d4 Nf6 c4 e6 Nc3', 'd4 d5 c4', 'c4 e5 Nc3', 'c6 d5 dxe4 Bf5', 'Nf6 e6 b6']),
  B('corrado', 'Corrado', 2000, 2, 'cap,open,frown,mediumRound,goatee,squared,,1,5,0,5', 'Candidato maestro. Non regala pedoni.', 'Ti avverto: i finali li gioco tutti.', ['e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O', 'd4 d5 c4 e6 Nc3', 'e5 Nc6 a6 Nf6', 'd5 e6 Nf6 Be7 O-O']),
  B('viola', 'Viola', 2200, 2, 'curlyBun,wink,lips,mediumRound,,rounded,,3,0,4,2', 'Calcola a lungo e sacrifica volentieri.', 'Un pezzo in meno non mi spaventa.', ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3', 'd4 Nf6 c4 g6 Nc3', 'c5 d6 cxd4 Nf6 a6', 'Nf6 g6 Bg7 O-O d6']),
  B('aldo', 'Maestro Aldo', 2400, 3, 'shortCombover,glasses,smile,wrinkles,pyramid,squared,,0,5,7,3', 'Maestro della vecchia scuola: piani semplici, tecnica pulita.', 'Prego, inizi pure. La osservo.', ['d4 d5 c4 e6 Nc3 Nf6', 'Nf3 d5 g3', 'c4 Nf6 Nc3', 'e6 d5 Nf6', 'd5 c6 Nf6 dxc4']),
  B('greta', 'Greta', 2600, 3, 'bobCut,open,frown,smallRound,,squared,,0,4,0,5', 'Grande maestro. Punisce ogni imprecisione.', 'Una sola svista e si chiude.', ['e4 e5 Nf3 Nc6 Bb5', 'd4 Nf6 c4 e6 Nc3 Bb4', 'c5 Nc6', 'e5 Nc6 Nf6']),
  B('ottavio', 'Ottavio', 2850, 3, 'shortCombover,sunglasses,smirk,mediumRound,soulPatch,squared,corona,2,0,7,4', 'Il campione della casa. Nessuno lo ha mai visto sudare.', 'Vediamo quanto resisti.', ['e4', 'd4 Nf6 c4', 'Nf3', 'c5', 'e5', 'Nf6']),
];
export const GRP = ['Principianti', 'Intermedi', 'Avanzati', 'Maestri'];
export const MOTORE = { id: 'motore', name: 'Motore', grp: 4, av: null, bio: 'Stockfish al livello che scegli tu.', hi: 'Forza impostata. Buona partita.', book: ['e4', 'd4', 'c4', 'Nf3'] };
/** Avversari costruiti altrove (specchio.js): il proprio stile. */
export const SPECIALI = {};
export const botById = (id, elo) => String(id).startsWith('io-') ? SPECIALI.io?.(id, elo) || BOTS[5] : id === 'motore' ? { ...MOTORE, elo: elo || 3190, name: elo >= 3190 ? 'Motore al massimo' : 'Motore ' + elo } : BOTS.find(b => b.id === id) || BOTS[0];

/** Parametri di gioco sotto la soglia minima di Stockfish (1320). */
export function weak(elo) {
  // correzione tarata con partite tra livelli vicini
  const K = [[250, 395], [400, 550], [550, 645], [700, 733], [850, 817], [1000, 915], [1150, 985], [1320, 1070]];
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
  if (bot.f && SPECIALI.mossa) return SPECIALI.mossa(bot, fen, hist);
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
  return volto(b.av);
}
