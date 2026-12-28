import { mkdirSync, existsSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { join, resolve } from 'node:path';
import { openDb, makeEnv } from './src/node-env.js';
import { makeServer } from './src/http.js';
import { renew } from './src/extra.js';
import { starten } from './src/aussen.js';

if (existsSync('.env')) process.loadEnvFile('.env');
const E = process.env, yes = (v) => /^(1|ja|true|yes)$/i.test(v || '');
const PORT = Number(E.PORT) || 3000, dir = resolve(E.DATA_DIR || 'data');
const baseUrl = (E.BASE_URL || (E.RAILWAY_PUBLIC_DOMAIN ? 'https://' + E.RAILWAY_PUBLIC_DOMAIN : `http://localhost:${PORT}`)).replace(/\/$/, '');
mkdirSync(dir, { recursive: true });
const db = openDb(join(dir, 'unruh.db'));
const env = makeEnv(db, dir, { baseUrl, openSignup: yes(E.OPEN_SIGNUP), openMarket: yes(E.OPEN_MARKET), brevoKey: E.BREVO_API_KEY, mailFrom: E.MAIL_FROM, appName: 'Greybourse', contact: E.ADMIN_EMAIL && 'mailto:' + E.ADMIN_EMAIL });

if (!db.get('SELECT 1 FROM users LIMIT 1')) {
  if (E.NODE_ENV === 'production' && !(E.ADMIN_EMAIL && E.ADMIN_PASSWORD)) { console.error('Noch nicht eingerichtet: Bitte ADMIN_EMAIL und ADMIN_PASSWORD als Variablen eintragen und neu starten.'); process.exit(1); }
  const email = E.ADMIN_EMAIL || 'admin@example.com', pass = E.ADMIN_PASSWORD || randomBytes(9).toString('base64url');
  if (pass.length < 8) { console.error('ADMIN_PASSWORD braucht mindestens 8 Zeichen.'); process.exit(1); }
  db.run('INSERT INTO users(email,pass,name,admin,created) VALUES(?,?,?,1,?)', email, await env.hash(pass), E.ADMIN_NAME || 'Admin', Date.now());
  console.log(`Erstes Konto angelegt: ${email}${E.ADMIN_PASSWORD ? '' : `\nPasswort (wird nur jetzt gezeigt): ${pass}`}`);
}
db.run("UPDATE users SET dealer='verified' WHERE admin=1 AND dealer='none'"); // Die Verwaltung sieht alle Bereiche
// Dauerhafter Einladungscode zum Testen. Er steht nur in der Variable DAUERCODE, nie im Code. Neuer Wert oder leer: der alte gilt nicht mehr.
{ const code = String(E.DAUERCODE || '').trim(), chef = db.get('SELECT id FROM users WHERE admin=1 ORDER BY id LIMIT 1');
  db.run("DELETE FROM invites WHERE note='Dauercode' AND code<>?", code);
  if (/^[\w-]{8,40}$/.test(code) && chef) db.run("INSERT OR IGNORE INTO invites(code,created_by,note,max_uses,expires,full,created) VALUES(?,?,'Dauercode',1000,?,1,?)", code, chef.id, Date.UTC(2099, 0, 1), Date.now());
  else if (code) console.error('DAUERCODE braucht 8 bis 40 Buchstaben oder Ziffern.'); }
// Testcode für Freunde: wird nur einmal angelegt. In der Verwaltung gelöscht bleibt er gelöscht, auch nach einem Neustart.
{ const code = String(E.TESTCODE || '').trim(), chef = db.get('SELECT id FROM users WHERE admin=1 ORDER BY id LIMIT 1');
  if (/^[\w-]{8,40}$/.test(code) && chef) db.run("INSERT OR IGNORE INTO invites(code,created_by,note,max_uses,expires,full,test,created) VALUES(?,?,'Testzugang',500,?,1,1,?)", code, chef.id, Date.UTC(2099, 0, 1), Date.now()); }
// Einmalcode: Einladung für genau eine Person, 30 Tage gültig. Ein neuer Wert in EINMALCODE legt eine neue an, benutzte und gesperrte leben nicht wieder auf.
{ const code = String(E.EINMALCODE || '').trim(), chef = db.get('SELECT id FROM users WHERE admin=1 ORDER BY id LIMIT 1');
  if (/^[\w-]{8,40}$/.test(code) && chef) db.run("INSERT OR IGNORE INTO invites(code,created_by,note,max_uses,expires,full,created) VALUES(?,?,'Einmalcode',1,?,1,?)", code, chef.id, Date.now() + 30 * 864e5, Date.now()); }
setInterval(() => { const t = Date.now(); db.run('DELETE FROM sessions WHERE expires<?', t); db.run('DELETE FROM resets WHERE expires<?', t); db.run('DELETE FROM notifications WHERE read=1 AND created<?', t - 90 * 864e5);   renew(db, t); }, 36e5).unref();
renew(db, Date.now());
const server = makeServer(db, env, { trustProxy: yes(E.TRUST_PROXY) || !!E.RAILWAY_PUBLIC_DOMAIN });
server.listen(PORT, () => console.log(`Greybourse läuft: ${baseUrl}`));
if (!/^(0|nein|false|no)$/i.test(E.NACHRICHTEN || '')) starten(db, baseUrl);
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { server.close(() => { db.close(); process.exit(0); }); server.closeIdleConnections(); setTimeout(() => process.exit(0), 5000).unref(); });
