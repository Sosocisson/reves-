// Service worker du Carnet de rêves : fonctionnement hors ligne + notifications du matin.
// ⚠️ Change le numéro de version à chaque mise à jour du code pour que les appareils la récupèrent.
const CACHE = 'carnet-reves-v3';
const ASSETS = [
  './', './index.html', './css/app.css', './js/app.js', './manifest.webmanifest',
  './icons/apple-touch-icon.png', './icons/icon-192.png', './icons/icon-512.png', './icons/favicon.png',
  './fonts/lora-latin-400-normal.woff', './fonts/lora-latin-400-italic.woff', './fonts/lora-latin-700-normal.woff',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  const fresh = () => fetch(req).then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return r; });
  // Pages, scripts et styles : réseau d'abord (mises à jour), cache si hors ligne
  if (req.mode === 'navigate' || /\.(js|css|webmanifest)$/.test(url.pathname)) {
    e.respondWith(fresh().catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('./index.html'))));
    return;
  }
  // Polices, images, bibliothèques : cache d'abord
  e.respondWith(caches.match(req).then(hit => hit || fresh()));
});

/* ---------- Rappel du matin ---------- */
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Carnet de rêves', {
    body: d.body || 'De quoi as-tu rêvé cette nuit ?',
    icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'rappel-du-matin',
    data: { url: d.url || './?nouveau=1' },
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './?nouveau=1', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) if (c.url.startsWith(self.registration.scope)) { c.postMessage('nouveau'); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
