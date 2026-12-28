/** A missing bundle is a deployment or network problem, even for HTTP 404.
 * Only a valid bundle can tell us that an individual ID is absent. */
export class MissingEntry extends Error {}

export async function requestCard(url: string, id: string, bundled: boolean) {
  for (let attempt = 0; ; attempt++) {
    try {
      const key = bundled && url.includes('?v=') ? url : ''
      let pending = key && bundles.get(key)
      if (!pending) {
        pending = readBundle(url, !!attempt)
        if (key) {
          bundles.set(key, pending)
          if (bundles.size > 12) bundles.delete(bundles.keys().next().value!)
        }
      }
      const body = await pending
      if (bundled && !Object.hasOwn(body, id)) throw new MissingEntry(id)
      const entry = bundled ? body[id] : body
      if (typeof entry?.description !== 'string' || (bundled && (entry.card?.id !== id || !entry.context)))
        throw new Error(`Invalid card entry: ${id}`)
      return entry
    } catch (error) {
      if (!(error instanceof MissingEntry)) bundles.delete(url)
      if (attempt || error instanceof MissingEntry) throw error
      await new Promise(resolve => setTimeout(resolve, 300))
    }
  }
}

// A versioned URL identifies one immutable bundle shared by several cards.
const bundles = new Map<string, ReturnType<typeof readBundle>>()
async function readBundle(url: string, retry: boolean) {
  const res = await fetch(url, {
    cache: retry ? 'reload' : 'default',
    signal: AbortSignal.timeout(12000),
  })
  if (!res.ok) throw new Error(`Card data: HTTP ${res.status}`)
  const body = await res.json()
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('Invalid card data')
  return body
}
