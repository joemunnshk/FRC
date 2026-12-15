import raw from '../data/hall-of-fame.json'
import { cards } from './cards'

/**
 * Hall of Fame membership.
 *
 * Card Research writes the set in apps/web/src/data/hall-of-fame.json:
 *
 *   { "ids": ["example-card-id"] }
 *
 * `ids` is the whole set. Put the most iconic card first. Each id is a
 * card id from cards.json. The filter shows the first 100 ids that match
 * a card. An id that is not a card is skipped, and so is a repeat. The
 * gallery still uses the Sort control for order.
 *
 * An empty `ids` array, or a file that is not this shape, leaves the set
 * empty. The button stays on the toolbar. Turning it on shows that no
 * cards are in the Hall of Fame yet.
 *
 * Do not mark cards in cards.json. This file is the list.
 */

/** The most cards the Hall of Fame holds. */
export const HALL_OF_FAME_LIMIT = 100

type HallFile = {
  ids?: unknown
}

function readHallOfFameIds(knownIds: ReadonlySet<string>): string[] {
  const ids = (raw as HallFile).ids
  if (!Array.isArray(ids)) return []
  const seen = new Set<string>()
  const out: string[] = []
  for (const id of ids) {
    if (typeof id !== 'string' || id === '' || !knownIds.has(id) || seen.has(id)) continue
    seen.add(id)
    out.push(id)
    if (out.length >= HALL_OF_FAME_LIMIT) break
  }
  return out
}

const knownCardIds = new Set(cards.map((card) => card.id))

/** Card ids in the Hall of Fame, most iconic first, at most 100. */
export const hallOfFameIds: readonly string[] = readHallOfFameIds(knownCardIds)

/** The same ids, for the gallery filter. */
export const hallOfFameSet: ReadonlySet<string> = new Set(hallOfFameIds)
