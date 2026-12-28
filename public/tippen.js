// Vorschläge unter dem Suchfeld: Modelle, die es gerade gibt. Mit Maus, Finger und Pfeiltasten bedienbar.
import { $, h, html, get, eur, qs } from './core.js';
const FELD = '[data-form=suche] input[name=q],form.markt input[name=q]';
let liste = null, feld = null, an = -1, uhr = 0, lauf = 0, daten = [];
const zu = () => { clearTimeout(uhr); lauf++; an = -1; daten = []; if (liste) liste.hidden = true; feld?.setAttribute('aria-expanded', 'false'); feld?.removeAttribute('aria-activedescendant'); };
function ort() { const b = feld.getBoundingClientRect(), breit = Math.min(Math.max(b.width, 300), innerWidth - 24); Object.assign(liste.style, { left: Math.max(12, Math.min(b.left, innerWidth - breit - 12)) + 'px', top: b.bottom + 6 + 'px', width: breit + 'px' }); }
function markiere(i) { an = i; [...liste.children].forEach((e, k) => e.setAttribute('aria-selected', k === i ? 'true' : 'false')); if (i < 0) feld.removeAttribute('aria-activedescendant'); else feld.setAttribute('aria-activedescendant', 'tv-' + i); }
function nimm(i) { const x = daten[i], f = feld; if (!x) return; f.value = x.q; zu(); f.form.requestSubmit(); f.blur(); }
async function hole() {
  const q = feld.value.trim(), nr = ++lauf; if (q.length < 2) return zu(); let r; try { r = await get('/vorschlag?' + qs({ q, cat: feld.form.elements.cat?.value })); } catch { return; }
  if (nr !== lauf || !feld.isConnected || document.activeElement !== feld) return; if (!r.list.length) return zu();
  daten = r.list.map((x) => ({ ...x, q: [x.brand.startsWith('Handarbeit') ? '' : x.brand, x.model, x.ref, r.zusatz].filter(Boolean).join(' ') }));
  if (!liste) { liste = document.body.appendChild(document.createElement('div')); liste.id = 'vorschlaege'; liste.setAttribute('role', 'listbox'); liste.setAttribute('aria-label', 'Vorschläge'); liste.addEventListener('pointerdown', (e) => e.preventDefault()); liste.addEventListener('click', (e) => { const o = e.target.closest('[role=option]'); if (o) nimm(+o.id.slice(3)); }); }
  liste.innerHTML = html(daten.map((x, i) => h`<div role="option" id="tv-${i}" aria-selected="false"><span data-u><b>${x.brand}</b> ${x.model}${x.ref && h` <small>${x.ref}</small>`}</span><small>${x.n === 1 ? '1 Angebot' : `${x.n} Angebote`}, ab ${eur(x.ab)}</small></div>`));
  liste.hidden = false; an = -1; ort(); feld.setAttribute('aria-expanded', 'true');
}
document.addEventListener('focusin', (e) => { const f = e.target.closest?.(FELD); if (!f || f === feld) return; feld = f; for (const [k, v] of [['role', 'combobox'], ['aria-autocomplete', 'list'], ['aria-controls', 'vorschlaege'], ['aria-expanded', 'false'], ['autocomplete', 'off']]) f.setAttribute(k, v); });
document.addEventListener('input', (e) => { if (e.target !== feld) return; clearTimeout(uhr); uhr = setTimeout(hole, 140); });
document.addEventListener('focusout', (e) => { if (e.target === feld) { zu(); feld = null; } });
document.addEventListener('keydown', (e) => {
  if (e.target !== feld || !liste || liste.hidden || e.isComposing) return; const n = daten.length;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); markiere(e.key === 'ArrowDown' ? (an + 1) % n : an <= 0 ? n - 1 : an - 1); } else if (e.key === 'Enter' && an >= 0) { e.preventDefault(); nimm(an); } else if (e.key === 'Escape') { e.preventDefault(); zu(); }
}, true);
document.addEventListener('submit', zu, true); addEventListener('hashchange', zu); for (const n of ['resize', 'scroll']) addEventListener(n, () => liste && !liste.hidden && feld && ort(), { passive: true, capture: true });
// Zeigt über den Treffern, wie die Suche verstanden wurde
export function verstanden(s) {
  if (!s) return ''; const t = s.statt.map(([a, b]) => h`<span data-u>„${a}“ = <b>${b}</b></span>`);
  if (s.pmin) t.push(h`<b>ab ${eur(s.pmin)}</b>`); if (s.pmax) t.push(h`<b>bis ${eur(s.pmax)}</b>`); if (s.ymin) t.push(h`<b>Baujahr ab ${s.ymin}</b>`); if (s.ymax) t.push(h`<b>Baujahr bis ${s.ymax}</b>`); if (s.set) t.push(h`<b>Box und Papiere</b>`);
  return t.length > 0 && h`<p class="sinn mute">Verstanden: ${t.map((x, i) => h`${i > 0 && ', '}${x}`)}</p>`;
}
