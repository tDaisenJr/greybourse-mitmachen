import test from 'node:test'; import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { openDb, makeEnv } from '../src/node-env.js'; import { handle } from '../src/api.js'; import { seed, DEMO_PASS } from '../src/seed.js'; import { werten } from '../src/runde.js';
const dir = mkdtempSync(join(tmpdir(), 'r-')), db = openDb(join(dir, 'x.db')), env = makeEnv(db, dir, { baseUrl: 'http://x', demo: true }); env.mail = () => {}; env.push = () => {}; await seed(db, env);
const als = async (n) => { const { token } = await handle(db, env, { method: 'POST', path: '/login', body: { email: n + '@demo.test', password: DEMO_PASS } }); return (method, path, body, query = {}) => handle(db, env, { method, path, body, token, query }); };
const du = await als('haendler'), mira = await als('sammlerin'), neu = await als('neu'), G = 3, aura = (r, u) => db.get('SELECT COUNT(*) n FROM aura WHERE reason=? AND user_id=?', r, u).n, id = (n) => db.get('SELECT id FROM users WHERE email=?', n + '@demo.test').id;
const K = (s) => s.split(' ').map((x) => '23456789TJQKA'.indexOf(x[0]) + 13 * 'shdc'.indexOf(x[1]));
test('Poker: die Hände stehen in der richtigen Reihenfolge', () => {
  const l = ['2s 4h 6d 8c Ks', '2s 4h 6d 8c As', '2s 2h 6d 8c Ks', 'As Ah 3d 4c 5s', '2s 2h 3d 3c 4s', '2s 2h 2d 3c 4s', 'As 2h 3d 4c 5s', '2s 3h 4d 5c 6s', 'Ts Jh Qd Kc As', '2s 4s 6s 8s Ts', '2s 2h 2d 3c 3s', '3s 3h 3d 2c 2s', '2s 2h 2d 2c 3s', 'Ah 2h 3h 4h 5h', '2s 3s 4s 5s 6s', 'Ts Js Qs Ks As'].map((x) => werten(K(x)).punkte);
  assert.deepEqual(l, [...l].sort((a, b) => a - b)); assert.equal(new Set(l).size, l.length);
  assert.ok(werten(K('9s 9h Ad 3c 2s')).punkte > werten(K('9d 9c Kd Qc Js')).punkte); assert.equal(werten(K('Ts Js Qs Ks As')).art, 9);
});
test('Preis-Tipp: Preis bleibt bis zum Auflösen geheim, der nächste gewinnt', async () => {
  const s = db.get("SELECT * FROM games WHERE kind='tipp'"), p = `/spiel/${s.id}`; const v = await du('POST', p, { wert: 27800 }); assert.equal(v.uhr.price, undefined); assert.equal(v.uhr.id, undefined); assert.ok(v.spieler.every((x) => x.tipp === undefined)); assert.equal(v.mine, 27800); assert.ok(v.uhr.city);
  await assert.rejects(du('POST', p, { wert: 1000 }), /schon dabei/); db.run("UPDATE members SET role='member' WHERE group_id=? AND user_id=?", G, id('haendler')); await assert.rejects(du('POST', p + '/aufloesen'), /gestartet/); await assert.rejects(neu('POST', p, { wert: 5 }), /kein Mitglied/);
  db.run('UPDATE games SET ends=1 WHERE id=?', s.id); const m = (await du('GET', `/groups/${G}/chat`)).list.find((x) => x.spiel?.id === s.id).spiel; assert.equal(m.done, true); assert.equal(m.sieger, id('haendler')); assert.equal(m.uhr.price, 27900); assert.equal(aura('runde', id('haendler')), 1);
});
test('Poker und Quiz im Chat: ein Sieger, eine Runde je Art, Siegprämie einmal am Tag', async () => {
  const { id: a } = await du('POST', `/groups/${G}/spiel`, { kind: 'poker' }); await assert.rejects(mira('POST', `/groups/${G}/spiel`, { kind: 'poker' }), /läuft hier schon/); await du('POST', `/spiel/${a}`); await assert.rejects(du('POST', `/spiel/${a}/aufloesen`), /mindestens zwei/); const x = await mira('POST', `/spiel/${a}`), alle = x.spieler.flatMap((s) => s.karten); assert.equal(new Set(alle).size, 10); await du('POST', `/spiel/${a}/aufloesen`);
  const { id: q } = await du('POST', `/groups/${G}/spiel`, { kind: 'quiz' }), d = JSON.parse(db.get('SELECT data FROM games WHERE id=?', q).data); const f = await mira('POST', `/spiel/${q}`, { wert: (d.r + 1) % d.o.length }); assert.equal(f.done, false); assert.equal(f.right, d.r); const g = await du('POST', `/spiel/${q}`, { wert: d.r }); assert.equal(g.sieger, id('haendler')); assert.equal(aura('runde', id('haendler')), 1);
  await assert.rejects(neu('POST', `/groups/${G}/spiel`, { kind: 'quiz' }), /kein Mitglied/);
});
test('Belohnt wird Dabeisein, nicht die Zahl der Nachrichten', async () => {
  const t = Date.now(); await du('POST', `/groups/${G}/chat`, { text: 'Eins' }); await du('POST', `/groups/${G}/chat`, { text: 'Zwei' }); assert.equal(aura('chat', id('haendler')), 1); assert.ok(aura('crew', id('haendler')) <= 1);
  const l = (await du('GET', `/groups/${G}/chat`)).leben; assert.ok(l.heute >= 1 && l.dabei && !l.neu); assert.ok(Date.now() - t < 5000); const s = (await du('GET', '/stuben')).list; assert.equal(s[0].id, G); assert.ok((await neu('GET', '/stuben')).list.every((x) => x.id !== G));
});
test('Duell des Tages: eine Stimme, Ergebnis erst nach der Wahl, Gäste sehen keinen Stand', async () => {
  const w = (await du('GET', '/start')).wahl; assert.equal(w.stand, null); assert.ok(w.a.city && w.b.city && w.a.id !== w.b.id); const n = await du('POST', '/wahl', { s: 1 }); assert.deepEqual(n.stand, [0, 1]); await assert.rejects(du('POST', '/wahl', { s: 0 }), /schon gewählt/); env.openMarket = true; const g = (await handle(db, env, { method: 'GET', path: '/start', query: {} })).wahl; assert.equal(g.stand, null); await assert.rejects(handle(db, env, { method: 'POST', path: '/wahl', body: { s: 0 }, query: {} }));
});
test('Gaudi Card: Umsatz nach Wochen und Monaten geht auf und zeigt nur Eigenes', async () => {
  const b = await du('GET', '/aura/bilanz'), u = id('haendler'); assert.equal(b.verkauft.monate.p.length, 12); assert.equal(b.verkauft.wochen.p.length, 12); assert.equal(b.verkauft.eur, db.get("SELECT SUM(amount) n FROM orders WHERE seller_id=? AND status='received'", u).n);
  const m = b.verkauft.monate; assert.equal(m.p.reduce((s, x) => s + x.eur, 0), db.get("SELECT SUM(amount) n FROM orders WHERE seller_id=? AND status='received' AND updated>=?", u, m.p[0].von).n); assert.ok(b.inserate.length && b.inserate.every((x) => x.city && db.get('SELECT seller_id s FROM listings WHERE id=?', x.id).s === u));
});
