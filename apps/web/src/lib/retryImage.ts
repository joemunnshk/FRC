import type { SyntheticEvent } from 'react'

/**
 * A card photograph that fails to load tries again, three times, before giving up.
 *
 * A request dropped on a flaky connection, or caught mid-deploy, otherwise
 * leaves a broken image in the grid until the reader reloads the page; Sonic
 * did exactly that while every file was in place. The retry asks for the
 * same file with a query string, so the browser does not reuse the failed
 * response.
 */
/** Waits before each retry: a blip, a short outage, a redeploy. */
const DELAYS = [1000, 3000, 8000]

export function retryImage(e: SyntheticEvent<HTMLImageElement>) {
  const img = e.currentTarget
  if (img.srcset && img.currentSrc.includes('/mobile/')) {
    img.removeAttribute('srcset')
    return
  }
  const base = img.src.split('?')[0]
  // The card page's gallery swaps one element between photographs, so the
  // count belongs to the file, not to the element.
  if (img.dataset.retryFor !== base) {
    img.dataset.retryFor = base
    img.dataset.tries = '0'
  }
  const tries = Number(img.dataset.tries)
  if (tries >= DELAYS.length) return
  img.dataset.tries = String(tries + 1)
  window.setTimeout(() => {
    img.src = `${base}?retry=${tries + 1}`
  }, DELAYS[tries])
}
