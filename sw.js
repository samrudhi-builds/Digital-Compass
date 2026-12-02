// Cache only this project. Other GitHub Pages sites can share the same origin.
const scope = self.registration.scope;
const prefix = 'digital-compass|' + scope + '|';
const cacheName = prefix + 'v1';
const shell = new URL('index.html', scope).href;
const assets = ['manifest.webmanifest', 'icons/compass-180.png', 'icons/compass-192.png', 'icons/compass-512.png']
  .map(path => new URL(path, scope).href);

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll([shell, ...assets])));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  url.search = '';
  if (request.mode === 'navigate' && (url.href === scope || url.href === shell)) {
    event.respondWith((async () => {
      const cache = await caches.open(cacheName);
      try {
        const response = await fetch(request);
        if (response.ok && response.type === 'basic') await cache.put(shell, response.clone());
        return response;
      } catch {
        return (await cache.match(shell)) || Response.error();
      }
    })());
  } else if (assets.includes(url.href)) {
    event.respondWith(caches.open(cacheName).then(async cache => (await cache.match(url.href)) || fetch(request)));
  }
});
