// Startseite für Besucher: Marktplatz und Werkzeuge für Händler zuerst, danach die Clubs. Alles Bewegte ruht außerhalb des Bildes und lässt sich anhalten.
import { aboLos } from './abo.js';
import { h, raw, html, $, eur } from './core.js';
import { parseOffers, normRef } from './shared/parser.js';
import { tr } from './shared/i18n.js';
import { bild } from './karte.js';
import { gang } from './handel.js';
import { icon } from './icons.js';
import { parkett, parkettLos } from './parkett.js';
import { bleibt } from './shared/passt.js';
import { RANKS } from './shared/aura.js';
export { parkett, parkettLos };

/* ---------- Bewegung ---------- */
const still = () => matchMedia('(prefers-reduced-motion:reduce)').matches || navigator.connection?.saveData;
let aus = null; const ruhe = () => { if (aus == null) { aus = still(); try { const m = localStorage.getItem('ruhe'); if (m) aus = m === '1'; } catch { /* ohne Speicher */ } } return aus; };
// Sekundenzeiger über dem Film: Mitte, Drehachse und Länge stammen aus der 3D-Aufnahme
const ZEIGER = JSON.parse(`{"poker":{"m":[59.93,22.57,22.09,-56.26,485.19,625.47],"l":0.925,"f":"#1f3f86"},"zigarre":{"m":[64.43,-2.62,-2.22,-61.22,559.18,656.61],"l":0.33,"f":"#1f3f86"},"segeln":{"m":[59.79,23.16,22.61,-56.06,526.32,641.26],"l":1.36,"f":"#eef1ec"},"oldtimer":{"m":[63.58,-3.0,-1.55,-60.14,451.38,635.25],"l":0.33,"f":"#eef1ec"}}`);
const sek = (n) => { const z = ZEIGER[n], L = z.l, d = new Date(), t = d.getSeconds() + d.getMilliseconds() / 1000, z_ = (f, x = 0, y = 0) => `<g transform="matrix(${z.m.join(' ')})"><g transform="translate(${x} ${y})"><g class="sekz" style="animation-delay:-${t.toFixed(2)}s"><path fill="${f}" d="M${-0.018 * L - 0.004} ${-0.24 * L}h${0.036 * L + 0.008}L${0.006 * L + 0.002} ${L}h${-0.012 * L - 0.004}z"/><circle r="${0.045 * L + 0.012}" fill="${f}"/></g></g></g>`; return raw(`<svg class="sek" viewBox="0 0 1000 1250" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g opacity=".32">${z_('#000', 0.04, -0.05)}</g>${z_(z.f)}</svg>`); };
export const film = (n, cls = '') => h`<video class="bv ${cls}" muted loop playsinline disablepictureinpicture preload="none" poster="${bild('licht-' + n)}" data-film="${new URL(`./film/licht-${n}.mp4`, import.meta.url).pathname}" aria-hidden="true" tabindex="-1"></video>${sek(n)}`;
export const halt = () => h`<button class="halt" data-act="halt" aria-pressed="${ruhe()}"><svg viewBox="0 0 16 16" aria-hidden="true"><path class="h-p" d="M4 3h3v10H4zM9 3h3v10H9z"/><path class="h-s" d="M4 2.5 13 8l-9 5.5z"/></svg><span>${ruhe() ? 'Bewegung starten' : 'Bewegung anhalten'}</span></button>`;
let auge, takte = [];
const schalte = (el, an) => { el.classList.toggle('da', an); if (an) el.classList.add('war'); if (el.tagName !== 'VIDEO') return; if (an && !ruhe()) { if (!el.src) el.src = el.dataset.film; el.muted = true; el.play()?.catch(() => {}); } else el.pause(); };
export function bewege(root = $('#main')) {
  auge?.disconnect(); takte.forEach(clearTimeout); takte = []; document.documentElement.classList.toggle('ruhe', ruhe());
  auge = new IntersectionObserver((l) => l.forEach((x) => schalte(x.target, x.isIntersecting)), { threshold: 0.15 });
  root.querySelectorAll('.bv,.laufband,.wa,.bw').forEach((e) => auge.observe(e));
}
export const umschalten = () => { aus = !ruhe(); try { localStorage.setItem('ruhe', aus ? '1' : '0'); } catch { /* ohne Speicher */ } document.documentElement.classList.toggle('ruhe', aus); document.querySelectorAll('.halt').forEach((b) => { b.setAttribute('aria-pressed', aus); $('span', b).textContent = tr(aus ? 'Bewegung starten' : 'Bewegung anhalten'); }); document.querySelectorAll('.bv').forEach((v) => schalte(v, v.classList.contains('da'))); };

/* ---------- Beispielangebote ---------- */
const UHREN = [
  ['Rolex', 'Submariner Date', '126610LN', 11900, 'München', '1d1f24-1d1f24-b9bdc3-taucher'], ['Omega', 'Speedmaster', '310.30.42.50.01.001', 5350, 'Hamburg', '202226-202226-b9bdc3-chrono-2'],
  ['Cartier', 'Santos', 'WSSA0018', 6200, 'Düsseldorf', 'f3f1ea-d4d7db-4a3127-eckig'], ['Tudor', 'Black Bay 58', '79030B', 2450, 'Köln', '1f3556-1f3556-1f3556-taucher'],
  ['A. Lange & Söhne', 'Lange 1', '191.032', 27900, 'Wien', 'f2ede0-cf9d78-4a2b1c-dezentral'], ['Patek Philippe', 'Aquanaut', '5167A-001', 46500, 'Zürich', '2b2d31-c4c8cd-26221f-sport'],
  ['IWC', 'Portugieser', 'IW371605', 5600, 'Berlin', 'f1f0ea-d4d7db-1f3556-chrono'], ['Panerai', 'Luminor', 'PAM01312', 5700, 'Mailand', '1b1c1e-c4c8cd-5b3a25-kissen'],
  ['Rolex', 'Explorer', '124270', 6900, 'Frankfurt', '1d1f24-d4d7db-b9bdc3-schlicht'], ['Omega', 'Seamaster', '210.30.42.20.03.001', 4150, 'Stuttgart', '1f3f6d-1f3f6d-b9bdc3-taucher'],
  ['Tudor', 'Black Bay 58', '79030N', 2690, 'Leipzig', '24211f-24211f-b9bdc3-taucher'], ['Breitling', 'Navitimer', 'AB0138211B1P1', 6350, 'Salzburg', '1c1e22-c4c8cd-3a2619-chrono'],
];
const FOTO = new Map(UHREN.map((u) => [normRef(u[2]), u[5]]));
const tafel = (u) => h`<li><div class="mit-gang"><img src="${bild(u[5])}" alt="" width="800" height="1000" loading="lazy">${gang(u[5])}</div><b data-u>${u[0]}</b><span data-u>${u[1]}</span><p><strong data-u>${eur(u[3])}</strong><span>${u[4]}</span></p></li>`;
const band = () => h`<div class="laufband" role="img" aria-label="Beispielangebote auf dem Marktplatz"><ul>${UHREN.map(tafel)}</ul><ul aria-hidden="true">${UHREN.map(tafel)}</ul></div>`;

const BEWEGT = [1.2, -0.6, 2.4, 0.3, -1.1, 0.8, 1.9, -0.4, 0, 1.4, -2.2, 0.7];
// Kursband wie an der Börse: [Referenz, Preis, Veränderung in % oder Text]
export const ticker = (l, name) => { const t = (x) => h`<li><b data-u>${x[0]}</b><span data-u>${eur(x[1])}</span>${typeof x[2] === 'number' ? h`<em class="${x[2] > 0 ? 'auf' : x[2] < 0 ? 'ab' : ''}" data-u>${raw(x[2] ? `<svg viewBox="0 0 10 10" aria-hidden="true"><path d="${x[2] > 0 ? 'M5 1l4.500 8h-9z' : 'M5 9L.500 1h9z'}"/></svg>`.replaceAll('.500', '.5') : '')}${(x[2] > 0 ? '+' : x[2] < 0 ? '−' : '') + String(Math.abs(x[2])).replace('.', ',')} %</em>` : h`<em>${x[2]}</em>`}</li>`; return h`<div class="kband laufband" role="img" aria-label="${name}"><ul>${l.map(t)}</ul><ul aria-hidden="true">${l.map(t)}</ul></div>`; };

export const kopf = (cfg, suche, echt, p) => h`<section class="mh"><div class="wrap mh-k"><h1>Uhren von Leuten, die man kennt</h1><div><p>${p.free ? 'Der Marktplatz für Händler und Sammler, die sich vertrauen. Zurzeit ohne jede Gebühr.' : `Der Marktplatz für Händler und Sammler, die sich vertrauen. Ab ${pz(p.pct_trade)} pro Verkauf oder für ${eur(p.flat)} im Monat ohne Provision.`}</p>${suche}<div class="zeile"><a class="knopf voll" href="#registrieren">${cfg.openSignup ? 'Konto anlegen' : 'Mit Einladung beitreten'}</a><a class="knopf" href="#login">Anmelden</a></div></div></div>${echt ? '' : h`${band()}<div class="wrap mh-f"><span>Die Angebote sind Beispiele. Die echten siehst du nach dem Anmelden.</span>${halt()}</div>`}</section>`;

/* ---------- Nachricht wird Angebot ---------- */
const TEXTE = ['WTB Batman ab 2021 full set bis 13.500€, Kunde wartet', 'WTB 5167A 2019-2022 mint, max 45k\nWTB Hulk full set bis 14,2k', 'Rolex 126610LN 2023 full set neuwertig 11.900€\nTudor 79030B 2021 mit Box 2.450,-', 'WTS Cartier WSSA0018 2022 Box und Papiere 6.200€\nPatek 5167A-001 2020 full set 46,5k'];
const treffer = (o) => h`<li class="${o.type === 'buy' && 'gs'}">${FOTO.has(normRef(o.ref || '')) ? h`<img src="${bild(FOTO.get(normRef(o.ref)))}" alt="">` : h`<i>${raw(icon('etui'))}</i>`}<div><b data-u>${[o.brand, o.model].filter(Boolean).join(' ') || o.ref}</b><p>${o.ref && h`<span data-u>${o.ref}</span>`}${o.year && h`<span>${o.type !== 'buy' || o.year === o.year_max ? o.year : o.year_max ? `${o.year} bis ${o.year_max}` : `ab ${o.year}`}</span>`}${o.dial && h`<span>${`Blatt ${o.dial}`}</span>`}${o.firm === 'fest' && h`<span>Kauft sofort</span>`}${o.condition && h`<span>${o.condition}</span>`}${o.box && o.papers ? h`<span>Box und Papiere</span>` : o.box ? h`<span>Mit Box</span>` : ''}</p></div><p class="wp"><strong data-u>${o.price == null ? '' : eur(o.price)}</strong><small>${o.type === 'buy' ? 'Gesuch' : 'Angebot'}</small></p></li>`;
export const nachricht = () => h`<section class="wa"><header><h2>Einfügen statt abtippen</h2><p>Schick deine Liste so rein, wie du sie in WhatsApp schreibst. Greybourse macht daraus fertige Angebote.</p></header><div class="wa-g"><label><span>Deine Nachricht</span><textarea id="wa-t" rows="4" spellcheck="false" maxlength="1500">${TEXTE[0]}</textarea><small>Probier es mit einer eigenen Nachricht. Sie bleibt auf deinem Gerät.</small></label><div><span>Das kommt dabei heraus</span><ul id="wa-l" aria-live="off">${parseOffers(TEXTE[0]).map(treffer)}</ul></div></div></section>`;
function tippen() {
  const t = $('#wa-t'), l = $('#wa-l'), s = $('.wa'); if (!t) return; let eigen = false, n = 0, alt = '';
  const zeige = (fertig = true) => { const o = parseOffers(t.value), k = o.map((x) => [x.type, x.brand, x.model, x.ref].join()), neu = html(o.length ? o.map(treffer) : h`<li class="leer">${fertig && t.value.trim() ? 'Noch keine Uhr erkannt. Schreib Marke oder Referenz und den Preis.' : 'Hier erscheinen deine Uhren.'}</li>`); if (neu === alt) return; const vor = new Set(l._k || []); l.innerHTML = alt = neu; k.forEach((x, i) => { if (!vor.has(x)) l.children[i].classList.add('frisch'); }); l._k = k; };
  l._k = parseOffers(t.value).map((x) => [x.type, x.brand, x.model, x.ref].join());
  t.addEventListener('focus', () => { eigen = true; }); t.addEventListener('input', () => { eigen = true; zeige(); });
  const warte = (f, ms) => { takte.push(setTimeout(() => t.isConnected && !eigen && f(), ms)); };
  const schreib = (i) => { if (ruhe() || !s.classList.contains('da')) return warte(() => schreib(i), 600); const x = TEXTE[n]; t.value = x.slice(0, i); if (/\s$/.test(t.value) || i === x.length) zeige(false); if (i < x.length) warte(() => schreib(i + 1), x[i] === '\n' ? 420 : 34); else { n = (n + 1) % TEXTE.length; warte(() => schreib(0), 4600); } };
  n = 1; warte(() => schreib(0), 3800);
}

/* ---------- Kundenauftrag ---------- */
const BLNR = '1d1f24-d4d7db-b9bdc3-schlicht';
export const auftrag = () => h`<section class="ka bw"><header><h2>Dein Kunde sucht eine Uhr</h2><p>Stell das Gesuch ein. Kollegen bieten an, und du siehst sofort, was dir nach Steuer bleibt.</p></header><div class="ka-g"><div class="ka-k"><div><small>Gesucht für deinen Kunden</small><b data-u>Rolex Explorer 124270</b><span>ab 2022, Box und Papiere</span></div><div><small>Dein Kunde zahlt</small><b class="gr" data-u>${eur(7200)}</b></div><p>Name, Kundenpreis und Marge siehst nur du.</p></div><ul class="ka-l">${[[6500, 2023, 'München', 1], [6350, 2022, 'Wien', 1], [6200, 2021, 'Hamburg', 0]].map(([p, j, o, ok], i) => h`<li style="--i:${i}"><img src="${bild(BLNR)}" alt="" loading="lazy"><div><b data-u>${eur(p)}</b><span><span data-u>${j}</span>, ${o}</span><br><span class="${ok ? 'ja' : 'nein'}">${ok ? 'Passt genau' : 'Baujahr zu alt'}</span></div><div><span>Dir bleiben</span><strong data-u>${eur(bleibt(7200, p))}</strong></div></li>`)}</ul></div><p class="rg-n">Beispiel mit Differenzbesteuerung und 19 % Steuersatz.</p></section>`;

/* ---------- Konditionen und Marktvergleich ---------- */
// Öffentliche Preisseiten, abgerufen am 28.12.2026. Netto für gewerbliche Verkäufer. Vor jeder Änderung neu prüfen.
export const STAND = '28.12.2026';
const FREMD = [
  ['eBay', (vk, n) => n * (Math.min(vk, 990) * 0.11 + Math.max(0, vk - 990) * 0.03 + 0.45), '', '11 % bis 990 €, darüber 3 %, plus 0,45 € je Bestellung', 'https://www.ebay.de/help/selling/fees-credits-invoices/gebhren-fr-gewerbliche-verkufer-die-der-zahlungsabwicklung-teilnehmen?id=4809'],
  ['Chrono24', (vk, n) => n * vk * 0.035 + 199, 'ab', 'Mindestens 3,5 % je Uhr, plus mindestens 199 € im Monat', 'https://about.chrono24.com/de/partner'],
  ['Catawiki', (vk, n) => n * vk * 0.125, 'ab', '12,5 % je Uhr, plus fester Betrag', 'https://www.catawiki.com/fr/sell'],
];
export const kosten = (p, vk, n) => { const prov = (n * vk * p.pct) / 100, wir = p.free ? 0 : Math.min(prov, p.flat); return { wir, flat: !p.free && p.flat < prov, die: FREMD.map((f) => f[1](vk, n)) }; };
const pz = (x) => String(x).replace('.', ',') + ' %';
export const vergleich = (p, ohne) => h`<section class="mv" data-p="${JSON.stringify({ pct: p.pct, flat: p.flat, free: p.free })}"><header><h2>Mehr Marge für dich</h2><p>${p.free ? `Zurzeit zahlst du nichts. Später gelten ${pz(p.pct_trade)} in der Händlerbörse, ${pz(p.pct)} auf dem Marktplatz oder ${eur(p.flat)} im Monat ohne Provision.` : ohne ? 'So viel kostet derselbe Monat bei anderen.' : 'Wähl, was sich für dich rechnet. Einstellen kostet nichts.'}</p></header>${!p.free && !ohne && h`<dl class="mv-p"><div><dt>Händlerbörse</dt><dd data-u>${pz(p.pct_trade)}</dd><p>pro Verkauf an andere Händler</p></div><div><dt>Marktplatz</dt><dd data-u>${pz(p.pct)}</dd><p>pro Verkauf an alle</p></div><div><dt>Flatrate</dt><dd data-u>${eur(p.flat)}</dd><p>im Monat, ohne jede Provision</p></div></dl>`}
  <div class="mv-g"><div class="mv-e"><h3>Was kostet dein Monat?</h3><label>Verkaufte Uhren <output id="mv-no"></output><input type="range" id="mv-n" min="1" max="40" value="8"></label><label>Preis im Schnitt <output id="mv-vo"></output><input type="range" id="mv-v" min="1000" max="30000" step="500" value="8000"></label><div class="mv-s"><strong id="mv-r" data-u></strong><p>weniger Gebühren im Jahr als beim günstigsten der drei anderen</p></div></div>
  <ol class="mv-b">${['Greybourse', ...FREMD.map((f) => f[0])].map((n, i) => h`<li class="${i === 0 && 'wir'}"><p><b data-u>${n}</b><span>${i ? FREMD[i - 1][3] : ''}</span></p><div><i></i><strong></strong></div></li>`)}</ol></div>
  <p class="rg-n">Gebühren pro Monat für gewerbliche Verkäufer in Deutschland, ohne Umsatzsteuer, Versand und Zusatzleistungen. Greybourse-Preise für geprüfte Händler. Bei Greybourse gilt der Marktplatz oder die Flatrate, je nachdem, was günstiger ist. eBay ohne Shop-Abo. Die anderen haben mehr Reichweite und bieten teils eigene Zahlungsabwicklung. Stand ${STAND}, Quellen: ${FREMD.map((f, i) => h`${i ? ', ' : ''}<a href="${f[4]}" target="_blank" rel="noopener nofollow" data-u>${f[0]}</a>`)}.</p></section>`;
function vergleiche() {
  const s = $('.mv'); if (!s) return; const p = JSON.parse(s.dataset.p), li = [...s.querySelectorAll('.mv-b li')], rund = (x) => Math.round(x);
  const los = () => { const n = +$('#mv-n').value, v = +$('#mv-v').value, k = kosten(p, v, n), alle = [k.wir, ...k.die], m = Math.max(...alle); $('#mv-no').textContent = n; $('#mv-vo').textContent = eur(v); $('#mv-r').textContent = eur(rund((Math.min(...k.die) - k.wir) * 12));
    $('span', li[0]).textContent = tr(p.free ? 'Zurzeit kostenlos' : k.flat ? 'Mit der Flatrate' : 'Mit Provision auf dem Marktplatz'); li.forEach((l, i) => { $('i', l).style.width = Math.max(0.6, (alle[i] / m) * 100) + '%'; $('strong', l).textContent = (i && FREMD[i - 1][2] ? tr('ab') + ' ' : '') + eur(rund(alle[i])); }); };
  s.addEventListener('input', los); los();
}

/* ---------- Rechner ---------- */
const teile = (ek, vk, satz, ust) => { const st = Math.max(0, Math.round(((vk - ek) * ust) / (100 + ust))), g = Math.round(vk * satz) / 100, netto = Math.round(g); return { ek, st, g: netto, rest: vk - ek - st - netto, vk }; };
export const rechner = (p) => h`<section class="rg" data-pct="${p.pct}" data-pt="${p.pct_trade}" data-ust="${p.vat}"><header><h2>Was dir pro Uhr bleibt</h2><p>${p.free ? 'Zurzeit zahlst du keine Gebühr.' : 'Du zahlst nur, wenn du verkaufst.'}</p></header><div class="rg-g"><div class="rg-e"><div class="rg-w" role="radiogroup" aria-label="Verkauf über"><label><input type="radio" name="rg" value="pt" checked><span>Händlerbörse <b data-u>${String(p.free ? 0 : p.pct_trade).replace('.', ',')} %</b></span></label><label><input type="radio" name="rg" value="pct"><span>Marktplatz <b data-u>${String(p.free ? 0 : p.pct).replace('.', ',')} %</b></span></label></div><label>Einkauf <output id="rg-ek"></output><input type="range" id="rg-e" min="500" max="30000" step="100" value="7800"></label><label>Verkauf <output id="rg-vk"></output><input type="range" id="rg-v" min="500" max="35000" step="100" value="9200"></label></div><div class="rg-b"><p>Dein Gewinn</p><strong id="rg-r" data-u></strong><div class="rg-s" aria-hidden="true"><i class="s1"></i><i class="s2"></i><i class="s3"></i></div><dl><div><dt><i class="s1"></i>Gewinn</dt><dd data-u></dd></div><div><dt><i class="s2"></i>Steuer auf die Differenz</dt><dd data-u></dd></div><div><dt><i class="s3"></i>Gebühr an Greybourse</dt><dd data-u></dd></div></dl></div></div><p class="rg-n">Beispiel mit Differenzbesteuerung und ${p.vat} % Steuersatz. Gebühr netto, für geprüfte Händler. Ohne Versand und Aufbereitung, keine Steuerberatung.</p></section>`;
function rechne() {
  const s = $('.rg'); if (!s) return; const e = $('#rg-e'), v = $('#rg-v'), frei = !!s.querySelector('.rg-w b')?.textContent.startsWith('0 ') ;
  const los = (w) => { if (+v.value < +e.value) (w === e ? v : e).value = w === e ? e.value : v.value; const art = s.querySelector('[name=rg]:checked').value, x = teile(+e.value, +v.value, frei ? 0 : +s.dataset[art], +s.dataset.ust), m = Math.max(1, x.vk - x.ek);
    $('#rg-ek').textContent = eur(x.ek); $('#rg-vk').textContent = eur(x.vk); $('#rg-r').textContent = eur(x.rest); s.classList.toggle('minus', x.rest < 0);
    const w3 = [Math.max(0, x.rest), x.st, x.g]; [...$('.rg-s').children].forEach((i, k) => { i.style.flexGrow = (w3[k] / m) * 100; i.hidden = !w3[k]; }); s.querySelectorAll('dd').forEach((d, k) => (d.textContent = eur([x.rest, x.st, x.g][k]))); };
  s.addEventListener('input', (ev) => los(ev.target)); los(v);
}

/* ---------- Drei Bilder aus dem Alltag ---------- */
const P = [10650, 10900, 11200, 11350, 11500, 11900, 12100, 12700], X = (v) => 20 + ((v - 10400) / 2500) * 280;
const preisbild = () => h`<svg viewBox="0 0 320 190" role="img" aria-label="Preise der gleichen Referenz. Dein Preis liegt unter der Mitte."><line x1="20" x2="300" y1="120" y2="120" class="ax"/><line x1="${X(11425)}" x2="${X(11425)}" y1="66" y2="132" class="mi"/>${P.map((v, i) => h`<circle cx="${X(v)}" cy="120" r="7" style="--i:${i}"/>`)}<g class="du"><path d="M${X(11200)} 108v-44"/><circle cx="${X(11200)}" cy="120" r="10"/></g><text x="${X(11200) - 8}" y="54" text-anchor="end" class="gr">Du</text><text x="${X(11200) - 8}" y="76" text-anchor="end" data-u>11.200 €</text><text x="${X(11425) + 10}" y="54" class="gr">Mitte</text><text x="${X(11425) + 10}" y="76" data-u>11.425 €</text><text x="20" y="160" data-u>10.650 €</text><text x="300" y="160" text-anchor="end" data-u>12.700 €</text></svg>`;
const TAGE = [['Submariner', 6], ['Santos', 19], ['Speedmaster', 34], ['Portugieser', 71]];
const tagebild = () => h`<ul class="tb">${TAGE.map(([n, t], i) => h`<li class="${t > 60 && 'alt'}" style="--b:${Math.round((t / 71) * 100)}%;--i:${i}"><span data-u>${n}</span><i></i><b>${t} Tage</b></li>`)}</ul>`;
const paarbild = () => h`<div class="pb"><div><small>Gesuch aus Hamburg</small><b data-u>Tudor 79030B</b><span>bis 2.600 €</span></div><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M8 21l8 8 16-18"/></svg><div><img src="${bild('1f3556-1f3556-1f3556-taucher')}" alt="" loading="lazy"><p><small>Dein Angebot</small><b data-u>Tudor 79030B</b><span data-u>2.450 €</span></p></div></div>`;
export const alltag = () => h`<section class="ub"><header><h2>Mehr Überblick im Geschäft</h2><p>Grafiken mit Beispieldaten.</p></header><div>${[['a', preisbild(), 'Preis einschätzen', 'Sieh, was andere für dieselbe Referenz verlangen, bevor du kaufst oder einstellst.'], ['b', tagebild(), 'Standzeiten kennen', 'Dein Lager zeigt, welche Uhr zu lange Geld bindet.'], ['c', paarbild(), 'Käufer finden', 'Passt dein Angebot zu einem Gesuch, bekommt ihr beide Bescheid.']].map(([k, b, t, u]) => h`<figure class="ub-${k} bw"><div>${b}</div><figcaption><b>${t}</b><span>${u}</span></figcaption></figure>`)}</div></section>`;
/* ---------- Ränge senken die Gebühr ---------- */
export const raenge = (p) => !p.free && h`<section class="rl bw"><header><h2>Wer mitmacht, zahlt weniger</h2><p>Für Handel, gute Antworten und tägliche Aufgaben gibt es Aura. Ab 50 Aura löst du sie gegen Rabatt auf deine Marktplatzgebühr ein.</p></header><ol>${RANKS.map(([ab, n, off], i) => h`<li style="--h:${off * 2}%;--i:${i}"><div><i></i><b>${off ? `${off} %` : 'Start'}</b></div><p><strong>${n}</strong><span>ab ${ab.toLocaleString('de-DE')} Aura</span></p></li>`)}</ol><p class="rg-n">Einmal im Monat einlösbar, höchstens ${eur(p.cap)} pro Verkauf.</p></section>`;
export const beleben = () => { bewege(); tippen(); rechne(); vergleiche(); aboLos(); parkettLos(); };
