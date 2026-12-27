// Suoni generati al momento, nessun file audio.
import { set } from './state.js';
let ax, nb;
const ctx = () => { ax ||= new (window.AudioContext || window.webkitAudioContext)(); if (ax.state === 'suspended') ax.resume().catch(() => { }); return ax; };
addEventListener('pointerdown', () => { try { ctx(); } catch { } }, { once: true });
function tone(f, t, d, g, type = 'sine', to) {
  const a = ctx(), o = a.createOscillator(), v = a.createGain(), s = a.currentTime + t; o.type = type; o.frequency.setValueAtTime(f, s); if (to) o.frequency.exponentialRampToValueAtTime(to, s + d);
  v.gain.setValueAtTime(0, s); v.gain.linearRampToValueAtTime(g, s + .004); v.gain.exponentialRampToValueAtTime(.0001, s + d); o.connect(v).connect(a.destination); o.start(s); o.stop(s + d + .02);
}
function noise(t, d, g, fq, q = 1.2) {
  const a = ctx(); if (!nb) { nb = a.createBuffer(1, a.sampleRate * .3, a.sampleRate); const x = nb.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; }
  const n = a.createBufferSource(), f = a.createBiquadFilter(), v = a.createGain(), s = a.currentTime + t; n.buffer = nb; f.type = 'bandpass'; f.frequency.value = fq; f.Q.value = q;
  v.gain.setValueAtTime(g, s); v.gain.exponentialRampToValueAtTime(.0001, s + d); n.connect(f).connect(v).connect(a.destination); n.start(s); n.stop(s + d);
}
const K = {
  legno: v => ({ mossa() { noise(0, .06, v * 1.4, 900); tone(190, 0, .07, v * .5, 'sine', 110); }, cattura() { noise(0, .05, v * 1.8, 1700); noise(.045, .08, v * 1.5, 700); tone(150, .04, .09, v * .6, 'sine', 80); } }),
  digitale: v => ({ mossa() { tone(520, 0, .06, v * .35, 'square'); }, cattura() { tone(420, 0, .05, v * .4, 'square'); tone(210, .05, .09, v * .4, 'square'); } }),
  morbido: v => ({ mossa() { tone(392, 0, .16, v * .45, 'sine'); }, cattura() { tone(330, 0, .18, v * .5, 'triangle'); tone(247, .05, .2, v * .4, 'sine'); } }),
};
export function sound(k) {
  const { sound: s, volume } = set(); if (s === 'no' || !volume) return;
  try {
    const v = volume * .5, b = K[s](v), n = (f, t, d = .18, g = .4) => tone(f, t, d, v * g, 'triangle');
    ({
      ...b, arrocco() { b.mossa(); setTimeout(b.mossa, 90); }, scacco() { b.mossa(); n(740, .02, .14); n(988, .09, .18); }, promo() { b.mossa(); n(523, .03); n(784, .11, .25); },
      fine() { b.mossa(); n(523, .06, .4); n(415, .2, .5); n(330, .34, .6); }, vittoria() { n(523, 0); n(659, .1); n(784, .2); n(1047, .3, .5); }, giusto() { n(659, 0, .12); n(988, .08, .22); }, sbagliato() { n(220, 0, .16, .5); n(175, .1, .24, .5); }, stella() { n(1047, 0, .16); n(1319, .06, .2); }, programma() { n(587, 0, .07, .28); n(880, .05, .1, .22); }, sprogramma() { n(587, 0, .07, .24); n(392, .05, .12, .24); }, tic() { n(1200, 0, .04, .25); },
    })[k]?.();
  } catch { }
}
