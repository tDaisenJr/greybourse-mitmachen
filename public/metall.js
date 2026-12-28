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
const linie = (l, w = 54, hh = 18) => { if (l.length < 3) return ''; const a = Math.min(...l), b = Math.max(...l), k = b - a || 1; return h`<svg class="mt-l" viewBox="0 0 ${w} ${hh}" width="${w}" height="${hh}" aria-hidden="true"><path pathLength="1" d="${l.map((v, i) => `${i ? 'L' : 'M'}${((i / (l.length - 1)) * w).toFixed(1)} ${(hh - 2 - ((v - a) / k) * (hh - 4)).toFixed(1)}`).join('')}"/></svg>`; };
const barren = (sym) => h`<svg class="mt-b mt-${sym}" viewBox="0 0 34 20" aria-hidden="true"><path class="b1" d="M7 4h20l5 13H2z"/><path class="b2" d="M7 4h20l-2.200 3.500H9.200z"/><path class="b3" d="M12 1l5 0-7 19h-5z"/><text x="17" y="15.500" text-anchor="middle">${PZ[sym]}</text></svg>`;
const teile = () => D.list.map((x) => ({ k: x.sym, x, name: x.name, wert: x.gramm }));
const unze = (x) => { const n = x.gramm * 31.1034768; return n < 100 ? eurG(n) : ganz(n); };
const metall = (t) => h`<li data-k="${t.k}" data-w="${t.wert}"><button data-act="metall-auf">${barren(t.x.sym)}<b>${t.name}</b><span class="mt-w">${rollen(eurG(t.wert))}<small>je Gramm</small></span><span class="mt-u"><span data-u>${unze(t.x)}</span> <small>je Unze</small></span>${linie(t.x.linie)}${t.x.diff != null && h`<em class="${richtung(t.x.diff)}" data-u>${proz(t.x.diff)}</em>`}</button></li>`;
const richtung = (d) => (d > 0 ? 'auf' : d < 0 ? 'ab' : '');
// Live heißt: der jüngste Kurs ist höchstens zehn Minuten alt. Sonst steht da, von wann er ist.
const neust = () => Math.max(...D.list.map((x) => x.t)), live = () => !D.beispiel && Date.now() - neust() < 6e5;
const uhrzeit = () => { const t = new Date(neust()), o = { hour: '2-digit', minute: '2-digit' }; return t.toDateString() === new Date().toDateString() ? t.toLocaleTimeString(loc(), o) : t.toLocaleString(loc(), { day: 'numeric', month: 'numeric', ...o }); };
const schild = () => h`<b>${live() ? 'Live' : 'Stand'}</b><span data-u>${uhrzeit()}</span>`;
// Auf der Startseite vor dem Anmelden groß, sonst als schmaler Streifen unter dem Kopf
const ziel = () => $('#mt-gast') || $('#metall');
const reihe = (l) => h`<div class="mt-k"><div class="mt-r"><ul>${l}</ul><ul aria-hidden="true" inert>${l}</ul></div></div>`;
export function metallBand() {
  const b = ziel(), top = $('#metall'); const an = document.documentElement.hasAttribute('data-gaudi'); if (top) top.hidden = !an || b !== top || (D && !D.list.length); if (!an) return; if (!b || !D?.list.length || b.firstChild) return; b.className = b === top ? 'mt' : 'mt gast'; const l = teile().map(metall);
  b.innerHTML = html(h`<span class="mt-s ${live() && 'lebt'}">${schild()}</span>${reihe([l, l, l])}`); laufen($('.mt-k', b));
}
// Das Band läuft von selbst, wird unter dem Zeiger langsamer und lässt sich ziehen und anschubsen
const still = () => document.documentElement.classList.contains('ruhe') || matchMedia('(prefers-reduced-motion:reduce)').matches;
function laufen(k) {
  const r = $('.mt-r', k), ul = r.firstElementChild, grund = k.closest('.gast') ? 46 : 30; let x = 0, v = grund, halt = 0, zug = null, weit = 0, sicht = true, zuletzt = 0, w = 0;
  const sehen = new IntersectionObserver((l) => l.forEach((e) => e.target.classList.toggle('drin', e.isIntersecting)), { root: k, rootMargin: '0px -3% 0px -3%' }); r.querySelectorAll('li').forEach((li) => sehen.observe(li));
  new IntersectionObserver(([e]) => { sicht = e.isIntersecting; }).observe(k); new ResizeObserver(() => { w = ul.offsetWidth; }).observe(ul);
  k.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') halt = 1; }); k.addEventListener('pointerleave', () => { halt = 0; });
  k.addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) { halt = 2; x = Math.max(0, e.target.closest('li').offsetLeft - 60); } }); k.addEventListener('focusout', () => { halt = 0; });
  k.addEventListener('pointerdown', (e) => { if (e.button || still()) return; zug = { x: e.clientX, t: e.timeStamp }; weit = 0; });
  const zieh = (e) => { if (!k.isConnected) return ab(); if (!zug) return; const d = zug.x - e.clientX, t = Math.max(1, e.timeStamp - zug.t); weit += Math.abs(d); if (weit > 5) k.classList.add('zieht'); x += d; v = v * .5 + (d / t) * 500; zug = { x: e.clientX, t: e.timeStamp }; };
  const los = () => { if (zug) { zug = null; v = Math.max(-2400, Math.min(2400, v)); setTimeout(() => k.classList.remove('zieht')); } }, ab = () => { removeEventListener('pointermove', zieh); removeEventListener('pointerup', los); removeEventListener('pointercancel', los); };
  addEventListener('pointermove', zieh); addEventListener('pointerup', los); addEventListener('pointercancel', los); k.addEventListener('dragstart', (e) => e.preventDefault()); k.addEventListener('click', (e) => { if (weit > 5) { e.preventDefault(); e.stopPropagation(); weit = 0; } }, true);
  const takt = (t) => { if (!k.isConnected) { sehen.disconnect(); ab(); return; } requestAnimationFrame(takt); const dt = Math.min(.05, (t - zuletzt) / 1000); zuletzt = t; if (!sicht || document.hidden || !w) return; if (still()) { r.style.transform = ''; return; }
    if (!zug) { const soll = halt === 2 ? 0 : halt ? grund * .25 : grund; v += (soll - v) * Math.min(1, dt * 2.4); x += v * dt; } x = ((x % w) + w) % w; r.style.transform = `translate3d(${-x}px,0,0)`; }; requestAnimationFrame(takt);
}
function nach() { // Neue Werte einsetzen, ohne das Band anzuhalten
  const b = ziel(); if (!b?.firstChild) return; const sch = $('.mt-s', b); sch.innerHTML = html(schild()); sch.classList.toggle('lebt', live()); for (const t of teile()) for (const li of b.querySelectorAll(`[data-k="${t.k}"]`)) { const s = eurG(t.wert), z = li.querySelector('.mt-z'), alt = li.querySelector('.vh').textContent; if (alt === s) continue; const hoch = t.wert > Number(li.dataset.w || 0); li.dataset.w = t.wert;
    if (alt.length !== s.length) li.querySelector('.mt-w').innerHTML = html(h`${rollen(s)}<small>je Gramm</small>`); else { [...s].forEach((c, i) => { const e = z.children[i]; if (e.tagName === 'I') e.style.setProperty('--d', c); else e.textContent = c; }); li.querySelector('.vh').textContent = s; }
    li.querySelector('.mt-u span').textContent = unze(t.x); const em = li.querySelector('em'); if (em && t.x.diff != null) { em.textContent = proz(t.x.diff); em.className = richtung(t.x.diff); } li.classList.remove('puls', 'hoch', 'tief'); void li.offsetWidth; li.classList.add('puls', hoch ? 'hoch' : 'tief'); }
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
