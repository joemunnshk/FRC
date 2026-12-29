import pokemonArt from '../data/pokemon-shares.json'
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
 * can also stand in when oddballs are hidden.
 *
 * 'cards-only' holds a character's first card that is not a sticker, when the
 * first of any kind is one. Those appear only with "Hide stickers" ticked.
 *
 * 'ordinary-only' does the same for menko and telephone cards.
 * 'related-only' preserves linked historical entries outside the lists.
 */
export type Category = 'media' | 'tcg' | 'rookies' | 'pokemon' | 'pokemon-tcg' | 'cards-only' | 'ordinary-only' | 'starring-only' | 'related-only'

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
  /** Product launch known, individual design provisionally dated. */
  estimatedYear?: boolean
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
  openQuestion?: boolean
  /**
   * 'info' when the note explains a choice that has been settled (why this
   * number and not another, a card shared with someone else) rather than
   * asking something. Those were all labelled "Still unresolved", which told
   * a reader that a settled entry was in doubt. Absent means an open question.
   */
  noteKind?: 'info' | 'open'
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
 * The character's name as sellers type it.
 *
 * "Zuko", not "Prince Zuko". A title comes off only when a name of at least
 * two letters is left, so "Professor X" stays whole. A list of people
 * ("Leonardo, Michelangelo, Donatello & Raphael", "Charlie Brown & Snoopy")
 * is searched as the franchise: a listing rarely types every name. One comma
 * is a name and an epithet ("Gran Gure, Space Guardian"), and the epithet goes.
 */
const NAME_TITLE =
  /^(?:Prince|Princess|Uncle|Lord|Emperor|Director|Professor|Prof\.?|Dr\.?|Mr\.?|Mrs\.?)\s+/i
const NAME_STOP = /^(?:the|of|and|a|an|da|de|du|del|van|von|my)$/i

function hasNonAscii(s: string): boolean {
  for (let i = 0; i < s.length; i++) if (s.charCodeAt(i) > 127) return true
  return false
}

function foldSearch(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/æ/gi, 'ae')
    .replace(/œ/gi, 'oe')
    .replace(/ø/gi, 'o')
}

/** Words a seller might type. A hyphenated name splits ("Spider-Man", "Yu-Gi-Oh").
    A one-letter compound stays whole ("X-Men"). A possessive "Disney's" becomes "Disney". */
function plainWords(s: string, stop: RegExp): string[] {
  const folded = foldSearch(s)
    .replace(/\b(?:[A-Za-z]\.){2,}/g, (m) => m.replace(/\./g, ''))
    .replace(/['’ʼ]s\b/gi, '')
    .replace(/['’ʼ]/g, '')
  const rough = folded.split(/[^\p{L}\p{N}-]+/u).filter(Boolean)
  const out: string[] = []
  for (const token of rough) {
    if (hasNonAscii(token)) continue
    const parts = token.split('-').filter(Boolean)
    const bits =
      parts.length > 1 && parts.every((p) => p.length > 1) && !/\d/.test(token)
        ? parts
        : [token]
    for (const bit of bits) {
      if (!bit || stop.test(bit) || hasNonAscii(bit)) continue
      out.push(bit)
    }
  }
  return out
}

export function shopName(name: string, franchise = ''): string {
  const raw = name.replace(/\s*\(.*?\)/g, '').trim()
  const commas = raw.match(/,/g)?.length ?? 0
  const group = raw.includes('&') || commas >= 2
  let base = (group && franchise ? franchise : raw.split('&')[0].split(',')[0]).trim()
  const titled = base.match(NAME_TITLE)
  if (titled) {
    const rest = base.slice(titled[0].length).trim()
    const first = rest.split(/\s+/)[0]?.replace(/[^A-Za-z]/g, '') ?? ''
    if (first.length >= 2) base = rest
  }
  return plainWords(base, NAME_STOP).join(' ')
}

/* Words that describe the object to a reader and that sellers leave out of
   a title: company forms, "series 1", "trading card", a second manufacturer. */
const SET_STOP =
  /^(?:ltd|inc|corp|co|company|confectionery|by|the|of|and|a|an|for|to|in|with|from|or|my|sticker|stickers|card|cards|trading|jumbo|promotional|promo|album|trade|hologram|holograms|series|part|vol|volume|edition|first|base|set|pack|booster|sheet|sheets|official|entertainment|game|games|playing|collector|collectors|exclusive|tin|portfolio|deluxe|preview|customizable|collectible|generation|wafer|wafers|seal|seals|rub|off|action|tcg|ccg|ocg|vs|ver|no|number|ii|iii|iv|vi|vii|viii|ix)$/i
const PARTNER_SECOND = /^(?:brothers|sons)$/i

function setSearchWords(s: string): string[] {
  const stripped = s
    .replace(/\s*\/\s*\S+(?:\s+(?:Games|Soft|Bros\.?|Bradley|plc|Oats))?(?=\s|$)/gi, ' ')
    .replace(/\bWizards of the Coast\b/gi, ' ')
    .replace(/\bcards?\s+\d+\s*[-–—]\s*\d+\b/gi, ' ')
  const words = plainWords(stripped, SET_STOP).filter((w) => {
    if (w.length === 1) return false
    // "W.D." and "H.O." collapse to WD and HO, which are not words sellers type.
    // "G.I." collapses to GI and stays: it is the name of the line.
    if (/^(?:WD|HO)$/i.test(w)) return false
    if (/^\d+(?:st|nd|rd|th)?$/i.test(w)) return false
    // Card codes and collector numbers (AA-000, AME003, 047/054). Sellers
    // write them in too many shapes for one spelling to be safe.
    if (/\d/.test(w)) return false
    if (/^(?:19|20)\d\d$/.test(w)) return false
    return true
  })
  const kept: string[] = []
  for (let i = 0; i < words.length; i++) {
    const next = words[i + 1]
    if (next && PARTNER_SECOND.test(next) && kept.length > 0) continue
    if (PARTNER_SECOND.test(words[i])) continue
    // "deck" is a format word, except in the maker "Upper Deck".
    if (/^decks?$/i.test(words[i]) && !/^upper$/i.test(kept[kept.length - 1] ?? '')) continue
    kept.push(words[i])
  }
  const out: string[] = []
  const seen = new Set<string>()
  for (const w of kept) {
    const k = w.toLowerCase()
    if (seen.has(k)) continue
    seen.add(k)
    out.push(w)
  }
  return out
}

/** A short printed number on a pre-1993 card. Fractions, product codes and
    run ranges are not it: sellers do not copy those into a title. */
function vintageCardNumber(setInfo: string): string | null {
  if (/cards\s+\d+\s*[-–—]\s*\d+/i.test(setInfo)) return null
  const head = setInfo.split(/shown:/i)[0]
  const m = head.match(/#\s*0*(\d{1,3})\b|\bNo\.\s*0*(\d{1,3})\b/i)
  return m ? `#${m[1] || m[2]}` : null
}

export function buyQuery(card: Card): string {
  /* eBay lists a hit only when the title contains every word. The set line
     is written for readers (dates, countries, print runs, a second maker,
     "cards 12-22"), and sellers type the maker, the game and the character.
     A sample of the old full line on 12 Dec 2026 found 0 to 10 listings.
     "Upper Deck Avatar Zuko" found 13 where the full 2006 line found 0.
     Anything past those few words is left out, including a printed fraction
     such as 047/054, which sellers write with or without the zeroes, or not
     at all. An older card keeps its year and a 1 to 3 digit number, which
     is how those listings are titled. */
  let s = card.setInfo.split(/shown:/i)[0]
  // Brackets first. A semicolon inside one, as in "(USA, 1935; also issued in Canada)",
  // would otherwise cut the set name in half and leave the bracket unclosed.
  s = s.replace(/\([^()]*\)/g, '').replace(/\([^()]*\)/g, '')
  s = s.split(/\s+[—–]\s+|\s+-\s+/)[0].split(';')[0]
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
  const who = shopName(name, card.franchise)
  // The Japanese game's English set name is spelt too many ways. The name
  // finds the card. The fraction does not, because 047/054 and 47/54 are not
  // the same word to eBay.
  if (pokemonGame) return `Pokemon Japanese ${who}`.replace(/\s+/g, ' ').trim()

  const nameWords = new Set(who.toLowerCase().split(/\s+/).filter(Boolean))
  const words = setSearchWords(s).filter((w) => !nameWords.has(w.toLowerCase()))
  const pokemonWord = words.find((w) => /^pokemon$/i.test(w))
  let picked = words.slice(0, 3)
  if (pokemonWord && !picked.some((w) => /^pokemon$/i.test(w))) {
    picked = [...picked.filter((w) => !/^pokemon$/i.test(w)).slice(0, 2), 'Pokemon']
  }
  const franchiseWords = plainWords(card.franchise.replace(/\bG\.I\./gi, 'GI'), NAME_STOP)
  const mentionsFranchise = franchiseWords.some(
    (w) => picked.some((p) => p.toLowerCase() === w.toLowerCase()) || nameWords.has(w.toLowerCase()),
  )
  if (picked.length === 0 && !mentionsFranchise && franchiseWords.length) {
    // Nothing of the set survived (a maker's legal name, or a title only in
    // another language). The franchise is still a fact on the card.
    picked = franchiseWords.slice(0, 2)
  }

  const pokemon = /Pok[eé]mon/i.test(`${card.franchise} ${card.setInfo}`)
  const vintage = card.year < 1993 && !pokemon
  const bits: string[] = []
  if (vintage) bits.push(String(card.year))
  bits.push(...picked)
  if (vintage) {
    const num = vintageCardNumber(card.setInfo)
    if (num) bits.push(num)
  }
  if (who) bits.push(who)
  return bits.join(' ').replace(/\s+/g, ' ').trim()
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
  if (!card.dex) return null
  const no = card.dex.no
  const file = import.meta.env.PROD ? (pokemonArt as Record<number, string>)[no] : `${no}.webp`
  return `${import.meta.env.BASE_URL}cards/pokemon/${file}`
}

/** The lists, in the order their pills appear. */
export const TAB_IDS: Tab[] = ['rookies', 'universe', 'tcg', 'pokemon']

export type View = 'gallery' | 'checklist'

/**
 * The price beside a card's name, with the word that says what it is.
 * Unlike a list, there is room here to say "graded", so those show too.
 */
export function headlinePrice(card: Card): { figure: string; label: string } | null {
  if (!card.rawPriceUsd || card.rawPriceUsd === '—') return null
  const fixed = card.priceBasis === 'graded' || card.priceBasis === 'sealed'
  const label =
    card.priceBasis === 'set' ? 'full set' : card.priceBasis === 'asking' ? 'asking price' : PRICE_BASIS_LABEL[card.priceBasis] || 'ungraded'
  return { figure: fixed ? card.rawPriceUsd : (card.rawMedian ?? card.rawPriceUsd), label }
}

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
