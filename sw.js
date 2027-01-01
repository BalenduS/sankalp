const VERSION = 'sankalp-v45';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-180.png', './apple-touch-icon.png', './icons/logo.svg', './vendor/supabase.min.js', './vendor/astronomy.min.js', './panchang.js', './jaap.css', './theme.css', './look.css', './sync-core.js', './day-core.js', './jaap-core.js', './jaap.js', './songs.js', './sing.js', './sing.css', './pages.js', './pages.css', './scenes.js', './scenes.css'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname.endsWith('supabase.co')) return; // live data: never cache
  if (/(^|\.)(youtube(-nocookie)?\.com|ytimg\.com|googlevideo\.com)$/.test(url.hostname)) return; // the sing-along player

  // App page: network first so updates arrive, cache fallback offline.
  if (req.mode === 'navigate' || (url.origin === location.origin && url.pathname.endsWith('/index.html'))) {
    e.respondWith(
      fetch(req, { cache: 'no-cache' }).then((r) => { const copy = r.clone(); caches.open(VERSION).then((c) => c.put('./index.html', copy)); return r; })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }
  // Everything else (icons, fonts, libraries): cache first, fill on the way.
  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((r) => {
      if (r.ok || r.type === 'opaque') { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
      return r;
    }))
  );
});

self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { title: 'Sankalp', body: e.data && e.data.text() }; }
  e.waitUntil((async () => {
    const opts = {
      body: d.body || '',
      tag: d.tag || 'sankalp',
      renotify: !d.silent,
      silent: !!d.silent,
      icon: 'icons/icon-192.png',
      badge: 'icons/icon-96.png',
      data: { url: d.url || './', snooze: d.snooze || null },
    };
    // action buttons (Begin / Snooze) are shown where the platform supports them — Android, not iPhone
    if (Array.isArray(d.actions) && d.actions.length && 'actions' in Notification.prototype) opts.actions = d.actions;
    await self.registration.showNotification(d.title || 'Sankalp', opts);
    const cs = await self.clients.matchAll({ type: 'window' });
    cs.forEach((c) => c.postMessage({ type: 'refresh' }));
  })());
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const data = e.notification.data || {};
  if (e.action === 'snooze' && data.snooze) {
    e.waitUntil(fetch(data.snooze.fn, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'snooze', log_id: data.snooze.log_id, token: data.snooze.token }) }).catch(() => {}));
    return;
  }
  const target = new URL(data.url || './', self.registration.scope).href;
  e.waitUntil((async () => {
    const cs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of cs) { if (c.url.startsWith(self.registration.scope)) { c.postMessage({ type: 'refresh' }); c.postMessage({ type: 'jaap-open', url: target }); return c.focus(); } }
    return self.clients.openWindow(target);
  })());
});
