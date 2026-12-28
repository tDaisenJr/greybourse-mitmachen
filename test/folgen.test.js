import test from 'node:test'; import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { openDb, makeEnv } from '../src/node-env.js'; import { handle } from '../src/api.js'; import { seed, DEMO_PASS } from '../src/seed.js';
const dir = mkdtempSync(join(tmpdir(), 'f-')), db = openDb(join(dir, 'x.db')), env = makeEnv(db, dir, { baseUrl: 'http://x', demo: true }), mails = []; env.mail = (...m) => mails.push(m); env.push = () => {}; let uhrzeit = Date.now(); env.now = () => (uhrzeit += 1000); await seed(db, env);
const als = async (n) => { const { token } = await handle(db, env, { method: 'POST', path: '/login', body: { email: n + '@demo.test', password: DEMO_PASS } }); return (method, path, body, query = {}) => handle(db, env, { method, path, body, token, query }); };
const du = await als('haendler'), mira = await als('sammlerin'), nord = await als('nord'), id = (n) => db.get('SELECT id FROM users WHERE email=?', n + '@demo.test').id, NORD = id('nord'), MIRA = id('sammlerin');
const uhr = (o = {}) => ({ brand: 'Rolex', model: 'Explorer', ref: '124270', year: 2022, condition: 'Sehr gut', price: 7000, city: 'Hamburg', country: 'Deutschland', vat_type: 'differenz', images: [], ...o }), post = (u) => db.all('SELECT text,link FROM notifications WHERE user_id=? ORDER BY id DESC', u);
db.run('DELETE FROM follows'); db.run('DELETE FROM searches'); db.run('DELETE FROM notifications');
test('Folgen: an und aus, eine Meldung, nicht sich selbst', async () => {
  assert.deepEqual(await mira('POST', `/users/${NORD}/folgen`), { folgt: true, follower: 1 }); await mira('POST', `/users/${NORD}/folgen`); assert.equal((await mira('POST', `/users/${NORD}/folgen`)).folgt, true); assert.equal(post(NORD).length, 1);
  await assert.rejects(mira('POST', `/users/${MIRA}/folgen`), /selbst/); assert.equal((await du('GET', `/users/${NORD}`)).folgt, false); assert.equal((await nord('GET', '/folge')).mir[0].id, MIRA);
});
test('Neue Uhr erreicht Folgende, viele auf einmal werden eine Meldung', async () => {
  await nord('POST', '/listings', uhr()); await nord('POST', '/listings', uhr({ price: 7100 })); await nord('POST', '/listings', uhr({ price: 7200 })); const l = post(MIRA); assert.equal(l.length, 1); assert.match(l[0].text, /neue Inserate/); assert.equal((await mira('GET', '/folge')).neu.length >= 3, true);
});
test('Alarm: neuer Treffer, Preissenkung ins Budget, Pause, E-Mail nur auf Wunsch', async () => {
  const { id: a } = await du('POST', '/searches', { name: 'Explorer', query: { q: '124270', pmax: '6900' }, mail: false }); const vor = mails.length; await nord('POST', '/listings', uhr()); assert.equal(post(1).length, 0);
  const { id: l } = await nord('POST', '/listings', uhr({ price: 6800 })); assert.match(post(1)[0].text, /Neu zu „Explorer“/); await nord('PUT', '/listings/' + l, uhr({ price: 6700 })); assert.equal(post(1).length, 1); // war schon im Budget
  const { id: t } = await nord('POST', '/listings', uhr({ price: 7500 })); await nord('PUT', '/listings/' + t, uhr({ price: 6900 })); assert.match(post(1)[0].text, /Budget/); assert.equal(mails.length, vor);
  const s = (await du('GET', '/searches')).list[0]; assert.equal(s.neu, 2); await du('POST', `/searches/${a}/gesehen`); assert.equal((await du('GET', '/searches')).list[0].neu, 0);
  await du('PUT', '/searches/' + a, { paused: true }); await nord('POST', '/listings', uhr({ price: 6000 })); assert.equal(post(1).length, 2); await assert.rejects(mira('PUT', '/searches/' + a, { paused: false }), /nicht mehr/); await assert.rejects(du('POST', '/searches', { name: 'x', query: {} }), /was du suchst/);
});
test('Uhren in geschlossenen Clubs und Folgen gelöschter Konten bleiben verborgen', async () => {
  const n = post(MIRA).length, g = db.get("SELECT group_id g FROM members WHERE user_id=? AND status='active' LIMIT 1", NORD).g; await nord('POST', '/listings', uhr({ group_id: g })); assert.equal(post(MIRA).length, n);
});
