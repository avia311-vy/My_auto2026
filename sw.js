const CACHE = 'my-auto-exavto02';
const ASSETS = [
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    for (const url of ASSETS) {
      try {
        const res = await fetch(url, { cache: 'reload' });
        if (res.ok && !res.redirected) {
          await cache.put(url, res.clone());
        } else if (res.ok && res.redirected) {
          const body = await res.blob();
          await cache.put(url, new Response(body, {
            status: 200,
            statusText: 'OK',
            headers: res.headers
          }));
        }
      } catch (e) {}
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

function stripRedirect(res) {
  if (!res || !res.redirected) return res;
  return res.blob().then((body) => new Response(body, {
    status: res.status,
    statusText: res.statusText,
    headers: res.headers
  }));
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  event.respondWith((async () => {
    try {
      const net = await fetch(req);
      const clean = await stripRedirect(net);
      if (clean && clean.ok) {
        try {
          const cache = await caches.open(CACHE);
          const key = req.mode === 'navigate' ? './index.html' : req;
          await cache.put(key, clean.clone());
        } catch (e) {}
      }
      return clean;
    } catch (e) {
      const cached = await caches.match(req) ||
        (req.mode === 'navigate' ? await caches.match('./index.html') : null);
      if (cached) {
        if (cached.redirected) return stripRedirect(cached);
        return cached;
      }
      throw e;
    }
  })());
});
