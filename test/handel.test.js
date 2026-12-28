import test from 'node:test'; import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { openDb, makeEnv } from '../src/node-env.js'; import { handle } from '../src/api.js'; import { seed } from '../src/seed.js';
const dir = mkdtempSync(join(tmpdir(), 'h-')), db = openDb(join(dir, 'x.db')), env = makeEnv(db, dir, { baseUrl: 'http://localhost', demo: true, openMarket: true }); await seed(db, env);
const als = async (m) => { const token = m && (await handle(db, env, { method: 'POST', path: '/login', body: { email: m + '@demo.test', password: 'unruh-demo' } })).token; return (path, query = {}) => handle(db, env, { method: 'GET', path, query, token }); };
const gast = await als(), mira = await als('sammlerin'), neu = await als('neu');
test('Handelsseite: Gäste sehen Zahlen und Uhren, aber keine Bekanntschaften', async () => {
  const r = await gast('/handel'); assert.equal(r.bekannt.length, 0); assert.ok(r.neu.length && r.neu.every((l) => l.bezug === null && !l.group_id)); assert.equal(r.zahlen.uhren, (await gast('/listings')).total);
  for (const l of r.tief) assert.ok(l.verlauf.at(-1)[1] < l.verlauf.at(-2)[1]);
});
test('Uhren von Bekannten: nie eigene, immer mit Bezug, Clubuhren nur für Mitglieder', async () => {
  const r = await mira('/handel'), ich = (await mira('/config')).user.id; assert.ok(r.bekannt.length); assert.ok(r.bekannt.every((l) => l.seller.id !== ich && (l.bezug || l.group_id)));
  const id = r.bekannt[0].id; db.run("INSERT INTO groups(name,created) VALUES('Geheim',1)"); const g = db.get("SELECT id FROM groups WHERE name='Geheim'").id; db.run('UPDATE listings SET group_id=? WHERE id=?', g, id);
  assert.ok(!(await mira('/handel')).bekannt.some((l) => l.id === id)); assert.ok(!JSON.stringify(await neu('/handel')).includes('Geheim'));
});
test('Privates Profil verrät keinen gemeinsamen Club', async () => {
  const l = (await mira('/handel')).bekannt.find((x) => x.bezug?.k === 'club'); assert.ok(l); db.run('UPDATE users SET privat=1 WHERE id=?', l.seller.id);
  const r = await mira('/handel'); assert.ok([...r.bekannt, ...r.neu].filter((x) => x.seller.id === l.seller.id).every((x) => x.bezug?.k !== 'club'));
});
