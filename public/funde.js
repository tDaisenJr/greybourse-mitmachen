// Fundstücke: kleine Überraschungen, die man entdecken und sammeln kann. Alles spielt nur auf der eigenen Seite.
import { h, html, $, post } from './core.js';
import { FUNDE } from './shared/aura.js';
import { burst } from './fun.js';
import { tr } from './shared/i18n.js';
import { symbol } from './symbols.js';
let wer = () => null; export const fundeFuer = (f) => { wer = f; };
const ruhig = () => matchMedia('(prefers-reduced-motion:reduce)').matches, offen = new Set();
const buehne = (inhalt, ms, cls = '') => { const b = document.body.appendChild(document.createElement('div')); b.className = 'ei-b ' + cls; b.setAttribute('aria-hidden', 'true'); b.innerHTML = inhalt; setTimeout(() => b.remove(), ms); return b; };

// Meldet ein Fundstück und zeigt das Schild. Doppelte Funde zeigen nur den Text.
export async function fund(k, zusatz) {
  if (offen.has(k)) return; offen.add(k); setTimeout(() => offen.delete(k), 4000); let x = null; if (wer()) try { x = await post('/funde', { k }); } catch { /* der Spaß bleibt */ }
  $('#fundschild')?.remove(); const e = document.body.appendChild(document.createElement('div')), n = Object.keys(FUNDE).length; e.id = 'fundschild'; e.setAttribute('role', 'status'); if (x?.neu) burst(16);
  e.innerHTML = html(h`<b>${FUNDE[k][0]}</b>${zusatz && h`<strong data-u>${zusatz}</strong>`}<span>${FUNDE[k][2]}</span>${x ? h`<a href="#blatt">${x.neu ? `Fundstück ${x.n} von ${n}` : 'Schon in deiner Sammlung'}</a>` : h`<a href="#login">Mit Konto kannst du Fundstücke sammeln</a>`}${x?.neu && x.n === n && h`<em>Alle gefunden. Der Kompass liegt jetzt bei deinen Gravuren.</em>`}`);
  setTimeout(() => { e.classList.add('ab'); setTimeout(() => e.remove(), 400); }, 6500);
}

// Minutenrepetition: schlägt die aktuelle Zeit wie eine Taschenuhr
export function repetition() {
  const K = window.AudioContext || window.webkitAudioContext, d = new Date(), st = d.getHours() % 12 || 12, v = Math.floor(d.getMinutes() / 15), m = d.getMinutes() % 15; fund('repetition', d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })); if (!K) return; const a = new K(); let t = a.currentTime + .15;
  const ton = (f, w) => { for (const [q, g, l] of [[1, .22, 1.9], [2.76, .08, 1], [5.4, .035, .5]]) { const o = a.createOscillator(), y = a.createGain(); o.frequency.value = f * q; y.gain.setValueAtTime(0, w); y.gain.linearRampToValueAtTime(g, w + .004); y.gain.exponentialRampToValueAtTime(.0001, w + l); o.connect(y).connect(a.destination); o.start(w); o.stop(w + l); } };
  for (let i = 0; i < st; i++, t += .62) ton(784, t); t += .35; for (let i = 0; i < v; i++, t += .8) { ton(1175, t); ton(784, t + .26); } t += .35; for (let i = 0; i < m; i++, t += .5) ton(1175, t); setTimeout(() => a.close(), (t - a.currentTime + 2.5) * 1000);
}
// Licht aus: alle Uhren leuchten nach
export const leuchtmasse = () => { const r = document.documentElement; if (r.classList.contains('nachlicht')) return; r.classList.add('nachlicht'); setTimeout(() => r.classList.remove('nachlicht'), 8000); fund('leuchtmasse'); };
const royal = () => { buehne(['10', 'J', 'Q', 'K', 'A'].map((w, i) => `<div class="ei-karte" style="--i:${i - 2};--v:${i}"><b>${tr({ J: 'B', Q: 'D' }[w] || w)}</b><svg viewBox="0 0 24 24"><path d="M12 2.500c3 4.500 7.500 6.500 7.500 10.800 0 3.700-4.200 4.700-6.300 2l1.300 6.200h-5l1.300-6.200c-2.100 2.700-6.300 1.700-6.300-2C4.500 9 9 7 12 2.500z"/></svg></div>`).join('').replace(/\.(\d)00/g, '.$1'), ruhig() ? 3500 : 4600, 'ei-royal'); setTimeout(() => fund('royalflush'), 2800); };
const rauch = () => { buehne(Array.from({ length: 7 }, (_, i) => `<i class="rauchring" style="--v:${i * .42}s;--x:${((i * 37) % 9) - 4}vw"></i>`).join('') + `<div class="ei-zig">${symbol('salon')}</div>`, 6200, 'ei-rauch'); setTimeout(() => fund('rauchringe'), 3000); };
export const rallye = () => { buehne(`<div class="ei-auto">${symbol('rallye')}<b>27</b></div><i class="spur"></i>`, 4200, 'ei-rallye'); setTimeout(() => fund('rallye'), 2900); };

// Suchwörter, die etwas anderes tun als suchen. true heißt: erledigt, keine Suche nötig.
export function suchEi(q) { const t = String(q || '').trim().toLowerCase(); if (/^royal\s*flush$/.test(t)) return royal(), true; if (/^(zigarren?|cigars?|havanna|cohiba)$/.test(t)) return rauch(), true; if (/^(oldtimer|rallye|rally|classic car|mille miglia)$/.test(t)) return rallye(), true; return false; }

// Dreimal schnell auf das Zeichen oben links, und der alte Tastencode für den Oldtimer
let schlag = []; const CODE = 'ArrowUp,ArrowUp,ArrowDown,ArrowDown,ArrowLeft,ArrowRight,ArrowLeft,ArrowRight,b,a'.split(','); let c = 0;
addEventListener('click', (e) => { if (!e.target.closest?.('.logo')) return; const t = Date.now(); schlag = [...schlag.filter((x) => t - x < 1200), t]; if (schlag.length >= 3) { schlag = []; repetition(); } });
addEventListener('keydown', (e) => { c = e.key === CODE[c] ? c + 1 : e.key === CODE[0] ? 1 : 0; if (c === CODE.length) { c = 0; rallye(); } });
