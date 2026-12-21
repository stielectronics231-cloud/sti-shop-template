const CACHE = 'sti-shop-v5'; /* v5 2026-12-21: NETWORK-FIRST — never show an old version; old caches auto-deleted on activate */
const ASSETS = ['./', './index.html', './admin.html', './manifest.json',
  './brand/sti-logo.png', './brand/sti-icon-192.png', './brand/sti-icon-512.png',
  './brand/favicon.png', './brand/sutr-robot-128.jpg', './brand/sutr-robot.jpg'];
const SW_VERSION = '5';
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  // Auto-delete EVERY old cache file (any cache whose name is not the current one).
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', (e) => {
  // The page can ask the worker to delete all caches right now.
  if (e.data && e.data.type === 'CLEAR_ALL_CACHES') {
    e.waitUntil(caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k)))));
  }
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  // Never cache Sheets Web App calls — always go to the network for live data.
  // FIX 2026-12-17: bypass also covers the redirect host, any /macros/ URL and
  // any ?action= Sheets call, and the early return means no respondWith() and
  // therefore no caches.put() can ever store a Sheets response.
  if (url.hostname.indexOf('script.google') >= 0 || url.hostname.indexOf('googleusercontent.com') >= 0
     || url.pathname.indexOf('/macros/') >= 0 || url.search.indexOf('action=') >= 0) return;
  // Only handle our own shop files; everything else goes straight to the network.
  if (url.origin !== self.location.origin) return;
  e.respondWith((async () => {
    // NETWORK-FIRST: the fresh file is fetched first. The ?v=5 query busts the
    // hosting CDN's edge cache, and cache:'reload' busts the browser HTTP cache,
    // so an updated file can never hide behind an old cached copy. The cache now
    // only holds the last good copy as an OFFLINE fallback — it is never served
    // while the network works.
    const busted = new URL(url);
    busted.searchParams.set('v', SW_VERSION);
    try {
      const res = await fetch(busted.toString(), { cache: 'reload' });
      if (res && res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
        return res;
      }
      throw new Error('bad status ' + (res && res.status));
    } catch (err) {
      // Offline (or network failed): fall back to the last saved copy, else the shop page.
      const cached = await caches.match(e.request);
      return cached || caches.match('./index.html');
    }
  })());
});
