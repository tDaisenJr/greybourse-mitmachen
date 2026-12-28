// Die Handelsansicht: Karten mit technischen Daten, Liste, Bühne und die Startseite als Marktplatz. Alle Zahlen stammen aus den Inseraten.
import { h, raw, html, $, eur, ago } from './core.js';
import { GANG } from './gang.js';
import { icon } from './icons.js';
import { tr } from './shared/i18n.js';
const still = () => matchMedia('(prefers-reduced-motion:reduce)').matches || document.documentElement.classList.contains('ruhe');
const name = (u) => String(u || 'zeichnung:e9e4e6,cfc8cb,cfc8cb,schlicht').replace('zeichnung:', '').replace(':', '-').replaceAll(',', '-'), z2 = (n) => +n.toFixed(2);

/* ---------- Laufender Sekundenzeiger ---------- */
// Die Studiobilder haben keinen Sekundenzeiger. Er wird hier über das Bild gelegt und zeigt die echte Sekunde. Lage und Länge kommen aus der 3D-Aufnahme (tools/fotos/gang.py).
const zeiger = (l, f, x = 0, y = 0) => `<g transform="translate(${x} ${y})"><g class="gz"><path fill="${f}" d="M${z2(-.012 * l - .006)} ${z2(-.24 * l)}h${z2(.024 * l + .012)}L${z2(.004 * l + .003)} ${z2(l)}h${z2(-.008 * l - .006)}z"/><circle r="${z2(.035 * l + .018)}" fill="${f}"/></g></g>`;
export const gang = (u) => { const g = GANG[name(u)]; return g ? raw(`<svg class="gang" viewBox="0 0 800 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g transform="matrix(${g.m.join(' ')})"><g opacity=".3">${zeiger(g.l, '#000', .04, -.05)}</g>${zeiger(g.l, '#' + (g.f || 'e6e8ea'))}</g></svg>`) : ''; };
// Maßlinie für den Durchmesser, nur auf den Studiobildern, weil dort die Lage des Gehäuses bekannt ist
const mass = (u, mm) => { const g = GANG[name(u)]; if (!g || !mm) return ''; const [a, b, c, d, e, f] = g.m, p = (x, y) => [z2(a * (x + g.c[0]) + c * (y + g.c[1]) + e), z2(b * (x + g.c[0]) + d * (y + g.c[1]) + f)], L = (...q) => q.map((x, i) => (i ? 'L' : 'M') + p(...x).join(' ')).join(''), r = g.r, t = p(0, 2.72), w = Math.atan2(b, a) * 180 / Math.PI;
  return raw(`<svg class="mass" viewBox="0 0 800 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path pathLength="1" d="${L([-r, .4], [-r, 2.62])}"/><path pathLength="1" d="${L([r, .4], [r, 2.62])}"/><path pathLength="1" class="q" d="${L([-r, 2.45], [-.62, 2.45])}"/><path pathLength="1" class="q" d="${L([r, 2.45], [.62, 2.45])}"/><g transform="translate(${p(0, 2.45).join(' ')}) rotate(${z2(w)})"><rect x="-66" y="-21" width="132" height="42" rx="4"/><text y="10" text-anchor="middle">${String(mm).replace('.', ',')} mm</text></g></svg>`); };
let auge; const sieht = (e) => { if (!e.dataset.da) { e.dataset.da = 1; auge.observe(e); } };
export function gangLos() {
  auge = new IntersectionObserver((l) => { for (const x of l) { if (x.isIntersecting) { const d = new Date(), s = d.getSeconds() + d.getMilliseconds() / 1000; for (const z of x.target.querySelectorAll('.gz')) z.style.animationDelay = `-${s.toFixed(2)}s`; } x.target.classList.toggle('an', x.isIntersecting); } });
  const alle = (n) => { if (n.nodeType !== 1) return; if (n.matches('.gang,.mehrb')) sieht(n); n.querySelectorAll('.gang,.mehrb').forEach(sieht); };
  alle(document.body); new MutationObserver((l) => l.forEach((m) => m.addedNodes.forEach(alle))).observe(document.body, { childList: true, subtree: true });
  // Karten mit mehreren Fotos zeigen reihum das nächste, immer nur eine Karte zur Zeit
  let i = 0; setInterval(() => { if (document.hidden || still()) return; const k = [...document.querySelectorAll('.mehrb.an')]; if (!k.length) return; const e = k[i++ % k.length], b = [...e.children].filter((x) => x.tagName !== 'I'), j = b.findIndex((x) => x.classList.contains('vor')); b[j]?.classList.remove('vor'); b[(j + 1) % b.length].classList.add('vor'); }, 2600);
}

/* ---------- Bausteine ---------- */
// Treppe statt Kurve: ein Preis gilt, bis er geändert wird
const treppe = (v, w, hh, bis = Date.now()) => { const p = v.map((x) => x[1]), lo = Math.min(...p), hi = Math.max(...p), t0 = v[0][0], T = Math.max(1, bis - t0), X = (t) => z2(((t - t0) / T) * w), Y = (q) => z2(hi === lo ? hh / 2 : 3 + (1 - (q - lo) / (hi - lo)) * (hh - 6)); let d = `M0 ${Y(p[0])}`; v.slice(1).forEach((x) => { const k = Math.min(w * .86, Math.max(w * .12, X(x[0]))); d += `H${k}V${Y(x[1])}`; }); return { d: d + `H${w}`, y: Y(p.at(-1)) }; };
const funke = (v) => { const t = treppe(v, 56, 20); return raw(`<svg class="funke" viewBox="0 0 60 20" aria-hidden="true"><path pathLength="1" d="${t.d}"/><circle cx="56" cy="${t.y}" r="2.2"/></svg>`); };
export const runter = (l) => { const v = l.verlauf; return v && v.at(-2)[1] > v.at(-1)[1] ? v.at(-2)[1] : 0; };
const lageT = (l) => { const d = l.price / l.lage.median - 1; return d < -.03 ? ['gut', 'Unter Vergleich'] : d > .03 ? ['hoch', 'Über Vergleich'] : ['', 'Üblicher Preis']; };
const skala = (l) => { const m = l.lage, lo = Math.min(m.low, l.price), hi = Math.max(m.high, l.price); return h`<span class="hs s-${lageT(l)[0]}"><i aria-hidden="true"><b style="left:${hi === lo ? 50 : z2(((l.price - lo) / (hi - lo)) * 100)}%"></b></i><span>${lageT(l)[1]}</span></span>`; };
export const bezug = (l) => { const b = l.bezug; return b && h`<span class="bz">${raw(icon(b.k === 'club' ? 'reden' : 'haken'))}<span>${b.k === 'handel' ? (b.n === 1 ? 'Schon 1 Mal gehandelt' : `Schon ${b.n} Mal gehandelt`) : b.k === 'folge' ? 'Du folgst' : h`<span data-u>${b.name}</span>`}</span></span>`; };

export function bauen(X) {
  const { V, A, me, foto, nm, ort, heart, STAT, setText, mm, pic } = X;
  const daten = (l) => (l.cat === 'band' ? [mm(l.lug), l.material] : [l.year || null, l.mm && mm(l.mm), setText(l)]).filter(Boolean), mail = (l) => h`<span class="kv">${l.seller.nrating > 0 && h`<span class="kv-s" data-u>${raw('<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1.500l2.600 5.600 6 .7-4.400 4.200 1.100 6L10 15l-5.300 3 1.100-6L1.400 7.800l6-.7z"/></svg>'.replace(/(\.\d)00/g, '$1'))}${String(l.seller.rating).replace('.', ',')}</span>`}<span data-u>${l.seller.name}</span>${l.seller.dealer && raw(`<span class="kv-h" title="${tr('Geprüfter Händler')}">${icon('siegel')}</span>`)}</span>`;
  const bild = (l, alt) => (l.bilder ? h`<div class="foto mehrb">${l.bilder.map((u, i) => h`<span class="${i === 0 && 'vor'}">${pic(u, i ? '' : alt)}${gang(u)}</span>`)}<i aria-hidden="true">${l.bilder.length}</i></div>` : foto(l.image, alt));
  const marke = (l) => (l.status !== 'active' ? h`<span class="marke zu">${STAT[l.status]}</span>` : l.vorne ? h`<span class="marke zu">Schaufenster</span>` : l.group_id ? h`<span class="marke zu">Nur im Club</span>` : runter(l) ? h`<span class="marke m-tief" data-u>−${eur(runter(l) - l.price)}</span>` : l.created > Date.now() - 864e5 ? h`<span class="marke m-neu">Neu</span>` : '');
  const preis = (l) => h`<span class="preis"><b data-u>${eur(l.price)}</b>${runter(l) > 0 && h`<s data-u>${eur(runter(l))}</s>`}${l.verlauf && funke(l.verlauf)}</span>`;
  X.card = (l) => h`<article class="karte hk"><a href="#angebot-${l.id}"><div class="hk-b">${bild(l, nm(l))}${marke(l)}</div><h3 data-u>${nm(l)}</h3>${l.ref && h`<p class="hk-r" data-u>${l.ref}</p>`}<p class="hk-d">${daten(l).map((x) => h`<span>${x}</span>`)}</p>${preis(l)}${l.lage && skala(l)}<div class="klein-t">${ort(l)}</div>${bezug(l)}${mail(l)}</a>${heart(l)}</article>`;
  X.cards = (list) => h`<div class="karten">${list.map(X.card)}</div>`;
  X.zeilen = (list) => h`<div class="hz"><div class="hz-k" aria-hidden="true"><span></span><span>Uhr</span><span>Daten</span><span>Zustand</span><span>Vergleich</span><span>Anbieter</span><span>Preis</span></div>${list.map((l) => h`<article class="hz-r"><a href="#angebot-${l.id}">${bild(l, '')}<div class="hz-n"><b data-u>${nm(l)}</b><span data-u>${l.ref}</span>${bezug(l)}</div><p class="hk-d hz-d">${daten(l).map((x) => h`<span>${x}</span>`)}</p><span class="hz-z">${l.condition}</span><span class="hz-l">${l.lage ? skala(l) : h`<span class="mute" data-u>–</span>`}</span><span class="hz-a">${mail(l)}${ort(l)}</span>${preis(l)}</a>${heart(l)}</article>`)}</div>`;

  /* ---------- Bühne ---------- */
  const tafel = (l) => h`<dl>${[['Baujahr', l.year || 'unbekannt'], ['Gehäuse', l.mm && mm(l.mm)], ['Material', l.material], ['Aufzug', l.movement], ['Zustand', l.condition], ['Umfang', setText(l)]].filter((x) => x[1]).map(([a, b]) => h`<div><dt>${a}</dt><dd>${b}</dd></div>`)}</dl>`;
  const szene = (l, i) => h`<article class="hb-s ${i === 0 && 'an'}" ${i > 0 && raw('inert')}><a class="hb-f" href="#angebot-${l.id}" tabindex="-1" aria-hidden="true">${foto(l.image, '')}${mass(l.image, l.mm)}</a><div class="hb-t">${bezug(l) || h`<span class="bz">${raw(icon('glocke'))}<span>${`Eingestellt ${ago(l.created).replace(/\.$/, '')}`}</span></span>`}<h2><a href="#angebot-${l.id}"><small data-u>${l.brand}</small><span data-u>${l.model}</span></a></h2>${l.ref && h`<p class="hb-r" data-u>${l.ref}</p>`}${tafel(l)}<div class="hb-p">${preis(l)}${l.lage && skala(l)}</div><div class="hb-u">${ort(l)}${mail(l)}</div><a class="knopf voll" href="#angebot-${l.id}">Ansehen</a></div></article>`;
  const buehne = (list) => list.length > 0 && h`<section class="hb" aria-label="Im Fokus" aria-roledescription="Karussell">${list.map(szene)}${list.length > 1 && h`<nav aria-label="Uhr wählen">${list.map((l, i) => h`<button data-act="hb" data-i="${i}" aria-label="${nm(l)}" ${i === 0 && raw('aria-current="true"')}><i></i></button>`)}<button class="hb-h" data-act="hb-halt" aria-label="Anhalten" aria-pressed="false"><svg viewBox="0 0 16 16" aria-hidden="true"><path class="h-p" d="M4 3h3v10H4zM9 3h3v10H9z"/><path class="h-s" d="M4 2.5 13 8l-9 5.5z"/></svg></button></nav>`}</section>`;
  const zeige = (i) => { const b = $('.hb'); if (!b) return; const s = b.querySelectorAll('.hb-s'), n = (i + s.length) % s.length; s.forEach((x, j) => { x.classList.toggle('an', j === n); x.inert = j !== n; }); b.querySelectorAll('nav [data-i]').forEach((x, j) => (j === n ? x.setAttribute('aria-current', 'true') : x.removeAttribute('aria-current'))); };
  const jetzt = () => [...document.querySelectorAll('.hb-s')].findIndex((x) => x.classList.contains('an'));
  A.hb = (d) => zeige(+d.i); A['hb-halt'] = (d, b) => { const an = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', an); b.setAttribute('aria-label', tr(an ? 'Weiterlaufen' : 'Anhalten')); $('.hb').classList.toggle('steht', an); };
  X.handelLos = () => { const b = $('.hb'); if (!b || b.dataset.los) return; b.dataset.los = 1; if (still()) b.classList.add('steht');
    b.addEventListener('animationend', (e) => { if (e.target.matches('nav i')) zeige(jetzt() + 1); }); let x0 = null, y0 = 0;
    b.addEventListener('pointerdown', (e) => { x0 = e.clientX; y0 = e.clientY; }); b.addEventListener('touchend', (e) => { const t = e.changedTouches[0], dx = t.clientX - x0; if (x0 != null && Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(t.clientY - y0) * 1.4) zeige(jetzt() + (dx < 0 ? 1 : -1)); x0 = null; }, { passive: true }); };

  /* ---------- Startseite ---------- */
  const zahlen = (z) => h`<ul class="hq">${[[z.uhren, z.uhren === 1 ? 'Uhr im Angebot' : 'Uhren im Angebot', 'markt'], [z.neu, 'neu in 7 Tagen'], [z.tief, 'im Preis gesenkt'], [z.verkauft, 'verkauft in 30 Tagen']].filter((x) => x[0]).map(([n, t]) => h`<li><b data-u>${n}</b><span>${t}</span></li>`)}</ul>`;
  X.marken = (l, akt = 'marke', an = []) => l.length > 1 && h`<nav class="hm" aria-label="Marken">${l.map((b) => h`<button type="button" data-act="${akt}" data-b="${b.brand}" ${an.includes(b.brand) && raw('aria-pressed="true"')}><b data-u>${b.brand}</b><span data-u>${b.n}</span></button>`)}</nav>`;
  const reihe = (t, sub, l, zu) => l.length > 0 && h`<section class="hr"><header><div><h2>${t}</h2>${sub && h`<p>${sub}</p>`}</div>${zu}</header><div class="hr-l" tabindex="0" role="group" aria-label="${t}">${l.map(X.card)}</div></section>`;
  const BEW = { neu: 'Neu', tief: 'Gesenkt', weg: 'Verkauft' };
  const bewegung = (p) => p.length > 2 && h`<section class="hw"><h2>Gerade passiert</h2><ol>${p.slice(0, 7).map((x) => { const i = h`<span class="hw-k k-${x.k}">${BEW[x.k]}</span><b data-u>${nm(x)}</b><time>${ago(x.t).replace(/\.$/, '')}</time><span class="hw-p" data-u>${eur(x.price)}</span>`; return h`<li>${x.k === 'weg' ? h`<div>${i}</div>` : h`<a href="#angebot-${x.id}">${i}</a>`}</li>`; })}</ol></section>`;
  // Solange noch nichts im Angebot ist: eine laufende Uhr und zwei klare nächste Schritte
  const ERST = 'zeichnung:1f3f6d,1f3f6d,b9bdc3,taucher';
  X.erste = () => h`<section class="hb steht leer"><article class="hb-s an"><div class="hb-f">${foto(ERST, '')}</div><div class="hb-t"><h2>Die erste Uhr fehlt noch</h2><p>Stell eine ein, dann ist hier etwas los. Oder hol zuerst die Leute dazu, mit denen du gern handelst.</p><div class="zeile"><a class="knopf voll" href="#verkaufen">Uhr verkaufen</a><a class="knopf" href="#konto-einladen">Freunde einladen</a></div><small>Symbolbild, nicht im Angebot</small></div></article></section>`;
  // Oben stehen Uhren von Leuten, die man kennt. Fehlen welche, rücken die neuesten nach.
  X.handel = (d, puls, mitte = '') => { const da = new Set(), fokus = [...d.bekannt.slice(0, 3), ...d.tief.slice(0, 1), ...d.neu].filter((l) => !da.has(l.id) && da.add(l.id)).slice(0, 5);
    return h`${X.marken(d.marken)}<div class="hp">${buehne(fokus)}${bewegung(puls)}</div>${zahlen(d.zahlen)}${mitte}
      ${reihe('Von Leuten, die du kennst', 'Aus deinen Clubs, von Handelspartnern und Profilen, denen du folgst', d.bekannt)}${reihe('Im Preis gesenkt', '', d.tief)}
      ${d.neu.length > 0 && h`<section class="hr"><header><h2>Neu eingetroffen</h2><a class="link" href="#markt">${d.zahlen.uhren === 1 ? 'Zum Markt' : `Alle ${d.zahlen.uhren} Uhren`}</a></header>${X.cards(d.neu.slice(0, 8))}</section>`}`; };
}
