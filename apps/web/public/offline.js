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

// Give the installed app a useful launch screen without a connection.
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url)
  if (event.request.mode !== 'navigate' || url.origin !== self.location.origin || url.pathname !== '/') return
  event.respondWith(fetch(event.request).catch(async () => {
    const cache = await caches.open('frc-reading-v1')
    const links = (await cache.keys()).reverse().map(r => new URL(r.url).pathname)
      .filter(path => /^\/cards\/[a-z0-9-]+\/$/.test(path))
      .map(path => `<li><a href="${path}">${path.split('/')[2].replaceAll('-', ' ')}</a></li>`)
    return new Response(`<!doctype html><meta name="viewport" content="width=device-width"><title>Offline cards</title>
      <style>body{background:#101010;color:white;font:18px/1.7 system-ui;padding:1rem}a{color:#ffce72}</style>
      <h1>Offline cards</h1><a href="/">Try again online</a>
      ${links.length ? '<ul>'+links.join('')+'</ul>' : '<p>Open a card online to save it for later.</p>'}`,
      {headers:{'Content-Type':'text/html; charset=utf-8'}})
  }))
})
