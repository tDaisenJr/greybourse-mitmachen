// Folgen: neue Uhren von Leuten, denen man folgt. Suchalarme: Bescheid, sobald die gesuchte Uhr auftaucht oder günstig genug wird.
import { fail, flag, str, euro, r, A, DAY, USER, pub, notify, istPrivat } from './base.js';
import { deuten } from '../public/shared/suche.js';
import { cards, where, listingTitle } from './api.js';

const folgt = (c, id) => !!(c.user && c.db.get('SELECT 1 FROM follows WHERE user_id=? AND target_id=?', c.user.id, id)), zahl = (c, id) => c.db.get('SELECT COUNT(*) n FROM follows f JOIN users u ON u.id=f.user_id WHERE f.target_id=? AND u.deleted=0', id).n;
export const folgeInfo = (c, id) => ({ folgt: folgt(c, id), follower: zahl(c, id) });
r('POST', '/users/:id/folgen', A, (c) => {
  const id = Number(c.p.id); if (id === c.user.id) fail(400, 'Dir selbst kannst du nicht folgen.'); if (!c.db.get('SELECT 1 FROM users WHERE id=? AND deleted=0 AND suspended=0', id)) fail(404, 'Dieses Profil gibt es nicht.');
  if (!c.db.run('DELETE FROM follows WHERE user_id=? AND target_id=?', c.user.id, id).changes) {
    if (c.db.get('SELECT COUNT(*) n FROM follows WHERE user_id=?', c.user.id).n >= 1000) fail(400, 'Mehr als 1.000 Leuten kannst du nicht folgen.'); c.db.run('INSERT INTO follows VALUES(?,?,?)', c.user.id, id, c.now);
    const link = 'profil-' + c.user.id, text = `${pubName(c.user)} folgt dir jetzt`; if (!c.db.get('SELECT 1 FROM notifications WHERE user_id=? AND link=? AND text=? AND created>?', id, link, text, c.now - 30 * DAY)) notify(c, id, text, link); // Hin und her klicken meldet nicht jedes Mal
  }
  return folgeInfo(c, id);
});
r('DELETE', '/folge/mir/:id', A, (c) => { c.db.run('DELETE FROM follows WHERE user_id=? AND target_id=?', c.p.id, c.user.id); });
const pubName = (u) => (!istPrivat(u) && u.dealer === 'verified' && u.company ? u.company : u.name);
export const vonGefolgten = (c, n = 24) => cards(c, c.db.all(`SELECT l.*, ${USER} FROM follows f JOIN listings l ON l.seller_id=f.target_id JOIN users u ON u.id=l.seller_id WHERE f.user_id=? AND l.status='active' AND l.group_id IS NULL AND u.suspended=0 AND u.deleted=0 ORDER BY l.created DESC LIMIT ?`, c.user.id, n));
r('GET', '/folge', A, (c) => {
  const l = (ich, er) => c.db.all(`SELECT ${USER}, f.created fc, (SELECT COUNT(*) FROM listings WHERE seller_id=u.id AND status='active' AND group_id IS NULL) angebote FROM follows f JOIN users u ON u.id=f.${er} WHERE f.${ich}=? AND u.deleted=0 AND u.suspended=0 ORDER BY f.created DESC LIMIT 1000`, c.user.id).map((x) => ({ ...pub(x), angebote: x.angebote, folgt: folgt(c, x.uid) }));
  return { neu: vonGefolgten(c), ich: l('user_id', 'target_id'), mir: l('target_id', 'user_id') };
});
// Stellt jemand viel auf einmal ein, wird daraus eine einzige Meldung
export function folgendeMelden(c, id, d, seen) {
  const name = pubName(c.user), seit = c.now - DAY, n = c.db.get("SELECT COUNT(*) n FROM listings WHERE seller_id=? AND status='active' AND group_id IS NULL AND created>?", c.user.id, seit).n;
  for (const f of c.db.all('SELECT user_id FROM follows WHERE target_id=?', c.user.id)) {
    if (seen.has(f.user_id)) continue; const alt = c.db.get('SELECT id FROM notifications WHERE user_id=? AND read=0 AND von=? AND created>?', f.user_id, c.user.id, seit);
    if (alt && n > 1) { c.db.run('UPDATE notifications SET text=?,link=?,created=? WHERE id=?', `${name} hat ${n} neue Inserate`, 'profil-' + c.user.id, c.now, alt.id); continue; }
    notify(c, f.user_id, `${name} bietet neu an: ${listingTitle(d)}, ${euro(d.price)}`, 'angebot-' + id); c.db.run('UPDATE notifications SET von=? WHERE id=(SELECT MAX(id) FROM notifications WHERE user_id=?)', c.user.id, f.user_id);
  }
}

/* ---------- Suchalarme ---------- */
const treffer = (c, s, extra = '', ...a) => { const w = where(c, JSON.parse(s.query)); return c.db.get(`SELECT COUNT(*) n FROM listings l JOIN users u ON u.id=l.seller_id WHERE l.status='active' AND l.group_id IS NULL AND l.seller_id<>? AND u.suspended=0 AND ${w.sql} ${extra}`, s.user_id, ...w.args, ...a).n; };
const passt = (c, s, id) => { const w = where(c, JSON.parse(s.query)); return !!c.db.get(`SELECT 1 FROM listings l JOIN users u ON u.id=l.seller_id WHERE l.id=? AND ${w.sql}`, id, ...w.args); };
// vorher: alter Preis bei einer Senkung. Dann zählen nur Alarme, zu denen die Uhr vorher nicht gepasst hat.
export function alarm(c, id, d, vorher) {
  const seen = new Set(); if (d.group_id) return seen;
  for (const s of c.db.all('SELECT * FROM searches WHERE user_id<>? AND paused=0', c.user.id)) {
    if (seen.has(s.user_id)) continue; const f = JSON.parse(s.query), max = Number(f.pmax) || deuten(f.q).pmax || 0; if (vorher && !(max && vorher > max)) continue; if (!passt(c, s, id)) continue; seen.add(s.user_id);
    notify(c, s.user_id, vorher ? `Jetzt in deinem Budget, „${s.name}“: ${listingTitle(d)}, ${euro(d.price)}` : `Neu zu „${s.name}“: ${listingTitle(d)}, ${euro(d.price)}`, 'angebot-' + id, s.mail);
  }
  return seen;
}
export const alarme = (c) => c.db.all('SELECT * FROM searches WHERE user_id=? ORDER BY id DESC', c.user.id).map((s) => ({ id: s.id, name: s.name, query: JSON.parse(s.query), mail: !!s.mail, paused: !!s.paused, created: s.created, n: treffer(c, s), neu: s.paused ? 0 : treffer(c, s, 'AND l.created>?', s.seen || s.created) }));
const abfrage = (b) => { const q = {}; for (const [k, v] of Object.entries(b || {})) if (v && !['page', 'group', 'sort'].includes(k) && k.length < 20) q[k] = String(v).slice(0, 200); if (!Object.keys(q).some((k) => k !== 'cat')) fail(400, 'Gib an, was du suchst: Marke, Modell, Preis oder Ort.'); return JSON.stringify(q); };
r('GET', '/searches', A, (c) => ({ list: alarme(c) }));
r('POST', '/searches', A, (c) => {
  if (c.db.get('SELECT COUNT(*) n FROM searches WHERE user_id=?', c.user.id).n >= 30) fail(400, 'Du kannst höchstens 30 Alarme einstellen.');
  return { id: c.db.run('INSERT INTO searches(user_id,name,query,mail,seen,created) VALUES(?,?,?,?,?,?)', c.user.id, str(c.b.name, 80, 'Name', 1), abfrage(c.b.query), c.b.mail === undefined ? 1 : flag(c.b.mail), c.now, c.now).id };
});
const mein = (c) => c.db.get('SELECT * FROM searches WHERE id=? AND user_id=?', c.p.id, c.user.id) || fail(404, 'Diesen Alarm gibt es nicht mehr.');
r('PUT', '/searches/:id', A, (c) => { const s = mein(c); c.db.run('UPDATE searches SET name=?,query=?,mail=?,paused=? WHERE id=?', c.b.name === undefined ? s.name : str(c.b.name, 80, 'Name', 1), c.b.query === undefined ? s.query : abfrage(c.b.query), c.b.mail === undefined ? s.mail : flag(c.b.mail), c.b.paused === undefined ? s.paused : flag(c.b.paused), s.id); });
r('POST', '/searches/:id/gesehen', A, (c) => { c.db.run('UPDATE searches SET seen=? WHERE id=?', c.now, mein(c).id); });
r('DELETE', '/searches/:id', A, (c) => { c.db.run('DELETE FROM searches WHERE id=? AND user_id=?', c.p.id, c.user.id); });
