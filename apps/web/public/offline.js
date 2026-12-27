// Only handle card navigations. Online always wins, including 404s.
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))
self.addEventListener('fetch', event => {
  const request = event.request
  const url = new URL(request.url)
  if (request.mode !== 'navigate' || request.method !== 'GET' || url.origin !== self.location.origin ||
      !/^\/cards\/[a-z0-9-]+\/$/.test(url.pathname)) return
  event.respondWith(fetch(request).catch(async error => {
    const cache = await caches.open('frc-reading-v1')
    const saved = await cache.match(url.pathname)
    if (saved) return saved
    throw error
  }))
})
