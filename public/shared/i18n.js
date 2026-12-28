// Sprachen. Deutsch steht im Code, andere Sprachen kommen aus lang/<kürzel>.js: [deutscher Text, Übersetzung].
// {} steht für einen eingesetzten Wert. Läuft im Browser und auf dem Server (E-Mails, Push).
const DICT = {}, LOC = { de: 'de-DE', en: 'en-GB' };
let lang = 'de'; const inBrowser = typeof document !== 'undefined';
try { lang = localStorage.getItem('sprache') || (navigator.language.startsWith('de') ? 'de' : 'en'); } catch { /* Server */ }
export const getLang = () => lang, loc = () => LOC[lang] || 'de-DE';
export async function load(l) {
  if (l === 'de' || DICT[l]) return; const { default: list } = await import(`./lang/${l}.js`), exact = new Map(), pat = [];
  for (const [de, x] of list) { if (!de.includes('{}')) { exact.set(de, x); continue; } const teile = de.split('{}'), kopf = teile[0].slice(0, 3); pat.push({ kopf, re: new RegExp('^' + teile.map((t) => t.replace(/[.*+?^$()|[\]\\{}]/g, '\\$&')).join(de === '{} von {}' ? '([\\d.,]+)' : '([^\\n]*?)') + '$'), x: x.split(/\{(\d*)\}/), n: teile.join('').length }); }
  pat.sort((a, b) => b.n - a.n); DICT[l] = { exact, pat, memo: new Map() };
}
export async function setLang(l, still) { lang = LOC[l] ? l : 'de'; await load(lang); if (inBrowser) { document.documentElement.lang = lang; if (!still) try { localStorage.setItem('sprache', lang); } catch { /* egal */ } } }
// 11.900 € wird €11,900 und 1,5 % wird 1.5%
const zahlen = (s) => s.replace(/(\d{1,3}(?:\.\d{3})*)(,\d+)?[ \u00a0]€/g, (m, a, b) => '€' + a.replace(/\./g, ',') + (b ? b.replace(',', '.') : '')).replace(/(\d+),(\d+) ?%/g, '$1.$2%').replace(/(\d) %/g, '$1%').replace(/(?<![\d,.])(\d),(\d)(?![\d,])/g, '$1.$2').replace(/\b(\d+),(\d+)( mm| \()/g, '$1.$2$3').replace(/(?<![\d.\p{L}])(\d{1,3})\.(\d{3})(?![\d.\p{L}])/gu, '$1,$2');
export function tr(text, l = lang) {
  if (l === 'de' || !text) return text; const D = DICT[l]; if (!D) return text; const m0 = D.memo.get(text); if (m0 !== undefined) return m0;
  const k = text.replace(/\s+/g, ' ').trim(); if (!/\p{L}|\d/u.test(k)) return text; let out = einzeln(k, D, l, 0); out = zahlen(out ?? k);
  const res = out === k ? text : text.match(/^\s*/)[0] + out + text.match(/\s*$/)[0]; if (D.memo.size > 5000) D.memo.clear(); D.memo.set(text, res); return res;
}
function einzeln(k, D, l, tief) {
  const e = D.exact.get(k); if (e !== undefined) return e; if (tief > 3 || k.length > 600) return null;
  for (const p of D.pat) { if (!k.startsWith(p.kopf)) continue; const m = k.match(p.re); if (m) { let k2 = 0; return p.x.map((t, i) => { if (i % 2 === 0) return t; const w = m[t ? +t : ++k2] ?? ''; return einzeln(w.trim(), D, l, tief + 1) ?? w; }).join(''); } }
  // Aufzählungen Stück für Stück, etwa "Sehr gut, Box und Papiere"
  if (k.includes(', ')) { let neu = 0; const t = k.split(', ').map((x) => { const y = einzeln(x, D, l, tief + 1); if (y == null) return x; neu++; return y; }); if (neu) return t.join(', '); }
  return null;
}
/* Übersetzt alles, was neu auf der Seite erscheint. Inhalte von Nutzern sind mit data-u oder .pre ausgenommen. */
const AUS = '[data-u],.pre,script,style,textarea,canvas', ATTR = ['placeholder', 'aria-label', 'title'];
export const fehlt = new Map();
function geh(n) {
  if (n.nodeType === 3) { if (n.parentElement?.closest(AUS)) return; const t = tr(n.data); if (t !== n.data) n.data = t; else if (globalThis.sammleFehlende && /\p{L}{2}/u.test(n.data)) fehlt.set(n.data.replace(/\s+/g, ' ').trim(), location.hash); return; }
  if (n.nodeType !== 1 || n.closest(AUS)) { if (n.nodeType === 1 && n.matches('textarea')) attr(n); return; } attr(n); for (const c of [...n.childNodes]) geh(c);
}
const attr = (n) => { for (const a of ATTR) { const v = n.getAttribute(a); if (v) { const t = tr(v); if (t !== v) n.setAttribute(a, t); else if (globalThis.sammleFehlende && /\p{L}{2}/u.test(v)) fehlt.set(v.replace(/\s+/g, ' ').trim(), location.hash); } } };
let beob = null;
export function watchDom() { if (beob) return; beob = new MutationObserver((l) => { if (lang === 'de') return; for (const m of l) for (const n of m.addedNodes) if (n.isConnected) geh(n); beob.takeRecords(); }); beob.observe(document.body, { childList: true, subtree: true }); if (lang !== 'de') geh(document.body); }
