// Macht aus einem Inserat ein fertiges Bild für Instagram, WhatsApp-Status und Gruppen. Entsteht ganz auf dem Gerät.
import { $, h, eur } from './core.js';
import { BILDER } from './bilder.js';
import { bild } from './karte.js';
import { tr } from './shared/i18n.js';
const FARBEN = { gruen: ['#0f2e23', '#eef1ec', '#a9b8ac', 'Flaschengrün'], hell: ['#c3cbc0', '#0f2e23', '#42564b', 'Seegrün'], wein: ['#5e1420', '#f7eeea', '#d9aeb0', 'Bordeaux'] };
const quelle = (u) => { if (/^\/uploads\/|^data:image/.test(u)) return u; const n = String(u).replace(':', '-').replace('zeichnung-', '').replaceAll(',', '-'); return BILDER.has(n) ? bild(n) : ''; };
const laden = (u) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Das Foto lässt sich nicht laden.')); i.src = u; });
const F = (px, w = 500, breit = '') => `${w} ${breit} ${px}px Instrument, sans-serif`.replace('  ', ' ');
function zeilen(x, t, max, n) { const l = []; let z = ''; for (const w of t.split(' ')) { if (z && x.measureText(z + ' ' + w).width > max) { l.push(z); z = w; } else z = z ? z + ' ' + w : w; } l.push(z); if (l.length > n) { l.length = n; l[n - 1] += ' …'; } return l; }
function logo(x, X, Y, g, farbe) { x.save(); x.translate(X, Y); x.scale(g / 32, g / 32); x.strokeStyle = farbe; x.lineWidth = 3; x.lineCap = 'round'; for (const p of ['M24.2 6.2A12.8 12.8 0 1 0 28.8 16H16', 'M16 16l5.6-6.7']) x.stroke(new Path2D(p)); x.restore(); }
async function male(l, foto, o) {
  await Promise.all([document.fonts.load(F(60, 500, 'expanded')), document.fonts.load(F(30, 600))]);
  const W = 1080, H = o.format === 'story' ? 1920 : 1350, unten = o.format === 'story' ? 230 : 64, R = 72, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), [grund, hell, matt] = FARBEN[o.farbe]; x.textBaseline = 'alphabetic';
  x.font = F(66, 500, 'expanded'); const name = zeilen(x, [l.brand.startsWith('Handarbeit') ? '' : l.brand, l.model].filter(Boolean).join(' '), W - 2 * R, 2);
  const daten = [l.ref && l.cat !== 'band' && 'Ref. ' + l.ref, l.year && String(l.year), l.mm && String(l.mm).replace('.', ',') + ' mm'].filter(Boolean).join(', '), stand = [tr(l.condition), l.box && l.papers ? tr('Box und Papiere') : l.box ? tr('mit Box') : l.papers ? tr('mit Papieren') : ''].filter(Boolean).join(', ');
  const tief = 70 + name.length * 76 + (daten ? 48 : 0) + 46 + (o.preis ? 104 : 30) + 86 + unten, FH = H - tief;
  x.fillStyle = grund; x.fillRect(0, 0, W, H); const k = Math.max(W / foto.width, FH / foto.height), bw = W / k, bh = FH / k; x.imageSmoothingQuality = 'high'; x.drawImage(foto, (foto.width - bw) / 2, (foto.height - bh) * .45, bw, bh, 0, 0, W, FH);
  if (o.symbol) { x.font = F(24); const t = tr('Symbolbild'), b = x.measureText(t).width; x.fillStyle = grund; x.fillRect(R, FH - 44, b + 32, 45); x.fillStyle = matt; x.fillText(t, R + 16, FH - 13); }
  let y = FH + 70; x.fillStyle = hell; x.font = F(66, 500, 'expanded'); for (const z of name) { y += 62; x.fillText(z, R, y); y += 14; }
  x.fillStyle = matt; x.font = F(32); if (daten) { y += 44; x.fillText(daten, R, y); y += 4; } y += 42; x.fillText(stand, R, y);
  if (o.preis) { y += 92; x.fillStyle = hell; x.font = F(74, 600); x.fillText(tr(eur(l.price)), R, y); } y = H - unten;
  x.fillStyle = hell; logo(x, R, y - 33, 42, hell); x.font = F(32, 500, 'expanded'); x.fillText('Greybourse', R + 54, y); const wo = [l.city, l.country && tr(l.country)].filter(Boolean).join(', '); x.font = F(30); x.fillStyle = matt; x.textAlign = 'right'; x.fillText(wo, W - R, y, 560);
  return new Promise((ok) => c.toBlob(ok, 'image/jpeg', .92));
}
export async function plakat(l, { dlg, toast, link }) {
  const u = (l.images || []).map(quelle).find(Boolean); if (!u) return toast('Lade zuerst ein Foto der Uhr hoch.');
  const o = { format: 'post', farbe: 'gruen', preis: true, symbol: !/^(\/uploads|data:)/.test(u) }, foto = await laden(u); let datei = null, url = '', lauf = 0;
  dlg(h`<div class="plakat"><h2>Bild zum Teilen</h2><div class="pl-bild"><img alt="Vorschau des Bildes"></div>
    <div class="umschalter" role="group" aria-label="Format"><button type="button" data-pl="format" data-w="post" aria-pressed="true">Beitrag</button><button type="button" data-pl="format" data-w="story" aria-pressed="false">Story und Status</button></div>
    <div class="zeile zw"><div class="pl-farben" role="group" aria-label="Farbe">${Object.entries(FARBEN).map(([k, f]) => h`<button type="button" data-pl="farbe" data-w="${k}" aria-label="${f[3]}" aria-pressed="${k === 'gruen' ? 'true' : 'false'}" style="--f:${f[0]}"></button>`)}</div><label class="haken"><input type="checkbox" data-pl="preis" checked>Preis zeigen</label></div>
    <div class="zeile"><button type="button" class="knopf voll" data-pl="teilen" hidden>Teilen</button><button type="button" class="knopf" data-pl="laden">Bild speichern</button><button type="button" class="knopf" data-pl="text">Text kopieren</button></div></div>`);
  const p = $('.plakat'), img = $('img', p), text = [[l.brand.startsWith('Handarbeit') ? '' : l.brand, l.model, l.ref].filter(Boolean).join(' '), [l.year, tr(l.condition), l.box && l.papers && tr('Box und Papiere')].filter(Boolean).join(', ')].join('\n');
  const worte = () => [text, o.preis && tr(eur(l.price)), link].filter(Boolean).join('\n');
  const neu = async () => { const n = ++lauf, b = await male(l, foto, o); if (n !== lauf || !p.isConnected) return; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(b); img.src = url; datei = new File([b], `${[l.brand, l.model].join('-').replace(/[^A-Za-z0-9]+/g, '-').toLowerCase()}-${o.format}.jpg`, { type: 'image/jpeg' }); $('[data-pl=teilen]', p).hidden = !navigator.canShare?.({ files: [datei] }); };
  p.addEventListener('change', (e) => { if (e.target.dataset.pl === 'preis') { o.preis = e.target.checked; neu(); } });
  p.addEventListener('click', async (e) => {
    const b = e.target.closest('button[data-pl]'); if (!b) return; const a = b.dataset.pl;
    if (a === 'format' || a === 'farbe') { o[a] = b.dataset.w; for (const x of p.querySelectorAll(`[data-pl=${a}]`)) x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); return neu(); } if (!datei) return;
    if (a === 'laden') { const k = Object.assign(document.createElement('a'), { href: url, download: datei.name }); k.click(); toast('Bild gespeichert'); }
    if (a === 'text') { try { await navigator.clipboard.writeText(worte()); toast('Text kopiert'); } catch { toast('Kopieren ging nicht.'); } }
    if (a === 'teilen') try { await navigator.share({ files: [datei], text: worte() }); } catch (f) { if (f.name !== 'AbortError') toast('Teilen ging nicht. Speichere das Bild stattdessen.'); }
  });
  await neu();
}
