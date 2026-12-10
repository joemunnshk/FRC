import raw from '../data/cards.json'
import HEAD_IDS from '../data/heads.json'
import POKEDEX from '../data/pokedex.json'
import { getUniverse } from './universes'

/**
 * 'pokemon-tcg' holds a Pokémon's first Pokémon Card Game card when its first
 * card of any kind is something else (a Bandai Carddass, say). Those entries
 * appear only in the Pokémon list with "Pokémon TCG only" ticked.
 *
 * 'cards-only' holds a character's first card that is not a sticker, when the
 * first of any kind is one. Those appear only with "Hide stickers" ticked.
 *
 * 'ordinary-only' does the same for menko and telephone cards.
 */
export type Category = 'media' | 'tcg' | 'rookies' | 'pokemon' | 'pokemon-tcg' | 'cards-only' | 'ordinary-only'

/** A reference backing up the claims in a card's entry. */
export interface Source {
  /** What the reader sees, e.g. "PSA CardFacts" — not a bare URL. */
  label: string
  url: string
}

/**
 * Not every card has a raw single's price. A few only ever trade sealed, as a
 * complete set, or at an asking price nobody has met — and the ones that were
 * never printed have no price at all. The grid says which, rather than passing
 * a graded figure off as a raw one.
 */
export type PriceBasis = 'raw' | 'mixed' | 'graded' | 'sealed' | 'set' | 'asking' | 'none'

/** The chip shown before the figure. 'raw' and 'none' get none. */
export const PRICE_BASIS_LABEL: Record<PriceBasis, string> = {
  raw: '',
  mixed: 'all grades',
  graded: 'graded',
  sealed: 'sealed',
  set: 'set',
  asking: 'asking',
  none: '',
}

/**
 * How many of this card PSA has graded, and at what grades.
 *
 * Read from PSA's own population report, which is the only published count of
 * how many copies of a card exist in certified holders. It is not how many
 * exist: most cards were never sent in, and a population of 48 for a 1998
 * title card says the card is rarely graded as much as it says it is rare.
 *
 * It also moves. Every figure carries the date it was read.
 */
export interface PsaPop {
  /** The card number as PSA's report lists it, which is how the row was found. */
  cardNo: string
  /** Every certified copy, all grades. */
  total: number
  /** Grade to count, highest first in the report. Grades with none are left out. */
  byGrade: Record<string, number>
  /** The day the report was read, ISO. These counts rise over time. */
  checked: string
  /** The report itself. */
  source: string
}

export interface GradedPrice {
  /** As the grading company writes it, e.g. "PSA 8" or "CGC NM 7". */
  grade: string
  /** A sold price, already formatted: "$2,375". */
  price: string
  /**
   * How many sold listings the figure is a median of. Shown to the reader,
   * because a rung resting on one sale deserves less weight than one resting
   * on five, and hiding that would make a thin ladder look authoritative.
   */
  sales?: number
}

/**
 * The graders actually represented in this collection. Most slabs are PSA, but
 * the photographs include CGC, SGC, BGS, MGC, MVP and GMA holders, and naming
 * the real one is more useful than pretending every slab is a PSA.
 */
export type Grader = 'PSA' | 'CGC' | 'SGC' | 'BGS' | 'MGC' | 'MVP' | 'GMA' | 'VGS'

export interface ExampleCert {
  grader: Grader
  grade: string
  /**
   * The number printed on the label. Optional: a photograph can show the grade
   * plainly while the cert line is too small to read, and inventing one would
   * publish a lookup that leads nowhere.
   */
  cert?: string
}

/**
 * Graders that publish a cert lookup keyed on the number printed on the label.
 * The smaller companies have no public lookup, so their certs are shown as
 * plain text rather than as a link that would go nowhere.
 */
export const CERT_LOOKUP: Partial<Record<Grader, (cert: string) => string>> = {
  PSA: (c) => `https://www.psacard.com/cert/${c}`,
  CGC: (c) => `https://www.cgccards.com/certlookup/${c}/`,
  SGC: (c) => `https://gosgc.com/cert/${c}`,
  BGS: (c) => `https://www.beckett.com/grading/card-lookup?certnum=${c}`,
}

/**
 * A card as the gallery and the checklist need it.
 *
 * Six fields live in card-details.json instead — description, funFacts,
 * estimatedValue, gradedPrices, exampleCert and sources. They are 85% of the
 * data by weight and nothing outside a card's own page reads them, and the
 * home page was downloading all of it to draw a grid of names and prices.
 * See lib/cardDetails.ts, which only the card and method routes import.
 */
export interface Card {
  id: string
  /** The entry is a sticker, so the "Hide stickers" box takes it off the lists. */
  sticker?: true
  /** On a sticker: the id of the character's first card that is not one. */
  cardInstead?: string
  /** Not a standard trading card (see Hidden), so "Hide oddballs" swaps it. */
  oddball?: true
  /** On one of those: the id of the character's first ordinary card, if it has one. */
  ordinaryInstead?: string
  franchise: string
  character: string
  year: number
  setInfo: string
  /**
   * The one-line price for the grid, always in US dollars: "$25 – $140",
   * "Under $1", "—". Derived from estimatedValue but authored, not parsed, so
   * no tile ever shows a truncated sentence or a foreign currency symbol.
   */
  rawPriceUsd: string
  /** What rawPriceUsd is a price for. Most are ungraded singles. */
  priceBasis: PriceBasis
  /**
   * The one price the list shows: the median of ungraded sold copies, in
   * whatever condition they sold in (lightly played counts; it is not a mint
   * price). rawPriceUsd stays as the spread behind it, shown when the card is
   * opened. Where the price notes give no median, it is the midpoint of the
   * spread (rawMedianFromRange), until the card is re-priced.
   */
  rawMedian?: string
  /** How many sold copies rawMedian rests on, where the notes say. */
  rawSales?: number
  rawMedianFromRange?: boolean
  /**
   * Filename in public/cards. Empty when this franchise never had a trading
   * card.
   *
   * This is always the FIRST picture shown, and it is always the best
   * photograph of the card itself — the graded slab where one exists. Keeping
   * it a separate field from the ones below is what makes that structural
   * rather than a convention someone has to remember: there is no array to
   * get the order of, and no card can accidentally lead with a photograph of
   * its own packaging.
   */
  image: string
  /**
   * Further photographs of the same object, in the order they should be
   * read, shown after `image`.
   *
   * Most entries have none and want none: one card, one picture. It is for
   * the few where the evidence is not all on the card — a promotional folder
   * that dates the set, a magazine page that proves how it was given away,
   * the thing still sealed in its bag. Those are the entries where a reader
   * has to take the database's word for it, and now does not have to.
   *
   * Each caption says what the picture SHOWS, not what it proves; the
   * argument belongs in the entry's prose.
   */
  extraImages?: { file: string; caption: string }[]
  /**
   * Where this character sits in the National Pokédex. Only Pokémon have one;
   * it drives the Generation, Region and Type filters on that list.
   */
  dex?: DexEntry
  /**
   * An entry that exists only so the Pokémon list is complete: a Pokémon
   * whose first card has not been identified yet. It has no page of its own,
   * no price and no photograph, is never counted as a card, and never
   * appears outside the Pokémon list.
   */
  virtual?: boolean
  /** Why no card exists. Empty when the franchise does have one. */
  noCardReason: string
  /** Position on Wikipedia's highest-grossing media franchises list, or null. */
  mediaRank: number | null
  /** Lifetime franchise revenue in US$ billions, or null for TCG-only entries. */
  revenueBillions: number | null
  /** Which tabs this card appears in. A card can belong to both. */
  categories: Category[]
  /**
   * What this entry is unsure about, in its own words: a card number that may
   * not be the lowest, a date that rests on one source, a claim that could not
   * be checked. Shown to the reader rather than kept in a tracker, because a
   * database of "firsts" that never admits doubt is asking to be believed on
   * faith. Empty when nothing is outstanding.
   */
  note: string
  /**
   * 'info' when the note explains a choice that has been settled (why this
   * number and not another, a card shared with someone else) rather than
   * asking something. Those were all labelled "Still unresolved", which told
   * a reader that a settled entry was in doubt. Absent means an open question.
   */
  noteKind?: 'info'
  /** A card worth knowing about that the rules leave out, with a link to read more. */
  mention?: { title: string; text: string; link: string; url: string }
  /** PSA's population figures, where they have been read for this card. */
  psaPop?: PsaPop
  /**
   * The day this card was released, ISO, where it is known and matters.
   *
   * Almost no set is dated finer than a year, and almost nothing needs it.
   * It is here for the cases where two cards from one year compete to be
   * their universe's first and only a date can separate them.
   */
  released?: string
}

export const cards = raw as Card[]

/**
 * The one figure a price sorts on.
 *
 * Prices here are written for a reader rather than for a machine: "$4 – $15",
 * "About $30", "Under $5", "Near $150,000". Ordering them needs a single
 * number each, so a range sorts on its midpoint — the only point in a range
 * that does not favour one end of it — and a lone figure sorts on itself.
 *
 * An entry with no figure at all ("—", "No public sales") returns null and
 * sorts last whichever way the list is pointing, rather than pretending to be
 * worth nothing. Note that the figures are not all the same kind of price:
 * priceBasis says whether one is a raw single, a graded copy, a sealed box or
 * an asking price, and the sort does not try to reconcile them.
 */
function priceFigure(card: Card): number | null {
  if (card.rawMedian) return Number(card.rawMedian.replace(/[^\d.]/g, ''))
  const figures = card.rawPriceUsd.match(/\$[\d,]+(?:\.\d+)?/g)
  if (!figures) return null
  const numbers = figures.map((f) => Number(f.slice(1).replace(/,/g, '')))
  return numbers.reduce((total, n) => total + n, 0) / numbers.length
}

/**
 * The number printed on the card, where the set prints one.
 *
 * Only used to order cards inside a single year. Set lines are written for a
 * reader, so the number appears in a dozen shapes — "#1 of 66", "No. 1",
 * "#010/252", "OP01-001". This reads the first plain "#n" or "No. n" and
 * gives up on anything else, which is the right answer: an unparsed number
 * sorts after the parsed ones rather than guessing.
 */
function printedNumber(setInfo: string): number | null {
  // A number after "Comic" is a magazine issue, not a card: the first Pokemon
  // card sits in CoroCoro Comic #223, and reading that as card 223 put
  // Charizard at No.006 ahead of it.
  const text = setInfo.replace(/\bComic\s*#\s*\d+/gi, '')
  const match =
    // #OP01-001, #G4-01 — a hash, a set code, then the card.
    text.match(/#\s*[A-Z]{1,4}\d*[-\s]?0*(\d{1,3})\b/) ??
    // GD01-001, OP01-001 — the same shape with no hash in front of it, and
    // without this Gundam and the Lord of the Rings TCG read as having no
    // number at all when both are on their set's card 1.
    //
    // The set code has to carry digits of its own. "DM-01" is a set name
    // with no card in it, and matching it made Duel Masters read as card 1
    // when its card is 8/110 — a false reading that hid a real question
    // about which card belongs in that entry.
    text.match(/\b[A-Z]{2,4}\d{1,2}-0*(\d{1,3})\b/) ??
    // #1R1 — Decipher numbers a card by set, rarity and position, so the
    // digits that matter come first and a letter follows them.
    text.match(/#\s*0*(\d{1,3})(?=[A-Za-z]\d)/) ??
    text.match(/#\s*0*(\d{1,3})\b/) ??
    text.match(/\bNo\.?\s*0*(\d{1,3})\b/i) ??
    // 267/361 — a card out of a set total, with no hash in front of it.
    text.match(/\b0*(\d{1,3})\/\d{2,4}\b/) ??
    // WTR041 — a set code run straight into the card number. Two digits at
    // least, so the "1" in a set called ACT1 is not read as a card.
    text.match(/\b[A-Z]{3}(\d{2,3})\b/) ??
    // "card 忍-1" — Bandai numbered the Naruto game by card type in kanji,
    // and the word "card" in front is what keeps this from matching dates
    // and set codes elsewhere in the line.
    text.match(/\bcard\s+\S{1,6}-0*(\d{1,3})\b/i)
  return match ? Number(match[1]) : null
}

/**
 * The first card of each universe — what the Universe Firsts tab shows.
 *
 * Derived from the collection rather than tagged on each card, so it cannot
 * drift: add an older Marvel card and Marvel's entry changes by itself.
 *
 * The rule is the one the rest of the collection uses. Earliest year wins.
 * Inside one year the lower printed number wins, because a set that shipped
 * in a single day has no card that came first by date — which is how Star
 * Wars resolves to Luke at #1 of the 1977 Topps set rather than Chewbacca at
 * #44 of it. Characters with no card ever released are not eligible: a
 * universe is represented by a card or not at all.
 */
/**
 * What the entry knows about whether a card exists.
 *
 * Three states, because the collection has three and used to show two:
 *   'named'        — the entry names a set. Most entries.
 *   'unidentified' — a card almost certainly exists, and nobody has pinned
 *                    one down. Totoro: Ghibli licensed telephone cards from
 *                    1988 and not one survivor can be dated.
 *   'none'         — no card was ever made. Calvin and Hobbes, where
 *                    Watterson refused every licence.
 *
 * The middle one is why this exists. It used to be folded into 'none', so
 * the gallery told readers flatly that no card was ever released for a
 * character whose own entry explains that one probably exists.
 */
export type CardStatus = 'named' | 'unidentified' | 'none'

export function cardStatus(card: Pick<Card, 'setInfo'>): CardStatus {
  if (card.setInfo.startsWith('No trading card release')) return 'none'
  if (card.setInfo.startsWith('No card identified')) return 'unidentified'
  return 'named'
}

/**
 * Whether a card was ever printed of this character.
 *
 * noCardReason carries two different facts, which is why this exists.
 * Sometimes it means no card was ever made — Calvin and Hobbes, where
 * Watterson refused every licence. Sometimes it means a card exists and we
 * simply have no photograph of it yet — Knuckles, whose 1994 Panini sticker
 * is named in his own setInfo. Only the first kind should ever be described
 * to a reader as "no card ever released".
 *
 * setInfo is the marker, because it is the field that names the card: an
 * entry with nothing to name says so there, and an entry that names a set
 * has a card whether or not we have photographed it.
 */
export function cardExists(card: Pick<Card, 'setInfo'>): boolean {
  return cardStatus(card) === 'named'
}

function firstPerUniverse(pool: Card[]): Card[] {
  const best = new Map<string, Card>()
  for (const card of pool) {
    if (!cardExists(card)) continue
    const universe = getUniverse(card.franchise)
    const held = best.get(universe)
    if (!held) {
      best.set(universe, card)
      continue
    }
    if (card.year !== held.year) {
      if (card.year < held.year) best.set(universe, card)
      continue
    }
    // Inside one year, a release date beats everything — it is the only thing
    // that actually answers "which came first". Most entries have none, since
    // most sets are dated no finer than a year.
    if (card.released && held.released && card.released !== held.released) {
      if (card.released < held.released) best.set(universe, card)
      continue
    }
    const a = printedNumber(card.setInfo) ?? Infinity
    const b = printedNumber(held.setInfo) ?? Infinity
    if (a < b) best.set(universe, card)
  }
  return [...best.values()]
}

/** Kept to stand in for another entry, so never a first in its own right. */
const isStandIn = (c: Card) =>
  c.categories.includes('pokemon-tcg') ||
  c.categories.includes('cards-only') ||
  c.categories.includes('ordinary-only')

export const universeFirsts: Card[] = firstPerUniverse(cards.filter((c) => !isStandIn(c)))

/**
 * What a reader has asked not to see. `oddballs` is menko, telephone cards,
 * Carddass and other vending-machine cards, playing cards and family card
 * games, and giveaways: counted as firsts here, but not what every collector
 * means by a trading card.
 */
export interface Hidden {
  stickers?: boolean
  oddballs?: boolean
}

const isHidden = (c: Card, hide: Hidden): boolean =>
  (!!hide.stickers && !!c.sticker) || (!!hide.oddballs && !!c.oddball)

/**
 * The same character's first card of a kind the reader does want. A sticker
 * can give way to a telephone card and that to an ordinary card, so this
 * follows the links until one is allowed.
 */
function standInFor(card: Card, hide: Hidden): Card | undefined {
  let at: Card | undefined = card
  for (let step = 0; at && isHidden(at, hide) && step < 4; step++) {
    const next: string | undefined = at.sticker && hide.stickers ? at.cardInstead : at.ordinaryInstead
    at = cards.find((x) => x.id === next)
  }
  return at && !isHidden(at, hide) ? at : undefined
}

const firstsByHidden = new Map<string, Card[]>()

/** The franchise list with kinds hidden: the earliest card of the rest. */
function universeFirstsWithout(hide: Hidden): Card[] {
  const key = `${!!hide.stickers}/${!!hide.oddballs}`
  const held = firstsByHidden.get(key)
  if (held) return held
  const list = firstPerUniverse([
    ...new Set(cards.filter((c) => !isStandIn(c)).map((c) => standInFor(c, hide) ?? c)),
  ])
  firstsByHidden.set(key, list)
  return list
}

const UNIVERSE_FIRST_IDS = new Set(universeFirsts.map((c) => c.id))

/** The cards a tab shows. Only `universe` is computed rather than tagged. */
export function cardsInTab(tab: Tab, hide: Hidden = {}): Card[] {
  if (tab === 'universe') {
    return hide.stickers || hide.oddballs ? universeFirstsWithout(hide) : universeFirsts
  }
  if (tab === 'pokemon') return hide.stickers || hide.oddballs ? pokemonListWithout(hide) : pokemonList
  return swapHidden(
    cards.filter((c) => c.categories.includes(tab)),
    hide,
  )
}

/**
 * "Hide stickers" and "Hide oddballs": each hidden entry gives
 * way to the same character's first card of another kind. A character never
 * leaves the list: with nothing to swap in, the entry stays (Joe, 9 Dec 2026).
 */
function swapHidden(list: Card[], hide: Hidden): Card[] {
  return [...new Set(list.map((c) => standInFor(c, hide) ?? c))]
}

/** Whether a list has a photograph to show for this entry. */
export const hasPicture = (card: Card): boolean => !card.virtual && !!card.image

/**
 * "Hide cards without pictures": a sticker with no photograph gives way to the
 * same character's first non-sticker card if that one has been photographed,
 * so the character stays in the list. A card swapped in by one of the other
 * boxes stays too, photographed or not, for the same reason.
 */
export function withPictures(list: Card[], hide: Hidden = {}): Card[] {
  return list.flatMap((c) => {
    if (hasPicture(c) || (isStandIn(c) && !c.dex)) return [c]
    const instead = c.sticker ? cards.find((x) => x.id === c.cardInstead) : undefined
    if (instead && isHidden(instead, hide)) return [standInFor(instead, hide) ?? instead]
    return instead && hasPicture(instead) && !list.includes(instead)
      ? [c.dex ? { ...instead, dex: c.dex } : instead]
      : []
  })
}

/** Whether this card is the first of its universe, for the card's own page. */
export function isUniverseFirst(card: Card): boolean {
  return UNIVERSE_FIRST_IDS.has(card.id)
}

/** Parsed once: the sort runs over 320 entries on every keystroke. */
const PRICE_FIGURES = new Map(cards.map((c) => [c.id, priceFigure(c)]))

export function priceValue(card: Card): number | null {
  return PRICE_FIGURES.get(card.id) ?? null
}

/**
 * Search text, accents removed.
 *
 * Typing "pokemon" has to find Pokémon, "pepe" has to find Pepé Le Pew, and
 * "yu-gi-oh" the same card as "yugioh". The accented spellings are the
 * correct ones and stay on the cards; it is the matching that has to be
 * forgiving, not the data.
 */
export function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

/* ---------------------------------------------------------------------------
   Fuzzy search

   Three ways a query can match, tried cheapest first:

   1. Plain: the folded query appears in the folded text. "pepe" finds Pepé.
   2. Compacted: with every space and punctuation mark removed from both
      sides. "yugioh" finds Yu-Gi-Oh!, "spiderman" finds Spider-Man,
      "mrkrabs" finds Mr. Krabs. "&" is read as "and" first, so "calvin and
      hobbes" finds Calvin & Hobbes.
   3. Forgiving: every word of the query is the start of some word in the
      text, allowing a typo or two in the longer ones. "charzard" finds
      Charizard, "skywlaker" finds Skywalker. Words under four letters must
      match exactly, or "mew" would find "new" and every search would be
      noise.
   --------------------------------------------------------------------------- */

const normalise = (text: string) =>
  fold(text)
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\u3040-\u30ff\u4e00-\u9fff]+/g, ' ')
    .trim()

interface Haystack {
  plain: string
  compact: string
  words: string[]
}

const HAYSTACKS = new Map<string, Haystack>()

/** Built once per card, the first time it is searched. */
function haystack(card: Card): Haystack {
  const cached = HAYSTACKS.get(card.id)
  if (cached) return cached
  const parts = [card.character, card.franchise, getUniverse(card.franchise), card.setInfo]
  if (card.dex) {
    // A Pokémon is also found by its number, its region and its types.
    parts.push(String(card.dex.no), String(card.dex.no).padStart(3, '0'), card.dex.region, ...card.dex.types)
  }
  const plain = normalise(parts.join(' '))
  const built = { plain, compact: plain.replace(/ /g, ''), words: [...new Set(plain.split(' '))] }
  HAYSTACKS.set(card.id, built)
  return built
}

/** Edit distance, with a swapped pair of letters counting as one edit. */
function distance(a: string, b: string, limit: number): number {
  if (Math.abs(a.length - b.length) > limit) return limit + 1
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1)
      }
    }
  }
  return d[a.length][b.length]
}

function wordMatches(token: string, word: string): boolean {
  if (word.startsWith(token)) return true
  if (token.length < 4) return false
  const limit = token.length >= 8 ? 2 : 1
  // Against the whole word, and against its start, so a typo still matches
  // while the rest of the word has not been typed yet.
  return (
    distance(token, word, limit) <= limit ||
    (word.length > token.length && distance(token, word.slice(0, token.length), limit) <= limit)
  )
}

/** Whether a card matches what was typed. */
export function matchesSearch(card: Card, query: string): boolean {
  const q = normalise(query)
  if (!q) return true
  const h = haystack(card)
  /* A number is matched as a whole number. Compacting the text runs numbers
     together, so "025" was finding Dewott, whose "502 502" squeezes to
     "502502". "25" and "025" both find Pikachu. */
  if (/^[0-9]+$/.test(q)) {
    const n = String(Number(q))
    return h.words.some((w) => w === q || (/^[0-9]+$/.test(w) && String(Number(w)) === n))
  }
  if (h.plain.includes(q)) return true
  const compact = q.replace(/ /g, '')
  if (compact.length >= 2 && h.compact.includes(compact)) return true
  return q.split(' ').every((token) => h.words.some((word) => wordMatches(token, word)))
}

/** Every certified copy of this card, or null where PSA's report has not been read. */
export function popValue(card: Card): number | null {
  return card.psaPop ? card.psaPop.total : null
}

/** How many cards carry a population figure, for the method page to be honest about. */
export const cardsWithPop = cards.filter((c) => c.psaPop).length

/**
 * The three lists the gallery offers.
 *
 * Note that a tab is not the same thing as a card's `categories`. Two of them
 * map straight onto a stored category, but `universe` is derived from the
 * whole collection rather than tagged on each card — see `universeFirsts`.
 * The stored `media` category stays what it always was: a note that this
 * franchise appears on the highest-grossing list, which is what gives the
 * entry a revenue figure at all.
 */
export type Tab = 'rookies' | 'universe' | 'tcg' | 'pokemon'

/** The lists, in the order their pills appear. */
export const TAB_IDS: Tab[] = ['rookies', 'universe', 'tcg', 'pokemon']

export const TAB_LABELS: Record<Tab, string> = {
  pokemon: 'Pokémon',
  rookies: 'Rookies',
  universe: 'Franchise Firsts',
  tcg: 'Trading Card Games',
}

/**
 * The phone labels. "Firsts" on its own said nothing about what it was the
 * first of, and "Card Games" is not what anybody calls them.
 */
/**
 * What each list actually is, for the tooltip on its pill.
 *
 * The three names are not self-explanatory and never were. "Universe Firsts"
 * in particular reads as a synonym for the other two until someone explains
 * that it is one card per universe, not one per character.
 */
export const TAB_BLURBS: Record<Tab, string> = {
  rookies: 'The first card ever printed for each character, one entry per character.',
  universe: 'The single earliest card in each franchise. Disney has one, Marvel has one.',
  tcg: 'The first card of each trading card game, from the game itself rather than its characters.',
  pokemon: 'The first card for each Pokémon, in Pokédex order. To see all 1,025, untick “Hide cards without pictures”.',
}

export const TAB_LABELS_SHORT: Record<Tab, string> = {
  pokemon: 'Pokémon',
  rookies: 'Rookies',
  universe: 'Franchise Firsts',
  tcg: 'TCGs',
}

export const CATEGORY_LABELS: Record<Category, string> = {
  pokemon: 'Pokémon',
  'pokemon-tcg': 'Pokémon TCG',
  'cards-only': 'First non-sticker',
  'ordinary-only': 'First ordinary card',
  media: 'Top Grossing Media Franchises',
  tcg: 'Trading Card Games',
  rookies: 'Rookies',
}

/**
 * The same three tabs, short enough that all of them fit on a phone. The full
 * labels push the third tab off a 375px screen entirely, so it is never found.
 */
export const CATEGORY_LABELS_SHORT: Record<Category, string> = {
  pokemon: 'Pokémon',
  'pokemon-tcg': 'Pokémon TCG',
  'cards-only': 'First non-sticker',
  'ordinary-only': 'First ordinary card',
  media: 'Media',
  tcg: 'Card Games',
  rookies: 'Rookies',
}

/**
 * A card's set, reduced to the part that is shared by every card in it.
 *
 * `setInfo` is prose, and the tail of it is per-card: "Donruss Marvel Super
 * Heroes #12 — Iron Man run", "Topps Comic Book Heroes sticker 'The Thing-1'".
 * Cutting at the first card number, dash or quote leaves the set itself, which
 * is what two cards from one set actually have in common. Commas are kept on
 * purpose — "PlayStation Collectible Cards, Series 2" and "Series 3" are
 * different sets and must not collapse into one.
 */
export function getSetKey(setInfo: string): string {
  return setInfo
    .split(/[#\u2014\u2013'\u2018\u2019"\u201c\u201d]/)[0]
    .trim()
    .replace(/[\s,;:-]+$/, '')
    .toLowerCase()
}

/**
 * Chronological order, with a deliberate tiebreak. Plenty of years are busy —
 * 2001 has 16 cards, 1975 has 15 — and left unsorted they arrive in whatever
 * order the data file happens to hold, so a year's Marvel cards scatter among
 * its Pokémon ones.
 *
 * Inside a year the set comes first, because a set is the thing two cards most
 * concretely share: Nathan Drake and Sly Cooper were printed on the same 2012
 * GameStop Italia deck, and sorting by universe split them apart — "Sly
 * Cooper" and "Uncharted" are different universes, with "The Hunger Games"
 * landing between them. Set first keeps a deck, a series or a sticker run
 * consecutive no matter how many franchises it spans; universe and franchise
 * then order the cards within it.
 */
export function compareChronologically(a: Card, b: Card, newestFirst = false): number {
  const byYear = newestFirst ? b.year - a.year : a.year - b.year
  if (byYear !== 0) return byYear

  const setA = getSetKey(a.setInfo)
  const setB = getSetKey(b.setInfo)
  if (setA !== setB) return setA.localeCompare(setB)

  const universeA = getUniverse(a.franchise)
  const universeB = getUniverse(b.franchise)
  if (universeA !== universeB) return universeA.localeCompare(universeB)

  // Inside a universe, the exact franchise still separates Spider-Man from X-Men.
  if (a.franchise !== b.franchise) return a.franchise.localeCompare(b.franchise)

  return a.character.localeCompare(b.character)
}

/**
 * A search string for the card, shaped the way sellers title their listings:
 * year, set, card number. The set's long explanatory tail is dropped, because
 * "— card number unestablished" matches nothing on any marketplace.
 */
export function buyQuery(card: Card): string {
  const head = card.setInfo.split(/shown:/i)[0]
  const core = head
    .split(/\s+[—–]\s+/)[0]
    .replace(/[‘’'"“”()]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  const withYear = core.includes(String(card.year)) ? core : `${card.year} ${core}`
  return withYear.slice(0, 120)
}

/**
 * Japanese-market cards are barely traded on eBay and are thick on Mercari, so
 * those entries get a second link. Detected from the set rather than a flag,
 * so it stays right when a set is re-described.
 */
export function isJapaneseIssue(card: Card): boolean {
  return /japan|carddass|menko|banpresto|bandai|sanrio|san-x|amada|takara|konami|[぀-ヿ一-鿿]/i.test(
    `${card.setInfo} ${card.franchise}`,
  )
}

/**
 * eBay Partner Network search link. A search rather than a listing: listings
 * end within days, and EPN pays on anything bought in the tracking window, not
 * just the linked item. campid is the FRC campaign; customid tells the reports
 * which page earned it (one per surface, so a link posted on X gets its own).
 * The disclosure that has to sit with these links is EBAY_DISCLOSURE below.
 */
const EPN_CAMPAIGN_ID = '5339272604'
export const EBAY_SEARCH = (q: string, customid = 'frc') =>
  `https://www.ebay.com/sch/i.html?_nkw=${encodeURIComponent(q)}` +
  `&mkcid=1&mkrid=711-53200-19255-0&siteid=0&campid=${EPN_CAMPAIGN_ID}` +
  `&customid=${encodeURIComponent(customid)}&toolid=10001&mkevt=1`

export const EBAY_DISCLOSURE = 'We may earn a commission from eBay links.'

export const MERCARI_SEARCH = (q: string) =>
  `https://jp.mercari.com/search?keyword=${encodeURIComponent(q)}`

/**
 * Every photograph for a card, primary first.
 *
 * The primary is `image`, always — see the field's own note. A card with no
 * extras returns one entry, which is the case for all but a handful, and the
 * viewer shows no controls for a list of one.
 */
export function cardImages(card: Card): { file: string; caption: string }[] {
  if (!card.image) return []
  return [{ file: card.image, caption: 'The card' }, ...(card.extraImages ?? [])]
}

/* ---------------------------------------------------------------------------
   Lists as paths

   The three lists used to be ?tab=universe on the home page, and the
   checklist a second parameter beside it. Both are navigation, not filters:
   they choose which page you are on. Search, universe and sort stay in the
   query string, because those narrow a page rather than change it.

   Rookies is the site's front page, so it is "/" rather than "/rookies";
   "/rookies" is accepted and resolves to the same thing.
   --------------------------------------------------------------------------- */

export type View = 'gallery' | 'checklist'

/** The path for a list and a view. */
/**
 * The address each list goes by. The Universe Firsts list was renamed
 * Franchise Firsts, address included; inside the code it is still the
 * `universe` tab. /universe keeps working: the router reads it, and the
 * host 301s it to /franchise (public/_redirects).
 */
const TAB_SLUG: Record<Tab, string> = {
  rookies: 'rookies',
  universe: 'franchise',
  tcg: 'tcg',
  pokemon: 'pokemon',
}

export function listPath(tab: Tab, view: View): string {
  const list = tab === 'rookies' ? '' : `/${TAB_SLUG[tab]}`
  return `${list}${view === 'checklist' ? '/checklist' : ''}` || '/'
}

/**
 * Which list and view a path names, or null if it names neither.
 *
 * Takes the pathname with the site's base already removed.
 */
export function listFromPath(path: string): { tab: Tab; view: View } | null {
  const segments = path.split('/').filter(Boolean)
  if (segments.length === 0) return { tab: 'rookies', view: 'gallery' }

  const last = segments[segments.length - 1]
  const view: View = last === 'checklist' ? 'checklist' : 'gallery'
  const head = view === 'checklist' ? segments.slice(0, -1) : segments
  if (head.length === 0) return { tab: 'rookies', view }
  if (head.length > 1) return null

  const name = head[0] === 'universe' ? 'franchise' : head[0]
  const tab = TAB_IDS.find((t) => TAB_SLUG[t] === name)
  return tab ? { tab, view } : null
}

/** Every list-and-view path, for the sitemap and the prerenderer. */
export const LIST_PATHS: { path: string; tab: Tab; view: View }[] = TAB_IDS.flatMap((tab) =>
  (['gallery', 'checklist'] as View[]).map((view) => ({ path: listPath(tab, view), tab, view })),
)

/* ---------------------------------------------------------------------------
   Prices in a list, and prices on an entry
   --------------------------------------------------------------------------- */

/**
 * Whether a list may print this card's headline figure.
 *
 * A list column holds one kind of number or it holds none. Three entries
 * quote a graded sale as their headline and one quotes a sealed magazine,
 * and printing those beside 266 ungraded ones made a PSA 9 price read as
 * what a loose copy costs. Grades belong on the entry, where there is room
 * to say which grade. Set and asking prices stay: both are ungraded market
 * figures, and both carry their own word beside them.
 */
export function listPrice(card: Card): string | null {
  if (card.priceBasis === 'graded' || card.priceBasis === 'sealed') return null
  if (!card.rawPriceUsd || card.rawPriceUsd === '—') return null
  // One figure, not a spread: the spread said "it depends on condition" in
  // the one slot a reader uses to ask what a card is worth.
  return card.rawMedian ?? card.rawPriceUsd
}

/** PSA first, then BGS, then SGC, then CGC. Anything else sorts after. */
const GRADER_ORDER = ['PSA', 'BGS', 'SGC', 'CGC']

/**
 * Graded prices, best grade first.
 *
 * They were stored and printed ascending, so the figure a reader is looking
 * for, the top grade, was last. Highest grade first, and inside one grade the
 * graders in the order collectors rank them, whatever order the data happens
 * to be in.
 */
export function sortedGradedPrices<T extends { grade: string }>(prices: T[]): T[] {
  const parse = (g: string) => {
    const [grader = '', ...rest] = g.split(/\s+/)
    const n = Number.parseFloat(rest.join(' ').replace(/[^\d.]/g, ''))
    const rank = GRADER_ORDER.indexOf(grader.toUpperCase())
    return { n: Number.isFinite(n) ? n : -1, rank: rank === -1 ? GRADER_ORDER.length : rank }
  }
  return [...prices].sort((a, b) => {
    const x = parse(a.grade)
    const y = parse(b.grade)
    return y.n - x.n || x.rank - y.rank
  })
}

/* ---------------------------------------------------------------------------
   Headshots
   --------------------------------------------------------------------------- */


const HEADS = new Set<string>(HEAD_IDS)

/**
 * The round headshot beside a character's name, or null.
 *
 * 220 of the 317 cards with a photograph have one. The rest were ruled out by
 * hand against a contact sheet: a grading label, a speech bubble, a set logo,
 * or, on a card with several figures, the wrong face. Mickey Mouse's first
 * card came back as Walt Disney. A missing headshot is an absence; a wrong
 * one tells a reader the card is of someone else.
 */
export function headSrc(card: Card): string | null {
  // A Pokémon's official artwork is the most recognisable picture of it
  // there is, so it is the headshot, carded or not.
  if (card.dex) return dexArt(card)
  // A sticker and the card that stands in for it are the same character.
  const id = HEADS.has(card.id) ? card.id : cardPairs(card).find((p) => HEADS.has(p.card.id))?.card.id
  return id && HEADS.has(id) ? `${import.meta.env.BASE_URL}cards/heads/${id}.webp` : null
}


/* ---------------------------------------------------------------------------
   The Pokémon list: all 1,025, not only the ones with a card

   From the National Dex, Generation I to IX. Eight of them have a first card
   in this collection, with its photograph and its price. The other 1,017 are
   here so the list is the whole Pokédex: each carries its number, its
   generation, its region and its types, its official artwork, and nothing
   that would imply a card has been found. They are never counted as cards,
   have no page, and never leave this list.
   --------------------------------------------------------------------------- */

export interface DexEntry {
  no: number
  name: string
  gen: string
  region: string
  types: string[]
}

export const DEX: DexEntry[] = POKEDEX as DexEntry[]

/** Generation numerals in order, for the filter. */
export const GENERATIONS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX']

/** Regions in the order the games introduced them. */
export const REGIONS = [...new Set(DEX.map((d) => d.region))]

/** Every type that appears, alphabetically. */
export const TYPES = [...new Set(DEX.flatMap((d) => d.types))].sort()

/**
 * The year each generation's games came out in Japan.
 *
 * Used only to place an uncarded Pokémon in date order beside the carded
 * ones. It is never shown as the year of a card, because there is no card:
 * the tile shows the Pokédex number and generation instead.
 */
const GEN_YEAR: Record<string, number> = {
  I: 1996, II: 1999, III: 2002, IV: 2006, V: 2010, VI: 2013, VII: 2016, VIII: 2019, IX: 2022,
}

const fold2 = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** A Pokémon with no card on the list: its Pokédex entry and nothing more. */
const dexOnly = (d: DexEntry): Card => ({
  id: `pokedex-${String(d.no).padStart(4, '0')}`,
  franchise: 'Pokémon',
  character: d.name,
  year: GEN_YEAR[d.gen] ?? 1996,
  setInfo: 'No card identified yet',
  rawPriceUsd: '—',
  priceBasis: 'none',
  image: '',
  noCardReason: '',
  mediaRank: null,
  revenueBillions: null,
  categories: ['pokemon'],
  note: '',
  dex: d,
  virtual: true,
})

export const pokemonList: Card[] = DEX.map((d) => {
  const carded = cards.find((c) => c.categories.includes('pokemon') && fold2(c.character) === fold2(d.name))
  return carded ? { ...carded, dex: d } : dexOnly(d)
})

/**
 * Whether a Pokémon entry is a Pokémon Card Game card. The rest are other
 * licensed cards that came first: Bandai Carddass (1996 onward), Bandai's
 * Anime Collection, and the like. setInfo names the maker first.
 */
export const isPokemonTcg = (c: Pick<Card, 'setInfo'>) => !/^(Bandai|Amada|Meiji|Topsun|Top Seika)\b/.test(c.setInfo)

/**
 * The Pokémon list with "Pokémon TCG only" ticked: each Pokémon's first game
 * card. Where its first card of any kind is not a game card, the game card
 * kept for this list stands in; a Pokémon with neither stays as its Pokédex
 * entry, as in the full list.
 */
export const pokemonListTcg: Card[] = pokemonList.map((entry) => {
  if (entry.virtual || isPokemonTcg(entry)) return entry
  const game = cards.find((c) => c.categories.includes('pokemon-tcg') && fold2(c.character) === fold2(entry.character))
  return game ? { ...game, dex: entry.dex } : dexOnly(entry.dex!)
})

const pokemonByHidden = new Map<string, Card[]>()

/** The Pokémon list with kinds hidden. Every Pokémon keeps its place. */
function pokemonListWithout(hide: Hidden): Card[] {
  const key = `${!!hide.stickers}/${!!hide.oddballs}`
  const held = pokemonByHidden.get(key)
  if (held) return held
  const list = pokemonList.map((entry) => {
    if (entry.virtual || !isHidden(entry, hide)) return entry
    const instead = standInFor(entry, hide)
    return instead ? { ...instead, dex: entry.dex } : dexOnly(entry.dex!)
  })
  pokemonByHidden.set(key, list)
  return list
}

/**
 * The other entries for the same character, for the entry's own page: a
 * sticker points at the first card that is not one, an oddball at the first
 * ordinary card, and each of those back at what it stands in for.
 */
export function cardPairs(card: Card): { label: string; card: Card }[] {
  const out: { label: string; card: Card }[] = []
  const add = (label: string, other?: Card) => {
    if (other) out.push({ label, card: other })
  }
  if (card.sticker) {
    add('First card that is not a sticker', cards.find((c) => c.id === card.cardInstead))
  }
  if (card.categories.includes('cards-only')) {
    add('First of any kind, a sticker', cards.find((c) => c.cardInstead === card.id))
  }
  if (card.oddball) {
    add('First ordinary trading card', cards.find((c) => c.id === card.ordinaryInstead))
  }
  if (card.categories.includes('ordinary-only')) {
    const odd = cards.find((c) => c.ordinaryInstead === card.id)
    const kind = odd?.setInfo ?? ''
    add(
      /menko/i.test(kind)
        ? 'Earlier, a menko'
        : /telephone card/i.test(kind)
          ? 'Earlier, a telephone card'
          : /carddass/i.test(kind)
            ? 'Earlier, a Carddass vending-machine card'
            : 'Earlier, an oddball',
      odd,
    )
  }
  return out
}

/** Whether the entry's note is an open question rather than an explanation. */
export const hasOpenQuestion = (c: Pick<Card, 'note' | 'noteKind'>) =>
  Boolean(c.note) && c.noteKind !== 'info'

/** The official artwork for a Pokémon, or null for anything else. */
export function dexArt(card: Card): string | null {
  return card.dex ? `${import.meta.env.BASE_URL}cards/pokemon/${card.dex.no}.webp` : null
}

/** "#025", the way the Pokédex prints it. */
export const dexNumber = (d: DexEntry) => `#${String(d.no).padStart(3, '0')}`
