// Parkett: ein kurzes Handelsspiel mit Spielgeld. Drei Uhren, je zwölf Sekunden, einmal kaufen und verkaufen. Die Kurse sind erfunden.
import { h, html, $, eur } from './core.js';
import { tr } from './shared/i18n.js';
import { bild } from './karte.js';

const LISTE = [['Submariner', '126610LN', 11900, '1d1f24-1d1f24-b9bdc3-taucher'], ['Speedmaster', '310.30.42.50.01.001', 5350, '202226-202226-b9bdc3-chrono'], ['Santos', 'WSSA0018', 6200, 'f3f1ea-d4d7db-4a3127-eckig'], ['Lange 1', '191.032', 27900, 'f2ede0-cf9d78-4a2b1c-dezentral'], ['Aquanaut', '5167A-001', 46500, '2b2d31-c4c8cd-26221f-sport'], ['Portugieser', 'IW371605', 5600, 'f1f0ea-d4d7db-1f3556-chrono'], ['Black Bay 58', '79030B', 2450, '1f3556-1f3556-1f3556-taucher'], ['Navitimer', 'AB0138211B1P1', 6350, '1c1e22-c4c8cd-3a2619-chrono']];
const DAUER = 12, N = 240, mitVz = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + eur(Math.abs(n));
export const kurs = (p, zufall = Math.random) => { const a = [[1, 0.055], [2.3, 0.04], [4.7, 0.022], [9.1, 0.009]].map(([f, g]) => [f * (0.8 + zufall() * 0.5), g * (0.7 + zufall() * 0.6), zufall() * 6.28]), trend = (zufall() - 0.5) * 0.09; return Array.from({ length: N + 1 }, (_, i) => { const t = i / N; return Math.round((p * (1 + trend * t + a.reduce((s, [f, g, w]) => s + g * Math.sin(f * t * 6.28 + w), 0) + (zufall() - 0.5) * 0.006)) / 5) * 5; }); };
// Bestmöglicher Gewinn: einmal kaufen, danach einmal verkaufen
export const moeglich = (k) => { let tief = Infinity, m = 0; for (const x of k) { tief = Math.min(tief, x); m = Math.max(m, x - tief); } return m; };
const TITEL = [[0.65, 'Meisterhändler'], [0.4, 'Alter Hase'], [0.15, 'Händler'], [-9, 'Lehrling']];
export const parkett = (mitglied) => h`<section class="pkt" data-m="${mitglied ? 1 : ''}"><header><h2>Eine Runde auf dem Parkett</h2><p>Drei Uhren, zwölf Sekunden pro Kurs. Günstig kaufen, rechtzeitig verkaufen.</p></header><div class="pk-t"><div class="pk-k"><img alt="" src="${bild(LISTE[0][3])}" width="800" height="1000"><div><b data-u>${LISTE[0][0]}</b><span data-u>${LISTE[0][1]}</span></div><strong data-u class="pk-p"></strong></div><div class="pk-c"><canvas aria-hidden="true"></canvas></div><div class="pk-u"><ol>${[0, 1, 2].map(() => h`<li><i></i><b data-u>–</b></li>`)}</ol><p class="pk-s" aria-live="polite">Spielgeld und erfundene Kurse.</p><button class="knopf pk-b">Runde starten</button></div></div></section>`;

let lauf = 0;
export function parkettLos() {
  const s = $('.pkt'); if (!s) return; const nr = ++lauf, c = $('canvas', s), x = c.getContext('2d'), B = $('.pk-b', s), S = $('.pk-s', s), P = $('.pk-p', s), punkte = [...s.querySelectorAll('.pk-u li')];
  let uhren = [], r = -1, k = kurs(LISTE[0][2]), t = 0, kauf = null, ende = null, summe = 0, beste = 0, zeit = 0, phase = 'start', sicht = false, bild0 = true;
  const farbe = (n) => (n > 0 ? '#9fd8b4' : n < 0 ? '#f2a3ab' : '#fff');
  function male() {
    const d = Math.min(2, devicePixelRatio || 1), W = c.clientWidth, H = c.clientHeight; if (!W) return; if (c.width !== Math.round(W * d)) { c.width = Math.round(W * d); c.height = Math.round(H * d); }
    x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, W, H); const lo = Math.min(...k), hi = Math.max(...k), re = W < 500 ? 12 : 76, X = (i) => (i / N) * (W - re - 8), Y = (v) => H - 22 - ((v - lo) / (hi - lo || 1)) * (H - 48), n = Math.min(N, Math.floor((t / DAUER) * N));
    x.font = '14px Instrument, sans-serif'; x.textBaseline = 'middle'; x.lineWidth = 1; for (let g = 0; g < 4; g++) { const v = lo + ((hi - lo) * g) / 3, y = Math.round(Y(v)) + 0.5; x.strokeStyle = '#ffffff24'; x.beginPath(); x.moveTo(0, y); x.lineTo(W - re, y); x.stroke(); if (re > 20) { x.fillStyle = '#c3cbc0'; x.fillText((Math.round(v / 10) * 10).toLocaleString('de-DE'), W - re + 10, y); } }
    if (kauf != null) { const y = Y(k[kauf]), bis = ende ?? n; x.fillStyle = k[bis] >= k[kauf] ? '#5fae8855' : '#c9596a66'; x.beginPath(); x.moveTo(X(kauf), y); for (let i = kauf; i <= bis; i++) x.lineTo(X(i), Y(k[i])); x.lineTo(X(bis), y); x.fill(); x.strokeStyle = '#fff'; x.setLineDash([4, 5]); x.beginPath(); x.moveTo(X(kauf), y); x.lineTo(W - re, y); x.stroke(); x.setLineDash([]); }
    x.strokeStyle = '#fff'; x.lineWidth = 2; x.lineJoin = 'round'; x.beginPath(); for (let i = 0; i <= n; i++) x[i ? 'lineTo' : 'moveTo'](X(i), Y(k[i])); x.stroke();
    const kreis = (i, f, g) => { x.beginPath(); x.arc(X(i), Y(k[i]), g, 0, 7); x.fillStyle = f; x.fill(); x.lineWidth = 2; x.strokeStyle = '#12382b'; x.stroke(); }; if (kauf != null) kreis(kauf, '#fff', 6); if (ende != null) kreis(ende, farbe(k[ende] - k[kauf]), 7); kreis(n, '#fff', 5); P.textContent = eur(k[n]);
  }
  const knopf = (text, an = true) => { B.textContent = tr(text); B.disabled = !an; };
  function naechste() {
    r++; if (r > 2) return schluss(); const u = uhren[r]; k = u.k; t = 0; kauf = ende = null; phase = 'warten'; $('.pk-k img', s).src = bild(u[3]); $('.pk-k b', s).textContent = u[0]; $('.pk-k span', s).textContent = u[1]; punkte.forEach((l, i) => l.classList.toggle('jetzt', i === r)); knopf('Kaufen'); S.textContent = tr('Warte auf einen guten Preis.');
  }
  function fertig() {
    const g = kauf == null ? 0 : k[ende] - k[kauf]; summe += g; beste += moeglich(k); phase = 'pause'; zeit = 1.7; punkte[r].classList.remove('jetzt'); punkte[r].className = g > 0 ? 'gut' : g < 0 ? 'schlecht' : 'null'; $('b', punkte[r]).textContent = kauf == null ? tr('Gepasst') : mitVz(g); knopf('Verkauft', false); if (kauf == null) knopf('Gepasst', false); S.textContent = kauf == null ? tr('Nichts gekauft, nichts verloren.') : tr(g > 0 ? 'Gut verkauft.' : g < 0 ? 'Mit Verlust verkauft.' : 'Plus minus null.');
  }
  function schluss() {
    phase = 'ende'; const q = beste ? summe / beste : 0, titel = TITEL.find((y) => q >= y[0])[1]; let alt = null; try { alt = localStorage.getItem('parkett'); if (alt == null || summe > +alt) localStorage.setItem('parkett', summe); } catch { /* ohne Speicher */ }
    S.innerHTML = html(h`<b class="pk-e"><span data-u>${mitVz(summe)}</span> <em>${titel}</em></b><span>${`Möglich waren ${eur(beste)}.`}</span> ${alt != null && h`<span>${summe > +alt ? 'Neuer Bestwert.' : `Dein Bestwert: ${mitVz(+alt)}.`}</span>`}${!s.dataset.m && h` <a class="link" href="#registrieren">Mit echten Uhren weitermachen</a>`}`); knopf('Noch eine Runde'); male();
  }
  B.addEventListener('click', () => {
    const n = Math.min(N, Math.floor((t / DAUER) * N));
    if (phase === 'start' || phase === 'ende') { uhren = [...LISTE].sort(() => Math.random() - 0.5).slice(0, 3).map((u) => Object.assign([...u], { k: kurs(u[2]) })); r = -1; summe = beste = 0; punkte.forEach((l) => { l.className = ''; $('b', l).textContent = '–'; }); naechste(); }
    else if (phase === 'warten') { kauf = n; phase = 'halten'; knopf('Verkaufen'); S.textContent = tr('Gekauft. Jetzt den richtigen Moment abwarten.'); } else if (phase === 'halten') { ende = n; fertig(); }
  });
  let vor = 0; const bildlauf = (z) => {
    if (!s.isConnected || nr !== lauf) return; const dt = Math.min(0.1, (z - vor) / 1000 || 0); vor = z; requestAnimationFrame(bildlauf); if (!sicht) return;
    if (phase === 'start') { if (document.documentElement.classList.contains('ruhe')) { if (bild0) { t = DAUER; male(); bild0 = false; } return; } t += dt; if (t > DAUER + 1.5) { t = 0; k = kurs(LISTE[0][2]); } male(); }
    else if (phase === 'warten' || phase === 'halten') { t += dt; if (phase === 'halten') { const g = k[Math.min(N, Math.floor((t / DAUER) * N))] - k[kauf]; $('b', punkte[r]).textContent = mitVz(g); } if (t >= DAUER) { t = DAUER; if (phase === 'halten') ende = N; fertig(); } male(); }
    else if (phase === 'pause') { zeit -= dt; if (zeit <= 0) naechste(); }
  };
  new IntersectionObserver(([e]) => { sicht = e.isIntersecting; if (sicht) male(); }, { threshold: 0.2 }).observe(s); male(); requestAnimationFrame(bildlauf);
}
