// Flüssige Bedienung: Seiten sofort aus dem Speicher zeigen, sanfte Übergänge, Blätter von unten, Ziehen zum Aktualisieren, kleine Rückmeldungen.
import { $ } from './core.js';
import { tr } from './shared/i18n.js';
const D = document.documentElement, ruhig = () => matchMedia('(prefers-reduced-motion:reduce)').matches || D.classList.contains('ruhe');
export const KURVE = 'cubic-bezier(.2,.8,.2,1)', tipp = (n = 8) => { try { navigator.vibrate?.(n); } catch { /* geht nicht überall */ } };

/* ---------- Gemerkte Seiten ---------- */
// Nur Seiten zum Lesen. Formulare, Spiele und Chats werden immer neu aufgebaut.
const LESEN = /^(start|markt|vintage|gaudi|konto|clubsuche|entdecken|merkliste|folge|boerse|kontor|kaeufe|haendler|bestenliste|markt-zahlen|preise|(profil|angebot|beitrag|frage|referenz|zeitung)(-.+)?)$/;
const SEITEN = new Map(); export const lesbar = (hash) => LESEN.test(hash);
export const seite = (k) => SEITEN.get(k), merke = (k, x) => { SEITEN.delete(k); SEITEN.set(k, x); while (SEITEN.size > 16) SEITEN.delete(SEITEN.keys().next().value); return x; }, vergiss = () => SEITEN.clear();
// Weg durch die App: Ist das Ziel die vorletzte Seite, geht es zurück
const WEG = []; export const richtung = (hash, reiter) => { const alt = WEG.at(-1); if (alt === hash) return 'gleich'; if (WEG.at(-2) === hash) { WEG.pop(); return reiter.includes(hash) && reiter.includes(alt) ? 'reiter' : 'rueck'; } WEG.push(hash); if (WEG.length > 60) WEG.shift(); return reiter.includes(hash) ? 'reiter' : 'vor'; };

/* ---------- Übergang ---------- */
export async function uebergang(art, tausch) {
  if (!document.startViewTransition || document.hidden || ruhig() || art === 'gleich') return tausch();
  D.dataset.weg = art; const t = document.startViewTransition(tausch); t.ready.catch(() => {}); t.finished.catch(() => {}).finally(() => { if (D.dataset.weg === art) delete D.dataset.weg; }); try { await t.updateCallbackDone; } catch { tausch(); }
}
// Dünner Strich oben, aber nur wenn es wirklich dauert
let strich = 0; export const warten = (an) => { clearTimeout(strich); if (an) strich = setTimeout(() => D.classList.add('wartet'), 160); else D.classList.remove('wartet'); };

/* ---------- Titel wandert in die Kopfzeile ---------- */
let auge; export function kopfTitel() {
  auge?.disconnect(); const k = $('.kopf .logo'), t = $('#main .titel h1, #main .pf h1, #main .ins-r h1'); D.classList.remove('titel-oben'); let e = $('.k-titel'); if (!k) return; if (!e) { e = document.createElement('span'); e.className = 'k-titel'; e.setAttribute('aria-hidden', 'true'); k.after(e); }
  const text = t && (t.querySelector('[data-u]') || t).textContent.trim(); e.textContent = text || ''; if (!text || t.offsetHeight < 4) return; auge = new IntersectionObserver(([x]) => D.classList.toggle('titel-oben', !x.isIntersecting && x.boundingClientRect.top < 80), { rootMargin: '-66px 0px 0px' }); auge.observe(t);
}
// Der Strich unter Reitern gleitet vom alten zum neuen Platz
let REITER = {}; const RT = '.tabs,.pf-r,.umschalter'; const lage = (b) => { const a = b.querySelector('[aria-current],[aria-pressed=true]'); if (!a) return null; const p = b.getBoundingClientRect(), r = a.getBoundingClientRect(); return { x: r.x - p.x + b.scrollLeft, w: r.width, a }; }, art = (b) => [...b.children].map((x) => x.getAttribute('href') || x.dataset.k || x.textContent).join('|').replace(/profil-\d+/g, 'p');
export const reiterVor = () => { REITER = {}; for (const b of document.querySelectorAll('#main :is(.tabs,.umschalter)')) { const l = lage(b); if (l) REITER[art(b)] = l; } };
export const reiterNach = () => { for (const b of document.querySelectorAll('#main :is(.tabs,.umschalter)')) { const l = lage(b), v = REITER[art(b)]; if (l) { const zu = l.x + l.w / 2 - b.clientWidth / 2; if (b.scrollWidth > b.clientWidth + 2) b.scrollLeft = zu; } if (!l || !v || Math.abs(v.x - l.x) < 2 || ruhig() || !b.matches('.tabs')) continue; try { l.a.animate([{ transform: `translateX(${v.x - l.x}px) scaleX(${v.w / l.w})` }, { transform: 'none' }], { duration: 320, easing: KURVE, pseudoElement: '::after' }); } catch { /* ältere Browser */ } } };
// Leiste unten: ein Strich, der zum gewählten Punkt gleitet
export const unten = () => { const u = $('#unten'), a = u?.querySelector('[aria-current]'); if (!u) return; u.classList.toggle('ohne', !a); if (a) { const i = a.querySelector('svg').getBoundingClientRect(), p = u.getBoundingClientRect(); if (i.width) u.style.setProperty('--ux', (i.x + i.width / 2 - p.x - 14).toFixed(1) + 'px'); } };

/* ---------- Dialoge als Blatt von unten ---------- */
const handy = () => innerWidth <= 860;
export function blaetter() {
  const d = $('#dlg'), zu = d.close.bind(d); let y0 = null, y = 0, t0 = 0;
  d.close = (v) => { if (!d.open || d.classList.contains('geht')) return; if (ruhig()) return zu(v); d.classList.add('geht'); const a = d.animate(handy() ? [{ transform: `translateY(${y}px)` }, { transform: 'translateY(105%)' }] : [{ opacity: 1 }, { opacity: 0, transform: 'scale(.98)' }], { duration: handy() ? 220 : 130, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' }); const fertig = () => { if (!d.classList.contains('geht')) return; d.classList.remove('geht'); zu(v); a.cancel(); d.style.transform = ''; y = 0; }; a.onfinish = fertig; setTimeout(fertig, 320); };
  // Ein neuer Dialog darf sofort kommen, auch wenn der alte noch hinausgleitet
  const auf = d.showModal.bind(d); d.showModal = () => { d.getAnimations().forEach((a) => a.cancel()); d.classList.remove('geht'); d.style.transform = ''; y = 0; if (d.open) zu(); auf(); d.scrollTop = 0; };
  d.addEventListener('cancel', (e) => { if (e.target === d) { e.preventDefault(); d.close(); } }); d.addEventListener('click', (e) => { if (e.target !== d) return; const r = d.getBoundingClientRect(); if ((e.clientX || e.clientY) && (e.clientY < r.top || e.clientX < r.left || e.clientX > r.right || e.clientY > r.bottom)) d.close(); });
  d.addEventListener('touchstart', (e) => { y0 = handy() && d.scrollTop <= 0 && !e.target.closest('input,textarea,select,.vorschau,[data-halten],.sn') ? e.touches[0].clientY : null; t0 = e.timeStamp; }, { passive: true });
  d.addEventListener('touchmove', (e) => { if (y0 == null) return; y = Math.max(0, e.touches[0].clientY - y0); if (y > 6) { e.preventDefault(); d.style.transform = `translateY(${y}px)`; } }, { passive: false });
  d.addEventListener('touchend', (e) => { if (y0 == null) return; y0 = null; if (y > 110 || (y > 34 && y / (e.timeStamp - t0) > .5)) return d.close(); if (y > 0) d.animate([{ transform: `translateY(${y}px)` }, { transform: 'none' }], { duration: 240, easing: KURVE }); d.style.transform = ''; y = 0; });
}

/* ---------- Ziehen zum Aktualisieren ---------- */
// Das Zeichen aus dem Logo dreht seinen Zeiger mit dem Finger mit
export function ziehen(neu) {
  const e = document.createElement('div'); e.className = 'zieh'; e.setAttribute('aria-hidden', 'true'); e.innerHTML = '<svg viewBox="0 0 32 32"><path d="M24.2 6.2A12.8 12.8 0 1 0 28.8 16H16"/><path class="z" d="M16 16l5.6-6.7"/></svg>'; document.body.append(e); let y0 = null, y = 0, laeuft = false;
  addEventListener('touchstart', (t) => { y0 = !laeuft && scrollY <= 0 && t.touches.length === 1 && !document.querySelector('dialog[open],.film') && !t.target.closest('.gn-v,.chathaus,canvas,input,textarea,[data-halten],.krone') ? t.touches[0].clientY : null; y = 0; }, { passive: true });
  addEventListener('touchmove', (t) => { if (y0 == null) return; const d = t.touches[0].clientY - y0; if (d <= 0 || scrollY > 0) { if (y) { y = 0; e.style.cssText = ''; } return; } y = Math.min(96, d * .42); e.style.cssText = `transform:translate(-50%,${y}px);opacity:${Math.min(1, y / 40)};--w:${y * 5}deg`; if (y > 62 && !e.classList.contains('reif')) { e.classList.add('reif'); tipp(12); } else if (y <= 62) e.classList.remove('reif'); }, { passive: true });
  addEventListener('touchend', async () => { if (y0 == null || !y) return; y0 = null; const los = y > 62; e.classList.remove('reif'); if (!los) { e.style.cssText = ''; return; } laeuft = true; e.classList.add('dreht'); e.style.cssText = 'transform:translate(-50%,58px);opacity:1'; const t = Date.now(); try { await neu(); } finally { setTimeout(() => { e.classList.remove('dreht'); e.style.cssText = ''; laeuft = false; }, Math.max(0, 520 - (Date.now() - t))); } });
}

/* ---------- Doppelt tippen gefällt mir ---------- */
export function herzFlug(foto) { if (ruhig()) return; const h = document.createElement('i'); h.className = 'hflug'; h.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 20S4 15 4 9a4.2 4.2 0 0 1 8-2 4.2 4.2 0 0 1 8 2c0 6-8 11-8 11z"/></svg>'; foto.append(h); h.addEventListener('animationend', (e) => e.target === h && h.remove()); }
export function doppelt(sel, einfach, zweifach) { let t = 0, letzte = null; document.addEventListener('click', (e) => { const f = e.target.closest(sel); if (!f || e.target.closest('button,label')) return; const a = f.closest('a'); if (a && !zweifach.gilt(f)) return; if (letzte === f && t) { clearTimeout(t); t = 0; letzte = null; e.preventDefault(); return zweifach(f); } if (!zweifach.gilt(f)) return a ? undefined : einfach(f); e.preventDefault(); letzte = f; clearTimeout(t); t = setTimeout(() => { t = 0; letzte = null; if (a) location.hash = a.getAttribute('href'); else einfach(f); }, 240); }); }
