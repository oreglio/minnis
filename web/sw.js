// The shell of the page stays available without a network. The data never goes through here.
// A chosen font is kept separately, once it has been used.
const C = 'folio-VERSION',
  FO = 'folio-polices',
  F = ['./', 'boot.js', 'app.js', 'web.css', 'app.webmanifest', 'icon.png'];
self.addEventListener('install', e =>
  e.waitUntil(
    caches
      .open(C)
      .then(c => c.addAll(F.map(f => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener('activate', e =>
  e.waitUntil(
    caches
      .keys()
      .then(l => Promise.all(l.filter(k => k != C && k != FO).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method != 'GET' || u.origin != location.origin || u.pathname.startsWith('/api/')) return;
  if (u.pathname.startsWith('/fonts/'))
    return e.respondWith(
      caches.open(FO).then(async c => {
        const r = await c.match(e.request);
        if (r) return r;
        const n = await fetch(e.request);
        if (n.ok) await c.put(e.request, n.clone());
        return n;
      }),
    );
  e.respondWith(
    caches
      .open(C)
      .then(c => c.match(e.request, { ignoreSearch: true }))
      .then(r => r || fetch(e.request)),
  );
});
