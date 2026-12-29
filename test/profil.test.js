import test from 'node:test'; import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { openDb, makeEnv } from '../src/node-env.js'; import { handle } from '../src/api.js'; import { seed } from '../src/seed.js';
const dir = mkdtempSync(join(tmpdir(), 'p-')), db = openDb(join(dir, 'x.db')), env = makeEnv(db, dir, { baseUrl: 'http://localhost', demo: true, openMarket: true }); await seed(db, env);
const als = async (m) => { const { token } = await handle(db, env, { method: 'POST', path: '/login', body: { email: m + '@demo.test', password: 'unruh-demo' } }); return (method, path, body, query) => handle(db, env, { method, path, body, query, token }); };
const du = await als('haendler'), mira = await als('sammlerin'), tom = await als('tom'), B = 'zeichnung:f3f1ea,d4d7db,4a3127,eckig', me = (await du('GET', '/config')).user;
const wirft = (p, s) => assert.rejects(p, (e) => e.status === s);
test('Bio höchstens 200 Zeichen, Profilbild einzeln änderbar', async () => {
  const b = { name: me.name, city: 'München', country: 'Deutschland', board: 1 }; await du('PUT', '/me', { ...b, bio: 'x'.repeat(200) }); await wirft(du('PUT', '/me', { ...b, bio: 'x'.repeat(201) }), 400);
  assert.equal((await mira('GET', '/users/' + me.id)).bio.length, 200); await du('PUT', '/me/foto', { photo: B }); assert.equal((await mira('GET', '/users/' + me.id)).photo, B); await wirft(du('PUT', '/me/foto', { photo: 'https://fremd.de/x.jpg' }), 400);
});
test('Uhr zeigen: Raster, mehrere Bilder, Mögen, Kommentar', async () => {
  const vor = (await mira('GET', `/users/${me.id}/posts`)).total, { id } = await du('POST', '/posts', { uhr: 'Testuhr', text: 'Neu', images: Array(7).fill(B) }), r = await mira('GET', `/users/${me.id}/posts`);
  assert.equal(r.total, vor + 1); assert.equal(r.list[0].id, id); assert.equal(r.list[0].viele, 1); const p = await mira('GET', '/posts/' + id); assert.equal(p.images.length, 5); assert.equal(p.uhr, 'Testuhr');
  await mira('POST', `/posts/${id}/like`); const k = await mira('POST', `/posts/${id}/comments`, { text: 'Schön' }); assert.equal((await du('GET', '/posts/' + id)).comments.length, 1);
  await wirft(tom('DELETE', '/comments/' + k.id), 403); await du('DELETE', '/comments/' + k.id); assert.equal((await du('GET', '/posts/' + id)).comments.length, 0); await wirft(tom('DELETE', '/posts/' + id), 403); await du('DELETE', '/posts/' + id);
  await du('POST', '/posts', { text: 'Nur Text' }); assert.equal((await mira('GET', `/users/${me.id}/posts`)).total, vor);
});
test('Privates Profil zeigt anderen keine Fotos', async () => {
  await du('PUT', '/me', { name: me.name, city: 'München', country: 'Deutschland', bio: '', privat_da: 1, privat: 1 }); assert.equal((await mira('GET', `/users/${me.id}/posts`)).total, 0); assert.ok((await du('GET', `/users/${me.id}/posts`)).total > 0);
});
test('Titelbild: Motiv, Foto, Video, aber nichts Fremdes', async () => {
  await tom('PUT', '/me/titel', { titel: 'motiv:poker' }); const id = (await tom('GET', '/config')).user.id; assert.equal((await mira('GET', '/users/' + id)).titel, 'motiv:poker');
  const { url } = await tom('POST', '/upload/film', { data: 'data:video/mp4;base64,' + Buffer.concat([Buffer.alloc(4), Buffer.from('ftypisom'), Buffer.alloc(40)]).toString('base64') }); assert.match(url, /\.mp4$/); await tom('PUT', '/me/titel', { titel: url, bild: B });
  const p = await mira('GET', '/users/' + id); assert.equal(p.titel, url); assert.equal(p.titelBild, B);
  for (const t of ['https://fremd.de/x.mp4', 'motiv:quatsch', '/uploads/../geheim.mp4']) await wirft(tom('PUT', '/me/titel', { titel: t }), 400); await wirft(tom('POST', '/upload/film', { data: 'data:video/mp4;base64,AAAAAAAAAAAAAAAA' }), 400);
  await tom('PUT', '/me', { name: 'Tom', city: 'Berlin', country: 'Deutschland', bio: '', privat_da: 1, privat: 1 }); assert.equal((await mira('GET', '/users/' + id)).titel, undefined);
});
