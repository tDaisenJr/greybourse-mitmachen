// Gesamte Geschäftslogik. Läuft ohne Abhängigkeit von Node, damit dieselben Regeln auch in der Vorschau gelten.
// db: { all, get, run, tx }  env: { hash, verify, token, sha, now, saveImage, okImage, mail, push, baseUrl, openSignup, openMarket }
import { STRAP_BRANDS, STRAP_MATERIALS, BRANDS, CONDITIONS, MATERIALS, MOVEMENTS, normRef } from '../public/shared/catalog.js';
import { tr } from '../public/shared/i18n.js';
import { deuten, sucheSql } from '../public/shared/suche.js';
import { beitragVoll } from './strom.js';
import { LOB, TADEL } from '../public/shared/bewertung.js';
import { istPrivat, Err, fail, str, num, int, one, flag, routes, r, A, D, ADM, DAY, notify, USER, pub, slim, image, euro, SICHT } from './base.js';
import { parseOffers } from '../public/shared/parser.js';

export { Err };
export async function handle(db, env, { method, path, query = {}, body = {}, token }) {
  for (const x of routes) {
    if (x.method !== method) continue;
    const m = path.match(x.re); if (!m) continue;
    const now = env.now(); let user = null;
    if (token) {
      user = db.get('SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token=? AND s.expires>? AND u.deleted=0', env.sha(token), now) || null;
      if (user?.suspended) fail(403, 'Dieses Konto ist gesperrt. Bitte wende dich an den Betreiber.');
    }
    if (x.opt.auth && !user) fail(401, 'Bitte melde dich an.');
    if (x.opt.market && !user && !env.openMarket) fail(401, 'Bitte melde dich an.');
    if (x.opt.admin && !user.admin) fail(403, 'Nur für Administratoren.');
    if (x.opt.dealer && user.dealer !== 'verified') fail(403, 'Dieser Bereich ist nur für geprüfte Händler.');
    const p = Object.fromEntries(x.keys.map((k, i) => [k, k === 'code' ? decodeURIComponent(m[i + 1]) : Number(m[i + 1])]));
    const c = { db, env, user, p, q: query, b: body || {}, now, token, gain: 0 }, out = (await x.fn(c)) ?? { ok: true };
    // Neue Punkte des Handelnden reisen mit der Antwort, damit die Oberfläche sie feiern kann
    return c.gain > 0 ? { ...out, aura: { gain: c.gain, total: db.get('SELECT aura FROM users WHERE id=?', user.id).aura } } : out;
  }
  fail(404, 'Nicht gefunden.');
}

/* ---------- Helfer ---------- */
const me = (u) => ({ vat_rate: u.vat_rate, id: u.id, email: u.email, name: u.name, company: u.company, vat: u.vat, city: u.city, country: u.country, bio: u.bio, photo: u.photo || '', privat: !!(u.privat ?? u.admin), fokus: u.fokus ? u.fokus.split('|') : [], dealer: u.dealer, admin: !!u.admin, aura: u.aura || 0, streak: u.streak || 0, goal: u.goal || '', plan: u.plan, board: u.board, lang: u.lang || '' });
const isMember = (c, gid, uid = c.user?.id) => uid && c.db.get("SELECT * FROM members WHERE group_id=? AND user_id=? AND status='active'", gid, uid);
const needMember = (c, gid) => isMember(c, gid) || fail(404, 'Diese Gruppe gibt es nicht oder du bist kein Mitglied.');
const isMod = (m) => m && (m.role === 'owner' || m.role === 'mod');
export const listingTitle = (l) => [l.brand === STRAP_BRANDS[0] ? '' : l.brand, l.model, l.ref].filter(Boolean).join(' ');

function thread(c, other, listingId) {
  const [a, b] = [c.user.id, other].sort((x, y) => x - y);
  const t = c.db.get('SELECT * FROM threads WHERE a_id=? AND b_id=? AND listing_id IS ?', a, b, listingId ?? null);
  return t ? t.id : c.db.run('INSERT INTO threads(a_id,b_id,listing_id,updated) VALUES(?,?,?,?)', a, b, listingId ?? null, c.now).id;
}
function say(c, tid, text, img = '') {
  const id = c.db.run('INSERT INTO messages(thread_id,user_id,text,image,created) VALUES(?,?,?,?,?)', tid, c.user.id, text, img, c.now).id;
  const t = c.db.get('SELECT * FROM threads WHERE id=?', tid);
  const mine = t.a_id === c.user.id ? 'read_a' : 'read_b';
  c.db.run(`UPDATE threads SET updated=?, ${mine}=? WHERE id=?`, c.now, id, tid);
  c.env.push?.(t.a_id === c.user.id ? t.b_id : t.a_id, { text: `${c.user.name}: ${text || 'Bild'}`.slice(0, 140), link: 'chat-' + tid });
  return id;
}

/* ---------- Konto ---------- */
const newSession = (c, uid) => {
  const token = c.env.token(32);
  c.db.run('INSERT INTO sessions VALUES(?,?,?,?)', c.env.sha(token), uid, c.now, c.now + 60 * DAY);
  return token;
};
const inviteOf = (c, code) => {
  const i = c.db.get('SELECT * FROM invites WHERE code=?', String(code || '').trim());
  if (!i || i.revoked || (i.expires && i.expires < c.now) || (i.max_uses && i.uses >= i.max_uses)) return null;
  return i;
};
// Testzugang: ein Code für viele. Wer damit kommt oder von einem Tester eingeladen wird, hängt an diesem Code.
const testVon = (c, i) => (i.test ? i.code : c.db.get('SELECT via FROM users WHERE id=?', i.created_by)?.via || '');
// Code löschen heißt: alle, die daran hängen, sind sofort draußen. Die Verwaltung selbst nie.
export const testWeg = (c, code) => c.db.tx(() => {
  const wer = '(SELECT id FROM users WHERE via=? AND admin=0)', n = c.db.get('SELECT COUNT(*) n FROM users WHERE via=? AND admin=0 AND deleted=0 AND suspended=0', code).n;
  c.db.run('UPDATE invites SET revoked=1 WHERE code=? AND test=1', code); c.db.run(`UPDATE invites SET revoked=1 WHERE created_by IN${wer}`, code);
  c.db.run(`DELETE FROM sessions WHERE user_id IN${wer}`, code); c.db.run(`DELETE FROM resets WHERE user_id IN${wer}`, code); c.db.run(`DELETE FROM push WHERE user_id IN${wer}`, code);
  c.db.run(`UPDATE listings SET status='withdrawn' WHERE status='active' AND seller_id IN${wer}`, code); c.db.run(`UPDATE trades SET status='closed' WHERE status='open' AND user_id IN${wer}`, code);
  c.db.run('UPDATE users SET suspended=1 WHERE via=? AND admin=0', code); return n;
});
function redeem(c, i, uid) {
  if (!i.group_id) return;
  const g = c.db.get('SELECT * FROM groups WHERE id=?', i.group_id); if (!g) return;
  const had = c.db.get('SELECT * FROM members WHERE group_id=? AND user_id=?', g.id, uid);
  if (had?.status === 'banned') fail(403, 'Du wurdest aus dieser Gruppe entfernt.');
  if (had?.status === 'active') return g.id;
  const u = c.db.get('SELECT * FROM users WHERE id=?', uid);
  const status = g.kind === 'trade' && u.dealer !== 'verified' ? 'pending' : 'active';
  c.db.run("INSERT INTO members(group_id,user_id,status,invited,joined,invited_by) VALUES(?,?,?,1,?,?) ON CONFLICT(group_id,user_id) DO UPDATE SET status=excluded.status, invited=1, invited_by=excluded.invited_by", g.id, uid, status, c.now, i.created_by);
  return g.id;
}
const checkPass = (p) => String(p || '').length < 8 ? fail(400, 'Das Passwort braucht mindestens 8 Zeichen.') : String(p).length > 200 ? fail(400, 'Das Passwort ist zu lang.') : String(p);

r('GET', '/config', {}, (c) => ({ openSignup: c.env.openSignup, openMarket: c.env.openMarket, user: c.user ? me(c.user) : null, push: c.env.pushKey || null, ...(c.env.demo ? { demo: true } : {}) }));
// Einladung als Vollmitglied (nur von der Verwaltung): Börse und Kontor sind sofort offen, ohne Antrag
const vollmitglied = (c, i, uid) => { if (i.full && c.db.get('SELECT admin FROM users WHERE id=?', i.created_by)?.admin) c.db.run("UPDATE users SET dealer='verified' WHERE id=? AND dealer IN('none','pending')", uid); };
r('GET', '/invite/:code', {}, (c) => {
  const i = inviteOf(c, c.p.code) || fail(404, 'Diese Einladung ist abgelaufen oder aufgebraucht.');
  const by = c.db.get('SELECT name FROM users WHERE id=?', i.created_by);
  const g = i.group_id && c.db.get('SELECT id,name,descr,rules,kind,color,access,film,cover,cover_y,emblem,font,(SELECT COUNT(*) FROM members WHERE group_id=groups.id AND status=\'active\') n FROM groups WHERE id=?', i.group_id);
  return { code: i.code, by: by?.name, group: g || null };
});
r('POST', '/register', {}, async (c) => {
  const email = str(c.b.email, 120, 'E-Mail', 1).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(400, 'Diese E-Mail-Adresse ist ungültig.');
  const name = str(c.b.name, 60, 'Name', 1), pass = checkPass(c.b.password);
  if (!flag(c.b.agb)) fail(400, 'Bitte stimme den Nutzungsbedingungen zu.');
  if (!c.env.openSignup && !inviteOf(c, c.b.code)) fail(403, 'Registrieren geht nur mit gültiger Einladung.');
  const hash = await c.env.hash(pass);
  return c.db.tx(() => {
    const i = c.b.code ? inviteOf(c, c.b.code) : null;
    if (!c.env.openSignup && !i) fail(403, 'Registrieren geht nur mit gültiger Einladung.');
    if (c.db.get('SELECT 1 FROM users WHERE email=?', email)) fail(409, 'Für diese E-Mail gibt es schon ein Konto. Melde dich an.');
    const uid = c.db.run('INSERT INTO users(email,pass,name,created) VALUES(?,?,?,?)', email, hash, name, c.now).id;
    let group = null;
    if (i) { c.db.run('UPDATE users SET invited_by=?, via=? WHERE id=?', i.created_by, testVon(c, i), uid); vollmitglied(c, i, uid); }
    if (i) { c.db.run('UPDATE invites SET uses=uses+1 WHERE code=?', i.code); group = redeem(c, i, uid); }
    return { token: newSession(c, uid), group };
  });
});
r('POST', '/login', {}, async (c) => {
  const u = c.db.get('SELECT * FROM users WHERE email=? AND deleted=0', String(c.b.email || '').trim());
  const ok = await c.env.verify(String(c.b.password || '').slice(0, 200), u?.pass || null);
  if (!u || !ok) fail(401, 'E-Mail oder Passwort stimmt nicht.');
  if (u.suspended) fail(403, 'Dieses Konto ist gesperrt. Bitte wende dich an den Betreiber.');
  return { token: newSession(c, u.id) };
});
r('POST', '/logout', A, (c) => { c.db.run('DELETE FROM sessions WHERE token=?', c.env.sha(c.token)); return { token: '' }; });
r('POST', '/forgot', {}, (c) => {
  const u = c.db.get('SELECT * FROM users WHERE email=? AND deleted=0', String(c.b.email || '').trim());
  if (u) {
    const t = c.env.token(24);
    c.db.run('DELETE FROM resets WHERE user_id=?', u.id);
    c.db.run('INSERT INTO resets VALUES(?,?,?)', c.env.sha(t), u.id, c.now + 36e5);
    c.env.mail(u.email, tr('Neues Passwort setzen', u.lang || 'de'), u.lang === 'en'
      ? `Hello ${u.name},\n\nuse this link within one hour to set a new password:\n${c.env.baseUrl}/#passwort-${t}\n\nIf you didn’t request this, please ignore this message.`
      : `Hallo ${u.name},\n\nüber diesen Link setzt du innerhalb einer Stunde ein neues Passwort:\n${c.env.baseUrl}/#passwort-${t}\n\nWenn du das nicht angefordert hast, ignoriere diese Nachricht.`);
  }
});
r('POST', '/reset', {}, async (c) => {
  const pass = checkPass(c.b.password), key = c.env.sha(String(c.b.token || ''));
  const hash = await c.env.hash(pass);
  const t = c.db.get('SELECT * FROM resets WHERE token=? AND expires>?', key, c.now) || fail(400, 'Der Link ist abgelaufen. Fordere einen neuen an.');
  c.db.tx(() => {
    c.db.run('UPDATE users SET pass=? WHERE id=?', hash, t.user_id);
    c.db.run('DELETE FROM resets WHERE user_id=?', t.user_id);
    c.db.run('DELETE FROM sessions WHERE user_id=?', t.user_id);
  });
});
r('PUT', '/me', A, (c) => {
  const b = c.b;
  const company = c.user.dealer === 'verified' ? c.user.company : str(b.company ?? c.user.company, 80, 'Firma');
  c.db.run('UPDATE users SET name=?,company=?,city=?,country=?,board=?,bio=? WHERE id=?', str(b.name, 60, 'Name', 1), company, str(b.city, 60, 'Ort'), str(b.country, 40, 'Land'), flag(b.board), str(b.bio, 200, 'Bio'), c.user.id);
  if (b.privat_da) c.db.run('UPDATE users SET privat=? WHERE id=?', flag(b.privat), c.user.id);
  if (b.photo !== undefined) c.db.run('UPDATE users SET photo=? WHERE id=?', image(c, b.photo), c.user.id);
  if (b.fokus !== undefined) c.db.run('UPDATE users SET fokus=? WHERE id=?', [...new Set([].concat(b.fokus || []))].filter((x) => BRANDS.includes(x)).slice(0, 5).join('|'), c.user.id);
  if (b.city && b.bio) give(c, c.user.id, 'profile');
});
r('PUT', '/me/foto', A, (c) => { c.db.run('UPDATE users SET photo=? WHERE id=?', image(c, c.b.photo), c.user.id); });
// Titelbild fürs Profil: fertiges Motiv, eigenes Foto oder eigenes Video mit Standbild
r('PUT', '/me/titel', A, (c) => { const t = str(c.b.titel, 400, 'Titelbild'), motiv = /^motiv:(segeln|zigarre|poker|oldtimer|see|gruen)$/.test(t), film = !!c.env.okVideo?.(t); if (t && !motiv && !film && !c.env.okImage(t)) fail(400, 'Titelbild ist ungültig.');
  c.db.run('UPDATE users SET titel=?,titel_bild=? WHERE id=?', t, film ? image(c, c.b.bild) : '', c.user.id); });
r('PUT', '/me/lang', A, (c) => { c.db.run('UPDATE users SET lang=? WHERE id=?', one(c.b.lang, ['de', 'en'], 'Sprache'), c.user.id); });
r('PUT', '/me/password', A, async (c) => {
  if (!(await c.env.verify(String(c.b.old || ''), c.user.pass))) fail(400, 'Das aktuelle Passwort stimmt nicht.');
  const h = await c.env.hash(checkPass(c.b.password));
  c.db.run('UPDATE users SET pass=? WHERE id=?', h, c.user.id);
  c.db.run('DELETE FROM sessions WHERE user_id=? AND token<>?', c.user.id, c.env.sha(c.token));
});
r('POST', '/me/dealer', A, (c) => {
  if (c.user.dealer === 'verified') fail(400, 'Du bist bereits geprüfter Händler.');
  c.db.run("UPDATE users SET company=?,vat=?,city=?,dealer='pending' WHERE id=?", str(c.b.company, 80, 'Firma', 1), str(c.b.vat, 30, 'USt-IdNr.', 1), str(c.b.city, 60, 'Ort', 1), c.user.id);
  for (const a of c.db.all('SELECT id FROM users WHERE admin=1')) notify(c, a.id, `${str(c.b.company, 80, 'Firma')} möchte als Händler geprüft werden`, 'admin', 1);
});
r('GET', '/me/export', A, (c) => {
  const q = (s) => c.db.all(s, c.user.id);
  return { konto: me(c.user), inserate: q('SELECT * FROM listings WHERE seller_id=?'), kaeufe: q('SELECT * FROM orders WHERE buyer_id=?'), verkaeufe: q('SELECT * FROM orders WHERE seller_id=?'),
    nachrichten: q('SELECT * FROM messages WHERE user_id=?'), gruppenchat: q('SELECT * FROM chat WHERE user_id=?'), beitraege: q('SELECT * FROM posts WHERE user_id=?'), kommentare: q('SELECT * FROM comments WHERE user_id=?'),
    boerse: q('SELECT * FROM trades WHERE user_id=?'), sammlung: q('SELECT * FROM collection WHERE user_id=?'), bewertungen: q('SELECT * FROM reviews WHERE author_id=?'), folge: q('SELECT target_id,created FROM follows WHERE user_id=?'), suchen: q('SELECT * FROM searches WHERE user_id=?'), fragen: q('SELECT * FROM questions WHERE user_id=?'), antworten: q('SELECT * FROM answers WHERE user_id=?'), aura: q('SELECT * FROM aura WHERE user_id=?'), abrechnung: q('SELECT * FROM charges WHERE user_id=?') };
});
r('DELETE', '/me', A, async (c) => {
  if (!(await c.env.verify(String(c.b.password || ''), c.user.pass))) fail(400, 'Das Passwort stimmt nicht.');
  const id = c.user.id;
  if (c.db.get("SELECT 1 FROM orders WHERE (buyer_id=? OR seller_id=?) AND status IN('agreed','paid','shipped')", id, id)) fail(400, 'Schließe zuerst deine laufenden Käufe und Verkäufe ab.');
  if (c.user.admin && !c.db.get('SELECT 1 FROM users WHERE admin=1 AND id<>? AND deleted=0', id)) fail(400, 'Du bist der einzige Administrator.');
  c.db.tx(() => {
    for (const g of c.db.all("SELECT group_id FROM members WHERE user_id=? AND role='owner'", id)) handOver(c, g.group_id, id);
    for (const t of ['favorites', 'searches', 'collection', 'notifications', 'sessions', 'push', 'members', 'resets', 'aura', 'plays', 'votes', 'vouchers', 'redeems', 'duel_plays', 'duels', 'reacts', 'poll_votes', 'rsvp', 'moves', 'stimmen', 'follows']) c.db.run(`DELETE FROM ${t} WHERE user_id=?`, id); c.db.run('DELETE FROM follows WHERE target_id=?', id);
    c.db.run("UPDATE listings SET status='withdrawn' WHERE seller_id=? AND status IN('active','reserved')", id);
    c.db.run("UPDATE trades SET status='closed' WHERE user_id=? AND status='open'", id);
    c.db.run("UPDATE offers SET status='withdrawn' WHERE buyer_id=? AND status='open'", id);
    c.db.run("UPDATE bids SET status='withdrawn' WHERE user_id=? AND status='open'", id);
    c.db.run("UPDATE messages SET text='[gelöscht]', image='' WHERE user_id=?", id); c.db.run("UPDATE chat SET text='[gelöscht]', image='' WHERE user_id=?", id);
    c.db.run("UPDATE posts SET text='[gelöscht]', image='' WHERE user_id=?", id); c.db.run("UPDATE comments SET text='[gelöscht]' WHERE user_id=?", id);
    c.db.run("UPDATE questions SET title='[gelöscht]', text='', image='' WHERE user_id=?", id); c.db.run("UPDATE answers SET text='[gelöscht]' WHERE user_id=?", id);
    c.db.run("UPDATE users SET aura=0,plan='provision',email=?,pass='',name='Gelöschtes Konto',company='',vat='',city='',bio='',photo='',titel='',titel_bild='',fokus='',dealer='none',admin=0,deleted=1 WHERE id=?", 'x' + id + '@geloescht.invalid', id);
  });
  return { token: '' };
});
r('GET', '/state', A, (c) => ({
  notes: c.db.get('SELECT COUNT(*) n FROM notifications WHERE user_id=? AND read=0', c.user.id).n,
  chats: c.db.get('SELECT COUNT(*) n FROM threads t WHERE (a_id=?1 AND EXISTS(SELECT 1 FROM messages m WHERE m.thread_id=t.id AND m.user_id<>?1 AND m.id>t.read_a)) OR (b_id=?1 AND EXISTS(SELECT 1 FROM messages m WHERE m.thread_id=t.id AND m.user_id<>?1 AND m.id>t.read_b))', c.user.id).n,
  dealer: c.user.dealer, aura: c.user.aura || 0, zeitung: c.db.get("SELECT value FROM settings WHERE key='zeitung'")?.value || 0,
  clubs: c.db.get("SELECT COUNT(*) n FROM members m WHERE m.user_id=?1 AND m.status='active' AND m.muted=0 AND EXISTS(SELECT 1 FROM chat k WHERE k.group_id=m.group_id AND k.id>m.last_read AND k.user_id<>?1 AND k.deleted=0)", c.user.id).n,
}));
r('GET', '/notifications', A, (c) => {
  const list = c.db.all('SELECT * FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 60', c.user.id);
  c.db.run('UPDATE notifications SET read=1 WHERE user_id=?', c.user.id);
  return { list };
});
r('POST', '/push', A, (c) => {
  const e = str(c.b.endpoint, 600, 'Adresse', 1);
  let host = ''; try { const u = new URL(e); if (u.protocol === 'https:') host = u.hostname; } catch { /* ungültig */ }
  // Nur echte Push-Dienste der Browserhersteller, damit der Server keine fremden Adressen aufruft
  if (!/(^|\.)(googleapis\.com|push\.apple\.com|mozilla\.com|windows\.com)$/.test(host)) fail(400, 'Dieser Browser wird für Mitteilungen nicht unterstützt.');
  c.db.run('INSERT INTO push VALUES(?,?,?,?) ON CONFLICT(endpoint) DO UPDATE SET user_id=excluded.user_id,data=excluded.data', e, c.user.id, JSON.stringify(c.b).slice(0, 2000), c.now);
});
r('POST', '/upload', A, async (c) => ({ url: await c.env.saveImage(c.b.data, c.b.klein) }));
r('POST', '/upload/film', A, async (c) => ({ url: await c.env.saveVideo(c.b.data) }));
r('POST', '/report', A, (c) => {
  c.db.run('INSERT INTO reports(user_id,kind,target_id,reason,created) VALUES(?,?,?,?,?)', c.user.id, one(c.b.kind, ['listing', 'user', 'post', 'group', 'trade', 'question', 'answer', 'review'], 'Art'), int(c.b.id, 1, 1e12, 'Ziel', 1), str(c.b.reason, 500, 'Grund', 1), c.now);
  for (const a of c.db.all('SELECT id FROM users WHERE admin=1')) notify(c, a.id, 'Neue Meldung eingegangen', 'admin', 1);
});

/* ---------- Marktplatz ---------- */
export const weltSql = (k) => { const l = WELTEN[k] || []; return { sql: `(${l.map(() => "l.brand||' '||l.model LIKE ?").join(' OR ') || '0'})`, args: l.map((x) => `%${x}%`) }; };
export function where(c, q) {
  const w = [], a = []; const add = (s, ...v) => { w.push(s); a.push(...v); };
  const nums = (k) => { const n = Number(q[k]); return q[k] !== '' && q[k] != null && Number.isFinite(n) ? n : null; };
  if (q.group) add('l.group_id=?', Number(q.group)); else if (!q.seller || Number(q.seller) !== c.user?.id) add('l.group_id IS NULL');
  // Uhren und Bänder sind getrennte Kategorien. Profile und Clubs zeigen beides.
  if (q.cat === 'band') add("l.cat='band'"); else if (!q.seller && !q.group) add("l.cat='uhr'");
  if (!w.length) w.push('1=1');
  // Steht im Suchtext ein Preis oder Baujahr, gilt der Filter daneben zuerst
  if (q.q) { const o = deuten(q.q); for (const x of sucheSql(o, "l.brand||' '||l.model||' '||l.ref||' '||l.fits||' '||l.material||' '||l.city||' '||l.descr", 'l')) add(x.s, ...x.a);
    for (const [k, f] of [['pmin', 'l.price>=?'], ['pmax', 'l.price<=?'], ['ymin', 'l.year>=?'], ['ymax', 'l.year<=?']]) if (o[k] && nums(k) == null) add(f, o[k]); if (o.set) add('l.box=1 AND l.papers=1'); }
  if (q.welt && Object.hasOwn(WELTEN, q.welt)) { const x = weltSql(q.welt); add(x.sql, ...x.args); }
  const list = (k, col) => { const v = String(q[k] || '').split('|').filter(Boolean).slice(0, 20); if (v.length) add(`${col} IN(${v.map(() => '?')})`, ...v); };
  list('brand', 'l.brand'); list('condition', 'l.condition'); list('material', 'l.material'); list('movement', 'l.movement'); list('country', 'l.country');
  for (const [k, s] of [['pmin', 'l.price>=?'], ['pmax', 'l.price<=?'], ['ymin', 'l.year>=?'], ['ymax', 'l.year<=?'], ['mmin', 'l.mm>=?'], ['mmax', 'l.mm<=?'], ['lug', 'l.lug=?'], ['seller', 'l.seller_id=?']]) { const n = nums(k); if (n != null) add(s, n); }
  if (flag(q.set)) add('l.box=1 AND l.papers=1');
  if (q.city) add("l.city LIKE ? ESCAPE '\\'", '%' + String(q.city).replace(/[\\%_]/g, '\\$&') + '%'); if (q.rated) add(`l.seller_id IN(SELECT target_id FROM reviews WHERE ${SICHT} GROUP BY target_id HAVING AVG(stars)>=4)`);
  if (q.seller && Number(q.seller) !== c.user?.id) add('COALESCE(u.privat,u.admin)=0');
  if (q.from === 'dealer') add("u.dealer='verified'"); if (q.from === 'private') add("u.dealer<>'verified'");
  return { sql: w.join(' AND '), args: a };
}
export const cards = (c, rows) => rows.map(({ serial_hash, ...l }) => ({ ...slim(l), serial: !!serial_hash, image: c.db.get('SELECT url FROM images WHERE listing_id=? ORDER BY pos LIMIT 1', l.id)?.url || '',
  fav: c.user ? !!c.db.get('SELECT 1 FROM favorites WHERE user_id=? AND listing_id=?', c.user.id, l.id) : false, seller: pub(l) }));
function market(c, l) {
  if (!l.nref) return null;
  const p = c.db.all("SELECT price FROM listings WHERE nref=? AND id<>? AND group_id IS NULL AND status IN('active','reserved','sold') AND condition<>'Defekt' AND created>? ORDER BY price", l.nref, l.id || 0, c.now - 365 * DAY).map((x) => x.price);
  if (p.length < 3) return null;
  const m = p.length % 2 ? p[(p.length - 1) / 2] : Math.round((p[p.length / 2 - 1] + p[p.length / 2]) / 2);
  return { median: m, low: p[0], high: p.at(-1), n: p.length };
}
// Für Karten und Listen: Preisverlauf, Lage im Vergleich, weitere Bilder und woher man den Verkäufer kennt
export function anreichern(c, list) {
  const ich = c.user?.id, kennt = new Map();
  const bezug = (u) => { if (!ich || u.id === ich) return null; if (kennt.has(u.id)) return kennt.get(u.id);
    const n = c.db.get("SELECT COUNT(*) n FROM orders WHERE status='received' AND ((buyer_id=?1 AND seller_id=?2) OR (buyer_id=?2 AND seller_id=?1))", ich, u.id).n;
    const g = !n && !u.privat && c.db.get("SELECT g.name FROM members a JOIN members b ON b.group_id=a.group_id AND b.user_id=?2 AND b.status='active' JOIN groups g ON g.id=a.group_id WHERE a.user_id=?1 AND a.status='active' ORDER BY g.id LIMIT 1", ich, u.id);
    const x = n ? { k: 'handel', n } : g ? { k: 'club', name: g.name } : c.db.get('SELECT 1 FROM follows WHERE user_id=? AND target_id=?', ich, u.id) ? { k: 'folge' } : null; kennt.set(u.id, x); return x; };
  return list.map((l) => { const p = c.db.all('SELECT price,created FROM prices WHERE listing_id=? ORDER BY id DESC LIMIT 8', l.id).reverse(), b = c.db.all('SELECT url FROM images WHERE listing_id=? ORDER BY pos LIMIT 3', l.id).map((x) => x.url);
    return { ...l, verlauf: p.length > 1 ? p.map((x) => [x.created, x.price]) : null, bilder: b.length > 1 ? b : null, lage: l.ref ? market(c, { ...l, nref: normRef(l.ref) }) : null, bezug: bezug(l.seller) }; });
}
// Eingelöste Plätze im Schaufenster, als solche gekennzeichnet, in wechselnder Reihenfolge
r('GET', '/schaufenster', { market: 1 }, (c) => ({ list: anreichern(c, cards(c, c.db.all(`SELECT l.*, ${USER} FROM listings l JOIN users u ON u.id=l.seller_id WHERE l.spot>? AND l.status='active' AND l.group_id IS NULL AND u.suspended=0 ORDER BY (l.id*7919+?)%997 LIMIT 4`, c.now, Math.floor(c.now / 36e5)))) }));
r('GET', '/listings', { market: 1 }, (c) => {
  if (c.q.group) { if (!c.user) fail(401, 'Bitte melde dich an.'); needMember(c, Number(c.q.group)); }
  const w = where(c, c.q), page = Math.max(1, Number(c.q.page) || 1), per = 24;
  const st = c.q.seller && c.user && Number(c.q.seller) === c.user.id ? "l.status<>'withdrawn'" : "l.status IN('active','reserved')";
  const sort = { cheap: 'l.price', dear: 'l.price DESC', year: 'l.year DESC' }[c.q.sort] || 'l.created DESC';
  const from = `FROM listings l JOIN users u ON u.id=l.seller_id WHERE ${st} AND ${w.sql}`;
  const total = c.db.get(`SELECT COUNT(*) n ${from}`, ...w.args).n;
  const ids = c.db.all(`SELECT l.id ${from} ORDER BY ${sort}, l.id DESC LIMIT ${per} OFFSET ?`, ...w.args, (page - 1) * per).map((x) => x.id), rows = ids.length ? c.db.all(`SELECT l.*, ${USER} FROM listings l JOIN users u ON u.id=l.seller_id WHERE l.id IN(${ids})`) : [];
  const o = c.q.q ? deuten(c.q.q) : null;
  return { ...(o && { sinn: { statt: o.sinn, pmin: o.pmin, pmax: o.pmax, ymin: o.ymin, ymax: o.ymax, set: o.set } }), total, pages: Math.ceil(total / per), page, list: anreichern(c, cards(c, ids.map((id) => rows.find((x) => x.id === id)))) };
});
// Vorschläge beim Tippen: Modelle, die es gerade gibt, mit Anzahl und günstigstem Preis
r('GET', '/vorschlag', { market: 1 }, (c) => {
  const q = str(c.q.q, 100, 'Suche'); if (q.length < 2) return { list: [] }; const o = deuten(q), w = where(c, { q, cat: c.q.cat }), ref = o.worte.some((x) => /\d{3}/.test(x.text[0]) && !x.jahr) ? ',l.ref' : '';
  return { zusatz: o.zusatz.join(' '), list: c.db.all(`SELECT l.brand,l.model${ref},COUNT(*) n,MIN(l.price) ab FROM listings l JOIN users u ON u.id=l.seller_id WHERE l.status IN('active','reserved') AND u.suspended=0 AND ${w.sql} GROUP BY l.brand,l.model${ref} ORDER BY n DESC,ab LIMIT 6`, ...w.args) };
});
r('GET', '/facets', { market: 1 }, (c) => ({ brands: c.db.all("SELECT brand, COUNT(*) n, MIN(price) ab FROM listings WHERE status IN('active','reserved') AND group_id IS NULL AND cat=? GROUP BY brand ORDER BY n DESC, brand", c.q.cat === 'band' ? 'band' : 'uhr') }));
const visible = (c, id) => {
  const l = c.db.get(`SELECT l.*, ${USER} FROM listings l JOIN users u ON u.id=l.seller_id WHERE l.id=?`, id);
  if (!l || (['withdrawn', 'draft'].includes(l.status) && l.seller_id !== c.user?.id && !c.user?.admin) || (l.group_id && !c.user?.admin && !isMember(c, l.group_id))) fail(404, 'Dieses Inserat gibt es nicht mehr.');
  return l;
};
const similar = (c, l) => { const ids = c.db.all("SELECT id FROM listings l WHERE l.cat=? AND (l.brand=? OR (l.cat='band' AND l.lug=?)) AND l.id<>? AND l.status='active' AND l.group_id IS NULL ORDER BY (l.nref=?) DESC, l.created DESC LIMIT 4", l.cat, l.brand, l.lug, l.id, l.nref).map((x) => x.id); return ids.length ? cards(c, c.db.all(`SELECT l.*, ${USER} FROM listings l JOIN users u ON u.id=l.seller_id WHERE l.id IN(${ids})`)) : []; };
r('GET', '/ref/:code', { market: 1 }, (c) => refPage(c, c.p.code, market, cards, USER));
r('GET', '/compare', { market: 1 }, (c) => ({ list: String(c.q.ids || '').split(',').map(Number).filter(Boolean).slice(0, 3).flatMap((id) => { try { const l = visible(c, id); return [{ ...cards(c, [l])[0], market: market(c, l) }]; } catch (e) { if (e.status === 404) return []; throw e; } }) }));
r('GET', '/listings/:id', { market: 1 }, (c) => {
  const l = visible(c, c.p.id), mine = c.user?.id === l.seller_id;
  if (!mine) c.db.run('UPDATE listings SET views=views+1 WHERE id=?', l.id);
  const offers = !c.user ? [] : c.db.all(`SELECT o.*, ${USER} FROM offers o JOIN users u ON u.id=o.buyer_id WHERE o.listing_id=? ${mine ? '' : 'AND o.buyer_id=' + c.user.id} ORDER BY o.id DESC`, l.id)
    .map((o) => ({ ...slim(o), buyer: pub(o) }));
  return { ...cards(c, [l])[0], images: c.db.all('SELECT url FROM images WHERE listing_id=? ORDER BY pos', l.id).map((x) => x.url), market: market(c, l), offers, mine, ...(mine ? {} : folgeInfo(c, l.seller_id)),
    favs: c.db.get('SELECT COUNT(*) n FROM favorites WHERE listing_id=?', l.id).n, group: l.group_id && c.db.get('SELECT id,name FROM groups WHERE id=?', l.group_id),
    history: c.db.all('SELECT price,created FROM prices WHERE listing_id=? ORDER BY id DESC LIMIT 6', l.id), similar: similar(c, l) };
});
r('GET', '/market', A, (c) => ({ market: market(c, { nref: normRef(c.q.ref) }) }));

function listingData(c) {
  const b = c.b, band = b.cat === 'band';
  const d = { cat: band ? 'band' : 'uhr', lug: band ? num(b.lug, 8, 40, 'Anstoßbreite', 1) : null, fits: band ? str(b.fits, 120, 'Passt zu') : '', brand: one(b.brand, band ? STRAP_BRANDS : BRANDS, 'Marke'), model: str(b.model, 80, band ? 'Bezeichnung' : 'Modell', 1), ref: str(b.ref, 40, 'Referenz'), year: int(b.year, 1850, new Date(c.now).getFullYear() + 1, 'Jahr'),
    condition: one(b.condition, CONDITIONS, 'Zustand'), box: flag(b.box), papers: flag(b.papers), mm: num(b.mm, 10, 70, 'Größe'), material: b.material ? one(b.material, band ? STRAP_MATERIALS : MATERIALS, 'Material') : '',
    movement: b.movement ? one(b.movement, MOVEMENTS, 'Aufzug') : '', price: int(b.price, 1, 1e8, 'Preis', 1), negotiable: flag(b.negotiable), shipping: int(b.shipping || 0, 0, 5000, 'Versand'),
    vat_type: c.user.dealer === 'verified' ? one(b.vat_type || 'differenz', ['differenz', 'regel'], 'Besteuerung') : 'privat',
    city: str(b.city || c.user.city, 60, 'Standort der Uhr', 1), country: str(b.country || c.user.country, 40, 'Land'), descr: str(b.descr, 5000, 'Beschreibung'), group_id: b.group_id ? int(b.group_id, 1, 1e12, 'Club') : null };
  if (!band) Object.assign(d, { service: int(b.service, 1950, new Date(c.now).getFullYear(), 'Letzter Service'), polished: b.polished ? one(b.polished, ['nein', 'leicht', 'ja'], 'Politur') : '', parts: b.parts ? one(b.parts, ['ja', 'nein'], 'Originalteile') : '' });
  if (b.serial) d.serial_hash = serialHash(c, d.brand, str(b.serial, 40, 'Seriennummer'));
  if (d.group_id && !isMember(c, d.group_id)) fail(403, 'Du bist kein Mitglied in diesem Club.');
  d.nref = band ? '' : normRef(d.ref);
  const images = (Array.isArray(b.images) ? b.images : []).slice(0, 12).map((x) => image(c, x)).filter(Boolean);
  return { d, images };
}
const saveImages = (c, id, images) => { c.db.run('DELETE FROM images WHERE listing_id=?', id); images.forEach((u, i) => c.db.run('INSERT INTO images(listing_id,url,pos) VALUES(?,?,?)', id, u, i)); };
// Suchaufträge und Gesuche benachrichtigen
function announce(c, id, d) {
  if (d.group_id) return; const seen = alarm(c, id, d);
  if (d.cat !== 'band') for (const t of c.db.all("SELECT * FROM trades WHERE type='buy' AND status='open' AND brand=? AND expires>?", d.brand, c.now)) if (!seen.has(t.user_id) && passt(t, d)) { seen.add(t.user_id); notify(c, t.user_id, `Zu deinem Gesuch: ${listingTitle(d)} für ${euro(d.price)}`, 'angebot-' + id); }
  folgendeMelden(c, id, d, seen);
}
r('POST', '/listings/:id/publish', A, (c) => {
  const l = ownListing(c); if (l.status !== 'draft') fail(400, 'Dieses Inserat ist schon veröffentlicht.');
  c.db.run("UPDATE listings SET status='active', created=?, updated=? WHERE id=?", c.now, c.now, l.id); serialWatch(c, l.id, l.serial_hash); announce(c, l.id, l); return { id: l.id };
});
r('POST', '/listings', A, (c) => {
  const { d, images } = listingData(c), k = Object.keys(d);
  const id = c.db.tx(() => {
    const id = c.db.run(`INSERT INTO listings(seller_id,${k},created,updated) VALUES(?,${k.map(() => '?')},?,?)`, c.user.id, ...Object.values(d), c.now, c.now).id;
    saveImages(c, id, images); return id;
  });
  c.db.run('INSERT INTO prices(listing_id,price,created) VALUES(?,?,?)', id, d.price, c.now); if (c.b.draft) { c.db.run("UPDATE listings SET status='draft' WHERE id=?", id); return { id }; }
  serialWatch(c, id, d.serial_hash); announce(c, id, d);
  return { id };
});
const ownListing = (c) => { const l = c.db.get('SELECT * FROM listings WHERE id=?', c.p.id); return l && l.seller_id === c.user.id ? l : fail(404, 'Dieses Inserat gehört dir nicht.'); };
r('PUT', '/listings/:id', A, (c) => {
  const l = ownListing(c); if (!['active', 'draft'].includes(l.status)) fail(400, 'Reservierte oder verkaufte Uhren lassen sich nicht ändern.');
  const { d, images } = listingData(c);
  c.db.tx(() => { c.db.run(`UPDATE listings SET ${Object.keys(d).map((k) => k + '=?')},updated=? WHERE id=?`, ...Object.values(d), c.now, l.id); saveImages(c, l.id, images); });
  if (d.price !== l.price) c.db.run('INSERT INTO prices(listing_id,price,created) VALUES(?,?,?)', l.id, d.price, c.now); if (l.status === 'active') serialWatch(c, l.id, d.serial_hash);
  if (d.price < l.price && l.status === 'active') { const seen = alarm(c, l.id, d, l.price); for (const f of c.db.all('SELECT user_id FROM favorites WHERE listing_id=?', l.id)) if (!seen.has(f.user_id)) notify(c, f.user_id, `Preis gesenkt: ${listingTitle(d)} jetzt ${euro(d.price)}`, 'angebot-' + l.id, 1); }
  return { id: l.id };
});
r('DELETE', '/listings/:id', A, (c) => {
  const l = ownListing(c); if (!['active', 'draft'].includes(l.status)) fail(400, 'Reservierte oder verkaufte Uhren lassen sich nicht löschen.');
  c.db.run("UPDATE listings SET status='withdrawn' WHERE id=?", l.id); c.db.run("UPDATE offers SET status='declined' WHERE listing_id=? AND status='open'", l.id);
});
r('POST', '/listings/:id/fav', A, (c) => {
  visible(c, c.p.id);
  if (c.db.run('DELETE FROM favorites WHERE user_id=? AND listing_id=?', c.user.id, c.p.id).changes) return { fav: false };
  c.db.run('INSERT INTO favorites VALUES(?,?,?)', c.user.id, c.p.id, c.now); return { fav: true };
});
r('GET', '/favorites', A, (c) => ({ list: cards(c, c.db.all(`SELECT l.*, ${USER} FROM favorites f JOIN listings l ON l.id=f.listing_id JOIN users u ON u.id=l.seller_id
  WHERE f.user_id=? AND l.status<>'withdrawn' AND (l.group_id IS NULL OR EXISTS(SELECT 1 FROM members m WHERE m.group_id=l.group_id AND m.user_id=f.user_id AND m.status='active')) ORDER BY f.created DESC`, c.user.id)) }));
// Preisvorschläge und Kaufanfragen
r('POST', '/listings/:id/offers', A, (c) => {
  const l = visible(c, c.p.id);
  if (l.seller_id === c.user.id) fail(400, 'Das ist dein eigenes Inserat.');
  if (l.status !== 'active') fail(409, 'Diese Uhr ist gerade reserviert oder verkauft.');
  const amount = int(c.b.amount, 1, 1e8, 'Betrag', 1);
  if (amount < l.price && !l.negotiable) fail(400, 'Der Verkäufer nimmt keine Preisvorschläge an.');
  if (c.db.get("SELECT 1 FROM offers WHERE listing_id=? AND buyer_id=? AND status='open'", l.id, c.user.id)) fail(400, 'Du hast hier schon ein offenes Angebot.');
  const id = c.db.run('INSERT INTO offers(listing_id,buyer_id,amount,message,created) VALUES(?,?,?,?,?)', l.id, c.user.id, amount, str(c.b.message, 500, 'Nachricht'), c.now).id;
  notify(c, l.seller_id, `${c.user.name} ${amount >= l.price ? 'möchte kaufen' : 'schlägt ' + euro(amount) + ' vor'}: ${listingTitle(l)}`, 'angebot-' + l.id, 1);
  return { id };
});
function order(c, o) {
  const f = fee(c, c.db.get('SELECT * FROM users WHERE id=?', o.seller), o.amount, !!o.trade, !!o.listing && c.db.get('SELECT cat FROM listings WHERE id=?', o.listing).cat === 'band');
  const id = c.db.run('INSERT INTO orders(listing_id,trade_id,title,buyer_id,seller_id,amount,pct,fee_net,fee_vat,discount,voucher_id,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)', o.listing ?? null, o.trade ?? null, o.title, o.buyer, o.seller, o.amount, f.pct, f.net, f.vat, f.discount || 0, f.voucher ?? null, c.now, c.now).id;
  const other = c.user.id === o.buyer ? o.seller : o.buyer;
  say(c, thread(c, other, o.listing), `Kauf vereinbart: ${o.title} für ${euro(o.amount)}. Zahlung und Versand klären wir hier.`);
  notify(c, other, `Kauf vereinbart: ${o.title} für ${euro(o.amount)}`, 'kauf-' + id, 1);
  return id;
}
r('POST', '/offers/:id', A, (c) => c.db.tx(() => {
  const o = c.db.get('SELECT * FROM offers WHERE id=?', c.p.id), l = o && c.db.get('SELECT * FROM listings WHERE id=?', o.listing_id);
  const role = !o ? null : l.seller_id === c.user.id ? 'seller' : o.buyer_id === c.user.id ? 'buyer' : null;
  if (!role) fail(404, 'Dieses Angebot gibt es nicht.');
  if (o.status !== 'open') fail(409, 'Dieses Angebot ist schon erledigt.');
  const other = role === 'seller' ? o.buyer_id : l.seller_id, act = c.b.action;
  if (act === 'withdraw' && role === 'buyer') return void c.db.run("UPDATE offers SET status='withdrawn' WHERE id=?", o.id);
  if (act === 'decline') { c.db.run("UPDATE offers SET status='declined' WHERE id=?", o.id); return void notify(c, other, `Abgelehnt: ${euro(o.amount)} für ${listingTitle(l)}`, 'angebot-' + l.id); }
  if (o.turn !== role) fail(400, 'Jetzt ist die andere Seite am Zug.');
  if (act === 'counter') {
    c.db.run('UPDATE offers SET amount=?, turn=? WHERE id=?', int(c.b.amount, 1, 1e8, 'Betrag', 1), role === 'seller' ? 'buyer' : 'seller', o.id);
    return void notify(c, other, `Gegenangebot ${euro(Math.round(c.b.amount))} für ${listingTitle(l)}`, 'angebot-' + l.id, 1);
  }
  if (act !== 'accept') fail(400, 'Unbekannte Aktion.');
  if (!c.db.run("UPDATE listings SET status='reserved' WHERE id=? AND status='active'", l.id).changes) fail(409, 'Diese Uhr ist schon reserviert.');
  c.db.run("UPDATE offers SET status='accepted' WHERE id=?", o.id);
  for (const x of c.db.all("SELECT * FROM offers WHERE listing_id=? AND status='open'", l.id)) notify(c, x.buyer_id, `Leider vergeben: ${listingTitle(l)}`, 'angebot-' + l.id);
  c.db.run("UPDATE offers SET status='declined' WHERE listing_id=? AND status='open'", l.id);
  return { order: order(c, { listing: l.id, title: listingTitle(l), buyer: o.buyer_id, seller: l.seller_id, amount: o.amount }) };
}));

/* ---------- Käufe und Verkäufe ---------- */
const orderView = (c, o) => {
  const other = c.db.get(`SELECT ${USER} FROM users u WHERE u.id=?`, o.buyer_id === c.user.id ? o.seller_id : o.buyer_id);
  const seller = o.seller_id === c.user.id, { fee_net, fee_vat, pct, discount, voucher_id, serial_tries, ...rest } = o, li = o.listing_id && c.db.get('SELECT serial_hash,brand,model,ref,year,condition,box,papers FROM listings WHERE id=?', o.listing_id), { serial_hash, ...item } = li || {};
  return { ...rest, item: li ? item : null, serial_set: !!serial_hash, ...(seller ? { fee_net, fee_vat, pct, discount } : {}), role: seller ? 'seller' : 'buyer', other: pub(other), reviewed: !!c.db.get('SELECT 1 FROM reviews WHERE order_id=? AND author_id=?', o.id, c.user.id), ihre: !!c.db.get('SELECT 1 FROM reviews WHERE order_id=? AND target_id=?', o.id, c.user.id), sichtbar: !!c.db.get(`SELECT 1 FROM reviews WHERE order_id=? AND ${SICHT}`, o.id),
    place: (o.listing_id && c.db.get("SELECT city||CASE WHEN city<>'' AND country<>'' THEN ', ' ELSE '' END||country p FROM listings WHERE id=?", o.listing_id)?.p) || '', image: (o.listing_id && c.db.get('SELECT url FROM images WHERE listing_id=? ORDER BY pos LIMIT 1', o.listing_id)?.url) || '' };
};
const myOrder = (c) => { const o = c.db.get('SELECT * FROM orders WHERE id=?', c.p.id); return o && (o.buyer_id === c.user.id || o.seller_id === c.user.id) ? o : fail(404, 'Diesen Kauf gibt es nicht.'); };
r('GET', '/orders', A, (c) => ({ list: c.db.all('SELECT * FROM orders WHERE buyer_id=? OR seller_id=? ORDER BY created DESC,id DESC', c.user.id, c.user.id).map((o) => orderView(c, o)) }));
r('GET', '/orders/:id', A, (c) => { const o = myOrder(c); return { ...orderView(c, o), thread: thread(c, o.buyer_id === c.user.id ? o.seller_id : o.buyer_id, o.listing_id) }; });
r('POST', '/orders/:id', A, (c) => c.db.tx(() => {
  const o = myOrder(c), seller = o.seller_id === c.user.id, act = c.b.action, other = seller ? o.buyer_id : o.seller_id;
  const step = (from, to, who, text, extra = '') => {
    if (o.status !== from || !who) fail(409, 'Dieser Schritt ist gerade nicht möglich.');
    c.db.run('UPDATE orders SET status=?, updated=?, tracking=CASE WHEN ?<>\'\' THEN ? ELSE tracking END WHERE id=?', to, c.now, extra, extra, o.id);
    notify(c, other, `${text}: ${o.title}`, 'kauf-' + o.id, 1);
  };
  if (act === 'paid') { step('agreed', 'paid', seller, 'Zahlung eingegangen'); return void charge(c, c.user, { order: o.id, kind: 'sale', title: o.title, net: o.fee_net, vat: o.fee_vat }); }
  if (act === 'shipped') return void step('paid', 'shipped', seller, 'Verschickt oder übergeben', str(c.b.tracking, 120, 'Sendungsnummer'));
  if (act === 'received') {
    step('shipped', 'received', !seller, 'Uhr angekommen');
    if (o.listing_id) c.db.run("UPDATE listings SET status='sold', updated=? WHERE id=?", c.now, o.listing_id);
    if (o.trade_id) c.db.run("UPDATE trades SET status='sold' WHERE id=?", o.trade_id);
    // Pro Handelspartner nur einmal, damit sich Scheinverkäufe nicht lohnen
    for (const [a, b] of [[o.buyer_id, o.seller_id], [o.seller_id, o.buyer_id]]) { give(c, a, 'deal', b); umsatz(c, a, o); const u = c.db.get('SELECT invited_by FROM users WHERE id=?', a); if (u.invited_by && u.invited_by !== b) give(c, u.invited_by, 'friend', a); }
    return;
  }
  if (act === 'cancel') {
    step('agreed', 'cancelled', true, 'Kauf abgebrochen');
    if (o.voucher_id) c.db.run("UPDATE vouchers SET status='active', saved=0, expires=MAX(expires,?) WHERE id=?", c.now + 14 * DAY, o.voucher_id);
    if (o.listing_id) c.db.run("UPDATE listings SET status=CASE WHEN EXISTS(SELECT 1 FROM images WHERE listing_id=listings.id) THEN 'active' ELSE 'draft' END WHERE id=? AND status='reserved'", o.listing_id);
    if (o.trade_id) c.db.run("UPDATE trades SET status='open', taken_by=NULL WHERE id=? AND status='reserved'", o.trade_id);
    return;
  }
  fail(400, 'Unbekannte Aktion.');
}));
r('POST', '/orders/:id/review', A, (c) => {
  const o = myOrder(c); if (o.status !== 'received') fail(400, 'Bewerten kannst du, sobald die Uhr angekommen ist.');
  if (c.db.get('SELECT 1 FROM reviews WHERE order_id=? AND author_id=?', o.id, c.user.id)) fail(400, 'Du hast schon bewertet.');
  const t = o.buyer_id === c.user.id ? o.seller_id : o.buyer_id, stars = int(c.b.stars, 1, 5, 'Gesamteindruck', 1), wahl = stars > 3 ? LOB : TADEL, tags = [...new Set([].concat(c.b.tags || []))].filter((x) => wahl.includes(x)).slice(0, 4).join('|');
  const beide = !!c.db.get('SELECT 1 FROM reviews WHERE order_id=? AND author_id=?', o.id, t);
  c.db.run('INSERT INTO reviews(order_id,author_id,target_id,stars,s_desc,s_ship,s_talk,text,tags,offen,created) VALUES(?,?,?,?,?,?,?,?,?,?,?)', o.id, c.user.id, t, stars, int(c.b.s_desc, 1, 5, 'Beschreibung'), int(c.b.s_ship, 1, 5, 'Versand'), int(c.b.s_talk, 1, 5, 'Kontakt'), str(c.b.text, 600, 'Text'), tags, beide ? 1 : 0, c.now);
  if (beide) { c.db.run('UPDATE reviews SET offen=1 WHERE order_id=?', o.id); notify(c, t, `${c.user.name} hat dich auch bewertet. Beide Bewertungen sind jetzt sichtbar.`, `profil-${t}-bewertungen`); }
  else notify(c, t, `${c.user.name} hat dich bewertet. Bewerte auch, dann seht ihr beide die Bewertungen.`, 'kauf-' + o.id);
  return { offen: beide };
});
r('POST', '/reviews/:id/reply', A, (c) => {
  const x = c.db.get('SELECT * FROM reviews WHERE id=? AND target_id=?', c.p.id, c.user.id) || fail(404, 'Diese Bewertung gehört nicht zu dir.'); if (x.reply) fail(400, 'Du hast schon geantwortet.'); if (!c.db.get(`SELECT 1 FROM reviews WHERE id=? AND ${SICHT}`, x.id)) fail(400, 'Diese Bewertung ist noch nicht sichtbar.');
  c.db.run('UPDATE reviews SET reply=? WHERE id=?', str(c.b.text, 600, 'Antwort', 1), x.id); notify(c, x.author_id, `${(!istPrivat(c.user) && c.user.company) || c.user.name} hat auf deine Bewertung geantwortet`, 'profil-' + c.user.id);
});
import './profil.js';


/* ---------- Direktnachrichten ---------- */
const myThread = (c) => { const t = c.db.get('SELECT * FROM threads WHERE id=?', c.p.id); return t && (t.a_id === c.user.id || t.b_id === c.user.id) ? t : fail(404, 'Diese Unterhaltung gibt es nicht.'); };
const threadView = (c, t) => {
  const a = t.a_id === c.user.id, last = c.db.get('SELECT * FROM messages WHERE thread_id=? ORDER BY id DESC LIMIT 1', t.id);
  const l = t.listing_id && c.db.get('SELECT id,brand,model,ref,price,status,(SELECT url FROM images WHERE listing_id=listings.id ORDER BY pos LIMIT 1) image,city,country FROM listings WHERE id=?', t.listing_id);
  return { id: t.id, other: pub(c.db.get(`SELECT ${USER} FROM users u WHERE u.id=?`, a ? t.b_id : t.a_id)), listing: l || null, last, unread: !!last && last.user_id !== c.user.id && last.id > (a ? t.read_a : t.read_b), updated: t.updated };
};
r('GET', '/threads', A, (c) => ({ list: c.db.all('SELECT t.* FROM threads t WHERE (a_id=? OR b_id=?) AND EXISTS(SELECT 1 FROM messages WHERE thread_id=t.id) ORDER BY updated DESC LIMIT 100', c.user.id, c.user.id).map((t) => threadView(c, t)) }));
r('POST', '/threads', A, (c) => {
  const l = c.b.listing ? visible(c, Number(c.b.listing)) : null, to = l && l.seller_id !== c.user.id ? l.seller_id : Number(c.b.user);
  if (!to || to === c.user.id || !c.db.get('SELECT 1 FROM users WHERE id=? AND deleted=0', to)) fail(400, 'Diese Person ist nicht erreichbar.');
  return { id: thread(c, to, l?.id) };
});
r('GET', '/threads/:id', A, (c) => {
  const t = myThread(c), list = c.db.all('SELECT * FROM (SELECT * FROM messages WHERE thread_id=? AND id>? ORDER BY id DESC LIMIT 200) ORDER BY id', t.id, Number(c.q.after) || 0);
  if (list.length) c.db.run(`UPDATE threads SET ${t.a_id === c.user.id ? 'read_a' : 'read_b'}=? WHERE id=?`, list.at(-1).id, t.id);
  return { ...threadView(c, t), list };
});
r('POST', '/threads/:id', A, (c) => {
  const t = myThread(c), text = str(c.b.text, 4000, 'Nachricht'), img = image(c, c.b.image);
  if (!text && !img) fail(400, 'Schreib zuerst eine Nachricht.');
  return { id: say(c, t.id, text, img) };
});

/* ---------- Clubs und Gruppen ---------- */
const COUNT = "(SELECT COUNT(*) FROM members m WHERE m.group_id=g.id AND m.status='active') n";
const groupView = (c, g) => {
  const m = c.user && c.db.get('SELECT * FROM members WHERE group_id=? AND user_id=?', g.id, c.user.id);
  const last = c.db.get('SELECT MAX(id) i FROM chat WHERE group_id=?', g.id).i || 0;
  return { ...g, role: m?.status === 'active' ? m.role : null, status: m?.status || null, unread: m?.status === 'active' && last > m.last_read };
};
r('GET', '/groups', A, (c) => {
  const all = c.db.all(`SELECT g.*, ${COUNT} FROM groups g ORDER BY n DESC, g.id`).map((g) => groupView(c, g));
  return { mine: all.filter((g) => g.role || g.status === 'pending'), open: all.filter((g) => !g.status && g.access !== 'invite' && g.kind === 'club'),
    trade: c.user.dealer === 'verified' ? all.filter((g) => !g.status && g.access !== 'invite' && g.kind === 'trade') : [] };
});
const groupData = (c) => ({ name: str(c.b.name, 60, 'Name', 1), descr: str(c.b.descr, 400, 'Beschreibung'), rules: str(c.b.rules, 3000, 'Regeln'), access: one(c.b.access, ['open', 'request', 'invite'], 'Zugang'),
  color: one(c.b.color || 'bordeaux', CLUBFARBEN.map((x) => x[0]), 'Farbe'), cover: String(c.b.cover || '').startsWith('motiv:') ? 'motiv:' + one(String(c.b.cover).slice(6), CLUBMOTIVE.map((x) => x[0]), 'Titelbild') : image(c, c.b.cover), cover_y: int(c.b.cover_y ?? 50, 0, 100, 'Ausschnitt') ?? 50,
  emblem: one(String(c.b.emblem || ''), WAPPEN.map((x) => x[0]), 'Wappen'), font: one(c.b.font || 'modern', ['modern', 'klassisch'], 'Schrift'), member_invites: flag(c.b.member_invites), film: one(c.b.film || 'abend', ['abend', 'morgen', 'nacht', 'aus'], 'Film') });
r('POST', '/groups', A, (c) => {
  const kind = one(c.b.kind || 'club', ['club', 'trade'], 'Art'), d = groupData(c);
  if (kind === 'trade' && c.user.dealer !== 'verified') fail(403, 'Händlergruppen können nur geprüfte Händler gründen.');
  const id = c.db.run(`INSERT INTO groups(kind,created,${Object.keys(d)}) VALUES(?,?,${Object.keys(d).map(() => '?')})`, kind, c.now, ...Object.values(d)).id;
  c.db.run("INSERT INTO members(group_id,user_id,role,joined) VALUES(?,?,'owner',?)", id, c.user.id, c.now);
  return { id };
});
r('GET', '/groups/:id', A, (c) => {
  const g = c.db.get(`SELECT g.*, ${COUNT} FROM groups g WHERE g.id=?`, c.p.id), v = g && groupView(c, g);
  // Clubs nur auf Einladung verraten Fremden nicht einmal, dass es sie gibt.
  if (!g || v.status === 'banned' || (g.access === 'invite' && !v.status) || (g.kind === 'trade' && c.user.dealer !== 'verified' && !v.status)) fail(404, 'Diese Gruppe gibt es nicht oder du brauchst eine Einladung.');
  return { ...v, pending: isMod(v) ? c.db.get("SELECT COUNT(*) n FROM members WHERE group_id=? AND status='pending' AND invited=0", g.id).n : 0 };
});
const mod = (c) => { const m = needMember(c, c.p.id); return isMod(m) ? m : fail(403, 'Das dürfen nur Gründer und Moderatoren.'); };
r('PUT', '/groups/:id', A, (c) => { mod(c); const d = groupData(c); c.db.run(`UPDATE groups SET ${Object.keys(d).map((k) => k + '=?')} WHERE id=?`, ...Object.values(d), c.p.id); });
r('DELETE', '/groups/:id', A, (c) => {
  if (needMember(c, c.p.id).role !== 'owner') fail(403, 'Nur der Gründer kann die Gruppe auflösen.');
  c.db.tx(() => {
    c.db.run("UPDATE listings SET status='withdrawn' WHERE group_id=? AND status='active'", c.p.id);
    const open = c.db.get("SELECT 1 FROM groups WHERE id=? AND access='open'", c.p.id); for (const x of c.db.all('SELECT id FROM questions WHERE group_id=?', c.p.id)) if (open) c.db.run('UPDATE questions SET group_id=NULL WHERE id=?', x.id); else dropQuestion(c, x.id);
    c.db.run('DELETE FROM comments WHERE post_id IN(SELECT id FROM posts WHERE group_id=?)', c.p.id); c.db.run('DELETE FROM likes WHERE post_id IN(SELECT id FROM posts WHERE group_id=?)', c.p.id);
    c.db.run('DELETE FROM reacts WHERE msg_id IN(SELECT id FROM chat WHERE group_id=?)', c.p.id); c.db.run('DELETE FROM poll_votes WHERE msg_id IN(SELECT id FROM chat WHERE group_id=?)', c.p.id); c.db.run('DELETE FROM rsvp WHERE event_id IN(SELECT id FROM events WHERE group_id=?)', c.p.id);
    for (const t of ['posts', 'chat', 'games', 'invites', 'trade_groups', 'members', 'events']) c.db.run(`DELETE FROM ${t} WHERE group_id=?`, c.p.id);
    c.db.run('DELETE FROM groups WHERE id=?', c.p.id);
  });
});
r('POST', '/groups/:id/join', A, (c) => {
  const g = c.db.get('SELECT * FROM groups WHERE id=?', c.p.id);
  if (!g || g.access === 'invite') fail(404, 'Für diesen Club brauchst du eine Einladung.');
  if (g.kind === 'trade' && c.user.dealer !== 'verified') fail(403, 'Diese Gruppe ist nur für geprüfte Händler.');
  if (c.db.get('SELECT 1 FROM members WHERE group_id=? AND user_id=?', g.id, c.user.id)) fail(400, 'Du bist schon dabei oder deine Anfrage läuft.');
  const status = g.access === 'open' ? 'active' : 'pending';
  c.db.run('INSERT INTO members(group_id,user_id,status,joined) VALUES(?,?,?,?)', g.id, c.user.id, status, c.now);
  if (status === 'pending') for (const m of c.db.all("SELECT user_id FROM members WHERE group_id=? AND role IN('owner','mod')", g.id)) notify(c, m.user_id, `${c.user.name} möchte in „${g.name}“`, 'club-' + g.id + '-mitglieder', 1);
  return { status };
});
function handOver(c, gid, uid) {
  const n = c.db.get("SELECT user_id FROM members WHERE group_id=? AND user_id<>? AND status='active' ORDER BY (role='mod') DESC, joined LIMIT 1", gid, uid);
  if (n) c.db.run("UPDATE members SET role='owner' WHERE group_id=? AND user_id=?", gid, n.user_id);
}
r('POST', '/groups/:id/leave', A, (c) => {
  const m = c.db.get("SELECT * FROM members WHERE group_id=? AND user_id=? AND status<>'banned'", c.p.id, c.user.id) || fail(404, 'Du bist kein Mitglied.');
  if (m.role === 'owner') {
    if (!c.db.get("SELECT 1 FROM members WHERE group_id=? AND user_id<>? AND status='active'", c.p.id, c.user.id)) fail(400, 'Du bist allein im Club. Löse ihn in den Einstellungen auf.');
    handOver(c, c.p.id, c.user.id);
  }
  c.db.run('DELETE FROM members WHERE group_id=? AND user_id=?', c.p.id, c.user.id);
});
r('GET', '/groups/:id/members', A, (c) => {
  const m = needMember(c, c.p.id);
  return { list: c.db.all(`SELECT m.role,m.status,m.invited,m.joined, ${USER} FROM members m JOIN users u ON u.id=m.user_id WHERE m.group_id=? ${isMod(m) ? "AND m.status<>'banned'" : "AND m.status='active'"} ORDER BY m.status='active', m.role='member', m.joined`, c.p.id)
    .map((x) => ({ role: x.role, status: x.status, invited: x.invited, joined: x.joined, ...pub(x) })) };
});
r('POST', '/groups/:id/members/:uid', A, (c) => {
  const m = mod(c), t = c.db.get('SELECT * FROM members WHERE group_id=? AND user_id=?', c.p.id, c.p.uid) || fail(404, 'Kein Mitglied.'), g = c.db.get('SELECT * FROM groups WHERE id=?', c.p.id), act = c.b.action;
  if (t.role === 'owner' || (t.role === 'mod' && m.role !== 'owner')) fail(403, 'Dazu fehlen dir die Rechte.');
  const set = (s) => c.db.run(`UPDATE members SET ${s} WHERE group_id=? AND user_id=?`, c.p.id, c.p.uid);
  if (act === 'accept' && t.status === 'pending' && !t.invited) { set("status='active'"); notify(c, c.p.uid, `Willkommen in „${g.name}“`, 'club-' + g.id, 1); }
  else if (act === 'decline' && t.status === 'pending') c.db.run('DELETE FROM members WHERE group_id=? AND user_id=?', c.p.id, c.p.uid);
  else if (act === 'ban') set("status='banned', role='member'");
  else if ((act === 'mod' || act === 'member') && m.role === 'owner' && t.status === 'active') set(`role='${act}'`);
  else fail(400, 'Diese Aktion geht hier nicht.');
});

// Einladungen
const mayInvite = (c, gid) => { const m = needMember(c, gid); return isMod(m) || c.db.get('SELECT member_invites x FROM groups WHERE id=?', gid).x ? m : fail(403, 'In diesem Club laden nur Gründer und Moderatoren ein.'); };
const inviteRow = (c, i) => ({ ...i, by: c.db.get('SELECT name FROM users WHERE id=?', i.created_by)?.name, dead: !!(i.revoked || (i.expires && i.expires < c.now) || (i.max_uses && i.uses >= i.max_uses)), url: `${c.env.baseUrl}/i/${i.code}` });
r('GET', '/invites', A, (c) => {
  const g = Number(c.q.group) || null; const m = g ? mayInvite(c, g) : null;
  return { list: c.db.all(`SELECT * FROM invites WHERE test=0 AND group_id IS ? ${isMod(m) ? '' : 'AND created_by=' + c.user.id} ORDER BY created DESC LIMIT 50`, g).map((i) => inviteRow(c, i)) };
});
r('POST', '/invites', A, (c) => {
  const g = c.b.group ? int(c.b.group, 1, 1e12, 'Gruppe') : null; if (g) mayInvite(c, g);
  const code = c.env.token(9), days = int(c.b.days ?? 14, 1, 365, 'Gültigkeit'), max = int(c.b.max ?? 1, 1, 500, 'Anzahl');
  if (flag(c.b.full) && !c.user.admin) fail(403, 'Vollmitglieder lädt nur die Verwaltung ein.');
  if (!g && !c.user.admin && max > 10) fail(400, 'Du kannst höchstens 10 Personen pro Link einladen.');
  c.db.run('INSERT INTO invites(code,group_id,created_by,note,max_uses,expires,created,full) VALUES(?,?,?,?,?,?,?,?)', code, g, c.user.id, str(c.b.note, 60, 'Notiz'), max, c.now + days * DAY, c.now, flag(c.b.full));
  return inviteRow(c, c.db.get('SELECT * FROM invites WHERE code=?', code));
});
r('DELETE', '/invites/:code', A, (c) => {
  const i = c.db.get('SELECT * FROM invites WHERE code=?', c.p.code) || fail(404, 'Einladung nicht gefunden.');
  if (i.created_by !== c.user.id && !(i.group_id && isMod(isMember(c, i.group_id)))) fail(403, 'Diese Einladung gehört dir nicht.');
  if (i.test) testWeg(c, i.code); else c.db.run('UPDATE invites SET revoked=1 WHERE code=?', i.code);
});
r('POST', '/invite/:code', A, (c) => c.db.tx(() => {
  const i = inviteOf(c, c.p.code) || fail(404, 'Diese Einladung ist abgelaufen oder aufgebraucht.');
  if (!i.group_id) return { group: null };
  if (isMember(c, i.group_id)) return { group: i.group_id };
  vollmitglied(c, i, c.user.id); const group = redeem(c, i, c.user.id);
  c.db.run('UPDATE invites SET uses=uses+1 WHERE code=?', i.code);
  return { group };
}));

// Beiträge, Kommentare, Chat. In offenen Gruppen dürfen alle Angemeldeten mitlesen.
const canRead = (c, gid) => {
  const g = c.db.get('SELECT * FROM groups WHERE id=?', gid); const m = g && isMember(c, gid);
  if (!m && c.db.get("SELECT 1 FROM members WHERE group_id=? AND user_id=? AND status='banned'", gid, c.user.id)) fail(404, 'Diese Gruppe gibt es nicht.');
  return m || (g && g.access === 'open' && g.kind === 'club') || fail(404, 'Beiträge sehen nur Mitglieder.');
};
r('GET', '/groups/:id/posts', A, (c) => {
  canRead(c, c.p.id);
  return { list: c.db.all(`SELECT p.*, ${USER}, (SELECT COUNT(*) FROM likes WHERE post_id=p.id) likes, EXISTS(SELECT 1 FROM likes WHERE post_id=p.id AND user_id=?) liked
    FROM posts p JOIN users u ON u.id=p.user_id WHERE p.group_id=? ORDER BY p.pinned DESC, p.id DESC LIMIT 60`, c.user.id, c.p.id)
    .map((p) => ({ ...slim(p), author: pub(p), comments: c.db.all(`SELECT k.*, ${USER} FROM comments k JOIN users u ON u.id=k.user_id WHERE k.post_id=? ORDER BY k.id`, p.id).map((k) => ({ ...slim(k), author: pub(k) })) })) };
});
r('POST', '/groups/:id/posts', A, (c) => {
  needMember(c, c.p.id); const text = str(c.b.text, 5000, 'Text'), img = image(c, c.b.image); if (!text && !img) fail(400, 'Schreib zuerst etwas.');
  return c.db.run('INSERT INTO posts(group_id,user_id,text,image,created) VALUES(?,?,?,?,?)', c.p.id, c.user.id, text, img, c.now);
});
const post = (c) => c.db.get('SELECT * FROM posts WHERE id=?', c.p.id) || fail(404, 'Beitrag nicht gefunden.');
const darf = (c, p) => p.group_id == null || needMember(c, p.group_id); // Beiträge ohne Club sind für alle Mitglieder
r('GET', '/posts/:id', A, (c) => { const p = post(c); if (p.group_id != null) canRead(c, p.group_id); return beitragVoll({ ...c, q: { alle: 1 } }, c.db.get(`SELECT p.*, ${USER} FROM posts p JOIN users u ON u.id=p.user_id WHERE p.id=?`, p.id)); });
r('POST', '/posts/:id/like', A, (c) => {
  const p = post(c); darf(c, p);
  if (!c.db.run('DELETE FROM likes WHERE post_id=? AND user_id=?', p.id, c.user.id).changes) { c.db.run('INSERT INTO likes VALUES(?,?)', p.id, c.user.id);
    const t = `${c.user.name} gefällt dein Beitrag`; if (p.user_id !== c.user.id && !c.db.get('SELECT 1 FROM notifications WHERE user_id=? AND text=? AND link=?', p.user_id, t, 'beitrag-' + p.id)) notify(c, p.user_id, t, 'beitrag-' + p.id); }
  return { liked: !!c.db.get('SELECT 1 FROM likes WHERE post_id=? AND user_id=?', p.id, c.user.id), likes: c.db.get('SELECT COUNT(*) n FROM likes WHERE post_id=?', p.id).n };
});
r('POST', '/posts/:id/comments', A, (c) => {
  const p = post(c); darf(c, p);
  const { id } = c.db.run('INSERT INTO comments(post_id,user_id,text,created) VALUES(?,?,?,?)', p.id, c.user.id, str(c.b.text, 2000, 'Kommentar', 1), c.now);
  notify(c, p.user_id, `${c.user.name} hat deinen Beitrag kommentiert`, 'beitrag-' + p.id); return { id };
});
r('DELETE', '/comments/:id', A, (c) => {
  const k = c.db.get('SELECT k.id,k.user_id,p.user_id von,p.group_id FROM comments k JOIN posts p ON p.id=k.post_id WHERE k.id=?', c.p.id) || fail(404, 'Diesen Kommentar gibt es nicht mehr.');
  if (![k.user_id, k.von].includes(c.user.id) && !c.user.admin && (k.group_id == null || !isMod(needMember(c, k.group_id)))) fail(403, 'Das ist nicht dein Kommentar.'); c.db.run('DELETE FROM comments WHERE id=?', k.id);
});
r('POST', '/posts/:id/pin', A, (c) => { const p = post(c); if (p.group_id == null || !isMod(needMember(c, p.group_id))) fail(403, 'Nur für Moderatoren.'); c.db.run('UPDATE posts SET pinned=1-pinned WHERE id=?', p.id); });
r('DELETE', '/posts/:id', A, (c) => {
  const p = post(c); if (p.user_id !== c.user.id && !c.user.admin && (p.group_id == null || !isMod(needMember(c, p.group_id)))) fail(403, 'Das ist nicht dein Beitrag.');
  c.db.run('DELETE FROM comments WHERE post_id=?', p.id); c.db.run('DELETE FROM likes WHERE post_id=?', p.id); c.db.run('DELETE FROM posts WHERE id=?', p.id);
});

/* ---------- Händlerbörse ---------- */
const expire = (c) => c.db.run("UPDATE trades SET status='expired' WHERE status='open' AND expires<?", c.now);
const IN_MY_GROUPS = "EXISTS(SELECT 1 FROM trade_groups tg JOIN members m ON m.group_id=tg.group_id WHERE tg.trade_id=t.id AND m.user_id=? AND m.status='active')";
const satz = (c) => c.user.vat_rate ?? 19;
const setzt = (l) => ({ year: l.year, condition: l.condition, box: l.box, papers: l.papers });
// Eigene Uhren aus dem Lager, die zu einem Gesuch passen. Beste zuerst.
const lager = (c, uid) => c.db.all("SELECT l.*, (SELECT url FROM images WHERE listing_id=l.id ORDER BY pos LIMIT 1) image FROM listings l WHERE l.seller_id=? AND l.cat='uhr' AND l.status IN('active','draft')", uid);
const ausLager = (t, stock) => stock.filter((l) => l.brand === t.brand).map((l) => ({ l, f: passt({ ...t, price: null }, l) })).filter((x) => x.f).sort((a, b) => a.f.aber.length - b.f.aber.length || a.l.price - b.l.price).slice(0, 4)
  .map(({ l, f }) => ({ id: l.id, title: listingTitle(l), price: l.price, image: l.image, draft: l.status === 'draft', ...setzt(l), aber: f.aber }));
// Was gerade zu haben ist: Angebote aus den eigenen Gruppen und Inserate vom Marktplatz
const zuHaben = (c, t) => [
  ...c.db.all(`SELECT t.* FROM trades t WHERE t.type='sell' AND t.status='open' AND t.expires>? AND t.brand=? AND t.user_id<>? AND ${IN_MY_GROUPS}`, c.now, t.brand, c.user.id, c.user.id).map((x) => ({ x, link: 'deal-' + x.id, id: x.id })),
  ...c.db.all("SELECT l.* FROM listings l JOIN users u ON u.id=l.seller_id WHERE l.status='active' AND l.group_id IS NULL AND l.cat='uhr' AND l.brand=? AND l.seller_id<>? AND u.suspended=0 LIMIT 400", t.brand, c.user.id).map((x) => ({ x, link: 'angebot-' + x.id, id: x.id })),
].map((k) => ({ ...k, f: passt(t, k.x) })).filter((k) => k.f).sort((a, b) => a.f.aber.length - b.f.aber.length || a.x.price - b.x.price).slice(0, 6)
  .map(({ x, link, id, f }) => ({ id, link, title: [x.brand, x.model, x.ref].filter(Boolean).join(' '), price: x.price, ...setzt(x), aber: f.aber, rest: t.client_price ? bleibt(t.client_price, x.price, satz(c)) : null }));
const tradeView = (c, t) => {
  const mine = t.user_id === c.user.id, party = mine || t.taken_by === c.user.id;
  const o = party && c.db.get("SELECT id FROM orders WHERE trade_id=? AND status<>'cancelled' ORDER BY id DESC", t.id);
  // Kunde und Kundenpreis sieht nur, wer das Gesuch eingestellt hat
  const { client, client_price, ...rest } = slim(t);
  return { ...rest, ...(mine && { client, client_price }), taken_by: party ? t.taken_by : null, author: pub(t), mine, order: o?.id || null,
    groups: c.db.all("SELECT g.id,g.name FROM trade_groups tg JOIN groups g ON g.id=tg.group_id JOIN members m ON m.group_id=g.id AND m.user_id=? AND m.status='active' WHERE tg.trade_id=?", c.user.id, t.id),
    bids: c.db.all(`SELECT b.*, ${USER} FROM bids b JOIN users u ON u.id=b.user_id WHERE b.trade_id=? ${mine ? '' : 'AND b.user_id=' + c.user.id} AND b.status<>'withdrawn' ORDER BY b.id DESC`, t.id).map((b) => ({ ...slim(b), bidder: pub(b),
      ...(mine && t.type === 'buy' && { aber: passt(t, { ...b, brand: t.brand, model: t.model, ref: t.ref, price: Math.min(b.amount, t.price || b.amount) })?.aber || [], ueber: t.price && b.amount > t.price ? b.amount - t.price : 0, rest: client_price ? bleibt(client_price, b.amount, satz(c)) : null }) })) };
};
r('GET', '/trades', D, (c) => {
  expire(c); const w = [], a = [];
  if (c.q.mine) { w.push('(t.user_id=? OR t.taken_by=? OR EXISTS(SELECT 1 FROM bids WHERE trade_id=t.id AND user_id=?))'); a.push(c.user.id, c.user.id, c.user.id); } else {
    w.push(IN_MY_GROUPS); a.push(c.user.id); w.push(c.q.all ? "t.status<>'closed'" : "t.status IN('open','reserved')"); w.push('t.created>?'); a.push(c.now - 30 * DAY);
  }
  if (c.q.group) { w.push('EXISTS(SELECT 1 FROM trade_groups WHERE trade_id=t.id AND group_id=?)'); a.push(Number(c.q.group)); }
  if (c.q.type === 'sell' || c.q.type === 'buy') { w.push('t.type=?'); a.push(c.q.type); }
  if (c.q.q) { const o = deuten(c.q.q); for (const x of sucheSql(o, "t.brand||' '||t.model||' '||t.ref||' '||t.nref||' '||t.note", 't')) { w.push(x.s); a.push(...x.a); } for (const [k, f] of [['pmin', 't.price>=?'], ['pmax', 't.price<=?'], ['ymin', 't.year>=?'], ['ymax', 't.year<=?']]) if (o[k]) { w.push(f); a.push(o[k]); } if (o.set) w.push('t.box=1 AND t.papers=1'); }
  return { now: c.now, list: c.db.all(`SELECT t.*, ${USER} FROM trades t JOIN users u ON u.id=t.user_id WHERE ${w.join(' AND ')} ORDER BY t.status<>'open', t.id DESC LIMIT 150`, ...a).map((t) => tradeView(c, t)).map(beruehrt(c)).filter((t) => c.q.passt !== '1' || t.hab || t.fuer) };
});
// Berührt mich dieser Eintrag? Gesuche, die ich aus dem Lager bedienen kann, und Angebote, die zu meinen Gesuchen passen
function beruehrt(c) {
  const stock = lager(c, c.user.id), wunsch = c.db.all("SELECT * FROM trades WHERE user_id=? AND type='buy' AND status='open' AND expires>?", c.user.id, c.now);
  return (t) => { if (t.mine || t.status !== 'open') return t; if (t.type === 'buy') { const h = ausLager(t, stock); return h.length ? { ...t, hab: h.length } : t; }
    const w = wunsch.find((x) => x.brand === t.brand && passt(x, t)); return w ? { ...t, fuer: w.id, rest: w.client_price ? bleibt(w.client_price, t.price, satz(c)) : null } : t; };
}
r('POST', '/trades/parse', D, (c) => ({ list: parseOffers(c.b.text).map((o) => ({ ...o, market: o.ref ? market(c, { nref: normRef(o.ref) }) : null })) }));
r('POST', '/trades', D, (c) => {
  const items = (Array.isArray(c.b.items) ? c.b.items : []).slice(0, 50); if (!items.length) fail(400, 'Es ist kein Angebot dabei.');
  const groups = [...new Set((Array.isArray(c.b.groups) ? c.b.groups : []).map(Number))];
  if (!groups.length) fail(400, 'Wähle mindestens eine Gruppe.');
  for (const g of groups) if (!isMember(c, g) || c.db.get('SELECT kind FROM groups WHERE id=?', g)?.kind !== 'trade') fail(403, 'Du bist in einer der Gruppen kein Mitglied.');
  const hours = int(c.b.hours ?? 24, 1, 720, 'Laufzeit');
  return c.db.tx(() => {
    const ids = [], matches = []; let erneuert = 0; const ich = c.user.company || c.user.name;
    for (const i of items) {
      const type = one(i.type, ['sell', 'buy'], 'Art'), buy = type === 'buy', ref = str(i.ref, 40, 'Referenz'), n = normRef(ref), brand = str(i.brand, 40, 'Marke', 1), model = str(i.model, 80, 'Modell');
      const w = { type, brand, model, ref, nref: n, year: int(i.year, 1850, 2100, 'Jahr'), year_max: buy ? int(i.year_max, 1850, 2100, 'Jahr') : null, condition: i.condition ? one(i.condition, CONDITIONS, 'Zustand') : '', box: flag(i.box), papers: flag(i.papers),
        price: int(i.price, 1, 1e8, 'Preis', type === 'sell'), note: str(i.note, 600, 'Notiz'), image: image(c, i.image), dial: str(i.dial, 20, 'Zifferblatt'), firm: buy && i.firm ? one(i.firm, ['fest', 'frage'], 'Dringlichkeit') : '', client: buy ? str(i.client, 80, 'Kunde') : '', client_price: buy ? int(i.client_price, 1, 1e8, 'Kundenpreis') : null };
      if (buy && !n && !model) fail(400, 'Schreib beim Gesuch die Referenz oder das Modell dazu.');
      if (w.year && w.year_max && w.year > w.year_max) fail(400, 'Beim Baujahr ist „ab“ später als „bis“.');
      // Dieselbe Uhr noch einmal eingestellt: Eintrag auffrischen statt doppelt zeigen
      const alt = n && c.db.get("SELECT id FROM trades WHERE user_id=? AND type=? AND nref=? AND year IS ? AND dial=? AND client=? AND image=? AND status='open' AND expires>?", c.user.id, type, n, w.year, w.dial, w.client, w.image, c.now);
      const f = { ...w, expires: c.now + hours * 36e5, created: c.now }, k = Object.keys(f); let id;
      if (alt && buy) { id = alt.id; erneuert++; c.db.run(`UPDATE trades SET ${k.map((x) => x + '=?').join(',')} WHERE id=?`, ...Object.values(f), id); c.db.run('DELETE FROM trade_groups WHERE trade_id=?', id); }
      else id = c.db.run(`INSERT INTO trades(user_id,${k.join(',')}) VALUES(?,${k.map(() => '?').join(',')})`, c.user.id, ...Object.values(f)).id;
      for (const g of groups) c.db.run('INSERT INTO trade_groups VALUES(?,?)', id, g);
      ids.push(id); const wer = new Set([c.user.id]), melde = (uid, text, link) => { if (wer.has(uid)) return; wer.add(uid); if (!alt) notify(c, uid, text, link); };
      if (buy) {
        for (const h of zuHaben(c, w)) matches.push({ ...h, fuer: id });
        for (const h of c.db.all(`SELECT DISTINCT t.* FROM trades t JOIN trade_groups tg ON tg.trade_id=t.id WHERE t.type='sell' AND t.brand=? AND t.status='open' AND t.expires>? AND tg.group_id IN(${groups.map(() => '?')})`, brand, c.now, ...groups)) if (passt(w, h)) melde(h.user_id, `${ich} sucht deine ${brand} ${h.ref || h.model}`, 'deal-' + id);
        // Kollegen mit der Uhr im Lager bekommen still Bescheid. Wer sucht, erfährt davon nichts.
        for (const u of c.db.all(`SELECT DISTINCT l.seller_id FROM listings l JOIN members m ON m.user_id=l.seller_id AND m.status='active' WHERE l.brand=? AND l.cat='uhr' AND l.status IN('active','draft') AND m.group_id IN(${groups.map(() => '?')})`, brand, ...groups)) { if (wer.has(u.seller_id)) continue; const h = ausLager(w, lager(c, u.seller_id))[0]; if (h) melde(u.seller_id, `${ich} sucht eine Uhr aus deinem Lager: ${h.title}`, 'deal-' + id); }
      } else for (const h of c.db.all(`SELECT DISTINCT t.* FROM trades t JOIN trade_groups tg ON tg.trade_id=t.id WHERE t.type='buy' AND t.brand=? AND t.status='open' AND t.expires>? AND t.user_id<>? AND tg.group_id IN(${groups.map(() => '?')})`, brand, c.now, c.user.id, ...groups)) {
        if (!passt(h, w)) continue; matches.push({ id: h.id, link: 'deal-' + h.id, title: `${brand} ${model} ${ref}`.trim(), price: h.price, gesuch: 1 });
        melde(h.user_id, `Passt zu deinem Gesuch: ${brand} ${ref || model} für ${euro(w.price)}`, 'deal-' + id);
      }
    }
    // Eine Sammelmitteilung pro Mitglied statt einer pro Uhr
    const text = items.length > 1 ? `${c.user.company || c.user.name}: ${items.length} neue Einträge in der Börse` : `${items[0].type === 'buy' ? 'Gesucht' : 'Neu'}: ${items[0].brand} ${items[0].ref || items[0].model || ''}${items[0].price ? ', ' + euro(items[0].price) : ''}`;
    for (const m of c.db.all(`SELECT DISTINCT user_id FROM members WHERE status='active' AND user_id<>? AND group_id IN(${groups.map(() => '?')})`, c.user.id, ...groups)) c.env.push?.(m.user_id, { text, link: items.length > 1 ? 'boerse' : 'deal-' + ids[0] });
    return { ids, matches, erneuert };
  });
});
const myTrade = (c) => {
  expire(c); const t = c.db.get(`SELECT t.*, ${USER} FROM trades t JOIN users u ON u.id=t.user_id WHERE t.id=? AND (t.user_id=? OR t.taken_by=? OR ${IN_MY_GROUPS})`, c.p.id, c.user.id, c.user.id, c.user.id);
  return t || fail(404, 'Diesen Eintrag gibt es nicht.');
};
r('GET', '/trades/:id', D, (c) => { const t = myTrade(c); const v = beruehrt(c)(tradeView(c, t)), buy = t.type === 'buy' && t.status === 'open'; return { ...v, now: c.now, market: market(c, { nref: t.nref }), lager: buy && !v.mine ? ausLager(t, lager(c, c.user.id)) : [], treffer: buy && v.mine ? zuHaben(c, t) : [] }; });
const tradeTitle = (t) => [t.brand, t.model, t.ref].filter(Boolean).join(' ');
const takeTrade = (c, t, uid) => { if (!c.db.run("UPDATE trades SET status='reserved', taken_by=? WHERE id=? AND status='open' AND expires>?", uid, t.id, c.now).changes) fail(409, 'Zu spät: Die Uhr ist schon vergeben oder das Angebot abgelaufen.'); };
r('POST', '/trades/:id/take', D, (c) => c.db.tx(() => {
  const t = myTrade(c); if (t.user_id === c.user.id) fail(400, 'Das ist dein eigener Eintrag.'); if (t.type !== 'sell') fail(400, 'Auf ein Gesuch antwortest du mit einem Angebot.');
  if (int(c.b.price, 1, 1e8, 'Preis', 1) !== t.price) fail(409, 'Der Preis hat sich geändert. Lade die Seite neu.');
  takeTrade(c, t, c.user.id);
  c.db.run("UPDATE bids SET status='declined' WHERE trade_id=? AND status='open'", t.id);
  return { order: order(c, { trade: t.id, title: tradeTitle(t), buyer: c.user.id, seller: t.user_id, amount: t.price }) };
}));
r('POST', '/trades/:id/bids', D, (c) => {
  const t = myTrade(c); if (t.user_id === c.user.id) fail(400, 'Das ist dein eigener Eintrag.'); if (t.status !== 'open') fail(409, 'Dieser Eintrag ist nicht mehr offen.');
  const amount = int(c.b.amount, 1, 1e8, 'Betrag', 1);
  c.db.run("UPDATE bids SET status='withdrawn' WHERE trade_id=? AND user_id=? AND status='open'", t.id, c.user.id);
  const buy = t.type === 'buy', l = buy && c.b.listing ? lager(c, c.user.id).find((x) => x.id === Number(c.b.listing)) || fail(404, 'Diese Uhr gehört dir nicht.') : null;
  const u = !buy ? {} : l ? { ...setzt(l), image: l.image || '', listing_id: l.id } : { year: int(c.b.year, 1850, 2100, 'Jahr'), condition: c.b.condition ? one(c.b.condition, CONDITIONS, 'Zustand') : '', box: flag(c.b.box), papers: flag(c.b.papers), image: image(c, c.b.image) };
  c.db.run('INSERT INTO bids(trade_id,user_id,amount,note,created,year,condition,box,papers,image,listing_id) VALUES(?,?,?,?,?,?,?,?,?,?,?)', t.id, c.user.id, amount, str(c.b.note, 500, 'Notiz'), c.now, u.year ?? null, u.condition || '', u.box ?? null, u.papers ?? null, u.image || '', u.listing_id ?? null);
  notify(c, t.user_id, `${c.user.company || c.user.name} bietet ${t.type === 'buy' ? 'dir eine an für ' : ''}${euro(amount)}: ${tradeTitle(t)}`, 'deal-' + t.id, 1);
});
r('POST', '/bids/:id', D, (c) => c.db.tx(() => {
  expire(c); const b = c.db.get('SELECT * FROM bids WHERE id=?', c.p.id), t = b && c.db.get('SELECT * FROM trades WHERE id=?', b.trade_id);
  if (!b || (t.user_id !== c.user.id && b.user_id !== c.user.id)) fail(404, 'Dieses Gebot gibt es nicht.');
  if (b.status !== 'open') fail(409, 'Dieses Gebot ist schon erledigt.');
  if (c.b.action === 'withdraw' && b.user_id === c.user.id) return void c.db.run("UPDATE bids SET status='withdrawn' WHERE id=?", b.id);
  if (t.user_id !== c.user.id) fail(403, 'Darüber entscheidet der Anbieter.');
  if (c.b.action === 'decline') { c.db.run("UPDATE bids SET status='declined' WHERE id=?", b.id); return void notify(c, b.user_id, `Gebot abgelehnt: ${tradeTitle(t)}`, 'deal-' + t.id); }
  if (c.b.action !== 'accept') fail(400, 'Unbekannte Aktion.');
  takeTrade(c, t, b.user_id);
  c.db.run("UPDATE bids SET status=CASE WHEN id=? THEN 'accepted' ELSE 'declined' END WHERE trade_id=? AND status='open'", b.id, t.id);
  const sell = t.type === 'sell';
  if (b.listing_id && !c.db.run("UPDATE listings SET status='reserved' WHERE id=? AND seller_id=? AND status IN('active','draft')", b.listing_id, b.user_id).changes) fail(409, 'Diese Uhr ist inzwischen vergeben.');
  return { order: order(c, { trade: t.id, listing: b.listing_id || undefined, title: tradeTitle(t), buyer: sell ? b.user_id : t.user_id, seller: sell ? t.user_id : b.user_id, amount: b.amount }) };
}));
r('PUT', '/trades/:id', D, (c) => {
  const t = myTrade(c); if (t.user_id !== c.user.id) fail(403, 'Das ist nicht dein Eintrag.');
  if (c.b.action === 'close') { if (t.status !== 'open' && t.status !== 'expired') fail(400, 'Dieser Eintrag läuft gerade.'); return void c.db.run("UPDATE trades SET status='closed' WHERE id=?", t.id); }
  if (!['open', 'expired'].includes(t.status)) fail(400, 'Dieser Eintrag lässt sich nicht mehr ändern.');
  c.db.run("UPDATE trades SET price=?, expires=?, status='open' WHERE id=?", int(c.b.price, 1, 1e8, 'Preis', t.type === 'sell'), c.now + int(c.b.hours ?? 24, 1, 720, 'Laufzeit') * 36e5, t.id);
});

/* ---------- Sammlung ---------- */
r('GET', '/collection', A, (c) => ({ list: c.db.all('SELECT * FROM collection WHERE user_id=? ORDER BY id DESC', c.user.id).map((x) => ({ ...x, market: market(c, { nref: x.nref }) })) }));
r('POST', '/collection', A, (c) => {
  const ref = str(c.b.ref, 40, 'Referenz');
  return c.db.run('INSERT INTO collection(user_id,brand,model,ref,nref,year,buy_price,note,created) VALUES(?,?,?,?,?,?,?,?,?)', c.user.id, one(c.b.brand, BRANDS, 'Marke'), str(c.b.model, 80, 'Modell', 1), ref, normRef(ref), int(c.b.year, 1850, 2100, 'Jahr'), int(c.b.buy_price, 0, 1e8, 'Kaufpreis'), str(c.b.note, 400, 'Notiz'), c.now);
});
r('DELETE', '/collection/:id', A, (c) => { c.db.run('DELETE FROM collection WHERE id=? AND user_id=?', c.p.id, c.user.id); });

/* ---------- Verwaltung ---------- */
const testStand = (c) => { const i = c.db.get('SELECT * FROM invites WHERE test=1 AND revoked=0 ORDER BY created DESC LIMIT 1');
  return i ? { code: i.code, url: `${c.env.baseUrl}/i/${i.code}`, wer: c.db.all('SELECT id,name,created,suspended FROM users WHERE via=? AND deleted=0 ORDER BY id DESC LIMIT 500', i.code) } : null; };
r('POST', '/admin/test', ADM, (c) => { if (testStand(c)) fail(409, 'Es gibt schon einen Testcode.');
  c.db.run("INSERT INTO invites(code,created_by,note,max_uses,expires,full,test,created) VALUES(?,?,'Testzugang',500,?,1,1,?)", 'test-' + c.env.token(6).replace(/[^\w]/g, '').toLowerCase(), c.user.id, Date.UTC(2099, 0, 1), c.now); return testStand(c); });
r('DELETE', '/admin/test', ADM, (c) => { const t = testStand(c) || fail(404, 'Es gibt gerade keinen Testcode.'); return { raus: testWeg(c, t.code) }; });
r('GET', '/admin', ADM, (c) => {
  const n = (s) => c.db.get(s).n;
  return { ...income(c), stats: { Mitglieder: n('SELECT COUNT(*) n FROM users WHERE deleted=0'), 'Geprüfte Händler': n("SELECT COUNT(*) n FROM users WHERE dealer='verified'"), 'Aktive Inserate': n("SELECT COUNT(*) n FROM listings WHERE status='active'"), 'Offene Börseneinträge': n("SELECT COUNT(*) n FROM trades WHERE status='open'"), 'Abgeschlossene Käufe': n("SELECT COUNT(*) n FROM orders WHERE status='received'"), Gruppen: n('SELECT COUNT(*) n FROM groups') },
    test: testStand(c), dealers: c.db.all("SELECT id,name,email,company,vat,city FROM users WHERE dealer='pending'"),
    reports: c.db.all("SELECT r.*, u.name FROM reports r JOIN users u ON u.id=r.user_id WHERE r.status='open' ORDER BY r.id DESC").map((x) => (x.kind === 'review' ? { ...x, zitat: c.db.get('SELECT text,stars,target_id wen FROM reviews WHERE id=?', x.target_id) || null } : x)),
    users: c.db.all("SELECT id,name,email,company,dealer,admin,suspended,created FROM users WHERE deleted=0 AND (name LIKE ?1 OR email LIKE ?1 OR company LIKE ?1) ORDER BY id DESC LIMIT 100", '%' + String(c.q.q || '') + '%') };
});
r('POST', '/admin/users/:id', ADM, (c) => {
  const u = c.db.get('SELECT * FROM users WHERE id=? AND deleted=0', c.p.id) || fail(404, 'Konto nicht gefunden.'), act = c.b.action;
  if (act === 'verify') {
    c.db.run("UPDATE users SET dealer='verified' WHERE id=?", u.id);
    c.db.run("UPDATE members SET status='active' WHERE user_id=? AND status='pending' AND invited=1", u.id);
    notify(c, u.id, 'Du bist jetzt geprüfter Händler. Die Börse ist freigeschaltet.', 'boerse', 1);
  } else if (act === 'reject') {
    c.db.tx(() => { c.db.run("UPDATE users SET dealer='rejected' WHERE id=?", u.id); c.db.run("UPDATE trades SET status='closed' WHERE user_id=? AND status='open'", u.id);
      c.db.run("UPDATE members SET status='pending', invited=1 WHERE user_id=? AND status='active' AND role='member' AND group_id IN(SELECT id FROM groups WHERE kind='trade')", u.id); });
    notify(c, u.id, 'Dein Händlerstatus wurde nicht bestätigt. Prüfe deine Angaben und beantrage ihn erneut.', 'konto', 1);
  } else if (act === 'suspend') { if (u.admin) fail(400, 'Administratoren kannst du nicht sperren.'); c.db.run('UPDATE users SET suspended=1 WHERE id=?', u.id); c.db.run("UPDATE listings SET status='withdrawn' WHERE seller_id=? AND status='active'", u.id); c.db.run("UPDATE trades SET status='closed' WHERE user_id=? AND status='open'", u.id); }
  else if (act === 'unsuspend') c.db.run('UPDATE users SET suspended=0 WHERE id=?', u.id);
  else fail(400, 'Unbekannte Aktion.');
});
r('POST', '/admin/reports/:id', ADM, (c) => {
  const x = c.db.get('SELECT * FROM reports WHERE id=?', c.p.id) || fail(404, 'Meldung nicht gefunden.');
  if (c.b.action === 'remove') {
    if (x.kind === 'listing') { const l = c.db.get('SELECT * FROM listings WHERE id=?', x.target_id); if (l) { if (l.status !== 'active') fail(400, 'Diese Uhr ist reserviert oder verkauft.'); c.db.run("UPDATE listings SET status='withdrawn' WHERE id=?", l.id); notify(c, l.seller_id, `Dein Inserat wurde entfernt: ${listingTitle(l)}. Gemeldeter Grund: ${x.reason}`, 'meine', 1); } }
    else if (x.kind === 'post') c.db.run('DELETE FROM posts WHERE id=?', x.target_id);
    else if (x.kind === 'review') c.db.run('DELETE FROM reviews WHERE id=?', x.target_id);
    else if (x.kind === 'question') dropQuestion(c, x.target_id); else if (x.kind === 'answer') dropAnswer(c, x.target_id);
    else if (x.kind === 'trade') c.db.run("UPDATE trades SET status='closed' WHERE id=? AND status='open'", x.target_id);
    else fail(400, 'Bitte sperre das Konto unten in der Mitgliederliste.');
  }
  c.db.run("UPDATE reports SET status='done' WHERE id=?", x.id);
});
export const listingForShare = (db, id) => db.get("SELECT l.*, (SELECT url FROM images WHERE listing_id=l.id ORDER BY pos LIMIT 1) image FROM listings l WHERE l.id=? AND l.group_id IS NULL AND l.status IN('active','reserved')", id);

import { cardCounts, fee, charge, give, badges, income, fields, dropQuestion, dropAnswer } from './extra.js';
import './club.js';
import { serialHash, serialWatch, refPage } from './kontor.js';
import { alarm, folgendeMelden, folgeInfo } from './folgen.js';
import { CLUBFARBEN, CLUBMOTIVE, WAPPEN } from '../public/shared/themen.js';
import { passt, bleibt } from '../public/shared/passt.js';
import './runde.js';
import './start.js';
import { WELTEN } from '../public/shared/aura.js';
import { umsatz } from './bonus.js';
import './chat.js';
import './strom.js';
import './zeitung.js';
import './vintage.js';
