import test from 'node:test'; import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { openDb, makeEnv } from '../src/node-env.js'; import { handle } from '../src/api.js'; import { seed } from '../src/seed.js'; import { deuten, berichtigt } from '../public/shared/suche.js';
const dir = mkdtempSync(join(tmpdir(), 's-')), db = openDb(join(dir, 'x.db')), env = makeEnv(db, dir, { baseUrl: 'http://localhost', demo: true, openMarket: true }); await seed(db, env);
const get = (path, query) => handle(db, env, { method: 'GET', path, query }), suche = async (q, mehr) => (await get('/listings', { q, ...mehr })).list;

test('Suche versteht Preise, Baujahr und Lieferumfang', () => {
  const f = (q) => { const { pmin, pmax, ymin, ymax, set } = deuten(q); return [pmin, pmax, ymin, ymax, set].map((x) => x ?? 0); };
  assert.deepEqual(f('Rolex bis 9,5k full set'), [0, 9500, 0, 0, 1]); assert.deepEqual(f('5-10k'), [5000, 10000, 0, 0, 0]); assert.deepEqual(f('ab 2015 bis 6.000 €'), [0, 6000, 2015, 0, 0]);
  assert.deepEqual(f('bis 2000 €'), [0, 2000, 0, 0, 0]); assert.deepEqual(f('bis 2000'), [0, 0, 0, 2000, 0]); assert.deepEqual(f('5711/1A-010'), [0, 0, 0, 0, 0]); assert.deepEqual(f('mit Box und Papieren'), [0, 0, 0, 0, 1]);
  assert.deepEqual(f('bis 1,5k'), [0, 1500, 0, 0, 0]); assert.deepEqual(f(''), [0, 0, 0, 0, 0]);
});
test('Tippfehler werden berichtigt, richtige Wörter bleiben', () => {
  assert.equal(berichtigt('Submarnier'), 'Submariner'); assert.equal(berichtigt('rolxe'), 'Rolex'); assert.equal(berichtigt('Nautlius'), 'Nautilus');
  for (const w of ['Submariner', 'Subma', 'Gangschein', 'Leder', 'schwarz', 'München', 'Hamburg', 'Handaufzug', 'Automatik', 'poliert', 'Stahl', 'grün']) assert.equal(berichtigt(w), '', w);
});
test('Treffer mit Spitznamen, Kürzel, Tippfehler, Ort und Preis', async () => {
  const sub = await suche('Submariner'); assert.ok(sub.length); assert.deepEqual((await suche('submarnier')).map((x) => x.id), sub.map((x) => x.id));
  assert.ok((await suche('speedy')).every((x) => /Speedmaster/.test(x.model))); assert.ok((await suche('speedy')).length); assert.ok((await suche('ap')).every((x) => x.brand === 'Audemars Piguet'));
  const b = await suche('rolex bis 10k'); assert.ok(b.every((x) => x.brand === 'Rolex' && x.price <= 10000)); assert.ok((await suche('hamburg')).some((x) => x.city === 'Hamburg'));
  assert.ok((await suche('rolex bis 10k', { pmax: '99999' })).length > b.length, 'Der Filter daneben gilt zuerst');
  assert.equal((await suche("100%' OR 1=1 --")).length, 0);
});
test('Vorschläge nennen Modell, Anzahl und günstigsten Preis', async () => {
  const r = await get('/vorschlag', { q: 'rolex sub bis 90k' }); assert.equal(r.zusatz, 'bis 90k'); assert.ok(r.list.length && r.list.every((x) => x.brand === 'Rolex' && x.n > 0 && x.ab > 0));
  assert.ok((await get('/vorschlag', { q: '1266' })).list.every((x) => x.ref)); assert.deepEqual((await get('/vorschlag', { q: 'r' })).list, []);
});
