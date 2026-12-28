// Was Gruppenchats lebendig hält: Spiele im Chat, Thema des Tages, Serie, Crew-Ziel der Woche, Duell des Tages.
// Belohnt werden Köpfe und Mitspielen, nie die Zahl der Nachrichten. Aura lässt sich nicht setzen oder verlieren.
import { fail, int, one, r, A, DAY, USER, pub, notify } from './base.js';
import { cards } from './api.js';
import { give, today } from './extra.js';
import { monday } from './club.js';
import { QUIZ } from './quiz.js';
import { THEMEN } from '../public/shared/themen.js';

const member = (c, g) => c.db.get("SELECT * FROM members WHERE group_id=? AND user_id=? AND status='active'", g, c.user.id) || fail(404, 'Diese Gruppe gibt es nicht oder du bist kein Mitglied.');
const rev = (c, g) => (c.db.get('SELECT MAX(rev) m FROM chat WHERE group_id=?', g).m || 0) + 1, touch = (c, s) => c.db.run('UPDATE chat SET rev=? WHERE id=?', rev(c, s.group_id), s.msg_id);

/* ---------- Poker: fünf Karten, beste Hand gewinnt ---------- */
export const HAND = ['Hohe Karte', 'Ein Paar', 'Zwei Paare', 'Drilling', 'Straight', 'Flush', 'Full House', 'Vierling', 'Straight Flush', 'Royal Flush'];
export function werten(k) { // Karten als Zahl 0 bis 51: Wert = k % 13 (0 ist die Zwei), Farbe = k / 13
  const w = k.map((x) => x % 13).sort((a, b) => b - a), f = new Set(k.map((x) => (x / 13) | 0)).size === 1, z = {}; for (const x of w) z[x] = (z[x] || 0) + 1;
  const g = Object.entries(z).map(([x, n]) => [n, +x]).sort((a, b) => b[0] - a[0] || b[1] - a[1]), rad = w.join() === '12,3,2,1,0', st = g.length === 5 && (w[0] - w[4] === 4 || rad), m = g.map((x) => x[0]).join('');
  const a = st && f ? (w[0] === 12 && !rad ? 9 : 8) : m === '41' ? 7 : m === '32' ? 6 : f ? 5 : st ? 4 : m === '311' ? 3 : m === '221' ? 2 : m === '2111' ? 1 : 0;
  return { art: a, punkte: [a, ...(rad && st ? [3] : g.map((x) => x[1]))].reduce((s, x) => s * 13 + x, 0) * 13 ** (rad && st ? 4 : 5 - g.length) };
}
const zufall = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
const mischen = () => { const l = Array.from({ length: 52 }, (_, i) => i); for (let i = 51; i > 0; i--) { const j = zufall(i + 1); [l[i], l[j]] = [l[j], l[i]]; } return l; };

const zuege = (c, s) => c.db.all(`SELECT v.val,v.score,v.created t, ${USER} FROM moves v JOIN users u ON u.id=v.user_id WHERE v.game_id=? ORDER BY v.created, v.rowid`, s.id);
const reihe = (s, z) => [...z].sort((a, b) => (s.kind === 'tipp' ? a.score - b.score : b.score - a.score) || a.t - b.t);
function beenden(c, s) {
  if (!c.db.run('UPDATE games SET done=1 WHERE id=? AND done=0', s.id).changes) return; touch(c, s); const z = zuege(c, s), l = reihe(s, z), g = l[0]; if (!g || (s.kind === 'quiz' && !g.score)) return;
  if (z.length < 2) return; give(c, g.uid, 'runde', today(c.now)); const n = c.db.get('SELECT name FROM groups WHERE id=?', s.group_id).name;
  for (const x of z) if (x.uid !== c.user?.id) notify(c, x.uid, x.uid === g.uid ? `Du hast die Runde in „${n}“ gewonnen` : `${pub(g).name} gewinnt die Runde in „${n}“`, `club-${s.group_id}-chat`);
}
export const abgelaufen = (c, g) => { for (const s of c.db.all('SELECT * FROM games WHERE group_id=? AND done=0 AND ends<?', g, c.now)) beenden(c, s); };
export function spielSicht(c, id) {
  const s = c.db.get('SELECT * FROM games WHERE id=?', id); if (!s) return null; const d = JSON.parse(s.data), z = zuege(c, s), ich = z.find((x) => x.uid === c.user.id), l = reihe(s, z), aus = !!s.done, sieger = aus && l[0] && (s.kind !== 'quiz' || l[0].score > 0) ? l[0].uid : null;
  const b = { id: s.id, kind: s.kind, ends: s.ends, done: aus, n: z.length, mine: ich ? JSON.parse(ich.val) : null, sieger, darf: !aus && z.length >= 2 && (s.user_id === c.user.id || c.db.get('SELECT role FROM members WHERE group_id=? AND user_id=?', s.group_id, c.user.id)?.role !== 'member') };
  if (s.kind === 'tipp') { const x = c.db.get('SELECT id,brand,model,ref,year,condition,city,country,price,(SELECT url FROM images WHERE listing_id=listings.id ORDER BY pos LIMIT 1) image FROM listings WHERE id=?', d.l); const { price, id: lid, ...o } = x || {}; return { ...b, uhr: { ...o, ...(aus ? { price: d.p, id: lid } : {}) }, spieler: (aus ? l : z).map((y) => ({ ...pub(y), ...(aus ? { tipp: JSON.parse(y.val), ab: Math.round(y.score * 10) / 10 } : {}) })) }; }
  if (s.kind === 'poker') return { ...b, spieler: l.map((y) => { const k = JSON.parse(y.val); return { ...pub(y), karten: k, hand: HAND[werten(k).art] }; }) };
  const [q, , , why] = QUIZ[d.q]; return { ...b, frage: q, opt: d.o, right: aus || ich ? d.r : null, why: aus || ich ? why : null, spieler: z.map((y) => ({ ...pub(y), ok: y.score > 0 })) };
}
r('POST', '/groups/:id/spiel', A, (c) => c.db.tx(() => {
  const g = Number(c.p.id); member(c, g); abgelaufen(c, g); const kind = one(c.b.kind, ['tipp', 'poker', 'quiz'], 'Spiel'); if (c.db.get('SELECT 1 FROM games WHERE group_id=? AND kind=? AND done=0', g, kind)) fail(409, 'So eine Runde läuft hier schon. Spiel erst mit.');
  let data = {}, text = 'Pokerrunde: fünf Karten, die beste Hand gewinnt.';
  if (kind === 'tipp') { const l = c.b.listing_id ? c.db.get("SELECT id,price FROM listings WHERE id=? AND status='active' AND cat='uhr' AND (group_id IS NULL OR group_id=?)", Number(c.b.listing_id), g) : c.db.get("SELECT id,price FROM listings WHERE status='active' AND cat='uhr' AND group_id IS NULL AND seller_id<>? AND id NOT IN(SELECT CAST(json_extract(data,'$.l') AS INTEGER) FROM games WHERE group_id=? AND kind='tipp') ORDER BY RANDOM() LIMIT 1", c.user.id, g); if (!l) fail(400, 'Dafür braucht es eine Uhr auf dem Marktplatz.'); data = { l: l.id, p: l.price }; text = 'Preis-Tipp: Was kostet diese Uhr?'; }
  if (kind === 'poker') data = { d: mischen() };
  if (kind === 'quiz') { const alt = new Set(c.db.all("SELECT json_extract(data,'$.q') q FROM games WHERE group_id=? AND kind='quiz' ORDER BY id DESC LIMIT 25", g).map((x) => x.q)), frei = QUIZ.map((_, i) => i).filter((i) => !alt.has(i)), i = (frei.length ? frei : QUIZ.map((_, j) => j))[zufall(frei.length || QUIZ.length)], o = [QUIZ[i][1], ...QUIZ[i][2]].map((t) => [zufall(1e9), t]).sort((a, b) => a[0] - b[0]).map((x) => x[1]); data = { q: i, o, r: o.indexOf(QUIZ[i][1]) }; text = 'Blitzquiz: Wer weiß es zuerst?'; }
  const id = c.db.run('INSERT INTO games(group_id,user_id,kind,data,created,ends) VALUES(?,?,?,?,?,?)', g, c.user.id, kind, JSON.stringify(data), c.now, c.now + (kind === 'quiz' ? 6 : 24) * 36e5).id, m = c.db.run('INSERT INTO chat(group_id,user_id,text,created,rev,game_id) VALUES(?,?,?,?,?,?)', g, c.user.id, text, c.now, rev(c, g), id).id; c.db.run('UPDATE games SET msg_id=? WHERE id=?', m, id); belebt(c, g); return { id };
}));
r('POST', '/spiel/:id', A, (c) => c.db.tx(() => {
  const s = c.db.get('SELECT * FROM games WHERE id=?', c.p.id) || fail(404, 'Diese Runde gibt es nicht mehr.'); member(c, s.group_id); if (!s.done && s.ends < c.now) beenden(c, s); if (s.done || s.ends < c.now) fail(409, 'Diese Runde ist schon vorbei.'); const d = JSON.parse(s.data); let v, p = 0;
  if (s.kind === 'tipp') { if (c.db.get('SELECT 1 FROM listings WHERE id=? AND seller_id=?', d.l, c.user.id)) fail(403, 'Das ist deine eigene Uhr. Du kennst den Preis.'); v = int(c.b.wert, 1, 1e8, 'Tipp', 1); p = (Math.abs(v - d.p) / d.p) * 100; } else if (s.kind === 'quiz') { v = int(c.b.wert, 0, d.o.length - 1, 'Antwort', 1); p = v === d.r ? 1 : 0; } else { const n = c.db.get('SELECT COUNT(*) n FROM moves WHERE game_id=?', s.id).n; if (n >= 10) fail(409, 'Die Karten sind verteilt. Starte eine neue Runde.'); v = d.d.slice(n * 5, n * 5 + 5); p = werten(v).punkte; }
  if (!c.db.run('INSERT OR IGNORE INTO moves(game_id,user_id,val,score,created) VALUES(?,?,?,?,?)', s.id, c.user.id, JSON.stringify(v), p, c.now).changes) fail(409, 'Du bist in dieser Runde schon dabei.'); touch(c, s); if (s.kind === 'quiz' && p) beenden(c, s); return spielSicht(c, s.id);
}));
r('POST', '/spiel/:id/aufloesen', A, (c) => c.db.tx(() => { const s = c.db.get('SELECT * FROM games WHERE id=?', c.p.id) || fail(404, 'Diese Runde gibt es nicht mehr.'), m = member(c, s.group_id); if (s.user_id !== c.user.id && m.role === 'member') fail(403, 'Auflösen kann nur, wer die Runde gestartet hat.'); if (c.db.get('SELECT COUNT(*) n FROM moves WHERE game_id=?', s.id).n < 2) fail(400, 'Warte, bis mindestens zwei mitspielen.'); beenden(c, s); }));

/* ---------- Leben in der Gruppe ---------- */
const koepfe = (c, g, seit) => c.db.all('SELECT DISTINCT user_id u FROM chat WHERE group_id=? AND deleted=0 AND created>=?', g, seit).map((x) => x.u), tagAb = (c) => Date.parse(today(c.now)) - 36e5 * 2;
const heute = (c, g) => { const t = today(c.now); return new Set(c.db.all('SELECT user_id u,created t FROM chat WHERE group_id=? AND deleted=0 AND created>?', g, tagAb(c)).filter((x) => today(x.t) === t).map((x) => x.u)); };
export function leben(c, g) {
  const n = c.db.get("SELECT COUNT(*) n FROM members WHERE group_id=? AND status='active'", g).n, brauch = Math.min(n, n >= 6 ? 3 : 2), h = heute(c, g), tage = {}; for (const x of c.db.all('SELECT user_id u,created t FROM chat WHERE group_id=? AND created>? ORDER BY id DESC LIMIT 6000', g, c.now - 90 * DAY)) (tage[today(x.t)] ||= new Set()).add(x.u);
  let serie = 0; for (let i = h.size >= brauch ? 0 : 1; tage[today(c.now - i * DAY)]?.size >= Math.min(brauch, 2); i++) serie++;
  const w = koepfe(c, g, monday(c.now)), ziel = Math.min(12, Math.max(2, Math.ceil(n * .6))), i = (Math.floor(Date.parse(today(c.now)) / DAY) + Number(g)) % THEMEN.length;
  return { serie, heute: h.size, brauch, dabei: h.has(c.user.id), woche: Math.min(w.length, ziel), ziel, wDabei: w.includes(c.user.id), thema: i, neu: !c.db.get('SELECT 1 FROM chat WHERE group_id=? AND user_id=?', g, c.user.id) };
}
// Nach jeder eigenen Nachricht: erste des Tages zählt, und das Crew-Ziel belohnt alle, die diese Woche dabei waren
export function belebt(c, g) {
  give(c, c.user.id, 'chat', today(c.now)); const n = c.db.get("SELECT COUNT(*) n FROM members WHERE group_id=? AND status='active'", g).n; if (n < 3) return; const mo = monday(c.now), w = koepfe(c, g, mo), ziel = Math.min(12, Math.max(2, Math.ceil(n * .6)));
  if (w.length >= ziel && !c.db.get("SELECT 1 FROM aura WHERE user_id=? AND reason='crew' AND ref=?", c.user.id, `${g}:${today(mo)}`)) for (const u of w) give(c, u, 'crew', `${g}:${today(mo)}`);
}
r('POST', '/groups/:id/tippt', A, (c) => { member(c, c.p.id); c.db.run('UPDATE members SET typing=? WHERE group_id=? AND user_id=?', c.now, c.p.id, c.user.id); });
export const tippen = (c, g) => c.db.all(`SELECT ${USER} FROM members m JOIN users u ON u.id=m.user_id WHERE m.group_id=? AND m.status='active' AND m.typing>? AND m.user_id<>? LIMIT 3`, g, c.now - 6000, c.user.id).map((u) => pub(u).name);

/* ---------- Alle Chats auf einen Blick ---------- */
export function stuben(c, viel = 60) {
  return c.db.all("SELECT g.id,g.name,g.color,g.kind,g.access,g.film,g.emblem,m.last_read,m.muted,(SELECT COUNT(*) FROM members x WHERE x.group_id=g.id AND x.status='active') n FROM members m JOIN groups g ON g.id=m.group_id WHERE m.user_id=? AND m.status='active'", c.user.id).map(({ last_read, ...g }) => {
    const l = c.db.all(`SELECT k.id,k.text,k.image,k.created,k.user_id,k.game_id,k.deleted, ${USER} FROM chat k JOIN users u ON u.id=k.user_id WHERE k.group_id=? AND k.deleted=0 ORDER BY k.id DESC LIMIT 3`, g.id).map((x) => ({ id: x.id, text: x.text.slice(0, 160), bild: !!x.image, spiel: !!x.game_id, t: x.created, ich: x.user_id === c.user.id, wer: pub(x) })).reverse();
    return { ...g, letzte: l, neu: c.db.get('SELECT COUNT(*) n FROM (SELECT 1 FROM chat WHERE group_id=? AND id>? AND user_id<>? AND deleted=0 LIMIT 99)', g.id, last_read, c.user.id).n, da: c.db.get("SELECT COUNT(*) n FROM members WHERE group_id=? AND user_id<>? AND seen>?", g.id, c.user.id, c.now - 3e5).n, spiel: c.db.get('SELECT kind FROM games s WHERE group_id=? AND done=0 AND ends>? AND NOT EXISTS(SELECT 1 FROM moves WHERE game_id=s.id AND user_id=?) ORDER BY id DESC LIMIT 1', g.id, c.now, c.user.id)?.kind || null, heute: heute(c, g.id).size };
  }).sort((a, b) => (b.letzte.at(-1)?.t || 0) - (a.letzte.at(-1)?.t || 0)).slice(0, viel);
}
r('GET', '/stuben', A, (c) => ({ list: stuben(c) }));
export const anBord = (c) => c.db.all(`SELECT DISTINCT ${USER} FROM members a JOIN members m ON m.group_id=a.group_id AND m.status='active' JOIN users u ON u.id=m.user_id WHERE a.user_id=? AND a.status='active' AND m.user_id<>? AND m.seen>? LIMIT 4`, c.user.id, c.user.id, c.now - 3e5).map(pub);

/* ---------- Duell des Tages: zwei Uhren, eine Wahl ---------- */
export function wahl(c) {
  const day = today(c.now), alle = c.db.all("SELECT l.id,l.brand,l.price FROM listings l JOIN users u ON u.id=l.seller_id WHERE l.status='active' AND l.group_id IS NULL AND l.cat='uhr' AND u.suspended=0 ORDER BY l.id DESC LIMIT 200"); let p = c.db.get('SELECT a,b FROM wahlen WHERE day=?', day);
  if (!p) { if (alle.length < 2) return null; const h = [...day].reduce((a, x) => (a * 33 + x.charCodeAt(0)) >>> 0, 11), a = alle[h % alle.length], b = alle.filter((x) => x.brand !== a.brand).sort((x, y) => Math.abs(x.price - a.price) - Math.abs(y.price - a.price))[(h >>> 7) % 3] || alle.find((x) => x.id !== a.id); c.db.run('INSERT OR IGNORE INTO wahlen VALUES(?,?,?)', day, a.id, b.id); p = { a: a.id, b: b.id }; }
  const l = cards(c, c.db.all(`SELECT l.*, ${USER} FROM listings l JOIN users u ON u.id=l.seller_id WHERE l.id IN(?,?)`, p.a, p.b)), [a, b] = [p.a, p.b].map((i) => l.find((x) => x.id === i)); if (!a || !b) return null; const s = [0, 1].map((i) => c.db.get('SELECT COUNT(*) n FROM stimmen WHERE day=? AND side=?', day, i).n), mine = c.user ? c.db.get('SELECT side FROM stimmen WHERE day=? AND user_id=?', day, c.user.id)?.side ?? null : null;
  return { a, b, n: s[0] + s[1], mine, stand: mine == null ? null : s };
}
r('POST', '/wahl', A, (c) => { const w = wahl(c) || fail(404, 'Heute gibt es kein Duell.'); if (w.mine != null) fail(409, 'Du hast heute schon gewählt.'); c.db.run('INSERT OR IGNORE INTO stimmen VALUES(?,?,?)', today(c.now), c.user.id, int(c.b.s, 0, 1, 'Wahl', 1)); give(c, c.user.id, 'wahl', today(c.now)); return wahl(c); });
