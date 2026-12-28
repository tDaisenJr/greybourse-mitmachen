// Startet die App lokal mit Beispieldaten in einem eigenen, frischen Ordner: npm run demo
// Mit npm run demo:handy ist sie auch vom Handy im selben WLAN erreichbar.
import { rmSync, mkdirSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { openDb, makeEnv } from '../src/node-env.js';
import { makeServer } from '../src/http.js';
import { seed, DEMO_PASS } from '../src/seed.js';
const dir = process.env.DEMO_DIR || 'data-demo', port = Number(process.env.PORT) || 3000, wlan = process.argv.includes('--wlan');
const ip = wlan && Object.values(networkInterfaces()).flat().filter((x) => x.family === 'IPv4' && !x.internal).map((x) => x.address).sort((a, b) => b.startsWith('192.168.') - a.startsWith('192.168.'))[0];
rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
const db = openDb(dir + '/unruh.db'), env = makeEnv(db, dir, { baseUrl: 'http://localhost:' + port, demo: true, openMarket: true });
await seed(db, env);
makeServer(db, env, { limits: false }).listen(port, wlan ? '0.0.0.0' : '127.0.0.1', () => console.log(`${wlan ? (ip ? `Am Handy im selben WLAN öffnen: http://${ip}:${port}\nNur zu Hause nutzen, das Passwort unten ist öffentlich bekannt.\n` : 'Kein WLAN gefunden. Verbinde den Rechner zuerst mit dem Netz.\n') : ''}Demo: http://localhost:${port}\nHändler:   haendler@demo.test\nSammlerin: sammlerin@demo.test\nAdmin:     admin@demo.test\nPasswort:  ${DEMO_PASS}`));
