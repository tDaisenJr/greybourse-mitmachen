// Der See auf der Startseite: Himmel nach echtem Sonnenstand, die große Uhr als Gestirn, darunter fährt die Tagesregatta.
import { bigDial, tick, krone, jetzt } from './watch.js';
import { fund } from './funde.js';
import { tr } from './shared/i18n.js';
const ruhig = () => matchMedia('(prefers-reduced-motion:reduce)').matches, $ = (s) => document.querySelector(s);

/* ---------- Himmel ---------- */
// Sonnenhöhe über München zur Ortszeit, -1 bis 1
const sonne = (d) => { const doy = (d - new Date(d.getFullYear(), 0, 0)) / 864e5, dek = -.4093 * Math.cos((2 * Math.PI * (doy + 10)) / 365), b = .84, sommer = -d.getTimezoneOffset() / 60 - 1, h = d.getHours() + d.getMinutes() / 60 - sommer - 12.23; return Math.sin(b) * Math.sin(dek) + Math.cos(b) * Math.cos(dek) * Math.cos((h * Math.PI) / 12); };
// Sonnenhöhe, dann: oben, Horizont, Wasser, ferne Berge, nahe Hügel, Sterne
const FARBEN = [[-.24, '#0a1826', '#1f4152', '#0e2a36', '#1a3543', '#081a1c', 1], [-.09, '#182c48', '#8a5a5c', '#1f3848', '#2b3d53', '#0e2325', .55], [.02, '#23435a', '#df9a62', '#2f5563', '#45606f', '#143029', .08], [.16, '#23586a', '#edc994', '#2f6c76', '#54808a', '#1a4436', 0], [.42, '#1d5f70', '#b8dcd0', '#28727a', '#5a959a', '#1d5341', 0]];
const zwi = (a, b, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
export function himmel() {
  const e = $('.see'); if (!e) return; const d = jetzt(), a = sonne(d); let i = FARBEN.findIndex((x) => x[0] > a); i = i < 0 ? FARBEN.length - 1 : Math.max(1, i); const v = FARBEN[i - 1], n = FARBEN[i], k = Math.max(0, Math.min(1, (a - v[0]) / (n[0] - v[0]))), f = [1, 2, 3, 4, 5].map((q) => zwi(v[q], n[q], k));
  if (d.getHours() < 12 && a > -.2 && a < .16) f[1] = zwi(f[1], '#e3a79c', .55); // Morgenrot statt Abendgold
  ['--h1', '--h2', '--w1', '--b1', '--b2'].forEach((x, q) => e.style.setProperty(x, f[q])); const st = v[6] + (n[6] - v[6]) * k; e.style.setProperty('--st', st.toFixed(2)); e.classList.toggle('nacht', st > .4);
}
/* ---------- Mond mit echter Phase ---------- */
const mond = () => { const p = (((Date.now() - Date.UTC(2000, 0, 6, 18, 14)) / 864e5 / 29.530588853) % 1 + 1) % 1, hell = (1 - Math.cos(2 * Math.PI * p)) / 2; return { p, hell, name: ['Neumond', 'Zunehmende Sichel', 'Erstes Viertel', 'Zunehmender Mond', 'Vollmond', 'Abnehmender Mond', 'Letztes Viertel', 'Abnehmende Sichel'][Math.round(p * 8) % 8] }; };
const mondForm = (R) => { const { p } = mond(), x = Math.cos(2 * Math.PI * p) * R, zu = p < .5; return `M0 ${-R}A${R} ${R} 0 0 ${zu ? 1 : 0} 0 ${R}A${Math.abs(x).toFixed(1)} ${R} 0 0 ${(x > 0) === zu ? 0 : 1} 0 ${-R}Z`; };

/* ---------- Szene ---------- */
const HAFEN = [935, 1062, 1230, 1400], zahl = (n) => { let s = 7; return Array.from({ length: n }, () => (s = (s * 16807) % 2147483647) / 2147483647); };
const welle = (y, b, h) => { let p = `M-160 ${y}`; for (let x = -160; x < 1760; x += b) p += `q${b / 4} ${-h} ${b / 2} 0t${b / 2} 0`; return p; };
const fremd = (l) => (l || []).slice(0, 2).map((u, i) => `<g class="gb" style="--v:${i * -1.3}s" transform="translate(${[640, 800, 500, 330][i]} ${[478, 512, 516, 440][i]})"><g class="bw"><path class="r" d="M-15 0h32c-3 6-7 7-11 7H-7c-4 0-7-3-8-7z"/><path class="s1" d="M2-36C11-24 15-13 15-3H2z"/><path class="s2" d="M-1-31C-6-20-11-10-14-3h13z"/></g><text y="24">${String(u.name).replace(/[<>&"]/g, '').slice(0, 18)}</text></g>`).join('');
export function see(rennen, namen, bord) {
  const z = zahl(150), n = rennen ? rennen.filter(Boolean).length : 0, x = rennen ? HAFEN[n] : 930;
  return `<div class="see" aria-hidden="false"><svg viewBox="0 0 1600 560" preserveAspectRatio="xMaxYMax slice" class="see-b"><defs><linearGradient id="hg" x2="0" y2="1"><stop offset=".1" stop-color="var(--h1)"/><stop offset=".74" stop-color="var(--h2)"/></linearGradient><linearGradient id="sg"><stop stop-color="var(--h1)"/><stop offset=".62" stop-color="var(--h1)" stop-opacity="0"/></linearGradient><linearGradient id="lg"><stop stop-color="#fff3c9" stop-opacity="0"/><stop offset="1" stop-color="#fff3c9" stop-opacity=".6"/></linearGradient></defs>
  <rect width="1600" height="560" fill="url(#hg)"/><g class="sterne">${Array.from({ length: 50 }, (_, i) => `<circle cx="${(z[i * 3] * 1600).toFixed(0)}" cy="${(z[i * 3 + 1] * 300).toFixed(0)}" r="${(z[i * 3 + 2] * 1.5 + .7).toFixed(1)}" style="--v:${(i % 7) * .6}s"/>`).join('')}<path class="schnuppe" d="M0 0l-90 34"/></g>
  <g class="mond" transform="translate(925 88)" data-act="ei" data-k="mond"><circle r="40" fill="transparent"/><circle r="27" class="md"/><path d="${mondForm(27)}" class="mh"/></g>
  <path class="komet" d="M0 0l-220 -46 220 34z"/>
  <g transform="translate(1512 286)"><path class="strahl" d="M0 0L-1100-120V60z" fill="url(#lg)"/></g>
  <g class="gestirn par" style="--t:.35"><g transform="translate(990 34)" role="img" aria-label="Uhr mit aktueller Zeit">${bigDial(true)}</g><g class="krone" id="krone" tabindex="0" role="slider" aria-label="Krone: Uhrzeit verstellen" aria-valuemin="-1440" aria-valuemax="1440" aria-valuenow="0" transform="translate(1386 234)"><rect x="-12" y="-46" width="70" height="92" fill="transparent"/><rect x="0" y="-13" width="10" height="26" class="kh"/><rect x="8" y="-24" width="30" height="48" rx="4" class="kk"/><g class="kr"><path d="M9-18h28M9-12h28M9-6h28M9 0h28M9 6h28M9 12h28M9 18h28"/></g></g></g>
  <path class="fern par" style="--t:.6" d="M-40 420V352l70-34 58 22 82-62 54 34 74-58 66 50 60-26 88 56 74-34 70 40 90-22 90 30 120-6 110 12 130-14 104-30 62 18 76-44 70 36 60-24 80 42 40-10v86z"/>
  <g class="nah par" style="--t:1"><path d="M-40 430V342c90-34 190-40 300-14 60 14 120 22 190 24 90 4 170 30 260 46 40 6 80 10 130 12v20z"/><path d="M1470 430c20-26 60-34 170-44v50z"/><g class="turm" transform="translate(262 330)"><path d="M-9 8v-52h18V8zM-11-44h22l-2-5c5-7 3-13-4-17-3-2-4-5-5-12-1 7-2 10-5 12-7 4-9 10-4 17z"/><path d="M9 8v-22l14-8 26 8V8z"/></g><path class="tann" d="${Array.from({ length: 26 }, (_, i) => { const q = 20 + i * 27 + z[i] * 12, y = 338 + (i > 9 ? (i - 9) * 3.6 : 0) + z[i + 30] * 10, t = 22 + z[i + 60] * 20; return `M${q.toFixed(0)} ${(y - t).toFixed(0)}l${(t / 3.4).toFixed(0)} ${(t + 10).toFixed(0)}h${(-t / 1.7).toFixed(0)}z`; }).join('')}"/></g>
  <g class="wasser" data-act="ei" data-k="wasser"><rect y="408" width="1600" height="160" class="wf"/><g class="spiegel">${Array.from({ length: 6 }, (_, i) => `<rect x="${1190 - (188 - i * 14) / (i % 2 ? 1.5 : 1.1)}" y="${418 + i * 14}" width="${((188 - i * 14) / (i % 2 ? 1.5 : 1.1)) * 2}" height="${6 - i * .35}" rx="3" style="--v:${i * -.7}s;opacity:${(.5 - i * .045).toFixed(2)}"/>`).join('')}</g>${[[424, 64, 3, 34], [446, 88, 5, 26], [476, 120, 7, 20], [514, 160, 9, 15]].map(([y, b, h, s], i) => `<path class="wl" d="${welle(y, b, h)}" style="--b:${b}px;--s:${s / 4}s;opacity:${.16 + i * .06}"/>`).join('')}</g>
  ${fremd(bord)}
  <g class="lt" transform="translate(1512 408)" data-act="ei" data-k="leuchtmasse"><path class="mole" d="M-54 12l12-22h112v22z"/><path class="lw" d="M-17-10l5-96h24l5 96z"/><path class="lr" d="M-16-30l1.2-22h29.600L16-30zM-13.6-72l1.2-20h24.800l1.2 20z"/><path class="ld" d="M-15-106h30v-5h-30zM-10-111h20v-22h-20zM-14-133h28L0-150z"/><rect x="-7" y="-130" width="14" height="17" class="ll"/></g>
  ${rennen ? HAFEN.slice(1).map((q, i) => `<g class="bj ${rennen[i] ? 'da' : i === n ? 'naechste' : ''}" transform="translate(${q} 486)"><g class="bw" style="--v:${i * -.8}s"><path d="M-13 6l5-30H8l5 30z"/><path class="fahne" d="M0-24v-26l20 7-20 7"/></g><text y="38">${namen[i]}</text></g>`).join('') : ''}
  <g class="fisch" transform="translate(1085 520)"><path d="M-46 0c10-20 50-26 78-8 8 5 14 4 22-6 2 12 2 22 0 32-8-8-14-9-22-5C4 26-36 20-46 0z"/><path class="bart" d="M-44 2c-12 4-18 12-20 22M-40 6c-6 6-8 12-7 20"/><circle cx="-28" cy="-3" r="2.6"/></g>
  <g class="yacht" id="yacht" data-act="ei" data-k="boot" style="--x:${x}px"><g class="yw"><rect x="-60" y="-130" width="124" height="150" fill="transparent"/><path class="r" d="M-50 0H54c-7 17-16 22-32 22h-44c-14 0-24-9-28-22z"/><path class="ma" d="M0 0v-122"/><path class="s1" d="M5-118C34-82 48-44 50-9H5z"/><path class="s2" d="M-5-104C-18-66-34-34-48-9h43z"/><path class="wi" d="M0-122l-17 5 17 5z"/></g></g>
  <rect width="1600" height="560" fill="url(#sg)" class="schleier"/></svg></div>`.replace(/(\d\.\d)00\b/g, '$1');
}

/* ---------- Leben ---------- */
let boot = 0, klopf = 0, klopfZeit = 0;
export function seeLeben() {
  const e = $('.see'), k = $('#krone'); if (!e || !k) return; himmel(); let gesamt = 0, zurueck = 0, lauf = 0, gelaechelt = false; krone.min = 0;
  const uhr = setInterval(() => (e.isConnected ? himmel() : clearInterval(uhr)), 30000);
  const setz = (m) => { const v = Math.max(-1440, Math.min(1440, m)); krone.min = v; k.style.setProperty('--k', `${(v / 4) % 6}px`); tick(); himmel(); const d = jetzt(); k.setAttribute('aria-valuenow', Math.round(v)); k.setAttribute('aria-valuetext', d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })); if (d.getHours() % 12 === 10 && Math.abs(d.getMinutes() - 10) <= 3 && !gelaechelt) { gelaechelt = true; e.classList.add('laechelt'); setTimeout(() => { e.classList.remove('laechelt'); gelaechelt = false; }, 3000); fund('zehnzehn'); } if (Math.abs(v) >= 1440 && !e.classList.contains('komet-da')) { e.classList.add('komet-da'); setTimeout(() => e.classList.remove('komet-da'), 3500); fund('zeitreise'); } };
  // Nach dem Loslassen laufen die Zeiger von selbst auf die echte Zeit zurück
  const heim = (warte = 1800) => { clearTimeout(zurueck); cancelAnimationFrame(lauf); zurueck = setTimeout(() => { const v0 = krone.min, t0 = performance.now(), D = ruhig() ? 1 : 1400; const f = (t) => { if (!e.isConnected) { krone.min = 0; return; } const q = Math.min(1, (t - t0) / D); setz(v0 * (1 - q) ** 3); if (q < 1) lauf = requestAnimationFrame(f); }; lauf = requestAnimationFrame(f); }, warte); };
  k.addEventListener('pointerdown', (ev) => { ev.preventDefault(); k.setPointerCapture(ev.pointerId); clearTimeout(zurueck); cancelAnimationFrame(lauf); gesamt = krone.min; let y = ev.clientY, x = ev.clientX; e.classList.add('dreht'); const zieh = (q) => { gesamt = Math.max(-1440, Math.min(1440, gesamt + (y - q.clientY + q.clientX - x) * 4)); y = q.clientY; x = q.clientX; setz(gesamt); }, los = () => { k.removeEventListener('pointermove', zieh); e.classList.remove('dreht'); heim(); }; k.addEventListener('pointermove', zieh); k.addEventListener('pointerup', los, { once: true }); k.addEventListener('pointercancel', los, { once: true }); });
  k.addEventListener('wheel', (ev) => { ev.preventDefault(); setz(krone.min - Math.sign(ev.deltaY) * 5); heim(); }, { passive: false });
  k.addEventListener('keydown', (ev) => { const s = { ArrowUp: 5, ArrowRight: 5, ArrowDown: -5, ArrowLeft: -5, PageUp: 60, PageDown: -60, Home: -1440, End: 1440 }[ev.key]; if (s == null) return; ev.preventDefault(); setz(Math.abs(s) === 1440 ? s : krone.min + s); heim(4000); });
  if (!ruhig() && matchMedia('(hover:hover)').matches) e.parentElement.addEventListener('pointermove', (ev) => e.style.setProperty('--mx', (ev.clientX / innerWidth - .5).toFixed(3)));
  setz(0);
}
// Boot nach einer geschafften Boje weiterfahren lassen
export const eiAmSee = (k) => {
  const e = $('.see');
  if (k === 'mond') { const m = mond(); fund('mond', `${tr(m.name)}, ${Math.round(m.hell * 100)} %`); }
  if (k === 'boot') { const y = $('#yacht'); if (y.classList.contains('um')) return; y.classList.remove('ruck'); void y.getBoundingClientRect(); y.classList.add('ruck'); if (++boot >= 5) { boot = 0; y.classList.add('um'); setTimeout(() => y.classList.remove('um', 'ruck'), 3200); fund('kenterung'); } }
  if (k === 'wasser') { const t = Date.now(); klopf = t - klopfZeit < 1500 ? klopf + 1 : 1; klopfZeit = t; if (klopf === 3) { klopf = 0; e.classList.remove('springt'); void e.offsetWidth; e.classList.add('springt'); setTimeout(() => e.classList.remove('springt'), 1900); fund('waller'); } }
};
