// Daten der Startseite in einem Abruf: Anzeigetafel, Uhr des Tages, Themenwelten, nächstes Treffen. Dazu die Fundstücke.
import { one, r, A, DAY, USER } from './base.js';
import { cards, anreichern, weltSql } from './api.js';
import { alarme, vonGefolgten } from './folgen.js';
import { stuben, anBord, wahl } from './runde.js';
import { give, today } from './extra.js';
import { FUNDE, WELTEN } from '../public/shared/aura.js';
const OFFEN = "l.status='active' AND l.group_id IS NULL AND l.cat='uhr' AND u.suspended=0", VON = 'FROM listings l JOIN users u ON u.id=l.seller_id';
// Zählen kostet bei vielen Uhren Zeit und ändert sich langsam: eine Minute merken
const GEZAEHLT = new WeakMap(); const weltZahlen = (c) => { let x = GEZAEHLT.get(c.db); if (!x || Math.abs(c.now - x.t) > 6e4) GEZAEHLT.set(c.db, (x = { t: c.now, l: Object.keys(WELTEN).map((k) => { const w = weltSql(k); return { k, n: c.db.get(`SELECT COUNT(*) n ${VON} WHERE ${OFFEN} AND ${w.sql}`, ...w.args).n }; }) })); return x.l; };
r('GET', '/start', { market: 1 }, (c) => {
  // Uhr des Tages: für alle dieselbe, wechselt um Mitternacht. Gewählt wird aus den neuesten 200, nicht verkäuflich.
  const ids = c.db.all(`SELECT l.id ${VON} WHERE ${OFFEN} ORDER BY l.created DESC, l.id DESC LIMIT 200`).map((x) => x.id).sort((a, b) => a - b), n = [...today(c.now)].reduce((a, x) => (a * 31 + x.charCodeAt(0)) >>> 0, 7);
  const tag = ids.length ? cards(c, c.db.all(`SELECT l.*, ${USER} ${VON} WHERE l.id=?`, ids[n % ids.length]))[0] : null;
  if (tag) { const m = c.db.get("SELECT COUNT(*) n, AVG(price) p FROM listings WHERE nref=(SELECT nref FROM listings WHERE id=?) AND nref<>'' AND id<>? AND status IN('active','reserved') AND group_id IS NULL", tag.id, tag.id); tag.text = c.db.get('SELECT descr FROM listings WHERE id=?', tag.id).descr.slice(0, 220); tag.schnitt = m.n >= 3 ? Math.round(m.p) : null; }
  const feld = 'l.id,l.brand,l.model,l.city,l.country,l.price';
  const neu = c.db.all(`SELECT ${feld},l.created t ${VON} WHERE ${OFFEN} ORDER BY l.created DESC LIMIT 6`).map((x) => ({ ...x, k: 'neu' }));
  const weg = c.db.all(`SELECT ${feld},o.amount,o.updated t FROM orders o JOIN listings l ON l.id=o.listing_id WHERE o.status='received' AND l.group_id IS NULL AND l.cat='uhr' AND o.updated>? ORDER BY o.updated DESC LIMIT 4`, c.now - 60 * DAY).map(({ amount, ...x }) => ({ ...x, price: amount, k: 'weg' }));
  const tief = c.db.all(`SELECT ${feld},p.created t ${VON} JOIN prices p ON p.listing_id=l.id AND p.id=(SELECT MAX(id) FROM prices WHERE listing_id=l.id) WHERE ${OFFEN} AND p.created>? AND (SELECT price FROM prices WHERE listing_id=l.id AND id<p.id ORDER BY id DESC LIMIT 1)>p.price ORDER BY p.created DESC LIMIT 4`, c.now - 14 * DAY).map((x) => ({ ...x, k: 'tief' }));
  const da = new Set(tief.map((x) => x.id)), puls = [...tief, ...neu.filter((x) => !da.has(x.id)), ...weg].sort((a, b) => b.t - a.t).slice(0, 12);
  const welten = weltZahlen(c);
  const treffen = c.user ? c.db.get("SELECT e.id,e.title,e.place,e.starts,e.group_id,g.name FROM events e JOIN groups g ON g.id=e.group_id JOIN members m ON m.group_id=g.id AND m.user_id=? AND m.status='active' WHERE e.starts>? ORDER BY e.starts LIMIT 1", c.user.id, c.now) : null;
  return { tag, puls, welten, treffen: treffen || null, wahl: wahl(c), ...(c.user ? { stuben: stuben(c, 3), bord: anBord(c), folge: vonGefolgten(c, 4), alarme: alarme(c).filter((x) => x.neu > 0).slice(0, 2) } : {}) };
});
// Die Handelsseite: Kennzahlen, Marken, letzte Bewegungen und zuerst die Uhren von Leuten, die man kennt
const KENN = new WeakMap(), kennzahlen = (c) => { let x = KENN.get(c.db); if (!x || Math.abs(c.now - x.t) > 3e4) { const n = (q, ...a) => c.db.get(q, ...a).n; KENN.set(c.db, (x = { t: c.now,
  zahlen: { uhren: n(`SELECT COUNT(*) n ${VON} WHERE ${OFFEN}`), neu: n(`SELECT COUNT(*) n ${VON} WHERE ${OFFEN} AND l.created>?`, c.now - 7 * DAY), verkauft: n("SELECT COUNT(*) n FROM orders WHERE status='received' AND updated>?", c.now - 30 * DAY) },
  marken: c.db.all(`SELECT l.brand, COUNT(*) n, MIN(l.price) ab ${VON} WHERE ${OFFEN} GROUP BY l.brand ORDER BY n DESC, l.brand LIMIT 12`) })); } return x; };
r('GET', '/handel', { market: 1 }, (c) => {
  const hol = (wo, sort, n, ...a) => anreichern(c, cards(c, c.db.all(`SELECT l.*, ${USER} ${VON} WHERE l.status='active' AND l.cat='uhr' AND u.suspended=0 AND ${wo} ORDER BY ${sort} LIMIT ${n}`, ...a))), k = kennzahlen(c), ich = c.user?.id;
  // Freunde zuerst: Uhren aus den eigenen Clubs, von Handelspartnern und von Leuten, denen man folgt
  const bekannt = ich ? hol(`l.seller_id<>?1 AND (l.group_id IS NULL OR l.group_id IN(SELECT group_id FROM members WHERE user_id=?1 AND status='active')) AND (l.group_id IS NOT NULL OR l.seller_id IN(SELECT target_id FROM follows WHERE user_id=?1 UNION SELECT seller_id FROM orders WHERE buyer_id=?1 AND status='received' UNION SELECT buyer_id FROM orders WHERE seller_id=?1 AND status='received') OR (COALESCE(u.privat,u.admin)=0 AND l.seller_id IN(SELECT b.user_id FROM members a JOIN members b ON b.group_id=a.group_id AND b.status='active' WHERE a.user_id=?1 AND a.status='active')))`, 'l.created DESC', 10, ich) : [];
  const tief = hol('l.group_id IS NULL AND l.id IN(SELECT p.listing_id FROM prices p WHERE p.created>? AND p.id=(SELECT MAX(id) FROM prices WHERE listing_id=p.listing_id) AND p.price<(SELECT price FROM prices WHERE listing_id=p.listing_id AND id<p.id ORDER BY id DESC LIMIT 1))', 'l.updated DESC', 10, c.now - 30 * DAY);
  return { zahlen: { ...k.zahlen, tief: tief.length }, marken: k.marken, bekannt, tief, neu: hol('l.group_id IS NULL', 'l.created DESC', 12) };
});
const gefunden = (c) => c.db.all("SELECT ref FROM aura WHERE user_id=? AND reason='fund'", c.user.id).map((x) => x.ref);
r('GET', '/funde', A, (c) => ({ list: gefunden(c) }));
r('POST', '/funde', A, (c) => { const neu = give(c, c.user.id, 'fund', one(c.b.k, Object.keys(FUNDE), 'Fundstück')); return { neu, n: gefunden(c).length }; });
