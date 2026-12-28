// „App laden“: Greybourse aufs Handy holen, ohne Store. Android zeigt einen Knopf, das iPhone braucht drei Handgriffe.
import { h, raw } from './core.js';
let frage = null; // Android und Chrome bieten die Installation selbst an, wir heben das Angebot für unseren Knopf auf
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); frage = e; dispatchEvent(new Event('ladbar')); });
addEventListener('appinstalled', () => { frage = null; dispatchEvent(new Event('ladbar')); });
export const alsApp = () => matchMedia('(display-mode:standalone)').matches || navigator.standalone === true;
const U = navigator.userAgent, IOS = /iPhone|iPad|iPod/.test(U) || (/Macintosh/.test(U) && navigator.maxTouchPoints > 1), ANDROID = /Android/.test(U), FREMD = /Instagram|FBAN|FBAV|TikTok|musical_ly|Snapchat|LinkedInApp/i.test(U);
const B = (p) => raw(`<svg viewBox="0 0 24 24" class="ico" aria-hidden="true">${p}</svg>`), TEILEN = '<path d="M12 15V3M8 6.500L12 3l4 3.500M7 10H5v11h14V10h-2"/>', PLUS = '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/>', PUNKTE = '<circle cx="12" cy="5" r="1.300"/><circle cx="12" cy="12" r="1.300"/><circle cx="12" cy="19" r="1.300"/>', HAKEN = '<path d="M5 12.500l4.500 4.500L19 7.500"/>', WELT = '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>';
const schritte = (l) => h`<ol class="la-s">${l.map(([i, t, s]) => h`<li>${B(i)}<div><b>${t}</b><p class="mute">${s}</p></div></li>`)}</ol>`;
const IPHONE = [[TEILEN, 'Auf „Teilen“ tippen', 'Das Viereck mit dem Pfeil nach oben. Bei neuen iPhones steckt es hinter den drei Punkten unten.'], [PLUS, '„Zum Home-Bildschirm“ wählen', 'Eventuell musst du in der Liste etwas nach unten wischen.'], [HAKEN, '„Hinzufügen“ tippen', 'Greybourse liegt jetzt bei deinen Apps.']];
const DROID = [[PUNKTE, 'Auf die drei Punkte tippen', 'In Chrome oben rechts.'], [PLUS, '„App installieren“ wählen', 'Manchmal heißt es „Zum Startbildschirm hinzufügen“.'], [HAKEN, 'Bestätigen', 'Greybourse liegt jetzt bei deinen Apps.']];
export function ladenBauen({ V, A, page, toast, go }) {
  addEventListener('ladbar', () => { if (location.hash === '#app') go('app'); });
  A['app-laden'] = async () => { if (!frage) return; const f = frage; frage = null; await f.prompt(); if ((await f.userChoice).outcome === 'accepted') toast('Greybourse wird installiert'); go('app'); };
  V.app = async () => {
    const adresse = location.host + '/app', kopf = (t) => h`<div class="la-k"><img src="${new URL('./icon-192.png', import.meta.url).pathname}" alt="" width="84" height="84"><div><h2>Greybourse</h2><p class="mute">${t}</p></div></div>`;
    const inhalt = alsApp() ? h`${kopf('Du nutzt gerade die App.')}<p>Schalte noch die Mitteilungen ein, dann verpasst du kein Angebot.</p><p><a class="knopf voll" href="#konto-mitteilungen">Mitteilungen einschalten</a></p>`
      : FREMD ? h`${kopf('Kostenlos, ohne Store.')}<p>Du bist gerade im Browser einer anderen App. Dort lässt sich nichts installieren.</p>${schritte([[PUNKTE, 'Auf die drei Punkte tippen', 'Meist oben rechts.'], [WELT, IOS ? '„In Safari öffnen“ wählen' : '„Im Browser öffnen“ wählen', 'Danach geht es dort mit dieser Seite weiter.']])}`
      : frage ? h`${kopf('Kostenlos, ohne Store.')}<p><button class="knopf voll" data-act="app-laden">App laden</button></p>`
      : IOS ? h`${kopf('Kostenlos, ohne Store.')}${schritte(IPHONE)}` : ANDROID ? h`${kopf('Kostenlos, ohne Store.')}${schritte(DROID)}`
      : h`${kopf('Kostenlos, ohne Store.')}<p>Öffne diese Adresse am Handy:</p><p class="la-a"><b data-u>${adresse}</b> <button class="knopf" data-act="kopieren" data-text="${location.origin}/app">Kopieren</button></p><div class="la-2"><section><h3>iPhone mit Safari</h3>${schritte(IPHONE)}</section><section><h3>Android mit Chrome</h3>${schritte(DROID)}</section></div>`;
    return page('App laden', h`<div class="laden stapel">${inhalt}<ul class="la-v"><li>Eigenes Symbol und volles Bild, ohne Browserleiste</li><li>Mitteilungen bei Angeboten und Nachrichten</li><li>Immer die neueste Version, ganz ohne Updates</li></ul></div>`, '', 'eng');
  };
}
