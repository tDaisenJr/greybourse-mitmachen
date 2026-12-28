// Händler-Kontor (Lager, Marge, Import), Referenzseiten, Vergleich, Seriennummern.
import { fail, str, int, num, one, r, A, D, DAY, notify, euro } from './base.js';
import { BRANDS, CONDITIONS, normRef, lookupRef } from '../public/shared/catalog.js';

/* ---------- Seriennummern: nur als Prüfwert gespeichert, nie angezeigt ---------- */
export const serialHash = (c, brand, v) => { const s = normRef(v); if (!s) return null; if (s.length < 4) fail(400, 'Die Seriennummer ist zu kurz.'); return c.env.sha(c.env.secret + '|' + brand + '|' + s); };
export function serialWatch(c, id, hash) {
  if (!hash) return; const other = c.db.get("SELECT id FROM listings WHERE serial_hash=? AND id<>? AND seller_id<>? AND status IN('active','reserved','draft') LIMIT 1", hash, id, c.user.id); if (!other) return;
  const reason = `Automatisch erkannt: gleiche Seriennummer wie Inserat ${other.id}. Bitte beide Verkäufer um Nachweise bitten.`; if (c.db.get("SELECT 1 FROM reports WHERE kind='listing' AND target_id=? AND reason=? AND status='open'", id, reason)) return;
  c.db.run('INSERT INTO reports(user_id,kind,target_id,reason,created) VALUES(?,?,?,?,?)', c.user.id, 'listing', id, reason, c.now); for (const a of c.db.all('SELECT id FROM users WHERE admin=1')) notify(c, a.id, 'Doppelte Seriennummer entdeckt', 'admin', 1);
}
r('POST', '/orders/:id/serial', A, (c) => {
  const o = c.db.get('SELECT o.*, l.serial_hash h, l.brand FROM orders o JOIN listings l ON l.id=o.listing_id WHERE o.id=? AND o.buyer_id=?', c.p.id, c.user.id) || fail(404, 'Diesen Kauf gibt es nicht.');
  if (!o.h) fail(400, 'Der Verkäufer hat keine Seriennummer hinterlegt. Bitte ihn im Chat darum.'); if (o.serial_tries >= 5) fail(429, 'Du hast fünf Mal geprüft. Kläre die Nummer mit dem Verkäufer.');
  const ok = serialHash(c, o.brand, str(c.b.serial, 40, 'Seriennummer', 1)) === o.h; c.db.run('UPDATE orders SET serial_tries=serial_tries+1, serial_ok=? WHERE id=?', ok ? 1 : 0, o.id); return { ok };
});

/* ---------- Referenzseite und Vergleich ---------- */
export const refPage = (c, ref, market, cards, USER) => {
  const n = normRef(ref); if (n.length < 2) fail(404, 'Diese Referenz kennen wir nicht.'); const info = lookupRef(ref), any = c.db.get("SELECT brand,model,ref,mm,material,movement FROM listings WHERE nref=? AND cat='uhr' AND group_id IS NULL AND status IN('active','reserved','sold') ORDER BY id DESC LIMIT 1", n); if (!info && !any) fail(404, 'Diese Referenz kennen wir noch nicht.');
  const sold = c.db.all("SELECT o.amount, o.updated FROM orders o JOIN listings l ON l.id=o.listing_id WHERE l.nref=? AND l.group_id IS NULL AND o.status='received' AND o.updated>? ORDER BY o.updated DESC LIMIT 20", n, c.now - 365 * DAY);
  return { ...(info || any), market: market(c, { nref: n }), sold: sold.length >= 3 ? sold : [], list: cards(c, c.db.all(`SELECT l.*, ${USER} FROM listings l JOIN users u ON u.id=l.seller_id WHERE l.nref=? AND l.group_id IS NULL AND l.status IN('active','reserved') ORDER BY l.price LIMIT 24`, n)) };
};

/* ---------- Kontor ---------- */
const taxOf = (type, price, cost, rate) => (type === 'regel' ? Math.round((price * rate) / (100 + rate)) : Math.max(0, Math.round(((price - cost) * rate) / (100 + rate))));
r('GET', '/kontor', D, (c) => {
  const rate = c.user.vat_rate ?? 19, since = c.now - 365 * DAY;
  const stock = c.db.all("SELECT l.id,l.brand,l.model,l.ref,l.nref,l.price,l.status,l.condition,l.views,l.vat_type,l.created,l.group_id,s.cost,s.bought,(SELECT url FROM images WHERE listing_id=l.id ORDER BY pos LIMIT 1) image,(SELECT COUNT(*) FROM favorites WHERE listing_id=l.id) favs,(SELECT COUNT(*) FROM offers WHERE listing_id=l.id AND status='open') offers FROM listings l LEFT JOIN stock s ON s.listing_id=l.id WHERE l.seller_id=? AND l.status IN('draft','active','reserved') ORDER BY l.created", c.user.id).map((l) => {
    const p = l.nref ? c.db.all("SELECT price FROM listings WHERE nref=? AND id<>? AND group_id IS NULL AND status IN('active','reserved') ORDER BY price", l.nref, l.id).map((x) => x.price) : [], days = Math.floor((c.now - (l.bought ? Date.parse(l.bought) : l.created)) / DAY), tax = l.cost == null ? null : taxOf(l.vat_type, l.price, l.cost, rate);
    return { ...l, days, median: p.length >= 3 ? p[Math.floor(p.length / 2)] : null, tax, margin: l.cost == null ? null : l.price - l.cost - tax }; });
  const sold = c.db.all("SELECT o.id,o.title,o.amount,o.created,o.fee_net,s.cost,s.bought,l.created listed,l.vat_type FROM orders o LEFT JOIN listings l ON l.id=o.listing_id LEFT JOIN stock s ON s.listing_id=o.listing_id WHERE o.seller_id=? AND o.status IN('paid','shipped','received') AND o.created>? ORDER BY o.created DESC LIMIT 200", c.user.id, since).map((o) => {
    const tax = o.cost == null ? null : taxOf(o.vat_type, o.amount, o.cost, rate); return { ...o, tax, days: o.listed ? Math.max(0, Math.floor((o.created - (o.bought ? Date.parse(o.bought) : o.listed)) / DAY)) : null, profit: o.cost == null ? null : Math.round(o.amount - o.cost - tax - (o.fee_net || 0) / 100) }; });
  return { rate, stock, sold };
});
r('PUT', '/kontor/rate', D, (c) => { c.db.run('UPDATE users SET vat_rate=? WHERE id=?', num(c.b.rate, 0, 30, 'Steuersatz', 1), c.user.id); });
const mine = (c) => c.db.get('SELECT * FROM listings WHERE id=? AND seller_id=?', c.p.id, c.user.id) || fail(404, 'Diese Uhr gehört dir nicht.');
const saveStock = (c, id, cost, bought) => { if (bought && !/^\d{4}-\d{2}-\d{2}$/.test(bought)) fail(400, 'Das Einkaufsdatum ist ungültig.'); c.db.run('INSERT INTO stock(listing_id,cost,bought) VALUES(?,?,?) ON CONFLICT(listing_id) DO UPDATE SET cost=excluded.cost, bought=excluded.bought', id, cost, bought || ''); };
r('PUT', '/kontor/:id', D, (c) => { const l = mine(c); saveStock(c, l.id, int(c.b.cost, 0, 1e8, 'Einkaufspreis'), str(c.b.bought, 10, 'Datum')); });
export const setPrice = (c, l, price) => {
  if (!['active', 'draft'].includes(l.status)) fail(400, 'Der Preis lässt sich nicht mehr ändern.'); if (price === l.price) return;
  c.db.run('UPDATE listings SET price=?, updated=? WHERE id=?', price, c.now, l.id); c.db.run('INSERT INTO prices(listing_id,price,created) VALUES(?,?,?)', l.id, price, c.now);
  if (price < l.price && l.status === 'active') for (const f of c.db.all('SELECT user_id FROM favorites WHERE listing_id=?', l.id)) notify(c, f.user_id, `Preis gesenkt: ${l.brand} ${l.model} jetzt ${euro(price)}`, 'angebot-' + l.id, 1);
};
r('PUT', '/listings/:id/price', A, (c) => { setPrice(c, mine(c), int(c.b.price, 1, 1e8, 'Preis', 1)); });
r('POST', '/kontor/import', D, (c) => {
  const items = (Array.isArray(c.b.items) ? c.b.items : []).slice(0, 200); if (!items.length) fail(400, 'Es ist keine Uhr dabei.');
  return c.db.tx(() => { let n = 0; for (const [i, x] of items.entries()) { const at = `Zeile ${i + 1}: `; try {
    const ref = str(x.ref, 40, 'Referenz'), hit = lookupRef(ref), brand = one(x.brand, BRANDS, 'Marke'), city = str(x.city || c.user.city, 60, 'Standort', 1);
    const id = c.db.run("INSERT INTO listings(seller_id,cat,brand,model,ref,nref,year,condition,box,papers,mm,material,movement,price,vat_type,city,country,descr,serial_hash,status,created,updated) VALUES(?,'uhr',?,?,?,?,?,?,?,?,?,?,?,?,'differenz',?,?,?,?,'draft',?,?)", c.user.id, brand, str(x.model, 80, 'Modell', 1), ref, normRef(ref), int(x.year, 1850, 2100, 'Jahr'), one(x.condition || 'Gut', CONDITIONS, 'Zustand'), x.box ? 1 : 0, x.papers ? 1 : 0, hit?.mm ?? null, hit?.material || '', hit?.movement || '', int(x.price, 1, 1e8, 'Preis', 1), city, c.user.country, str(x.descr, 5000, 'Beschreibung'), serialHash(c, brand, x.serial), c.now, c.now).id;
    saveStock(c, id, int(x.cost, 0, 1e8, 'Einkaufspreis'), str(x.bought, 10, 'Datum')); n++; } catch (e) { if (e.status) fail(400, at + e.message); throw e; } } return { n }; });
});
