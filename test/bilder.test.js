import test from 'node:test'; import assert from 'node:assert/strict';
import { mkdtempSync, existsSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { openDb, makeEnv, masse } from '../src/node-env.js';
const dir = mkdtempSync(join(tmpdir(), 'b-')), env = makeEnv(openDb(join(dir, 'x.db')), dir, {});
const png = (w, h, n = 0) => { const b = Buffer.alloc(33 + n); b.write('\x89PNG\r\n\x1a\n', 'latin1'); b.writeUInt32BE(w, 16); b.writeUInt32BE(h, 20); return b; }, als = (b, t) => `data:image/${t};base64,${b.toString('base64')}`;
test('Maße aus PNG, JPG und WebP', () => {
  assert.deepEqual(masse(png(1200, 1600), 'png'), [1200, 1600]);
  const j = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 17, 8, 6, 64, 4, 176, 3, 0, 0, 0, 0, 0, 0]); assert.deepEqual(masse(j, 'jpeg'), [1200, 1600]);
  const w = Buffer.alloc(40); w.write('RIFF', 0); w.write('WEBPVP8 ', 8); w.writeUInt16LE(1200, 26); w.writeUInt16LE(1600, 28); assert.deepEqual(masse(w, 'webp'), [1200, 1600]); assert.deepEqual(masse(Buffer.from([0xff, 0xd8, 1, 2]), 'jpeg'), [0, 0]);
});
test('Name trägt Maße, kleine Fassung liegt daneben und beide sind gültig', async () => {
  const u = await env.saveImage(als(png(2048, 1536, 500), 'png'), als(png(720, 540), 'png')); assert.match(u, /-2048x1536k\.png$/); const s = u.replace('k.png', 's.png'); assert.ok(env.okImage(u) && env.okImage(s)); assert.ok(existsSync(join(dir, s)));
  assert.match(await env.saveImage(als(png(300, 300), 'png')), /-300x300\.png$/); await assert.rejects(env.saveImage(als(png(9, 9), 'png'), 'data:text/html;base64,AAAA'), (e) => e.status === 400);
});
