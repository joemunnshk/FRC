import {
  cards,
  cardPairs,
  cardsInTab,
  compareChronologically,
  pokemonList,
  withPictures,
  type Card,
  type DexEntry,
  type Tab,
} from './cards'
import { getUniverse } from './universes'
import { franchiseSlug, franchisePages } from './franchises'

/**
 * Everything a card's entry shows about *other* cards: the previous and next
 * card in its list, its sticker or oddball pair, and a row of related cards.
 *
 * Worked out here, from the whole collection, so the entry itself does not
 * need the collection. The gallery's overlay calls this directly (the gallery
 * has the data anyway); a card's own page gets the same object from its
 * card-data/<id>.json file, written at build time by prerender.mjs, and so
 * never downloads the 1.5MB list to draw one card.
 */
export interface CardRef {
  id: string
  character: string
  year: number
  /** The thumbnail file name, or null for an entry with no photograph. */
  image: string | null
}

export interface CardContext {
  prev?: CardRef
  next?: CardRef
  position: number
  total: number
  pairs: { label: string; card: { id: string; setInfo: string } }[]
  /** Other characters printed on this very card, as in Mario, Donkey Kong and Pauline. */
  sameCard: CardRef[]
  /** A few more first cards from the same franchise. */
  related: CardRef[]
  /** The franchise page those come from, when it has one. */
  franchise?: { name: string; slug: string; count: number }
  /** A Pokémon with no photograph shows its official artwork instead. */
  dex?: DexEntry
  /** Previous and next in each list this card is in, in that list's own
   *  default order, so a card page follows the list it was opened from. */
  lists?: Partial<Record<Tab, ListPlace>>
}

export interface ListPlace {
  prev?: CardRef
  next?: CardRef
  position: number
  total: number
}

const TABS: Tab[] = ['rookies', 'universe', 'tcg', 'pokemon']

function listPlaces(card: Card): Partial<Record<Tab, ListPlace>> {
  const out: Partial<Record<Tab, ListPlace>> = {}
  for (const tab of TABS) {
    const all = cardsInTab(tab)
    // The default view leaves out cards without pictures, unless this is one.
    let run = card.image ? withPictures(all) : all
    if (tab !== 'pokemon') run = [...run].sort((a, b) => compareChronologically(a, b))
    const i = run.findIndex((c) => c.id === card.id)
    if (i < 0) continue
    out[tab] = {
      prev: i > 0 ? ref(run[i - 1]) : undefined,
      next: i < run.length - 1 ? ref(run[i + 1]) : undefined,
      position: i + 1,
      total: run.length,
    }
  }
  return out
}

export const ref = (c: Card): CardRef => ({ id: c.id, character: c.character, year: c.year, image: c.image ?? null })

const RELATED = 6

export function cardContext(card: Card): CardContext {
  const tab = card.categories.includes('rookies') ? 'rookies' : card.categories[0]
  const run = cards.filter((c) => c.categories.includes(tab)).sort((a, b) => compareChronologically(a, b))
  const i = run.findIndex((c) => c.id === card.id)

  const pairs = cardPairs(card).map((p) => ({ label: p.label, card: { id: p.card.id, setInfo: p.card.setInfo } }))
  const paired = new Set(pairs.map((p) => p.card.id))

  // The characters on the same printed card: same set line, same year.
  const sameCard = cards.filter(
    (c) =>
      c.id !== card.id &&
      c.categories.includes('rookies') &&
      c.year === card.year &&
      c.setInfo === card.setInfo &&
      c.character !== card.character,
  )

  // More first cards from the franchise, the nearest in time first, with a
  // photograph where there is one: a row of question marks sells nothing.
  const universe = getUniverse(card.franchise)
  const skip = new Set([card.id, ...paired, ...sameCard.map((c) => c.id)])
  const related = cards
    .filter((c) => c.categories.includes('rookies') && !skip.has(c.id) && getUniverse(c.franchise) === universe)
    .sort((a, b) => Number(!b.image) - Number(!a.image) || Math.abs(a.year - card.year) - Math.abs(b.year - card.year) || compareChronologically(a, b))
    .slice(0, RELATED)
    .sort((a, b) => compareChronologically(a, b))

  const page = franchisePages.find((f) => f.name === universe)
  const dex = card.image ? undefined : pokemonList.find((p) => p.id === card.id && p.dex)?.dex

  return {
    prev: i > 0 ? ref(run[i - 1]) : undefined,
    next: i >= 0 && i < run.length - 1 ? ref(run[i + 1]) : undefined,
    position: i + 1,
    total: run.length,
    pairs,
    sameCard: sameCard.map(ref),
    related: related.map(ref),
    franchise: page ? { name: page.name, slug: franchiseSlug(page.name), count: page.cards.length } : undefined,
    dex,
    lists: listPlaces(card),
  }
}

/** One card's list fields and context, as its card-data file carries them. */
export function cardPagePayload(id: string): { card: Card; context: CardContext } | null {
  const card = cards.find((c) => c.id === id)
  return card ? { card, context: cardContext(card) } : null
}
