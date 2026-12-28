// Der Ticker: nur echte Edelmetallkurse, auf einem Band, das man anfassen und anschubsen kann. Dazu der Rechner für den Materialwert.
import { h, raw, html, $, get } from './core.js';
import { loc } from './shared/i18n.js';
const PZ = { XAU: 'Au', XAG: 'Ag', XPT: 'Pt', XPD: 'Pd' };
// [Kennung, Metall, Feingehalt, Name]
export const LEGIERUNG = [['750', 'XAU', .75, 'Gold 750, 18 Karat'], ['585', 'XAU', .585, 'Gold 585, 14 Karat'], ['375', 'XAU', .375, 'Gold 375, 9 Karat'], ['916', 'XAU', .916, 'Gold 916, 22 Karat'], ['999', 'XAU', .999, 'Feingold 999'], ['P950', 'XPT', .95, 'Platin 950'], ['D950', 'XPD', .95, 'Palladium 950'], ['S925', 'XAG', .925, 'Silber 925']];
const zahl = (n, k = 2) => n.toLocaleString(loc(), { minimumFractionDigits: k, maximumFractionDigits: k }), proz = (d) => `${d > 0 ? '+' : d < 0 ? '−' : ''}${zahl(Math.abs(d * 100), 1)} %`;
const eurG = (n) => `${zahl(n)} €`, ganz = (n) => `${Math.round(n).toLocaleString(loc())} €`;
let D = null, uhr = null;
const preis = (l) => D?.list.find((x) => x.sym === l[1])?.gramm * l[2];
// Jede Ziffer ist eine kleine Rolle, die auf den neuen Wert dreht
const rollen = (t) => h`<span class="mt-z" data-u aria-hidden="true">${[...t].map((c) => (/\d/.test(c) ? h`<i style="--d:${c}"><u>${raw('0\n1\n2\n3\n4\n5\n6\n7\n8\n9')}</u></i>` : h`<s>${c}</s>`))}</span><span class="vh" data-u>${t}</span>`;
const barren = (sym) => h`<svg class="mt-b mt-${sym}" viewBox="0 0 34 20" aria-hidden="true"><path class="b1" d="M7 4h20l5 13H2z"/><path class="b2" d="M7 4h20l-2.200 3.500H9.200z"/><path class="b3" d="M12 1l5 0-7 19h-5z"/><text x="17" y="15.500" text-anchor="middle">${PZ[sym]}</text></svg>`;
const unze = (x) => { const n = x.gramm * 31.1034768; return n < 100 ? eurG(n) : ganz(n); };
const richtung = (d) => (d > 0 ? 'auf' : d < 0 ? 'ab' : '');
// Live heißt: der jüngste Kurs ist höchstens zehn Minuten alt. Sonst steht da, von wann er ist.
const neust = () => Math.max(...D.list.map((x) => x.t)), live = () => !D.beispiel && Date.now() - neust() < 6e5;
const uhrzeit = () => { const t = new Date(neust()), o = { hour: '2-digit', minute: '2-digit' }; return t.toDateString() === new Date().toDateString() ? t.toLocaleTimeString(loc(), o) : t.toLocaleString(loc(), { day: 'numeric', month: 'numeric', ...o }); };
const schild = () => h`<b>${live() ? 'Live' : 'Stand'}</b><span data-u>${uhrzeit()}</span>`;
/* ---------- Der Ticker ---------- */
// Ein Metall steht auf der Bühne: Barren, Kurs auf Rollen, der Verlauf als Horizont. Dazu ein Satz, der sagt, was gerade passiert. Alles aus echten Kursen gerechnet.
const LAUNE = (d) => (d == null ? '' : d > .01 ? 'glänzt' : d > .0005 ? 'legt zu' : d < -.01 ? 'rutscht ab' : d < -.0005 ? 'gibt nach' : 'hält still');
const PROBE = { XAU: ['100 g Gold 750', 75], XAG: ['100 g Silber 925', 92.5], XPT: ['100 g Platin 950', 95], XPD: ['100 g Palladium 950', 95] };
const satz = (x) => { const [n, g] = PROBE[x.sym], w = x.gramm * g, a = x.diff == null ? null : w - w / (1 + x.diff); return a == null || Math.abs(a) < .5 ? h`<span>${n}</span> <b data-u>${ganz(w)}</b>` : h`<b data-u class="${richtung(a)}">${a > 0 ? '+' : '−'}${ganz(Math.abs(a))}</b> <span>${`auf ${n}`}</span>`; };
const huegel = (l) => { if (l.length < 3) return ''; const a = Math.min(...l), k = Math.max(...l) - a || 1, p = l.map((v, i) => [(i / (l.length - 1)) * 200, 52 - ((v - a) / k) * 40]), d = p.map((q, i) => `${i ? 'L' : 'M'}${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join(''); return h`<svg class="mb-h" viewBox="0 0 200 60" preserveAspectRatio="none" aria-hidden="true"><path class="f" d="${d}V60H0Z"/><path class="l" pathLength="1" d="${d}"/></svg>`; };
const klotz = (sym) => h`<span class="mb-b mt-${sym}" aria-hidden="true"><svg viewBox="0 0 76 48"><path class="s" d="M8 40h60l6 5H2z"/><path class="u" d="M14 12h48l10 28H4z"/><path class="o" d="M20 4h36l6 8H14z"/><path class="k" d="M20 4h36l1 1.4H19z"/><text x="38" y="32" text-anchor="middle">${PZ[sym]}</text></svg><i></i></span>`;
const zelle = (x, i) => h`<button class="mb-z ${i === 0 && 'an'}" data-act="metall-auf" data-k="${x.sym}" data-w="${x.gramm}">${huegel(x.linie)}${klotz(x.sym)}<span class="mb-t"><span class="mb-n"><b>${x.name}</b> ${LAUNE(x.diff)}</span><span class="mt-w">${rollen(eurG(x.gramm))}<small>je Gramm</small></span><span class="mb-s">${satz(x)}</span></span>${x.diff != null && h`<em class="${richtung(x.diff)}" data-u>${proz(x.diff)}</em>`}</button>`;
let wechsel = 0; const ruht = () => document.documentElement.classList.contains('ruhe') || matchMedia('(prefers-reduced-motion:reduce)').matches;
const zeigM = (b, i) => { const l = [...b.querySelectorAll('.mb-z')], n = (i + l.length) % l.length; l.forEach((z, j) => z.classList.toggle('an', j === n)); b.querySelectorAll('.mb-p i').forEach((p, j) => p.classList.toggle('an', j === n)); };
export function metallBand() {
  const b = $('#metall'), an = document.documentElement.hasAttribute('data-gaudi'); if (!b) return; b.hidden = !an || !D?.list.length; if (b.hidden || b.firstChild) return; b.className = 'mt mb';
  b.innerHTML = html(h`<div class="mb-r">${D.list.map(zelle)}</div><span class="mt-s ${live() && 'lebt'}">${schild()}</span><span class="mb-p" aria-hidden="true">${D.list.map((x, i) => h`<i class="${i === 0 && 'an'}"></i>`)}</span>`);
  // Wischen blättert, sonst geht es von selbst weiter. Wer den Finger darauf hat, hält es an.
  let x0 = null, halt = 0, weit = 0; const r = $('.mb-r', b), nr = () => [...r.children].findIndex((z) => z.classList.contains('an'));
  r.addEventListener('pointerdown', (e) => { x0 = e.clientX; weit = 0; halt = 1; }); r.addEventListener('pointerup', (e) => { const d = x0 == null ? 0 : e.clientX - x0; weit = Math.abs(d); x0 = null; if (weit > 30) zeigM(b, nr() + (d < 0 ? 1 : -1)); setTimeout(() => { halt = 0; }, 3500); }); r.addEventListener('pointercancel', (e) => { x0 = null; halt = 0; });
  r.addEventListener('click', (e) => { if (weit > 30) { e.preventDefault(); e.stopPropagation(); weit = 0; } }, true); r.addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) { halt = 1; zeigM(b, [...r.children].indexOf(e.target)); } }); r.addEventListener('focusout', () => { halt = 0; });
  clearInterval(wechsel); wechsel = setInterval(() => { if (!halt && !b.hidden && !document.hidden && !ruht()) zeigM(b, nr() + 1); }, 4800);
}
function nach() { // Neue Kurse einsetzen. Steigt einer, blitzt der Barren auf und Funken fliegen, fällt er, sackt er kurz ab.
  const b = $('#metall'); if (!b?.firstChild) return; const sch = $('.mt-s', b); sch.innerHTML = html(schild()); sch.classList.toggle('lebt', live());
  for (const x of D.list) { const z = b.querySelector(`[data-k="${x.sym}"]`); if (!z) continue; const alt = +z.dataset.w, s = eurG(x.gramm); if (z.querySelector('.mt-w .vh').textContent === s) continue; z.dataset.w = x.gramm; const war = z.querySelector('.mt-w .vh').textContent, m = z.querySelector('.mt-z');
    if (war.length !== s.length) z.querySelector('.mt-w').innerHTML = html(h`${rollen(s)}<small>je Gramm</small>`); else { [...s].forEach((c, i) => { const e = m.children[i]; if (e.tagName === 'I') e.style.setProperty('--d', c); else e.textContent = c; }); z.querySelector('.mt-w .vh').textContent = s; }
    z.querySelector('.mb-s').innerHTML = html(satz(x)); z.querySelector('.mb-n').innerHTML = html(h`<b>${x.name}</b> ${LAUNE(x.diff)}`); const em = z.querySelector('em'); if (em && x.diff != null) { em.textContent = proz(x.diff); em.className = richtung(x.diff); }
    z.classList.remove('hoch', 'tief'); void z.offsetWidth; z.classList.add(x.gramm > alt ? 'hoch' : 'tief'); if (x.gramm > alt && z.classList.contains('an') && !ruht()) { const f = document.createElement('span'); f.className = 'mb-f'; f.innerHTML = Array.from({ length: 9 }, (_, i) => `<i style="--a:${-160 + i * 17}deg;--l:${30 + (i * 13) % 26}px;--v:${(i % 4) * 40}ms"></i>`).join(''); z.querySelector('.mb-b').append(f); setTimeout(() => f.remove(), 1300); } }
}
// Schon vor der ersten Seite holen, damit das Band nicht nachrutscht
let vor = null; export const metallVor = () => (vor ??= get('/metalle').then((x) => { D = x; }, () => { D = { list: [] }; }));
export async function metallLos() {
  await metallVor(); metallBand();
  clearInterval(uhr); uhr = setInterval(async () => { if (document.hidden) return; try { const n = await get('/metalle'), leer = !D.list.length; D = n; if (leer) metallBand(); else nach(); } catch { /* nächster Versuch folgt */ } }, 3e4);
}
const standT = () => { const t = Math.min(...D.list.map((x) => x.t)); return new Date(t).toLocaleString(loc(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); };
export const metallTafel = () => (D?.list.length ? h`<table class="mt-t"><thead><tr><th>Metall</th><th>je Gramm</th><th>je Unze</th><th>Seit gestern</th></tr></thead><tbody>${D.list.map((x) => h`<tr><th>${barren(x.sym)}<span>${x.name}</span></th><td data-u>${eurG(x.gramm)}</td><td data-u>${unze(x)}</td><td data-u class="${x.diff > 0 ? 'auf' : x.diff < 0 ? 'ab' : ''}">${x.diff == null ? '–' : proz(x.diff)}</td></tr>`)}</tbody></table><p class="mute klein-t">${D.beispiel ? `Echte Kurse vom ${standT()}. In der Vorschau stehen sie still, in der App laufen sie live.` : h`<span>${`Spotpreise in Euro, Stand ${standT()}.`}</span> <span>Quelle:</span> <a href="https://gold-api.com" target="_blank" rel="noopener" data-u>Gold-API</a>, <span>Wechselkurs der EZB</span>`}</p>` : h`<p class="mute">Die Kurse sind gerade nicht erreichbar.</p>`);
export const rechnerM = (v = {}) => h`<form class="mt-f" data-form="materialwert"><div class="raster"><label>Material<select name="m">${LEGIERUNG.map(([k, , , n]) => h`<option value="${k}" ${k === v.m && raw('selected')}>${n}</option>`)}</select></label><label>Gewicht in Gramm<input name="g" inputmode="decimal" value="${v.g || ''}" placeholder="z. B. 78"></label><label>Preis der Uhr (freiwillig)<input name="p" inputmode="numeric" value="${v.p || ''}" placeholder="z. B. 14.500"></label></div><output class="mt-o" aria-live="polite">${ergebnis({ m: v.m || '750', g: v.g || '', p: v.p || '' })}</output><p class="mute klein-t">Nur das Metall wiegen, also ohne Werk, Glas und Lederband. Scheideanstalten zahlen etwas weniger als den Kurs.</p></form>`;
const les = (s) => { s = String(s || '').replace(/[^\d.,]/g, ''); if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else if (/\.\d{1,2}$/.test(s)) s = s.replace(/,/g, ''); else s = s.replace(/[.,]/g, ''); return Number(s) || 0; };
export function ergebnis(d) { const l = LEGIERUNG.find((x) => x[0] === d.m), g = les(d.g), p = les(d.p), w = l && preis(l) * g; if (!(w > 0)) return h`<span class="mute">Gib das Gewicht ein, dann siehst du den Materialwert.</span>`; const a = p ? Math.min(1, w / p) : 0; return h`<span>Materialwert</span><strong data-u>${ganz(w)}</strong>${p > 0 && h`<i style="--w:${(a * 100).toFixed(1)}%"></i><span>${w >= p ? 'Das Metall ist mehr wert als der Preis der Uhr.' : `${Math.round(a * 100)} % vom Preis stecken im Metall, ${ganz(p - w)} zahlst du für die Uhr selbst.`}</span>`}`; }
document.addEventListener('input', (e) => { const f = e.target.closest?.('[data-form=materialwert]'); if (f) $('output', f).innerHTML = html(ergebnis(Object.fromEntries(new FormData(f)))); });
export const metallDialog = (v) => h`<h2>Edelmetalle</h2>${metallTafel()}<h3>Was ist das Gold an der Uhr wert?</h3>${rechnerM(v)}`;
export const metallDa = () => !!D?.list.length;
export const ausMaterial = (m = '') => (/stahl|bicolor/i.test(m) ? null : /platin/i.test(m) ? 'P950' : /gold/i.test(m) ? '750' : /silber/i.test(m) ? 'S925' : null);
