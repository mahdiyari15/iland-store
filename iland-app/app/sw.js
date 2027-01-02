// Keep the two apps' caches separate. Price freshness is handled by the page.
const prefix = 'island-shell-' + self.registration.scope + '-';
const cacheName = prefix + 'v2';
const shell = ['./index.html', './manifest.json', './icon-192.png', './icon-512.png',
  '../vendor/vazirmatn.css', '../vendor/Vazirmatn.woff2', '../vendor/html2canvas.min.js', '../vendor/qrcode.min.js'];

self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(cacheName);
  // A missing icon or font must not prevent the page itself from being installed.
  const store = url => cache.add(new Request(new URL(url, self.location), {
    cache: 'reload', redirect: 'error'
  }));
  await store('./index.html');
  await Promise.all(shell.slice(1).map(url => store(url).catch(() => {})));
  await self.skipWaiting();
})()));

self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) {
    if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key);
  }
  await self.clients.claim();
})()));

self.addEventListener('fetch', event => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  const page = req.mode === 'navigate' && [self.registration.scope, new URL('./index.html', self.location).href].includes(url.origin + url.pathname);
  if (!page && !/\.(png|webp|jpg|woff2|js|css)$/.test(url.pathname) && !url.pathname.endsWith('/manifest.json')) return;
  const key = page ? './index.html' : req;
  const cached = caches.open(cacheName).then(cache => cache.match(key)).catch(() => null);
  const refresh = async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(req, { signal: controller.signal });
      if (response.ok && !response.redirected && (!page || response.headers.get('content-type')?.includes('text/html'))) {
        const copy = response.clone();
        await caches.open(cacheName).then(cache => cache.put(key, copy)).catch(() => {});
      }
      return response;
    } finally {
      clearTimeout(timer);
    }
  };

  // Launch from the saved page immediately, even when the network is hanging.
  // Explicit version links can request a new page without waiting for a second visit.
  if (page && !url.searchParams.has('v')) {
    const update = refresh();
    event.waitUntil(update.then(() => {}, () => {}));
    event.respondWith(cached.then(saved => saved || update));
  } else {
    event.respondWith(cached.then(async saved => {
      if (saved && !page) return saved;
      try {
        const response = await refresh();
        return response.ok ? response : saved || response;
      } catch {
        return saved || Response.error();
      }
    }));
  }
});
