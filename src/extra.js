// Gebühren, Abrechnung, Aura-Punkte, Fragen und tägliche Spiele.
import { fail, str, int, num, flag, r, A, D, ADM, DAY, notify, USER, pub, slim, image } from './base.js';
import { POINTS, TOPICS, TOERN, rank, level } from '../public/shared/aura.js';
import { missions } from './club.js';
import { QUIZ } from './quiz.js';

/* ---------- Gebühren. Beträge in Cent. ---------- */
const DEFAULTS = { pct: 1.5, pct_trade: 0.5, flat: 199, vat: 19, free: 0, cap: 50 };
export const settings = (db) => ({ ...DEFAULTS, ...Object.fromEntries(db.all("SELECT * FROM settings WHERE key<>'zeitung'").map((x) => [x.key, x.value])) });
const isFlat = (u, now) => u.plan === 'flat' && u.plan_until > now && u.dealer === 'verified';
const vatOf = (u, net, rate) => (u.country === 'Deutschland' ? Math.round((net * rate) / 100) : 0); // Ausland: Reverse Charge
export function fee(c, seller, amount, trade, band) {
  renew(c.db, c.now, seller.id); seller = c.db.get('SELECT * FROM users WHERE id=?', seller.id);
  const s = settings(c.db), pct = trade ? s.pct_trade : s.pct;
  if (s.free || seller.admin || isFlat(seller, c.now) || !pct) return { pct: 0, net: 0, vat: 0, discount: 0, voucher: null };
  let raw = Math.round(amount * pct); // Euro mal Prozent ergibt Cent
  // Eingelöster Rang: gilt für den nächsten Verkauf auf dem Marktplatz, gedeckelt
  const v = !trade && !band && s.cap ? c.db.get("SELECT * FROM vouchers WHERE user_id=? AND status='active' AND expires>?", seller.id, c.now) : null, discount = v ? Math.min(Math.round((raw * v.pct) / 100), s.cap * 100) : 0, extra = { discount, voucher: v?.id ?? null };
  if (v) c.db.run("UPDATE vouchers SET status='used', saved=? WHERE id=?", discount, v.id); raw -= discount;
  if (seller.dealer === 'verified') return { pct, net: raw, vat: vatOf(seller, raw, s.vat), ...extra };
  const net = Math.round(raw / (1 + s.vat / 100)); return { pct, net, vat: raw - net, ...extra }; // Privat: Endpreis inklusive Steuer
}
export function charge(c, u, x) {
  if (!x.net) return;
  c.db.run('INSERT OR IGNORE INTO charges(user_id,order_id,kind,title,net,vat,bill,created) VALUES(?,?,?,?,?,?,?,?)', u.id, x.order ?? null, x.kind, x.title, x.net, x.vat, JSON.stringify({ name: u.name, company: u.company, email: u.email, vat: u.vat, city: u.city, country: u.country }), c.now);
}
const month = (t) => { const d = new Date(t), day = d.getUTCDate(); d.setUTCMonth(d.getUTCMonth() + 1); if (d.getUTCDate() !== day) d.setUTCDate(0); return d.getTime(); };
// Verlängert laufende Flatrates oder beendet gekündigte
export function renew(db, now, only) {
  const s = settings(db);
  for (const u of db.all(`SELECT * FROM users WHERE plan='flat' AND plan_until<=? ${only ? 'AND id=' + Number(only) : ''}`, now)) {
    if (u.plan_cancel || u.deleted || u.suspended || u.dealer !== 'verified') { db.run("UPDATE users SET plan='provision', plan_cancel=0, plan_until=NULL WHERE id=?", u.id); continue; }
    let t = u.plan_until; while (t <= now) { if (!s.free) {
      // Bei der Flatrate zählt der Rang halb: der Rabatt geht von der nächsten Monatsgebühr ab
      const v = s.cap && db.get("SELECT * FROM vouchers WHERE user_id=? AND status='active' AND expires>?", u.id, t), off = v ? Math.min(Math.round((s.flat * v.pct) / 2), s.cap * 100) : 0; if (v) db.run("UPDATE vouchers SET status='used', saved=? WHERE id=?", off, v.id);
      const net = s.flat * 100 - off; charge({ db, now: t }, u, { kind: 'flat', title: 'Flatrate ab ' + new Date(t).toLocaleDateString('de-DE') + (off ? ' mit Aura-Rabatt' : ''), net, vat: vatOf(u, net, s.vat) });
    } t = month(t); }
    db.run('UPDATE users SET plan_until=? WHERE id=?', t, u.id);
  }
}
r('GET', '/prices', {}, (c) => settings(c.db));
r('GET', '/billing', A, (c) => {
  renew(c.db, c.now, c.user.id); const u = c.db.get('SELECT * FROM users WHERE id=?', c.user.id), since = c.now - 30 * DAY;
  return { prices: settings(c.db), flat: isFlat(u, c.now), until: u.plan_until, cancel: !!u.plan_cancel, list: c.db.all('SELECT id,kind,title,net,vat,status,created FROM charges WHERE user_id=? ORDER BY id DESC LIMIT 100', u.id),
    open: c.db.get("SELECT COALESCE(SUM(net+vat),0) n FROM charges WHERE user_id=? AND status='open'", u.id).n,
    last: { fees: c.db.get("SELECT COALESCE(SUM(net),0) n FROM charges WHERE user_id=? AND kind='sale' AND created>?", u.id, since).n, sales: c.db.get("SELECT COUNT(*) n FROM orders WHERE seller_id=? AND status IN('paid','shipped','received') AND updated>?", u.id, since).n } };
});
r('POST', '/plan', D, (c) => {
  renew(c.db, c.now, c.user.id); const u = c.db.get('SELECT * FROM users WHERE id=?', c.user.id), s = settings(c.db), on = isFlat(u, c.now);
  if (c.b.plan === 'provision') { if (!on) fail(400, 'Du zahlst schon nur pro Verkauf.'); return void c.db.run('UPDATE users SET plan_cancel=1 WHERE id=?', u.id); }
  if (c.b.plan !== 'flat') fail(400, 'Unbekannter Tarif.');
  if (on) return void c.db.run('UPDATE users SET plan_cancel=0 WHERE id=?', u.id);
  if (s.free) fail(400, 'Gerade ist alles kostenlos. Du brauchst noch keine Flatrate.');
  if (Number(c.b.price) !== s.flat) fail(409, 'Der Preis hat sich geändert. Lade die Seite neu.');
  c.db.tx(() => {
    c.db.run("UPDATE users SET plan='flat', plan_cancel=0, plan_until=? WHERE id=?", month(c.now), u.id);
    charge(c, u, { kind: 'flat', title: 'Flatrate ab ' + new Date(c.now).toLocaleDateString('de-DE'), net: s.flat * 100, vat: vatOf(u, s.flat * 100, s.vat) });
  });
});
export const income = (c) => {
  const d = new Date(c.now), from = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1), n = (s, ...a) => c.db.get(s, ...a).n;
  return { prices: settings(c.db), income: { sale: n("SELECT COALESCE(SUM(net),0) n FROM charges WHERE kind='sale' AND status<>'waived' AND created>=?", from), flat: n("SELECT COALESCE(SUM(net),0) n FROM charges WHERE kind='flat' AND status<>'waived' AND created>=?", from),
    discount: n("SELECT COALESCE(SUM(saved),0) n FROM vouchers WHERE status='used' AND created>=?", from),
    volume: n("SELECT COALESCE(SUM(amount),0) n FROM orders WHERE status IN('paid','shipped','received') AND created>=?", from), open: n("SELECT COALESCE(SUM(net+vat),0) n FROM charges WHERE status='open'"), flats: n("SELECT COUNT(*) n FROM users WHERE plan='flat' AND plan_until>?", c.now) },
    charges: c.db.all('SELECT * FROM charges ORDER BY status<>\'open\', id DESC LIMIT 500').map((x) => ({ ...x, bill: JSON.parse(x.bill) })) };
};
r('PUT', '/admin/settings', ADM, (c) => {
  const v = { pct: num(c.b.pct, 0, 20, 'Provision', 1), pct_trade: num(c.b.pct_trade, 0, 20, 'Provision in der Börse', 1), flat: int(c.b.flat, 1, 10000, 'Flatrate', 1), vat: num(c.b.vat, 0, 30, 'Umsatzsteuer', 1), cap: int(c.b.cap ?? DEFAULTS.cap, 0, 1000, 'Rabatt-Deckel', 1), free: flag(c.b.free) };
  for (const [k, x] of Object.entries(v)) c.db.run('INSERT INTO settings VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', k, x);
});
r('POST', '/admin/charges/:id', ADM, (c) => { if (!['paid', 'waived', 'open'].includes(c.b.status)) fail(400, 'Unbekannter Status.'); if (!c.db.run('UPDATE charges SET status=? WHERE id=?', c.b.status, c.p.id).changes) fail(404, 'Posten nicht gefunden.'); });

/* ---------- Aura ---------- */
export function give(c, uid, reason, ref = '', points = POINTS[reason]) {
  if (!uid || !points || !c.db.run('INSERT OR IGNORE INTO aura VALUES(?,?,?,?,?)', uid, reason, String(ref), points, c.now).changes) return false;
  const before = c.db.get('SELECT aura FROM users WHERE id=?', uid)?.aura || 0; c.db.run('UPDATE users SET aura=aura+? WHERE id=?', points, uid);
  if (uid === c.user?.id) c.gain += points; else if (rank(before).i < rank(before + points).i) notify(c, uid, `Neuer Rang: ${rank(before + points).name}`, 'profil-' + uid);
  return true;
}
const takeBack = (c, reason, ref, uid) => { for (const x of c.db.all(`SELECT * FROM aura WHERE reason=? AND ref=? ${uid ? 'AND user_id=' + Number(uid) : ''}`, reason, String(ref))) { c.db.run('DELETE FROM aura WHERE user_id=? AND reason=? AND ref=?', x.user_id, reason, x.ref); c.db.run('UPDATE users SET aura=MAX(0,aura-?) WHERE id=?', x.points, x.user_id); } };
export const today = (now) => new Date(now).toLocaleDateString('en-CA', { timeZone: 'Europe/Berlin' });
const capped = (c, uid, reason, max) => c.db.get('SELECT COUNT(*) n FROM aura WHERE user_id=? AND reason=? AND created>?', uid, reason, c.now - DAY).n >= max;
// Zähler für das Kartenblatt, siehe public/shared/cards.js
export const cardCounts = (c, uid) => { const n = (s) => c.db.get(s, uid).n; return { regatta: n("SELECT COUNT(*) n FROM aura WHERE reason='answer' AND user_id=?"), rallye: n("SELECT COUNT(*) n FROM aura WHERE reason='visit' AND user_id=?"), salon: n('SELECT (SELECT COUNT(*) FROM posts WHERE user_id=?1)+(SELECT COUNT(*) FROM comments WHERE user_id=?1) n'), poker: n("SELECT COUNT(*) n FROM aura WHERE (reason='duel' OR (reason='price' AND points>=4)) AND user_id=?") }; };
export const badges = (c, uid) => {
  const n = (s) => c.db.get(s, uid).n, b = [];
  if (n("SELECT COUNT(*) n FROM aura WHERE reason='deal' AND user_id=?")) b.push('handel'); if (n("SELECT COUNT(*) n FROM aura WHERE reason='best' AND user_id=?") >= 5) b.push('helfer');
  if (n("SELECT COUNT(*) n FROM aura WHERE reason='week' AND user_id=?")) b.push('woche'); if (n("SELECT COUNT(*) n FROM aura WHERE reason='eye' AND user_id=?")) b.push('auge'); if (n("SELECT COUNT(*) n FROM aura WHERE reason='invite' AND user_id=?") >= 3) b.push('gastgeber');
  return b;
};
export const hash = (s) => { let h = 2166136261; for (const x of s) h = Math.imul(h ^ x.charCodeAt(0), 16777619); return ((h ^ (h >>> 13)) >>> 0) / 2 ** 32; };
const quizOf = (day) => { const i = Math.floor(Date.parse(day) / DAY) % QUIZ.length, [q, right, wrong, why] = QUIZ[i], opt = [right, ...wrong].sort((a, b) => hash(day + a) - hash(day + b)); return { q, opt, right: opt.indexOf(right), why }; };
export const toernStand = (c, uid) => c.db.get("SELECT COUNT(*) n FROM aura WHERE user_id=? AND reason='lap' AND ref LIKE ?", uid, today(c.now).slice(0, 7) + '-%').n;
const ROUNDS = 3;
export const priceRange = (price, k) => { const step = price < 2000 ? 10 : price < 20000 ? 50 : 500, rd = (x) => Math.max(step, Math.round(x / step) * step); return { step, min: rd(price * (0.25 + 0.4 * hash(k + 'a'))), max: rd(price * (1.45 + 1.1 * hash(k + 'b'))) }; };
const priceRound = (c, day) => {
  const done = c.db.all("SELECT * FROM plays WHERE user_id=? AND day=? AND kind='preis' ORDER BY n", c.user.id, day), pend = done.find((x) => x.points == null), n = pend ? pend.n : done.length;
  if (n >= ROUNDS) return { n, rounds: ROUNDS, done: true };
  const ok = "l.status='active' AND l.cat='uhr' AND l.group_id IS NULL AND l.condition<>'Defekt' AND l.seller_id<>?"; let l = pend && c.db.get(`SELECT l.* FROM listings l WHERE l.id=? AND ${ok}`, pend.listing_id, c.user.id);
  if (!l) {
    const all = c.db.all(`SELECT l.* FROM listings l WHERE ${ok} ORDER BY l.id DESC LIMIT 200`, c.user.id).filter((x) => !done.some((p) => p.listing_id === x.id && p !== pend)); if (!all.length) return { n, rounds: ROUNDS, empty: true };
    l = all.sort((a, b) => hash(day + c.user.id + 'x' + a.id) - hash(day + c.user.id + 'x' + b.id))[0];
    c.db.run("INSERT INTO plays(user_id,day,kind,n,listing_id) VALUES(?,?,'preis',?,?) ON CONFLICT DO UPDATE SET listing_id=excluded.listing_id", c.user.id, day, n, l.id);
  }
  const k = day + c.user.id + l.id;
  return { n, rounds: ROUNDS, ...priceRange(l.price, k), listing: { city: l.city, country: l.country, brand: l.brand, model: l.model, ref: l.ref, year: l.year, condition: l.condition, box: l.box, papers: l.papers, image: c.db.get('SELECT url FROM images WHERE listing_id=? ORDER BY pos LIMIT 1', l.id)?.url || '' }, _l: l };
};
r('GET', '/today', A, (c) => {
  const day = today(c.now), u = c.user; let streak = u.streak || 0;
  if (u.last_day !== day) {
    // Gangreserve: ein verpasster Tag pro Woche schadet nicht
    const spare = u.last_day === today(c.now - 2 * DAY) && (!u.reserve_day || Date.parse(day) - Date.parse(u.reserve_day) >= 7 * DAY);
    if (spare) c.db.run('UPDATE users SET reserve_day=? WHERE id=?', day, u.id);
    // Eingelöste Gangreserve überbrückt bis zu drei verpasste Tage
    const luecke = u.last_day ? (Date.parse(day) - Date.parse(u.last_day)) / DAY : 99, kauf = !spare && streak > 1 && u.reserven > 0 && luecke > 1 && luecke <= 4; if (kauf) c.db.run('UPDATE users SET reserven=reserven-1 WHERE id=?', u.id);
    streak = u.last_day === today(c.now - DAY) || spare || kauf ? streak + 1 : 1; c.db.run('UPDATE users SET streak=?, last_day=? WHERE id=?', streak, day, u.id);
    give(c, u.id, 'visit', day); if (streak % 7 === 0) give(c, u.id, 'week', day);
    // Einladungen zählen erst, wenn der Freund an drei Tagen da war
    if (u.invited_by && c.db.get("SELECT COUNT(*) n FROM aura WHERE user_id=? AND reason='visit'", u.id).n === 3) give(c, u.invited_by, 'invite', u.id);
  }
  const tasks = missions(c), q = quizOf(day), mine = c.db.get("SELECT * FROM plays WHERE user_id=? AND day=? AND kind='quiz'", u.id, day), { _l, ...price } = priceRound(c, day), n = (s) => !!c.db.get(s, u.id);
  // Tagesregatta: drei Bojen. "Mitreden" zählt eine Antwort, einen Beitrag, einen Kommentar oder ein Duell von heute.
  const last = ['answers', 'posts', 'comments', 'duel_plays'].map((t) => c.db.get(`SELECT MAX(created) m FROM ${t} WHERE user_id=?`, u.id).m).filter(Boolean);
  const race = [!!mine, !!(price.done || price.empty), last.some((m) => today(m) === day)]; if (race.every(Boolean)) give(c, u.id, 'lap', day);
  const toern = toernStand(c, u.id); for (const [n, p] of TOERN) if (toern >= n) give(c, u.id, 'toern', `${day.slice(0, 7)}:${n}`, p);
  const path = (PATHS[u.goal] || []).map(([t, l, sql]) => ({ t, l, ok: n(sql) })); path.forEach((x, i) => { if (x.ok) give(c, u.id, 'start', i); });
  return { streak, tasks, race, path, toern, cards: cardCounts(c, u.id), open: c.db.all(`SELECT q.id,q.title,q.topic FROM questions q WHERE q.user_id<>? AND ${FREE} AND ${SEE} ORDER BY q.id DESC LIMIT 3`, u.id, u.id), total: c.db.get('SELECT aura FROM users WHERE id=?', u.id).aura, quiz: { q: q.q, opt: q.opt, ...(mine ? { mine: mine.answer, right: q.right, why: q.why } : {}) }, price };
});
// Einstieg je nach Ziel: drei Schritte, einer nach dem anderen
const PATHS = {
  kaufen: [['Merke dir eine Uhr, die dir gefällt', 'markt', 'SELECT 1 FROM favorites WHERE user_id=? LIMIT 1'], ['Stell einen Suchalarm ein, dann melden wir uns bei Treffern', 'alarm-neu', 'SELECT 1 FROM searches WHERE user_id=? LIMIT 1'], ['Schreib einem Verkäufer oder schlag einen Preis vor', 'markt', 'SELECT 1 FROM messages WHERE user_id=?1 UNION SELECT 1 FROM offers WHERE buyer_id=?1 LIMIT 1']],
  verkaufen: [['Trag deinen Ort ein', 'konto-profil', "SELECT 1 FROM users WHERE id=? AND city<>''"], ['Stell deine erste Uhr ein', 'verkaufen', 'SELECT 1 FROM listings WHERE seller_id=? LIMIT 1'], ['Lade einen Freund ein, der Uhren mag', 'konto-einladen', 'SELECT 1 FROM invites WHERE created_by=? LIMIT 1']],
  reden: [['Beantworte die Frage des Tages', 'spielen', "SELECT 1 FROM plays WHERE user_id=? AND kind='quiz' LIMIT 1"], ['Tritt einer Gruppe bei', 'clubs', "SELECT 1 FROM members WHERE user_id=? AND status='active' LIMIT 1"], ['Hilf jemandem mit einer Antwort', 'fragen', 'SELECT 1 FROM answers WHERE user_id=? LIMIT 1']],
  handeln: [['Lass dich als Händler prüfen', 'konto-haendler', "SELECT 1 FROM users WHERE id=? AND dealer='verified'"], ['Tritt einer Händlergruppe bei', 'clubs', "SELECT 1 FROM members m JOIN groups g ON g.id=m.group_id WHERE m.user_id=? AND m.status='active' AND g.kind='trade' LIMIT 1"], ['Stell dein erstes Angebot in die Börse', 'boerse-neu', 'SELECT 1 FROM trades WHERE user_id=? LIMIT 1']],
};
r('PUT', '/me/goal', A, (c) => { if (c.b.goal && !PATHS[c.b.goal]) fail(400, 'Unbekanntes Ziel.'); c.db.run('UPDATE users SET goal=? WHERE id=?', c.b.goal || '', c.user.id); });
r('POST', '/play/quiz', A, (c) => {
  const day = today(c.now), q = quizOf(day), a = int(c.b.answer, 0, q.opt.length - 1, 'Antwort', 1);
  if (!c.db.run("INSERT OR IGNORE INTO plays(user_id,day,kind,n,answer,points) VALUES(?,?,'quiz',0,?,?)", c.user.id, day, a, a === q.right ? POINTS.quiz : 0).changes) fail(409, 'Du hast heute schon geantwortet. Morgen kommt eine neue Frage.');
  if (a === q.right) give(c, c.user.id, 'quiz', day); return { right: q.right, why: q.why, ok: a === q.right };
});
r('POST', '/play/price', A, (c) => {
  const day = today(c.now), p = priceRound(c, day); if (!p._l || p.n !== Number(c.b.n)) fail(409, 'Diese Runde ist vorbei. Lade die Seite neu.');
  const g = int(c.b.guess, 1, 1e8, 'Preis', 1), off = Math.abs(g - p._l.price) / p._l.price, points = off <= 0.05 ? 4 : off <= 0.1 ? 2 : off <= 0.2 ? 1 : 0;
  c.db.run("UPDATE plays SET answer=?, points=? WHERE user_id=? AND day=? AND kind='preis' AND n=?", g, points, c.user.id, day, p.n);
  if (points) give(c, c.user.id, 'price', day + '-' + p.n, points); if (off <= 0.02) give(c, c.user.id, 'eye', '', 1);
  return { price: p._l.price, id: p._l.id, off: Math.round(off * 1000) / 10, points };
});
r('GET', '/board', A, (c) => {
  const d = new Date(c.now), from = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
  // Erst zusammenzählen, dann nur für die gezeigten Plätze Name und Bewertung holen
  const wer = (l) => l.map((x) => ({ ...pub(c.db.get(`SELECT ${USER} FROM users u WHERE u.id=?`, x.id)), pts: x.pts }));
  const all = c.db.all('SELECT u.id, SUM(a.points) pts FROM aura a JOIN users u ON u.id=a.user_id WHERE a.created>=? AND u.deleted=0 AND u.suspended=0 AND ((u.board=1 AND COALESCE(u.privat,u.admin)=0) OR u.id=?) GROUP BY u.id ORDER BY pts DESC, u.id LIMIT 500', from, c.user.id);
  const prev = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1), cup = wer(c.db.all(`SELECT u.id, SUM(a.points) pts FROM aura a JOIN users u ON u.id=a.user_id WHERE a.created>=? AND a.created<? AND u.deleted=0 AND u.suspended=0 AND u.board=1 AND COALESCE(u.privat,u.admin)=0 GROUP BY u.id ORDER BY pts DESC, u.id LIMIT 3`, prev, from));
  const i = all.findIndex((x) => x.id === c.user.id); return { cup, month: new Date(prev).toLocaleDateString('de-DE', { month: 'long', timeZone: 'UTC' }), list: wer(all.slice(0, 20)), me: i < 0 ? null : { place: i + 1, pts: all[i].pts } };
});

/* ---------- Fragen: gestellt in offenen Gruppen, gesammelt im Katalog ---------- */
// Sichtbar ist, was keiner Gruppe gehört, in einer offenen Gruppe steht oder in einer eigenen
const SEE = "(q.group_id IS NULL OR EXISTS(SELECT 1 FROM groups g WHERE g.id=q.group_id AND g.access='open' AND g.kind='club') OR EXISTS(SELECT 1 FROM members m WHERE m.group_id=q.group_id AND m.user_id=? AND m.status='active'))";
const OKAY = 'EXISTS(SELECT 1 FROM votes v WHERE v.answer_id=a.id)', FREE = `NOT EXISTS(SELECT 1 FROM answers a WHERE a.question_id=q.id AND ${OKAY})`;
export const fields = (c, uid) => c.db.all("SELECT q.topic, COUNT(*) n FROM aura x JOIN questions q ON q.id=CAST(x.ref AS INTEGER) WHERE x.user_id=? AND x.reason='answer' GROUP BY q.topic ORDER BY n DESC", uid).map((x) => ({ topic: x.topic, n: x.n, ...level(x.n) }));
r('GET', '/questions', A, (c) => {
  const w = [SEE], a = [c.user.id]; if (c.q.open) w.push(FREE); if (c.q.mine) { w.push('q.user_id=?'); a.push(c.user.id); } if (c.q.group) { w.push('q.group_id=?'); a.push(Number(c.q.group)); } if (TOPICS.includes(c.q.topic)) { w.push('q.topic=?'); a.push(c.q.topic); }
  for (const t of String(c.q.q || '').trim().split(/\s+/).filter(Boolean).slice(0, 6)) { w.push("(q.title||' '||q.text) LIKE ? ESCAPE '\\'"); a.push('%' + t.replace(/[\\%_]/g, '\\$&') + '%'); }
  return { list: c.db.all(`SELECT q.*, (SELECT COUNT(*) FROM answers WHERE question_id=q.id) n, NOT ${FREE} ok, (SELECT name FROM groups WHERE id=q.group_id) gname, ${USER} FROM questions q JOIN users u ON u.id=q.user_id WHERE ${w.join(' AND ')} ORDER BY q.id DESC LIMIT 80`, ...a).map((x) => ({ ...slim(x), author: pub(x) })) };
});
r('GET', '/catalog', A, (c) => {
  const s = '%' + String(c.q.q || '').trim().slice(0, 60).replace(/[\\%_]/g, '\\$&') + '%';
  const list = c.db.all(`SELECT q.id,q.title,q.topic,a.text,a.id aid,(SELECT COUNT(*) FROM votes WHERE answer_id=a.id) votes, ${USER} FROM questions q JOIN answers a ON a.id=(SELECT a.id FROM answers a WHERE a.question_id=q.id AND ${OKAY} ORDER BY a.id=q.best_id DESC,(SELECT COUNT(*) FROM votes WHERE answer_id=a.id) DESC,a.id LIMIT 1) JOIN users u ON u.id=a.user_id
    WHERE ${SEE} AND (q.title||' '||q.text||' '||a.text) LIKE ? ESCAPE '\\' ORDER BY votes DESC,q.id DESC LIMIT 300`, c.user.id, s).map((x) => ({ id: x.id, title: x.title, topic: x.topic, text: x.text, votes: x.votes, author: pub(x) }));
  return { topics: TOPICS.map((t) => ({ t, list: list.filter((x) => x.topic === t) })).filter((x) => x.list.length), total: list.length };
});
r('POST', '/questions', A, (c) => {
  const g = c.b.group_id ? int(c.b.group_id, 1, 1e12, 'Gruppe') : null; if (!TOPICS.includes(c.b.topic || 'Sonstiges')) fail(400, 'Wähle ein Thema.');
  if (g && !c.db.get("SELECT 1 FROM members m JOIN groups g ON g.id=m.group_id WHERE g.id=? AND m.user_id=? AND m.status='active' AND g.kind='club'", g, c.user.id)) fail(403, 'Tritt der Gruppe bei, um dort zu fragen.');
  const id = c.db.run('INSERT INTO questions(user_id,title,text,image,topic,group_id,created) VALUES(?,?,?,?,?,?,?)', c.user.id, str(c.b.title, 140, 'Frage', 1), str(c.b.text, 3000, 'Details'), image(c, c.b.image), c.b.topic || 'Sonstiges', g, c.now).id;
  if (!capped(c, c.user.id, 'ask', 3)) give(c, c.user.id, 'ask', id); return { id };
});
const theQ = (c, id) => c.db.get(`SELECT q.*, (SELECT name FROM groups WHERE id=q.group_id) gname, ${USER} FROM questions q JOIN users u ON u.id=q.user_id WHERE q.id=? AND ${SEE}`, id, c.user.id) || fail(404, 'Diese Frage gibt es nicht mehr.');
r('GET', '/questions/:id', A, (c) => {
  const q = theQ(c, c.p.id), lv = {};
  return { ...slim(q), author: pub(q), mine: q.user_id === c.user.id, answers: c.db.all(`SELECT a.*, (SELECT COUNT(*) FROM votes WHERE answer_id=a.id) votes, EXISTS(SELECT 1 FROM votes WHERE answer_id=a.id AND user_id=?) voted, ${USER} FROM answers a JOIN users u ON u.id=a.user_id WHERE a.question_id=? ORDER BY a.id=? DESC, votes DESC, a.id`, c.user.id, q.id, q.best_id || 0)
    .map((x) => ({ ...slim(x), ok: x.votes > 0, author: pub(x), level: (lv[x.user_id] ??= fields(c, x.user_id).find((f) => f.topic === q.topic)?.l || 0) })) };
});
r('POST', '/questions/:id/answers', A, (c) => {
  const q = theQ(c, c.p.id), text = str(c.b.text, 4000, 'Antwort', 1); if (text.length < 20) fail(400, 'Schreib mindestens einen ganzen Satz, damit die Antwort hilft.');
  const id = c.db.run('INSERT INTO answers(question_id,user_id,text,created) VALUES(?,?,?,?)', q.id, c.user.id, text, c.now).id;
  notify(c, q.user_id, `${c.user.name} hat geantwortet. Hilft dir das? ${q.title}`, 'frage-' + q.id); return { id };
});
const theA = (c) => { const a = c.db.get('SELECT a.*, q.user_id asker, q.best_id, q.title FROM answers a JOIN questions q ON q.id=a.question_id WHERE a.id=?', c.p.id) || fail(404, 'Diese Antwort gibt es nicht mehr.'); theQ(c, a.question_id); return a; };
// Erst die Stimme eines anderen macht eine Antwort gültig. Weil Aura Geld wert ist, zählen dieselben zwei Personen füreinander nur dreimal in 30 Tagen.
function vote(c, a) {
  if (c.user.created > c.now - DAY) fail(403, 'Abstimmen kannst du 24 Stunden nach deiner Anmeldung.');
  const pair = c.db.get("SELECT COUNT(*) n FROM votes v JOIN answers x ON x.id=v.answer_id WHERE v.user_id=? AND x.user_id=? AND x.created>?", c.user.id, a.user_id, c.now - 30 * DAY).n;
  if (!c.db.run('INSERT OR IGNORE INTO votes VALUES(?,?)', a.id, c.user.id).changes || pair >= 3) return false;
  const has = c.db.get("SELECT 1 FROM aura WHERE user_id=? AND reason='answer' AND ref=?", a.user_id, String(a.question_id));
  if (has) { if (!capped(c, a.user_id, 'vote', 20)) give(c, a.user_id, 'vote', a.id + ':' + c.user.id); }
  else if (a.asker !== a.user_id && !capped(c, a.user_id, 'answer', 10) && give(c, a.user_id, 'answer', a.question_id)) notify(c, a.user_id, `Bestätigt, +${POINTS.answer} Aura: ${a.title}`, 'frage-' + a.question_id);
  return true;
}
r('POST', '/answers/:id/vote', A, (c) => c.db.tx(() => {
  const a = theA(c); if (a.user_id === c.user.id) fail(400, 'Für die eigene Antwort kannst du nicht stimmen.');
  if (!c.db.run('DELETE FROM votes WHERE answer_id=? AND user_id=?', a.id, c.user.id).changes) return void vote(c, a);
  takeBack(c, 'vote', a.id + ':' + c.user.id); if (!c.db.get('SELECT 1 FROM votes v JOIN answers x ON x.id=v.answer_id WHERE x.question_id=? AND x.user_id=?', a.question_id, a.user_id)) takeBack(c, 'answer', a.question_id, a.user_id);
}));
r('POST', '/answers/:id/best', A, (c) => c.db.tx(() => {
  const a = theA(c); if (a.asker !== c.user.id) fail(403, 'Die beste Antwort wählt, wer gefragt hat.'); if (a.user_id === c.user.id) fail(400, 'Wähle die Antwort einer anderen Person.'); if (a.best_id) fail(400, 'Du hast schon eine beste Antwort gewählt.');
  const had = c.db.get('SELECT 1 FROM votes WHERE answer_id=? AND user_id=?', a.id, c.user.id), counts = had || vote(c, a);
  c.db.run('UPDATE questions SET best_id=? WHERE id=?', a.id, a.question_id); if (counts && give(c, a.user_id, 'best', a.question_id)) notify(c, a.user_id, `Beste Antwort, +${POINTS.best} Aura: ${a.title}`, 'frage-' + a.question_id);
}));
export function dropAnswer(c, id) {
  const a = c.db.get('SELECT * FROM answers WHERE id=?', id); if (!a) return;
  for (const v of c.db.all('SELECT user_id FROM votes WHERE answer_id=?', id)) takeBack(c, 'vote', id + ':' + v.user_id);
  if (c.db.run('UPDATE questions SET best_id=NULL WHERE best_id=?', id).changes) takeBack(c, 'best', a.question_id, a.user_id);
  c.db.run('DELETE FROM votes WHERE answer_id=?', id); c.db.run('DELETE FROM answers WHERE id=?', id);
  if (!c.db.get('SELECT 1 FROM votes v JOIN answers x ON x.id=v.answer_id WHERE x.question_id=? AND x.user_id=?', a.question_id, a.user_id)) takeBack(c, 'answer', a.question_id, a.user_id);
}
// Punkte der Antwortenden bleiben, wenn nur die Frage verschwindet
export function dropQuestion(c, id) { takeBack(c, 'ask', id); c.db.run('DELETE FROM votes WHERE answer_id IN(SELECT id FROM answers WHERE question_id=?)', id); c.db.run('DELETE FROM answers WHERE question_id=?', id); c.db.run('DELETE FROM questions WHERE id=?', id); }
r('DELETE', '/questions/:id', A, (c) => { const q = theQ(c, c.p.id); if (q.user_id !== c.user.id && !c.user.admin) fail(403, 'Das ist nicht deine Frage.'); dropQuestion(c, q.id); });
r('DELETE', '/answers/:id', A, (c) => { const a = theA(c); if (a.user_id !== c.user.id && !c.user.admin) fail(403, 'Das ist nicht deine Antwort.'); dropAnswer(c, a.id); });
