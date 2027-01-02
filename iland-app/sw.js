// Legacy installations starting at the site root must not clear either app's storage.
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  if (event.request.mode !== 'navigate') return;
  const url = new URL(event.request.url);
  const root = new URL(self.registration.scope);
  if (url.pathname === root.pathname || url.pathname === root.pathname + 'index.html') {
    event.respondWith(Response.redirect(new URL('app/' + url.search, root).href, 302));
  }
});
