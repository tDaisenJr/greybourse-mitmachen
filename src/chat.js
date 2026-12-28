// Gruppenchat, Treffen und Mitgliedskarten der Clubs.
import { abgelaufen, spielSicht, leben, belebt, tippen } from './runde.js';
import { istPrivat, fail, str, int, one, flag, r, A, notify, USER, pub, image } from './base.js';

const isMember = (c, gid) => c.db.get("SELECT * FROM members WHERE group_id=? AND user_id=? AND status='active'", gid, c.user.id) || fail(404, 'Diese Gruppe gibt es nicht oder du bist kein Mitglied.');
const isMod = (m) => m.role === 'owner' || m.role === 'mod';
export const REACT = ['daumen', 'herz', 'anker', 'ass', 'zigarre', 'lachen'];
const nextRev = (c, gid) => (c.db.get('SELECT MAX(rev) m FROM chat WHERE group_id=?', gid).m || 0) + 1;
const touch = (c, m) => c.db.run('UPDATE chat SET rev=? WHERE id=?', nextRev(c, m.group_id), m.id);
const ROW = `SELECT k.*, m.role, ${USER} FROM chat k JOIN users u ON u.id=k.user_id LEFT JOIN members m ON m.group_id=k.group_id AND m.user_id=k.user_id`;
const short = (c, id) => { const q = c.db.get('SELECT k.id,k.text,k.image,k.deleted,u.name,u.company,u.dealer,u.privat,u.admin FROM chat k JOIN users u ON u.id=k.user_id WHERE k.id=?', id); return q && { id: q.id, name: !(q.privat ?? q.admin) && q.dealer === 'verified' && q.company ? q.company : q.name, text: q.deleted ? '' : q.text.slice(0, 120), image: !q.deleted && !!q.image, deleted: !!q.deleted }; };
function view(c, k) {
  const base = { id: k.id, rev: k.rev, user_id: k.user_id, created: k.created, author: pub(k), role: k.role, deleted: !!k.deleted }; if (k.deleted) return base;
  const re = c.db.all('SELECT r.k, COUNT(*) n, SUM(r.user_id=?) mine, GROUP_CONCAT(u.name, \', \') who FROM reacts r JOIN users u ON u.id=r.user_id WHERE r.msg_id=? GROUP BY r.k ORDER BY MIN(r.rowid)', c.user.id, k.id);
  const l = k.listing_id && c.db.get("SELECT id,brand,model,ref,price,status,city,country,group_id,(SELECT url FROM images WHERE listing_id=listings.id ORDER BY pos LIMIT 1) image FROM listings WHERE id=? AND status<>'withdrawn' AND (group_id IS NULL OR group_id=?)", k.listing_id, k.group_id);
  let poll = null; if (k.poll) { const opt = JSON.parse(k.poll), v = c.db.all('SELECT opt, COUNT(*) n FROM poll_votes WHERE msg_id=? GROUP BY opt', k.id), sum = v.reduce((a, x) => a + x.n, 0); poll = { sum, mine: c.db.get('SELECT opt FROM poll_votes WHERE msg_id=? AND user_id=?', k.id, c.user.id)?.opt ?? null, opt: opt.map((t, i) => ({ t, n: v.find((x) => x.opt === i)?.n || 0 })) }; }
  return { ...base, text: k.text, image: k.image, edited: !!k.edited, pinned: !!k.pinned, reply: k.reply_to ? short(c, k.reply_to) : null, reacts: re.map((x) => ({ k: x.k, n: x.n, mine: !!x.mine, who: x.who })), listing: l || null, poll, spiel: k.game_id ? spielSicht(c, k.game_id) : null };
}
r('GET', '/groups/:id/chat', A, (c) => {
  const m = isMember(c, c.p.id), g = c.p.id; abgelaufen(c, g); const after = Number(c.q.after) || 0, before = Number(c.q.before) || 0; c.db.run('UPDATE members SET seen=? WHERE group_id=? AND user_id=?', c.now, g, c.user.id);
  if (c.q.q) { const s = '%' + str(c.q.q, 80, 'Suche').replace(/[\\%_]/g, '\\$&') + '%'; return { list: c.db.all(`${ROW} WHERE k.group_id=? AND k.deleted=0 AND k.text LIKE ? ESCAPE '\\' ORDER BY k.id DESC LIMIT 50`, g, s).map((k) => view(c, k)) }; }
  const list = (after ? c.db.all(`${ROW} WHERE k.group_id=? AND k.rev>? ORDER BY k.rev LIMIT 200`, g, after) : c.db.all(`SELECT * FROM (${ROW} WHERE k.group_id=? ${before ? 'AND k.id<' + before : ''} ORDER BY k.id DESC LIMIT 60) ORDER BY id`, g)).map((k) => view(c, k));
  const top = c.db.get('SELECT MAX(id) i, MAX(rev) r FROM chat WHERE group_id=?', g); if (!before && top.i > m.last_read) c.db.run('UPDATE members SET last_read=? WHERE group_id=? AND user_id=?', top.i, g, c.user.id);
  const here = c.db.all(`SELECT ${USER} FROM members m JOIN users u ON u.id=m.user_id WHERE m.group_id=? AND m.status='active' AND COALESCE(u.privat,u.admin)=0 AND m.seen>? AND m.user_id<>? LIMIT 12`, g, c.now - 20000, c.user.id).map(pub);
  return { list, rev: after ? list.at(-1)?.rev || after : top.r || 0, more: !after && list.length === 60, here, read: m.last_read, muted: !!m.muted, mod: isMod(m), tippt: tippen(c, g), ...(before || (after && !list.length) ? {} : { leben: leben(c, g) }),
    ...(after || before ? {} : { pins: c.db.all(`${ROW} WHERE k.group_id=? AND k.pinned=1 AND k.deleted=0 ORDER BY k.id DESC LIMIT 5`, g).map((k) => view(c, k)) }) };
});
const PAUSE = new Map(); // höchstens eine Push-Mitteilung pro Minute, Gruppe und Mitglied
r('POST', '/groups/:id/chat', A, (c) => {
  const g = c.p.id, me = isMember(c, g), text = str(c.b.text, 4000, 'Nachricht'), img = image(c, c.b.image), lid = c.b.listing_id ? int(c.b.listing_id, 1, 1e12, 'Inserat') : null;
  if (lid && !c.db.get("SELECT 1 FROM listings WHERE id=? AND status IN('active','reserved') AND (group_id IS NULL OR group_id=?)", lid, g)) fail(404, 'Dieses Inserat gibt es nicht mehr.');
  let poll = null; if (c.b.poll) { const o = (Array.isArray(c.b.poll) ? c.b.poll : []).map((x) => str(x, 80, 'Antwort')).filter(Boolean); if (o.length < 2 || o.length > 8) fail(400, 'Eine Umfrage braucht zwei bis acht Antworten.'); if (!text) fail(400, 'Schreib zuerst deine Frage.'); poll = JSON.stringify(o); }
  if (!text && !img && !lid) fail(400, 'Schreib zuerst eine Nachricht.');
  const reply = c.b.reply_to ? int(c.b.reply_to, 1, 1e12, 'Antwort') : null; if (reply && !c.db.get('SELECT 1 FROM chat WHERE id=? AND group_id=?', reply, g)) fail(404, 'Diese Nachricht gibt es nicht mehr.');
  const id = c.db.run('INSERT INTO chat(group_id,user_id,text,image,created,rev,reply_to,listing_id,poll) VALUES(?,?,?,?,?,?,?,?,?)', g, c.user.id, text, img, c.now, nextRev(c, g), reply, lid, poll).id, name = c.db.get('SELECT name FROM groups WHERE id=?', g).name, from = !istPrivat(c.user) && c.user.dealer === 'verified' && c.user.company ? c.user.company : c.user.name;
  const all = /@alle\b/i.test(text) && isMod(me), low = text.toLowerCase(), to = c.db.all("SELECT m.user_id,m.muted,m.seen,u.name,u.company FROM members m JOIN users u ON u.id=m.user_id WHERE m.group_id=? AND m.status='active' AND m.user_id<>?", g, c.user.id), answered = reply && c.db.get('SELECT user_id FROM chat WHERE id=?', reply).user_id;
  for (const m of to) { const hit = all || low.includes('@' + m.name.toLowerCase()) || (m.company && low.includes('@' + m.company.toLowerCase())), key = g + ':' + m.user_id;
    if (hit || m.user_id === answered) notify(c, m.user_id, hit ? `${from} hat dich in „${name}“ erwähnt` : `${from} hat dir in „${name}“ geantwortet`, 'club-' + g + '-chat');
    else if (!m.muted && m.seen < c.now - 30000 && (PAUSE.get(key) || 0) < c.now - 60000) { PAUSE.set(key, c.now); c.env.push?.(m.user_id, { text: `${name}: ${from} hat geschrieben`, link: 'club-' + g + '-chat' }); } }
  c.db.run('UPDATE members SET typing=0 WHERE group_id=? AND user_id=?', g, c.user.id); belebt(c, Number(g)); if (PAUSE.size > 50000) PAUSE.clear(); return { id };
});
const msg = (c) => { const k = c.db.get('SELECT * FROM chat WHERE id=?', c.p.id); if (!k || k.deleted) fail(404, 'Diese Nachricht gibt es nicht mehr.'); return [k, isMember(c, k.group_id)]; };
r('PUT', '/chat/:id', A, (c) => { const [k] = msg(c); if (k.user_id !== c.user.id) fail(403, 'Das ist nicht deine Nachricht.'); if (k.created < c.now - 864e5) fail(400, 'Bearbeiten geht nur in den ersten 24 Stunden.'); c.db.run('UPDATE chat SET text=?, edited=1 WHERE id=?', str(c.b.text, 4000, 'Nachricht', 1), k.id); touch(c, k); });
r('DELETE', '/chat/:id', A, (c) => { const [k, m] = msg(c); if (k.user_id !== c.user.id && !isMod(m)) fail(403, 'Das ist nicht deine Nachricht.'); c.db.run("UPDATE chat SET text='', image='', poll=NULL, listing_id=NULL, pinned=0, deleted=1 WHERE id=?", k.id); c.db.run('UPDATE games SET done=1 WHERE msg_id=?', k.id); c.db.run('DELETE FROM reacts WHERE msg_id=?', k.id); c.db.run('DELETE FROM poll_votes WHERE msg_id=?', k.id); touch(c, k); });
r('POST', '/chat/:id/react', A, (c) => { const [k] = msg(c), x = one(c.b.k, REACT, 'Reaktion'); if (!c.db.run('DELETE FROM reacts WHERE msg_id=? AND user_id=? AND k=?', k.id, c.user.id, x).changes) c.db.run('INSERT INTO reacts(msg_id,user_id,k) VALUES(?,?,?)', k.id, c.user.id, x); touch(c, k); });
r('POST', '/chat/:id/vote', A, (c) => { const [k] = msg(c); if (!k.poll) fail(400, 'Das ist keine Umfrage.'); const i = int(c.b.i, 0, JSON.parse(k.poll).length - 1, 'Antwort', 1); if (!c.db.run('DELETE FROM poll_votes WHERE msg_id=? AND user_id=? AND opt=?', k.id, c.user.id, i).changes) c.db.run('INSERT INTO poll_votes VALUES(?,?,?) ON CONFLICT(msg_id,user_id) DO UPDATE SET opt=excluded.opt', k.id, c.user.id, i); touch(c, k); });
r('POST', '/chat/:id/pin', A, (c) => { const [k, m] = msg(c); if (!isMod(m)) fail(403, 'Anheften dürfen nur Gründer und Moderatoren.'); c.db.run('UPDATE chat SET pinned=1-pinned WHERE id=?', k.id); touch(c, k); });
r('PUT', '/groups/:id/mute', A, (c) => { isMember(c, c.p.id); c.db.run('UPDATE members SET muted=? WHERE group_id=? AND user_id=?', flag(c.b.on), c.p.id, c.user.id); });

/* ---------- Treffen ---------- */
r('GET', '/groups/:id/events', A, (c) => {
  const m = isMember(c, c.p.id); return { mod: isMod(m), list: c.db.all(`SELECT e.*, ${USER} FROM events e JOIN users u ON u.id=e.user_id WHERE e.group_id=? AND e.starts>? ORDER BY e.starts LIMIT 50`, c.p.id, c.now - 864e5).map((e) => { const who = c.db.all(`SELECT ${USER} FROM rsvp r JOIN users u ON u.id=r.user_id WHERE r.event_id=? ORDER BY r.created`, e.id).map(pub); return { id: e.id, title: e.title, place: e.place, text: e.text, starts: e.starts, max: e.max, host: pub(e), mine: e.user_id === c.user.id, who, going: who.some((x) => x.id === c.user.id) }; }) };
});
r('POST', '/groups/:id/events', A, (c) => {
  isMember(c, c.p.id); const starts = int(c.b.starts, c.now, c.now + 730 * 864e5, 'Termin', 1), title = str(c.b.title, 100, 'Titel', 1), id = c.db.run('INSERT INTO events(group_id,user_id,title,place,text,starts,max,created) VALUES(?,?,?,?,?,?,?,?)', c.p.id, c.user.id, title, str(c.b.place, 120, 'Ort', 1), str(c.b.text, 1000, 'Beschreibung'), starts, int(c.b.max, 2, 1000, 'Plätze'), c.now).id;
  c.db.run('INSERT INTO rsvp VALUES(?,?,?)', id, c.user.id, c.now); for (const m of c.db.all("SELECT user_id FROM members WHERE group_id=? AND status='active' AND muted=0", c.p.id)) notify(c, m.user_id, `Neues Treffen: ${title}`, 'club-' + c.p.id + '-treffen'); return { id };
});
const ev = (c) => { const e = c.db.get('SELECT * FROM events WHERE id=?', c.p.id) || fail(404, 'Dieses Treffen gibt es nicht mehr.'); return [e, isMember(c, e.group_id)]; };
r('POST', '/events/:id/rsvp', A, (c) => c.db.tx(() => { const [e] = ev(c); if (c.db.run('DELETE FROM rsvp WHERE event_id=? AND user_id=?', e.id, c.user.id).changes) return { going: false }; if (e.max && c.db.get('SELECT COUNT(*) n FROM rsvp WHERE event_id=?', e.id).n >= e.max) fail(409, 'Leider sind alle Plätze vergeben.'); c.db.run('INSERT INTO rsvp VALUES(?,?,?)', e.id, c.user.id, c.now); if (e.user_id !== c.user.id) notify(c, e.user_id, `${c.user.name} kommt: ${e.title}`, 'club-' + e.group_id + '-treffen'); return { going: true }; }));
r('DELETE', '/events/:id', A, (c) => { const [e, m] = ev(c); if (e.user_id !== c.user.id && !isMod(m)) fail(403, 'Absagen kann nur, wer eingeladen hat.'); for (const x of c.db.all('SELECT user_id FROM rsvp WHERE event_id=?', e.id)) notify(c, x.user_id, `Abgesagt: ${e.title}`, 'club-' + e.group_id + '-treffen', 1); c.db.run('DELETE FROM rsvp WHERE event_id=?', e.id); c.db.run('DELETE FROM events WHERE id=?', e.id); });

/* ---------- Mitgliedskarte ---------- */
r('GET', '/groups/:id/card', A, (c) => { const m = isMember(c, c.p.id); return { nr: c.db.get("SELECT COUNT(*) n FROM members WHERE group_id=? AND (joined<? OR (joined=? AND user_id<=?))", c.p.id, m.joined, m.joined, c.user.id).n, since: m.joined, role: m.role, by: m.invited_by ? c.db.get('SELECT name FROM users WHERE id=? AND deleted=0', m.invited_by)?.name || null : null, next: c.db.get('SELECT title,starts FROM events WHERE group_id=? AND starts>? ORDER BY starts LIMIT 1', c.p.id, c.now) || null }; });
