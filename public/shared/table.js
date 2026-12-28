// Liest Tabellen aus Excel oder CSV und ordnet die Spalten von selbst zu. Ohne Kopfzeile hilft der WhatsApp-Leser.
import { BRANDS, CONDITIONS, ALIASES, lookupRef } from './catalog.js';
import { parseOffers } from './parser.js';
const COLS = { brand: /^(marke|brand|hersteller)/, ref: /^(ref|referenz|reference|modellnummer)/, model: /^(modell|model|name|bezeichnung|titel|title)/, year: /^(jahr|baujahr|year)/, condition: /^(zustand|condition)/, cost: /^(ek\b|einkauf|einstand|cost|purchase|kaufpreis)/, price: /^(vk\b|preis|verkauf|price|sale|asking)/,
  box: /^(box|originalbox)/, papers: /^(papiere|papers|karte)/, serial: /^(serie|serial|sn\b)/, city: /^(ort|standort|stadt|city|location)/, descr: /^(beschreibung|description|notiz|text)/, bought: /^(datum|gekauft|einkaufsdatum|date|purchased)/ };
export function split(text, sep) {
  const rows = [[]]; let cell = '', q = false;
  for (let i = 0; i < text.length; i++) { const x = text[i];
    if (q) { if (x === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += x; }
    else if (x === '"' && !cell) q = true; else if (x === sep) { rows.at(-1).push(cell.trim()); cell = ''; } else if (x === '\n') { rows.at(-1).push(cell.trim()); cell = ''; rows.push([]); } else if (x !== '\r') cell += x; }
  rows.at(-1).push(cell.trim()); return rows.filter((r) => r.some(Boolean));
}
export const money = (v) => { let s = String(v ?? '').replace(/[^\d.,]/g, ''); if (!s) return null; const dec = s.match(/[.,](\d{1,2})$/); if (dec) s = s.slice(0, -dec[0].length); s = s.replace(/[.,]/g, ''); return s ? Number(s) : null; };
const yes = (v) => (/^(1|x|ja|j|yes|y|true|vorhanden|✓)/i.test(v || '') ? 1 : 0);
const date = (v) => { let m = String(v || '').match(/^(\d{1,2})\.(\d{1,2})\.(\d{2,4})$/); if (m) return `${m[3].length === 2 ? '20' + m[3] : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; m = String(v || '').match(/^\d{4}-\d{2}-\d{2}/); return m ? m[0] : ''; };
const cond = (v) => { const s = String(v || '').toLowerCase(), hit = CONDITIONS.find((c) => c.toLowerCase() === s); return hit || (/unge|unworn|neu\b|new/.test(s) ? 'Ungetragen' : /sehr|very|mint|neuwertig|excellent/.test(s) ? 'Sehr gut' : /defekt|broken/.test(s) ? 'Defekt' : /fair|befried/.test(s) ? 'Befriedigend' : 'Gut'); };
const brandOf = (v) => BRANDS.find((b) => b.toLowerCase() === String(v || '').toLowerCase()) || ALIASES[String(v || '').toLowerCase()] || '';
export function parseStock(input) {
  const text = String(input || '').replace(/^\uFEFF/, '').slice(0, 300000), first = text.split('\n')[0] || '', sep = first.includes('\t') ? '\t' : (first.match(/;/g) || []).length >= (first.match(/,/g) || []).length ? ';' : ',';
  const rows = split(text, sep), map = {}; (rows[0] || []).forEach((h, i) => { for (const [k, re] of Object.entries(COLS)) if (map[k] === undefined && re.test(h.toLowerCase())) { map[k] = i; break; } });
  if ((map.ref === undefined && map.brand === undefined) || Object.keys(map).length < 2) return parseOffers(text).filter((o) => o.type === 'sell').map((o) => ({ brand: o.brand, model: o.model || '', ref: o.ref, year: o.year, condition: o.condition || 'Gut', price: o.price, cost: null, box: o.box, papers: o.papers, serial: '', city: '', descr: '', bought: '' }));
  return rows.slice(1, 201).map((r) => { const g = (k) => (map[k] === undefined ? '' : r[map[k]] || ''), hit = lookupRef(g('ref'));
    return { brand: brandOf(g('brand')) || hit?.brand || '', model: g('model') || hit?.model || '', ref: g('ref'), year: Number((g('year').match(/\d{4}/) || [])[0]) || null, condition: cond(g('condition')), price: money(g('price')), cost: money(g('cost')), box: yes(g('box')), papers: yes(g('papers')), serial: g('serial'), city: g('city'), descr: g('descr'), bought: date(g('bought')) }; });
}
