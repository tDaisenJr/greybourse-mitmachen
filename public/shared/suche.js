// Versteht, was jemand in die Suche tippt: Spitznamen, Kürzel, Tippfehler, Preise, Baujahr und Lieferumfang.
// Aus „ap royla oak bis 40k full set“ wird: Audemars Piguet, Royal Oak, höchstens 40.000 €, mit Box und Papieren.
import { ALIASES, CATALOG, MODEL_HINTS, normRef } from './catalog.js';

// Spitznamen und alle Referenzen, die Händler so nennen
const SPITZ = [['batman|batgirl', '126710BLNR 116710BLNR'], ['pepsi', '126710BLRO 116719BLRO 16710BLRO'], ['sprite', '126720VTNR'], ['root ?beer', '126711CHNR 126715CHNR'], ['hulk', '116610LV'], ['starbucks', '126610LV'], ['kermit', '16610LV'],
  ['smurf|schlumpf', '116619LB'], ['bluesy', '126613LB 116613LB'], ['john mayer', '116508'], ['jumbo', '16202ST 15202ST']];
// Kürzel, die im Text einer Anzeige so nicht stehen. Sie ersetzen das Wort.
const KURZ = { ap: ALIASES.ap, pp: ALIASES.pp, vc: ALIASES.vc, jlc: ALIASES.jlc, rlx: 'Rolex', gs: 'Grand Seiko', go: 'Glashütte Original', bb: 'Black Bay', bb58: ['Black Bay Fifty-Eight', 'Black Bay 58'], 58: ['Fifty-Eight', '58'], dj: 'Datejust', op: 'Oyster Perpetual', dd: 'Day-Date', ro: 'Royal Oak', speedy: 'Speedmaster', seadweller: 'Sea-Dweller', skydweller: 'Sky-Dweller', daydate: 'Day-Date', gmt2: 'GMT-Master II' };
const WOERTER = [...new Set([...Object.keys(CATALOG), ...Object.values(CATALOG).flat().map((x) => x[1]), ...Object.keys(MODEL_HINTS)].join(' ').toLowerCase().split(/[\s-]+/).filter((x) => /^[a-zà-ÿ]{4,}$/.test(x)))];

// Abstand zweier Wörter. Vertauschte Nachbarn zählen als ein Fehler.
function abstand(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1; let vor2, vor = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const z = [i]; for (let j = 1; j <= b.length; j++) { z[j] = Math.min(vor[j] + 1, z[j - 1] + 1, vor[j - 1] + (a[i - 1] !== b[j - 1])); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) z[j] = Math.min(z[j], vor2[j - 2] + 1); }
    if (Math.min(...z) > max) return max + 1; vor2 = vor; vor = z;
  }
  return vor[b.length];
}
const gross = (w) => { for (const t of [...Object.keys(CATALOG), ...Object.values(CATALOG).flat().map((x) => x[1])]) for (const x of t.split(/[\s-]+/)) if (x.toLowerCase() === w) return x; return w[0].toUpperCase() + w.slice(1); };
export function berichtigt(t) {
  const w = t.toLowerCase(); if (!/^[a-zà-ÿ]{4,20}$/.test(w) || WOERTER.some((x) => x.includes(w))) return '';
  const max = w.length > 6 ? 2 : 1; let best = '', d = max + 1; for (const x of WOERTER) { const n = abstand(w, x, max); if (n < d && x[0] === w[0]) { best = x; d = n; } } return best && gross(best);
}

const ZAHL = String.raw`(\d{1,3}(?:[.,'’]\d{3})+|\d{1,7}(?:[.,]\d{1,2})?)\s*(k|tsd\.?|tausend)?\s*(€|euro|eur)?`;
const wert = (z, k) => (k ? Math.round(parseFloat(z.replace(',', '.')) * 1000) : parseInt(z.replace(/[.,'’](?=\d{3}(?!\d))/g, ''), 10));
const jahr = (n, k, e) => !k && !e && n >= 1940 && n < 2050;
export function deuten(text) {
  let s = ` ${String(text || '').slice(0, 200)} `; const o = { worte: [], sinn: [], zusatz: [] };
  const nimm = (re, f) => { s = s.replace(re, (m, ...a) => { const x = f(...a); if (x === false) return m; o.zusatz.push(m.trim()); return ' '; }); };
  nimm(new RegExp(String.raw`(?<=\s)(\d{1,3}(?:[.,]\d{1,3})?|\d{4,6})\s*(k)?\s*[-–]\s*(\d{1,3}(?:[.,]\d{1,3})?|\d{4,6})\s*(k|€|euro|eur)(?=\s)`, 'gi'), (a, ka, b, e) => { const k = /k/i.test(e), x = wert(a, ka || k), y = wert(b, k); if (!(x >= 50 && y > x)) return false; o.pmin = x; o.pmax = y; });
  nimm(new RegExp(String.raw`(?<=\s)(bis|unter|max\.?|höchstens|under|up to)\s+(?:zu\s+)?${ZAHL}(?=[\s,;])`, 'gi'), (_, z, k, e) => { const n = wert(z, k); if (jahr(n, k, e)) o.ymax = n; else if (n >= 50) o.pmax = n; else return false; });
  nimm(new RegExp(String.raw`(?<=\s)(ab|über|mindestens|from|over)\s+${ZAHL}(?=[\s,;])`, 'gi'), (_, z, k, e) => { const n = wert(z, k); if (jahr(n, k, e)) o.ymin = n; else if (n >= 50) o.pmin = n; else return false; });
  nimm(/(?<=\s)(?:mit\s+)?(full ?set|box (?:und|&|and) papiere?n?|box (?:&|and) papers|b ?& ?p)(?=[\s,;])/gi, () => { o.set = 1; });
  for (const [n, refs] of SPITZ) s = s.replace(new RegExp(`(?<=\\s)(${n})(?=[\\s,;])`, 'gi'), (m) => { o.worte.push({ text: [m], refs: refs.split(' ') }); o.sinn.push([m, refs.replaceAll(' ', ', ')]); return ' '; });
  for (const t of s.split(/[\s,;]+/).filter(Boolean).slice(0, 8)) {
    const kurz = Object.hasOwn(KURZ, t.toLowerCase()) && KURZ[t.toLowerCase()]; if (kurz) { o.worte.push({ text: [].concat(kurz), refs: [] }); o.sinn.push([t, [].concat(kurz)[0]]); continue; }
    const n = normRef(t), neu = berichtigt(t); if (neu) o.sinn.push([t, neu]); o.worte.push({ text: neu ? [t, neu] : [t], refs: n.length > 2 ? [n] : [], jahr: /^(19[4-9]\d|20[0-4]\d)$/.test(t) ? +t : 0 });
  }
  return o;
}
// Bedingungen für die Datenbank. heu: Text, in dem gesucht wird. t: Kürzel der Tabelle
export function sucheSql(o, heu, t) {
  const like = (x) => `%${x.replace(/[\\%_]/g, '\\$&')}%`;
  return o.worte.map((w) => { const s = [], a = []; for (const x of w.text) { s.push(`${heu} LIKE ? ESCAPE '\\'`); a.push(like(x)); } for (const x of w.refs) { s.push(`${t}.nref LIKE ?`); a.push(x + '%'); } if (w.jahr) { s.push(`${t}.year=?`); a.push(w.jahr); } return { s: `(${s.join(' OR ')})`, a }; });
}
