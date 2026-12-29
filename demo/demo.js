// Vorschau ohne Server: dieselbe Geschäftslogik mit einer Datenbank im Arbeitsspeicher des Browsers.
import { SCHEMA, migrate } from '../src/schema.js';
import { handle } from '../src/api.js';
import { seed } from '../src/seed.js';
const SQL = await window.initSqlJs({}), d = new SQL.Database(); d.exec(SCHEMA);
const clean = (a) => a.map((x) => (x === undefined ? null : typeof x === 'boolean' ? +x : x));
const all = (s, ...a) => { const st = d.prepare(s); try { st.bind(clean(a)); const o = []; while (st.step()) o.push(st.getAsObject()); return o; } finally { st.free(); } };
const db = { all, get: (s, ...a) => all(s, ...a)[0], run: (s, ...a) => { d.run(s, clean(a)); const changes = d.getRowsModified(); return { changes, id: d.exec('SELECT last_insert_rowid()')[0].values[0][0] }; },
  tx: (f) => { d.exec('BEGIN'); try { const x = f(); d.exec('COMMIT'); return x; } catch (e) { d.exec('ROLLBACK'); throw e; } } };
migrate(all, (q) => d.exec(q));
const env = { secret: 'vorschau', now: Date.now, token: (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => (b % 36).toString(36)).join(''), sha: (s) => String(s), hash: async (p) => 'x' + p, verify: async (p, h) => h === 'x' + p,
  okImage: (u) => /^((zeichnung|band):[a-z0-9,]+|bild:\d+)$/.test(u), saveImage: async (x) => 'bild:' + (pics.push(x) - 1), okVideo: (u) => /^bild:\d+$/.test(u) && pics[+u.slice(5)].startsWith('data:video'), saveVideo: async (x) => 'bild:' + (pics.push(x) - 1), mail() {}, baseUrl: 'https://deine-domain.de', openSignup: false, openMarket: true };
const pics = []; await seed(db, env);
let token = ''; const show = (o) => JSON.parse(JSON.stringify(o), (k, v) => (typeof v === 'string' && /^bild:\d+$/.test(v) ? pics[+v.slice(5)] : v));
const hide = (o) => JSON.parse(JSON.stringify(o ?? {}), (k, v) => (typeof v === 'string' && pics.includes(v) ? 'bild:' + pics.indexOf(v) : v));
window.unruhDemo = async (method, path, body) => { const [p, q] = path.split('?'); const r = await handle(db, env, { method, path: p, query: Object.fromEntries(new URLSearchParams(q)), body: path.startsWith('/upload') ? body : hide(body), token }); if (typeof r.token === 'string') { token = r.token; delete r.token; } return show(r); };
const login = async (email) => { if (token) await window.unruhDemo('POST', '/logout', {}); await window.unruhDemo('POST', '/login', { email, password: 'unruh-demo' }); };
const app = await import('../public/app.js'), sel = document.getElementById('rolle');
await login(sel.value); await app.start();
sel.addEventListener('change', async () => { await login(sel.value); history.replaceState(null, '', '#start'); await app.start(); });
