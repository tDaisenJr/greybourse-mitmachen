import test from 'node:test'; import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { openDb, makeEnv } from '../src/node-env.js'; import { makeServer } from '../src/http.js'; import { seed, DEMO_PASS } from '../src/seed.js';
import { parseStock } from '../public/shared/table.js'; import { parseOffers } from '../public/shared/parser.js'; import { UHRPREISE, QUELLEN, vpi, mitInflation } from '../public/shared/preise.js'; import { ausRss, ausGdelt, aufnehmen, marken, rubrik, kursMerken, zeitungStand } from '../src/zeitung.js'; import { faellig } from '../src/aussen.js'; import { passt, bleibt, hoechstens } from '../public/shared/passt.js';
const dir = mkdtempSync(join(tmpdir(), 'u-')), db = openDb(join(dir, 'x.db')), env = makeEnv(db, dir, { baseUrl: 'http://localhost', demo: true });
let mails = []; env.mail = (...m) => mails.push(m);
await seed(db, env);
const srv = makeServer(db, env, { limits: false }); await new Promise((r) => srv.listen(0, r)); const base = 'http://127.0.0.1:' + srv.address().port;
test.after(() => { srv.close(); srv.closeAllConnections(); });
const client = () => { let cookie = ''; return async (method, path, body, want = 200) => {
  const r = await fetch(base + '/api' + path, { method, headers: { 'x-app': '1', cookie, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0]; const j = await r.json(); assert.equal(r.status, want, `${method} ${path}: ${JSON.stringify(j)}`); return j; }; };
const login = async (e) => { const c = client(); await c('POST', '/login', { email: e + '@demo.test', password: DEMO_PASS }); return c; };
const du = await login('haendler'), mira = await login('sammlerin'), admin = await login('admin'), kaya = await login('kaya'), nord = await login('nord'), alp = await login('alp'), tom = await login('tom');

test('Videos kommen in Stücken, sonst spielt das iPhone sie nicht ab', async () => {
  const u = base + '/film/club.mp4', a = await fetch(u, { headers: { range: 'bytes=0-1' } }), g = Number(a.headers.get('content-range').split('/')[1]);
  assert.equal(a.status, 206); assert.equal(a.headers.get('content-type'), 'video/mp4'); assert.equal((await a.arrayBuffer()).byteLength, 2);
  const e = await fetch(u, { headers: { range: 'bytes=-10' } }); assert.equal(e.headers.get('content-range'), `bytes ${g - 10}-${g - 1}/${g}`); assert.equal((await e.arrayBuffer()).byteLength, 10);
  assert.equal((await fetch(u, { headers: { range: `bytes=${g}-` } })).status, 416); const v = await fetch(u); assert.equal(v.status, 200); assert.equal((await v.arrayBuffer()).byteLength, g);
});
test('Händlersprache: WTB, NTQ, Spitznamen, Baujahr, Budget, Fremdwährung', () => {
  const p = (t) => parseOffers(t)[0], a = p('WTB Batman ab 2021 full set bis 13.500€, Kunde wartet'); assert.deepEqual([a.type, a.ref, a.year, a.year_max, a.price, a.box, a.papers, a.firm, a.kunde], ['buy', '126710BLNR', 2021, null, 13500, 1, 1, 'fest', 1]);
  const b = p('NTQ 5711/1A 2019-2021 full set'); assert.deepEqual([b.type, b.model, b.year, b.year_max, b.firm], ['buy', 'Nautilus', 2019, 2021, 'frage']); assert.equal(p('WTB 116610LV bis 2018').year_max, 2018); assert.equal(p('WTB 116610LV bis 2018').price, null);
  const c = p('WTS 126610LN BNIB 11/2024 $13,200 net'); assert.deepEqual([c.type, c.price, c.cur, c.fremd, c.year], ['sell', null, 'USD', 13200, 2024]); assert.equal(p('WTB 116500LN white dial 24k').dial, 'Weiß'); assert.equal(parseOffers('Treffen wir uns 2024 wieder?').length, 0);
});
test('Gesuch und Uhr: Familie, Budget, Baujahr, Lieferumfang', () => {
  const g = { brand: 'Patek Philippe', ref: '5711/1A', price: 90000, year: 2019, box: 1, papers: 1 }, u = { brand: 'Patek Philippe', ref: '5711/1A-010', price: 89000, year: 2020, box: 1, papers: 1 };
  assert.deepEqual(passt(g, u), { ok: true, aber: [] }); assert.equal(passt(g, { ...u, price: 95000 }).aber[0][0], 'preis'); assert.equal(passt(g, { ...u, price: 120000 }), null); assert.deepEqual(passt(g, { ...u, papers: 0, year: 2017 }).aber.map((x) => x[0]), ['alt', 'set']); assert.equal(passt(g, { ...u, ref: '5167A-001' }), null);
  assert.equal(bleibt(14500, hoechstens(14500, 1000)) >= 1000, true); assert.equal(bleibt(1000, 1200), -200);
});
test('Kundenauftrag: Kunde und Kundenpreis bleiben geheim, Lager bekommt still Bescheid, Annahme reserviert die Uhr', async () => {
  const nid = db.get("SELECT id FROM users WHERE company LIKE 'Nordlicht%'").id;
  const lid = Number(db.run("INSERT INTO listings(seller_id,cat,brand,model,ref,nref,year,condition,box,papers,price,city,country,status,created,updated) VALUES(?,'uhr','Rolex','Sky-Dweller','336934','336934',2024,'Sehr gut',1,1,15000,'Hamburg','Deutschland','draft',1,1)", nid).id ?? db.get("SELECT MAX(id) i FROM listings").i);
  const r = await du('POST', '/trades', { groups: [1], hours: 168, items: [{ type: 'buy', brand: 'Rolex', model: 'Sky-Dweller', ref: '336934', year: 2023, box: 1, papers: 1, price: 15500, firm: 'fest', client: 'Geheimer Kunde', client_price: 17000 }] }), id = r.ids[0];
  assert.ok(!JSON.stringify(r).includes('Hamburg') && !r.matches.length, 'Entwurf eines Kollegen wird nicht verraten'); const n = db.get('SELECT text,link FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 1', nid); assert.ok(n.text.includes('aus deinem Lager')); assert.equal(n.link, 'deal-' + id);
  for (const p of ['/trades', '/trades/' + id, '/trades?passt=1']) { const x = await nord('GET', p), l = x.list || [x]; assert.ok(!JSON.stringify(x).includes('Geheimer'), p); assert.ok(l.every((t) => t.mine || !('client' in t || 'client_price' in t)), p); }
  assert.ok((await nord('GET', '/trades?passt=1')).list.some((x) => x.id === id && x.hab === 1)); const y = await nord('GET', '/trades/' + id); assert.equal(y.lager[0].id, lid);
  await alp('POST', `/trades/${id}/bids`, { amount: 15100, listing: lid }, 404); await nord('POST', `/trades/${id}/bids`, { amount: 15200, listing: lid }); await alp('POST', `/trades/${id}/bids`, { amount: 15900, year: 2022, box: 1 });
  const m = await du('GET', '/trades/' + id), [g, a] = [m.bids.find((b) => b.amount === 15200), m.bids.find((b) => b.amount === 15900)]; assert.equal(m.client, 'Geheimer Kunde'); assert.equal(g.rest, bleibt(17000, 15200)); assert.deepEqual(g.aber, []); assert.equal(a.ueber, 400); assert.deepEqual(a.aber.map((x) => x[0]), ['alt', 'set']);
  const { order } = await du('POST', '/bids/' + g.id, { action: 'accept' }), st = () => db.get('SELECT status s FROM listings WHERE id=?', lid).s; assert.equal(st(), 'reserved'); assert.ok(!JSON.stringify(await nord('GET', '/trades/' + id)).includes('Geheimer')); await du('POST', '/orders/' + order, { action: 'cancel' }); assert.equal(st(), 'draft');
  const w = await du('POST', '/trades', { groups: [1], items: [{ type: 'buy', brand: 'Rolex', model: 'Sky-Dweller', ref: '336934', year: 2023, box: 1, papers: 1, price: 15600, client: 'Geheimer Kunde' }] }); assert.equal(w.erneuert, 1); assert.equal(w.ids[0], id); await du('PUT', '/trades/' + id, { action: 'close' });
  await du('POST', '/trades', { groups: [1], items: [{ type: 'buy', brand: 'Rolex' }] }, 400);
});
test('Club gestalten: Titelbild, Farbe, Wappen, Schrift, nur gültige Werte', async () => {
  const g = { name: 'Regatta', access: 'invite', color: 'smaragd', cover: 'motiv:see', cover_y: 30, emblem: 'anker', font: 'klassisch' }, { id } = await du('POST', '/groups', g), x = await du('GET', '/groups/' + id);
  assert.deepEqual([x.color, x.cover, x.cover_y, x.emblem, x.font], ['smaragd', 'motiv:see', 30, 'anker', 'klassisch']); const { code } = await du('POST', '/invites', { group: id }); assert.equal((await client()('GET', '/invite/' + code)).group.cover, 'motiv:see');
  for (const f of [{ color: 'pink' }, { cover: 'motiv:x' }, { cover: 'https://boese.example/x.png' }, { emblem: '<b>' }, { font: 'comic' }, { cover_y: 400 }]) await du('PUT', '/groups/' + id, { ...g, ...f }, 400); await nord('PUT', '/groups/' + id, g, 404); await du('DELETE', '/groups/' + id);
});
test('Uhrenpreise: jeder Punkt hat Jahr, Preis und Quelle, Reihen sind sortiert, Inflation stimmt', () => {
  for (const u of UHRPREISE) for (const l of [u.neu, u.markt, u.euro || []]) { l.forEach((p) => { assert.ok(p[0] >= 1968 && p[0] <= 2026 && p[1] > 100 && QUELLEN[p[3]]?.[1].startsWith('https://'), u.name + p[0]); assert.ok(p[2] || u.was); }); assert.deepEqual(l.map((p) => p[0]), [...new Set(l.map((p) => p[0]))].sort((a, b) => a - b)); }
  assert.equal(vpi(1976), 56.9); assert.equal(vpi(2025), 321.9); assert.equal(vpi(2026), 333.2); assert.equal(mitInflation(UHRPREISE[2]).at(-1)[1], Math.round((386 * 333.2) / 44.4));
});
test('Zeitung: Feeds lesen, doppelte Meldungen, Marken, Rubriken, böse Links', async () => {
  const jetzt = Date.now(), datum = new Date(jetzt - 36e5).toUTCString(), x = (t, l) => `<item><title>${t}</title><link>${l}</link><pubDate>${datum}</pubDate></item>`;
  const l = ausRss(`<rss><channel><title>Kanal</title>${x('<![CDATA[Rolex &#8211; neue Preise f&uuml;r 2027]]>', 'https://a.de/1?utm_source=rss&amp;id=2#x')}${x('Kurz', 'https://a.de/2')}${x('Böser Link mit genug Text', 'javascript:alert(1)')}${x('&lt;script&gt;alert(1)&lt;/script&gt; Patek Philippe Auktion in Genf', 'https://a.de/3')}</channel></rss>`, 'A', 'de');
  assert.equal(l[0].titel, 'Rolex – neue Preise für 2027'); assert.equal(l[0].url, 'https://a.de/1?id=2'); assert.ok(!l[3].titel.includes('<')); assert.equal(aufnehmen(db, l, jetzt), 2); assert.equal(aufnehmen(db, l, jetzt), 0);
  assert.equal(aufnehmen(db, [{ ...l[0], url: 'https://b.de/kopie' }], jetzt), 0); // Gleiche Überschrift, andere Seite
  assert.deepEqual(marken('Grand Seiko und A. Lange & Söhne'), ['A. Lange & Söhne', 'Grand Seiko']); assert.deepEqual(marken('Hoch hinaus'), []); assert.equal(rubrik('Rolex kommt unter den Hammer'), 'auktion'); assert.equal(rubrik('Uhrenmarkt: Export sinkt'), 'markt');
  assert.deepEqual(ausGdelt('Please limit requests', 'de'), []); const g = ausGdelt(JSON.stringify({ articles: [{ title: 'Rolex gestohlen , Täter flieht', url: 'https://z.de/1', domain: 'z.de', seendate: '20261228T080000Z' }, { title: 'Etwas ganz anderes', url: 'https://z.de/2', seendate: '20261228T080000Z' }] }), 'de'); assert.equal(g.length, 1); assert.equal(g[0].titel, 'Rolex gestohlen, Täter flieht');
  const z = await du('GET', '/zeitung'); assert.ok(z.news.some((n) => n.titel.startsWith('Rolex – neue'))); assert.ok(z.termine.every((t, i, a) => !i || a[i - 1].von <= t.von)); assert.ok(z.hammer.length > 20 && z.hammer.every((h) => h.quelle.url.startsWith('https://')));
  await du('POST', '/zeitung/eintrag', {}, 403); await admin('POST', '/zeitung/eintrag', { art: 'termin', titel: 'Testauktion', von: '2031-01-02', haus: 'X', ort: 'Y', qname: 'Z', qurl: 'javascript:1' }, 400);
  const e = await admin('POST', '/zeitung/eintrag', { art: 'termin', titel: 'Testauktion', von: '2031-01-02', haus: 'X', ort: 'Y', qname: 'Z', qurl: 'https://z.de' }); assert.ok((await du('GET', '/zeitung')).termine.some((t) => t.titel === 'Testauktion')); await admin('DELETE', '/zeitung/eintrag/' + e.id);
});
test('Zeitung: jeden Morgen ab 5:30 Uhr einmal, auch bei Zeitumstellung', () => {
  const t = (s) => Date.parse(s); assert.equal(faellig(0, t('2026-12-28T00:00:00Z')), true); assert.equal(faellig(t('2026-12-27T05:00:00Z'), t('2026-12-28T04:29:00Z')), false); assert.equal(faellig(t('2026-12-27T05:00:00Z'), t('2026-12-28T04:31:00Z')), true); assert.equal(faellig(t('2026-12-28T04:31:00Z'), t('2026-12-28T20:00:00Z')), false);
  assert.equal(faellig(t('2026-12-28T00:10:00Z'), t('2026-12-28T05:00:00Z')), true); assert.equal(faellig(t('2027-03-27T05:00:00Z'), t('2027-03-28T03:31:00Z')), true);
});
test('Edelmetalle: Gramm aus Unze, Ausreißer zählen nicht', async () => {
  const n = Date.now(), v = db.get("SELECT eur FROM kurse WHERE sym='XAU' ORDER BY stunde DESC LIMIT 1").eur; kursMerken(db, 'XAU', v * 5, n); kursMerken(db, 'XXX', 5, n); kursMerken(db, 'XAU', v * 1.01, n); const m = await client()('GET', '/metalle'), g = m.list.find((x) => x.sym === 'XAU'); assert.ok(Math.abs(g.gramm - (v * 1.01) / 31.1034768) < .001); assert.equal(m.list.length, 4);
});
test('Feed: mischt, blättert ohne Doppelte, Clubbeiträge bleiben im Club', async () => {
  const p = await mira('POST', '/posts', { text: 'Hallo zusammen' }); let vor, alle = []; do { const s = await du('GET', '/strom' + (vor ? '?vor=' + vor : '')); alle.push(...s.list); vor = s.mehr; } while (vor); const k = alle.map((x) => x.k + (x.uhr?.id ?? x.b?.id ?? x.q?.id ?? x.e.id)); assert.equal(new Set(k).size, k.length); assert.ok(k.includes('beitrag' + p.id)); assert.ok(alle.every((x, i) => !i || alle[i - 1].t >= x.t));
  const l = await du('POST', `/posts/${p.id}/like`); assert.deepEqual(l, { liked: true, likes: 1 }); await du('POST', `/posts/${p.id}/comments`, { text: 'Servus' }); assert.equal((await mira('GET', '/posts/' + p.id)).comments.length, 1); await du('DELETE', '/posts/' + p.id, null, 403);
  const geheim = db.get("SELECT p.id FROM posts p JOIN groups g ON g.id=p.group_id WHERE g.name='Kaminzimmer' LIMIT 1").id; await tom('GET', '/posts/' + geheim, null, 404); const st = await tom('GET', '/strom?art=clubs'); assert.ok(!st.list.some((x) => x.b?.id === geheim)); await mira('DELETE', '/posts/' + p.id);
});
test('Alle Seiten laden', async () => { for (const p of ['/config', '/state', '/listings', '/facets', '/favorites', '/searches', '/orders', '/threads', '/groups', '/trades', '/trades?mine=1', '/collection', '/notifications', '/me/export', '/listings/1', '/users/1', '/groups/1', '/groups/1/chat', '/groups/1/members', '/groups/3/posts', '/invites?group=3', '/invites', '/billing', '/prices', '/questions', '/questions/1', '/catalog', '/wallet', '/duels', '/league', '/dealers', '/board', '/trades/3', '/orders/1']) await du('GET', p); await admin('GET', '/admin'); });
test('Ohne Anmeldung ist alles zu', async () => { const x = client(); for (const p of ['/listings', '/listings/1', '/groups', '/trades', '/users/1', '/threads', '/admin']) await x('GET', p, null, 401); await x('POST', '/login', { email: 'haendler@demo.test', password: 'falsch-falsch' }, 401); });
test('Fremde Seiten können nicht schreiben', async () => { const r = await fetch(base + '/api/login', { method: 'POST', body: '{}' }); assert.equal(r.status, 403); });
test('Filter und Suche', async () => {
  assert.ok((await du('GET', '/listings?q=126610')).total >= 4); assert.equal((await du('GET', '/listings?q=%25')).total, 0);
  for (const l of (await du('GET', '/listings?brand=Omega|Tudor&pmax=5000&sort=cheap')).list) assert.ok(l.price <= 5000 && ['Omega', 'Tudor'].includes(l.brand));
  assert.equal((await du('GET', '/listings/1')).market.n, 3);
});
test('Registrieren nur mit Einladung, Club-Einladung führt direkt hinein und gilt nur einmal', async () => {
  const n = client(), d = { email: 'neu@web.de', name: 'Neu', password: 'sicher-genug', agb: 1 };
  await n('POST', '/register', d, 403);
  assert.equal((await n('GET', '/invite/KAMIN-2027')).group.name, 'Kaminzimmer');
  assert.equal((await n('POST', '/register', { ...d, code: 'KAMIN-2027' })).group, 3);
  await n('GET', '/groups/3/posts'); await tom('POST', '/invite/KAMIN-2027', {}, 404);
  await n('GET', '/trades', null, 403);
});
test('Geheimer Club bleibt unsichtbar', async () => {
  for (const p of ['', '/posts', '/chat', '/members']) await tom('GET', '/groups/3' + p, null, 404);
  await tom('POST', '/groups/3/join', {}, 404); await tom('GET', '/listings?group=3', null, 404);
  const g = await tom('GET', '/groups'); assert.ok(!JSON.stringify(g).includes('Kaminzimmer'));
});
test('Club-Inserat sehen nur Mitglieder', async () => {
  const { id } = await du('POST', '/listings', { brand: 'Zenith', model: 'Test', condition: 'Gut', price: 1000, group_id: 3 });
  await mira('GET', '/listings/' + id); await tom('GET', '/listings/' + id, null, 404); await tom('POST', `/listings/${id}/fav`, {}, 404); await tom('POST', `/listings/${id}/offers`, { amount: 1000 }, 404);
  assert.equal((await tom('GET', '/listings?brand=Zenith')).total, 0); assert.equal((await mira('GET', '/listings?group=3')).total, 1); assert.ok((await du('GET', '/listings?seller=1')).list.some((l) => l.id === id));
});
test('Preisvorschlag, Gegenangebot, Kauf bis Bewertung', async () => {
  const offers = (await mira('GET', '/listings/5')).offers; const o = offers[0].id;
  await tom('POST', '/offers/' + o, { action: 'accept' }, 404); await du('POST', '/offers/' + o, { action: 'accept' }, 400);
  await mira('POST', '/offers/' + o, { action: 'counter', amount: 5200 }); const { order } = await du('POST', '/offers/' + o, { action: 'accept' });
  await tom('POST', '/listings/5/offers', { amount: 5350 }, 409); await tom('GET', '/orders/' + order, null, 404);
  await du('POST', '/orders/' + order, { action: 'paid' }, 409); await mira('POST', '/orders/' + order, { action: 'paid' }); await mira('POST', '/orders/' + order, { action: 'shipped', tracking: 'X1' });
  await du('POST', '/orders/' + order, { action: 'cancel' }, 409); await du('POST', '/orders/' + order, { action: 'received' });
  await du('POST', `/orders/${order}/review`, { stars: 5, text: 'Top' }); await du('POST', `/orders/${order}/review`, { stars: 1 }, 400);
  assert.equal((await du('GET', '/listings/5')).status, 'sold'); assert.equal((await tom('GET', '/users/2')).rating, null);
  assert.equal((await mira('POST', `/orders/${order}/review`, { stars: 2, tags: ['Langsam', 'Freundlich', 'Quatsch'] })).offen, true); const m = await tom('GET', '/users/2'); assert.equal(m.rating, 5); assert.ok(m.teile && m.monat && m.ich.teile);
  const d = (await tom('GET', '/users/1')).reviews[0]; assert.deepEqual(d.tags, ['Langsam']); assert.equal(d.author.name, 'Mira Lindt');
});
test('Gespeicherte Suche und Gesuch melden sich', async () => {
  await kaya('POST', '/listings', { brand: 'Zenith', model: 'Chrono Test', condition: 'Gut', price: 5500 });
  assert.match((await du('GET', '/notifications')).list[0].text, /Neu zu/);
  await tom('POST', '/listings', { brand: 'Rolex', model: 'GMT-Master II', ref: '126710 BLRO', condition: 'Gut', price: 17000 });
  assert.match((await alp('GET', '/notifications')).list[0].text, /Zu deinem Gesuch/);
});
test('Börse: nur einer bekommt den Zuschlag', async () => {
  const { ids, matches } = await du('POST', '/trades', { groups: [1], hours: 24, items: [{ type: 'sell', brand: 'Rolex', model: 'GMT-Master II', ref: '126710BLRO', price: 16900 }] });
  assert.equal(matches.length, 1);
  const go = (u) => u('POST', `/trades/${ids[0]}/take`, { price: 16900 }).then(() => 1, () => 0);
  assert.equal((await Promise.all([go(kaya), go(nord), go(alp)])).reduce((a, b) => a + b), 1);
  await tom('GET', '/trades/' + ids[0], null, 403);
  const t = await du('GET', '/trades/' + ids[0]); assert.equal(t.status, 'reserved'); await du('POST', '/orders/' + t.order, { action: 'cancel' }); assert.equal((await du('GET', '/trades/' + ids[0])).status, 'open');
  await alp('POST', `/trades/${ids[0]}/take`, { price: 1 }, 409);
});
test('Börse: Gebote, Ablauf, fremde Gruppen', async () => {
  const b = (await du('GET', '/trades/3')).bids[0].id; assert.equal((await nord('GET', '/trades/3')).bids.length, 0);
  await nord('POST', '/bids/' + b, { action: 'accept' }, 404); await du('POST', '/bids/' + b, { action: 'accept' });
  await alp('POST', '/trades', { groups: [2], items: [{ type: 'sell', brand: 'Rolex', price: 1 }] }, 403); await alp('GET', '/trades/5', null, 404);
  db.run('UPDATE trades SET expires=1 WHERE id=4'); await du('POST', '/trades/4/take', { price: 3980 }, 409);
});
test('Händlerprüfung schaltet Börse und wartende Einladung frei', async () => {
  const v = await login('vogt'), i = await du('POST', '/invites', { group: 1 }); assert.equal((await v('POST', '/invite/' + i.code)).group, 1);
  await v('GET', '/groups/1/chat', null, 404); await v('GET', '/trades', null, 403); await v('POST', '/groups/1/leave'); const j = await du('POST', '/invites', { group: 1 }); await v('POST', '/invite/' + j.code);
  const a = await admin('GET', '/admin'); await tom('POST', '/admin/users/1', { action: 'suspend' }, 403); await admin('POST', '/admin/users/' + a.dealers[0].id, { action: 'verify' }); await v('GET', '/trades'); await v('GET', '/groups/1/chat');
});
test('Club-Rechte', async () => {
  await tom('POST', '/groups/5/join', {}, 400); await du('POST', '/groups/5/join'); await du('GET', '/groups/5/posts', null, 404);
  await mira('POST', '/groups/5/members/1', { action: 'accept' }, 403); await nord('POST', '/groups/5/members/1', { action: 'accept' }); await du('GET', '/groups/5/posts');
  await nord('POST', '/groups/5/members/1', { action: 'ban' }); await du('GET', '/groups/5', null, 404); await du('POST', '/groups/5/join', {}, 400);
  await mira('POST', '/groups/3/leave'); await mira('GET', '/groups/3', null, 404);
});
test('Nachrichten sind privat', async () => { const t = (await du('GET', '/threads')).list[0]; await tom('GET', '/threads/' + t.id, null, 404); await tom('POST', '/threads/' + t.id, { text: 'x' }, 404); });
test('Passwort zurücksetzen und Konto löschen', async () => {
  const s = client(); mails = []; await s('POST', '/forgot', { email: 'sofia@demo.test' }); await s('POST', '/forgot', { email: 'gibtsnicht@x.de' }); assert.equal(mails.length, 1);
  const token = mails[0][2].match(/#passwort-([\w-]+)/)[1]; await s('POST', '/reset', { token, password: 'neues-passwort' }); await s('POST', '/reset', { token, password: 'neues-passwort' }, 400);
  await s('POST', '/login', { email: 'sofia@demo.test', password: 'neues-passwort' }); await s('DELETE', '/me', { password: 'falsch' }, 400); await s('DELETE', '/me', { password: 'neues-passwort' }); await s('GET', '/state', null, 401);
  await client()('POST', '/login', { email: 'sofia@demo.test', password: 'neues-passwort' }, 401);
});
test('Hochladen prüft Dateien, Pfade bleiben eingesperrt', async () => {
  await du('POST', '/upload', { data: 'data:image/png;base64,' + Buffer.from('<svg onload=1>').toString('base64') }, 400); await du('POST', '/upload', { data: 'data:image/svg+xml;base64,AAAA' }, 400);
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='; const { url } = await du('POST', '/upload', { data: 'data:image/png;base64,' + png }); assert.equal((await fetch(base + url)).status, 200);
  for (const p of ['/uploads/..%2fx.db', '/..%2fpackage.json', '/uploads/%2e%2e/x.db']) assert.equal((await fetch(base + p)).status, 404); await du('POST', '/groups/3/posts', { text: 'x', image: 'https://boese.test/x.png' }, 400);
  await du('POST', '/push', { endpoint: 'http://169.254.169.254/x' }, 400);
});
test('Provision: Händler netto plus Steuer, privat inklusive, Käufer sieht nichts davon', async () => {
  const sell = async (seller, buyer, price) => { const { id } = await seller('POST', '/listings', { brand: 'Zenith', model: 'Gebühr', condition: 'Gut', price }); await buyer('POST', `/listings/${id}/offers`, { amount: price }); const o = (await seller('GET', '/listings/' + id)).offers[0].id, { order } = await seller('POST', '/offers/' + o, { action: 'accept' }); return order; };
  const a = await sell(du, tom, 10000); let o = await du('GET', '/orders/' + a); assert.deepEqual([o.fee_net, o.fee_vat], [15000, 2850]); assert.equal((await tom('GET', '/orders/' + a)).fee_net, undefined);
  const n0 = (await du('GET', '/billing')).list.length; await du('POST', '/orders/' + a, { action: 'paid' }); await du('POST', '/orders/' + a, { action: 'paid' }, 409); const b = await du('GET', '/billing'); assert.equal(b.list.length, n0 + 1); assert.equal(b.list[0].net, 15000);
  const x = await sell(tom, mira, 10000); o = await tom('GET', '/orders/' + x); assert.equal(o.fee_net + o.fee_vat, 15000);
  const c = await sell(tom, mira, 500); await tom('POST', '/orders/' + c, { action: 'cancel' }); assert.ok(!(await tom('GET', '/billing')).list.some((y) => y.net === 630));
});
test('Flatrate: bucht, spart Provision, kündigt, verlängert', async () => {
  await tom('POST', '/plan', { plan: 'flat', price: 199 }, 403); await du('POST', '/plan', { plan: 'flat', price: 1 }, 409); await du('POST', '/plan', { plan: 'flat', price: 199 }); const n = (await du('GET', '/billing')).list.length;
  await du('POST', '/plan', { plan: 'flat', price: 199 }); let b = await du('GET', '/billing'); assert.equal(b.list.length, n); assert.equal(b.list[0].net, 19900); assert.ok(b.flat);
  const { ids } = await du('POST', '/trades', { groups: [1], items: [{ type: 'sell', brand: 'Rolex', ref: 'X9999', price: 8000 }] }); const { order } = await nord('POST', `/trades/${ids[0]}/take`, { price: 8000 }); assert.equal((await du('GET', '/orders/' + order)).fee_net, 0);
  db.run('UPDATE users SET plan_until=? WHERE id=1', Date.now() - 1000); b = await du('GET', '/billing'); assert.equal(b.list.length, n + 1); assert.ok(b.flat);
  await du('POST', '/plan', { plan: 'provision' }); assert.ok((await du('GET', '/billing')).cancel); db.run('UPDATE users SET plan_until=? WHERE id=1', Date.now() - 1000); b = await du('GET', '/billing'); assert.ok(!b.flat); assert.equal(b.list.length, n + 1);
});
test('Startphase schaltet Gebühren ab, nur Admin darf Preise ändern', async () => {
  await du('PUT', '/admin/settings', { pct: 0 }, 403); await admin('PUT', '/admin/settings', { pct: 1.5, pct_trade: 0.5, flat: 199, vat: 19, free: 1 });
  const { ids } = await du('POST', '/trades', { groups: [1], items: [{ type: 'sell', brand: 'Rolex', ref: 'X9998', price: 8000 }] }); const { order } = await nord('POST', `/trades/${ids[0]}/take`, { price: 8000 }); assert.equal((await du('GET', '/orders/' + order)).fee_net, 0);
  await admin('PUT', '/admin/settings', { pct: 1.5, pct_trade: 0.5, flat: 199, vat: 19, free: 0 }); const a = await admin('GET', '/admin'); assert.ok(a.income.sale > 0); await admin('POST', '/admin/charges/' + a.charges[0].id, { status: 'paid' });
});
test('Antwort zählt erst mit fremder Stimme, beste Antwort, Rücknahme', async () => {
  const bal = async (u) => (await u('GET', '/state')).aura, { id } = await tom('POST', '/questions', { title: 'Testfrage', topic: 'Echtheit' }), m0 = await bal(mira), url = '/questions/' + id;
  await mira('POST', url + '/answers', { text: 'kurz' }, 400); const a = (await mira('POST', url + '/answers', { text: 'Eine ausführliche Antwort auf die Frage.' })).id; assert.equal(await bal(mira), m0); assert.equal((await du('GET', url)).answers[0].ok, false); assert.ok((await du('GET', '/questions?open=1')).list.some((q) => q.id === id)); assert.ok(!JSON.stringify(await du('GET', '/catalog')).includes('Testfrage'));
  await mira('POST', `/answers/${a}/vote`, {}, 400); await du('POST', `/answers/${a}/vote`); assert.equal(await bal(mira), m0 + 10); assert.ok(JSON.stringify(await du('GET', '/catalog')).includes('Testfrage')); assert.ok(!(await du('GET', '/questions?open=1')).list.some((q) => q.id === id));
  await du('POST', `/answers/${a}/vote`); assert.equal(await bal(mira), m0); await du('POST', `/answers/${a}/vote`); await du('POST', `/answers/${a}/best`, {}, 403); await tom('POST', `/answers/${a}/best`); assert.equal(await bal(mira), m0 + 37); await tom('POST', `/answers/${a}/best`, {}, 400);
  assert.equal((await tom('GET', '/users/2')).fields.find((f) => f.topic === 'Echtheit').l, 1); await tom('DELETE', '/answers/' + a, null, 403); await admin('DELETE', '/answers/' + a); assert.equal(await bal(mira), m0);
});
test('Zwei Freunde können sich nicht hochstimmen, neue Konten auch nicht', async () => {
  let n = 0; for (let i = 0; i < 5; i++) { const { id } = await alp('POST', '/questions', { title: 'Kreis ' + i }), b = (await nord('GET', '/state')).aura, a = (await nord('POST', `/questions/${id}/answers`, { text: 'Antwort nur für den gemeinsamen Vorteil.' })).id; await kaya('POST', `/answers/${a}/vote`); if ((await nord('GET', '/state')).aura > b) n++; } assert.equal(n, 3);
  const i = await admin('POST', '/invites', {}), x = client(); await x('POST', '/register', { email: 'frisch@web.de', name: 'F', password: 'sicher-genug', agb: 1, code: i.code }); await x('POST', '/answers/1/vote', {}, 403);
});
test('Fragen aus geheimen Clubs bleiben dort', async () => { const { id } = await du('POST', '/questions', { title: 'Geheime Frage', group_id: 3 }); await tom('GET', '/questions/' + id, null, 404); assert.ok(!JSON.stringify(await tom('GET', '/questions')).includes('Geheime')); await tom('POST', '/questions', { title: 'x', group_id: 3 }, 403); });
test('Rang einlösen: Rabatt, Deckel, einmal im Monat, zurück bei Abbruch', async () => {
  db.run('UPDATE users SET aura=2600 WHERE id=6'); db.run("UPDATE users SET plan='provision' WHERE id=6"); const alpId = db.get("SELECT id FROM users WHERE email='alp@demo.test'").id; db.run('UPDATE users SET aura=2600 WHERE id=?', alpId);
  const sell = async (price) => { const { id } = await alp('POST', '/listings', { brand: 'Zenith', model: 'Rabatt', condition: 'Gut', price }); await tom('POST', `/listings/${id}/offers`, { amount: price }); const { order } = await alp('POST', '/offers/' + (await alp('GET', '/listings/' + id)).offers[0].id, { action: 'accept' }); return alp('GET', '/orders/' + order); };
  assert.equal((await alp('GET', '/wallet')).balance, 2600); await alp('POST', '/wallet'); await alp('POST', '/wallet', {}, 400); assert.equal((await alp('GET', '/wallet')).balance, 2550);
  let o = await sell(3000); assert.deepEqual([o.discount, o.fee_net], [2250, 2250]); assert.equal((await alp('GET', '/wallet')).active, null); await alp('POST', '/orders/' + o.id, { action: 'cancel' }); assert.ok((await alp('GET', '/wallet')).active);
  o = await sell(40000); assert.deepEqual([o.discount, o.fee_net], [5000, 55000]); await alp('POST', '/wallet', {}, 400); assert.equal((await sell(3000)).discount, 0); assert.equal((await alp('GET', '/state')).aura, 2600);
  await tom('POST', '/plan', { plan: 'flat', price: 199 }, 403); const w = await kaya('GET', '/wallet'); assert.ok(w.off >= 20); db.run("UPDATE users SET plan='flat',plan_until=? WHERE email='kaya@demo.test'", Date.now() + 1000); await kaya('POST', '/wallet'); db.run("UPDATE users SET plan_until=? WHERE email='kaya@demo.test'", Date.now() - 1000); assert.equal((await kaya('GET', '/billing')).list[0].net, 19900 - 199 * w.off / 2);
});
test('Preisduell: Link lädt ein, Preise bleiben bis zum Tipp geheim', async () => {
  const { code } = await du('POST', '/duels'), d = await mira('GET', '/duels/' + code); assert.equal(d.items.length, 3); assert.ok(d.items.every((x) => x.price === undefined && x.id === undefined)); await mira('POST', '/duels/' + code, { guesses: [1] }, 400); await mira('POST', '/duels/' + code, { guesses: d.items.map((x) => x.min) }); await mira('POST', '/duels/' + code, { guesses: d.items.map((x) => x.min) }, 409);
  const p = JSON.parse(db.get('SELECT items FROM duels WHERE code=?', code).items).map((x) => x.price); assert.equal((await du('POST', '/duels/' + code, { guesses: p })).off, 0); assert.equal((await mira('GET', '/duels/' + code)).table[0].id, 1); assert.equal((await client()('GET', '/invite/' + code)).by, 'Jonas Berger');
});
test('Clubliga verrät keine geheimen Clubs, Gangreserve überbrückt einen Tag', async () => {
  assert.ok(!JSON.stringify(await tom('GET', '/league')).includes('Kaminzimmer')); assert.ok(JSON.stringify(await du('GET', '/league')).includes('Kaminzimmer')); const day = (n) => new Date(Date.now() - n * 864e5).toLocaleDateString('en-CA', { timeZone: 'Europe/Berlin' });
  db.run('UPDATE users SET streak=4,last_day=? WHERE id=2', day(2)); assert.equal((await mira('GET', '/today')).streak, 5); db.run('UPDATE users SET last_day=? WHERE id=2', day(2)); assert.equal((await mira('GET', '/today')).streak, 1);
});
test('Händlerbewertung mit Antwort, Verzeichnis, Standort', async () => {
  const u = await tom('GET', '/users/1'), x = u.reviews.find((y) => !y.reply); assert.ok(u.detail.d >= 4); await tom('POST', `/reviews/${x.id}/reply`, { text: 'x' }, 404); await du('POST', `/reviews/${x.id}/reply`, { text: 'Danke' }); await du('POST', `/reviews/${x.id}/reply`, { text: 'x' }, 400);
  const l = await tom('GET', '/dealers?q=Hamburg'); assert.equal(l.list.length, 1); assert.ok((await tom('GET', '/listings?city=Hamburg')).list.every((y) => y.city === 'Hamburg')); db.run("UPDATE users SET city='' WHERE id=3"); await admin('POST', '/listings', { brand: 'Zenith', model: 'X', condition: 'Gut', price: 10 }, 400); assert.ok((await du('GET', '/trades')).list.every((t) => t.author.city));
});
test('Tägliche Spiele: einmal pro Tag, Lösung bleibt geheim', async () => {
  const t = await du('GET', '/today'); assert.equal(t.streak, 7); assert.equal(t.aura.gain, 11); assert.equal((await du('GET', '/today')).aura, undefined); assert.equal(t.quiz.right, undefined); assert.ok(!JSON.stringify(t.price).includes('listing_id') && t.price.listing.price === undefined);
  await du('POST', '/play/quiz', { answer: 0 }); await du('POST', '/play/quiz', { answer: 1 }, 409);
  for (let n = 0; n < 3; n++) { const p = (await du('GET', '/today')).price; assert.equal(p.n, n); const real = db.get("SELECT l.price FROM plays p JOIN listings l ON l.id=p.listing_id WHERE p.user_id=1 AND p.kind='preis' AND p.n=? ORDER BY p.day DESC", n).price; assert.ok(p.min < real && p.max > real); assert.equal((await du('POST', '/play/price', { n, guess: real })).points, 4); await du('POST', '/play/price', { n, guess: real }, 409); }
  assert.ok((await du('GET', '/today')).price.done); assert.ok((await du('GET', '/users/1')).badges.includes('auge')); const b = await du('GET', '/board'); assert.ok(b.me.place >= 1 && b.list.length);
});
test('Uhrenbänder: eigene Kategorie, Breite, nie in Preisspielen, kein Rabatt verbraucht', async () => {
  const b = await du('GET', '/listings?cat=band&lug=20'); assert.equal(b.total, 3); assert.ok(b.list.every((l) => l.lug === 20)); assert.ok((await du('GET', '/listings')).list.every((l) => l.cat === 'uhr')); assert.ok((await du('GET', '/listings?seller=5')).list.some((l) => l.cat === 'band'));
  await du('POST', '/listings', { cat: 'band', brand: 'Handarbeit oder ohne Marke', model: 'Test', condition: 'Gut', price: 40 }, 400); const { id } = await du('POST', '/listings', { cat: 'band', brand: 'Handarbeit oder ohne Marke', model: 'Test', lug: 20, material: 'Leder', condition: 'Gut', price: 40 }); await du('PUT', '/listings/' + id, { cat: 'band', brand: 'Handarbeit oder ohne Marke', model: 'Test', lug: 22, material: 'Leder', condition: 'Gut', price: 45 }); assert.equal((await tom('GET', '/listings/' + id)).lug, 22);
  assert.ok(!db.all("SELECT l.cat FROM plays p JOIN listings l ON l.id=p.listing_id").some((x) => x.cat === 'band'));
  db.run("INSERT INTO vouchers(user_id,pct,cost,month,created,expires) VALUES(1,50,50,'2000-01',1,?)", Date.now() + 1e9); await tom('POST', `/listings/${id}/offers`, { amount: 45 }); const { order } = await du('POST', '/offers/' + (await du('GET', '/listings/' + id)).offers[0].id, { action: 'accept' }); assert.equal((await du('GET', '/orders/' + order)).discount, 0); assert.ok((await du('GET', '/wallet')).active);
  assert.ok((await tom('GET', '/users/1')).cards.rallye >= 11);
});
test('Einstieg und Tagesregatta', async () => {
  const x = await login('neu'); let t = await x('GET', '/today'); assert.deepEqual([t.path.length, t.race], [0, [false, false, false]]); await x('PUT', '/me/goal', { goal: 'quatsch' }, 400); await x('PUT', '/me/goal', { goal: 'kaufen' });
  t = await x('GET', '/today'); assert.deepEqual(t.path.map((p) => p.ok), [false, false, false]); await x('POST', '/listings/1/fav'); t = await x('GET', '/today'); assert.ok(t.path[0].ok); assert.equal(t.aura.gain, 5); await x('PUT', '/me/goal', { goal: 'reden' });
  await x('POST', '/play/quiz', { answer: 0 }); t = await x('GET', '/today'); assert.equal(t.aura?.gain || 0, 0); // derselbe Schritt zahlt nur einmal
  for (let n = 0; n < 3; n++) await x('POST', '/play/price', { n, guess: 1 }); await x('POST', '/questions/3/answers', { text: 'Dunkelblau passt gut zu blauen Zeigern.' }); t = await x('GET', '/today'); assert.deepEqual(t.race, [true, true, true]); assert.ok(t.aura.gain >= 5); assert.equal((await x('GET', '/today')).aura, undefined);
  assert.equal((await x('GET', '/board')).cup.length, 3);
});
test('Seriennummer: nie sichtbar, Käufer kann prüfen, Dopplung wird gemeldet', async () => {
  const { id } = await du('POST', '/listings', { brand: 'Sinn', model: 'Test', condition: 'Gut', price: 900, serial: 'sn-4711-x', service: 2023, parts: 'ja' }), l = await tom('GET', '/listings/' + id); assert.equal(l.serial, true); assert.ok(!JSON.stringify(l).includes('serial_hash')); assert.ok(!JSON.stringify(await tom('GET', '/listings?brand=Sinn')).includes('serial_hash'));
  const n = (await admin('GET', '/admin')).reports.length; await kaya('POST', '/listings', { brand: 'Sinn', model: 'Kopie', condition: 'Gut', price: 800, serial: 'SN4711X' }); assert.equal((await admin('GET', '/admin')).reports.length, n + 1);
  await tom('POST', `/listings/${id}/offers`, { amount: 900 }); const { order } = await du('POST', '/offers/' + (await du('GET', '/listings/' + id)).offers[0].id, { action: 'accept' }), u = '/orders/' + order; assert.equal((await tom('POST', u + '/serial', { serial: '0000' })).ok, false); assert.equal((await tom('POST', u + '/serial', { serial: 'SN 4711 X' })).ok, true); await du('POST', u + '/serial', { serial: 'SN4711X' }, 404); assert.ok(!JSON.stringify(await tom('GET', u)).includes('serial_hash'));
});
test('Kontor: Entwürfe geheim, Marge, Import, Veröffentlichen löst Suchauftrag aus', async () => {
  await tom('GET', '/kontor', null, 403); const k = await du('GET', '/kontor'), x = k.stock.find((s) => s.ref === 'WSSA0018'); assert.equal(x.tax, Math.round((6200 - 5100) * 19 / 119)); assert.equal(x.margin, 6200 - 5100 - x.tax); const dr = k.stock.find((s) => s.status === 'draft'); await tom('GET', '/listings/' + dr.id, null, 404); assert.ok(!(await tom('GET', '/listings?seller=1')).list.some((l) => l.id === dr.id)); assert.ok(k.sold.some((s) => s.profit === 4100 - 3350 - Math.round(750 * 19 / 119) - 62 || s.profit > 500));
  const items = parseStock('Marke;Referenz;Jahr;Zustand;Einkauf;Preis;Box;Papiere;Seriennummer;Datum\nRolex;126334;2022;sehr gut;8.100,00 €;9.450;ja;ja;ZX998877;03.11.2026\nTudor;79030B;2021;gut;1900;2.390 €;x;;;'); assert.deepEqual(items.map((i) => [i.brand, i.model, i.cost, i.price, i.box, i.papers, i.bought]), [['Rolex', 'Datejust 41', 8100, 9450, 1, 1, '2026-11-03'], ['Tudor', 'Black Bay Fifty-Eight', 1900, 2390, 1, 0, '']]);
  assert.equal((await du('POST', '/kontor/import', { items })).n, 2); await du('POST', '/kontor/import', { items: [{ brand: 'Rolex', model: 'x', price: 5 }, { brand: 'Quatsch', model: 'x', price: 5 }] }, 400); const nw = (await du('GET', '/kontor')).stock.filter((s) => s.ref === '79030B' && s.status === 'draft'); assert.equal(nw.length, 1);
  await tom('POST', '/searches', { name: 'BB58 blau', query: { q: '79030B' } }); await du('POST', `/listings/${nw[0].id}/publish`); assert.match((await tom('GET', '/notifications')).list[0].text, /BB58 blau/); await du('PUT', `/listings/${nw[0].id}/price`, { price: 2200 }); await tom('PUT', `/listings/${nw[0].id}/price`, { price: 1 }, 404); assert.deepEqual((await tom('GET', '/listings/' + nw[0].id)).history.map((h) => h.price), [2200]);
  assert.ok((await tom('GET', '/ref/126610LN')).list.length >= 3); await tom('GET', '/ref/gibtsnicht', null, 404); assert.equal((await tom('GET', `/compare?ids=1,2,${dr.id}`)).list.length, 2);
});
test('Gruppenchat: Antworten, Erwähnungen, Reaktionen, Umfragen, Rechte', async () => {
  const g = '/groups/3/chat', a = await du('GET', g); assert.ok(a.list.length > 3 && a.pins.length === 1); const m = await alp('POST', g, { text: 'Hallo @Jonas Berger und @alle', reply_to: a.list[0].id }); assert.match((await du('GET', '/notifications')).list[0].text, /erwähnt/);
  let d = await du('GET', g + '?after=' + a.rev); assert.equal(d.list.length, 1); assert.equal(d.list[0].reply.id, a.list[0].id); await du('POST', `/chat/${m.id}/react`, { k: 'anker' }); await du('POST', `/chat/${m.id}/react`, { k: 'xx' }, 400); d = await alp('GET', g + '?after=' + d.rev); assert.equal(d.list[0].reacts[0].n, 1); assert.equal(d.list[0].reacts[0].mine, false);
  await du('PUT', '/chat/' + m.id, { text: 'x' }, 403); await alp('PUT', '/chat/' + m.id, { text: 'Neu' }); await alp('POST', `/chat/${m.id}/pin`, {}, 403); await du('POST', `/chat/${m.id}/pin`); await tom('POST', `/chat/${m.id}/react`, { k: 'herz' }, 404); await tom('GET', g, null, 404); await tom('DELETE', '/chat/' + m.id, null, 404);
  const p = await alp('POST', g, { text: 'Wann?', poll: ['Fr', 'Sa'] }); await alp('POST', g, { text: 'Wann?', poll: ['Fr'] }, 400); await du('POST', `/chat/${p.id}/vote`, { i: 1 }); await du('POST', `/chat/${p.id}/vote`, { i: 0 }); const v = (await alp('GET', g)).list.find((x) => x.id === p.id).poll; assert.deepEqual([v.sum, v.opt[0].n, v.opt[1].n], [1, 1, 0]);
  await du('DELETE', '/chat/' + m.id); assert.equal((await alp('GET', g)).list.find((x) => x.id === m.id).text, undefined); assert.ok((await du('GET', g + '?q=wann')).list.length); assert.ok((await du('GET', g)).here.some((x) => x.name === 'Suter Chronometrie')); await du('PUT', '/groups/3/mute', { on: 1 }); assert.ok((await du('GET', g)).muted);
  const secret = (await du('POST', '/listings', { brand: 'Zenith', model: 'Clubuhr', condition: 'Gut', price: 10, group_id: 3 })).id; await du('POST', '/groups/4/chat', { listing_id: secret }, 404); await du('POST', g, { listing_id: secret });
});
test('Treffen und Mitgliedskarte', async () => {
  const s = Date.now() + 9e8, { id } = await du('POST', '/groups/3/events', { title: 'Probe', place: 'München', starts: s, max: 2 }); await alp('POST', `/events/${id}/rsvp`); await admin('POST', `/events/${id}/rsvp`, {}, 409); await tom('POST', `/events/${id}/rsvp`, {}, 404); await alp('DELETE', '/events/' + id, null, 403); await du('DELETE', '/events/' + id); assert.match((await alp('GET', '/notifications')).list[0].text, /Abgesagt/);
  const k = await alp('GET', '/groups/3/card'); assert.equal(k.by, 'Jonas Berger'); assert.ok(k.nr >= 2); await tom('GET', '/groups/3/card', null, 404); await tom('GET', '/groups/3/events', null, 404);
});
test('Alte Datenbank wird ergänzt', async () => { const { DatabaseSync } = await import('node:sqlite'); const f = join(dir, 'alt.db'), d = new DatabaseSync(f); d.exec("CREATE TABLE users(id INTEGER PRIMARY KEY, email TEXT, name TEXT); INSERT INTO users VALUES(1,'a','A')"); d.close(); const n = openDb(f); assert.equal(n.get('SELECT plan FROM users').plan, 'provision'); n.close(); openDb(f).close(); });
test('WhatsApp-Text wird gelesen', () => {
  const o = parseOffers('[27.12.26, 10:33:21] Max: Rolex 126610LN 2023 full set 11.900€\n[27.12.26, 10:35:01] Ali: WTB 126710BLRO bis 17,5k\n\nBiete:\nOmega 310.30.42.50.01.001 aus 2022\nBox & Papiere\n5.450 VB');
  assert.deepEqual(o.map((x) => [x.type, x.brand, x.ref, x.year, x.price, x.box]), [['sell', 'Rolex', '126610LN', 2023, 11900, 1], ['buy', 'Rolex', '126710BLRO', null, 17500, 0], ['sell', 'Omega', '310.30.42.50.01.001', 2022, 5450, 1]]);
});

test('Einladung als Vollmitglied öffnet Börse und Kontor sofort, nur die Verwaltung darf das', async () => {
  await tom('POST', '/invites', { full: 1 }, 403);
  const g = await admin('POST', '/groups', { name: 'Die Jungs', access: 'invite' }), i = await admin('POST', '/invites', { group: g.id, max: 5, full: 1 }), x = client();
  assert.equal((await x('POST', '/register', { email: 'voll@web.de', name: 'Voll', password: 'sicher-genug', agb: 1, code: i.code })).group, g.id);
  await x('GET', '/kontor'); await x('GET', '/trades'); await x('GET', `/groups/${g.id}/chat`);
  const n = await admin('POST', '/invites', {}), y = client(); await y('POST', '/register', { email: 'normal@web.de', name: 'Normal', password: 'sicher-genug', agb: 1, code: n.code }); await y('GET', '/kontor', null, 403);
});

test('Vintage zeigt nur alte Uhren und zählt je Referenz', async () => {
  const d = await du('GET', '/vintage'); assert.ok(d.total >= 4 && d.list.every((l) => l.year <= d.bis)); assert.equal(d.refs['5513'], 1);
  const s = await du('GET', '/vintage?dek=1970-1979'); assert.ok(s.total > 0 && s.list.every((l) => l.year >= 1970 && l.year <= 1979)); assert.equal((await du('GET', '/vintage?ref=145.022')).list[0].ref, '145.022');
  const { VINTAGE, VQ } = await import('../public/shared/vintage.js'); for (const v of VINTAGE) assert.ok(v.q.every((k) => VQ[k]) && (!v.heute || VQ[v.heute[3]]), v.id);
});

test('Testcode: viele kommen herein, beim Löschen sind alle draußen, auch deren Gäste', async () => {
  await du('POST', '/admin/test', {}, 403); const t = await admin('POST', '/admin/test', {}); await admin('POST', '/admin/test', {}, 409);
  const neu = async (n, code) => { const x = client(); await x('POST', '/register', { email: n + '@test.de', name: n, password: 'sicher-genug', agb: 1, code }); return x; };
  const a = await neu('ta', t.code), b = await neu('tb', t.code); await a('GET', '/kontor'); const gast = await neu('tc', (await b('POST', '/invites', {})).code), offen = await b('POST', '/invites', {});
  const fremd = await neu('td', (await admin('POST', '/invites', {})).code);
  assert.equal((await admin('GET', '/admin')).test.wer.length, 3); assert.ok(!(await admin('GET', '/invites')).list.some((x) => x.code === t.code)); await a('DELETE', '/admin/test', null, 403);
  assert.equal((await admin('DELETE', '/admin/test')).raus, 3);
  for (const x of [a, b, gast]) await x('GET', '/orders', null, 401); await client()('POST', '/login', { email: 'ta@test.de', password: 'sicher-genug' }, 403);
  for (const c of [t.code, offen.code]) await client()('GET', '/invite/' + c, null, 404); await fremd('GET', '/orders'); await admin('GET', '/orders'); assert.equal((await admin('GET', '/admin')).test, null);
});

test('Privates Profil: Fremde bekommen nur Namen und Bild, egal auf welcher Seite', async () => {
  const id = db.get("SELECT id FROM users WHERE email='admin@demo.test'").id, G = ['GEHEIMORT', 'GEHEIMFIRMA', 'GEHEIMBIO', 'GEHEIMUST', 'admin@demo.test'];
  db.run("UPDATE users SET city='GEHEIMORT',company='GEHEIMFIRMA',bio='GEHEIMBIO',vat='GEHEIMUST',dealer='verified',photo='zeichnung:f3f1ea,c4c8cd,4a3127,schlicht' WHERE id=?", id);
  const t = await admin('POST', '/admin/test', {}), x = client(); await x('POST', '/register', { email: 'neugier@test.de', name: 'Neugier', password: 'sicher-genug', agb: 1, code: t.code });
  const u = await x('GET', '/users/' + id); assert.deepEqual(Object.keys(u).filter((k) => u[k]).sort(), ['id', 'name', 'person', 'photo', 'privat']);
  const g = await admin('POST', '/groups', { name: 'Probe', access: 'open' }); await x('POST', `/groups/${g.id}/join`); await admin('POST', `/groups/${g.id}/chat`, { text: 'Hallo' }); const th = await x('POST', '/threads', { user: id, text: 'Hi' }).catch(() => null); await admin('POST', '/posts', { text: 'Test' });
  const m = (await x('GET', `/groups/${g.id}/chat`)).list?.at(-1); if (m) await x('POST', `/groups/${g.id}/chat`, { text: 'Antwort', reply: m.id });
  for (const p of ['/config', '/state', '/start', '/strom', '/dealers', '/board', '/listings', '/listings?seller=' + id, '/groups', `/groups/${g.id}`, `/groups/${g.id}/members`, `/groups/${g.id}/chat`, `/groups/${g.id}/posts`, '/trades', '/threads', '/notifications', '/folge', '/questions', '/orders', '/invite/' + t.code, '/users/1', '/me/export', '/stuben', '/duels']) {
    const s = JSON.stringify(await x('GET', p)); for (const w of G) assert.ok(!s.includes(w), `${p} verrät ${w}`); }
  assert.ok((await admin('GET', '/users/' + id)).selbstPrivat); await admin('DELETE', '/admin/test');
  await admin('PUT', '/me', { name: 'Alex Winter', city: 'Bonn', country: 'Deutschland', bio: '', privat_da: 1 }); assert.equal((await mira('GET', '/users/' + id)).city, 'Bonn');
});
