// Rang einlösen, Preisduell, Clubliga, Wochenaufgaben, Händlerverzeichnis.
import { fail, str, int, r, A, DAY, notify, USER, pub, SICHT } from './base.js';
import { POINTS, COST, rank } from '../public/shared/aura.js';
import { settings, give, hash, today, priceRange } from './extra.js';

/* ---------- Einlösen: ein Rabatt pro Kalendermonat, höchstens settings.cap Euro ---------- */
export const wallet = (c, uid) => {
  const u = c.db.get('SELECT aura,plan FROM users WHERE id=?', uid), spent = c.db.get('SELECT (SELECT COALESCE(SUM(cost),0) FROM vouchers WHERE user_id=?1)+(SELECT COALESCE(SUM(cost),0) FROM redeems WHERE user_id=?1) n', uid).n, k = rank(u.aura), active = c.db.get("SELECT * FROM vouchers WHERE user_id=? AND status='active' AND expires>?", uid, c.now) || null;
  return { spent, balance: Math.max(0, u.aura - spent), cost: COST, off: k.off, cap: settings(c.db).cap, active, month: !!c.db.get('SELECT 1 FROM vouchers WHERE user_id=? AND month=?', uid, today(c.now).slice(0, 7)),
    saved: c.db.get("SELECT COALESCE(SUM(saved),0) n FROM vouchers WHERE user_id=? AND status='used'", uid).n };
};
r('GET', '/wallet', A, (c) => wallet(c, c.user.id));
r('POST', '/wallet', A, (c) => c.db.tx(() => {
  const w = wallet(c, c.user.id); if (!w.cap) fail(400, 'Einlösen ist gerade nicht möglich.'); if (!w.off) fail(400, 'Rabatte gibt es ab dem Rang Zahnrad.');
  if (w.active) fail(400, 'Du hast schon einen Rabatt bereitliegen.'); if (w.month) fail(400, 'Du hast diesen Monat schon eingelöst. Am Ersten geht es wieder.'); if (w.balance < COST) fail(400, `Dafür brauchst du ${COST} einlösbare Aura.`);
  c.db.run('INSERT INTO vouchers(user_id,pct,cost,month,created,expires) VALUES(?,?,?,?,?,?)', c.user.id, w.off, COST, today(c.now).slice(0, 7), c.now, c.now + 90 * DAY);
}));

/* ---------- Preisduell: drei Uhren, gleicher Einsatz für alle, per Link teilbar ---------- */
r('POST', '/duels', A, (c) => {
  if (c.db.get('SELECT COUNT(*) n FROM duels WHERE user_id=? AND created>?', c.user.id, c.now - DAY).n >= 10) fail(400, 'Zehn Duelle am Tag reichen. Morgen geht es weiter.');
  const code = c.env.token(9), all = c.db.all("SELECT * FROM listings WHERE status='active' AND cat='uhr' AND group_id IS NULL AND condition<>'Defekt' AND seller_id<>? ORDER BY id DESC LIMIT 200", c.user.id).sort((a, b) => hash(code + a.id) - hash(code + b.id)).slice(0, 3);
  if (all.length < 3) fail(400, 'Dafür braucht der Marktplatz mindestens drei Uhren von anderen.');
  const items = all.map((l) => ({ id: l.id, price: l.price, ...priceRange(l.price, code + l.id), brand: l.brand, model: l.model, ref: l.ref, year: l.year, condition: l.condition, box: l.box, papers: l.papers, city: l.city, country: l.country, image: c.db.get('SELECT url FROM images WHERE listing_id=? ORDER BY pos LIMIT 1', l.id)?.url || '' }));
  c.db.tx(() => { c.db.run('INSERT INTO duels VALUES(?,?,?,?)', code, c.user.id, JSON.stringify(items), c.now); // Der Duell-Link ist zugleich eine Einladung
    c.db.run("INSERT INTO invites(code,created_by,note,max_uses,expires,created) VALUES(?,?,'Preisduell',10,?,?)", code, c.user.id, c.now + 14 * DAY, c.now); });
  return { code };
});
const duel = (c) => c.db.get('SELECT * FROM duels WHERE code=? AND created>?', c.p.code, c.now - 30 * DAY) || fail(404, 'Dieses Duell ist vorbei.');
r('GET', '/duels', A, (c) => ({ list: c.db.all('SELECT d.code,d.created,u.name,(SELECT COUNT(*) FROM duel_plays WHERE code=d.code) n,(SELECT off FROM duel_plays WHERE code=d.code AND user_id=?1) mine,(SELECT MIN(off) FROM duel_plays WHERE code=d.code) best FROM duels d JOIN users u ON u.id=d.user_id WHERE d.user_id=?1 OR EXISTS(SELECT 1 FROM duel_plays WHERE code=d.code AND user_id=?1) ORDER BY d.created DESC LIMIT 10', c.user.id) }));
r('GET', '/duels/:code', A, (c) => {
  const d = duel(c), items = JSON.parse(d.items), me = c.db.get('SELECT * FROM duel_plays WHERE code=? AND user_id=?', d.code, c.user.id);
  return { code: d.code, by: c.db.get('SELECT name FROM users WHERE id=?', d.user_id).name, url: `${c.env.baseUrl}/d/${d.code}`, items: items.map(({ price, id, ...x }, i) => (me ? { ...x, id, price, mine: JSON.parse(me.guesses)[i] } : x)), done: !!me,
    table: me ? c.db.all(`SELECT p.off, ${USER} FROM duel_plays p JOIN users u ON u.id=p.user_id WHERE p.code=? ORDER BY p.off, p.created`, d.code).map((x) => ({ ...pub(x), off: x.off })) : [] };
});
r('POST', '/duels/:code', A, (c) => {
  const d = duel(c), items = JSON.parse(d.items), g = (Array.isArray(c.b.guesses) ? c.b.guesses : []).map((x) => int(x, 1, 1e8, 'Preis', 1)); if (g.length !== items.length) fail(400, 'Gib zu jeder Uhr einen Tipp ab.');
  const off = Math.round((items.reduce((a, x, i) => a + Math.abs(g[i] - x.price) / x.price, 0) / items.length) * 1000) / 10;
  if (!c.db.run('INSERT OR IGNORE INTO duel_plays VALUES(?,?,?,?,?)', d.code, c.user.id, JSON.stringify(g), off, c.now).changes) fail(409, 'Du hast dieses Duell schon gespielt.');
  if (c.db.get("SELECT COUNT(*) n FROM aura WHERE user_id=? AND reason='duel' AND created>?", c.user.id, c.now - DAY).n < 2) give(c, c.user.id, 'duel', d.code);
  notify(c, d.user_id, `${c.user.name} hat dein Preisduell gespielt: ${String(off).replace('.', ',')} % daneben`, 'duell-' + d.code); return { off };
});

/* ---------- Woche: Aufgaben und Clubliga ---------- */
export const monday = (now) => { const t = Date.parse(today(now)); return t - ((new Date(t).getUTCDay() + 6) % 7) * DAY; };
export function missions(c) {
  const from = monday(c.now), key = new Date(from).toISOString().slice(0, 10), n = (s, ...a) => c.db.get(s, c.user.id, ...a).n;
  const list = [['Zwei bestätigte Antworten', n("SELECT COUNT(*) n FROM aura WHERE user_id=? AND reason='answer' AND created>=?", from - 36e5), 2, 'fragen'], ['An drei Tagen die Tagesfrage beantwortet', n("SELECT COUNT(*) n FROM plays WHERE user_id=? AND kind='quiz' AND day>=?", key), 3, 'spielen'], ['Ein Preisduell gespielt', n('SELECT COUNT(*) n FROM duel_plays WHERE user_id=? AND created>=?', from - 36e5), 1, 'spielen']].map(([t, a, z, l]) => ({ t, a: Math.min(a, z), z, l }));
  if (list.every((x) => x.a >= x.z)) give(c, c.user.id, 'mission', key); return { list, points: POINTS.mission };
}
// Es zählen die zehn aktivsten Mitglieder, damit kleine Clubs mithalten. Geheime Clubs sieht nur, wer drin ist.
r('GET', '/league', A, (c) => ({ list: c.db.all(`SELECT g.id,g.name,g.color,g.access,(SELECT COUNT(*) FROM members WHERE group_id=g.id AND status='active') n,EXISTS(SELECT 1 FROM members WHERE group_id=g.id AND user_id=?1 AND status='active') mine,
  (SELECT COALESCE(SUM(p),0) FROM (SELECT SUM(a.points) p FROM aura a JOIN members m ON m.user_id=a.user_id WHERE m.group_id=g.id AND m.status='active' AND a.created>=?2 GROUP BY a.user_id ORDER BY p DESC LIMIT 10)) pts
  FROM groups g WHERE g.kind='club' AND (g.access<>'invite' OR EXISTS(SELECT 1 FROM members WHERE group_id=g.id AND user_id=?1 AND status='active')) ORDER BY pts DESC,g.id LIMIT 30`, c.user.id, monday(c.now) - 36e5) }));

/* ---------- Händlerverzeichnis: Schnitt wird bei wenigen Bewertungen zur Mitte gezogen ---------- */
r('GET', '/dealers', { market: 1 }, (c) => {
  const w = ['COALESCE(u.privat,u.admin)=0', "u.dealer='verified'", 'u.deleted=0', 'u.suspended=0'], a = []; if (c.q.q) { w.push("(u.company||' '||u.city||' '||u.country) LIKE ? ESCAPE '\\'"); a.push('%' + str(c.q.q, 60, 'Suche').replace(/[\\%_]/g, '\\$&') + '%'); }
  return { list: c.db.all(`SELECT ${USER}, u.fokus, (SELECT COUNT(*) FROM listings WHERE seller_id=u.id AND status='active' AND group_id IS NULL) offers, (SELECT COUNT(*) FROM orders WHERE seller_id=u.id AND status='received') sold,
    (SELECT (COALESCE(SUM(stars),0)+4.0*3)/(COUNT(*)+3) FROM reviews WHERE target_id=u.id AND ${SICHT}) score FROM users u WHERE ${w.join(' AND ')} ORDER BY score DESC, nrating DESC, offers DESC LIMIT 100`, ...a).map((x) => ({ ...pub(x), offers: x.offers, sold: x.sold, fokus: x.fokus ? x.fokus.split('|') : [] })) };
});
