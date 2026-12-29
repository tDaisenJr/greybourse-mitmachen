// Das öffentliche Profil: wer jemand ist, wie verlässlich er handelt und womit er seine Aura verdient hat.
import { fail, r, DAY, USER, SICHT, PRIVAT, pub } from './base.js';
import { folgeInfo } from './folgen.js';
import { badges, cardCounts, fields, today } from './extra.js';
import { BUCHUNG } from '../public/shared/aura.js';
// Aura nach Herkunft. Wer nicht in der Rangliste stehen möchte, zeigt nur die Summe.
const teile = (c, id) => { const g = {}; for (const x of c.db.all('SELECT reason,SUM(points) n FROM aura WHERE user_id=? AND points>0 GROUP BY reason', id)) { const k = BUCHUNG[x.reason]?.[1] || 'Dabei sein'; g[k] = (g[k] || 0) + x.n; } return g; };
function monat(c, id) {
  const d = new Date(c.now), von = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1), l = c.db.all(`SELECT a.user_id id,SUM(a.points) p FROM aura a JOIN users u ON u.id=a.user_id WHERE a.created>=? AND u.deleted=0 AND u.suspended=0 AND u.board=1 AND NOT ${PRIVAT} GROUP BY a.user_id ORDER BY p DESC,a.user_id`, von), i = l.findIndex((x) => x.id === id);
  return i < 0 ? null : { platz: i + 1, von: l.length, pts: l[i].p };
}
// Übliche Zeit bis zur ersten Antwort in Minuten, ab drei Unterhaltungen der letzten 90 Tage
function antwortzeit(c, id) {
  const z = []; for (const t of c.db.all('SELECT id FROM threads WHERE (a_id=?1 OR b_id=?1) AND updated>?2 ORDER BY updated DESC LIMIT 60', id, c.now - 90 * DAY)) {
    const f = c.db.get('SELECT MIN(created) t FROM messages WHERE thread_id=? AND user_id<>?', t.id, id).t, a = f && c.db.get('SELECT MIN(created) t FROM messages WHERE thread_id=? AND user_id=? AND created>=?', t.id, id, f).t; if (a) z.push((a - f) / 6e4); }
  z.sort((a, b) => a - b); return z.length < 3 ? null : Math.max(1, Math.round(z[Math.floor((z.length - 1) / 2)]));
}
r('GET', '/users/:id', { market: 1 }, (c) => {
  const u = c.db.get(`SELECT ${USER}, u.bio, u.fokus, u.motiv, u.titel, u.titel_bild, u.board, u.last_day FROM users u WHERE u.id=? AND u.deleted=0`, c.p.id) || fail(404, 'Dieses Profil gibt es nicht.'), id = u.uid, ich = c.user?.id === id, zeigt = !!u.board || ich;
  if (u.upriv && !ich) return { ...pub(u), folgt: folgeInfo(c, id).folgt };
  const privat = !!u.upriv; u.upriv = 0; // Dir selbst zeigt dein Profil weiter alles
  const reviews = c.db.all(`SELECT r.id,r.stars,r.s_desc,r.s_ship,r.s_talk,r.text,r.tags,r.reply,r.created,o.title,o.seller_id=r.target_id sold,(SELECT url FROM images WHERE listing_id=o.listing_id ORDER BY pos LIMIT 1) image, ${USER} FROM (SELECT * FROM reviews WHERE target_id=? AND ${SICHT}) r JOIN users u ON u.id=r.author_id JOIN orders o ON o.id=r.order_id ORDER BY r.created DESC, r.id DESC LIMIT 200`, id)
    .map((x) => ({ id: x.id, stars: x.stars, s_desc: x.s_desc, s_ship: x.s_ship, s_talk: x.s_talk, text: x.text, tags: x.tags ? x.tags.split('|') : [], reply: x.reply, created: x.created, title: x.title, sold: x.sold, image: x.image || '', name: x.uname, author: pub(x) }));
  const n = (s, ...a) => c.db.get(s, ...a).n, tags = {}; for (const x of reviews) for (const t of x.tags) tags[t] = (tags[t] || 0) + 1;
  return { ...pub(u), selbstPrivat: privat, ...folgeInfo(c, id), bio: u.bio, fokus: u.fokus ? u.fokus.split('|') : [], motiv: u.motiv || 'guilloche', titel: u.titel || '', titelBild: u.titel_bild || '', badges: badges(c, id), cards: cardCounts(c, id), fields: fields(c, id),
    detail: c.db.get(`SELECT ROUND(AVG(s_desc),1) d, ROUND(AVG(s_ship),1) s, ROUND(AVG(s_talk),1) t, SUM(stars=5) s5, SUM(stars=4) s4, SUM(stars=3) s3, SUM(stars=2) s2, SUM(stars=1) s1 FROM reviews WHERE target_id=? AND ${SICHT}`, id),
    offers: n("SELECT COUNT(*) n FROM listings WHERE seller_id=? AND status='active' AND group_id IS NULL", id), sold: n("SELECT COUNT(*) n FROM orders WHERE seller_id=? AND status='received'", id), bought: n("SELECT COUNT(*) n FROM orders WHERE buyer_id=? AND status='received'", id),
    antwort: antwortzeit(c, id), aktiv: zeigt && u.last_day ? (u.last_day === today(c.now) ? 'heute' : Date.parse(u.last_day) > c.now - 7 * DAY ? 'woche' : null) : null,
    teile: zeigt ? teile(c, id) : null, monat: monat(c, id), reviews, tags: Object.entries(tags).sort((a, b) => b[1] - a[1]).map(([t, k]) => ({ t, n: k })),
    ich: c.user && !ich ? { teile: teile(c, c.user.id), aura: c.user.aura || 0 } : null, wir: c.user && !ich ? n("SELECT COUNT(*) n FROM orders WHERE status='received' AND ((buyer_id=?1 AND seller_id=?2) OR (buyer_id=?2 AND seller_id=?1))", c.user.id, id) : 0,
    clubs: c.user && !ich ? c.db.all("SELECT g.id,g.name,g.color,g.emblem FROM groups g WHERE EXISTS(SELECT 1 FROM members WHERE group_id=g.id AND user_id=?1 AND status='active') AND EXISTS(SELECT 1 FROM members WHERE group_id=g.id AND user_id=?2 AND status='active') ORDER BY g.name", c.user.id, id) : [] };
});
