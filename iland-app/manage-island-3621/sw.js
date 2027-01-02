// Keep the two apps' caches separate. Price freshness is handled by the page.
const prefix = 'island-shell-' + self.registration.scope + '-';
const cacheName = prefix + 'v2';
const shell = ['./index.html', './manifest.json', './icon-192.png', './icon-512.png',
  '../vendor/vazirmatn.css', '../vendor/Vazirmatn.woff2', '../vendor/html2canvas.min.js', '../vendor/qrcode.min.js'];

self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(cacheName);
  await cache.addAll(shell.map(url => new Request(new URL(url, self.location), { cache: 'reload' })));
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
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const key = page ? './index.html' : req;
    const saved = await cache.match(key);
    if (!page && saved) return saved;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), page && saved ? 1800 : 6000);
    try {
      const response = await fetch(req, { signal: controller.signal });
      if (!response.ok) return saved || response;
      await cache.put(key, response.clone()).catch(() => {});
      return response;
    } catch {
      return saved || Response.error();
    } finally {
      clearTimeout(timer);
    }
  })());
});
