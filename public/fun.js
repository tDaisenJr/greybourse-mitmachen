// Freude am Rand: Aura-Anzeige, Konfetti aus Uhrenteilen, Zeiger, die ans Ziel schwingen.
import { h, raw, html, $ } from './core.js';
import { rank } from './shared/aura.js';
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
export const nr = (n) => Number(n).toLocaleString('de-DE');

// Schwingende Unruh mit Fortschrittsring bis zum nächsten Rang
export const auraRing = (n, big) => { const r = rank(n); return h`<span class="aura ${big && 'gr'}" title="${r.name}, ${nr(n)} Aura"><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="bahn" cx="50" cy="50" r="44"/><circle class="voll" cx="50" cy="50" r="44" pathLength="100" stroke-dasharray="${r.pct} 100"/><g class="rad"><circle cx="50" cy="50" r="29"/><path d="M50 21v58M25 35.500l50 29"/><circle class="w" cx="50" cy="21" r="4"/><circle class="w" cx="50" cy="79" r="4"/><circle class="w" cx="25" cy="64.5" r="4"/><circle class="w" cx="75" cy="35.5" r="4"/></g></svg></span>`; };

const PARTS = ['<path d="M10 1c4 5 8 6 8 10 0 4-4 5-6 2l1 6H7l1-6c-2 3-6 2-6-2 0-4 4-5 8-10z" fill="currentColor" stroke="none"/>', '<path d="M11 2c5 4 6 8 7 11H11zM9 5L3 13h6zM2 15h16l-3 4H5z" fill="currentColor" stroke="none"/>', '<circle cx="10" cy="10" r="6" fill="none" stroke-width="3"/><path d="M10 0v5M10 15v5M0 10h5M15 10h5" stroke-width="3"/>', '<path d="M10 1l3 13-3 5-3-5z" fill="currentColor" stroke="none"/>', '<path d="M10 10m-1 0a1 1 0 1 1 2 1a3 3 0 1 1-5-3a6 6 0 1 1 4 9" fill="none" stroke-width="2"/>', '<rect x="8" y="2" width="4" height="16" rx="1" fill="currentColor" stroke="none"/>'];
export function burst(n = 22) {
  if (calm() || !document.documentElement.hasAttribute('data-gaudi')) return; const box = document.createElement('div'); box.className = 'konfetti'; box.setAttribute('aria-hidden', 'true'); document.body.append(box);
  const C = ['#1d4d3c', '#9fd0b4', '#1b2a4c', '#b08d3e', '#f2ecdb'];
  for (let i = 0; i < n; i++) {
    const e = document.createElement('span'), a = Math.random() * Math.PI * 2, d = 120 + Math.random() * 260; e.style.color = C[i % C.length]; e.innerHTML = `<svg viewBox="0 0 20 20" stroke="currentColor">${PARTS[i % PARTS.length]}</svg>`; box.append(e);
    const x = Math.cos(a) * d, y = Math.sin(a) * d - 120, s = 0.7 + Math.random();
    e.animate([{ transform: `translate(0,0) scale(.2)`, opacity: 1 }, { transform: `translate(${x}px,${y}px) rotate(${360 * Math.random()}deg) scale(${s})`, opacity: 1, offset: 0.45, easing: 'ease-in' }, { transform: `translate(${x * 1.2}px,${y + 420}px) rotate(${900 * (Math.random() - 0.5)}deg) scale(${s})`, opacity: 0 }], { duration: 1500 + Math.random() * 900, easing: 'cubic-bezier(.1,.8,.3,1)', fill: 'forwards' });
  }
  setTimeout(() => box.remove(), 2600);
}
export function count(el, from, to, ms = 900) {
  if (!el) return; if (calm()) { el.textContent = nr(to); return; } const t0 = performance.now();
  const f = (t) => { const p = Math.min(1, (t - t0) / ms), k = 1 - (1 - p) ** 3; el.textContent = nr(Math.round(from + (to - from) * k)); if (p < 1 && el.isConnected) requestAnimationFrame(f); }; requestAnimationFrame(f);
}
export function gain({ gain: g, total }) {
  const a = rank(total - g), b = rank(total), box = $('#gewinn');
  if (b.i > a.i && !$('#dlg').open && !$('.film')) { dispatchEvent(new CustomEvent('karte', { detail: total })); return; }
  box.innerHTML = html(h`${auraRing(total)}<b>+<span>0</span> Aura</b>`); box.classList.remove('an'); void box.offsetWidth; box.classList.add('an'); count($('span span, b span', box), 0, g, 500); navigator.vibrate?.(20); clearTimeout(gain.t); gain.t = setTimeout(() => box.classList.remove('an'), 2600);
}

// Preisrad: der Zeiger folgt dem Regler und schwingt danach zum echten Preis
const ang = (v, a, b) => -120 + (240 * (v - a)) / (b - a);
export const priceDial = (min, max) => h`<svg viewBox="0 0 300 210" class="preisrad" aria-hidden="true"><path class="bogen" d="M46.1 210A120 120 0 1 1 253.9 210"/>${raw(Array.from({ length: 25 }, (_, i) => `<line x1="150" y1="${i % 6 ? 46 : 42}" x2="150" y2="56" stroke-width="${i % 6 ? 1.5 : 4}" transform="rotate(${-120 + i * 10} 150 150)"/>`).join(''))}<g id="z-echt" class="echt" hidden style="transform:rotate(-120deg)"><path d="M150 38l5 100h-10z"/></g><g id="z-tipp" class="tipp" style="transform:rotate(${ang((min + max) / 2, min, max)}deg)"><path d="M150 52l4 90h-8z"/></g><circle cx="150" cy="150" r="11"/></svg>`;
export const turn = (id, v, min, max) => { const e = $(id); if (e) { e.removeAttribute('hidden'); void e.getBoundingClientRect(); e.style.transform = `rotate(${ang(v, min, max)}deg)`; } };
