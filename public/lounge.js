// Auftakt der Zeitung: Tisch in der Zigarrenlounge, die Zeitung wird genommen, entfaltet und aufgeschlagen.
import { h, html, $ } from './core.js';
import { tr } from './shared/i18n.js';
const ruhig = () => matchMedia('(prefers-reduced-motion:reduce)').matches || document.documentElement.classList.contains('ruhe');
const url = (n) => new URL(`./img/lounge-${n}.webp`, import.meta.url).href;
export const vorladen = () => { const i = new Image(); i.src = url(innerWidth > innerHeight ? 'quer' : 'hoch'); return i.decode().catch(() => {}); };
const zeilen = (l, a, n) => l.slice(a, a + n).map((x) => h`<div class="lz-m"><b data-u lang="${x.lang}">${x.titel}</b><i></i><i></i><i></i></div>`);
// Rauchfahne: weiche Punkte, die vom Aschekegel aufsteigen und sich verwirbeln
function rauch(cv, spitze) {
  const x = cv.getContext('2d'), W = (cv.width = 240), H = (cv.height = 420); let an = true; const t0 = performance.now();
  const bild = (t) => { if (!an || !cv.isConnected) return; const z = (t - t0) / 1000; x.clearRect(0, 0, W, H); x.globalCompositeOperation = 'lighter';
    for (let f = 0; f < 3; f++) for (let i = 0; i < 70; i++) { const a = i / 70, y = H - 6 - a * H * .98, s = a ** 1.3, m = W / 2 + W * .3 * s * (.6 * Math.sin(a * 8 - z * 1.5 + f * 2) + .4 * Math.sin(a * 15 - z * 2.2 + f)), r = 2.5 + a * 26, g = x.createRadialGradient(m, y, 0, m, y, r), k = (.085 - f * .015) * (1 - a) ** 1.3 * Math.min(1, z * 1.4); g.addColorStop(0, `rgba(226,218,206,${k})`); g.addColorStop(1, 'rgba(226,218,206,0)'); x.fillStyle = g; x.fillRect(m - r, y - r, r * 2, r * 2); }
    requestAnimationFrame(bild); };
  requestAnimationFrame(bild); return () => { an = false; };
}
export async function auftakt({ news, datum }) {
  if (ruhig() || news.length < 4) return; $('#lounge')?.remove(); const quer = innerWidth > innerHeight, e = document.createElement('div'); e.id = 'lounge'; e.className = quer ? 'quer' : 'hoch'; e.setAttribute('role', 'img'); e.setAttribute('aria-label', tr('Die Zeitung wird aufgeschlagen'));
  const l = [...news.filter((x) => x.lang === 'de'), ...news.filter((x) => x.lang !== 'de')], kopf = h`<div class="lz-k"><strong data-u>Grey Paper</strong><span data-u>${datum}</span></div>`;
  const vorn = h`<div class="lz-v">${kopf}<h2 data-u lang="${l[0].lang}">${l[0].titel}</h2><div class="lz-s">${zeilen(l, 1, 4)}</div></div>`;
  e.innerHTML = html(h`<div class="lz-t"><img src="${url(quer ? 'quer' : 'hoch')}" alt=""><canvas></canvas><div class="lz-b"><div class="lz-z"><div class="lz-r">${zeilen(l, 5, 5)}</div><div class="lz-u">${vorn}<div class="lz-i">${zeilen(l, 10, 5)}</div></div></div><div class="lz-f"><div class="lz-f1">${vorn}</div><div class="lz-f2"><div class="lz-fv">${vorn}</div><div class="lz-fr"></div></div></div></div></div><button type="button">Überspringen</button>`);
  document.body.append(e); document.documentElement.classList.add('lounge-an'); const bild = $('img', e); await Promise.race([bild.decode().catch(() => {}), new Promise((r) => setTimeout(r, 1500))]);
  const aus = rauch($('canvas', e)); e.classList.add('los'); setTimeout(() => e.classList.add('auf'), 2330);
  await new Promise((ok) => { const fertig = () => { clearTimeout(u); removeEventListener('keydown', fertig); ok(); }, u = setTimeout(fertig, 4300); e.addEventListener('click', fertig, { once: true }); addEventListener('keydown', fertig, { once: true }); addEventListener('hashchange', fertig, { once: true }); });
  e.classList.add('weg'); document.documentElement.classList.remove('lounge-an'); setTimeout(() => { aus(); e.remove(); }, 450);
}
