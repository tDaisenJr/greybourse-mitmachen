// Aura als Bonusprogramm: Karte, Prämien, Kontoauszug, Statistik. Der Rang zählt alles je Gesammelte, eingelöst wird nur vom Guthaben.
import { fail, one, r, A, DAY, USER, SICHT } from './base.js';
import { rank, FUNDE, STUFEN, PREISE, MOTIVE, BUCHUNG, UMSATZ, TOERN, umsatzAura } from '../public/shared/aura.js';
import { give, today } from './extra.js';
import { wallet, monday } from './club.js';

// Umsatz-Aura nach der Ankunft der Uhr, höchstens UMSATZ.monat im Kalendermonat
export function umsatz(c, uid, o) {
  const m = c.db.get("SELECT COALESCE(SUM(points),0) n FROM aura WHERE user_id=? AND reason='umsatz' AND created>?", uid, c.now - 30 * DAY).n;
  give(c, uid, 'umsatz', o.id, Math.max(0, Math.min(umsatzAura(o.amount), UMSATZ.monat - m)));
}
const motive = (c, uid) => ['guilloche', ...c.db.all("SELECT ref FROM redeems WHERE user_id=? AND kind='motiv'", uid).map((x) => x.ref), ...(c.db.get("SELECT COUNT(*) n FROM aura WHERE user_id=? AND reason='fund'", uid).n >= Object.keys(FUNDE).length ? ['kompass'] : [])];
const konto = (c) => { const u = c.user, w = wallet(c, u.id), i = rank(u.aura).i; return { total: u.aura || 0, wallet: w, nr: u.id, since: u.created, motiv: u.motiv || 'guilloche', motive: motive(c, u.id), reserven: u.reserven || 0, tage: STUFEN[i][2], streak: u.streak || 0 }; };
r('GET', '/aura', A, (c) => {
  const uid = c.user.id, z = c.db.all('SELECT reason,ref,points,created FROM aura WHERE user_id=? ORDER BY created DESC', uid), mo = monday(c.now), wochen = Array.from({ length: 12 }, (_, i) => ({ von: mo - (11 - i) * 7 * DAY, pts: 0 })), tage = {}, quellen = {};
  for (const x of z) {
    const t = today(x.created), w = Math.floor((Date.parse(t) - wochen[0].von) / (7 * DAY)); if (w >= 0 && w < 12) wochen[w].pts += x.points; if (x.created > c.now - 190 * DAY) tage[t] = (tage[t] || 0) + x.points;
    const g = BUCHUNG[x.reason]?.[1] || 'Dabei sein'; quellen[g] = (quellen[g] || 0) + x.points;
  }
  // Kontoauszug mit laufendem Guthaben, neueste Buchung zuerst
  const aus = [...c.db.all('SELECT kind,ref,cost,created FROM redeems WHERE user_id=?', uid), ...c.db.all("SELECT 'rabatt' kind,pct ref,cost,created FROM vouchers WHERE user_id=?", uid)].map((x) => ({ p: -x.cost, k: x.kind, ref: String(x.ref ?? ''), t: x.created }));
  let s = konto(c).wallet.balance; const buch = [...z.map((x) => ({ p: x.points, k: x.reason, t: x.created })), ...aus].sort((a, b) => b.t - a.t).slice(0, 150).map((x) => { const y = { ...x, s }; s -= x.p; return y; });
  return { ...konto(c), wochen, tage, heute: today(c.now), quellen: Object.entries(quellen).map(([t, n]) => ({ t, n })).sort((a, b) => b.n - a.n), buch, monat: z.filter((x) => x.created > c.now - 30 * DAY).reduce((a, x) => a + x.points, 0), davor: z.filter((x) => x.created > c.now - 60 * DAY && x.created <= c.now - 30 * DAY).reduce((a, x) => a + x.points, 0) };
});
r('GET', '/aura/karte', A, konto); // schnell, für das Aufspringen der Karte

r('POST', '/aura/praemie', A, (c) => c.db.tx(() => {
  const k = one(c.b.kind, Object.keys(PREISE), 'Prämie'), kost = PREISE[k], u = c.user, w = wallet(c, u.id); let ref = '';
  if (k === 'motiv') { ref = one(c.b.ref, Object.keys(MOTIVE), 'Motiv'); if (ref === 'kompass') fail(400, 'Den Kompass gibt es nur für alle zehn Fundstücke.'); if (motive(c, u.id).includes(ref)) fail(400, 'Dieses Motiv hast du schon.'); }
  if (k === 'reserve' && u.reserven >= 2) fail(400, 'Mehr als zwei Gangreserven passen nicht ins Federhaus.');
  if (k === 'fenster') {
    const l = c.db.get('SELECT * FROM listings WHERE id=? AND seller_id=?', Number(c.b.ref), u.id); if (!l || l.status !== 'active' || l.group_id) fail(400, 'Wähle eine Uhr, die gerade auf dem Marktplatz steht.');
    if (c.db.get('SELECT 1 FROM listings WHERE seller_id=? AND spot>?', u.id, c.now)) fail(400, 'Du hast schon eine Uhr im Schaufenster.'); ref = l.id;
  }
  if (w.balance < kost) fail(400, `Dafür brauchst du ${kost} einlösbare Aura.`);
  c.db.run('INSERT INTO redeems(user_id,kind,ref,cost,created) VALUES(?,?,?,?,?)', u.id, k, String(ref), kost, c.now);
  if (k === 'motiv') c.db.run('UPDATE users SET motiv=? WHERE id=?', ref, u.id); if (k === 'reserve') c.db.run('UPDATE users SET reserven=reserven+1 WHERE id=?', u.id);
  if (k === 'fenster') c.db.run('UPDATE listings SET spot=? WHERE id=?', c.now + STUFEN[rank(u.aura).i][2] * DAY, ref);
}));
r('PUT', '/aura/motiv', A, (c) => { const m = one(c.b.motiv, Object.keys(MOTIVE), 'Motiv'); if (!motive(c, c.user.id).includes(m)) fail(400, 'Dieses Motiv hast du noch nicht.'); c.db.run('UPDATE users SET motiv=? WHERE id=?', m, c.user.id); });

/* ---------- Markt in Zahlen: nur, was wirklich hier angeboten und verkauft wurde ---------- */
const mitte = (l) => { l.sort((a, b) => a - b); const n = l.length; return !n ? null : n % 2 ? l[(n - 1) / 2] : Math.round((l[n / 2 - 1] + l[n / 2]) / 2); };
r('GET', '/markt-zahlen', A, (c) => {
  const a = c.db.all("SELECT l.brand,l.price,l.country,l.created FROM listings l WHERE l.status IN('active','reserved') AND l.group_id IS NULL AND l.cat='uhr' LIMIT 50000"), g = (k) => { const m = {}; for (const x of a) (m[x[k]] ||= []).push(x.price); return Object.entries(m).map(([t, p]) => ({ t, n: p.length, mitte: mitte(p) })).sort((x, y) => y.n - x.n || y.mitte - x.mitte); };
  const d = new Date(c.now), mon = Array.from({ length: 12 }, (_, i) => ({ von: Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 11 + i, 1), n: 0, eur: 0 })); for (const o of c.db.all("SELECT amount,updated FROM orders WHERE status='received' AND updated>=?", mon[0].von)) { const m = mon.findLast((x) => x.von <= o.updated); m.n++; m.eur += o.amount; }
  const stufen = [[0, 2000], [2000, 5000], [5000, 10000], [10000, 20000], [20000, null]].map(([v, b]) => ({ v, b, n: a.filter((x) => x.price >= v && (b == null || x.price < b)).length }));
  return { n: a.length, wert: a.reduce((s, x) => s + x.price, 0), mitte: mitte(a.map((x) => x.price)), neu: a.filter((x) => x.created > c.now - 7 * DAY).length, marken: g('brand'), laender: g('country'), stufen, monate: mon };
});

/* ---------- Rückseite der Gaudi Card: Umsatz nach Wochen und Monaten, eigene Inserate, Bilanz ---------- */
r('GET', '/aura/bilanz', A, (c) => {
  const uid = c.user.id, mo = monday(c.now), d = new Date(c.now), monat = (i) => Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 23 + i, 1), o = c.db.all("SELECT seller_id,title,amount,updated FROM orders WHERE status='received' AND (seller_id=? OR buyer_id=?)", uid, uid);
  const reihe = (l, von) => { const p = Array.from({ length: 24 }, (_, i) => ({ von: von(i), n: 0, eur: 0 })); for (const x of l) { const z = p.findLast((y) => y.von <= x.updated); if (z) { z.n++; z.eur += x.amount; } } return { p: p.slice(12), davor: p.slice(0, 12).reduce((s, x) => s + x.eur, 0) }; };
  const seite = (l) => ({ n: l.length, eur: l.reduce((s, x) => s + x.amount, 0), hoch: l.reduce((a, x) => (x.amount > (a?.amount || 0) ? x : a), null), wochen: reihe(l, (i) => mo - (23 - i) * 7 * DAY), monate: reihe(l, monat) });
  const zeile = c.db.all("SELECT l.id,l.brand,l.model,l.ref,l.price,l.city,l.country,l.status,l.views,l.created,(SELECT url FROM images WHERE listing_id=l.id ORDER BY pos LIMIT 1) image,(SELECT COUNT(*) FROM favorites WHERE listing_id=l.id) merker,(SELECT COUNT(*) FROM offers WHERE listing_id=l.id AND status='open') angebote FROM listings l WHERE l.seller_id=? AND l.status IN('active','reserved') ORDER BY l.created DESC LIMIT 100", uid);
  const dauer = c.db.all("SELECT (o.created-l.created) t FROM orders o JOIN listings l ON l.id=o.listing_id WHERE o.seller_id=? AND o.status='received'", uid).map((x) => x.t / DAY), w = wallet(c, uid), rv = c.db.get('SELECT AVG(stars) a, COUNT(*) n FROM reviews WHERE target_id=? AND ' + SICHT, uid);
  return { verkauft: seite(o.filter((x) => x.seller_id === uid)), gekauft: seite(o.filter((x) => x.seller_id !== uid)), inserate: zeile, wert: zeile.reduce((s, x) => s + (x.price || 0), 0), dauer: dauer.length ? Math.max(1, mitte(dauer.map(Math.round))) : null, gespart: w.saved, eingeloest: w.spent, sterne: rv.n ? Math.round(rv.a * 10) / 10 : null, nsterne: rv.n };
});
