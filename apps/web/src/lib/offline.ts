import type { FullCard } from './cardDetails'

// A read-only copy, without live controls, personal data or stale valuations.
export async function saveOffline(card: FullCard) {
  const cache = await caches.open('frc-reading-v1')
  const doc = document.implementation.createHTMLDocument(card.character)
  doc.head.innerHTML = '<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{background:#101010;color:#eee;max-width:40rem;margin:auto;padding:2rem;font:18px/1.55 system-ui}small{color:#ffce72}p{white-space:pre-line}</style>'
  const add = (tag: string, value: string) => {
    const el = doc.createElement(tag)
    el.textContent = value
    doc.body.append(el)
  }
  add('small', 'Offline copy · Reload online for photos and current prices')
  add('h1', card.character)
  add('h2', card.franchise + ' · ' + card.year)
  add('p', card.setInfo)
  add('p', card.description)
  for (const fact of card.funFacts ?? []) add('p', fact)
  const path = '/cards/' + card.id + '/'
  await cache.delete(path)
  await cache.put(path, new Response('<!doctype html>' + doc.documentElement.outerHTML, {
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'" },
  }))
  const keys = await cache.keys()
  await Promise.all(keys.slice(0, Math.max(0, keys.length - 50)).map(key => cache.delete(key)))
}
