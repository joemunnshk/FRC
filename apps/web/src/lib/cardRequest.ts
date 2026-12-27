/** A missing bundle is a deployment or network problem, even for HTTP 404.
 * Only a valid bundle can tell us that an individual ID is absent. */
export class MissingEntry extends Error {}

export async function requestCard(url: string, id: string, bundled: boolean) {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(url, {
        cache: attempt ? 'reload' : 'default',
        signal: AbortSignal.timeout(12000),
      })
      if (!res.ok) throw new Error(`Card data: HTTP ${res.status}`)
      const body = await res.json()
      if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('Invalid card data')
      if (bundled && !Object.hasOwn(body, id)) throw new MissingEntry(id)
      const entry = bundled ? body[id] : body
      if (typeof entry?.description !== 'string' || (bundled && (entry.card?.id !== id || !entry.context)))
        throw new Error(`Invalid card entry: ${id}`)
      return entry
    } catch (error) {
      if (attempt || error instanceof MissingEntry) throw error
      await new Promise(resolve => setTimeout(resolve, 300))
    }
  }
}
