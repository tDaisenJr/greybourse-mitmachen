// Beispieldaten für Vorschau und lokalen Test. Personen, Firmen und Preise sind erfunden.
import { CATALOG, normRef } from '../public/shared/catalog.js';
import { rubrik, marken } from './zeitung.js';
export const DEMO_PASS = 'unruh-demo';
export async function seed(db, env) {
  const now = env.now(), H = 36e5, D = 24 * H, hash = await env.hash(DEMO_PASS);
  const ins = (t, o) => db.run(`INSERT INTO ${t}(${Object.keys(o)}) VALUES(${Object.keys(o).map(() => '?')})`, ...Object.values(o)).id;
  const user = (name, email, city, o = {}) => ins('users', { name, email, pass: hash, city, created: now - 200 * D, ...o });
  const du = user('Jonas Berger', 'haendler@demo.test', 'München', { company: 'Berger Zeitmesser', vat: 'DE000000001', dealer: 'verified', bio: 'An- und Verkauf gebrauchter Uhren in dritter Generation. Besichtigung nach Termin.' });
  const mira = user('Mira Lindt', 'sammlerin@demo.test', 'Hamburg', { bio: 'Sammle Chronographen mit Handaufzug.' });
  const adm = user('Alex Winter', 'admin@demo.test', 'Berlin', { admin: 1 });
  const d = (n, e, c, f) => user(n, e + '@demo.test', c, { company: f, vat: 'DE000000002', dealer: 'verified' });
  const kaya = d('Emre Kaya', 'kaya', 'Köln', 'Kaya Fine Watches'), nord = d('Lena Petersen', 'nord', 'Hamburg', 'Nordlicht Uhren'), alp = d('Reto Suter', 'alp', 'Zürich', 'Suter Chronometrie'), donau = d('Paul Hofer', 'donau', 'Wien', 'Hofer & Sohn');
  db.run("UPDATE users SET country='Schweiz' WHERE id=?", alp); db.run("UPDATE users SET country='Österreich' WHERE id=?", donau);
  const tom = user('Tom Albers', 'tom@demo.test', 'Bremen'), sofia = user('Sofia Brandt', 'sofia@demo.test', 'Leipzig');
  user('Nils Vogt', 'vogt@demo.test', 'Stuttgart', { company: 'Vogt Vintage', vat: 'DE000000003', dealer: 'pending' });

  // Schlichte, generische Zeichnungen statt fremder Fotos: Zifferblatt, Lünette, Band, Typ
  const art = (dial, bezel, strap, kind) => `zeichnung:${dial},${bezel},${strap},${kind}`;
  const L = (seller, brand, ref, year, cond, set, price, pic, h, descr, o = {}) => {
    const c = CATALOG[brand].find((x) => x[0] === ref);
    const id = ins('listings', { seller_id: seller, brand, model: c[1], ref, nref: normRef(ref), year, condition: cond, box: set > 0 ? 1 : 0, papers: set > 1 ? 1 : 0, mm: c[2], material: c[3], movement: c[4], price,
      vat_type: [mira, tom, sofia].includes(seller) ? 'privat' : 'differenz', shipping: 35, city: db.get('SELECT city FROM users WHERE id=?', seller).city, country: db.get('SELECT country FROM users WHERE id=?', seller).country,
      descr, views: 20 + (price % 180), created: now - h * H, updated: now - h * H, ...o });
    ins('images', { listing_id: id, url: pic, pos: 0 }); return id;
  };
  const S = art('1d1f24', '1d1f24', 'b9bdc3', 'taucher');
  const sub = L(kaya, 'Rolex', '126610LN', 2023, 'Sehr gut', 2, 11900, S, 3, 'Einmal poliert, sonst im Originalzustand. Gangwerte plus 2 Sekunden am Tag. Komplettes Set mit Karte und Umkarton.');
  L(nord, 'Rolex', '126610LN', 2021, 'Gut', 2, 11200, S + ',2', 60, 'Leichte Tragespuren an der Schließe. Set vollständig.');
  L(donau, 'Rolex', '126610LN', 2024, 'Ungetragen', 2, 12700, S + ',3', 90, 'Neu aus 11/2024, Folien noch an der Schließe.');
  L(sofia, 'Rolex', '126610LN', 2020, 'Gut', 1, 10650, S, 200, 'Aus Erstbesitz, Papiere leider verlegt.');
  const speed = L(mira, 'Omega', '310.30.42.50.01.001', 2022, 'Sehr gut', 2, 5350, art('202226', '202226', 'b9bdc3', 'chrono'), 6, 'Selten getragen, immer in der Box. Verkauf, weil eine zweite in die Sammlung kam. Gern persönliche Übergabe in Hamburg.');
  L(alp, 'Omega', '310.30.42.50.01.001', 2023, 'Ungetragen', 2, 5900, art('202226', '202226', '4a3127', 'chrono'), 30, 'Ungetragen, Karte 2023.');
  L(donau, 'Omega', '310.30.42.50.01.001', 2021, 'Gut', 2, 4950, art('202226', '202226', 'b9bdc3', 'chrono') + ',2', 130, 'Tragespuren am Band, Glas einwandfrei.');
  L(nord, 'Tudor', '79030N', 2022, 'Sehr gut', 2, 2690, art('24211f', '24211f', 'b9bdc3', 'taucher'), 9, 'Kompakte Taucheruhr im Komplettset.');
  L(tom, 'Tudor', '79030B', 2021, 'Gut', 2, 2450, art('1f3556', '1f3556', '1f3556', 'taucher'), 26, 'Mit Stoffband und Stahlband. Feine Kratzer an der Lünette.');
  L(alp, 'IWC', 'IW371605', 2021, 'Sehr gut', 2, 5600, art('f1f0ea', 'd4d7db', '1f3556', 'chrono'), 14, 'Helles Zifferblatt, gebläute Zeiger. Service 2025 beim Uhrmacher.');
  L(du, 'Cartier', 'WSSA0018', 2022, 'Sehr gut', 2, 6200, art('f3f1ea', 'd4d7db', '4a3127', 'eckig'), 20, 'Mit Stahlband und Lederband.');
  L(du, 'Grand Seiko', 'SBGA211', 2020, 'Gut', 2, 4150, art('f6f7f8', 'c4c8cd', 'b9bdc3', 'schlicht'), 48, 'Titan, sehr leicht. Kleine Marken am Gehäuse, siehe Bilder.');
  L(sofia, 'NOMOS Glashütte', '101', 2019, 'Gut', 1, 950, art('f7f7f4', 'd8dade', '221d1b', 'schlicht'), 70, 'Schöne Alltagsuhr mit neuem Band.');
  L(kaya, 'Patek Philippe', '5167A-001', 2020, 'Sehr gut', 2, 46500, art('2b2d31', 'c4c8cd', '26221f', 'sport'), 40, 'Komplettes Set, Rechnung vorhanden.');
  L(donau, 'A. Lange & Söhne', '191.032', 2018, 'Sehr gut', 2, 27900, art('f2ede0', 'cf9d78', '4a2b1c', 'dezentral'), 100, 'Roségold, Handaufzug. Eine Vorbesitzerin.');
  L(nord, 'Breitling', 'AB0138211B1P1', 2022, 'Sehr gut', 2, 6350, art('1c1e22', 'c4c8cd', '3a2619', 'chrono'), 55, 'Komplettes Set, Kaliber B01.');
  L(alp, 'Panerai', 'PAM01312', 2021, 'Gut', 2, 5700, art('1b1c1e', 'c4c8cd', '5b3a25', 'kissen'), 120, 'Zwei Bänder dabei.');
  L(nord, 'Rolex', '5513', 1979, 'Gut', 0, 12400, art('24211f', '24211f', 'b9bdc3', 'taucher'), 34, 'Mattes Zifferblatt, Leuchtmasse gleichmäßig gealtert. Gehäuse vor Jahren leicht poliert, Glas neu.');
  L(mira, 'Omega', '145.022', 1974, 'Gut', 0, 4850, art('202226', '202226', '4a3127', 'chrono'), 52, 'Kaliber 861, Service 2024. Auszug aus dem Archiv liegt bei.');
  L(kaya, 'Rolex', '1675', 1971, 'Gut', 1, 14900, art('1f3f6d', '1f3f6d', 'b9bdc3', 'taucher'), 76, 'Lünette schön ausgeblichen, Zeiger und Blatt passen zusammen. Mit alter Box.');
  L(alp, 'Heuer', '2447', 1967, 'Sehr gut', 0, 7300, art('f1f0ea', 'd4d7db', '1f3556', 'chrono'), 110, 'Valjoux 72, unrestauriertes Zifferblatt. Krone vom Service.');
  const Bd = (seller, brand, model, lug, material, price, pic, fits, h, cond = 'Ungetragen') => { const u = db.get('SELECT city,country FROM users WHERE id=?', seller); const id = ins('listings', { cat: 'band', seller_id: seller, brand, model, lug, fits, material, condition: cond, price, vat_type: [mira, tom, sofia].includes(seller) ? 'privat' : 'regel', shipping: 5, city: u.city, country: u.country, descr: 'Schnellwechselstege liegen bei.', created: now - h * H, updated: now - h * H }); ins('images', { listing_id: id, url: 'band:' + pic, pos: 0 }); };
  const own = 'Handarbeit oder ohne Marke';
  Bd(nord, own, 'Kalbsleder cognac', 20, 'Leder', 89, '8a5230,leder', 'Taucheruhren und Chronographen mit 20 mm', 4); Bd(nord, own, 'Kalbsleder schwarz, rote Naht', 22, 'Leder', 79, '222222,leder,b23a3a', '', 12); Bd(tom, own, 'Textilband marine mit Kreidestreifen', 20, 'Textil', 25, '1b2a4c,textil,e9e3d2', 'Alles mit 20 mm', 7); Bd(alp, own, 'Kautschuk oliv', 21, 'Kautschuk', 65, '4a5138,kautschuk', '', 33); Bd(mira, 'Omega', 'Stahlband, gebürstet', 20, 'Stahl', 390, 'c3c8ce,stahl', 'Speedmaster Moonwatch', 50, 'Gut'); Bd(du, own, 'Veloursleder sand', 18, 'Leder', 69, 'b79b74,leder', 'Kleinere Uhren ab 34 mm', 60);
  db.run('UPDATE listings SET negotiable=0 WHERE seller_id=?', alp);
  for (const [u, f, b] of [[kaya, 'Rolex|Patek Philippe', 'Wir kaufen und verkaufen Sportmodelle seit 2014. Ladengeschäft in Köln, Termine nach Absprache.'], [nord, 'Tudor|Breitling', 'Zwei Uhrmacher, ein kleiner Laden an der Alster. Jede Uhr wird vor dem Verkauf geprüft.'], [donau, 'A. Lange & Söhne|Omega', ''], [alp, 'IWC|Panerai|Heuer', 'Chronographen und alles mit Drückern.'], [du, 'Cartier|Grand Seiko|Omega', ''], [mira, 'Omega', '']]) { db.run('UPDATE users SET fokus=? WHERE id=?', f, u); if (b) db.run('UPDATE users SET bio=? WHERE id=?', b, u); }
  for (const [u, p] of [[kaya, 'zeichnung:1f3f6d,1f3f6d,b9bdc3,taucher'], [nord, 'zeichnung:1c1e22,c4c8cd,3a2619,chrono'], [alp, 'zeichnung:f1f0ea,d4d7db,1f3556,chrono']]) db.run('UPDATE users SET photo=? WHERE id=?', p, u);

  const neu = user('Nina Falk', 'neu@demo.test', ''); db.run('UPDATE users SET created=? WHERE id=?', now - 2 * H, neu);
  db.run("UPDATE users SET goal='handeln' WHERE id=?", du); db.run("UPDATE users SET goal='reden' WHERE id=?", mira);
  for (const u of [du, mira]) for (const i of [0, 1, 2]) ins('aura', { user_id: u, reason: 'start', ref: String(i), points: 5, created: now - 100 * D });

  // Kontor: Einkauf, Entwürfe, Verkauftes, Preisverlauf
  const st = (id, cost, days) => ins('stock', { listing_id: id, cost, bought: new Date(now - days * D).toISOString().slice(0, 10) }), idOf = (ref) => db.get('SELECT id FROM listings WHERE seller_id=? AND ref=?', du, ref).id;
  st(idOf('WSSA0018'), 5100, 24); st(idOf('SBGA211'), 3450, 96);
  st(L(du, 'Tudor', '79360N', 2022, 'Sehr gut', 2, 3990, art('1b1c1f', '1b1c1f', 'b9bdc3', 'chrono'), 30, 'Komplettes Set.', { status: 'draft' }), 3300, 8); st(L(du, 'Rolex', '124270', 2023, 'Sehr gut', 2, 6900, art('1d1f24', 'd4d7db', 'b9bdc3', 'schlicht'), 26, '', { status: 'draft' }), 6050, 3);
  const so = L(du, 'Omega', '210.30.42.20.03.001', 2022, 'Sehr gut', 2, 4150, art('1f3f6d', '1f3f6d', 'b9bdc3', 'taucher'), 40 * 24, '', { status: 'sold' }); st(so, 3350, 52); ins('orders', { listing_id: so, title: 'Omega Seamaster Diver 300M 210.30.42.20.03.001', buyer_id: tom, seller_id: du, amount: 4100, fee_net: 6150, fee_vat: 1169, pct: 1.5, status: 'received', created: now - 18 * D, updated: now - 12 * D });
  for (const l of db.all('SELECT id,price,created FROM listings')) ins('prices', { listing_id: l.id, price: l.price, created: l.created });
  db.run('UPDATE prices SET price=12400 WHERE listing_id=?', sub); ins('prices', { listing_id: sub, price: 11900, created: now - H }); for (const [id, no] of [[sub, 'AB123456'], [speed, '77889900']]) { const l = db.get('SELECT brand FROM listings WHERE id=?', id); db.run("UPDATE listings SET serial_hash=?, service=2024, polished='leicht', parts='ja' WHERE id=?", env.sha(env.secret + '|' + l.brand + '|' + no), id); }

  // Clubs und Gruppen
  const G = (o, own, members, mods = []) => { const id = ins('groups', { created: now - 120 * D, ...o }); [own, ...members].forEach((u, i) => ins('members', { group_id: id, user_id: u, role: i ? (mods.includes(u) ? 'mod' : 'member') : 'owner', joined: now - (110 - i) * D })); return id; };
  const boerse = G({ name: 'Händler DACH', descr: 'Tagesangebote und Gesuche unter geprüften Händlern.', rules: 'Nur eigene Ware mit Lagerbestand. Wer kauft, zahlt am nächsten Bankarbeitstag. Preise inklusive Versand.', kind: 'trade', access: 'request', color: 'nacht' }, kaya, [du, nord, alp, donau], [du]);
  const sport = G({ name: 'Sportmodelle Stahl', descr: 'Stahl-Sportuhren, schnelle Deals.', kind: 'trade', access: 'invite', color: 'petrol' }, nord, [du, kaya, donau]);
  const salon = G({ name: 'Kaminzimmer', descr: 'Kleiner Kreis für seltene Stücke. Aufnahme nur auf Empfehlung.', rules: 'Was hier gezeigt wird, bleibt hier.\nPro Mitglied zwei Einladungen im Jahr.', kind: 'club', access: 'invite', color: 'bordeaux', member_invites: 1, cover: 'motiv:zigarre', emblem: 'zigarre', font: 'klassisch' }, du, [mira, alp, donau, adm]);
  const chrono = G({ name: 'Chronographen-Freunde', descr: 'Vom Schaltrad bis zur Kulisse: alles über Stoppuhren am Handgelenk.', kind: 'club', access: 'open', color: 'kupfer' }, mira, [du, tom, sofia, alp]);
  G({ name: 'Uhrentreff Hamburg', descr: 'Jeden ersten Donnerstag im Monat, wechselnde Orte.', kind: 'club', access: 'request', color: 'petrol', cover: 'motiv:see', emblem: 'anker' }, nord, [mira, tom]);
  const einst = G({ name: 'Einsteigerfragen', descr: 'Erste Uhr, Echtheit, Service: Hier darf man alles fragen.', kind: 'club', access: 'open', color: 'oliv' }, adm, [sofia, tom, mira]);
  const P = (g, u, text, h, img = '') => ins('posts', { group_id: g, user_id: u, text, image: img, created: now - h * H });
  const p1 = P(salon, mira, 'Am 14. Januar habe ich einen Tisch für acht Personen reserviert. Wer bringt etwas mit, das älter ist als er selbst?', 20);
  ins('comments', { post_id: p1, user_id: donau, text: 'Bin dabei, mit einem Handaufzug von 1958.', created: now - 18 * H }); ins('likes', { post_id: p1, user_id: donau }); ins('likes', { post_id: p1, user_id: alp });
  P(salon, donau, 'Frisch vom Uhrmacher zurück. Gangabweichung nach der Revision: eine Sekunde am Tag.', 50, art('f2ede0', 'cf9d78', '4a2b1c', 'dezentral'));
  const p3 = P(chrono, tom, 'Mein erster Handaufzug-Chronograph. Wie oft zieht ihr auf, jeden Morgen zur gleichen Zeit oder nur, wenn ihr sie tragt?', 5, art('202226', '202226', 'b9bdc3', 'chrono'));
  ins('comments', { post_id: p3, user_id: mira, text: 'Morgens, mit dem ersten Kaffee. Nach zwei Wochen merkst du den Widerstand im Daumen.', created: now - 4 * H });
  for (const u of [mira, alp, sofia]) ins('likes', { post_id: p3, user_id: u });
  const C = (g, u, text, m) => ins('chat', { group_id: g, user_id: u, text, created: now - m * 6e4 });
  for (const [u, n] of [[mira, 1], [alp, 2], [donau, 3], [adm, 4]]) db.run('UPDATE members SET invited_by=? WHERE group_id=? AND user_id=?', du, salon, u);
  C(boerse, kaya, 'Guten Morgen zusammen, heute kommen noch drei Stahlmodelle rein.', 190); C(boerse, alp, 'Hat jemand Links für 126710BLRO? Zahle gut.', 150); C(boerse, donau, 'Zwei Stück im Tresor. Stelle sie später in die Börse.', 145);
  C(salon, alp, 'Ich bringe im Januar jemanden mit, wenn das passt.', 300); C(salon, mira, 'Gern. Schick die Einladung einfach über den Club.', 280);
  const m1 = C(salon, donau, 'Was bringt ihr zum Kaminabend mit?', 200); db.run('UPDATE chat SET poll=? WHERE id=?', JSON.stringify(['Etwas aus den Fünfzigern', 'Einen Chronographen', 'Die neueste im Haus']), m1); ins('poll_votes', { msg_id: m1, user_id: mira, opt: 0 }); ins('poll_votes', { msg_id: m1, user_id: alp, opt: 0 }); ins('poll_votes', { msg_id: m1, user_id: adm, opt: 1 });
  const m2 = C(salon, mira, 'Diese hier würde ich im Januar gern zeigen. Meinungen?', 120); db.run('UPDATE chat SET listing_id=? WHERE id=?', speed, m2); for (const [u, k] of [[donau, 'anker'], [alp, 'anker'], [adm, 'zigarre']]) ins('reacts', { msg_id: m2, user_id: u, k });
  const m3 = C(salon, adm, 'Die Zeiger sind traumhaft. Bring sie unbedingt mit.', 95); db.run('UPDATE chat SET reply_to=? WHERE id=?', m2, m3); const m4 = C(salon, alp, 'Adresse und Parkplatz stehen beim Treffen. Bitte bis Freitag zusagen.', 60); db.run('UPDATE chat SET pinned=1 WHERE id=?', m4);
  // Die Tage davor wurde auch geredet, und gerade läuft eine Runde
  for (let i = 5; i >= 1; i--) { ins('chat', { group_id: salon, user_id: [mira, alp, donau][i % 3], text: ['Heute die Kleine mit dem cremefarbenen Blatt.', 'Meine geht seit der Revision wieder wie am ersten Tag.', 'Hat jemand Erfahrung mit Pferdeleder?', 'Bin am Wochenende auf der Messe. Wer noch?', 'Handaufzug. Immer Handaufzug.'][i - 1], created: now - i * D - 2 * H }); ins('chat', { group_id: salon, user_id: [adm, donau, mira][i % 3], text: ['Die steht dir.', 'Wer hat sie gemacht?', 'Ja, wird mit den Jahren nur schöner.', 'Ich. Treffen wir uns am Eingang.', 'Gibt es etwas anderes?'][i - 1], created: now - i * D - H }); }
  const runde = (g, u, kind, data, m, text, z) => { const id = ins('games', { group_id: g, user_id: u, kind, data: JSON.stringify(data), created: now - m * 6e4, ends: now + 20 * H }), k = C(g, u, text, m); db.run('UPDATE chat SET game_id=? WHERE id=?', id, k); db.run('UPDATE games SET msg_id=? WHERE id=?', k, id); for (const [w, v, s] of z) ins('moves', { game_id: id, user_id: w, val: JSON.stringify(v), score: s, created: now - (m - 3) * 6e4 }); };
  runde(salon, alp, 'tipp', { l: db.get("SELECT id FROM listings WHERE brand='A. Lange & Söhne'").id, p: 27900 }, 35, 'Preis-Tipp: Was kostet diese Uhr?', [[alp, 25500, 8.6], [mira, 29900, 7.2], [adm, 31000, 11.1]]);
  runde(chrono, tom, 'poker', { d: [7, 20, 33, 5, 11, 12, 25, 40, 3, 17, 0, 14, 28, 45, 50, 9, 22, 36, 49, 51, 1, 2, 15, 16, 30, 31, 44, 4, 18, 19] }, 50, 'Pokerrunde: fünf Karten, die beste Hand gewinnt.', [[tom, [7, 20, 33, 5, 11], 1100000], [mira, [12, 25, 40, 3, 17], 420000]]);
  for (const [g, us] of [[salon, [mira, donau]], [chrono, [tom]], [boerse, [kaya, alp]]]) for (const u of us) db.run('UPDATE members SET seen=? WHERE group_id=? AND user_id=?', now, g, u);
  const noon = new Date(now + 18 * D); noon.setHours(19, 0, 0, 0); const e1 = ins('events', { group_id: salon, user_id: mira, title: 'Kaminabend mit alten Handaufzügen', place: 'Hamburg, Bibliothek im ersten Stock', text: 'Jeder bringt eine Uhr mit, die älter ist als er selbst.', starts: noon.getTime(), max: 8, created: now }); for (const u of [mira, donau, alp]) ins('rsvp', { event_id: e1, user_id: u, created: now });
  C(chrono, sofia, 'Weiß jemand einen guten Uhrmacher in Leipzig?', 90);

  // Börse
  const T = (u, type, brand, ref, year, cond, set, price, hLeft, hAgo, note, gs, o = {}) => { const c = CATALOG[brand].find((x) => x[0] === ref); const id = ins('trades', { user_id: u, type, brand, model: c[1], ref, nref: normRef(ref), year, condition: cond, box: set ? 1 : 0, papers: set ? 1 : 0, price, note, expires: now + hLeft * H, created: now - hAgo * H, ...o }); gs.forEach((g) => ins('trade_groups', { trade_id: id, group_id: g })); return id; };
  T(alp, 'buy', 'Rolex', '126710BLRO', null, '', 1, 17500, 60, 12, 'Gern unpoliert.', [boerse], { year: 2022, firm: 'fest' });
  T(donau, 'sell', 'Audemars Piguet', '15500ST', 2021, 'Sehr gut', 1, 29500, 6, 11, 'Blaues Blatt, unpoliert.', [boerse, sport], { status: 'reserved', taken_by: nord });
  const mine = T(du, 'sell', 'Omega', '210.30.42.20.01.001', 2023, 'Sehr gut', 1, 3650, 19, 5, 'Schwarzes Blatt, Stahlband.', [boerse]);
  ins('bids', { trade_id: mine, user_id: kaya, amount: 3500, note: 'Zahle heute noch.', created: now - 2 * H });
  T(nord, 'sell', 'Tudor', '79360N', 2023, 'Ungetragen', 1, 3980, 22, 2, 'Verklebt, Karte 05/2023.', [boerse, sport]);
  T(kaya, 'buy', 'Tudor', '79030N', null, '', 1, 2400, 40, 1.5, 'Suche zwei Stück.', [sport]);
  T(kaya, 'sell', 'Rolex', '126334', 2022, 'Sehr gut', 1, 9450, 3, 1, 'Blaues Blatt, Jubilé-Band. Versand morgen.', [boerse, sport]);
  const wunsch = T(du, 'buy', 'Rolex', '126710BLNR', 2021, 'Sehr gut', 1, 13400, 120, 3, '', [boerse], { firm: 'fest', client: 'Dr. Weber', client_price: 14200 });
  ins('bids', { trade_id: wunsch, user_id: nord, amount: 13150, year: 2022, condition: 'Sehr gut', box: 1, papers: 1, note: 'Karte 03/2022, kann morgen raus.', created: now - H });
  ins('bids', { trade_id: wunsch, user_id: donau, amount: 12800, year: 2020, condition: 'Sehr gut', box: 1, papers: 0, note: 'Papiere fehlen leider.', created: now - 2 * H });
  T(donau, 'buy', 'Cartier', 'WSSA0018', 2021, '', 1, 6300, 90, .8, '', [boerse, sport], { firm: 'frage' });
  C(boerse, kaya, 'WTB 79030B full set ab 2020 bis 2,5k, Kunde wartet', 6);
  T(donau, 'sell', 'Rolex', '124270', 2023, 'Sehr gut', 1, 6600, 0.7, .4, 'Schnellverkauf, nur heute.', [boerse]);

  // Laufende Vorgänge
  ins('offers', { listing_id: speed, buyer_id: du, amount: 5000, turn: 'seller', message: 'Könnte morgen in Hamburg abholen.', created: now - 2 * H });
  const th = ins('threads', { a_id: du, b_id: mira, listing_id: speed, updated: now - H });
  ins('messages', { thread_id: th, user_id: du, text: 'Hallo Mira, ist die Uhr schon einmal geöffnet worden?', created: now - 3 * H });
  ins('messages', { thread_id: th, user_id: mira, text: 'Hallo Jonas, nein, noch nie. Die Originalaufkleber auf dem Boden sind noch drauf.', created: now - H });
  db.run('UPDATE threads SET read_b=99 WHERE id=?', th);
  // Abgeschlossene Verkäufe und Käufe der letzten zwei Jahre, damit die Rückseite der Gaudi Card etwas zu erzählen hat
  for (const [tage, titel, eur] of [[6, 'Tudor Pelagos 39', 3650], [16, 'Omega Speedmaster Moonwatch', 5450], [24, 'Rolex Datejust 36', 6900], [33, 'Cartier Santos Medium', 5600], [47, 'Longines Spirit Zulu Time', 2150], [61, 'IWC Portugieser Chronograph', 5200], [68, 'Rolex Explorer', 6350], [83, 'Omega Aqua Terra', 4300], [101, 'Grand Seiko Snowflake', 4450], [122, 'Tudor Black Bay 58', 2850], [140, 'Rolex Submariner No Date', 9200], [171, 'Zenith Chronomaster Sport', 6700], [204, 'Breitling Navitimer', 5900], [232, 'NOMOS Metro', 1750], [263, 'Rolex Milgauss', 8900], [291, 'Omega Seamaster 300', 4050], [318, 'IWC Mark XX', 4150], [392, 'Rolex GMT-Master II', 12800], [455, 'Cartier Tank Must', 2450], [540, 'Tudor Ranger', 2350], [611, 'Omega Constellation', 3200]]) ins('orders', { title: titel, buyer_id: [tom, sofia, mira][tage % 3], seller_id: du, amount: eur, status: 'received', created: now - (tage + 8) * D, updated: now - tage * D });
  const o1 = ins('orders', { title: 'NOMOS Glashütte Tangente 101', buyer_id: mira, seller_id: du, amount: 1050, status: 'received', created: now - 40 * D, updated: now - 30 * D });
  ins('reviews', { order_id: o1, author_id: mira, target_id: du, stars: 5, s_desc: 5, s_ship: 5, s_talk: 5, reply: 'Danke, viel Freude damit.', text: 'Uhr wie beschrieben, sehr gut verpackt.', created: now - 30 * D });
  const o2 = ins('orders', { title: 'Tudor Black Bay Fifty-Eight 79030N', buyer_id: tom, seller_id: kaya, amount: 2600, status: 'received', created: now - 60 * D, updated: now - 50 * D });
  ins('reviews', { order_id: o2, author_id: tom, target_id: kaya, stars: 4, s_desc: 5, s_ship: 5, s_talk: 3, text: 'Schneller Versand, Rechnung kam etwas später.', created: now - 50 * D });
  const o3 = ins('orders', { title: 'Breitling Navitimer B01 Chronograph 43 AB0138211B1P1', buyer_id: du, seller_id: nord, amount: 5900, status: 'shipped', tracking: 'Wertpaket, Übergabe morgen', created: now - 3 * D, updated: now - D });
  const R = (seller, buyer, title, st, d, v, t, text, days, tags = '', reply = '') => { const o = ins('orders', { title, buyer_id: buyer, seller_id: seller, amount: 3000, status: 'received', created: now - (days + 9) * D, updated: now - days * D }); ins('reviews', { order_id: o, author_id: buyer, target_id: seller, stars: st, s_desc: d, s_ship: v, s_talk: t, text, tags, reply, created: now - days * D }); };
  db.run("UPDATE reviews SET tags='Wie beschrieben|Gut verpackt' WHERE target_id=?", du); db.run("UPDATE reviews SET tags='Schnell|Gut verpackt' WHERE target_id=?", kaya);
  R(du, tom, 'Tudor Pelagos 39', 5, 5, 5, 5, 'Übergabe in der Bank, alles in Ruhe geprüft. Gern wieder.', 6, 'Wie beschrieben|Freundlich|Hält Absprachen ein'); R(du, sofia, 'Rolex Explorer', 4, 4, 5, 4, 'Uhr top. Auf die Rechnung musste ich zwei Tage warten.', 68, 'Wie beschrieben|Gut verpackt', 'Stimmt, die Rechnung kommt seitdem direkt mit.'); R(du, tom, 'Cartier Tank Must', 3, 3, 5, 4, 'Kratzer am Glas war im Inserat nicht zu sehen. Er hat mir dafür 80 € erlassen.', 455, 'Anders als beschrieben', 'Die Bilder waren zu dunkel, das war mein Fehler.');
  R(kaya, mira, 'Omega Speedmaster Reduced', 5, 5, 5, 5, 'Hat mir vorab ein Video vom Werk geschickt.', 96, 'Ehrlich beraten|Wie beschrieben|Freundlich'); R(kaya, sofia, 'Tudor Black Bay 41', 5, 5, 4, 5, '', 140, 'Schnell|Freundlich');
  R(nord, sofia, 'Tudor Black Bay Chrono', 5, 5, 4, 5, 'Alles offen erklärt, auch den Kratzer an der Schließe.', 20); R(nord, mira, 'Sinn 556', 5, 5, 5, 5, 'Abholung in Hamburg, sehr freundlich.', 44); R(alp, tom, 'IWC Portugieser Chronograph', 4, 4, 3, 5, 'Zoll hat gedauert, Uhr ist top.', 35); R(donau, sofia, 'Omega Seamaster Diver 300M', 5, 5, 5, 4, 'Gern wieder.', 15); R(du, tom, 'Cartier Santos', 4, 4, 5, 4, 'Band war etwas getragener als gedacht, sonst perfekt.', 70); R(kaya, sofia, 'Rolex Explorer', 5, 5, 5, 5, 'Am nächsten Tag da.', 25);
  ins('notifications', { user_id: du, text: 'Kaya Fine Watches bietet 3.500 €: Omega Seamaster Diver 300M', link: 'deal-' + mine, created: now - 2 * H });
  ins('notifications', { user_id: du, text: 'Verschickt oder übergeben: Breitling Navitimer', link: 'kauf-' + o3, created: now - D });
  ins('favorites', { user_id: du, listing_id: sub, created: now }); ins('favorites', { user_id: mira, listing_id: sub, created: now });
  for (const [a, b] of [[du, mira], [du, kaya], [tom, du], [sofia, du], [mira, du], [mira, alp], [donau, du]]) ins('follows', { user_id: a, target_id: b, created: now - 3 * D });
  ins('searches', { user_id: du, name: 'Rolex Explorer bis 6.800 €', query: JSON.stringify({ q: 'Explorer', brand: 'Rolex', pmax: '6800' }), seen: now, created: now - 9 * D });
  ins('searches', { user_id: du, name: 'Chronographen unter 6.000 €', query: JSON.stringify({ q: 'chrono', pmax: '6000' }), created: now });
  for (const [b, r, y, p] of [['Rolex', '126610LN', 2021, 9550], ['Omega', '310.30.42.50.01.001', 2021, 5200], ['NOMOS Glashütte', '101', 2017, 880]]) ins('collection', { user_id: du, brand: b, model: CATALOG[b].find((x) => x[0] === r)[1], ref: r, nref: normRef(r), year: y, buy_price: p, created: now });
  ins('invites', { code: 'KAMIN-2027', group_id: salon, created_by: du, note: 'Für Reto', max_uses: 1, expires: now + 14 * D, created: now });
  ins('reports', { user_id: sofia, kind: 'listing', target_id: sub, reason: 'Bilder zeigen eine andere Seriennummer als die Karte.', created: now - 8 * H });

  // Gebühren, Fragen und Aura
  const ch = (u, kind, title, net, days, status) => ins('charges', { user_id: u, kind, title, net, vat: Math.round(net * 0.19), bill: JSON.stringify({ name: db.get('SELECT name FROM users WHERE id=?', u).name, company: db.get('SELECT company FROM users WHERE id=?', u).company, email: 'demo', country: 'Deutschland' }), status, created: now - days * D });
  ch(du, 'sale', 'Rolex Datejust 41 126334', 14100, 4, 'open'); ch(du, 'sale', 'Omega Speedmaster Moonwatch', 7800, 12, 'open'); ch(du, 'sale', 'NOMOS Glashütte Tangente 101', 1575, 29, 'paid');
  ch(kaya, 'flat', 'Flatrate', 19900, 9, 'open'); ch(nord, 'sale', 'Breitling Navitimer B01 Chronograph 43', 8850, 1, 'open');
  db.run("UPDATE users SET plan='flat', plan_until=? WHERE id=?", now + 21 * D, kaya);
  const Q = (u, title, text, h, answers, best, topic, g) => { const id = ins('questions', { user_id: u, title, text, topic, group_id: g, created: now - h * H }); answers.forEach(([a, t, v], i) => { const x = ins('answers', { question_id: id, user_id: a, text: t, created: now - (h - 1 - i) * H }); v.forEach((w) => ins('votes', { answer_id: x, user_id: w })); if (v.length) ins('aura', { user_id: a, reason: 'answer', ref: String(id), points: 10, created: now - 10 * 6e4 }); if (i === best) db.run('UPDATE questions SET best_id=? WHERE id=?', x, id); }); };
  Q(tom, 'Wie oft sollte eine mechanische Uhr zum Service?', 'Meine läuft seit sechs Jahren ohne Probleme. Warten oder machen lassen?', 30, [[mira, 'Lass sie auf der Zeitwaage messen. Sind Gang und Amplitude gut und ist sie noch dicht, kannst du warten. Dichtungen würde ich öfter prüfen lassen als das Werk.', [tom, sofia, du]], [donau, 'Bei uns sagen wir den Kunden: spätestens, wenn sie deutlich vor- oder nachgeht.', [tom]]], 0, 'Service und Technik', einst);
  Q(sofia, 'Woran erkenne ich, ob ein Gehäuse zu stark poliert wurde?', 'Ich schaue mir am Wochenende eine gebrauchte Sportuhr an.', 7, [[alp, 'Schau auf die Kanten der Hörner. Sind sie weich und rund statt klar gezogen, wurde viel Material abgetragen.', [mira]]], -1, 'Echtheit', einst);
  Q(mira, 'Welches Band passt zu einem hellen Zifferblatt mit blauen Zeigern?', '', 3, [], -1, 'Bänder und Pflege', chrono);
  Q(sofia, 'Was bedeutet differenzbesteuert auf der Rechnung?', '', 50, [[du, 'Der Händler versteuert nur seine Marge. Auf der Rechnung steht deshalb keine Mehrwertsteuer, und du kannst auch keine abziehen.', [sofia, tom]]], 0, 'Kaufen und Verkaufen', einst);
  Q(tom, 'Reicht eine Uhr ohne Papiere als Einstieg?', 'Sie wäre deutlich günstiger.', 26, [[kaya, 'Ja, wenn du sie prüfen lässt und behalten willst. Beim Wiederverkauf bekommst du ohne Papiere meist weniger.', [tom]], [nord, 'Achte dann besonders auf die Seriennummer und lass dir die Herkunft schriftlich geben.', []]], -1, 'Kaufen und Verkaufen', einst);
  Q(mira, 'Wie lagere ich Uhren, die ich länger nicht trage?', '', 80, [[alp, 'Trocken, dunkel und nicht neben Lautsprechern oder Magneten. Eine mechanische Uhr darf ruhig stehen bleiben.', [mira, donau, tom]]], 0, 'Bänder und Pflege', chrono);
  Q(sofia, 'Kann ich eine alte Uhr mit Leuchtmasse von früher bedenkenlos öffnen?', 'Vom Flohmarkt, vermutlich fünfziger Jahre.', 2, [], -1, 'Service und Technik', einst);
  // Aura über die letzten Monate verteilt, damit Kontoauszug und Statistik etwas zu erzählen haben. Die Summe der Buchungen ergibt den Stand.
  const AB = (u, reason, points, d, ref = 'demo') => ins('aura', { user_id: u, reason, ref: ref + d, points, created: now - d * D - 5 * H });
  const tag = (d) => new Date(now - d * D).toLocaleDateString('en-CA', { timeZone: 'Europe/Berlin' });
  const V = (u, l) => l.forEach((d) => ins('aura', { user_id: u, reason: 'visit', ref: tag(d), points: 1, created: now - d * D - 5 * H }));
  V(du, [1, 2, 3, 4, 5, 6, 19, 33, 41, 58, 76]); V(mira, [1, 2, 4, 5, 6, 8, 9, 11, 13, 14, 16, 18, 19, 22, 23, 25, 27, 30, 32, 33, 36, 39, 41, 44, 47, 50, 53, 57, 61, 66, 70, 75, 81, 90]); V(donau, [1, 3, 5, 8, 12, 15, 19, 24, 31, 38, 46, 60]);
  for (const d of [2, 6, 19, 33, 41, 58]) AB(du, 'price', 4, d); AB(du, 'deal', 20, 30); AB(du, 'umsatz', 2, 30); AB(du, 'quiz', 5, 4); AB(du, 'quiz', 5, 19); AB(du, 'profile', 10, 80); AB(du, 'duel', 5, 12);
  for (const d of [2, 5]) ins("aura", { user_id: du, reason: "lap", ref: tag(d), points: 5, created: now - d * D - 4 * H });
  AB(mira, 'deal', 20, 30); AB(mira, 'umsatz', 6, 44); for (const d of [3, 17, 38, 52, 74]) AB(mira, 'best', 25, d); for (const d of [7, 14, 35]) AB(mira, 'week', 10, d); for (const d of [2, 5, 11, 16, 23, 30, 39, 47, 61]) AB(mira, 'quiz', 5, d); for (const d of [10, 24, 45]) AB(mira, 'mission', 20, d); AB(mira, 'invite', 10, 27); AB(mira, 'friend', 50, 21);
  const lm = Date.UTC(new Date(now).getUTCFullYear(), new Date(now).getUTCMonth() - 1, 12); for (const [u, n] of [[donau, 180], [kaya, 120], [alp, 90]]) ins('aura', { user_id: u, reason: 'mission', ref: 'vormonat', points: n, created: lm });
  // Rest als Handel in diesem Monat, damit die Rangliste stimmt
  const AU = (u, n, days = 3) => { const da = db.get('SELECT COALESCE(SUM(points),0) n FROM aura WHERE user_id=?', u).n; if (n > da) ins('aura', { user_id: u, reason: 'deal', ref: 'demo', points: n - da, created: now - Math.min(days * D, Math.max(0, now - Date.UTC(new Date(now).getUTCFullYear(), new Date(now).getUTCMonth(), 1))) }); db.run('UPDATE users SET aura=? WHERE id=?', Math.max(n, da), u); };
  AU(du, 168); AU(mira, 462); AU(donau, 305); AU(alp, 214); AU(kaya, 171); AU(tom, 64); AU(sofia, 41); AU(nord, 96);
  ins('redeems', { user_id: mira, kind: 'motiv', ref: 'regatta', cost: 60, created: now - 20 * D }); db.run("UPDATE users SET motiv='regatta' WHERE id=?", mira); ins('redeems', { user_id: mira, kind: 'fenster', ref: String(speed), cost: 40, created: now - 2 * D }); db.run('UPDATE listings SET spot=? WHERE id=?', now + 3 * D, speed);
  ins('redeems', { user_id: du, kind: 'reserve', cost: 25, created: now - 9 * D }); db.run('UPDATE users SET reserven=1 WHERE id=?', du);
  const yday = new Date(now - D).toLocaleDateString('en-CA', { timeZone: 'Europe/Berlin' }); db.run('UPDATE users SET streak=6, last_day=? WHERE id=?', yday, du); db.run('UPDATE users SET streak=2, last_day=? WHERE id=?', yday, mira);
  ins('posts', { user_id: sofia, text: 'Erste Uhr mit Handaufzug, seit drei Tagen am Arm. Ich gucke öfter auf den Gangschein als auf die Uhrzeit.', image: '', created: now - 3 * H });
  ins('posts', { user_id: kaya, text: 'Wir haben morgen am Stand Kaffee und zwanzig frische Ankäufe. Wer in Frankfurt ist, kommt vorbei.', image: '', created: now - 9 * H });
  // Zeitung: echte Überschriften vom 28.12.2026, damit die Vorschau ohne Netz etwas zeigt. Kurse sind Beispiele.
  const Zt = { K: ['Uhrenkosmos', 'https://www.uhrenkosmos.com/', 'de'], C: ['Chrononautix', 'https://chrononautix.com/', 'de'], N: ['Neue Uhren', 'https://www.neueuhren.de/', 'de'], Z: ['Zeigr', 'https://zeigr.com/', 'de'], F: ['Fratello', 'https://www.fratellowatches.com/', 'en'], M: ['Monochrome', 'https://monochrome-watches.com/', 'en'], A: ['aBlogtoWatch', 'https://www.ablogtowatch.com/', 'en'], S: ['SJX', 'https://watchesbysjx.com/', 'en'], T: ['Time+Tide', 'https://timeandtidewatches.com/', 'en'], W: ['WatchPro', 'https://www.watchpro.com/', 'en'], H: ['Haute Time', 'https://www.hautetime.com/', 'en'], D: ['Deployant', 'https://deployant.com/', 'en'], Q: ['Quill & Pad', 'https://quillandpad.com/', 'en'] };
  [['K', 4, 'Seiko Astron GPS Solar 2027: Wenn am Handgelenk ein Stern entsteht'], ['F', 1, 'Omega Adds Two Bronze Gold Bracelets To The Seamaster 300 And Speedmaster Chronoscope Collections'], ['F', 3, 'Why I Bought The Blancpain × Swatch Scuba Fifty Fathoms Green Abyss'], ['T', 6, 'The 3 watches Pietro wore the most in 2026 are…'], ['F', 7, 'Hands-On: The Seiko Astron HAA001 And HAB013 Starry Sky Limited Editions'], ['S', 12, 'Year in Review: Our Best Stories of 2026'], ['N', 14, 'Bulova Shelby Racer: Chronograph mit Spiegelglanz'], ['K', 21, 'Panerai und Sylvester Stallone: Dieser Zufall hatte ein Drehbuch'], ['T', 22, 'The 5 best releases from Rolex in 2026'], ['D', 23, 'Five Watches That Got the Details Right'], ['T', 25, 'Why do we still need tool watches?'], ['M', 26, 'Recap – The Best Dive Watches of 2026'], ['F', 27, 'Infrared In The Italian Alps: An IWC, A Leica MP, And The Dolomites'], ['A', 29, 'Team aBlogtoWatch’s Picks: The Top Brands Of 2026'], ['N', 38, 'Emera Sentinel SV1 SE 01-2: Titan vom Gehäuse bis zum Werk'], ['H', 47, 'Fifty Years of the Nautilus, Seventy of the Day-Date: The Milestone Watches That Defined 2026'], ['D', 48, 'New: Blancpain Villeret Traditional Chinese Calendar 2027, Year of the Fire Goat'], ['K', 50, '200 Jahre Moritz Grossmann: Von Glashütte bis zur Jade'], ['A', 46, 'BA111OD Expands Chapter 7 Chronometer Collection With A Trio Of Ceramic Watches'], ['N', 62, 'Sherpa Ultradive Golden Sun: Taucheruhr mit Gold-Zifferblatt'], ['H', 71, 'The Best Cartier Watches for 2027: From the Tank to the Santos and the Revived Roadster'], ['H', 72, 'How the Oyster Perpetual 36 Became Rolex’s Boldest Color Play'], ['C', 90, 'Rolex Preisliste: Uhren-Preise 2027 in der Bildergalerie und Revision-Kosten'], ['S', 92, 'Business News: DKSH (Finally) Sells Maurice Lacroix'], ['C', 100, 'Orient Flusso im Test: Spätzünder, ja – trotzdem eine lohnenswerte Alternative?'], ['W', 104, 'No Santa rally in sight for luxury watch business'], ['W', 106, 'Last-minute luxury: Rolex, Audemars Piguet and Chopard watches go under the hammer a week before Christmas'], ['C', 110, 'Groovy!? Glashütte Original 70s im Test'], ['Q', 112, 'The new Glashütte Original Senator chronographs reveal a technical, pragmatic character'], ['Z', 114, 'Uhrenarmbänder aus Kautschuk mit Faltschließe & Textil-Optik']]
    .forEach(([k, h, t], i) => { const [quelle, url, lang] = Zt[k]; ins('news', { url: `${url}#${i}`, kern: 'v' + i, titel: t, quelle, lang, rubrik: rubrik(t), marken: marken(t).join('|'), t: now - h * H, created: now }); });
  db.run("INSERT INTO settings(key,value) VALUES('zeitung',?)", now - 6 * H);
  // Echte Kurse in Euro je Unze vom 28.12.2026, 14:51 Uhr, aus der laufenden App
  for (const [sym, eur, t] of [['XAU', 3354.84, 1798465911000], ['XAG', 38.98, 1798465941000], ['XPT', 1294.68, 1798465914000], ['XPD', 858.58, 1798465943000]]) ins('kurse', { sym, stunde: Math.floor(now / H), eur, t });
  db.run('UPDATE chat SET rev=id WHERE rev IS NULL');
}
