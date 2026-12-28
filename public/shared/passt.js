// Passt eine Uhr zu einem Gesuch? Eine Logik für Server, Börse und Startseite.
import { CONDITIONS, normRef } from './catalog.js';
const GRAD = (z) => { const i = CONDITIONS.indexOf(z); return i < 0 ? null : i; };
export const gleicheRef = (a, b) => { const x = normRef(a), y = normRef(b); return !!x && !!y && (x === y || (Math.min(x.length, y.length) >= 4 && (x.startsWith(y) || y.startsWith(x)))); };
const wort = (s) => String(s || '').toLowerCase().replace(/fifty[- ]eight/g, '58').replace(/[^a-z0-9äöüß]+/g, ' ').trim();
const teil = (a, b) => ` ${a} `.includes(` ${b} `);
export const gleicheUhr = (g, u) => (g.ref && u.ref ? gleicheRef(g.ref, u.ref) : !!g.model && g.brand === u.brand && (teil(wort(u.model), wort(g.model)) || teil(wort(g.model), wort(u.model))));
// null = andere Uhr. Sonst: ok, und in `aber`, was vom Wunsch abweicht. Bis 10 % über Budget gilt als knapp.
export function passt(g, u) {
  if (!gleicheUhr(g, u)) return null; const aber = [];
  if (g.price && u.price > g.price) { if (u.price > g.price * 1.1) return null; aber.push(['preis', u.price - g.price]); }
  if (g.year && u.year && u.year < g.year) aber.push(['alt', u.year]); if (g.year_max && u.year && u.year > g.year_max) aber.push(['neu', u.year]);
  if (g.box && g.papers && !(u.box && u.papers)) aber.push(['set']); else if (g.box && !u.box) aber.push(['box']); else if (g.papers && !u.papers) aber.push(['papiere']);
  if (GRAD(g.condition) != null && GRAD(u.condition) != null && GRAD(u.condition) > GRAD(g.condition)) aber.push(['zustand', u.condition]);
  if (g.dial && u.dial && g.dial !== u.dial) aber.push(['blatt', u.dial]);
  return { ok: !aber.length, aber };
}
// Was vom Kundenpreis übrig bleibt, nach Steuer auf die Differenz. Und umgekehrt: höchster Einkauf für eine Wunschmarge.
export const bleibt = (verkauf, einkauf, satz = 19) => { const d = verkauf - einkauf; return d - Math.max(0, Math.round((d * satz) / (100 + satz))); };
export const hoechstens = (verkauf, marge, satz = 19) => Math.max(0, Math.floor((verkauf - (marge * (100 + satz)) / 100) / 10) * 10);
