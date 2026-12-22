// Bewaart alleen de app zelf voor gebruik zonder internet, nooit antwoorden van /api
const CACHE = 'steps-1';
const SHELL = ['/', '/style.css', '/app.js', '/store.js', '/push.js', '/scenes.js', '/manifest.webmanifest', '/icons/icon-192.png',
  '/fonts/merriweather-latin-700-normal.woff2', '/fonts/source-sans-3-latin-400-normal.woff2', '/fonts/source-sans-3-latin-600-normal.woff2'];

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api') || url.pathname === '/health') return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(e.request);
      if (res.ok) await cache.put(url.pathname, res.clone());
      return res;
    } catch (err) {
      const saved = await cache.match(url.pathname);
      if (saved) return saved;
      throw err;
    }
  })());
});

self.addEventListener('push', e => {
  const { title = 'Steps', body = '' } = e.data?.json() ?? {};
  e.waitUntil(self.registration.showNotification(title, { body, icon: '/icons/icon-192.png', tag: 'steps', lang: 'nl' }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil((async () => {
    const [open] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (!open) return self.clients.openWindow('/#avond');
    open.postMessage('avond');
    return open.focus();
  })());
});
