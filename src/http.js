import { createServer } from 'node:http';
import { createReadStream, statSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { join, extname, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { handle, listingForShare } from './api.js';

const PUB = fileURLToPath(new URL('../public', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp4': 'video/mp4', '.webm': 'video/webm', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8' };
const CSP = "default-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'";
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Eigene Textdateien gehen komprimiert raus, einmal gepackt und dann im Speicher gehalten
const PACK = new Map(); const gepackt = (file, tag) => { let x = PACK.get(file); if (x?.tag !== tag) PACK.set(file, (x = { tag, buf: gzipSync(readFileSync(file)) })); return x.buf; };
export function makeServer(db, env, { trustProxy = false, limits = true } = {}) {
  const hits = new Map(); setInterval(() => { const t = Date.now(); for (const [k, v] of hits) if (v.until < t) hits.delete(k); }, 60000).unref();
  const limited = (key, max, ms) => { const t = Date.now(); let h = hits.get(key); if (!h || h.until < t) hits.set(key, (h = { n: 0, until: t + ms })); return limits && ++h.n > max; };
  const secure = env.baseUrl.startsWith('https:'), cookie = secure ? '__Host-unruh' : 'unruh';
  // Alle Bausteine, die app.js braucht, gleich im Kopf nennen: Sie laden dann nebeneinander statt nacheinander
  const teile = new Set(); const such = (f) => { if (teile.has(f)) return; teile.add(f); for (const m of readFileSync(join(PUB, f), 'utf8').matchAll(/^(?:import|export)[^;'"]*from\s*'(\.[^']+)'/gm)) such(join(f, '..', m[1]).split(sep).join('/')); }; such('app.js');
  // Im Betrieb steckt die Fassung in der Adresse. Dateien bleiben dann ein Jahr im Handy und jede neue Fassung kommt trotzdem sofort an.
  const alles = [...teile, 'app.css', 'haus.css', 'shared/lang/en.js'], V = process.env.NODE_ENV === 'production' ? '/v-' + createHash('sha256').update(alles.map((f) => readFileSync(join(PUB, f))).join()).digest('hex').slice(0, 10) : '';
  const index = readFileSync(join(PUB, 'index.html'), 'utf8').replace(/(href|src)="(app\.css|haus\.css|app\.js)"/g, `$1="${V}/$2"`).replace('</head>', `<link rel="preload" href="${V}/fonts/archivo.woff2" as="font" type="font/woff2" crossorigin>${[...teile].map((f) => `<link rel="modulepreload" href="${V}/${f}">`).join('')}</head>`);

  return createServer(async (req, res) => {
    const send = (code, body, type = 'application/json; charset=utf-8', h = {}) => { res.writeHead(code, { 'content-type': type, ...h }); res.end(req.method === 'HEAD' ? undefined : body); };
    res.setHeader('x-content-type-options', 'nosniff'); res.setHeader('referrer-policy', 'same-origin'); res.setHeader('content-security-policy', CSP);
    if (secure) res.setHeader('strict-transport-security', 'max-age=15552000');
    try {
      const url = new URL(req.url, 'http://x'), fest = V && url.pathname.startsWith(V + '/'), path = fest ? url.pathname.slice(V.length) : url.pathname.replace(/^\/v-[0-9a-f]{10}(?=\/)/, '');
      const ip = (trustProxy && String(req.headers['x-forwarded-for'] || '').split(',').pop().trim()) || req.socket.remoteAddress;
      if (path === '/gesund') return send(200, '{"ok":true}');
      if (path.startsWith('/api/')) {
        const p = path.slice(4), write = req.method !== 'GET';
        if (limited('all' + ip, 900, 60000)) return send(429, '{"error":"Zu viele Anfragen. Warte kurz."}');
        let body = {};
        if (write) {
          // Eigene Kopfzeile verhindert, dass fremde Seiten im Namen des Nutzers schreiben
          if (req.headers['x-app'] !== '1') return send(403, '{"error":"Anfrage abgelehnt."}');
          if (['/login', '/register', '/forgot', '/reset'].includes(p) && limited('auth' + ip, 20, 15 * 60000)) return send(429, '{"error":"Zu viele Versuche. Warte 15 Minuten."}');
          if (limited('w' + ip, 240, 60000)) return send(429, '{"error":"Zu viele Anfragen. Warte kurz."}');
          const max = p.startsWith('/upload') ? 9e6 : 3e5, parts = []; let n = 0;
          for await (const x of req) { n += x.length; if (n > max) { send(413, '{"error":"Das ist zu groß."}', undefined, { connection: 'close' }); return req.destroy(); } parts.push(x); }
          try { body = JSON.parse(Buffer.concat(parts).toString() || '{}'); } catch { return send(400, '{"error":"Anfrage ungültig."}'); }
          if (!body || typeof body !== 'object' || Array.isArray(body)) body = {};
          if (p === '/login' && limited('mail' + String(body.email).toLowerCase(), 10, 15 * 60000)) return send(429, '{"error":"Zu viele Versuche. Warte 15 Minuten."}');
        }
        const token = (req.headers.cookie || '').split(/;\s*/).find((x) => x.startsWith(cookie + '='))?.slice(cookie.length + 1);
        const out = await handle(db, env, { method: req.method, path: p, query: Object.fromEntries(url.searchParams), body, token });
        const h = { 'cache-control': 'no-store' };
        if (typeof out.token === 'string') { h['set-cookie'] = `${cookie}=${out.token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${out.token ? 60 * 86400 : 0}${secure ? '; Secure' : ''}`; delete out.token; }
        const text = JSON.stringify(out); if (text.length > 1400 && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) return send(200, gzipSync(text, { level: 5 }), undefined, { ...h, 'content-encoding': 'gzip', vary: 'accept-encoding' });
        return send(200, text, undefined, h);
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') return send(405, 'Nicht erlaubt', 'text/plain');
      // Kurze Links zum Teilen, mit Vorschau für WhatsApp und Co.
      if (path === '/app') return send(302, '', 'text/plain', { location: '/#app' });
      let m = path.match(/^\/i\/([\w-]+)$/); if (m) return send(302, '', 'text/plain', { location: '/#einladung-' + m[1] });
      m = path.match(/^\/d\/([\w-]+)$/); if (m) return send(302, '', 'text/plain', { location: '/#duell-' + m[1] });
      m = path.match(/^\/a\/(\d+)$/);
      if (m) {
        const l = env.openMarket && listingForShare(db, Number(m[1])); if (!l) return send(302, '', 'text/plain', { location: '/#angebot-' + m[1] });
        const t = [l.brand.startsWith('Handarbeit') ? '' : l.brand, l.model, l.ref].filter(Boolean).join(' '), d = `${l.price.toLocaleString('de-DE')} €, ${l.condition}${l.year ? ', ' + l.year : ''}`;
        return send(200, `<!doctype html><html lang="de"><meta charset="utf-8"><title>${esc(t)}</title><meta property="og:title" content="${esc(t)}"><meta property="og:description" content="${esc(d)}">${l.image?.startsWith('/uploads/') ? `<meta property="og:image" content="${esc(env.baseUrl + l.image)}">` : ''}<meta http-equiv="refresh" content="0;url=/#angebot-${l.id}"><a href="/#angebot-${l.id}">${esc(t)}</a></html>`, 'text/html; charset=utf-8');
      }
      if (path === '/') return send(200, index, 'text/html; charset=utf-8', { 'cache-control': 'no-cache' });
      const up = path.startsWith('/uploads/'), root = up ? env.uploads : PUB;
      const file = normalize(join(root, decodeURIComponent(up ? path.slice(8) : path)));
      let st; try { st = file.startsWith(root + sep) && statSync(file); } catch { /* fehlt */ }
      if (!st || !st.isFile()) return send(404, 'Nicht gefunden', 'text/plain; charset=utf-8');
      const tag = `"${st.size.toString(36)}-${Math.round(st.mtimeMs).toString(36)}"`;
      res.setHeader('cache-control', fest || up || path.startsWith('/fonts/') || path.startsWith('/film/') || path.startsWith('/img/') ? 'private, max-age=31536000, immutable' : 'no-cache'); res.setHeader('etag', tag);
      if (req.headers['if-none-match'] === tag) { res.writeHead(304); return res.end(); }
      if (!up && /\.(js|css|json|svg)$/.test(file)) { res.setHeader('vary', 'accept-encoding'); if (/\bgzip\b/.test(req.headers['accept-encoding'] || '')) { const b = gepackt(file, tag); res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'content-encoding': 'gzip', 'content-length': b.length }); return res.end(req.method === 'HEAD' ? undefined : b); } }
      // Videos in Stücken: Safari spielt sie sonst nicht ab
      const rg = /\.(mp4|webm)$/.test(file) && /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || ''); if (/\.(mp4|webm)$/.test(file)) res.setHeader('accept-ranges', 'bytes');
      if (rg && (rg[1] || rg[2])) {
        const von = rg[1] ? +rg[1] : Math.max(0, st.size - +rg[2]), bis = rg[1] && rg[2] ? Math.min(+rg[2], st.size - 1) : st.size - 1;
        if (von > bis) { res.writeHead(416, { 'content-range': `bytes */${st.size}` }); return res.end(); }
        res.writeHead(206, { 'content-type': TYPES[extname(file)], 'content-range': `bytes ${von}-${bis}/${st.size}`, 'content-length': bis - von + 1 }); if (req.method === 'HEAD') return res.end();
        return createReadStream(file, { start: von, end: bis }).on('error', () => res.destroy()).pipe(res);
      }
      res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'content-length': st.size });
      if (req.method === 'HEAD') return res.end();
      createReadStream(file).on('error', () => res.destroy()).pipe(res);
    } catch (e) {
      if (!e.status) console.error(new Date().toISOString(), req.method, req.url.split('?')[0], e);
      if (!res.headersSent) send(e.status || 500, JSON.stringify({ error: e.status ? e.message : 'Da ist etwas schiefgelaufen. Versuch es noch einmal.' })); else res.destroy();
    }
  });
}
