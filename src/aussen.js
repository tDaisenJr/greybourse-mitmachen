// Holt morgens die Zeitung und laufend die Edelmetallkurse. Läuft nur auf dem Server, nie im Browser.
import { FEEDS, SUCHE, METALLE, ausRss, ausGdelt, aufnehmen, kursMerken, zeitungStand } from './zeitung.js';
const pause = (ms) => new Promise((r) => { setTimeout(r, ms).unref?.(); });
async function hole(url, wer, max = 6e6) {
  const x = await fetch(url, { headers: { 'user-agent': `GreybourseZeitung/1.0 (+${wer})`, accept: 'application/rss+xml, application/xml, application/json;q=0.9, */*;q=0.5' }, signal: AbortSignal.timeout(20000), redirect: 'follow' });
  if (!x.ok) throw new Error('Status ' + x.status); const teile = []; let n = 0; for await (const b of x.body) { n += b.length; if (n > max) throw new Error('zu groß'); teile.push(b); } return Buffer.concat(teile).toString('utf8');
}
export async function zeitungHolen(db, wer, log = console.log) {
  let neu = 0, gut = 0; const aus = [];
  for (const [name, url, lang] of FEEDS) try { const l = ausRss(await hole(url, wer), name, lang); if (!l.length) throw new Error('leer'); neu += aufnehmen(db, l, Date.now()); gut++; } catch (e) { aus.push(`${name}: ${e.message}`); }
  for (const [lang, url] of SUCHE) { await pause(6500); try { const l = ausGdelt(await hole(url, wer), lang); neu += aufnehmen(db, l, Date.now()); if (l.length) gut++; else aus.push(`GDELT ${lang}: leer`); } catch (e) { aus.push(`GDELT ${lang}: ${e.message}`); } }
  if (gut) zeitungStand(db, Date.now()); db.run('DELETE FROM news WHERE created<?', Date.now() - 90 * 864e5);
  log(`Zeitung: ${neu} neue Meldungen aus ${gut} Quellen${aus.length ? `, nicht erreichbar: ${aus.join('; ')}` : ''}`); return { neu, gut };
}
let kurs = null, kursTag = 0;
async function dollar(wer) { if (kurs && Date.now() - kursTag < 6 * 36e5) return kurs; const v = JSON.parse(await hole('https://api.frankfurter.dev/v1/latest?base=USD&symbols=EUR', wer, 1e5)).rates.EUR; if (!(v > .3 && v < 3)) throw new Error('Wechselkurs unklar'); kurs = v; kursTag = Date.now(); return v; }
export async function metalleHolen(db, wer) { const e = await dollar(wer); for (const sym of Object.keys(METALLE)) { const x = JSON.parse(await hole('https://api.gold-api.com/price/' + sym, wer, 1e5)); if (x.symbol === sym && x.currency === 'USD') kursMerken(db, sym, x.price * e, Date.now(), Date.parse(x.updatedAt) || 0); await pause(1200); } }
const berlin = (t) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(t).map((x) => [x.type, x.value])); return { tag: `${p.year}-${p.month}-${p.day}`, uhr: p.hour + ':' + p.minute }; };
// Fällig: beim allerersten Start und jeden Morgen ab 5:30 Uhr deutscher Zeit einmal
export const faellig = (stand, now) => { if (!stand) return true; const a = berlin(stand), b = berlin(now); return b.uhr >= '05:30' && (a.tag < b.tag || (a.tag === b.tag && a.uhr < '05:30')); };
export function starten(db, wer) {
  let laeuft = false, fehl = 0; const zeitung = async () => { if (laeuft || Date.now() < fehl || !faellig(zeitungStand(db), Date.now())) return; laeuft = true; try { const { gut } = await zeitungHolen(db, wer); if (!gut) fehl = Date.now() + 30 * 6e4; } catch (e) { fehl = Date.now() + 30 * 6e4; console.error('Zeitung:', e.message); } finally { laeuft = false; } };
  let mFehl = 0, ruhe = 0; const metall = async () => { if (Date.now() < ruhe) return; try { await metalleHolen(db, wer); mFehl = 0; } catch (e) { mFehl++; ruhe = Date.now() + Math.min(30, mFehl) * 6e4; if (mFehl === 1) console.error('Edelmetalle:', e.message); } };
  setTimeout(zeitung, 4000).unref(); setTimeout(metall, 1500).unref(); setInterval(zeitung, 5 * 6e4).unref(); setInterval(metall, 6e4).unref();
}
