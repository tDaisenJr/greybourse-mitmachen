import test from 'node:test'; import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { openDb, makeEnv } from '../src/node-env.js'; import { handle } from '../src/api.js'; import { seed, DEMO_PASS } from '../src/seed.js';
import { umsatzAura } from '../public/shared/aura.js';
const dir = mkdtempSync(join(tmpdir(), 'b-')), db = openDb(join(dir, 'x.db')), env = makeEnv(db, dir, { baseUrl: 'http://x', demo: true }); env.mail = () => {}; env.push = () => {}; await seed(db, env);
const als = async (n) => { const { token } = await handle(db, env, { method: 'POST', path: '/login', body: { email: n + '@demo.test', password: DEMO_PASS } }); return (method, path, body) => handle(db, env, { method, path, body, token, query: {} }); };
const du = await als('haendler'), mira = await als('sammlerin'), neu = await als('neu');
test('Kontoauszug: Guthaben ist Gesammeltes minus Eingelöstes, die Buchungen gehen auf', async () => {
  const a = await du('GET', '/aura'); assert.equal(a.total - a.wallet.spent, a.wallet.balance); assert.equal(a.buch[0].s, a.wallet.balance); assert.equal(a.buch.reduce((s, x) => s + x.p, 0), a.wallet.balance);
  assert.equal(a.quellen.reduce((s, x) => s + x.n, 0), a.total); assert.equal(a.wochen.length, 12);
});
test('Prämien: kosten Guthaben, nie den Rang, und nur mit Deckung', async () => {
  const v = await du('GET', '/aura/karte'); await du('POST', '/aura/praemie', { kind: 'motiv', ref: 'poker' }); const n = await du('GET', '/aura/karte');
  assert.equal(n.total, v.total); assert.equal(n.wallet.balance, v.wallet.balance - 60); assert.equal(n.motiv, 'poker');
  await assert.rejects(du('POST', '/aura/praemie', { kind: 'motiv', ref: 'poker' }), /schon/); await assert.rejects(du('PUT', '/aura/motiv', { motiv: 'salon' }), /noch nicht/); await du('PUT', '/aura/motiv', { motiv: 'guilloche' });
  await assert.rejects(neu('POST', '/aura/praemie', { kind: 'reserve' }), /einlösbare Aura/);
});
test('Schaufenster: nur die eigene, öffentliche Uhr, eine zur Zeit', async () => {
  const fremd = (await handle(db, env, { method: 'GET', path: '/listings', query: {} , token: undefined }).catch(() => null)); void fremd;
  const mein = db.get("SELECT id FROM listings WHERE seller_id=1 AND status='active' AND group_id IS NULL").id, anders = db.get("SELECT id FROM listings WHERE seller_id<>1 AND status='active'").id;
  await assert.rejects(du('POST', '/aura/praemie', { kind: 'fenster', ref: anders }), /Wähle eine Uhr/); await du('POST', '/aura/praemie', { kind: 'fenster', ref: mein });
  assert.ok((await du('GET', '/schaufenster')).list.some((x) => x.id === mein)); await assert.rejects(du('POST', '/aura/praemie', { kind: 'fenster', ref: mein }), /schon eine Uhr/);
});
test('Umsatz-Aura: gedeckelt pro Handel und in 30 Tagen, beide Seiten bekommen sie einmal', async () => {
  assert.equal(umsatzAura(499), 0); assert.equal(umsatzAura(10400), 20); assert.equal(umsatzAura(900000), 50);
  const o = db.get("SELECT id FROM orders WHERE status='shipped' AND buyer_id=1").id, vor = (await du('GET', '/aura')).total; await du('POST', `/orders/${o}`, { action: 'received' }); const x = db.all("SELECT * FROM aura WHERE reason='umsatz' AND ref=?", String(o)); assert.equal(x.length, 2); assert.equal(x[0].points, 11); assert.ok((await du('GET', '/aura')).total > vor);
});
test('Gangreserve überbrückt drei Tage, danach beginnt die Serie neu', async () => {
  const tag = (n) => new Date(Date.now() - n * 864e5).toLocaleDateString('en-CA', { timeZone: 'Europe/Berlin' });
  db.run("UPDATE users SET streak=9,last_day=?,reserven=1,reserve_day=? WHERE id=1", tag(4), tag(5)); assert.equal((await du('GET', '/today')).streak, 10); assert.equal(db.get('SELECT reserven FROM users WHERE id=1').reserven, 0);
  db.run("UPDATE users SET last_day=?,reserven=1 WHERE id=1", tag(6)); assert.equal((await du('GET', '/today')).streak, 1); assert.equal(db.get('SELECT reserven FROM users WHERE id=1').reserven, 1);
});
test('Marktzahlen verraten nichts aus geschlossenen Clubs', async () => { const m = await mira('GET', '/markt-zahlen'); assert.equal(m.n, db.get("SELECT COUNT(*) n FROM listings WHERE status IN('active','reserved') AND group_id IS NULL AND cat='uhr'").n); });
test('Startseite: Tafel, Uhr des Tages und Welten nur aus öffentlichen Inseraten', async () => {
  const s = await du('GET', '/start'), zu = new Set(db.all('SELECT id FROM listings WHERE group_id IS NOT NULL').map((x) => x.id)); assert.ok(s.tag.city && s.puls.length >= 4); assert.ok(s.puls.every((x) => !zu.has(x.id) && x.city)); assert.equal(new Set(s.puls.filter((x) => x.k !== 'weg').map((x) => x.id)).size, s.puls.filter((x) => x.k !== 'weg').length);
  assert.equal(s.tag.id, (await mira('GET', '/start')).tag.id); for (const w of s.welten) assert.ok(w.n > 0, w.k);
  const l = await handle(db, env, { method: 'GET', path: '/listings', query: { welt: 'see' }, token: (await handle(db, env, { method: 'POST', path: '/login', body: { email: 'neu@demo.test', password: DEMO_PASS } })).token }); assert.ok(l.total >= s.welten.find((x) => x.k === 'see').n);
});
test('Fundstücke zählen einmal, der Kompass kommt erst mit allen zehn', async () => {
  const { FUNDE } = await import('../public/shared/aura.js'), k = Object.keys(FUNDE), a = (await neu('GET', '/aura')).total; assert.deepEqual(await neu('POST', '/funde', { k: k[0] }).then(({ neu: n, n: z }) => [n, z]), [true, 1]); assert.equal((await neu('POST', '/funde', { k: k[0] })).neu, false); await assert.rejects(neu('POST', '/funde', { k: 'erfunden' }));
  await assert.rejects(neu('PUT', '/aura/motiv', { motiv: 'kompass' }), /noch nicht/); for (const x of k.slice(1)) await neu('POST', '/funde', { k: x }); await neu('PUT', '/aura/motiv', { motiv: 'kompass' }); assert.equal((await neu('GET', '/aura')).total, a + 30);
});
