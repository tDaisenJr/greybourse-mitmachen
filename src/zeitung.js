// Die Zeitung: Überschriften aus den Feeds der Uhrenmagazine und der offenen Nachrichtensuche GDELT, dazu Auktionen, Termine und Edelmetalle.
// Gespeichert werden nur Überschrift, Quelle, Zeit und Link. Gelesen wird beim Magazin selbst.
import { fail, str, int, one, r, A, ADM, DAY } from './base.js';
import { HAMMER, TERMINE, ERLOESE, AQ, AUKTION_STAND } from '../public/shared/auktionen.js';
import { today } from './extra.js';

export const FEEDS = [
  ['Uhrenkosmos', 'https://www.uhrenkosmos.com/feed/', 'de'], ['Chrononautix', 'https://chrononautix.com/feed/', 'de'], ['Neue Uhren', 'https://www.neueuhren.de/feed/', 'de'], ['Zeigr', 'https://zeigr.com/feed/', 'de'],
  ['Monochrome', 'https://monochrome-watches.com/feed/', 'en'], ['Fratello', 'https://www.fratellowatches.com/feed/', 'en'], ['aBlogtoWatch', 'https://www.ablogtowatch.com/feed/', 'en'], ['SJX', 'https://watchesbysjx.com/feed', 'en'], ['WatchPro', 'https://www.watchpro.com/feed/', 'en'], ['Time+Tide', 'https://timeandtidewatches.com/feed/', 'en'], ['Worn & Wound', 'https://wornandwound.com/feed/', 'en'], ['Quill & Pad', 'https://quillandpad.com/feed/', 'en'], ['Deployant', 'https://deployant.com/feed/', 'en'], ['Haute Time', 'https://www.hautetime.com/feed/', 'en'],
];
const G = (q) => 'https://api.gdeltproject.org/api/v2/doc/doc?mode=artlist&format=json&maxrecords=60&timespan=2d&sort=datedesc&query=' + encodeURIComponent(q);
export const SUCHE = [['de', G('(Rolex OR "Patek Philippe" OR "Audemars Piguet" OR Luxusuhren OR Uhrenmarkt OR Uhrenindustrie) sourcelang:german')], ['en', G('("Rolex watch" OR "Patek Philippe" OR "Audemars Piguet" OR "watch auction" OR "Swiss watch exports" OR "luxury watch market") sourcelang:english')]];

export const MARKEN = ['Rolex', 'Patek Philippe', 'Audemars Piguet', 'Omega', 'Cartier', 'Tudor', 'A. Lange & Söhne', 'Vacheron Constantin', 'IWC', 'Jaeger-LeCoultre', 'Breitling', 'Panerai', 'TAG Heuer', 'Hublot', 'Richard Mille', 'F.P. Journe', 'Grand Seiko', 'Seiko', 'Zenith', 'Blancpain', 'Breguet', 'Glashütte Original', 'Nomos', 'Longines', 'Tissot', 'Hamilton', 'Oris', 'Chopard', 'Bulgari', 'Girard-Perregaux', 'Ulysse Nardin', 'Swatch', 'Citizen', 'Casio', 'Sinn', 'Junghans', 'Hermès'];
const flach = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), MRE = MARKEN.map((m) => [m, new RegExp('(^|[^a-z])' + flach(m).replace(/^a\. /, '').replace(/^f\.p\. /, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[ -]/g, '[ -]?') + '($|[^a-z])')]);
export const marken = (t) => { const f = flach(t), l = MRE.filter(([, re]) => re.test(f)).map(([m]) => m); return l.includes('Grand Seiko') ? l.filter((x) => x !== 'Seiko') : l; };
const AUK = /auktion|versteiger|unter den hammer|zuschlag|auction|hammer price|under the hammer|sotheby|christie|phillips|antiquorum|bonhams/i, HANDEL = /preis|markt|export|umsatz|handel|händler|gewinn|zoll|zölle|price|market|sales|retail|tariff|dealer|business|revenue|pre-owned|secondary/i, NEUES = /neu[ :e]|vorstell|premiere|limitiert|introduc|new[: ]|launch|unveil|limited|first look|hands-on|im test|review/i;
export const rubrik = (t) => (AUK.test(t) ? 'auktion' : HANDEL.test(t) ? 'markt' : NEUES.test(t) ? 'neuheit' : 'magazin');
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '–', hellip: '…', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', bdquo: '„', auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü', szlig: 'ß', eacute: 'é', egrave: 'è', times: '×' };
const zeichen = (n) => (n > 31 && n < 0x110000 && !(n >= 0xd800 && n < 0xe000) ? String.fromCodePoint(n) : ' ');
const ent = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => (e[0] === '#' ? zeichen(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] ?? m));
const rein = (s) => ent(ent(String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1'))).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const adresse = (u) => { try { const x = new URL(u); if (!/^https?:$/.test(x.protocol) || x.username) return ''; for (const k of [...x.searchParams.keys()]) if (/^(utm_|fbclid|gclid|mc_)/i.test(k)) x.searchParams.delete(k); x.hash = ''; return x.href.length < 600 ? x.href : ''; } catch { return ''; } };
export function ausRss(xml, quelle, lang) {
  return (String(xml).match(/<(item|entry)[\s>][\s\S]*?<\/\1>/g) || []).slice(0, 60).map((x) => {
    const t = (n) => (new RegExp(`<${n}[^>]*>([\\s\\S]*?)</${n}>`).exec(x) || [])[1], link = adresse(rein(t('link')) || (/<link[^>]*href="([^"]+)"/.exec(x) || [])[1]);
    return { titel: rein(t('title')).replace(/ \| [^|]{2,24}$/, ''), url: link, quelle, lang, t: Date.parse(rein(t('pubDate') || t('published') || t('updated'))) };
  });
}
export function ausGdelt(text, lang) { let j; try { j = JSON.parse(text); } catch { return []; } const t = (s) => { const m = /^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/.exec(s || ''); return m ? Date.UTC(m[1], m[2] - 1, m[3], m[4], m[5], m[6]) : NaN; };
  return (Array.isArray(j.articles) ? j.articles : []).map((a) => ({ titel: rein(a.title).replace(/ ([,.:;!?])/g, '$1').replace(/ [|–-] [^|–-]{2,40}$/, ''), url: adresse(a.url), quelle: String(a.domain || '').replace(/^www\./, '').slice(0, 60), lang, t: t(a.seendate), breit: 1 })).filter((a) => /uhr|watch|rolex|patek|piguet|horolog|chronograph|zeitmesser|timepiece/i.test(a.titel)); }
const kern = (s) => flach(s).replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 120);
export function aufnehmen(db, liste, now) {
  let n = 0; for (const x of liste) {
    if (!x.titel || x.titel.length < 12 || !x.url || !(x.t > now - 14 * DAY) || x.t > now + DAY) continue; const titel = x.titel.slice(0, 240), k = kern(titel);
    if (db.get('SELECT 1 FROM news WHERE url=? OR kern=?', x.url, k)) continue; n += db.run('INSERT OR IGNORE INTO news(url,kern,titel,quelle,lang,rubrik,marken,breit,t,created) VALUES(?,?,?,?,?,?,?,?,?,?)', x.url, k, titel, x.quelle, x.lang, rubrik(titel), marken(titel).join('|'), x.breit ? 1 : 0, Math.min(x.t, now), now).changes;
  }
  return n;
}
// Edelmetalle: ein Kurs je Metall, dazu ein Punkt pro Stunde für die Linie
export const METALLE = { XAU: 'Gold', XAG: 'Silber', XPT: 'Platin', XPD: 'Palladium' };
export function kursMerken(db, sym, eur, now, stand) { if (!METALLE[sym] || !(eur > 0) || eur > 1e6) return; const alt = db.get('SELECT eur FROM kurse WHERE sym=? ORDER BY stunde DESC LIMIT 1', sym); if (alt && Math.abs(eur / alt.eur - 1) > .4) return; db.run('INSERT INTO kurse(sym,stunde,eur,t) VALUES(?,?,?,?) ON CONFLICT(sym,stunde) DO UPDATE SET eur=excluded.eur, t=excluded.t', sym, Math.floor(now / 36e5), eur, stand || now); }
const setz = (db, k, v) => db.run('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', k, v), lies = (db, k) => db.get('SELECT value FROM settings WHERE key=?', k)?.value;
export const zeitungStand = (db, t) => (t ? setz(db, 'zeitung', t) : lies(db, 'zeitung') || 0);

function metalle(c) {
  const seit = Math.floor((c.now - 7 * DAY) / 36e5), tag = today(c.now), list = Object.entries(METALLE).flatMap(([sym, name]) => {
    const l = c.db.all('SELECT stunde,eur,t FROM kurse WHERE sym=? AND stunde>=? ORDER BY stunde', sym, seit), z = l.at(-1); if (!z) return []; const vor = l.filter((x) => today(x.stunde * 36e5) < tag).at(-1);
    return [{ sym, name, gramm: z.eur / 31.1034768, t: z.t, diff: vor ? z.eur / vor.eur - 1 : null, linie: l.filter((_, i) => l.length < 50 || i % 4 === 0 || i === l.length - 1).map((x) => Math.round(x.eur / 31.1034768 * 1000) / 1000) }];
  });
  return { list, beispiel: !!c.env.demo };
}
r('GET', '/metalle', {}, metalle);
const eintraege = (c, art) => c.db.all('SELECT id,data FROM eintraege WHERE art=? ORDER BY id DESC LIMIT 200', art).map((x) => ({ ...JSON.parse(x.data), id: x.id }));
const quelle = (q) => ({ name: AQ[q][0], url: AQ[q][1] });
r('GET', '/zeitung', { market: 1 }, (c) => {
  const seit = c.now - 5 * DAY, sp = 'id,titel,url,quelle,lang,rubrik,marken,breit,t', roh = c.db.all(`SELECT ${sp} FROM news WHERE t>? ORDER BY t DESC LIMIT 260`, seit), l = roh.length < 24 ? c.db.all(`SELECT ${sp} FROM news ORDER BY t DESC LIMIT 60`) : roh, h = today(c.now);
  return {
    stand: zeitungStand(c.db) || null, beispiel: !!c.env.demo, news: l.map((x) => ({ ...x, marken: x.marken ? x.marken.split('|') : [] })), metalle: metalle(c).list,
    hammer: [...eintraege(c, 'hammer').map((x) => ({ ...x, quelle: { name: x.qname, url: x.qurl } })), ...HAMMER.map(([uhr, preis, geld, haus, ort, tag, q]) => ({ uhr, preis, geld, haus, ort, tag, quelle: quelle(q) }))].sort((a, b) => (a.tag < b.tag ? 1 : a.tag > b.tag ? -1 : b.preis - a.preis)),
    erloese: ERLOESE.map(([haus, ort, tag, mio, lose, q]) => ({ haus, ort, tag, mio, lose, quelle: quelle(q) })), auktionStand: AUKTION_STAND,
    termine: [...eintraege(c, 'termin').map((x) => ({ ...x, quelle: { name: x.qname, url: x.qurl } })), ...TERMINE.map(({ q, ...x }) => ({ ...x, quelle: quelle(q) }))].filter((x) => (x.bis || x.von) >= h).sort((a, b) => (a.von < b.von ? -1 : 1)),
  };
});
const tagF = (v, l) => (/^\d{4}-\d\d-\d\d$/.test(v || '') && !Number.isNaN(Date.parse(v)) ? v : fail(400, `${l} ist ungültig.`)), link = (v) => adresse(str(v, 500, 'Quelle', 1)) || fail(400, 'Die Quelle muss ein Link sein.');
r('POST', '/zeitung/eintrag', ADM, (c) => {
  const b = c.b, art = one(b.art, ['hammer', 'termin'], 'Art'), q = { qname: str(b.qname, 60, 'Name der Quelle', 1), qurl: link(b.qurl), haus: str(b.haus, 80, 'Auktionshaus', 1), ort: str(b.ort, 80, 'Ort', 1) };
  const data = art === 'hammer' ? { uhr: str(b.uhr, 140, 'Uhr', 1), preis: int(b.preis, 1, 1e9, 'Preis', 1), geld: one(b.geld, ['€', '$', 'CHF', '£', 'HK$'], 'Währung'), tag: tagF(b.tag, 'Datum'), ...q } : { titel: str(b.titel, 100, 'Titel', 1), von: tagF(b.von, 'Datum'), ...(b.bis ? { bis: tagF(b.bis, 'Ende') } : {}), art: one(b.sorte || 'auktion', ['auktion', 'messe'], 'Sorte'), ...q };
  if (data.bis && data.bis < data.von) fail(400, 'Das Ende liegt vor dem Anfang.'); return { id: c.db.run('INSERT INTO eintraege(art,data,created) VALUES(?,?,?)', art, JSON.stringify(data), c.now).id };
});
r('DELETE', '/zeitung/eintrag/:id', ADM, (c) => { c.db.run('DELETE FROM eintraege WHERE id=?', c.p.id); });
