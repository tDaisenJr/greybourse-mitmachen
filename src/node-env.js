// Verbindet die Geschäftslogik mit Node: SQLite, Passwörter, Bilder, E-Mail, Push.
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import * as webpush from 'web-push';
import { SCHEMA, migrate } from './schema.js';
import { Err } from './api.js';

export function openDb(file) {
  const d = new DatabaseSync(file);
  d.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=4000; PRAGMA synchronous=NORMAL;'); d.exec(SCHEMA); migrate((q) => d.prepare(q).all(), (q) => d.exec(q));
  const cache = new Map(), st = (s) => { let x = cache.get(s); if (!x) { x = d.prepare(s); if (cache.size > 500) cache.clear(); cache.set(s, x); } return x; };
  const v = (a) => a.map((x) => (x === undefined ? null : typeof x === 'boolean' ? +x : x));
  const db = {
    all: (s, ...a) => st(s).all(...v(a)).map((x) => ({ ...x })), get: (s, ...a) => { const x = st(s).get(...v(a)); return x && { ...x }; },
    run: (s, ...a) => { const x = st(s).run(...v(a)); return { id: Number(x.lastInsertRowid), changes: Number(x.changes) }; },
    tx: (f) => { d.exec('BEGIN IMMEDIATE'); try { const x = f(); d.exec('COMMIT'); return x; } catch (e) { d.exec('ROLLBACK'); throw e; } },
    close: () => d.close(),
  };
  return db;
}
const kdf = (p, salt) => new Promise((ok, no) => scrypt(p, salt, 64, { N: 32768, r: 8, p: 1, maxmem: 128 * 1024 * 1024 }, (e, k) => (e ? no(e) : ok(k))));
const DUMMY = '00'.repeat(16) + ':' + '00'.repeat(64);

export function makeEnv(db, dir, o = {}) {
  const uploads = join(dir, 'uploads'); mkdirSync(uploads, { recursive: true });
  const vf = join(dir, 'push-schluessel.json');
  if (!existsSync(vf)) writeFileSync(vf, JSON.stringify(webpush.generateVAPIDKeys()), { mode: 0o600 });
  const sf = join(dir, 'geheimnis.txt'); if (!existsSync(sf)) writeFileSync(sf, randomBytes(32).toString('hex'), { mode: 0o600 });
  const vapid = JSON.parse(readFileSync(vf, 'utf8'));
  webpush.setVapidDetails(o.contact || 'mailto:kontakt@example.com', vapid.publicKey, vapid.privateKey);
  return {
    demo: !!o.demo, now: () => Date.now(), token: (n) => randomBytes(n).toString('base64url'), sha: (s) => createHash('sha256').update(String(s)).digest('hex'),
    hash: async (p) => { const s = randomBytes(16); return s.toString('hex') + ':' + (await kdf(p, s)).toString('hex'); },
    // Rechnet auch bei unbekannter E-Mail, damit die Antwortzeit nichts verrät
    verify: async (p, h) => { const [s, k] = (h || DUMMY).split(':'); return timingSafeEqual(await kdf(p, Buffer.from(s, 'hex')), Buffer.from(k, 'hex')) && !!h; },
    okImage: (u) => /^\/uploads\/[A-Za-z0-9_-]{20,40}\.(jpg|png|webp)$/.test(u) || (o.demo && /^(zeichnung|band):[a-z0-9,]+$/.test(u)),
    saveImage: async (data) => {
      const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(data || '')); if (!m) throw new Err(400, 'Bitte lade ein Bild als JPG, PNG oder WebP hoch.');
      const b = Buffer.from(m[2], 'base64'); if (b.length > 6e6) throw new Err(400, 'Das Bild ist zu groß.');
      const ok = m[1] === 'jpeg' ? b[0] === 0xff && b[1] === 0xd8 : m[1] === 'png' ? b.toString('latin1', 1, 4) === 'PNG' : b.toString('latin1', 8, 12) === 'WEBP';
      if (!ok) throw new Err(400, 'Diese Datei ist kein gültiges Bild.');
      const name = randomBytes(18).toString('base64url') + '.' + { jpeg: 'jpg', png: 'png', webp: 'webp' }[m[1]];
      await writeFile(join(uploads, name), b); return '/uploads/' + name;
    },
    mail: async (to, subject, text) => {
      if (o.demo || to.endsWith('.test')) return;
      if (!o.brevoKey) return console.log(`\n--- E-Mail (Versand nicht eingerichtet) ---\nAn: ${to}\nBetreff: ${subject}\n${text}\n---`);
      try {
        const x = await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: { 'api-key': o.brevoKey, 'content-type': 'application/json' }, signal: AbortSignal.timeout(10000),
          body: JSON.stringify({ sender: { email: o.mailFrom, name: o.appName }, to: [{ email: to }], subject, textContent: text }) });
        if (!x.ok) console.error('E-Mail nicht versendet:', x.status, (await x.text()).slice(0, 300));
      } catch (e) { console.error('E-Mail nicht versendet:', e.message); }
    },
    push: (uid, payload) => {
      for (const p of db.all('SELECT * FROM push WHERE user_id=?', uid))
        webpush.sendNotification(JSON.parse(p.data), JSON.stringify(payload), { TTL: 86400, timeout: 10000 }).catch((e) => { if (e.statusCode === 404 || e.statusCode === 410) db.run('DELETE FROM push WHERE endpoint=?', p.endpoint); });
    },
    secret: readFileSync(sf, 'utf8').trim(), pushKey: vapid.publicKey, baseUrl: o.baseUrl, openSignup: !!o.openSignup, openMarket: !!o.openMarket, uploads,
  };
}
