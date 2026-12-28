import { loc } from './shared/i18n.js';
// Kleine Helfer: sicheres HTML, Zahlen, Zeit, Serveranfragen.
class Raw { constructor(s) { this.s = s; } }
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const out = (v) => (v == null || v === false || v === true ? '' : Array.isArray(v) ? v.map(out).join('') : v instanceof Raw ? v.s : esc(v));
// Alles, was in ${} steht, wird entschärft. Nur raw() lässt fertiges HTML durch.
export const h = (s, ...v) => new Raw(s.reduce((a, x, i) => a + x + (i < v.length ? out(v[i]) : ''), ''));
export const raw = (s) => new Raw(s);
export const html = out;
export const $ = (s, r = document) => r.querySelector(s);
export const eur = (n) => (n == null ? 'Preis offen' : Number(n).toLocaleString('de-DE') + '\u00a0€');
export const ago = (t) => { const m = (Date.now() - t) / 6e4; return m < 1 ? 'gerade eben' : m < 60 ? `vor ${Math.floor(m)} Min.` : m < 1440 ? `vor ${Math.floor(m / 60)} Std.` : m < 2880 ? 'gestern' : m < 43200 ? `vor ${Math.floor(m / 1440)} Tagen` : new Date(t).toLocaleDateString(loc()); };
export const clock = (t) => new Date(t).toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit' });
export const left = (ms) => (ms <= 0 ? 'um' : ms < 36e5 ? Math.ceil(ms / 6e4) + ' m' : ms < 1728e5 ? Math.floor(ms / 36e5) + ' h' : Math.floor(ms / 864e5) + ' T');
export async function api(method, path, body) { const t = performance.now(), j = await send(method, path, body); window.unruhCode?.(method, path, performance.now() - t, j); if (j?.aura?.gain) setTimeout(() => dispatchEvent(new CustomEvent('aura', { detail: j.aura })), 250); return j; }
async function send(method, path, body) {
  if (window.unruhDemo) return window.unruhDemo(method, path, body);
  let r; try { r = await fetch('/api' + path, { method, headers: { 'x-app': '1', ...(body ? { 'content-type': 'application/json' } : {}) }, body: body && JSON.stringify(body) }); } catch { throw new Error('Keine Verbindung. Prüfe dein Internet.'); }
  const j = await r.json().catch(() => ({ error: 'Der Server antwortet nicht richtig. Versuch es gleich noch einmal.' }));
  if (!r.ok) throw Object.assign(new Error(j.error), { status: r.status });
  return j;
}
export const get = (p) => api('GET', p), post = (p, b = {}) => api('POST', p, b);
export const qs = (o) => new URLSearchParams(Object.entries(o).filter(([, v]) => v !== '' && v != null && v !== false)).toString();
// Verkleinert Fotos vor dem Hochladen. Dabei verschwinden auch Ortsdaten aus dem Bild.
export async function shrink(file) {
  const img = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => { throw new Error('Dieses Bildformat kann der Browser nicht lesen. Nimm JPG oder PNG.'); });
  const k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.85);
}
export const upload = async (file) => (await post('/upload', { data: await shrink(file) })).url;
