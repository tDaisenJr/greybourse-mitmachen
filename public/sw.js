// Mitteilungen auf dem Handy. Seiten werden bewusst nicht zwischengespeichert, damit Preise immer stimmen.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => { const d = e.data ? e.data.json() : {}; e.waitUntil(self.registration.showNotification('Greybourse', { body: d.text || 'Neuigkeiten', icon: '/icon-192.png', data: d.link || 'mitteilungen', tag: d.link })); });
self.addEventListener('notificationclick', (e) => { e.notification.close(); const url = '/#' + e.notification.data; e.waitUntil(self.clients.matchAll({ type: 'window' }).then((l) => (l[0] ? l[0].navigate(url).then((c) => c && c.focus()) : self.clients.openWindow(url)))); });
self.addEventListener('fetch', (e) => { if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).catch(() => new Response('<meta charset=utf-8><meta name=viewport content="width=device-width"><body style="font:18px sans-serif;padding:40px">Keine Verbindung. Prüfe dein Internet und lade die Seite neu.', { headers: { 'content-type': 'text/html' } }))); });
