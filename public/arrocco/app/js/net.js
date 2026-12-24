// Collegamento tra due telefoni: i messaggi passano, cifrati, da relay MQTT pubblici.
// Dal codice della stanza si ricavano sia l'indirizzo (topic) sia la chiave: chi non ha il codice vede solo dati illeggibili.
import mqtt from '../lib/mqtt.esm.js';
// Più relay insieme: basta che ne funzioni uno.
const NODI = window.ARROCCO_NODI || ['wss://broker.emqx.io:8084/mqtt', 'wss://mqtt.eclipseprojects.io:443/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
export const disponibile = !!(window.ArroccoApp || window.ARROCCO_RETE || window.ARROCCO_NODI);

const ALF = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const nuovo = n => [...crypto.getRandomValues(new Uint32Array(n))].map(x => ALF[x % ALF.length]).join('');
export const mostra = c => c.slice(0, 3) + '-' + c.slice(3);
/** Trova il codice anche dentro un messaggio di invito incollato per intero. */
export function leggi(t) {
  t = String(t).toUpperCase(); const m = t.match(/(?:^|[^A-Z0-9])([A-HJKMNP-Z2-9]{3})\s*[-–]\s*([A-HJKMNP-Z2-9]{3})(?![A-Z0-9])/); if (m) return m[1] + m[2];
  const s = t.replace(/[^A-Z0-9]/g, ''); return /^[A-HJKMNP-Z2-9]{6}$/.test(s) ? s : null;
}
const enc = new TextEncoder(), dec = new TextDecoder(), b64 = u => { let s = ''; for (const x of u) s += String.fromCharCode(x); return btoa(s); }, un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

export class Filo {
  /** role 'h' (chi crea) o 'g' (ospite). on: {msg(dati), rete(connesso, altroInLinea)} */
  constructor(code, role, id, on) { Object.assign(this, { code, role, id, on, cl: [], pres: new Map(), seen: {}, seq: 0, chiuso: false }); this.pronto = this.apri(); }
  async apri() {
    const k = await crypto.subtle.importKey('raw', enc.encode(this.code), 'PBKDF2', false, ['deriveBits']);
    const b = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('arrocco-stanza-v1'), iterations: 150000 }, k, 384));
    this.base = 'arrocco/v1/' + [...b.slice(0, 16)].map(x => x.toString(16).padStart(2, '0')).join(''); this.key = await crypto.subtle.importKey('raw', b.slice(16), 'AES-GCM', false, ['encrypt', 'decrypt']);
    if (this.chiuso) return; this.mio = this.role === 'h' ? this.base + '/h' : `${this.base}/g/${this.id}`; const pp = `${this.base}/p/${this.id}`;
    NODI.forEach((url, i) => {
      const c = mqtt.connect(url, { clientId: 'arr' + nuovo(12), clean: true, keepalive: 25, reconnectPeriod: 4000, connectTimeout: 12000, queueQoSZero: false, will: { topic: pp, payload: '0', qos: 1, retain: true } }); this.cl.push(c);
      c.on('connect', () => { c.subscribe([this.role === 'h' ? this.base + '/g/+' : this.base + '/h', this.base + '/p/+'], { qos: 1 }); c.publish(pp, '1', { qos: 1, retain: true }); if (this.busta) c.publish(this.mio, this.busta, { qos: 1, retain: true }); this.stato(); });
      c.on('close', () => { for (const k of this.pres.keys()) if (k.startsWith(i + ':')) this.pres.delete(k); this.stato(); }); c.on('error', () => { }); c.on('message', (t, m) => this.arriva(i, t, m));
    });
  }
  get connesso() { return this.cl.some(c => c.connected); }
  get altro() { return [...this.pres.values()].some(Boolean); }
  stato() { if (!this.chiuso) this.on.rete(this.connesso, this.altro); }
  async arriva(i, topic, m) {
    if (this.chiuso) return; const s = m.toString(); if (topic.startsWith(this.base + '/p/')) { const who = topic.split('/').pop(); if (who === this.id) { if (s !== '1') this.cl[i].publish(topic, '1', { qos: 1, retain: true }); } else { this.pres.set(i + ':' + who, s === '1'); this.stato(); } return; }
    if (!s || s.length > 60000) return; let d; try { const u = un64(s); d = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12) }, this.key, u.slice(12)))); } catch { return; }
    if (this.chiuso || typeof d !== 'object' || !d || typeof d.id !== 'string' || d.id === this.id || !(d.seq > (this.seen[d.id] || 0))) return; this.seen[d.id] = d.seq; this.on.msg(d);
  }
  /** Pubblica lo stato completo: resta sul relay, così l'altro lo trova anche se si collega dopo. */
  async invia(d) {
    this.seq = Math.max(this.seq + 1, Date.now()); const q = this.seq, iv = crypto.getRandomValues(new Uint8Array(12)); await this.pronto; const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, enc.encode(JSON.stringify({ ...d, id: this.id, seq: q })))), u = new Uint8Array(12 + ct.length); u.set(iv); u.set(ct, 12);
    if (q < this.seq || this.chiuso) return; this.busta = b64(u); this.cl.forEach(c => { if (c.connected) c.publish(this.mio, this.busta, { qos: 1, retain: true }); });
  }
  risveglia() { this.cl.forEach(c => { if (!c.connected && !c.reconnecting) c.reconnect(); }); }
  /** Chiude; con pulisci toglie anche i propri dati dai relay. */
  chiudi(pulisci, riapro) { if (this.chiuso) return; this.chiuso = true; for (const c of this.cl) { if (c.connected && !riapro) { c.publish(`${this.base}/p/${this.id}`, '', { qos: 0, retain: true }); if (pulisci) c.publish(this.mio, '', { qos: 0, retain: true }); } c.end(false); } }
}
