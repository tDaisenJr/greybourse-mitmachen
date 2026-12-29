// Fotos im richtigen Format: Ausschnitt wählen, verkleinern, hochladen, groß ansehen. Nichts wird abgeschnitten, was man nicht selbst abschneidet.
import { h, raw, html, $, post } from './core.js';
import { tr } from './shared/i18n.js';
import { icon } from './icons.js';

/* ---------- Maße ---------- */
// Hochgeladene Bilder tragen Breite und Höhe im Namen, ein k am Ende heißt: Es gibt auch eine kleine Fassung (gleicher Name mit s)
const NAME = /-(\d+)x(\d+)(k?)\.(jpg|png|webp)$/;
export const KLEIN = 720;
export const verh = (u) => { const m = NAME.exec(u || ''); return m ? +(m[1] / m[2]).toFixed(4) : 0; };
export const quellen = (u, sizes) => { const m = NAME.exec(u || ''); if (!m || !m[3]) return ''; const w = +m[1], k = Math.min(1, KLEIN / Math.max(w, +m[2])); return h` srcset="${u.replace(/k(\.\w+)$/, 's$1')} ${Math.round(w * k)}w, ${u} ${w}w" sizes="${sizes}"`; };
// Ältere Bilder ohne Maße im Namen: Format setzen, sobald sie geladen sind
document.addEventListener('load', (e) => { const i = e.target; if (i.tagName !== 'IMG' || !i.naturalWidth) return; const f = i.closest('.foto.echt'); if (!f || f.style.getPropertyValue('--v')) return; const v = (i.naturalWidth / i.naturalHeight).toFixed(4); f.style.setProperty('--v', v); const g = f.parentElement; if (g?.matches('.fd-ga,.galerie') && g.firstElementChild === f) g.style.setProperty('--r', v); }, true);

/* ---------- Verkleinern und hochladen ---------- */
const lies = (b) => createImageBitmap(b, { imageOrientation: 'from-image' }).catch(() => { throw new Error('Dieses Bildformat kann der Browser nicht lesen. Nimm JPG oder PNG.'); });
// In halben Schritten verkleinert bleiben feine Linien wie Minutenstriche sauber
function male(q, max, r = { x: 0, y: 0, w: q.width, h: q.height }) {
  const k = Math.min(1, max / Math.max(r.w, r.h)), W = Math.max(1, Math.round(r.w * k)), H = Math.max(1, Math.round(r.h * k)); let c = document.createElement('canvas'), w = r.w, hh = r.h, von = q, s = r;
  while (w / 2 > W) { const t = document.createElement('canvas'); w = Math.round(w / 2); hh = Math.round(hh / 2); t.width = w; t.height = hh; t.getContext('2d').drawImage(von, s.x, s.y, s.w, s.h, 0, 0, w, hh); von = t; s = { x: 0, y: 0, w, h: hh }; }
  c.width = W; c.height = H; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.drawImage(von, s.x, s.y, s.w, s.h, 0, 0, W, H); return c;
}
// WebP ist bei gleicher Güte rund ein Drittel kleiner. Safari kann es nicht schreiben und liefert dann JPG.
const alsText = (c, g) => { const w = c.toDataURL('image/webp', g); return w.startsWith('data:image/webp') ? w : c.toDataURL('image/jpeg', g); };
export async function upload(datei, max = 2048) { const c = datei instanceof HTMLCanvasElement ? datei : male(await lies(datei), max); return (await post('/upload', { data: alsText(c, .86), klein: Math.max(c.width, c.height) > KLEIN ? alsText(male(c, KLEIN), .8) : '' })).url; }

/* ---------- Ausschnitt ---------- */
// Ziehen, mit zwei Fingern oder am Regler vergrößern. Gibt eine Zeichenfläche zurück oder null bei Abbruch.
export async function schneiden(datei, { rund = false, fest = 0 } = {}) {
  const img = await lies(datei), orig = Math.min(1.91, Math.max(.75, img.width / img.height)), F = [['o', 'Original', orig], ['h', 'Hoch', .8], ['q', 'Quadrat', 1]]; let r = rund ? 1 : fest || orig, s = 1, x = 0, y = 0, W = 0, H = 0, B = 1;
  const d = document.createElement('dialog'), url = URL.createObjectURL(datei); d.className = 'sn';
  d.innerHTML = html(h`<h2>${rund ? 'Profilbild ausrichten' : fest ? 'Titelbild ausrichten' : 'Ausschnitt wählen'}</h2><div class="sn-b" tabindex="0" role="group" aria-label="Bild verschieben"><div class="sn-r ${rund && 'rund'}"><img src="${url}" alt="" draggable="false"></div></div><label class="sn-z"><span class="vh">Vergrößern</span>${raw(icon('bild'))}<input type="range" min="1" max="4" step="0.01" value="1">${raw(icon('plus'))}</label>${!rund && !fest && h`<div class="umschalter" role="group" aria-label="Format">${F.map(([k, t]) => h`<button type="button" data-f="${k}" aria-pressed="${String(k === 'o')}">${t}</button>`)}</div>`}<div class="sn-k"><button type="button" class="knopf" data-w="nein">Abbrechen</button><button type="button" class="knopf voll" data-w="ja">Übernehmen</button></div>`);
  document.body.append(d); d.showModal(); const b = $('.sn-b', d), fr = $('.sn-r', d), im = $('img', fr), z = $('input', d);
  const setz = () => { const w = img.width * B * s, hh = img.height * B * s; x = Math.min(0, Math.max(W - w, x)); y = Math.min(0, Math.max(H - hh, y)); im.style.cssText = `width:${w}px;height:${hh}px;transform:translate(${x}px,${y}px)`; z.value = s; };
  const passe = () => { const bw = b.clientWidth, bh = b.clientHeight; W = Math.min(bw, bh * r); H = W / r; fr.style.width = W + 'px'; fr.style.height = H + 'px'; B = Math.max(W / img.width, H / img.height); s = 1; x = (W - img.width * B) / 2; y = (H - img.height * B) / 2; setz(); };
  const zoom = (n, px = W / 2, py = H / 2) => { n = Math.min(4, Math.max(1, n)); x = px - ((px - x) / s) * n; y = py - ((py - y) / s) * n; s = n; setz(); };
  const P = new Map(); const ort = (e) => { const q = fr.getBoundingClientRect(); return [e.clientX - q.x, e.clientY - q.y]; };
  b.addEventListener('pointerdown', (e) => { b.setPointerCapture(e.pointerId); P.set(e.pointerId, ort(e)); });
  b.addEventListener('pointermove', (e) => { if (!P.has(e.pointerId)) return; const alt = [...P.values()], v = P.get(e.pointerId), n = ort(e); P.set(e.pointerId, n); if (P.size === 1) { x += n[0] - v[0]; y += n[1] - v[1]; return setz(); } const neu = [...P.values()], dist = (q) => Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]); zoom(s * (dist(neu) / Math.max(1, dist(alt))), (neu[0][0] + neu[1][0]) / 2, (neu[0][1] + neu[1][1]) / 2); });
  for (const t of ['pointerup', 'pointercancel']) b.addEventListener(t, (e) => P.delete(e.pointerId));
  b.addEventListener('wheel', (e) => { e.preventDefault(); zoom(s * (e.deltaY < 0 ? 1.08 : .93), ...ort(e)); }, { passive: false });
  b.addEventListener('keydown', (e) => { const k = { ArrowLeft: [12, 0], ArrowRight: [-12, 0], ArrowUp: [0, 12], ArrowDown: [0, -12] }[e.key]; if (k) { e.preventDefault(); x += k[0]; y += k[1]; setz(); } });
  z.addEventListener('input', () => zoom(+z.value)); passe(); addEventListener('resize', passe);
  return new Promise((ok) => { const fertig = (v) => { removeEventListener('resize', passe); URL.revokeObjectURL(url); d.close(); d.remove(); ok(v); };
    d.addEventListener('cancel', (e) => { e.preventDefault(); fertig(null); }); d.addEventListener('click', (e) => { const f = e.target.closest('[data-f]'), w = e.target.closest('[data-w]'); if (f) { r = F.find((q) => q[0] === f.dataset.f)[2]; d.querySelectorAll('[data-f]').forEach((q) => q.setAttribute('aria-pressed', String(q === f))); passe(); } if (w) fertig(w.dataset.w === 'nein' ? null : male(img, rund ? 900 : 2048, { x: -x / (B * s), y: -y / (B * s), w: W / (B * s), h: H / (B * s) })); }); });
}

/* ---------- Eigenes Video ---------- */
// Höchstens zehn Sekunden, ohne Ton. Der Browser spielt den Ausschnitt einmal ab und zeichnet ihn neu auf. So bleibt die Datei klein und verrät weder Ort noch Gerät.
const DAUER = 10, ART = ['video/mp4;codecs=avc1.42E01F', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
export async function filmen(datei) {
  const typ = window.MediaRecorder && HTMLCanvasElement.prototype.captureStream && ART.find((t) => MediaRecorder.isTypeSupported(t)); if (!typ) throw new Error('Dein Browser kann keine Videos zuschneiden. Nimm ein Foto oder ein fertiges Motiv.');
  const v = document.createElement('video'), url = URL.createObjectURL(datei); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
  const kaputt = () => { URL.revokeObjectURL(url); return new Error('Dieses Video kann der Browser nicht lesen. Nimm MP4.'); };
  await new Promise((ok, nein) => { v.onloadeddata = ok; v.onerror = () => nein(kaputt()); setTimeout(() => nein(kaputt()), 15000); }); if (!v.videoWidth) throw kaputt();
  const lang = Number.isFinite(v.duration) ? v.duration : DAUER, d = document.createElement('dialog'), VW = v.videoWidth, VH = v.videoHeight, hoch = VW / VH < 2, sw = hoch ? VW : VH * 2, sh = hoch ? VW / 2 : VH; let q = .5, start = 0; d.className = 'sn sf';
  d.innerHTML = html(h`<h2>Video ausrichten</h2><div class="sf-b"></div>${hoch && h`<label>Ausschnitt<input type="range" name="q" min="0" max="1" step="0.01" value="0.5"></label>`}${lang > DAUER + .3 && h`<label>Anfang<input type="range" name="s" min="0" max="${(lang - DAUER).toFixed(2)}" step="0.1" value="0"></label>`}<p class="mute klein-t">Bis zu zehn Sekunden, ohne Ton. Das Video läuft in Schleife.</p><div class="sf-p" role="progressbar" aria-label="Video wird vorbereitet" hidden><i></i></div><div class="sn-k"><button type="button" class="knopf" data-w="nein">Abbrechen</button><button type="button" class="knopf voll" data-w="ja">Übernehmen</button></div>`);
  $('.sf-b', d).append(v); document.body.append(d); d.showModal(); const lage = () => { v.style.objectPosition = `50% ${q * 100}%`; }; lage(); v.play().catch(() => {}); v.addEventListener('timeupdate', () => { if (!laeuft && v.currentTime > start + DAUER) v.currentTime = start; }); v.addEventListener('ended', () => { if (!laeuft) { v.currentTime = start; v.play().catch(() => {}); } });
  let laeuft = false, ab = false; d.addEventListener('input', (e) => { if (e.target.name === 'q') { q = +e.target.value; lage(); } if (e.target.name === 's') { start = +e.target.value; v.currentTime = start; } });
  const nimmAuf = async () => { laeuft = true; d.querySelectorAll('input,[data-w=ja]').forEach((x) => { x.disabled = true; }); const p = $('.sf-p', d); p.hidden = false; v.pause(); if (Math.abs(v.currentTime - start) > .05) { v.currentTime = start; await new Promise((ok) => { v.onseeked = ok; setTimeout(ok, 1500); }); }
    const c = document.createElement('canvas'), W = Math.min(1280, Math.round(sw / 2) * 2); c.width = W; c.height = Math.round(W / 4) * 2; const x = c.getContext('2d'), mal = () => x.drawImage(v, (VW - sw) / 2, (VH - sh) * q, sw, sh, 0, 0, c.width, c.height); mal();
    const bild = document.createElement('canvas'); bild.width = c.width; bild.height = c.height; bild.getContext('2d').drawImage(c, 0, 0);
    const teile = [], rec = new MediaRecorder(c.captureStream(30), { mimeType: typ, videoBitsPerSecond: 3e6 }), dauer = Math.min(DAUER, lang - start), fertig = new Promise((ok) => { rec.onstop = ok; }); rec.ondataavailable = (e) => e.data.size && teile.push(e.data); rec.start(500); await v.play();
    await new Promise((ok, nein) => { const t0 = performance.now(), takt = () => { if (ab) return ok(); if (document.hidden || performance.now() - t0 > dauer * 3000 + 5000) return nein(new Error('Die Aufnahme wurde unterbrochen. Lass die App dabei offen.')); mal(); const f = Math.min(1, (v.currentTime - start) / dauer); p.firstChild.style.transform = `scaleX(${f})`; if (f >= .995 || v.ended) return ok(); requestAnimationFrame(takt); }; takt(); }); rec.stop(); await fertig; if (ab) return null;
    const b = new Blob(teile), text = await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1)); r.readAsDataURL(b); });
    return { bild: await upload(bild), titel: (await post('/upload/film', { data: `data:${typ.split(';')[0]};base64,${text}` })).url }; };
  return new Promise((ok, nein) => { const zu = () => { ab = true; v.pause(); URL.revokeObjectURL(url); d.close(); d.remove(); }; d.addEventListener('cancel', (e) => { e.preventDefault(); zu(); ok(null); }); d.addEventListener('click', async (e) => { const w = e.target.closest('[data-w]')?.dataset.w; if (w === 'nein') { zu(); ok(null); } if (w === 'ja' && !laeuft) try { const r = await nimmAuf(); if (r) { zu(); ok(r); } } catch (f) { zu(); nein(f); } }); });
}

/* ---------- Groß ansehen ---------- */
export function schau(foto) {
  const alle = [...foto.parentElement.children].filter((q) => q.matches('.foto')), start = Math.max(0, alle.indexOf(foto)), d = document.createElement('dialog'); d.className = 'sb';
  d.innerHTML = html(h`<div class="sb-l">${alle.map(() => h`<div class="sb-e"></div>`)}</div><header><span data-u>${start + 1} / ${alle.length}</span><button data-zu aria-label="Schließen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></header><p>${alle.length > 1 ? 'Tippen zum Vergrößern, wischen zum Weiterblättern' : 'Tippen zum Vergrößern'}</p>`);
  const l = $('.sb-l', d), e = [...l.children]; alle.forEach((q, i) => { const g = q.querySelector('img')?.cloneNode() || q.querySelector('svg')?.cloneNode(true); if (g) { if (g.tagName === 'IMG') { g.sizes = '100vw'; g.loading = 'eager'; } e[i].append(g); } });
  if (alle.length < 2) $('header span', d).hidden = true; document.body.append(d); d.showModal(); l.scrollLeft = start * l.clientWidth;
  const weg = () => { d.close(); d.remove(); }; addEventListener('hashchange', () => d.remove(), { once: true });
  l.addEventListener('scroll', () => { const n = Math.round(l.scrollLeft / l.clientWidth); $('header span', d).textContent = `${n + 1} / ${alle.length}`; }, { passive: true });
  d.addEventListener('close', () => d.remove()); d.addEventListener('click', (ev) => { if (ev.target.closest('[data-zu]')) return weg(); const k = ev.target.closest('.sb-e'); if (!k) return; const b = k.firstElementChild; if (ev.target === k && !k.classList.contains('nah')) return weg(); const q = b.getBoundingClientRect(), fx = (ev.clientX - q.x) / q.width, fy = (ev.clientY - q.y) / q.height, nah = k.classList.toggle('nah'); l.classList.toggle('fest', nah); if (nah) { k.scrollLeft = b.offsetWidth * fx - k.clientWidth / 2; k.scrollTop = b.offsetHeight * fy - k.clientHeight / 2; } });
  d.addEventListener('keydown', (ev) => { const s = { ArrowLeft: -1, ArrowRight: 1 }[ev.key]; if (s) l.scrollBy({ left: s * l.clientWidth, behavior: 'smooth' }); });
}
