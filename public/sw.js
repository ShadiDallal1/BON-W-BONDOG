const version = 'bondog-offline-2';
const assets = ['/offline.html','/brand-profile.jpg'];
self.addEventListener('install',event => {
  event.waitUntil(caches.open(version).then(cache => cache.addAll(assets)));
});
self.addEventListener('activate',event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('bondog-offline-') && key !== version)
    .map(key => caches.delete(key)))));
});
self.addEventListener('fetch',event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  const menu = event.request.mode === 'navigate' && url.pathname === '/menu' && !url.search;
  const catalog = url.pathname === '/api/catalog' && !url.search;
  const bundle = /^\/assets\/index-[\w-]+\.(?:css|js)$/.test(url.pathname) && !url.search;
  if (menu || catalog || bundle) {
    event.respondWith((async () => {
      const cache = await caches.open(version);
      try {
        const response = await fetch(event.request);
        const expected = menu ? 'text/html' : catalog ? 'application/json' : url.pathname.endsWith('.css') ? 'text/css' : 'javascript';
        if (response.ok && !response.redirected && response.headers.get('content-type')?.includes(expected)) {
          await cache.put(event.request,response.clone()).catch(() => {});
        }
        return response;
      } catch {
        return (await cache.match(event.request)) ?? (menu ? await cache.match('/offline.html') : null) ?? Response.error();
      }
    })());
  } else if (event.request.mode === 'navigate' && !url.pathname.startsWith('/api/')) {
    event.respondWith(fetch(event.request).catch(async () => {
      const cache = await caches.open(version);
      return (await cache.match('/offline.html')) ?? Response.error();
    }));
  } else if (assets.includes(url.pathname)) {
    event.respondWith(caches.open(version).then(async cache =>
      (await cache.match(url.pathname)) ?? fetch(event.request)));
  }
});
self.addEventListener('push',event => {
  if (!event.data) return;
  const {body,tag} = event.data.json();
  event.waitUntil(self.registration.showNotification('بن و بندق',{body,tag,icon:'/app-icon-192.png'}));
});
self.addEventListener('notificationclick',event => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow('/membership'));
});
