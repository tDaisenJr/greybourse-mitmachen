// Gemeinsame Bausteine der Geschäftslogik
export class Err extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const fail = (s, m) => { throw new Err(s, m); };
const DAY = 864e5;
import { tr, load } from '../public/shared/i18n.js';
await load('en'); // E-Mails und Mitteilungen gehen in der Sprache des Empfängers raus
export { fail, str, num, int, one, flag, routes, r, A, D, ADM, DAY, notify, USER, PRIVAT, istPrivat, SICHT, pub, slim, image, euro };
const euro = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, '.') + ' €';

const str = (v, max, label, req) => {
  const s = String(v ?? '').trim();
  if (req && !s) fail(400, `${label} fehlt.`);
  if (s.length > max) fail(400, `${label} ist zu lang (höchstens ${max} Zeichen).`);
  return s;
};
const num = (v, min, max, label, req) => {
  if (v === '' || v == null) { if (req) fail(400, `${label} fehlt.`); return null; }
  const n = Number(v); if (!Number.isFinite(n) || n < min || n > max) fail(400, `${label} ist ungültig.`);
  return n;
};
const int = (...a) => { const n = num(...a); return n == null ? null : Math.round(n); };
const one = (v, list, label) => list.includes(v) ? v : fail(400, `${label} ist ungültig.`);
const flag = (v) => (v === true || v === 1 || v === '1' || v === 'on' ? 1 : 0);

const routes = [];
const r = (method, path, opt, fn) => routes.push({ method, opt, fn, keys: (path.match(/:\w+/g) || []).map((k) => k.slice(1)),
  re: new RegExp('^' + path.replace(/:\w+/g, '([^/]+)') + '$') });
const A = { auth: 1 }, D = { auth: 1, dealer: 1 }, ADM = { auth: 1, admin: 1 };

const notify = (c, userId, text, link, mail) => {
  if (!userId || userId === c.user?.id) return;
  c.db.run('INSERT INTO notifications(user_id,text,link,created) VALUES(?,?,?,?)', userId, text, link, c.now);
  const u = c.db.get('SELECT email,lang FROM users WHERE id=? AND deleted=0', userId); if (!u) return;
  const t = tr(text, u.lang || 'de'); c.env.push?.(userId, { text: t, link });
  if (mail) c.env.mail(u.email, t, `${t}\n\n${tr('Ansehen', u.lang || 'de')}: ${c.env.baseUrl}/#${link}`);
};
// Eine Bewertung ist sichtbar, wenn beide Seiten bewertet haben oder 14 Tage vergangen sind. So bewertet niemand aus Rache.
const SICHT = "(offen=1 OR created<(CAST(strftime('%s','now') AS INTEGER)-1209600)*1000)";
const USER = `u.id uid, u.name uname, u.company, u.city ucity, u.country ucountry, u.dealer, u.aura, u.photo uphoto, u.created ucreated, COALESCE(u.privat,u.admin) upriv,
  (SELECT ROUND(AVG(stars),1) FROM reviews WHERE target_id=u.id AND ${SICHT}) rating, (SELECT COUNT(*) FROM reviews WHERE target_id=u.id AND ${SICHT}) nrating`;
// Privates Profil: Andere bekommen nur Namen und Bild, alles andere verlässt den Server nicht. Für die Verwaltung ist das voreingestellt.
const PRIVAT = 'COALESCE(u.privat,u.admin)=1', istPrivat = (u) => !!(u.privat ?? u.admin);
const pub = (x) => x.upriv ? { id: x.uid, name: x.uname, person: x.uname, city: '', country: '', dealer: false, since: null, aura: 0, photo: x.uphoto || '', rating: null, nrating: 0, privat: true } : ({ id: x.uid, name: x.dealer === 'verified' && x.company ? x.company : x.uname, person: x.uname, city: x.ucity, country: x.ucountry, dealer: x.dealer === 'verified', since: x.ucreated, aura: x.aura || 0, photo: x.uphoto || '', rating: x.rating, nrating: x.nrating });
const image = (c, v) => { const s = str(v, 400, 'Bild'); return s && !c.env.okImage(s) ? fail(400, 'Bild ist ungültig.') : s; };
const slim = ({ uid, uname, uphoto, upriv, company, ucity, ucountry, dealer, ucreated, rating, nrating, nref, aura, ...l }) => l;
