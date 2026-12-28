// Der Feed: Uhren, Preissenkungen, Beiträge, Fragen und Treffen in einer Reihe, das Neueste zuerst.
import { fail, str, r, A, DAY, USER, pub, slim, image, istPrivat } from './base.js';
import { cards } from './api.js';
const MEINE = "SELECT group_id FROM members WHERE user_id=? AND status='active'";
export const beitragVoll = (c, p) => ({ ...slim(p), images: [p.image, ...String(p.mehr || '').split('|')].filter(Boolean), author: pub(p), likes: c.db.get('SELECT COUNT(*) n FROM likes WHERE post_id=?', p.id).n, liked: !!c.db.get('SELECT 1 FROM likes WHERE post_id=? AND user_id=?', p.id, c.user.id), nk: c.db.get('SELECT COUNT(*) n FROM comments WHERE post_id=?', p.id).n,
  gruppe: p.group_id ? c.db.get('SELECT id,name,color,emblem FROM groups WHERE id=?', p.group_id) : null, comments: c.db.all(`SELECT k.id,k.text,k.created,k.user_id, ${USER} FROM comments k JOIN users u ON u.id=k.user_id WHERE k.post_id=? ORDER BY k.id DESC LIMIT ?`, p.id, c.q?.alle ? 200 : 2).reverse().map((k) => ({ ...slim(k), author: pub(k) })) });
r('GET', '/strom', A, (c) => {
  const vor = Number(c.q.vor) || c.now + 1, n = 12, art = c.q.art || '', me = c.user.id, L = [], U = `${USER}`; const folg = art === 'folge' ? 'AND u.id IN(SELECT target_id FROM follows WHERE user_id=?)' : '', f = art === 'folge' ? [me] : [];
  if (art !== 'clubs') {
    for (const l of c.db.all(`SELECT l.*, ${U} FROM (SELECT l.id lid FROM listings l JOIN users u ON u.id=l.seller_id WHERE l.status IN('active','reserved') AND l.group_id IS NULL AND u.suspended=0 AND l.created<? ${folg} ORDER BY l.created DESC LIMIT ?) x JOIN listings l ON l.id=x.lid JOIN users u ON u.id=l.seller_id`, vor, ...f, n + 1)) L.push({ k: 'uhr', t: l.created, uhr: l });
    for (const l of c.db.all(`SELECT l.*, ${U}, x.pt, x.alt FROM (SELECT l.id lid, p.created pt, (SELECT price FROM prices WHERE listing_id=l.id AND id<p.id ORDER BY id DESC LIMIT 1) alt FROM prices p JOIN listings l ON l.id=p.listing_id JOIN users u ON u.id=l.seller_id WHERE l.status='active' AND l.group_id IS NULL AND u.suspended=0 AND p.created<? AND p.created>? AND p.price=l.price AND p.id=(SELECT MAX(id) FROM prices WHERE listing_id=l.id) AND alt>l.price ${folg} ORDER BY p.created DESC LIMIT ?) x JOIN listings l ON l.id=x.lid JOIN users u ON u.id=l.seller_id`, vor, vor - 60 * DAY, ...f, n + 1)) L.push({ k: 'tief', t: l.pt, alt: l.alt, uhr: l });
  }
  if (art !== 'uhren') {
    for (const p of c.db.all(`SELECT p.*, ${U} FROM posts p JOIN users u ON u.id=p.user_id WHERE (${art === 'clubs' ? '' : 'p.group_id IS NULL OR '}p.group_id IN(${MEINE})) AND u.suspended=0 AND p.text<>'[gelöscht]' AND p.created<? ${folg} ORDER BY p.created DESC LIMIT ?`, me, vor, ...f, n + 1)) L.push({ k: 'beitrag', t: p.created, b: p });
    if (art !== 'folge') for (const e of c.db.all(`SELECT e.id,e.title,e.place,e.starts,e.group_id,e.created,g.name gruppe, ${U}, (SELECT COUNT(*) FROM rsvp WHERE event_id=e.id) dabei, EXISTS(SELECT 1 FROM rsvp WHERE event_id=e.id AND user_id=?) ich FROM events e JOIN groups g ON g.id=e.group_id JOIN users u ON u.id=e.user_id WHERE e.group_id IN(${MEINE}) AND e.starts>? AND e.created<? ORDER BY e.created DESC LIMIT ?`, me, me, c.now, vor, n + 1)) L.push({ k: 'treffen', t: e.created, e: { ...slim(e), author: pub(e) } });
    for (const q of c.db.all(`SELECT q.id,q.title,q.created,q.topic,q.image,q.best_id, ${U}, (SELECT COUNT(*) FROM answers WHERE question_id=q.id) n FROM questions q JOIN users u ON u.id=q.user_id WHERE (${art === 'clubs' ? '' : 'q.group_id IS NULL OR '}q.group_id IN(${MEINE})) AND u.suspended=0 AND q.created<? ${folg} ORDER BY q.created DESC LIMIT ?`, me, vor, ...f, n + 1)) L.push({ k: 'frage', t: q.created, q: { ...slim(q), author: pub(q) } });
  }
  // Eine gesenkte Uhr erscheint nicht direkt noch einmal als neu
  L.sort((a, b) => b.t - a.t); const tief = new Set(L.filter((x) => x.k === 'tief').map((x) => x.uhr.id)), rest = L.filter((x) => !(x.k === 'uhr' && tief.has(x.uhr.id) && c.now - x.t > 0)); let out = rest.slice(0, n); if (out.length === n) { const e = out.at(-1).t; for (const x of rest.slice(n)) if (x.t === e) out.push(x); }
  return { mehr: rest.length > out.length ? out.at(-1).t : null, list: out.map((x) => (x.uhr ? { ...x, uhr: { ...cards(c, [x.uhr])[0], gemerkt: c.db.get('SELECT COUNT(*) n FROM favorites WHERE listing_id=?', x.uhr.id).n } } : x.b ? { ...x, b: beitragVoll(c, x.b) } : x)) };
});
// Beitrag für alle Mitglieder, ohne Club
r('POST', '/posts', A, (c) => {
  const text = str(c.b.text, 5000, 'Text'), uhr = str(c.b.uhr, 80, 'Uhr'), bilder = [].concat(c.b.images || c.b.image || []).slice(0, 5).map((x) => image(c, x)).filter(Boolean), img = bilder[0] || ''; if (!text && !img) fail(400, 'Schreib zuerst etwas.'); if (c.db.get('SELECT COUNT(*) n FROM posts WHERE user_id=? AND group_id IS NULL AND created>?', c.user.id, c.now - DAY).n >= 20) fail(429, 'Für heute sind das genug Beiträge. Morgen geht es weiter.');
  return c.db.run('INSERT INTO posts(group_id,user_id,text,image,mehr,uhr,created) VALUES(NULL,?,?,?,?,?,?)', c.user.id, text, img, bilder.slice(1).join('|'), uhr, c.now);
});
// Das Fotoraster im Profil: eigene Uhren zum Zeigen, nicht zum Verkauf
r('GET', '/users/:id/posts', { market: 1 }, (c) => {
  const id = Number(c.p.id), u = c.db.get('SELECT id,privat,admin FROM users WHERE id=? AND deleted=0 AND suspended=0', id); if (!u || (istPrivat(u) && c.user?.id !== id)) return { total: 0, list: [] };
  const w = "user_id=? AND group_id IS NULL AND image<>'' AND text<>'[gelöscht]'";
  return { total: c.db.get(`SELECT COUNT(*) n FROM posts WHERE ${w}`, id).n, list: c.db.all(`SELECT id,image,uhr,mehr<>'' viele,created,(SELECT COUNT(*) FROM likes WHERE post_id=p.id) likes,(SELECT COUNT(*) FROM comments WHERE post_id=p.id) nk FROM posts p WHERE ${w} AND created<? ORDER BY created DESC, id DESC LIMIT 30`, id, Number(c.q.vor) || c.now + 1) };
});
