/* Service worker de Economía de casa.
   - La página (index.html) se pide SIEMPRE a la red primero y sin caché HTTP, para que una versión
     nueva se vea en cuanto la subes. Solo si no hay red se sirve la última copia guardada.
   - Librerías de CDN (versionadas), fuentes e iconos: caché primero; cambian solo con la URL.
   - Firestore y Firebase Auth no pasan por aquí: tienen su propia caché offline. */
const VERSION = 'eco-2026-12-14';
const ESTATICOS = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];
const CDN = /^https:\/\/(www\.gstatic\.com\/firebasejs\/|cdnjs\.cloudflare\.com\/|cdn\.sheetjs\.com\/|fonts\.googleapis\.com\/|fonts\.gstatic\.com\/)/;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ESTATICOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const url = new URL(r.url);

  if (r.mode === 'navigate') {
    e.respondWith(
      fetch(url.origin + url.pathname, { cache: 'no-cache', credentials: 'same-origin' })
        .then(res => {
          if (res.ok) { const copia = res.clone(); caches.open(VERSION).then(c => c.put('./index.html', copia)); }
          return res;
        })
        .catch(() => caches.match('./index.html').then(x => x || caches.match('./')))
    );
    return;
  }

  const mismoOrigen = url.origin === self.location.origin && !url.pathname.endsWith('sw.js');
  if (CDN.test(r.url) || mismoOrigen) {
    e.respondWith(
      caches.match(r).then(hit => hit || fetch(r).then(res => {
        if (res.ok || res.type === 'opaque') { const copia = res.clone(); caches.open(VERSION).then(c => c.put(r, copia)); }
        return res;
      }))
    );
  }
});
