/**
 * The site-wide fix for pages that flash on arrival (Joe, 13 Dec).
 *
 * Every page is prerendered, so its HTML already says which pictures it
 * opens with. Before the router swaps one page for another it asks for that
 * HTML, loads the first pictures it names, and only then lets the new page
 * in, so the old page stays on screen until the new one can be drawn whole
 * instead of showing a frame of empty tiles, a blank card or a half-built
 * layout. The wait is capped, so a slow connection still moves on.
 *
 * Only a change of address waits. Filters, sorts and the card panel change
 * the query string alone and stay instant.
 */
const warmed = new Map<string, Promise<void>>()
const PICTURES = 6
const CAP_MS = 350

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

/* Loaded and decoded: a big photo that has arrived but not been decoded
   still paints as an empty box for a frame or two. */
function load(src: string): Promise<void> {
  const img = new Image()
  img.src = src
  return img.decode().catch(() => undefined)
}

export function warmPage(path: string): Promise<void> {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection
  if (connection?.saveData || connection?.effectiveType?.includes('2g')) return Promise.resolve()
  const key = path.endsWith('/') ? path : `${path}/`
  let job = warmed.get(key)
  if (job) return job
  job = fetch(key, { headers: { Accept: 'text/html' } })
    .then((r) => (r.ok ? r.text() : ''))
    .then((html) => Promise.all(picturesIn(html).map(load)))
    .then(() => undefined)
    .catch(() => { warmed.delete(key) })
  warmed.set(key, job)
  return job
}

/** Wait for the next page's pictures, but never longer than the cap. */
export function warmBeforeLeaving(path: string): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve()
  return Promise.race([warmPage(path), new Promise<void>((r) => setTimeout(r, CAP_MS))])
}
