import { getUniverse } from './universes'

/*
 * The card types and the helpers that need no card data.
 *
 * Split out of cards.ts so a card's own page can draw itself without
 * importing the whole collection: cards.ts pulls in cards.json, the Pokédex
 * and the headshot list (about 1.5MB of script), and anything importing even
 * one helper from it downloaded all of that. cards.ts re-exports everything
 * here, so existing imports keep working.
 */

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
export type Category = 'media' | 'tcg' | 'rookies' | 'pokemon' | 'pokemon-tcg' | 'cards-only' | 'ordinary-only' | 'starring-only'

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
  /**
   * The character is on the card but is not its subject: small or in the
   * background, cut off, seen from behind, one face in a group, or shown only
   * as a logo, a silhouette or merchandise. "Hide cameos" swaps it.
   */
  cameo?: true
  /** On a cameo: the id of the first card the character is the subject of. */
  starringInstead?: string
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

export type Tab = 'rookies' | 'universe' | 'tcg' | 'pokemon'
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
  /* The set's name only: no leading year ("1966 Donruss…" and "Donruss…"
     are one set), and nothing after a number, quote, bracket, comma or
     semicolon, where the explanations start (Joe, 13 Dec: Bucky Barnes, #4,
     was sorting ahead of his own set's #1). */
  return setInfo
    .split(/[#(\u2014\u2013'\u2018\u2019"\u201c\u201d]/)[0]
    .split(/[,;]/)[0]
    .replace(/^\s*(?:c\.\s*)?\d{4}s?\b[\s:-]*/i, '')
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
/** The franchise firsts, filled in by cards.ts once it has worked them out
    (they are computed there, from every card, and this file sits below it). */
let franchiseFirstIds: ReadonlySet<string> = new Set()
export function isFranchiseFirst(card: { id: string }): boolean {
  return franchiseFirstIds.has(card.id)
}
export function setFranchiseFirstIds(ids: ReadonlySet<string>): void {
  franchiseFirstIds = ids
}

export function compareChronologically(a: Card, b: Card, newestFirst = false): number {
  const byYear = newestFirst ? b.year - a.year : a.year - b.year
  if (byYear !== 0) return byYear

  /* Inside a year, the day of release where both are known, then the usual
     collecting order (Joe, 13 Dec): a franchise's first card ahead of the
     rest of that franchise, so Fred Flintstone leads Barney and Betty, and
     then the lower card number. */
  if (a.released && b.released && a.released !== b.released) {
    return newestFirst ? b.released.localeCompare(a.released) : a.released.localeCompare(b.released)
  }
  if (getUniverse(a.franchise) === getUniverse(b.franchise)) {
    const firstA = franchiseFirstIds.has(a.id) ? 0 : 1
    const firstB = franchiseFirstIds.has(b.id) ? 0 : 1
    if (firstA !== firstB) return firstA - firstB
  }

  const setA = getSetKey(a.setInfo)
  const setB = getSetKey(b.setInfo)
  if (setA !== setB) return setA.localeCompare(setB)

  // One set: its own numbering decides, whatever the franchises.
  const numA = cardNumberForOrder(a.setInfo)
  const numB = cardNumberForOrder(b.setInfo)
  if (numA !== numB) return numA - numB

  const universeA = getUniverse(a.franchise)
  const universeB = getUniverse(b.franchise)
  if (universeA !== universeB) return universeA.localeCompare(universeB)

  // Inside a universe, the exact franchise still separates Spider-Man from X-Men.
  if (a.franchise !== b.franchise) return a.franchise.localeCompare(b.franchise)

  return a.character.localeCompare(b.character)
}

/** The printed card number, for ordering only: "#012" is 12, and a card with
    no number sorts after the numbered ones of its set. */
function cardNumberForOrder(setInfo: string): number {
  const m = setInfo.replace(/\bComic\s*#\s*\d+/gi, '').match(/#\s*(?:[A-Z]{1,4}\d*-)?0*(\d{1,4})\b/)
  return m ? Number(m[1]) : 99999
}

/**
 * A search string for the card, shaped the way sellers title their listings:
 * year, set, card number. The set's long explanatory tail is dropped, because
 * "— card number unestablished" matches nothing on any marketplace.
 */
/**
 * The character's name as sellers write it: "Zuko", not "Prince Zuko". A
 * title comes off only when a name is left after it.
 */
export function shopName(name: string): string {
  return name.replace(/^(?:Prince|Princess|Uncle|Lord|Emperor|Director|Professor|Prof\.)\s+(?=\S)/, '')
}

export function buyQuery(card: Card): string {
  /* The set line is written for readers: dates, countries, print runs,
     notes like "red and green versions". eBay returns only listings that
     contain every word searched, and sellers write none of that, so the old
     search (the whole line) often found nothing at all: in a sample of 20 on
     12 Dec 2026 it found 0 to 10 listings where this finds 30 to 160. What
     sellers do write is the set, the card number and the character. */
  let s = card.setInfo.split(/shown:/i)[0]
  // The card number is often after the dash ("— #21 クリリン"), which the
  // cut below drops, so it is found first and put back if it went.
  const printed = s.match(/#\s*[\w/-]+|\bNo\.\s*\d+|\b\d{1,3}\/[\w-]+/)?.[0].replace(/^No\.\s*/, '#').replace(/\s+/g, '')
  s = s.split(/\s+[—–]\s+|\s+-\s+/)[0].split(';')[0]
  // Brackets carry country, date and print run.
  s = s.replace(/\([^()]*\)/g, '').replace(/\([^()]*\)/g, '')
  // A card's own title after its number ("#1 'The Epic Begins'") is noise;
  // a quoted set name is not, so only its quote marks go.
  s = s.replace(/((?:#|No\.)\s*[\w/-]+)\s*[‘’'"“”].*?[’'"”](?!\w)/g, '$1')
  s = s.replace(/[‘’"“”]|(?<!\w)'|'(?!\w)/g, '')
  s = s.replace(/\b(?:PSA|CGC|BGS|SGC)\s*\d+(?:\.\d)?/g, '')
  s = s.replace(MONTH_DATE, '').replace(/\b(?:early|late|mid)\b/gi, '')
  s = s.replace(
    /\b(?:unnumbered|card number unestablished|first (?:full )?(?:trading )?card release|released|\d+[- ]cards?|\d+ stickers|\d+ pieces)\b/gi,
    '',
  )
  s = s.replace(/\b(?:Japan|USA|UK|Britain|Italy|France|Germany|Spain|Argentina|for the European market)\b/g, '')
  s = s.replace(/\.{3}|…/g, '')
  // The first comma part is the set; later parts stay only if short and numbered.
  const parts = s.split(',').map((p) => p.trim()).filter(Boolean)
  s = [parts[0] ?? '', ...parts.slice(1).filter((p) => /#|No\.|\d{2,}\/|\b\d{1,4}\b/.test(p) && p.split(/\s+/).length <= 4)].join(' ')
  s = s.replace(/No\.\s*/g, '#').replace(/\bof \d+\b/g, '')
  const name = card.character.replace(/\s*\(.*?\)/g, '').trim()
  // A Japanese title next to an English character name: sellers on eBay use
  // the English.
  if (/^[\x00-\u024f\s]+$/.test(name) && /[\u3040-\u30ff\u3400-\u9fff]/.test(s)) {
    // The Japanese title often was the franchise; put its English name back.
    s = s.replace(/[\u3040-\u30ff\u3400-\u9fff・]+/g, '')
    const bare = (t: string) => t.toLowerCase().replace(/[^a-z0-9]/g, '')
    if (card.franchise && !bare(s).includes(bare(card.franchise))) s = `${card.franchise} ${s}`
  }
  const pokemonGame = s.includes('Pokémon Card Game')
  s = s.replace('Pokémon Card Game', 'Pokemon Japanese').replace(/Pokémon/g, 'Pokemon')
  s = s.replace(/Pokemon Japanese Pokemon/, 'Pokemon Japanese')
  s = s.replace(/sticker sheet/i, 'sticker')
  s = s.replace(/[():「」『』]/g, ' ').replace(/(^|\s)#(?=\s|$)/g, ' ')
  s = s.replace(/\s+/g, ' ').replace(/^[\s,.]+|[\s,.]+$/g, '')
  const bareNum = (t: string) => t.toLowerCase().replace(/(^|[^\d])0+(?=\d)/g, '$1')
  if (printed && !bareNum(s).includes(bareNum(printed.replace(/^#/, '')))) s = `${s} ${printed}`
  // A Japanese Pokémon card with a number: the name and number find it;
  // English set names are spelled too many ways to search on.
  const number = s.match(/\b\d{2,3}\/[\w-]+/)
  if (pokemonGame && number) return `Pokemon Japanese ${name} ${number[0]}`
  // The character's name goes on the end, whole; the set is what gets cut
  // to keep the search short.
  const at = s.toLowerCase().indexOf(name.toLowerCase())
  if (at >= 0) s = `${s.slice(0, at)} ${s.slice(at + name.length)}`
  // Modern cards (1993 on, the TCG era) are listed loosely: sellers write
  // "Upper Deck Avatar Zuko AME171", rarely the year, "TCG" or a "#". eBay
  // needs every word to match, so each extra word risks finding nothing; the
  // full search for Zuko's 2006 card found 0 listings on 12 Dec 2026, and
  // "Upper Deck Avatar Zuko" found 13. Older cards are listed by year and
  // number almost without exception, so they keep both.
  const modern = card.year >= 1993 && !/Pokemon/.test(s) && !/Pok[eé]mon/i.test(`${card.franchise} ${card.setInfo}`)
  if (modern) {
    s = s
      .replace(/\b(?:Trading|Collectible|Customizable)?\s*Card Game\b|\bTrading Cards?\b|\b(?:TCG|CCG|OCG)\b/gi, ' ')
      .replace(/\b(?:Entertainment|Co\.|Inc\.?|Ltd\.?)(?=\s|$)/g, ' ')
      .replace(/(?:^|\s)(?:#\S+|\d{1,3}\/[\w-]+)(?=\s|$)/g, ' ')
      // The five words go to the game and the set, not to the maker's long
      // name: "Riot Games / UVS Games" left no room for "Riftbound".
      .replace(/\bWizards of the Coast\b/g, ' ')
      .replace(/\s\/\s\S+(?:\s(?:Games|Soft))?/g, ' ')
      .replace(/\b(?:19|20)\d\d\b|\b(?:Games|Official)\b/g, ' ')
      .replace(/(?:^|\s)(?:the|of|and|a|&|\/)(?=\s|$)/gi, ' ')
  }
  const year = !modern && !/Pokemon/.test(s) && !s.includes(String(card.year)) ? `${card.year} ` : ''
  const words = s.split(/\s+/).filter((w, i, all) => w && w !== all[i - 1])
  // Seven words of set (five for modern cards), but never at the cost of the
  // card number on an older card.
  const kept = words.slice(0, modern ? 5 : 7)
  const num = modern ? undefined : words.slice(7).find((w) => /^#|^\d{1,3}\/[\w-]+$/.test(w))
  while (kept.length && /^(?:the|of|and|a|to|in|for|\/|&)$/i.test(kept[kept.length - 1])) kept.pop()
  if (num) kept.push(num)
  // A set line that is only the maker ("Riot Games / UVS Games — Riftbound")
  // leaves one word; the franchise goes back in so eBay knows the game.
  if (modern && kept.length < 2) {
    const have = new Set(kept.map((w) => w.toLowerCase()))
    for (const w of card.franchise.replace(/[:,]/g, ' ').split(/\s+/))
      if (w && !/^(?:the|of|and|a|&)$/i.test(w) && !have.has(w.toLowerCase())) kept.push(w)
  }
  const set = kept.join(' ')
  return `${year}${set} ${shopName(name)}`.replace(/\s+/g, ' ').trim()
}

const MONTH_DATE =
  /\b(?:\d{1,2}[–-]\d{1,2}\s+|\d{1,2}\s+)?(?:January|February|March|April|May|June|July|August|September|October|November|December)\b(?:\s+\d{4})?/g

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

export interface DexEntry {
  no: number
  name: string
  gen: string
  region: string
  types: string[]
}
/** The official artwork for a Pokémon, or null for anything else. */
export function dexArt(card: Card): string | null {
  return card.dex ? `${import.meta.env.BASE_URL}cards/pokemon/${card.dex.no}.webp` : null
}

/** The lists, in the order their pills appear. */
export const TAB_IDS: Tab[] = ['rookies', 'universe', 'tcg', 'pokemon']

export type View = 'gallery' | 'checklist'
