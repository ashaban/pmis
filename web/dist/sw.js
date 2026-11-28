// Offline shell for the installed app. The UI (hashed /assets) is cached so the app opens
// fast and offline; /api is never cached, so figures always come live from the server.
const VERSION = 'pmis-v1'
const SHELL = ['/', '/favicon.svg', '/manifest.webmanifest', '/icon-192.png']

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()))
})

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return

  // Pages: network first so a new release shows up at once; the cached shell when offline.
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request)
      .then((res) => {
        const copy = res.clone()
        caches.open(VERSION).then((c) => c.put('/', copy))
        return res
      })
      .catch(() => caches.match('/')))
    return
  }

  // Hashed build files never change: cache first.
  if (url.pathname.startsWith('/assets/')) {
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
      const copy = res.clone()
      caches.open(VERSION).then((c) => c.put(e.request, copy))
      return res
    })))
  }
})
