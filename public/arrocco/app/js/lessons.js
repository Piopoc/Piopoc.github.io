// Percorso di studio. Tipi di passo:
// t: spiegazione {x, fen, a:frecce, h:case}   m: trova la mossa {x, fen, ok:[uci], win, hint}
// l: linea guidata {x, fen, line:SAN, n:{ply:testo}}   s: stelle {x, pc, from, star, block}
// p: problemi {x, th, min, max, n}   g: gioca contro il motore {x, fen, col, goal, elo}   q: domanda {x, o, r, w, fen}
const t = (x, fen, a = [], h = []) => ({ k: 't', x, fen, a, h });
const m = (x, fen, ok, win, hint, free) => ({ k: 'm', x, fen, ok: ok.split(' '), win, hint, free });
const l = (x, fen, line, n = {}) => ({ k: 'l', x, fen, line, n });
const s = (x, pc, from, star, block = '') => ({ k: 's', x, pc, from, star: star.split(' '), block: block ? block.split(' ') : [] });
const p = (x, th, min, max, n = 6) => ({ k: 'p', x, th, min, max, n });
const g = (x, fen, col, goal, elo = 2200) => ({ k: 'g', x, fen, col, goal, elo });
const q = (x, o, r, w, fen) => ({ k: 'q', x, o, r, w, fen });
const L = (id, name, sub, steps) => ({ id, name, sub, steps });
const ST = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export const UNITS = [
  {
    id: 'u1', name: 'Le basi', lvl: '0 – 400', sub: 'Come si muovono i pezzi e come finisce una partita', les: [
      L('torre', 'La torre', 'Dritta, senza limiti', [
        t('La **torre** si muove in linea retta: avanti, indietro e di lato, di quante case vuole. Non può saltare gli altri pezzi.', '8/8/8/8/3R4/8/8/8 w - - 0 1', ['d4d8', 'd4d1', 'd4a4', 'd4h4']),
        s('Raccogli tutte le stelle con la torre.', 'R', 'a1', 'a6 f6'), s('Meno mosse usi, meglio è.', 'R', 'e4', 'e7 b7 b2', ''), s('I pedoni bloccano la strada: aggirali.', 'R', 'a1', 'c5 h5', 'a4 c3')]),
      L('alfiere', "L'alfiere", 'Sempre in diagonale', [
        t("L'**alfiere** si muove in diagonale. Resta per tutta la partita sul colore di partenza: ecco perché ne hai due.", '8/8/8/8/3B4/8/8/8 w - - 0 1', ['d4h8', 'd4a7', 'd4g1', 'd4a1']),
        s('Raccogli le stelle.', 'B', 'c1', 'g5 d8'), s('Trova il percorso.', 'B', 'f1', 'c4 g8 h7'), s('Attento ai pedoni.', 'B', 'c1', 'a5 e5', 'd2')]),
      L('donna', 'La donna', 'La più forte', [
        t('La **donna** unisce torre e alfiere: linee rette e diagonali. È il pezzo più potente, quindi non rischiarla per niente.', '8/8/8/8/3Q4/8/8/8 w - - 0 1', ['d4d8', 'd4h8', 'd4h4', 'd4g1', 'd4d1', 'd4a1', 'd4a4', 'd4a7']),
        s('Raccogli le stelle.', 'Q', 'd1', 'h5 e8'), s('Bastano tre mosse.', 'Q', 'e2', 'a6 a1 h8'), s('Con ostacoli.', 'Q', 'd1', 'b5 g5', 'd4 c2 e2')]),
      L('re', 'Il re', 'Un passo alla volta', [
        t('Il **re** si muove di una sola casa, in ogni direzione. Non può mai andare su una casa attaccata.', '8/8/8/8/3K4/8/8/8 w - - 0 1', ['d4d5', 'd4e5', 'd4e4', 'd4e3', 'd4d3', 'd4c3', 'd4c4', 'd4c5']),
        s('Accompagna il re.', 'K', 'e1', 'e3 g4'), m('Il re nero può essere sfiorato? No: i due re non possono mai stare vicini. Cattura la torre indifesa.', '7k/8/8/8/8/3r4/4K3/8 w - - 0 1', 'e2d3', 'Giusto: anche il re cattura, se la casa non è difesa.', 'La torre in d3 non è protetta da nessuno.')]),
      L('cavallo', 'Il cavallo', "L'unico che salta", [
        t('Il **cavallo** si muove a L: due case in una direzione e una di lato. È il solo pezzo che salta gli altri.', '8/8/8/8/3N4/8/8/8 w - - 0 1', ['d4e6', 'd4f5', 'd4f3', 'd4e2', 'd4c2', 'd4b3', 'd4b5', 'd4c6']),
        s('Raccogli le stelle.', 'N', 'b1', 'c3 e4'), s('Un giro più lungo.', 'N', 'g1', 'e2 f4 g6'), s('Salta i pedoni.', 'N', 'e4', 'f6 g4 e5', 'e3 d4 f4 d5'), t('A ogni mossa il cavallo **cambia colore** di casa. Da una casa chiara attacca solo case scure.', '8/8/8/8/3N4/8/8/8 w - - 0 1', [], ['e6', 'f5', 'f3', 'e2', 'c2', 'b3', 'b5', 'c6'])]),
      L('pedone', 'Il pedone', 'Avanti, ma cattura di lato', [
        t('Il **pedone** avanza di una casa, o di due dalla posizione iniziale. Cattura solo in diagonale e non torna mai indietro.', '8/8/8/3p1p2/4P3/8/PP6/8 w - - 0 1', ['e4d5', 'e4f5', 'a2a4', 'b2b3']),
        m('Cattura con il pedone.', '4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1', 'e4d5', 'Esatto: sempre in diagonale.', 'Il pedone cattura di lato, non davanti.'),
        m("Quando arriva in fondo si **promuove**: diventa donna, torre, alfiere o cavallo. Promuovi!", '8/3P4/8/8/k7/8/8/4K3 w - - 0 1', 'd7d8q', 'Quasi sempre conviene la donna.', 'Porta il pedone in d8 e scegli la donna.')]),
      L('scacco', 'Scacco', 'Il re è attaccato', [
        t("Quando il re è attaccato si dice **scacco**. Bisogna rimediare subito, in uno di tre modi: spostare il re, bloccare, oppure catturare chi attacca.", '4k3/8/8/8/8/8/4R3/4K3 b - - 0 1', ['e2e8']),
        m('Sei sotto scacco. **Cattura** il pezzo che attacca.', '4k3/8/8/8/4r3/2N5/3P1P2/3QK3 w - - 0 1', 'c3e4', 'Il modo migliore, quando si può.', 'Il cavallo arriva in e4?'),
        m('Ora **blocca** lo scacco con un pezzo.', '4r1k1/8/8/8/8/8/3P1P2/3QKB2 w - - 0 1', 'f1e2 d1e2', 'Il pezzo in mezzo protegge il re.', "Metti qualcosa in e2."),
        m('Qui puoi solo **scappare**.', '6k1/8/8/8/8/8/r7/3K4 w - - 0 1', 'ANY', 'Bene. Un re in fuga cerca sempre una casa non attaccata.', 'Aspetta: sei sotto scacco? Muovi il re in una casa sicura.')]),
      L('matto', 'Scacco matto', 'Lo scopo del gioco', [
        t('**Scacco matto**: il re è attaccato e non può scappare, né bloccare, né catturare. La partita finisce lì.', '4R1k1/5ppp/8/8/8/8/8/6K1 b - - 0 1', ['e8g8'], ['f8', 'h8']),
        m('Dai matto in una mossa.', '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', 'a1a8', 'Matto! I pedoni neri chiudono il loro stesso re.', "Porta la torre sull'ultima traversa."),
        m('Matto con donna e re.', '6k1/8/6K1/8/8/8/8/1Q6 w - - 0 1', 'b1b8', 'Il re toglie le case di fuga, la donna dà scacco.', 'Serve uno scacco dal fondo.'),
        m('Il **bacio della donna**: vicina al re e protetta.', '7k/8/5K2/8/8/8/6Q1/8 w - - 0 1', 'g2g7', 'La donna in g7 è difesa dal re: nessuna via di uscita.', 'Avvicina la donna, difesa dal re.'),
        p('Ancora qualche matto in una mossa.', 'mateIn1', 0, 700, 6)]),
      L('stallo', 'Stallo e patta', 'Quando nessuno vince', [
        t("**Stallo**: chi deve muovere non è sotto scacco ma non ha mosse legali. È patta, anche se l'altro ha una donna in più!", '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', [], ['g8', 'h7', 'g7']),
        m('Stai stravincendo. Dai matto senza fare stallo.', '7k/8/6K1/8/8/8/8/5Q2 w - - 0 1', 'f1f8 f1a1', 'Perfetto. Con la donna in f7 sarebbe stato stallo.', 'Serve uno scacco: Df7 non lo dà.'),
        q('Quale di queste situazioni NON è patta?', ['La stessa posizione si ripete tre volte', 'Restano solo i due re', "Un giocatore ha la donna e l'altro solo pedoni", 'Cinquanta mosse senza catture né mosse di pedone'], 2, 'Il vantaggio di materiale non basta: ma la partita continua, non è patta.')]),
      L('speciali', 'Mosse speciali', 'Arrocco e presa al varco', [
        t("L'**arrocco** muove re e torre insieme: il re fa due passi verso la torre, che gli passa accanto. Serve a mettere il re al sicuro.", 'r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1', ['e1g1', 'e1c1']),
        m('Arrocca corto.', 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', 'e1g1', 'Re al sicuro e torre in gioco con una mossa sola.', 'Trascina il re da e1 a g1.'),
        q("Quando NON puoi arroccare?", ['Se il re si è già mosso', 'Se il re è sotto scacco', 'Se il re attraversa una casa attaccata', 'In tutti questi casi'], 3, 'Valgono tutte: re e torre mai mossi, niente scacco, nessuna casa attaccata sul percorso del re.'),
        t('**Presa al varco** (en passant): se un pedone avversario avanza di due case e finisce accanto al tuo, puoi catturarlo come se avesse fatto un passo solo. Vale solo alla mossa subito dopo.', '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', ['e5d6'], ['d5']),
        m('Prendi al varco.', '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', 'e5d6', 'Il pedone in d5 sparisce anche se sei arrivato in d6.', 'Muovi il pedone in d6.')]),
      L('valori', 'Quanto valgono', 'Contare il materiale', [
        t('Per decidere gli scambi serve un metro: **pedone 1**, **cavallo 3**, **alfiere 3**, **torre 5**, **donna 9**. Il re non ha prezzo.', ST),
        q('Ti offrono di scambiare la tua torre con un loro alfiere e un pedone. Com\'è?', ['Guadagno', 'Pari', 'Perdo materiale'], 2, 'Dai 5 e ricevi 4: di solito non conviene.'),
        m('Cattura il pezzo che vale di più.', '3qk3/8/8/8/2r5/1P6/8/3RK3 w - - 0 1', 'd1d8', 'Nove punti con una torre. Il re riprende, ma ne hai guadagnati quattro.', 'Conta: cosa vale di più, torre o donna?')]),
      L('notazione', 'Leggere le mosse', 'La notazione algebrica', [
        t('Ogni casa ha un nome: **lettera** della colonna e **numero** della traversa. La casa evidenziata è e4.', '8/8/8/8/8/8/8/8 w - - 0 1', [], ['e4']),
        t('I pezzi hanno una lettera: **R** re, **D** donna, **T** torre, **A** alfiere, **C** cavallo. Il pedone non ne ha. **x** è una cattura, **+** scacco, **#** matto, **O-O** arrocco.', '4k3/8/8/8/8/5N2/8/4K3 w - - 0 1', ['f3e5']),
        m('Gioca **Cf3**.', ST, 'g1f3', 'Esatto: cavallo in f3.', 'C è il cavallo.'), m('Gioca **e4**.', ST, 'e2e4', 'Senza lettera è un pedone.', 'Un pedone va in e4.'),
        q('Cosa vuol dire Txd8+?', ['Donna in d8 e scacco', 'Torre cattura in d8 e dà scacco', 'Torre in d8, matto'], 1, 'T torre, x cattura, d8 la casa, + scacco.')]),
    ],
  },
  {
    id: 'u2', name: 'Primi passi', lvl: '400 – 800', sub: 'Non regalare pezzi, aprire bene, dare matto', les: [
      L('indifesi', 'Pezzi indifesi', "L'abitudine più importante", [
        t("Sotto i 1000 punti quasi tutte le partite si decidono così: qualcuno lascia un pezzo **senza difesa**. Prima di ogni mossa guarda cosa puoi prendere e cosa possono prenderti.", 'r1bqkb1r/pppp1ppp/2n5/4p3/4n3/3B1N2/PPPP1PPP/RNBQ1RK1 w kq - 0 5', ['d3e4'], ['e4']),
        m('Prendi il cavallo che non è difeso.', 'r1bqkb1r/pppp1ppp/2n5/4p3/4n3/3B1N2/PPPP1PPP/RNBQ1RK1 w kq - 0 5', 'd3e4', 'Un pezzo intero in cambio di un pedone. Partite intere si decidono così.', 'Il cavallo in e4 è attaccato dal tuo alfiere e nessuno lo difende.'),
        m('Il Nero minaccia un tuo pezzo. Salvalo.', 'r1bqkbnr/2pp1ppp/p1n5/1p2p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1 w kq - 0 5', 'c4b3 c4d5', 'Bene. Chiediti sempre: cosa vuole il mio avversario?', "Il pedone b5 attacca l'alfiere: portalo dove resta attivo.", true),
        p('Trova il pezzo indifeso.', 'hangingPiece', 0, 1000, 8)]),
      L('contare', 'Contare attacco e difesa', 'Quando una cattura conviene', [
        t('Su una casa contesa conta **quanti attaccano** e **quanti difendono**. Se gli attaccanti sono di più, di solito vinci qualcosa.', '3r2k1/3r1ppp/8/3p4/8/8/3R1PPP/3R2K1 w - - 0 1', ['d2d5', 'd7d5'], ['d5']),
        q('Due torri attaccano il pedone d5 e due torri lo difendono. Conviene prenderlo?', ['Sì, vinco un pedone', 'No, perdo una torre per un pedone'], 1, 'Alla fine degli scambi cattura per ultimo il difensore: hai dato 10 e preso 6.', '3r2k1/3r1ppp/8/3p4/8/8/3R1PPP/3R2K1 w - - 0 1'),
        m('Ora gli attaccanti sono tre, i difensori due. Cattura con il pezzo giusto.', '3r2k1/3r1ppp/8/3p4/8/2N5/3R1PPP/3R2K1 w - - 0 1', 'c3d5', 'Prima il pezzo che vale meno: così rischi il minimo.', 'Comincia sempre dal pezzo meno prezioso.')]),
      L('principi', "I principi dell'apertura", 'Cosa fare nelle prime dieci mosse', [
        t('Tre obiettivi: **occupa il centro**, **sviluppa** cavalli e alfieri, **arrocca**. Le quattro case centrali sono e4, d4, e5, d5.', ST, ['e2e4', 'd2d4'], ['e4', 'd4', 'e5', 'd5']),
        l('Gioca le mosse naturali per il Bianco.', ST, 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O', { 0: 'Il pedone in e4 apre la strada a donna e alfiere.', 2: 'Il cavallo esce e attacca e5.', 4: "L'alfiere punta f7, il punto debole del Nero.", 6: 'Prepara d4 e lascia una casa di ritirata.', 8: 'Difende e4 con calma.', 10: 'Re al sicuro. In sei mosse sei già pronto a giocare.' }),
        q('Quale mossa va contro i principi?', ['Cf3 alla seconda mossa', 'Muovere la donna quattro volte in apertura', 'Arroccare alla sesta mossa', 'Sviluppare un alfiere'], 1, "La donna uscita presto viene inseguita dai pezzi avversari, che intanto si sviluppano.")]),
      L('barbiere', 'Il matto del barbiere', 'Conoscerlo per non subirlo', [
        t('Donna e alfiere puntano **f7**, difeso solo dal re. È la trappola più comune tra principianti.', 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3', ['h5f7', 'c4f7'], ['f7']),
        m('Sei il Nero. Difenditi dal matto in f7.', 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3', 'g7g6 d8e7 d8f6', 'Bene: g6 è la più comoda, perché scaccia anche la donna.', 'Attacca la donna, o difendi f7.'),
        m('La donna si è spostata in f3 e minaccia ancora matto. Sviluppa difendendo.', 'r1bqkbnr/pppp1p1p/2n3p1/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR b KQkq - 1 4', 'g8f6 d8f6', 'Cf6 blocca la donna e sviluppa: stai già meglio.', 'Un cavallo può mettersi sulla colonna f.'),
        m("Se invece l'avversario non se ne accorge…", 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', 'h5f7', 'Matto! Ma contro chi lo conosce non funziona: non basarci il tuo gioco.', 'La donna cattura in f7.')]),
      L('scala', 'Matto con due torri', 'La scala', [
        t('Due torri danno matto da sole: una **taglia** una traversa, l\'altra dà scacco su quella dopo. Come salire una scala.', '8/8/8/4k3/8/7R/6R1/K7 w - - 0 1', ['g2g4', 'h3h5']),
        l('Segui la tecnica.', '8/8/8/8/4k3/7R/6R1/K7 w - - 0 1', 'Ra2 Kd4 Ra4+ Kc5 Rh5+ Kb6', { 0: 'La torre si allontana dal re e resta pronta.', 2: 'Scacco: il re deve salire di una traversa.', 4: 'Di nuovo, con l\'altra torre.' }),
        m('Dai matto.', '3k4/7R/R7/8/8/8/8/K7 w - - 0 1', 'a6a8', 'La torre in h7 taglia la settima, quella in a8 dà matto.', 'Quale torre è libera di dare scacco in ottava?'),
        g('Ora da solo: dai matto con le due torri.', '8/8/8/3k4/8/8/8/RR2K3 w - - 0 1', 'w', 'win')]),
      L('kq', 'Matto con re e donna', 'Il più utile di tutti', [
        t("La donna **stringe la gabbia** restando a distanza di cavallo dal re avversario. Quando il re è sul bordo, porta il tuo.", '8/8/8/3k4/8/4Q3/8/4K3 w - - 0 1', [], ['a5', 'b5', 'c5', 'd5']),
        q('Qual è il pericolo principale?', ['Perdere la donna', 'Lo stallo', 'Finire il tempo'], 1, "Con il re nell'angolo e la donna troppo vicina, l'altro resta senza mosse."),
        m('Il re nero è sul bordo. Matto in una.', '4k3/8/4K3/8/8/8/8/Q7 w - - 0 1', 'a1a8 a1h8', 'I due re di fronte e uno scacco laterale: schema da ricordare.', 'Scacco dal lato.'),
        g('Dai matto partendo dal centro.', '8/8/8/3k4/8/8/8/Q3K3 w - - 0 1', 'w', 'win')]),
      L('kr', 'Matto con re e torre', 'La gabbia', [
        t('La torre chiude il re in un rettangolo. Il tuo re avanza; quando i due re sono **di fronte**, dai scacco e il rettangolo si stringe.', '8/8/8/3k4/R7/3K4/8/8 w - - 0 1', ['a4a5'], ['d5', 'd3']),
        m('I re sono di fronte. Stringi la gabbia.', '8/8/8/3k4/8/3K4/8/R7 w - - 0 1', 'a1a5', 'Il re nero deve arretrare di una traversa.', 'Scacco di lato.'),
        m("Il re non è di fronte: fai una **mossa d'attesa** con la torre, senza perdere la traversa.", '2k5/R7/3K4/8/8/8/8/8 w - - 0 1', 'd6c6 a7h7 a7g7 a7f7', "Ora è il Nero a dover muovere e la rete si chiude.", 'Tieni la torre sulla settima, oppure prendi l\'opposizione.', true),
        g('Dai matto con re e torre. Hai cinquanta mosse.', '8/8/8/3k4/8/8/8/R3K3 w - - 0 1', 'w', 'win')]),
      L('matto1', 'Allenamento: matto in 1', "Veder subito il colpo finale", [
        t("Il metodo: guarda **tutti gli scacchi** possibili, poi controlla se il re ha una casa, un difensore o una cattura.", '6k1/pp3ppp/8/8/8/8/PP3PPP/3R2K1 w - - 0 1', ['d1d8']), p('Dieci matti in una mossa.', 'mateIn1', 600, 1100, 10)]),
    ],
  },
  {
    id: 'u3', name: 'Tattica essenziale', lvl: '800 – 1200', sub: 'I colpi che decidono la maggior parte delle partite', les: [
      L('forchetta', 'La forchetta', 'Un pezzo, due bersagli', [
        t('La **forchetta** attacca due pezzi insieme: l\'avversario può salvarne uno solo. Il cavallo è lo specialista.', '4k3/8/8/1q1N4/8/8/8/4K3 w - - 0 1', ['d5c7', 'c7e8', 'c7b5']),
        m('Fai la forchetta a re e torre.', 'r3k3/ppp2ppp/8/3N4/8/8/PPP2PPP/4K3 w - - 0 1', 'd5c7', 'Scacco e torre: il re si sposta e tu prendi in a8.', 'Il cavallo arriva in c7 con scacco.'),
        m('Anche i pedoni fanno forchette.', '4k3/8/8/2n1n3/8/8/3P4/4K3 w - - 0 1', 'd2d4', 'Due cavalli attaccati da un pedone.', 'Spingi il pedone di due.'),
        m('La donna dà scacco e guarda un pezzo indifeso.', '4k3/pp3ppp/8/7r/8/8/PP3PPP/3Q2K1 w - - 0 1', 'd1h5', 'Trabocchetto: qui si poteva semplicemente catturare! Guarda sempre prima le catture.', 'Prima di cercare una forchetta, controlla le catture.'),
        p('Forchette da trovare.', 'fork', 600, 1200, 8)]),
      L('inchiodatura', "L'inchiodatura", 'Il pezzo che non può muoversi', [
        t("Un pezzo è **inchiodato** se spostandosi scopre qualcosa di più prezioso. Se dietro c'è il re, è inchiodato del tutto.", '4k3/8/2n5/1B6/8/8/8/4K3 w - - 0 1', ['b5e8'], ['c6']),
        m('Inchioda il cavallo al re.', 'r1bqkbnr/ppp2ppp/2np4/4p3/3PP3/5N2/PPP2PPP/RNBQKB1R w KQkq - 0 4', 'f1b5', "Il cavallo c6 non può più muoversi.", "L'alfiere trova la diagonale verso il re.", true),
        m('Un pezzo inchiodato va **attaccato ancora**, meglio con un pedone.', '4k3/pp3ppp/2n5/1B6/3P4/8/PPP2PPP/4K3 w - - 0 1', 'd4d5', 'Il cavallo non può scappare: lo vinci.', 'Usa il pedone d.'),
        p('Problemi con inchiodature.', 'pin', 700, 1300, 8)]),
      L('infilata', "L'infilata", "L'inchiodatura al contrario", [
        t("Nell'**infilata** il pezzo prezioso sta davanti: deve spostarsi e lascia quello dietro.", '8/8/8/q2k4/8/8/8/4K2R w - - 0 1', ['h1h5']),
        m('Il re è davanti alla donna. Infilala.', '7K/8/8/8/1q1k4/8/8/7R w - - 0 1', 'h1h4', 'Il re deve muoversi e la donna cade.', 'Scacco lungo la quarta traversa.'),
        p('Infilate da trovare.', 'skewer', 700, 1400, 8)]),
      L('scoperta', 'Attacco di scoperta', 'Due minacce in una mossa', [
        t('Un pezzo si sposta e **libera la linea** di un altro. Se quello che si muove crea un\'altra minaccia, è difficilissimo difendersi.', '3qk3/8/8/3B4/8/8/8/3RK3 w - - 0 1', ['d5f7', 'd1d8']),
        m('Muovi l\'alfiere con scacco e scopri la torre sulla donna.', '3qk3/pp6/8/8/8/3B4/PP6/3RK3 w - - 0 1', 'd3g6 d3b5', 'Il Nero deve parare lo scacco, poi prendi la donna.', "L'alfiere deve dare scacco."),
        p('Attacchi di scoperta.', 'discoveredAttack', 700, 1400, 8)]),
      L('corridoio', 'Matto del corridoio', 'Re chiuso dai suoi pedoni', [
        t('Il re arroccato dietro tre pedoni non ha aria: una torre in fondo è matto. Rimedio: una mossa di pedone, la **finestrella**.', '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', ['d1d8'], ['f8', 'h8']),
        m('L\'ottava è difesa da una torre. Sfondala.', '2r3k1/5ppp/8/8/8/8/2R2PPP/2R3K1 w - - 0 1', 'c2c8', 'Due attaccanti contro un solo difensore: catturi e dai matto.', 'Conta attaccanti e difensori su c8.'),
        m('Tocca a te difenderti: dai aria al re.', '3r2k1/5ppp/8/8/8/1P6/P1R2PPP/6K1 w - - 0 1', 'h2h3 g2g3 h2h4 g2g4 f2f3 f2f4 g1f1', 'Finestrella aperta. Minaccia sparita.', 'Un pedone davanti al re, un passo avanti.', true),
        p('Matti del corridoio.', 'backRankMate', 700, 1300, 8)]),
      L('difensore', 'Eliminare il difensore', 'Togli il sostegno', [
        t("Se un pezzo è difeso da uno solo, attacca o cattura **chi lo difende**.", '6k1/3b1ppp/5n2/6B1/8/8/5PPP/3R2K1 w - - 0 1', ['f6d7', 'd1d7', 'g5f6'], ['d7']),
        m("Il cavallo f6 è l'unico difensore dell'alfiere in d7. Agisci.", '6k1/3b1ppp/5n2/6B1/8/8/5PPP/3R2K1 w - - 0 1', 'g5f6', "Se il Nero riprende, l'alfiere d7 resta solo e lo prendi.", 'Cattura il difensore.'),
        p('Catture del difensore.', 'capturingDefender', 700, 1500, 6)]),
      L('matto2', 'Matto in due mosse', 'Scacco, risposta, matto', [
        t('Cerca prima le mosse **forzanti**: scacchi, catture, minacce. Meno risposte ha l\'avversario, più è facile calcolare.', '6k1/5ppp/8/8/8/8/1Q3PPP/1R4K1 w - - 0 1', ['b2b8']),
        l('Un matto in due con sacrificio.', '3r2k1/5ppp/8/8/8/8/1Q3PPP/1R4K1 w - - 0 1', 'Qb8 Rxb8 Rxb8#', { 0: 'La donna attira la torre fuori posto.', 2: 'La seconda torre chiude i conti.' }),
        p('Matti in due.', 'mateIn2', 700, 1300, 10)]),
    ],
  },
  {
    id: 'u4', name: 'Finali di pedoni', lvl: '900 – 1300', sub: 'Pochi pezzi, regole precise', les: [
      L('quadrato', 'La regola del quadrato', 'Il re arriva in tempo?', [
        t('Disegna un **quadrato** dal pedone alla casa di promozione. Se il re avversario ci entra alla sua mossa, prende il pedone.', '8/8/8/1P6/5k2/8/8/7K b - - 0 1', ['b5b8', 'b5e5'], ['b5', 'e5', 'e8', 'b8']),
        q('Muove il Nero. Riesce a fermare il pedone b5?', ['Sì, entra nel quadrato', 'No, è troppo lontano'], 0, 'Da f4 il re va in e5, dentro il quadrato.', '8/8/8/1P6/5k2/8/8/7K b - - 0 1'),
        m('Sei il Nero: entra nel quadrato.', '8/8/8/1P6/5k2/8/8/7K b - - 0 1', 'f4e5', 'Unica mossa. Il re raggiunge il pedone.', 'Verso il pedone, in diagonale.'),
        m('Muove il Bianco e il re nero è fuori dal quadrato. Corri.', '8/8/8/1P6/6k1/8/8/7K w - - 0 1', 'b5b6', 'Nessuno ti prende più.', 'Spingi!')]),
      L('opposizione', "L'opposizione", 'Il duello dei re', [
        t('Due re di fronte con una casa in mezzo sono in **opposizione**. Chi deve muovere è costretto a cedere il passo.', '8/8/4k3/8/4K3/4P3/8/8 b - - 0 1', [], ['e6', 'e4']),
        m("Prendi l'opposizione.", '8/8/4k3/8/8/4K3/4P3/8 w - - 0 1', 'e3e4', 'Ora è il re nero a dover arretrare.', 'Mettiti di fronte al re, con una casa in mezzo.'),
        l('Accompagna il pedone con il re davanti.', '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1', 'Kd6 Kd8 e6 Ke8 e7 Kf7 Kd7', { 0: 'Il re va di lato per far passare il pedone.', 2: 'Il pedone avanza senza dare scacco.', 4: 'Il re nero deve uscire.', 6: 'Il re controlla e8: il pedone si promuove.' }),
        g('Promuovi e dai matto.', '8/8/4k3/8/8/4K3/4P3/8 w - - 0 1', 'w', 'win')]),
      L('casechiave', 'Le case chiave', 'Dove deve arrivare il re', [
        t('Per un pedone in quarta le **case chiave** sono le tre case due traverse più avanti. Se il tuo re ne occupa una, vinci sempre.', '8/8/8/8/4P3/8/8/4K2k w - - 0 1', [], ['d6', 'e6', 'f6']),
        q('Pedone e re contro re: cosa conta di più?', ['Spingere subito il pedone', 'Portare il re davanti al pedone'], 1, 'Il re apre la strada, il pedone segue.'),
        g('Vinci: prima il re, poi il pedone.', '8/4k3/8/8/4K3/8/4P3/8 w - - 0 1', 'w', 'win')]),
      L('difesapatta', 'Difendere e pattare', 'Quando hai un pedone in meno', [
        t("In difesa tieni il re **davanti al pedone**. Quando devi arretrare, vai dritto indietro: così al momento giusto prendi l'opposizione.", '4k3/8/8/4P3/4K3/8/8/8 b - - 0 1', [], ['e8', 'e7']),
        m('Sei il Nero. Una sola casa salva la patta.', '8/4k3/4P3/4K3/8/8/8/8 b - - 0 1', 'e7e8', "Dritto indietro! Se il re bianco avanza, gli vai di fronte.", 'Dritto indietro, non di lato.'),
        g('Tieni la patta.', '8/4k3/8/4PK2/8/8/8/8 b - - 0 1', 'b', 'draw', 2400)]),
      L('torrepedone', 'Il pedone di torre', "L'eccezione", [
        t('Con un pedone sulla colonna a o h spesso è **patta**: basta che il re difensore arrivi nell\'angolo.', 'k7/8/8/P7/K7/8/8/8 w - - 0 1', [], ['a8', 'b8', 'b7', 'a7']),
        q('Il re nero è in a8, il pedone bianco in a5. Il Bianco può vincere?', ['Sì, con pazienza', 'No, è patta'], 1, "Il re nero oscilla tra a8 e b8: o resta lì, o è stallo."),
        g('Tieni la patta con il Nero.', '1k6/8/8/P7/K7/8/8/8 b - - 0 1', 'b', 'draw', 2400)]),
      L('passato', 'Il pedone passato', 'Lontano è meglio', [
        t('Un pedone **passato** non ha pedoni avversari davanti né ai lati. Più è lontano dai re, più distrae.', '8/5k2/5p2/P4P2/5K2/8/8/8 w - - 0 1', ['a5a8']),
        q('A cosa serve il passato lontano in questa posizione?', ['Solo a promuovere', "Ad attirare il re nero lontano dai suoi pedoni"], 1, 'Mentre il re nero rincorre a5, il tuo prende f6 e vince.', '8/5k2/5p2/P4P2/5K2/8/8/8 w - - 0 1'),
        g('Dimostralo.', '8/5k2/5p2/P4P2/5K2/8/8/8 w - - 0 1', 'w', 'win'), p('Finali di pedoni.', 'pawnEndgame', 700, 1400, 6)]),
    ],
  },
  {
    id: 'u5', name: 'Strategia', lvl: '1200 – 1600', sub: 'Cosa fare quando non c\'è nulla da catturare', les: [
      L('peggiore', 'Il pezzo peggiore', 'Il piano più semplice che esista', [
        t('Non sai cosa fare? Trova il tuo **pezzo peggiore** e miglioralo. Qui la torre in a1 dorme.', 'r4rk1/pp3ppp/2p1b3/8/8/P1P2B2/1P3PPP/R4RK1 w - - 0 1', ['a1d1', 'f1e1'], ['a1']),
        m('Metti in gioco una torre.', 'r4rk1/pp3ppp/2p1b3/8/8/P1P2B2/1P3PPP/R4RK1 w - - 0 1', 'a1d1 f1e1 f1d1 a1e1', 'Le torri vogliono colonne aperte.', 'Colonna d o colonna e.', true),
        q('Quale domanda ti fai per prima quando la posizione è tranquilla?', ['Dove posso attaccare subito?', 'Qual è il mio pezzo meno attivo?', 'Quanto tempo mi resta?'], 1, 'Un pezzo migliorato alla volta: è già un piano.')]),
      L('avamposto', 'Case deboli e avamposti', 'Una casa per il cavallo', [
        t("Una casa che nessun pedone avversario può più controllare è **debole**. Se un tuo pedone la sostiene, è un **avamposto**.", 'r2q1rk1/pp3ppp/3p4/2p1p3/4P3/2NP4/PPP2PPP/R2Q1RK1 w - - 0 1', ['c3d5'], ['d5']),
        m("Occupa l'avamposto.", 'r2q1rk1/pp3ppp/3p4/2p1p3/4P3/2NP4/PPP2PPP/R2Q1RK1 w - - 0 1', 'c3d5', 'In d5 il cavallo non può essere scacciato da pedoni.', 'Quale casa al centro nessun pedone nero controlla?'),
        q('Come si crea una casa debole?', ['Spingendo pedoni che poi non possono tornare indietro', 'Arroccando', 'Scambiando le donne'], 0, 'Ogni spinta di pedone lascia dietro di sé delle case: pensaci prima.')]),
      L('colonne', 'Colonne aperte e settima', 'La casa delle torri', [
        t('Una torre su una **colonna aperta** punta alla **settima traversa**, dove attacca i pedoni da dietro e chiude il re.', '6k1/pp3ppp/8/8/8/8/PP3PPP/3R2K1 w - - 0 1', ['d1d7'], ['a7', 'b7', 'f7', 'g7', 'h7']),
        m('Invadi.', '6k1/pp3pp1/7p/8/8/7P/PP3PP1/3R2K1 w - - 0 1', 'd1d7', 'Attacchi subito b7 e tieni il re in ottava.', 'Settima traversa.'),
        m('Prima di entrare, a volte bisogna **raddoppiare** o conquistare la colonna. Contendi la colonna aperta.', 'r5k1/pp3ppp/8/8/8/8/PP3PPP/R5K1 w - - 0 1', 'a1d1 a1e1 a1c1', 'Chi arriva per primo sulla colonna la controlla.', 'Colonna c, d o e.', true),
        p('Finali di torre: usa la settima.', 'rookEndgame', 1000, 1600, 6)]),
      L('alfieri', 'Alfiere buono e cattivo', 'Il colore dei pedoni', [
        t("Un alfiere è **cattivo** se i tuoi pedoni stanno sulle case del suo colore: gli chiudono la strada. Qui l'alfiere nero in d7 guarda solo i propri pedoni.", '6k1/3b1ppp/4p3/3pP3/3P4/3B4/5PPP/6K1 w - - 0 1', [], ['d7', 'e6', 'd5', 'f7']),
        q('Hai un alfiere campo chiaro. Dove metti i pedoni?', ['Su case chiare, per difenderli', 'Su case scure, per liberare le diagonali'], 1, "Regola generale: pedoni sul colore opposto all'alfiere."),
        q('Quale scambio cerchi se il tuo alfiere è cattivo?', ['Il mio alfiere cattivo per il loro pezzo buono', 'Le donne, sempre', 'Nessuno'], 0, 'Liberati dei tuoi pezzi peggiori scambiandoli con i loro migliori.')]),
      L('struttura', 'La struttura dei pedoni', 'Isolati, doppiati, arretrati', [
        t('**Isolato**: nessun pedone amico sulle colonne accanto. La casa davanti a lui è ottima per un pezzo che lo blocca.', '6k1/pp3ppp/8/3p4/8/8/PP3PPP/6K1 w - - 0 1', [], ['d5', 'd4']),
        t('**Doppiati**: due pedoni sulla stessa colonna, poco mobili. In cambio spesso aprono una colonna per la torre.', '6k1/ppp2ppp/2p5/8/8/8/PPPP1PPP/6K1 w - - 0 1', [], ['c7', 'c6']),
        t('**Arretrato**: rimasto indietro, non può avanzare senza essere preso. È un bersaglio sulla colonna semiaperta.', '6k1/1p3ppp/p2p4/4p3/4P3/2N5/PPP2PPP/6K1 w - - 0 1', [], ['d6']),
        q('Come si gioca contro un pedone isolato?', ['Si blocca con un pezzo e si scambiano i pezzi leggeri', 'Si evita ogni scambio', 'Si ignora'], 0, 'Con pochi pezzi il pedone isolato diventa solo una debolezza.', '6k1/pp3ppp/8/3p4/8/8/PP3PPP/6K1 w - - 0 1')]),
      L('scambi', "L'arte degli scambi", 'Cosa cambiare e quando', [
        t('In **vantaggio di materiale** scambia i pezzi, non i pedoni. In svantaggio fai il contrario: scambia pedoni e tieni i pezzi.', '3r2k1/pp3ppp/8/8/8/8/PP3PPP/2BR2K1 w - - 0 1', ['d1d8']),
        m('Hai un alfiere in più. Semplifica.', '3r2k1/pp3ppp/8/8/8/8/PP3PPP/2BR2K1 w - - 0 1', 'd1d8', 'Senza torri il pezzo in più decide da solo.', 'Scambia le torri.', true),
        q('Con poco spazio e pezzi ammassati conviene…', ['scambiare qualche pezzo', 'evitare gli scambi'], 0, 'In poco spazio, meno pezzi significa più respiro.'),
        g('Converti il vantaggio.', '3r2k1/pp3ppp/8/8/8/8/PP3PPP/2BR2K1 w - - 0 1', 'w', 'win', 1700)]),
      L('attacco', 'Attaccare il re', 'Più attaccanti che difensori', [
        t("L'attacco riesce se porti **più pezzi** di quanti ne ha la difesa. Con arrocchi opposti si corre: pedoni avanti.", 'r1bq1rk1/ppp2ppp/2np1n2/4p1B1/2B1P3/2NP4/PPPQ1PPP/2KR2NR w - - 0 1', ['h2h4', 'g2g4'], ['f6', 'g7', 'h7']),
        q('Quando è meglio NON attaccare?', ['Quando il centro è chiuso', 'Quando il centro è aperto e il tuo re è esposto', 'Quando hai più pezzi vicino al re'], 1, "Un attacco sul lato si para con un contrattacco al centro."),
        p('Attacchi sul lato di re.', 'kingsideAttack', 900, 1600, 8)]),
    ],
  },
  {
    id: 'u6', name: 'Tattica avanzata', lvl: '1400 – 1800', sub: 'Sacrifici, deviazioni e schemi di matto', les: [
      L('deviazione', 'Deviazione', 'Distrarre il difensore', [
        t('Un pezzo **sovraccarico** difende due cose. Costringilo a scegliere.', '8/8/5k2/5r2/6K1/8/2R5/8 w - - 0 55', ['f6f5'], ['f5']),
        l('Qui è il re a difendere la torre f5. Costringilo ad allontanarsi.', '8/8/5k2/5r2/6K1/8/2R5/8 w - - 0 55', 'Rc6+ Ke5 Rc5+ Kd4 Rxf5', { 0: 'Primo scacco: il re deve restare vicino alla torre.', 2: 'Ora re e torre sono sulla stessa linea.', 4: 'Il difensore se n\'è andato, la torre cade.' }),
        p('Deviazioni.', 'deflection', 1100, 1800, 8)]),
      L('adescamento', 'Adescamento', 'Attira il re nella trappola', [
        t("L'**adescamento** porta un pezzo avversario sulla casa sbagliata, spesso con un sacrificio.", '3q2k1/5ppp/8/3N4/8/8/5PPP/2Q3K1 w - - 0 1', ['c1c8', 'd5e7'], ['g8']),
        l('Sacrificio di donna e forchetta: riguadagni con interesse.', '3q2k1/5ppp/8/3N4/8/8/5PPP/2Q3K1 w - - 0 1', 'Qc8 Qxc8 Ne7+ Kf8 Nxc8', { 0: 'La donna attira quella nera in c8.', 2: 'Forchetta a re e donna.', 4: 'Risultato: un cavallo in più.' }),
        p('Adescamenti.', 'attraction', 1100, 1800, 8)]),
      L('affogato', 'Il matto affogato', "L'eredità di Philidor", [
        t("Un re circondato dai propri pezzi può subire matto da un **cavallo** solo.", '6rk/5Npp/8/8/8/8/8/6K1 b - - 0 1', ['f7h8'], ['g8', 'g7', 'h7']),
        m('Il re è già chiuso dai suoi. Dai matto.', '6rk/6pp/6nN/p7/1p6/q7/5PPP/3R2K1 w - - 0 31', 'h6f7', 'Affogato.', 'Il cavallo dà scacco in f7.'),
        l('La combinazione classica: donna in g8, cavallo in f7.', 'r6k/6pp/7N/8/2Q5/8/5PPP/6K1 w - - 0 1', 'Qg8+ Rxg8 Nf7#', { 0: 'La donna costringe la torre a chiudere il re.', 2: 'Affogato!' }),
        p('Matti affogati.', 'smotheredMate', 0, 2200, 6)]),
      L('axh7', 'Il sacrificio Axh7+', 'Il dono greco', [
        t("Servono tre pezzi: **alfiere in d3**, **cavallo che arriva in g5**, **donna che arriva in h5**. E nessun cavallo nero in f6.", 'rnbq1rk1/pppnbppp/4p3/3pP3/3P4/3B1N2/PPP2PPP/RNBQK2R w KQ - 0 1', ['d3h7', 'f3g5', 'd1h5'], ['h7']),
        l('Vedi il motivo in azione.', 'rnbq1rk1/pp1n1ppp/4p3/2ppP3/1b1P4/2NB1N2/PPP2PPP/R1BQK2R w KQ - 0 1', 'Bxh7+ Kxh7 Ng5+ Kg8 Qh5', { 0: 'Il re viene tirato fuori.', 2: 'Il cavallo entra con scacco.', 4: 'Minaccia matto in h7. Il Nero è nei guai.' }),
        p('Sacrifici.', 'sacrifice', 1200, 1800, 8)]),
      L('intermedia', 'La mossa intermedia', 'Prima di riprendere, fermati', [
        t("Prima della ripresa ovvia chiediti se c'è uno **scacco** o una minaccia più grande. Si chiama mossa intermedia, o zwischenzug.", '1k6/1p3p2/4p3/4n3/3B4/3P4/6KP/5r2 w - - 0 35', ['d4e5', 'g2f1'], ['e5', 'f1']),
        m('La torre f1 è in presa, ma c\'è qualcosa da fare prima.', '1k6/1p3p2/4p3/4n3/3B4/3P4/6KP/5r2 w - - 0 35', 'd4e5', 'Cattura con scacco, e la torre resta lì ad aspettarti.', 'Cerca una cattura con scacco.'),
        q('Il tuo avversario ha appena catturato. Cosa fai?', ['Riprendo subito', 'Controllo prima scacchi e minacce più forti'], 1, 'La ripresa di solito può aspettare una mossa, uno scacco no.'),
        p('Mosse intermedie.', 'intermezzo', 1200, 1900, 8)]),
      L('schemi', 'Schemi di matto', 'Arabo, Anastasia, Opera', [
        t("Matto **arabo**: torre e cavallo. Il cavallo difende la torre e toglie la fuga.", '7k/7R/5N2/8/8/8/8/6K1 b - - 0 1', ['h7h8', 'f6h7'], ['g8']),
        m("Matto dell'**Opera**: la torre dà scacco accanto al re, difesa dall'alfiere.", '1r6/R6p/5p1k/4b1p1/8/3BK3/5P2/8 w - - 0 45', 'a7h7', "L'alfiere in d3 protegge la torre lungo la diagonale.", 'Dove si incontrano torre e alfiere?'),
        m('Matto di **Anastasia**: il cavallo in e7 toglie g8 e g6.', '5r2/4Nppk/8/8/8/R7/8/6K1 w - - 0 1', 'a3h3', 'La colonna h è chiusa e il re non ha case.', 'Torre sulla colonna h.'),
        p('Matti in due e tre mosse.', 'mateIn3', 1200, 1900, 8)]),
      L('silenziosa', 'Mosse silenziose', 'Il colpo senza scacco', [
        t("Le più difficili da vedere: nessuno scacco, nessuna cattura, ma una **minaccia inarrestabile**. Cercale quando le mosse forzanti quasi funzionano.", '8/8/8/2Kp4/P2P4/1k2n3/8/8 w - - 2 57', ['a4a5', 'a5a8']),
        m('Niente scacchi, niente catture. Trova la mossa che non si può fermare.', '8/8/8/2Kp4/P2P4/1k2n3/8/8 w - - 2 57', 'a4a5', 'Il cavallo non arriva più in tempo.', 'Quale pedone corre?'),
        p('Mosse silenziose.', 'quietMove', 1200, 2000, 8)]),
    ],
  },
  {
    id: 'u7', name: 'Finali di pezzi', lvl: '1500 – 1900', sub: 'Lucena, Philidor e gli altri classici', les: [
      L('lucena', 'La posizione di Lucena', 'Costruire il ponte', [
        t('Pedone in settima, re davanti, re avversario tagliato fuori. Si vince con il **ponte**: la torre in quarta traversa ripara il re dagli scacchi.', '1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1', ['c1c4']),
        l('Segui la tecnica.', '3K4/3P1k2/8/8/8/8/2r5/4R3 w - - 0 1', 'Re4 Rc1 Rf4+ Kg7 Ke7 Re1+ Kd6 Rd1+ Ke6 Re1+ Kd5 Rd1+ Rd4', { 0: 'Torre in quarta: è la prima pietra del ponte.', 2: 'Allontana ancora il re.', 4: 'Il re esce.', 6: 'Si avvicina alla propria torre.', 8: 'Zig zag.', 10: 'Ancora un passo.', 12: 'Il ponte è fatto: scacchi finiti, il pedone promuove.' }),
        g('Vinci da solo.', '3K4/3P1k2/8/8/8/8/2r5/4R3 w - - 0 1', 'w', 'win', 2600)]),
      L('philidor', 'La difesa di Philidor', 'Pattare con la torre', [
        t('Con un pedone in meno la torre sta sulla **sesta traversa** e impedisce al re di avanzare. Quando il pedone sale in sesta, scendi in fondo e dai scacchi da dietro.', '4k3/7R/r7/3KP3/8/8/8/8 b - - 0 1', [], ['a6', 'h6']),
        m('Il pedone è appena salito in sesta. Che fa la torre?', '4k3/7R/r3P3/3K4/8/8/8/8 b - - 0 1', 'a6a1 a6a2 a6a3 a6b6', 'Da lontano la torre dà scacchi senza fine: il re non ha riparo.', 'Vai lontano, dietro.', true),
        g('Tieni la patta.', '4k3/7R/r7/3KP3/8/8/8/8 b - - 0 1', 'b', 'draw', 2600)]),
      L('tarrasch', 'Torri dietro i passati', 'La regola di Tarrasch', [
        t('La torre va **dietro** il pedone passato, tuo o avversario. Se è tuo, ogni passo le dà più spazio; se è suo, gliene toglie.', '6k1/5ppp/8/P7/8/8/5PPP/R5K1 w - - 0 1', ['a1a4', 'a5a7']),
        m('Metti la torre al posto giusto.', '1r4k1/5ppp/8/P7/8/8/5PPP/3R2K1 w - - 0 1', 'd1a1', 'Dietro il pedone, pronta ad accompagnarlo.', 'Colonna a, dietro.', true),
        g('Fai valere il pedone in più.', '6k1/5ppp/8/P7/8/8/5PPP/R5K1 w - - 0 1', 'w', 'win', 1800), p('Finali di torre.', 'rookEndgame', 1400, 2000, 8)]),
      L('contrari', 'Alfieri di colore contrario', 'La patta nascosta', [
        t('Con **alfieri contrari** uno o due pedoni in più spesso non bastano: chi difende blocca le case che l\'altro alfiere non controlla.', '8/8/3k4/3P4/2BK4/6b1/8/8 w - - 0 1', [], ['d6']),
        q('E con le donne ancora in gioco?', ['Sono sempre patta', "Favoriscono chi attacca: l'altro non può difendere quelle case"], 1, "Nel mediogioco è come avere un pezzo in più nell'attacco."),
        p('Finali di alfiere.', 'bishopEndgame', 1200, 2000, 6)]),
      L('donnapedone', 'Donna contro pedone', 'Avvicinare il re con gli scacchi', [
        t('Contro un pedone in **settima** la donna dà scacchi finché il re deve mettersi davanti al suo pedone. In quel momento avvicini il tuo re.', '3Q4/8/8/8/6K1/8/4pk2/8 w - - 0 1'),
        q('Con quali pedoni la donna spesso NON vince, se il re è lontano?', ['Colonne a, c, f, h', 'Colonne b, d, e, g'], 0, "Con a e h c'è lo stallo; con c e f il difensore lascia il pedone e va nell'angolo."),
        g('Vinci con la donna.', '7Q/8/8/1K6/8/8/3pk3/8 w - - 0 1', 'w', 'win', 2600)]),
      L('duealfieri', 'Matto con due alfieri', 'Il muro diagonale', [
        t('I due alfieri affiancati formano un **muro** che il re non supera. Spingilo verso un angolo con l\'aiuto del tuo re.', '8/8/8/3k4/8/3BB3/3K4/8 w - - 0 1', [], ['a6', 'b5', 'c4', 'e4', 'f5', 'g6', 'h7', 'a7', 'b6', 'c5', 'd4', 'f4', 'g5', 'h6']),
        g('Dai matto con i due alfieri.', '8/8/8/3k4/8/8/8/2B1KB2 w - - 0 1', 'w', 'win', 2200)]),
    ],
  },
  {
    id: 'u8', name: 'Pensare da esperto', lvl: '1800 +', sub: 'Calcolo, profilassi e scelte difficili', les: [
      L('calcolo', 'Le mosse candidate', 'Calcolare con ordine', [
        t("Prima **elenca** due o tre mosse candidate, poi calcolale una volta ciascuna. Rimbalzare tra le varianti fa perdere tempo e precisione.", 'r2q1rk1/pp2bppp/2n1bn2/3p4/3N4/2N1B3/PPP1BPPP/R2Q1RK1 w - - 0 1', ['d4c6', 'd4e6', 'e2f3']),
        q('In che ordine esamini le candidate?', ['Scacchi, catture, minacce, poi il resto', 'Prima le mosse più belle', 'Prima le mosse di pedone'], 0, 'Le mosse forzanti hanno poche risposte: si calcolano prima e più a fondo.'),
        p('Problemi lunghi: calcola fino in fondo prima di toccare.', 'middlegame', 1800, 2300, 8)]),
      L('profilassi', 'Profilassi', "Cosa vuole l'altro?", [
        t("**Profilassi**: capire il piano avversario e toglierlo prima che parta. Chiediti a ogni mossa: se toccasse a lui di nuovo, cosa farebbe?", 'r1bq1rk1/ppp1bppp/2np1n2/4p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 0 1', ['c8g4'], ['g4']),
        m("Impedisci l'inchiodatura in g4.", 'r1bq1rk1/ppp1bppp/2np1n2/4p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 0 1', 'h2h3', "Una mossa modesta che toglie al Nero l'idea più comoda.", 'Quale pedone controlla g4?', true),
        p('Mosse di difesa.', 'defensiveMove', 1500, 2200, 8)]),
      L('zugzwang', 'Zugzwang', 'Dover muovere è una condanna', [
        t("In **zugzwang** ogni mossa peggiora la posizione. Succede quasi solo nei finali. Qui tocca al Bianco: o perde il pedone, o fa stallo.", '4k3/4P3/4K3/8/8/8/8/8 w - - 0 1'),
        m('Costringi il Nero a muovere e a lasciarti passare. Attento allo stallo.', '1k6/1P6/8/1K6/8/8/8/8 w - - 0 1', 'b5c6 b5a6', "Attento: Rb6 sarebbe stallo.", 'Evita lo stallo.', true),
        p('Zugzwang nei finali.', 'zugzwang', 1200, 2200, 8)]),
      L('qualita', 'Il sacrificio di qualità', 'Torre per pezzo leggero', [
        t('Dare una **torre per un cavallo o un alfiere** può valere: se ottieni una casa inattaccabile, una struttura rovinata o un attacco. È l\'arma preferita di Petrosian.', '2r2rk1/pp2ppbp/3p1np1/q7/3NP3/2N1BP2/PPP3PP/1K1R3R b - - 0 1', ['c8c3']),
        m('Nella Siciliana il sacrificio in c3 è un classico. Giocalo.', '2r2rk1/pp2ppbp/3p1np1/q7/3NP3/2N1BP2/PPPQ2PP/1K1R3R b - - 0 1', 'c8c3', 'I pedoni del re bianco sono a pezzi e il cavallo prende e4.', 'La torre cattura in c3.', true),
        q('Quando NON sacrificare la qualità?', ['Se ho un avamposto per il cavallo', 'Se tutte le colonne sono aperte e le loro torri attive', 'Se rovino i pedoni del re'], 1, 'Le torri amano le linee aperte: non regalargliele.')]),
      L('minoranza', "L'attacco di minoranza", 'Pochi pedoni contro molti', [
        t('Nella struttura Carlsbad il Bianco spinge **b4-b5**: due pedoni contro tre, per lasciare al Nero un pedone debole in c6.', 'r2q1rk1/pp1nbppp/2p2n2/3p2B1/3P4/2NBP3/PPQ2PPP/R4RK1 w - - 0 1', ['b2b4', 'b4b5', 'b5c6'], ['c6']),
        m("Prepara b4 con una torre.", 'r2q1rk1/pp1nbppp/2p2n2/3p2B1/3P4/2NBP3/PPQ2PPP/R4RK1 w - - 0 1', 'a1b1 b2b4 a2a3', 'Il piano è lento ma chiaro: esattamente quello che serve in posizioni bloccate.', 'La torre va dietro il pedone b.', true),
        q('Cosa vuole ottenere il Bianco?', ['Un matto rapido', 'Un pedone nero debole sulla colonna semiaperta', 'Un pedone passato in a'], 1, 'Poi le torri e la donna assediano c6.')]),
      L('convertire', 'Convertire il vantaggio', 'La tecnica', [
        t("Vincere una posizione vinta è una materia a sé. Tre regole: **niente fretta**, **togli il controgioco**, **migliora tutto** prima di forzare.", '6k1/pp3ppp/2p5/8/3P4/2P2N2/PP3PPP/6K1 w - - 0 1'),
        g("Un cavallo in più: portalo a casa contro un avversario forte.", '6k1/pp3ppp/2p5/8/3P4/2P2N2/PP3PPP/6K1 w - - 0 1', 'w', 'win', 2400),
        g('Una qualità in più. Non facilissimo.', '2b3k1/pp3ppp/2p5/8/8/2P5/PP3PPP/3R2K1 w - - 0 1', 'w', 'win', 2200)]),
      L('metodo', 'Allenarsi bene', 'Come continuare da qui', [
        t("Il ciclo che funziona: **gioca** una partita con tempo lungo, **analizzala** da solo e poi col motore, **ripassa** gli errori, **risolvi** problemi un po' sopra il tuo livello.", ST),
        q('Hai mezz\'ora al giorno. Come la usi?', ['Dieci partite lampo', 'Quindici minuti di tattica, quindici di partita o revisione', 'Solo aperture'], 1, 'La tattica rende di più a quasi ogni livello; la revisione impedisce di ripetere gli errori.'),
        p('Mettiti alla prova.', 'mix', 1900, 2500, 10)]),
    ],
  },
];
export const ALL = UNITS.flatMap(u => u.les.map(l => ({ ...l, unit: u })));
