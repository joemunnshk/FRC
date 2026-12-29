import {
  cards,
  cardsById,
  cardPairs,
  cardsInTab,
  compareChronologically,
  iconicScore,
  pokemonList,
  compareMostIconic,
  cardExists,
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
  sameSet: CardRef[]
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

// Require a named numbered issue. The sort key alone can collapse distinct
// expansions (for example, Pokémon sets with quoted titles) into one.
function issueKey(card: Card) {
  const name = card.setInfo.match(/^(.+?)\s+#(?:[A-Z]+[- ]?)?\d/i)?.[1]
  if (!name || /\b(?:issue|magazine|comic|volume)$/i.test(name)) return
  return card.year + ':' + name.trim().toLowerCase()
}

const byIssue = new Map<string, Card[]>()
const byPrinting = new Map<string,Card[]>()
for (const card of cards) {
  if (!card.categories.includes('rookies') && !card.categories.includes('pokemon')) continue
  const issue = issueKey(card)
  if (issue) {
    const members = byIssue.get(issue) ?? []
    members.push(card)
    byIssue.set(issue, members)
  }
  if (!card.categories.includes('rookies')) continue
  const key = card.year + ':' + card.setInfo
  const group = byPrinting.get(key) ?? []
  group.push(card)
  byPrinting.set(key,group)
}
const runs = new Map<string, { list: Card[]; index: Map<string, number> }>()
function runFor(key: string, build: () => Card[]) {
  let run = runs.get(key)
  if (!run) {
    const list = build()
    const index = new Map<string, number>()
    list.forEach((c, i) => { if (!index.has(c.id)) index.set(c.id, i) })
    run = { list, index }
    runs.set(key, run)
  }
  return run
}

function listPlaces(card: Card): Partial<Record<Tab, ListPlace>> {
  const out: Partial<Record<Tab, ListPlace>> = {}
  for (const tab of TABS) {
    const { list, index } = runFor(`list:${tab}`, () => {
      const rows = cardsInTab(tab)
      if (tab === 'rookies') return rows.toSorted((a, b) => compareMostIconic(a, b, tab))
      return tab === 'pokemon' ? rows : [...rows].sort((a, b) => compareChronologically(a, b))
    })
    const i = index.get(card.id)
    if (i === undefined) continue
    out[tab] = {
      prev: i > 0 ? ref(list[i - 1]) : undefined,
      next: i < list.length - 1 ? ref(list[i + 1]) : undefined,
      position: i + 1,
      total: list.length,
    }
  }
  return out
}

export const ref = (c: Card): CardRef => ({ id: c.id, character: c.character, year: c.year, image: c.image ?? null })

const RELATED = 6

export function cardContext(card: Card): CardContext {
  const tab = card.categories.includes('rookies') ? 'rookies' : card.categories[0]
  const { list: run, index } = runFor('category:' + tab, () =>
    cards.filter(c => c.categories.includes(tab)).sort((a, b) => compareChronologically(a, b)))
  const i = index.get(card.id) ?? -1

  const pairs = cardPairs(card).map((p) => ({ label: p.label, card: { id: p.card.id, setInfo: p.card.setInfo } }))
  const paired = new Set(pairs.map((p) => p.card.id))

  // The characters on the same printed card: same set line, same year.
  const sameCard = (byPrinting.get(card.year + ':' + card.setInfo) ?? []).filter(
    (c) =>
      c.id !== card.id &&
      c.categories.includes('rookies') &&
      c.year === card.year &&
      c.setInfo === card.setInfo &&
      c.character !== card.character,
  )

  // Keep each suggestion in one row. Prefer the exact franchise within its universe.
  const universe = getUniverse(card.franchise)
  const skip = new Set([card.id, ...paired, ...sameCard.map((c) => c.id)])
  const issue = issueKey(card)
  const sameSet = (issue ? byIssue.get(issue) ?? [] : [])
    .filter(c => !skip.has(c.id) && c.character !== card.character)
    .sort(compareChronologically)
    .slice(0, RELATED)
  for (const member of sameSet) skip.add(member.id)

  const related = runFor('related:' + universe, () => cards
    .filter(c => c.categories.includes('rookies') && cardExists(c) && getUniverse(c.franchise) === universe)
    .sort((a, b) => Number(!a.image) - Number(!b.image) || iconicScore(b) - iconicScore(a) || compareChronologically(a, b))
  ).list.filter(c => !skip.has(c.id) && c.character !== card.character)
    .sort((a, b) => Number(b.franchise === card.franchise) - Number(a.franchise === card.franchise))
    .slice(0, RELATED)

  const page = franchisePages.find((f) => f.name === universe)
  const dex = card.image ? undefined : pokemonList.find((p) => p.id === card.id && p.dex)?.dex

  return {
    prev: i > 0 ? ref(run[i - 1]) : undefined,
    next: i >= 0 && i < run.length - 1 ? ref(run[i + 1]) : undefined,
    position: i + 1,
    total: run.length,
    pairs,
    sameCard: sameCard.map(ref),
    sameSet: sameSet.map(ref),
    related: related.map(ref),
    franchise: page ? { name: page.name, slug: franchiseSlug(page.name), count: page.cards.length } : undefined,
    dex,
    lists: listPlaces(card),
  }
}

/** One card's list fields and context, as its card-data file carries them. */
export function cardPagePayload(id: string): { card: Card; context: CardContext } | null {
  const card = cardsById.get(id)
  return card ? { card, context: cardContext(card) } : null
}
