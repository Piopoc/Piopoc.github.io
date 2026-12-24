// Lettura a voce delle spiegazioni con la voce del dispositivo: nessun file in più.
import { parlato } from './coach.js';
const S = window.speechSynthesis; let voce;
const scegli = () => { voce = S?.getVoices().filter(v => /^it/i.test(v.lang)).sort((a, b) => (b.localService | 0) - (a.localService | 0))[0]; }; if (S) { scegli(); S.addEventListener?.('voiceschanged', scegli); }
export const haVoce = () => !!(window.ArroccoApp?.parla || S);
export function zitto() { window.ArroccoApp?.zitto?.(); S?.cancel(); }
export function leggi(t) { t = parlato(t); if (!t) return; zitto(); if (window.ArroccoApp?.parla) return window.ArroccoApp.parla(t); if (!S) return; const u = new SpeechSynthesisUtterance(t); u.lang = 'it-IT'; if (voce) u.voice = voce; S.speak(u); }
document.addEventListener('visibilitychange', () => { if (document.hidden) zitto(); });
