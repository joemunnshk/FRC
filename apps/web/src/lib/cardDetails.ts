import hashes from '../data/bundle-hashes.json'
import { MissingEntry, requestCard } from './cardRequest'
import { cardBundle } from './cardBundle'
import type { Card, ExampleCert, GradedPrice, Source } from './cardBasics'
import type { CardContext } from './cardContext'

/**
 * Everything about a card that only its own page shows.
 *
 * Kept out of cards.json on purpose. These six fields are 85% of the
 * collection by weight — 521KB against 218KB — and the gallery reads none of
 * them, so bundling them together meant every visitor downloaded all 328
 * descriptions, fun facts and source lists before the first tile could be
 * drawn. Importing this module is what pulls them in, and only the card page
 * and the method page do.
 */
export interface CardDetail {
  description: string
  /** The one surprising line, from src/data/hooks.json. Famous cards only. */
  hook?: string
  funFacts: string[]
  /** The full prose valuation, shown on the card's own page. */
  estimatedValue: string
  /**
   * Sold prices for certified copies, cheapest grade first. Empty until the
   * card has been through a comps pass — most entries have none, which is why
   * this is a block on the card's own page and not a column in the grid.
   */
  gradedPrices: GradedPrice[]
  /**
   * The slab actually pictured on this card's page, read off its label. Null
   * when the photograph is of a raw card.
   */
  exampleCert: ExampleCert | null
  /** References for this entry's claims. */
  sources: Source[]
  /** Whose photograph or research the entry uses. `permission` is set only
      where the owner has given it (Satoshi Finds, mariomenko.com,
      batmanmenko.com, The World of Playing Cards). */
  credit?: { what: string; name: string; url: string; permission?: boolean }
}

/** A card with its detail folded back in, as a card's own page wants it. */
export type FullCard = Card & CardDetail

/*
 * One card's detail, fetched on its own.
 *
 * This used to be a static import of the whole of card-details.json, and
 * whichever page imported it downloaded every card's prose to draw one:
 * about 150KB compressed, most of a card page's weight on a phone. Each card
 * now has its own file, public/card-data/<id>.json, written at build time by
 * scripts/split-details.mjs.
 *
 * At build time, rendering pages under Node, there is no server to fetch
 * from, so the server build reads the full file instead. import.meta.env.SSR
 * is a constant, so that branch and the import inside it are dropped from
 * the browser's bundle entirely.
 */
const cache = new Map<string, CardDetail>()
/** What a built card-data file carries beyond the prose (see prerender.mjs). */
interface CardPageExtra {
  card: Card
  context: CardContext
}
const pages = new Map<string, CardPageExtra>()
const pending = new Map<string, Promise<CardDetail>>()

export function cachedDetail(id: string): CardDetail | undefined {
  return cache.get(id)
}

export function loadDetail(id: string): Promise<CardDetail> {
  const hit = cache.get(id)
  if (hit) return Promise.resolve(hit)
  const inFlight = pending.get(id)
  if (inFlight) return inFlight
  const request = (async () => {
    let detail: CardDetail
    if (import.meta.env.SSR) {
      const all = (await import('../data/card-details.json')).default as unknown as Record<
        string,
        CardDetail
      >
      const hooks = (await import('../data/hooks.json')).default as Record<string, string>
      detail = hooks[id] ? { ...all[id], hook: hooks[id] } : all[id]
    } else {
      // Built sites pack the files into bundles (see cardBundle.ts).
      const n = cardBundle(id)
      const name = import.meta.env.PROD ? `${n}.json?v=${hashes[n]}` : `${id}.json`
      const found = await requestCard(`${import.meta.env.BASE_URL}card-data/${name}`, id, import.meta.env.PROD) as CardDetail & Partial<CardPageExtra>
      const { card: listCard, context, ...rest } = found
      detail = rest as CardDetail
      if (listCard && context) pages.set(id, { card: listCard, context })
    }
    cache.set(id, detail)
    pending.delete(id)
    return detail
  })()
  request.catch(() => pending.delete(id))
  pending.set(id, request)
  return request
}

export async function loadFullCard(card: Card): Promise<FullCard> {
  const detail = await loadDetail(card.id)
  return { ...card, ...pages.get(card.id)?.card, ...detail }
}

/**
 * Everything a card's own page needs, without the collection.
 *
 * The built card-data/<id>.json carries the card's list fields and its
 * context (neighbours, pairs, related cards) beside the prose, so the page
 * fetches one small file. In development, where nothing has been built, the
 * context is worked out from the collection instead. Null for an id that is
 * not a card.
 */
export async function loadCardPage(id: string): Promise<{ card: FullCard; context: CardContext } | null> {
  if (!/^[a-z0-9-]+$/.test(id)) return null
  if (!import.meta.env.SSR && import.meta.env.PROD) {
    try {
      const detail = await loadDetail(id)
      const page = pages.get(id)
      if (page) return { card: { ...page.card, ...detail }, context: page.context }
    } catch (error) {
      if (!(error instanceof MissingEntry)) throw error
      // A stale bundle can omit a real card. Check the index only on a miss.
      const { cards } = await import('./cards')
      if (cards.some(card => card.id === id)) throw error
      return null
    }
  }
  const { cardPagePayload } = await import('./cardContext')
  const payload = cardPagePayload(id)
  if (!payload) return null
  return { card: { ...payload.card, ...(await loadDetail(id)) }, context: payload.context }
}
