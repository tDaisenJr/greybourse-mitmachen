import test from 'node:test';
import assert from 'node:assert/strict';
import { tr, load } from '../public/shared/i18n.js';
import list from '../public/shared/lang/en.js';
await load('en'); const en = (t) => tr(t, 'en');
test('Übersetzung: feste Texte, Muster, Zahlen', () => {
  assert.equal(en('Uhr verkaufen'), 'Sell a watch'); assert.equal(tr('Uhr verkaufen', 'de'), 'Uhr verkaufen');
  assert.equal(en('11.900 €'), '€11,900'); assert.equal(en('1,5 % pro Verkauf'), '1.5% per sale'); assert.equal(en('4,5 von 5'), '4.5 out of 5');
  assert.equal(en('Kaya hat dich in „Kaminzimmer“ erwähnt'), 'Kaya mentioned you in “Kaminzimmer”');
  assert.equal(en('Preis gesenkt: Omega Speedmaster jetzt 5.350 €'), 'Price reduced: Omega Speedmaster now €5,350');
  assert.equal(en('Bis Anker fehlen noch 12 Aura.'), '12 Aura to go until Anchor.');
  assert.equal(en('310.30.42.50.01.001'), '310.30.42.50.01.001'); // Referenzen bleiben, wie sie sind
});
test('Wörterbuch: jede Übersetzung nutzt dieselben Platzhalter und ist gefüllt', () => {
  const n = (s) => (s.match(/\{\d*\}/g) || []).length; for (const [de, x] of list) { assert.ok(x.trim(), de); assert.equal(n(x), n(de), de); }
});
