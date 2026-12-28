// Code-Spalte wie im Ammersee-Spiel: oben laufen die Werte mit, unten die Befehle, die gerade wirklich ausgeführt werden.
// Taste C blendet sie ein und aus. Nur in Vorschau und Demo, in der echten App ist sie nicht dabei.
import { tr } from './shared/i18n.js';
const el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; }, $ = (s, r = document) => r.querySelector(s), wurzel = document.documentElement;
const merk = (v) => { try { if (v === undefined) return sessionStorage.getItem('codespalte'); sessionStorage.setItem('codespalte', v); } catch { return null; } };
const kurz = (s, n = 44) => { s = String(s).replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; }, q = (s, n) => `'${kurz(s, n).replaceAll("'", '’')}'`;
const pfad = (p) => p.replace(/[^/?&=-]{21,}/g, '…'); // lange Kennungen, etwa aus Einladungen, nie anzeigen

/* Eine Funktion in ihre Anweisungen zerlegen, damit echte Zeilen aus der App erscheinen */
const zeilen = (f, n = 3) => {
  let s = String(f), t = 0, z = '', q0 = ''; const l = []; s = /^(async\s*)?(\([^()]*\)|\w+)\s*=>\s*\{/.test(s) ? s.replace(/^[^{]*?=>\s*\{/, '').replace(/\}\s*$/, '') : s.replace(/^(async\s*)?(\([^()]*\)|\w+)\s*=>\s*/, '');
  for (const c of s) { if (q0) { if (c === q0) q0 = ''; } else if ("'`\"".includes(c)) q0 = c; else if ('([{'.includes(c)) t++; else if (')]}'.includes(c)) t--; z += c; if (c === ';' && t <= 0 && !q0) { l.push(z); z = ''; } } l.push(z);
  return l.map((x) => x.replace(/\s*\/\/[^\n]*\n/g, ' ').replace(/\s+/g, ' ').trim()).filter((x) => x.length > 1).slice(0, n).map((x) => kurz(x, 112));
};
const TOK = /('[^']*'|`[^`]*`|\/\/.*$)|\b(const|let|for|if|else|return|of|new|true|false|null|undefined|await|async)\b|(\b[A-Za-z_$][\w$]*)(?=\()|(\.[A-Za-z_$][\w$]*)|(-?\b\d+(?:[.:]\d+)*\b)|([=+\-*/<>!?:&|]+)/g, KL = ['t', 'w', 'f', 'p', 'z', 's'];
function farbe(d, x) { if (d.q === x) return; d.q = x; d.replaceChildren(); let p = 0; for (const m of x.matchAll(TOK)) { if (m.index > p) d.append(x.slice(p, m.index)); d.append(el('span', { className: KL[m.slice(1).findIndex((v) => v !== undefined)], textContent: m[0] })); p = m.index + m[0].length; } d.append(x.slice(p)); }

let an = false, spalte, oben, unten, auf, haus; const Q = [];
/* Protokoll: neue Zeilen laufen unten ein, eine nach der anderen */
const TON = { sehen: '#c5cfc2', tun: '#e7c98a', holen: '#7fb8d6', seite: '#e08a94' };
function log(ton, kopf, l = []) { if (!an) return; if (Q.length > 40) Q.splice(0, Q.length - 12); Q.push([ton, kopf, 1], ...l.map((x) => [ton, x, 0])); }
function lauf() {
  if (!Q.length) return; for (const d of unten.querySelectorAll('.jetzt')) d.classList.remove('jetzt');
  for (let i = 0; i < (Q.length > 14 ? 3 : 1) && Q.length; i++) { const [ton, x, k] = Q.shift(), d = el('div', { className: (k ? 'cs-k ' : '') + 'jetzt' }); d.style.setProperty('--k', TON[ton]); farbe(d, x); unten.append(d); }
  while (unten.children.length > 90) unten.firstChild.remove(); unten.scrollTop = unten.scrollHeight;
}
/* Oben: was gerade gilt */
const S = { y: 0, v: 0, t: 0, teil: '', uhr: '', ziel: '', x: 0, my: 0 }, MAX = {};
const teilName = (e) => { const s = e?.closest('.held,.heute-b,section,article,.tafel,aside,footer,.raum,.stl'); if (!s) return ''; if (s.matches('footer')) return 'footer'; const k = $('h1,h2', s) || s.parentElement?.closest('section')?.querySelector('h2'); return k ? kurz(k.textContent, 40) : s.matches('.heute-b') ? 'Heute' : ''; };
const uhrDaten = (k) => { const n = $('h3,b', k)?.textContent, p = $('.preis', k)?.textContent, o = $('.ort', k)?.textContent; return n && { n: kurz(n, 40), p: p && p.replace(/[^\d]/g, ''), o: o && kurz(o, 30) }; };
// Welcher Code hat diesen Abschnitt gezeichnet? Gesucht wird die Überschrift im Quelltext der App.
const herkunft = (t) => { for (const f of haus.teile || []) if (String(f).includes(`>${t}</h2>`)) return [`${f.name}();`, ...zeilen(f, 1)]; const s = String(haus.V[wurzel.dataset.seite] || ''), i = s.indexOf(`>${t}</h`); return i < 0 ? [] : [...s.slice(i).split('\n')[0].matchAll(/\$\{([^{}`<]*\([^{}`<]*\)[^{}`<]*)\}/g)].slice(0, 3).map((m) => kurz(m[1], 100) + ';'); };
function blick() { // Was steht in der Mitte des Fensters?
  const x = innerWidth / 2 + (innerWidth > 860 ? spalte.offsetWidth / 2 : 0), e = document.elementFromPoint(x, innerHeight * .5), t = teilName(e), k = [.5, .36, .64, .2].map((f) => document.elementFromPoint(innerWidth > 860 ? spalte.offsetWidth + (innerWidth - spalte.offsetWidth) * f : innerWidth * f, innerHeight * .5)?.closest('.karte,.gk,.deal,.dt button')).find(Boolean), u = k && uhrDaten(k);
  if (t && t !== S.teil) { S.teil = t; log('sehen', `abschnitt = ${q(t)};`, herkunft(t)); }
  if (u && u.n !== S.uhr) { S.uhr = u.n; log('sehen', `uhr = { name: ${q(u.n)} };`, [u.p && `uhr.preis = ${u.p};`, u.o && `uhr.ort = ${q(u.o)};`].filter(Boolean)); } else if (!u) S.uhr = '';
}
function live() {
  const hoch = Math.max(1, wurzel.scrollHeight - innerHeight), y = Math.round(scrollY), jetzt = performance.now(), v = S.t ? Math.round((y - S.y) / ((jetzt - S.t) / 1000)) : 0; S.v = Math.abs(v) < 4 ? 0 : v; const still = y === S.y; S.y = y; S.t = jetzt;
  if (!still && !document.hidden) blick(); if (!still && y >= hoch - 2 && !S.ende) { S.ende = 1; log('sehen', 'scrollY === ende;'); } else if (y < hoch - 80) S.ende = 0;
  const l = [[`seite = ${q(wurzel.dataset.seite || 'start')};`], [`scrollY = ${y};`, y / hoch], [`tempo = ${S.v};`, Math.abs(S.v) / (MAX.v = Math.max(MAX.v || 1200, Math.abs(S.v)))], [`gelesen = ${(y / hoch).toFixed(2)};`, y / hoch]];
  if (S.teil) l.push([`abschnitt = ${q(S.teil, 30)};`]); if (S.uhr) l.push([`uhr.name = ${q(S.uhr, 30)};`]); if (S.zeigt) l.push([`maus = [${S.x}, ${S.my}];`]); if (S.ziel) l.push([`ziel = ${q(S.ziel, 28)};`]);
  while (oben.children.length < l.length) oben.append(el('div')); while (oben.children.length > l.length) oben.lastChild.remove();
  l.forEach(([x, b], i) => { const d = oben.children[i], neu = d.q !== undefined && d.q !== x; farbe(d, x); d.className = neu ? 'jetzt' : ''; d.style.setProperty('--b', Math.min(1, b || 0).toFixed(3)); });
}
function schalte(x, still) {
  an = x; const drin = spalte.contains(document.activeElement); wurzel.classList.toggle('mit-code', an); spalte.hidden = !an; auf.hidden = an; if (!still) merk(an ? '1' : '0'); if (!an && drin) auf.focus();
  if (an && !unten.children.length) { const f = haus.V[wurzel.dataset.seite]; log('seite', `V.${wurzel.dataset.seite || 'start'}();`, f ? zeilen(f) : []); } if (an) { S.teil = ''; S.uhr = ''; live(); blick(); } dispatchEvent(new Event('resize'));
}
const knopfName = (b) => kurz(b.getAttribute('aria-label') || b.textContent, 30);
export function codeleiste(app) {
  if (spalte) return; haus = app; oben = el('pre'); unten = el('pre'); for (const p of [oben, unten]) { p.setAttribute('aria-hidden', 'true'); p.setAttribute('data-u', ''); }
  const zu = el('button', { type: 'button', className: 'cs-zu', onclick: () => schalte(false) }); zu.append(tr('Schließen'), ' ', el('kbd', { textContent: 'C' }));
  spalte = el('aside', { id: 'codespalte', hidden: true }, zu, oben, unten); spalte.setAttribute('aria-label', 'Code'); auf = el('button', { type: 'button', id: 'codeauf', onclick: () => schalte(true) }); auf.append('Code ', el('kbd', { textContent: 'C' })); auf.setAttribute('aria-label', tr('Code zeigen')); document.body.append(spalte, auf);
  const tippt = (e) => e.target.closest?.('input,textarea,select,[contenteditable]'), eigen = (e) => e.target.closest?.('#codespalte,#codeauf');
  document.addEventListener('keydown', (e) => { if (e.key?.toLowerCase() !== 'c' || e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.isComposing || tippt(e) || $('dialog[open],.film')) return; e.preventDefault(); schalte(!an); });
  // Klicken: der echte Befehl hinter dem Knopf
  document.addEventListener('click', (e) => { if (!an || eigen(e)) return; const a = e.target.closest('[data-act]'), k = e.target.closest('a[href^="#"]'); if (a) { const w = a.dataset.id, f = haus.A[a.dataset.act]; log('tun', `A${/^\w+$/.test(a.dataset.act) ? '.' + a.dataset.act : `['${a.dataset.act}']`}(${w ? `{ id: ${pfad(w)} }` : ''});`, f ? zeilen(f) : []); } else if (k) log('tun', `location.hash = ${q(pfad(k.getAttribute('href')))};`); }, true);
  document.addEventListener('submit', (e) => { const f = e.target.closest('[data-form]'); if (!an || !f) return; const n = [...new Set([...f.elements].map((x) => x.name).filter(Boolean))].slice(0, 5); log('tun', `F['${f.dataset.form}']({ ${n.join(', ')} });`, haus.F[f.dataset.form] ? zeilen(haus.F[f.dataset.form]) : []); }, true); // nur die Feldnamen, nie der Inhalt
  document.addEventListener('pointermove', (e) => { if (!an || e.pointerType !== 'mouse') return; S.x = Math.round(e.clientX); S.my = Math.round(e.clientY); S.zeigt = !eigen(e); const b = !eigen(e) && e.target.closest?.('a,button,select,input,textarea'); S.ziel = b ? knopfName(b) || b.name || b.tagName.toLowerCase() : ''; }, { passive: true });
  window.unruhCode = (m, p, ms, j) => { if (/\/chat\?|\/tippt|^\/state/.test(p) || !an) return; const n = j && (j.total ?? Object.values(j).find(Array.isArray)?.length); log('holen', m === 'GET' ? `await get(${q(pfad(p), 60)});` : m === 'POST' ? `await post(${q(pfad(p), 60)});` : `await api('${m}', ${q(pfad(p), 60)});`, [`// ${Math.max(1, Math.round(ms))} ms${n != null ? `, ${n} ${tr('Einträge')}` : ''}`]); };
  new MutationObserver(() => { S.teil = ''; S.uhr = ''; S.ende = 0; const n = wurzel.dataset.seite, f = haus.V[n]; log('seite', `V${/^\w+$/.test(n) ? '.' + n : `['${n}']`}();`, f ? zeilen(f) : []); setTimeout(() => an && blick(), 500); }).observe(wurzel, { attributes: true, attributeFilter: ['data-seite'] });
  setInterval(() => { if (an && !document.hidden) { live(); lauf(); } }, 90);
  const m = merk(); schalte(m === '1' || (m === null && innerWidth > 860), 1);
}
