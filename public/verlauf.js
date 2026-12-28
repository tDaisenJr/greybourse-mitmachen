// Uhrenpreise seit 1968 auf der Tafel des Parketts: Listenpreis, Gebrauchtmarkt und Inflation
import { h, raw, html, $ } from './core.js';
import { loc } from './shared/i18n.js';
import { bild } from './karte.js';
import { UHRPREISE, QUELLEN, PREIS_STAND, VPI_QUELLE, mitInflation } from './shared/preise.js';

let geld = '$';
const usd = (n, g = geld) => `${Math.round(n).toLocaleString(loc())} ${g}`, ANZ = UHRPREISE.reduce((a, u) => a + u.neu.length + u.markt.length + (u.euro?.length || 0), 0);
const reihen = (u) => (geld === '€' && u.euro ? { neu: u.euro, markt: [], inf: [] } : { neu: u.neu, markt: u.markt, inf: mitInflation(u) });
const quelle = (k) => h`<a href="${QUELLEN[k][1]}" target="_blank" rel="noopener nofollow" data-u>${QUELLEN[k][0]}</a>`;
export const verlauf = () => h`<section class="ph"><header><h2>Uhrenpreise seit 1968</h2><p>Was neun bekannte Uhren neu gekostet haben, was sie gebraucht bringen und wo sie nur mit der Inflation stünden.</p></header>
  <div class="pk-t"><div class="pk-k"><img alt="" width="800" height="1000" src="${bild(UHRPREISE[0].bild)}"><div><b data-u></b><span data-u></span></div><strong class="ph-x"></strong></div>
  <div class="pk-c"><div class="ph-g" tabindex="0" role="application" aria-label="Preisverlauf. Mit den Pfeiltasten von Preis zu Preis."></div><div class="ph-w" role="group" aria-label="Währung"><button data-g="$" aria-pressed="true">US-Dollar</button><button data-g="€" aria-pressed="false">Euro</button></div><p class="ph-l"><span class="l1">Neupreis laut Liste</span><span class="l2">Gebrauchtmarkt</span><span class="l3">Nur mit Inflation</span></p><p class="ph-s" aria-live="polite"></p></div>
  <div class="ph-u" role="group" aria-label="Uhr wählen">${UHRPREISE.map((u, i) => h`<button data-i="${i}" aria-pressed="${String(i === 0)}" data-u>${u.name}</button>`)}</div></div>
  <p class="rg-n"><span>${`${ANZ} belegte Preise.`}</span> <span>Die Punkte sind belegt, die Linien verbinden sie nur. Stahlmodelle. Dollarpreise sind US-Listenpreise ohne Steuer, Europreise enthalten sie. Gebrauchtpreise sind Durchschnitte einzelner Händler und Portale. Vergangene Preise sagen nichts über künftige.</span></p>
  <details class="ph-d"><summary>Alle Zahlen und Quellen</summary><div class="tab-scroll"><table><thead><tr><th>Uhr</th><th>Jahr</th><th>Art</th><th>Referenz</th><th>Preis</th><th>Quelle</th></tr></thead><tbody>${UHRPREISE.map((u) => [...u.neu.map((p) => [p, 1]), ...(u.euro || []).map((p) => [p, 1, '€']), ...u.markt.map((p) => [p, 0])].map(([p, n, g = '$']) => h`<tr><td data-u>${u.name}</td><td data-u>${p[0]}</td><td>${n ? 'neu' : 'gebraucht'}</td><td>${p[2] ? h`<span data-u>${p[2]}</span>` : u.was}</td><td data-u>${p[4] ? '~ ' : ''}${usd(p[1], g)}</td><td>${quelle(p[3])}</td></tr>`))}</tbody></table></div><p class="rg-n"><span>${`~ heißt: in der Quelle als ungefähr angegeben. Stand ${PREIS_STAND}.`}</span> <a href="${VPI_QUELLE}" target="_blank" rel="noopener nofollow">Inflation: Federal Reserve Bank of Minneapolis</a></p></details></section>`;

let uhr = 0;
export function verlaufLos() {
  const s = $('.ph'); if (!s) return; uhr = 0; geld = '$'; const g = $('.ph-g', s), S = $('.ph-s', s); let punkte = [], akt = -1, eigen = false, sicht = false, W = 0, wechsel;
  const still = () => document.documentElement.classList.contains('ruhe') || matchMedia('(prefers-reduced-motion:reduce)').matches;
  const sag = (k) => { akt = k; const p = punkte[k], u = UHRPREISE[uhr]; g.querySelectorAll('.an').forEach((x) => x.classList.remove('an')); g.querySelector(`[data-k="${k}"]`)?.classList.add('an'); S.innerHTML = html(h`<b data-u>${p.j}: ${p.ca ? '~ ' : ''}${usd(p.p)}</b> <span>${p.neu ? 'neu' : 'gebraucht'}</span>${p.ref ? h`, <span data-u>${p.ref}</span>` : h`, <span>${u.was}</span>`}. ${quelle(p.q)}`); };
  function male(zeichnen) {
    const o = UHRPREISE[uhr]; if (!o.euro) geld = '$'; const u = { ...o, ...reihen(o) }, { inf } = u, H = g.clientHeight; W = g.clientWidth; if (!W) return; const alle = [...u.neu, ...u.markt], von = Math.min(...alle.map((p) => p[0]), 2016), eng = W < 520, re = eng ? 12 : 84, ob = 26, un = 28;
    const max = Math.max(...alle.map((p) => p[1]), inf.at(-1)?.[1] || 0), st = [1, 2, 2.5, 5, 10].map((x) => x * 10 ** Math.floor(Math.log10(max / 3))).find((x) => max / x <= 4) || max, hi = Math.ceil(max / st) * st, X = (j) => 8 + ((j - von) / (2026 - von)) * (W - re - 16), Y = (v) => H - un - (v / hi) * (H - ob - un);
    const weg = (l) => l.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join(''); punkte = [...u.neu.map((p) => ({ j: p[0], p: p[1], ref: p[2], q: p[3], ca: p[4], neu: 1 })), ...u.markt.map((p) => ({ j: p[0], p: p[1], ref: p[2], q: p[3], ca: p[4] }))].map((p) => ({ ...p, x: X(p.j), y: Y(p.p) }));
    const spanne = 2026 - von, js = spanne > 30 ? 10 : spanne > 14 ? 5 : 2, jahre = []; for (let j = Math.ceil(von / js) * js; j <= 2026; j += js) if (X(j) < W - re - 14) jahre.push(j); let netz = ''; for (let v = 0; v <= hi + 1; v += st) netz += `<line x1="0" x2="${W - re}" y1="${Math.round(Y(v)) + 0.5}" y2="${Math.round(Y(v)) + 0.5}"/>${v ? `<text x="${eng ? 2 : W - re + 10}" y="${Y(v) + (eng ? -5 : 5)}">${Math.round(v).toLocaleString(loc())} ${geld}</text>` : ''}`;
    g.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" class="${zeichnen && !still() ? 'zeichne' : ''}" aria-hidden="true"><g class="netz">${netz}${jahre.map((j) => `<text x="${X(j)}" y="${H - 6}" text-anchor="middle">${j}</text>`).join('')}</g><g class="linien"><path class="p3" d="${weg(inf)}"/><path class="p2" d="${weg(u.markt)}"/><path class="p1" d="${weg(u.neu)}"/>${punkte.map((p, k) => `<circle data-k="${k}" class="${p.neu ? 'k1' : 'k2'}" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${punkte.length > 24 && eng ? 3 : 4.5}"/>`).join('')}</g></svg>`;
    $('.pk-k img', s).src = bild(u.bild); $('.pk-k b', s).textContent = u.marke; $('.pk-k span', s).textContent = u.name; const [a, z] = [u.neu[0], u.neu.at(-1)]; $('.ph-x', s).innerHTML = html(h`<span data-u>${`${(z[1] / a[1]).toLocaleString(loc(), { maximumFractionDigits: z[1] / a[1] < 10 ? 1 : 0 })}×`}</span><small>${`Neupreis ${z[0]} gegenüber ${a[0]}`}</small>`);
    $('.l2', s).hidden = !u.markt.length; $('.l3', s).hidden = !inf.length; s.querySelectorAll('.ph-w button').forEach((b) => { b.setAttribute('aria-pressed', b.dataset.g === geld); b.disabled = b.dataset.g === '€' && !o.euro; }); s.querySelectorAll('.ph-u button').forEach((b, i) => b.setAttribute('aria-pressed', i === uhr)); sag(akt >= 0 && akt < punkte.length ? akt : u.neu.length - 1);
  }
  const waehle = (i) => { uhr = i; akt = -1; male(true); const b = s.querySelector(`.ph-u [data-i="${i}"]`), r = b.parentElement; r.scrollTo({ left: b.offsetLeft - r.offsetLeft - 20, behavior: still() ? 'auto' : 'smooth' }); };
  $('.ph-u', s).addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { eigen = true; waehle(+b.dataset.i); } });
  $('.ph-w', s).addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { eigen = true; geld = b.dataset.g; akt = -1; male(true); } });
  const nah = (e) => { eigen = true; const r = g.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let k = 0, d = Infinity; punkte.forEach((p, i) => { const q = (p.x - x) ** 2 + ((p.y - y) * 0.5) ** 2; if (q < d) { d = q; k = i; } }); if (k !== akt) sag(k); };
  g.addEventListener('pointermove', nah); g.addEventListener('pointerdown', nah);
  g.addEventListener('keydown', (e) => { const n = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!n) return; e.preventDefault(); eigen = true; const o = punkte.map((_, i) => i).sort((a, b) => punkte[a].j - punkte[b].j); sag(o[(o.indexOf(akt) + n + o.length) % o.length]); });
  new ResizeObserver(() => { if (s.isConnected && g.clientWidth !== W) male(); }).observe(g);
  new IntersectionObserver(([e]) => { if (e.isIntersecting && !sicht && !eigen) male(true); sicht = e.isIntersecting; }, { threshold: 0.35 }).observe(s);
  // Wechselt von selbst weiter, bis jemand etwas anfasst
  clearInterval(wechsel); wechsel = setInterval(() => { if (!s.isConnected || eigen) return clearInterval(wechsel); if (sicht && !document.hidden && !still()) waehle((uhr + 1) % UHRPREISE.length); }, 7000);
  male();
}
