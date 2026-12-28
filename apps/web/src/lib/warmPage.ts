const PICTURES = 6
export function picturesIn(html: string): string[] {
  const main = html.indexOf('<main')
  const grid = html.indexOf('class="card-grid')
  const body = html.slice(grid >= 0 ? grid : Math.max(main, 0))
  // Pictures the page asks for ahead (the featured card), then the ones in it.
  const ahead = grid >= 0 ? [] : [...html.matchAll(/<link rel="preload" as="image" href="([^"]+)"/g)].map((m) => m[1])
  return [...ahead, ...[...body.matchAll(/<img[^>]*?\ssrc="([^"]+)"/g)].map((m) => m[1])]
    .map((src) => src.replace(/&amp;/g, '&'))
    .filter((src, i, all) => all.indexOf(src) === i)
    .filter(src => grid < 0 || src.includes('/cards/thumbs/') || src.includes('/cards/pokemon/'))
    .filter(src => /^\/(?!\/)|^https:\/\/(images\.fictionalrookiecards\.com|frc-card-images\.pages\.dev)\/cards\//.test(src) && !src.endsWith('.svg'))
    .slice(0, PICTURES)
}


const started = new Set<string>()
let manifest: Promise<Record<string, string[]>> | undefined

// Start on intent. Never wait for a second document or delay the router.
export function warmLink(event: Event) {
  const link = event.target instanceof Element && event.target.closest('a')
  if (!link || link.origin !== location.origin || link.search || link.pathname === location.pathname) return
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection
  if (connection?.saveData || connection?.effectiveType?.includes('2g')) return
  const card = link.pathname.match(/^\/cards\/([a-z0-9-]+)\/$/)
  if (card) {
    // Avoid fetching an entire row as the pointer moves across it.
    if (event.type === 'pointerenter' && (event.target !== link || (event as PointerEvent).pointerType !== 'mouse')) return
    const start = () => void import('./cardDetails').then(m => m.loadDetail(card[1])).catch(() => {})
    if (event.type === 'pointerenter') {
      const timer = setTimeout(start, 180)
      link.addEventListener('pointerleave', () => clearTimeout(timer), { once:true })
    } else start()
    return
  }
  if (!/^\/(?:rookies\/|franchise\/|universe\/|tcg\/|pokemon\/)?$/.test(link.pathname)) return
  manifest ??= fetch('/first-images.json').then(r => r.json())
  void manifest.then(paths => {
    for (const src of paths[link.pathname] ?? []) {
      if (started.has(src)) continue
      started.add(src)
      const img = new Image()
      img.src = src
      void img.decode().catch(() => started.delete(src))
    }
  }).catch(() => { manifest = undefined })
}
