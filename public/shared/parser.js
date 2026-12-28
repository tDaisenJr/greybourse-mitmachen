// Liest Händler-Nachrichten, wie sie in WhatsApp-Gruppen stehen, und macht daraus strukturierte Angebote.
import { ALIASES, MODEL_HINTS, NICKS, familie, lookupRef, normRef } from './catalog.js';

const WA_PREFIX = /^\s*(?:\u200e)?\[?\d{1,2}[./]\d{1,2}[./]\d{2,4},?\s+\d{1,2}:\d{2}(?::\d{2})?\]?\s*(?:-\s*)?[^:]{1,40}:\s*/;
const BUY = /\b(wtb|ntb|ntq|iso|suche|gesucht|gesuch|suchen|ankauf|kaufe|looking (?:for|to buy)|want to buy|in search of|lf|need|need(?:ed)? to (?:buy|quote)|sold order|(?:soft|medium|hard) call)\b/i;
// Wie ernst ist das Gesuch: fester Kunde oder erst eine Preisfrage
const FEST = /\b(hard call|sold order|kunde wartet|client (?:is )?(?:waiting|ready)|ready to buy|ready buyer|(?:cash|payment|funds|geld) (?:is |ist )?(?:ready|bereit|da)|sofort|dringend|urgent|asap|kaufe sofort|feste?r? (?:kunde|auftrag))\b/i;
const FRAGE = /\b(ntq|need to quote|soft call|quotes?|preis ?anfrage|nur preis)\b/i;
const KUNDE = /\b(client|customer|kunde|kunden|kundin|kundenauftrag|sold order|(?:medium|hard) call)\b/i;
const FARBE = { Schwarz: 'schwarz|black', 'Weiß': 'wei(?:ß|ss)e?s?|white|panda', Blau: 'blau|blue', 'Grün': 'grün|gruen|green', Silber: 'silber|silver', Grau: 'grau|grey|gray|rhodium|slate', Rot: 'rot|red', Champagner: 'champagner|champagne', Braun: 'braun|brown|chocolate', 'Türkis': 'türkis|tiffany|turquoise', Rosa: 'rosa|pink|salmon|lachs' };
const FW = { $: 'USD', usd: 'USD', usdt: 'USDT', chf: 'CHF', gbp: 'GBP', '£': 'GBP', hkd: 'HKD', aed: 'AED', sgd: 'SGD', jpy: 'JPY' };
const SELL = /\b(wts|wtt|fsot|fso|biete|verkaufe|abzugeben|for sale|fs|selling|available|verfügbar)\b/i;
const word = (w) => new RegExp('(^|[^a-zäöüß])' + w.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&') + '(?=$|[^a-zäöüß])', 'i');

function findPrice(t) {
  // 11.900 €, € 11900, 11,9k, 11.900,- VB, 11900 eur
  const num = '(\\d{1,3}(?:[.,\'’ ]\\d{3})+(?!\\d)|\\d{3,7})(?:[.,]\\d{2}(?!\\d))?';
  const tries = [
    [new RegExp('(?:€|eur|euro)\\s*' + num, 'i'), 1], [new RegExp('(?:\\$|£|\\b(?:usdt?|chf|gbp|hkd|aed|sgd|jpy)\\b)\\s*' + num + '(?!\\s*k\\b)', 'i'), 1], [new RegExp(num + '\\s*(?:\\$|£|(?:usdt?|chf|gbp|hkd|aed|sgd|jpy)\\b)', 'i'), 1], [new RegExp(num + '\\s*(?:,-|,–|€|eur\\b|euro\\b)', 'i'), 1],
    [/(\d{1,3}(?:[.,]\d{1,2})?)\s*k\b/i, 1000],
  ];
  for (const [re, f] of tries) {
    const m = t.match(re); if (!m) continue;
    const v = f === 1000 ? Math.round(parseFloat(m[1].replace(',', '.')) * 1000) : parseInt(m[1].replace(/[.,'’ ]/g, ''), 10);
    if (v >= 50) return { value: v, text: m[0] };
  }
  const kw = t.match(new RegExp('\\b' + '(?:preis|vb|fp|festpreis|price|asking|bis|max\\.?|maximal|budget|up to|unter|under|below)\\s*:?\\s*' + num, 'i'));
  if (kw && !/^(?:19[4-9]|20[0-4])\d$/.test(kw[1])) return { value: parseInt(kw[1].replace(/[.,'’ ]/g, ''), 10), text: kw[0] };
  // 11.900 ohne Währung
  const bare = t.match(/(?:^|\s)(\d{1,3}[.,]\d{3})(?=\s|$|[;!])/);
  return bare ? { value: parseInt(bare[1].replace(/[.,]/, ''), 10), text: bare[1] } : null;
}

function findRef(t) {
  const tokens = t.split(/[\s,;()|]+/).map((x) => x.replace(/^[^\w]+|[^\w]+$/g, '')).filter(Boolean);
  for (const k of tokens) if (k.length > 3) { const hit = lookupRef(k); if (hit) return { ref: hit.ref, hit }; }
  const lab = t.match(/\bref\.?\s*:?\s*([A-Z0-9][A-Z0-9./-]{2,})/i);
  if (lab && /\d/.test(lab[1])) return { ref: lab[1].toUpperCase().replace(/[.,]+$/, ''), hit: lookupRef(lab[1]) || familie(lab[1]) };
  for (const k of tokens) if (/^\d{4}$/.test(k) && !/^(19|20)\d\d$/.test(k)) { const f = familie(k); if (f) return { ref: k, hit: f }; }
  for (const k of tokens) {
    if (/^(19|20)\d{2}$/.test(k) || /^\d{1,2}[./]\d{2,4}$/.test(k) || /^\d{1,3}(\.\d{3})+$/.test(k) || /mm$|k$/i.test(k)) continue;
    if (/^\d{5,6}[A-Z]{0,5}$/i.test(k) || /^[A-Z]{1,5}\d{3,}[A-Z0-9]*$/i.test(k) || /^\d{3}\.\d{2}\.[\d.]+$/.test(k) || /^\d{4}[/A-Z][A-Z0-9/-]*$/i.test(k)) return { ref: k.toUpperCase(), hit: familie(k) };
  }
  for (const [n, ref] of Object.entries(NICKS)) if (new RegExp('\\b' + n + '\\b', 'i').test(t)) return { ref, hit: lookupRef(ref) };
  return { ref: '', hit: null };
}

function one(text, defType) {
  const t = text.replace(/\s+/g, ' ').replace(/[*_~]/g, '').trim();
  const price = findPrice(t);
  const noPrice = price ? t.replace(price.text, ' ') : t;
  const { ref, hit } = findRef(noPrice);
  let brand = hit?.brand || '';
  if (!brand) for (const [a, b] of Object.entries(ALIASES)) if (word(a).test(t)) { brand = b; break; }
  let model = hit?.model || '';
  if (!model) for (const [m, b] of Object.entries(MODEL_HINTS)) if (word(m).test(t.replace(/gmt master/i, 'gmt-master'))) {
    brand ||= b; model = m.replace(/(^|[ -])[a-zä]/g, (c) => c.toUpperCase()); break;
  }
  const roh = noPrice.replace(ref, ' '), J = '(19[4-9]\\d|20[0-4]\\d)', spanne = roh.match(new RegExp('\\b' + J + '\\s*(?:-|–|bis|to)\\s*' + J + '\\b', 'i')), kurz = roh.match(/\bN?(?:0?[1-9]|1[0-2])\/(\d{2})\b(?!\/)/);
  const years = spanne?.[1] || (roh.match(new RegExp('\\b' + J + '\\b')) || [])[1] || (kurz && +kurz[1] < 50 ? '20' + kurz[1] : null);
  const bisJahr = spanne?.[2] || (years && new RegExp('(?:bis|before|older than|vor|up to|max\\.?)\\s*' + years, 'i').test(roh) ? years : null), genau = years && !spanne && !bisJahr && !new RegExp('(?:ab|from|newer than|min\\.?|since)\\s*' + years + '|' + years + '\\s*(?:\\+|oder (?:neuer|jünger)|or (?:newer|later|younger)|and up|ff)', 'i').test(roh);
  const low = t.toLowerCase();
  const full = /full ?-?set|fullset|full kit|komplett|complete|\bb\s?[&+]\s?p\b|box (und|&|\+|and) pap/.test(low);
  const naked = /nur (die )?uhr|watch only|naked|ohne (box|b\s?&\s?p)/.test(low);
  const condition = /ungetragen|unworn|bnib|\bnib\b|\bnos\b|\blnib\b|stickered|neu verklebt|verklebt|\bneu\b|brand ?new/.test(low) ? 'Ungetragen'
    : /neuwertig|\blnib\b|like new|mint(?! green)|excellent|slider|sehr gut|wie neu|lnew/.test(low) ? 'Sehr gut'
    : /defekt|bastler/.test(low) ? 'Defekt' : /getragen|gut|used|worn/.test(low) ? 'Gut' : '';
  const type = BUY.test(t) ? 'buy' : SELL.test(t) ? 'sell' : defType || 'sell';
  const cur = price ? FW[(t.slice(Math.max(0, t.indexOf(price.text) - 5), t.indexOf(price.text) + price.text.length + 6).match(/\$|£|\b(?:usdt?|chf|gbp|hkd|aed|sgd|jpy)\b/i) || [''])[0].toLowerCase()] || '' : '';
  const dial = (Object.entries(FARBE).find(([, w]) => new RegExp(`\\b(?:${w})[ -]?(?:dial|face|zifferblatt|blatt|zb|index)|(?:dial|zifferblatt|blatt|zb)\\s*:?\\s*(?:${w})(?![a-zäöü])`, 'i').test(t)) || [''])[0];
  const kauf = type === 'buy' ? { firm: FEST.test(t) ? 'fest' : FRAGE.test(t) ? 'frage' : '', kunde: KUNDE.test(t) ? 1 : 0, year_max: bisJahr ? +bisJahr : genau ? +years : null } : {};
  if (type === 'buy' && bisJahr && !spanne) return { type, brand, model, ref, year: null, price: cur ? null : price?.value ?? null, cur, fremd: cur ? price.value : null, dial, ...kauf, condition, box: naked ? 0 : full || /mit box|\bbox\b/.test(low) ? 1 : 0, papers: naked ? 0 : full || /papiere|papers|karte|\bcard\b/.test(low) ? 1 : 0, note: text.trim().slice(0, 400) };
  return { cur, fremd: cur ? price.value : null, dial, ...kauf, type, brand, model, ref, year: years ? +years : null, price: cur ? null : price?.value ?? null, condition,
    box: naked ? 0 : full || /mit box|\bbox\b/.test(low) ? 1 : 0,
    papers: naked ? 0 : full || /papiere|papers|karte|\bcard\b/.test(low) ? 1 : 0, note: text.trim().slice(0, 400) };
}
const useful = (o) => o.ref || (o.brand && (o.model || o.price)) || (o.model && (o.price || o.type === 'buy'));

export function parseOffers(input) {
  const lines = String(input || '').slice(0, 20000).split(/\r?\n/);
  const blocks = [[]];
  for (const l of lines) {
    const start = WA_PREFIX.test(l);
    const clean = l.replace(WA_PREFIX, '').trim();
    if ((start || !clean) && blocks.at(-1).length) blocks.push([]);
    if (clean) blocks.at(-1).push(clean);
  }
  const out = []; let head = '';
  for (const b of blocks.filter((x) => x.length)) {
    const each = b.map((l) => one(l));
    const own = each.filter((o) => o.ref || o.model).length;
    if (own > 1) { // Liste: eine Uhr pro Zeile, Überschrift wie "Suche:" gilt für alle
      let type = '';
      b.forEach((l) => {
        const t = one(l, type);
        if (useful(t)) out.push(t);
        else if (BUY.test(l)) type = 'buy'; else if (SELL.test(l)) type = 'sell';
      });
    } else {
      const o = one(b.join('\n'), head); if (useful(o)) { out.push(o); head = ''; }
      else head = BUY.test(b.join(' ')) ? 'buy' : SELL.test(b.join(' ')) ? 'sell' : '';
    }
  }
  return out.slice(0, 50);
}
export { normRef };
