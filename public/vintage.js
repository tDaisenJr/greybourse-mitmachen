// Vintage: Uhren ab 25 Jahren mit Fakten, Verfügbarkeit, Preisen, Auktionen und Meldungen.
import { h, raw, ago, get } from './core.js';
import { loc } from './shared/i18n.js';
import { bild } from './karte.js';
import { UHRPREISE, QUELLEN } from './shared/preise.js';
import { VINTAGE, DEKADEN, VQ, vNorm, altHammer, altNews } from './shared/vintage.js';
const geld = (n, g) => (g === 'CHF' ? `CHF ${n.toLocaleString(loc())}` : `${n.toLocaleString(loc())} ${g}`), tag = (s, o = { month: 'long', year: 'numeric' }) => new Date(s + 'T12:00:00Z').toLocaleDateString(loc(), { timeZone: 'UTC', ...o });
const link = ([n, u]) => h`<a href="${u}" target="_blank" rel="noopener nofollow" data-u>${n}</a>`;
// Listenpreise aus der Preissammlung, die zu genau dieser Referenz gehören
export const listen = (v) => UHRPREISE.filter((u) => u.marke === v.marke).flatMap((u) => u.neu).filter((p) => vNorm(p[2]).startsWith(vNorm(v.id))).sort((a, b) => a[0] - b[0]);
const ART = { auktion: 'üblicher Preis auf Auktionen', haendler: 'beim Händler, ab' };
const KURZ = { auktion: 'auf Auktionen', haendler: 'beim Händler' };
const imMarkt = (n) => (n ? (n === 1 ? '1 im Markt' : `${n} im Markt`) : 'Gerade keine da');
export function bauen(X) {
  const { V, A, page, mtabs, cards, filtern, me } = X; let DEK = '';
  const hammer = (l) => h`<ol class="zt-h">${l.map((x) => h`<li><div><b data-u>${x.uhr}</b><span><span data-u>${x.haus}</span>, <span>${x.ort}</span>, <span data-u>${tag(x.tag)}</span>, ${link([x.quelle.name, x.quelle.url])}</span></div><strong data-u>${geld(x.preis, x.geld)}</strong></li>`)}</ol>`;
  const news = (l) => l.map((n) => h`<article class="zt-a"><a href="${n.url}" target="_blank" rel="noopener"><h3 data-u lang="${n.lang}">${n.titel}</h3></a><p><span data-u>${n.quelle}</span><time>${ago(n.t)}</time>${me() && h`<button class="zt-w" data-act="weiter" data-t="${n.titel}" data-z="${n.url}">Teilen</button>`}</p></article>`);
  const zeile = (v, n) => { const p = listen(v)[0]; return h`<a class="vt-z" href="#vintage-${v.id}"><img src="${bild(v.bild)}" alt="" loading="lazy" width="800" height="1000"><span class="vt-n"><b data-u>${v.marke} ${v.name}</b><span data-u>${v.id === v.name ? '' : v.id}</span></span><span class="vt-j">${v.jahre}</span><span class="vt-p">${v.heute ? h`<b data-u>${geld(v.heute[0], v.heute[1])}</b>` : p ? h`<b data-u>${geld(p[1], '$')}</b>` : ''}<small>${v.heute ? KURZ[v.heute[4]] || 'heute' : p ? `neu ${p[0]}` : ''}</small></span><span class="vt-v ${n ? 'da' : ''}">${imMarkt(n)}</span></a>`; };
  async function liste() {
    const [d, z] = await Promise.all([get('/vintage?dek=' + DEK), get('/zeitung')]), hm = z.hammer.filter((x) => altHammer(x.uhr)).sort((a, b) => (a.tag < b.tag ? 1 : -1)).slice(0, 7), nw = z.news.filter((n) => altNews(n.titel)).slice(0, 7);
    return page('Markt', h`${mtabs('vintage')}<div class="vt"><section><div class="vt-k"><div><h2>Uhren mit Geschichte</h2><p>Alles, was mindestens 25 Jahre alt ist.</p></div><div class="chips" role="group" aria-label="Baujahr">${DEKADEN.map(([k, t]) => h`<button data-act="vt-dek" data-k="${k}" aria-pressed="${String(k === DEK)}">${t}</button>`)}</div></div>
      ${d.total ? h`${cards(d.list)}${d.total > d.list.length && h`<p><button class="knopf" data-act="vt-alle" data-b="${d.bis}">${`Alle ${d.total} ansehen`}</button></p>`}` : h`<div class="hinweis vt-l"><div><h3>${DEK ? 'Aus dieser Zeit ist gerade keine Uhr da' : 'Gerade ist keine Vintage-Uhr im Angebot'}</h3><p>Stell einen Suchalarm ein. Wir melden uns, sobald eine auftaucht.</p></div>${me() && h`<div class="zeile"><button class="knopf voll" data-act="vt-alarm" data-b="${d.bis}">Suchalarm einstellen</button><a class="knopf" href="#verkaufen">Eigene einstellen</a></div>`}</div>`}</section>
      <section><h2>Bekannte Referenzen</h2><p class="mute">Tippe auf eine Uhr für Fakten, Preise und Angebote.</p><div class="vt-t">${VINTAGE.map((v) => zeile(v, d.refs[v.id]))}</div></section>
      <div class="vt-2"><section><h2>Unter dem Hammer</h2>${hammer(hm)}<p><a class="link" href="#zeitung-auktionen">Alle Ergebnisse</a></p></section><section><h2>Neues über alte Uhren</h2>${nw.length ? news(nw) : h`<p class="mute">Heute gibt es dazu keine Meldung.</p>`}<p><a class="link" href="#zeitung">Zeitung öffnen</a></p></section></div>
      <section><h2>Vor dem Kauf prüfen</h2><dl class="vt-c">${[['Zifferblatt', 'Original oder neu bedruckt? Ein aufgefrischtes Blatt kostet oft den größten Teil des Werts.'], ['Gehäuse', 'Scharfe Kanten sind gut. Rundes und Glattes wurde poliert.'], ['Leuchtmasse', 'Zeiger und Indizes sollten gleich gealtert sein.'], ['Werk', 'Kaliber und Seriennummer müssen zum Baujahr passen. Lass dir das offene Werk zeigen.'], ['Teile', 'Servicekrone, Glas und Lünette sind normal. Der Verkäufer sollte sie nennen.'], ['Papiere', 'Viele Marken stellen einen Auszug aus dem Archiv aus. Frag danach.']].map(([a, b]) => h`<div><dt>${a}</dt><dd>${b}</dd></div>`)}</dl></section></div>`);
  }
  const verlauf = (v) => {
    const L = listen(v), P = [...L.map((p) => ({ j: String(p[0]), n: p[1], g: '$', q: p[3] })), ...(v.heute ? [{ j: v.heute[2].slice(0, 4), n: v.heute[0], g: v.heute[1], neu: 1 }] : [])]; if (!P.length) return h`<p class="mute">Dazu haben wir noch keinen belegten Preis.</p>`;
    const max = Math.max(...P.map((p) => p.n)), gleich = v.heute && L.length && v.heute[1] === '$', letzt = L.at(-1);
    return h`${gleich && h`<p class="vt-x"><strong data-u>${`${Math.round(v.heute[0] / letzt[1])}×`}</strong><span>${`So viel mehr als der letzte Listenpreis von ${letzt[0]}.`}</span></p>`}${P.length > 1 && P.every((p) => p.g === P[0].g) ? h`<ol class="vt-b" style="--n:${P.length}">${P.map((p) => h`<li class="${p.neu ? 'jetzt' : ''}"><b data-u>${p.n.toLocaleString(loc())}</b><i style="height:${Math.max(1, (p.n / max) * 100)}%"></i><span data-u>${p.j}</span></li>`)}</ol><p class="vt-g"><span class="a">Neupreis laut Liste, in US-Dollar</span>${v.heute && h`<span class="b">Marktwert heute</span>`}</p>` : h`<ul class="vt-e">${P.map((p) => h`<li><b data-u>${geld(p.n, p.g)}</b><span>${p.neu ? (ART[v.heute[4]] || 'Marktwert') : `neu ${p.j}`}</span></li>`)}</ul>`}
      <p class="mute klein-t">${v.heute && h`<span>${`Heutiger Preis: ${tag(v.heute[2])},`}</span> ${link(VQ[v.heute[3]])}. `}${L.length > 0 && h`<span>Alte Preise:</span> ${[...new Set(L.map((p) => p[3]))].map((k, i) => h`${i > 0 && ', '}${link(QUELLEN[k])}`)}. `}<span>Zustand und Originalität verändern den Preis stark.</span></p>`;
  };
  async function eine(v) {
    const [d, z] = await Promise.all([get('/vintage?ref=' + encodeURIComponent(v.id)), get('/zeitung')]), kern = new RegExp(`\\b${v.id.replace('.', '\\.')}`, 'i'), hm = z.hammer.filter((x) => kern.test(x.uhr)), nw = z.news.filter((n) => kern.test(n.titel) || (n.marken.includes(v.marke === 'Heuer' ? 'TAG Heuer' : v.marke) && altNews(n.titel))).slice(0, 4), nb = VINTAGE.filter((x) => x !== v && (x.marke === v.marke || x.bild === v.bild)).slice(0, 4);
    return page('Markt', h`${mtabs('vintage')}<div class="vt"><p><a class="link" href="#vintage">Alle Vintage-Uhren</a></p><div class="vt-d"><figure><img src="${bild(v.bild)}" alt="" width="800" height="1000"><figcaption>Symbolbild</figcaption></figure><div class="vt-f"><h2 data-u>${v.marke} ${v.name}</h2>${v.id !== v.name && h`<p class="vt-r"><span>Referenz</span> <span data-u>${v.id}</span></p>`}<dl><div><dt>Gebaut</dt><dd>${v.jahre}</dd></div><div><dt>Durchmesser</dt><dd data-u>${v.mm}</dd></div><div><dt>Werk</dt><dd>${v.werk}</dd></div><div><dt>Verfügbar</dt><dd>${imMarkt(d.total)}</dd></div></dl><h3>Gut zu wissen</h3><ul>${v.gut.map((t) => h`<li>${t}</li>`)}</ul><p class="mute klein-t"><span>Quellen:</span> ${v.q.map((k, i) => h`${i > 0 && ', '}${link(VQ[k])}`)}</p></div></div>
      <section><h2>Preisentwicklung</h2>${verlauf(v)}</section>
      <section><h2>Im Markt</h2>${d.total ? cards(d.list) : h`<div class="hinweis vt-l"><div><h3>Gerade keine da</h3><p>Stell einen Suchalarm ein. Wir melden uns, sobald eine auftaucht.</p></div>${me() && h`<button class="knopf voll" data-act="vt-alarm" data-m="${v.marke}" data-q="${v.id}">Suchalarm einstellen</button>`}</div>`}</section>
      ${hm.length > 0 && h`<section><h2>Unter dem Hammer</h2>${hammer(hm)}</section>`}${nw.length > 0 && h`<section><h2>Meldungen</h2><div class="zt-liste">${news(nw)}</div></section>`}
      ${nb.length > 0 && h`<section><h2>Auch interessant</h2><div class="vt-t">${nb.map((x) => zeile(x, d.refs[x.id]))}</div></section>`}</div>`);
  }
  V.vintage = async (arg) => { const v = arg && VINTAGE.find((x) => x.id.toLowerCase() === arg.toLowerCase()); return v ? eine(v) : liste(); };
  A['vt-dek'] = (d) => { DEK = d.k; X.reload(); };
  A['vt-alle'] = (d) => { const [a, b] = DEK.split('-'); filtern({ ymin: a || '', ymax: String(Math.min(Number(b || d.b), Number(d.b))), sort: 'year' }); };
  A['vt-alarm'] = (d) => X.alarm(d.q ? { brand: d.m, q: d.q } : { ymax: d.b });
}
