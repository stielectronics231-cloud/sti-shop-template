const CACHE = 'sti-shop-v4'; /* v4 2026-12-21: new shop files (bulk qty, realtime refresh, image sync) — old cache dropped */
const ASSETS = ['./', './index.html', './admin.html', './manifest.json',
  './brand/sti-logo.png', './brand/sti-icon-192.png', './brand/sti-icon-512.png',
  './brand/favicon.png', './brand/sutr-robot-128.jpg', './brand/sutr-robot.jpg'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if(e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  // Never cache Sheets Web App calls — always go to the network for live data.
  // FIX 2026-12-17: bypass also covers the redirect host, any /macros/ URL and
  // any ?action= Sheets call, and the early return means no respondWith() and
  // therefore no caches.put() can ever store a Sheets response.
  if(url.hostname.indexOf('script.google') >= 0 || url.hostname.indexOf('googleusercontent.com') >= 0
     || url.pathname.indexOf('/macros/') >= 0 || url.search.indexOf('action=') >= 0) return;
  e.respondWith(
    caches.match(e.request).then((cached) => {
      const net = fetch(e.request).then((res) => {
        if(res && res.ok){ const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
        return res;
      }).catch(() => cached || caches.match('./index.html'));
      return cached || net;
    })
  );
});
