import fameData from '../data/fame.json'
import raw from '../data/cards.json'
import HEAD_IDS from '../data/heads.json'
import HEAD_SHARES from '../data/head-shares.json'
import POKEDEX from '../data/pokedex.json'
import CONCEPTS from '../data/search-concepts.json'
import { UNIVERSE_LEAD, firstsUniverse, getUniverse } from './universes'
export * from './cardBasics'
import type { Card, Category, DexEntry, Tab, View } from './cardBasics'
import { TAB_IDS, compareChronologically, getSetKey } from './cardBasics'
import { dexArt, setFranchiseFirstIds } from './cardBasics'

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
    // #P3/S01-01T — Weiss Schwarz: title, side and set, then the card.
    text.match(/#\s*[A-Z0-9]+\/[A-Z]{1,3}\d+-0*(\d{1,3})(?=[A-Z]?\b)/) ??
    // #OP01-001, #G4-01 — a hash, a set code, then the card.
    text.match(/#\s*[A-Z]{1,4}\d*[-\s]0*(\d{1,3})\b/) ??
    // #AME071, #C12 — a code run straight into the card number. Every digit
    // is the number: reading only the last one made Suki's AME071 card 1.
    text.match(/#\s*[A-Z]{1,4}0*(\d{1,3})\b/) ??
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

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
  'September', 'October', 'November', 'December']
const MONTH_IN_SET = new RegExp(`\\b(${MONTHS.join('|')})\\b,?\\s+(\\d{4})\\b`)

/** The release date as far as it is known: `released`, else the month and
    year named in the set line (only when that year is the card's year). */
function releaseKey(card: Card): string | null {
  if (card.released) return card.released
  const m = card.setInfo.match(MONTH_IN_SET)
  if (!m || Number(m[2]) !== card.year) return null
  return `${m[2]}-${String(MONTHS.indexOf(m[1]) + 1).padStart(2, '0')}`
}

/** One set, whether the entry is its card or its sticker ("Topps The Simpsons
    sticker #1" and "Topps The Simpsons #1"). */
function sameSet(a: Card, b: Card): boolean {
  const key = (c: Card) => getSetKey(c.setInfo).replace(/\s*\bstickers?\b/gi, '').trim()
  return key(a) === key(b)
}

function firstPerUniverse(pool: Card[]): Card[] {
  const best = new Map<string, Card>()
  for (const card of pool) {
    if (!cardExists(card)) continue
    const universe = firstsUniverse(card.franchise)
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
    // Most entries carry no `released` date, but many set lines name the
    // month ("July 2006"). Without it, Supernatural's #26 from November beat
    // the Sam and Dean Comic-Con promo from July on number alone (17 Dec).
    // Compared to the month when either side is only known to the month.
    const ra = releaseKey(card)
    const rb = releaseKey(held)
    if (ra && rb) {
      const n = Math.min(ra.length, rb.length)
      if (ra.slice(0, n) !== rb.slice(0, n)) {
        if (ra.slice(0, n) < rb.slice(0, n)) best.set(universe, card)
        continue
      }
    }
    const a = printedNumber(card.setInfo) ?? Infinity
    const b = printedNumber(held.setInfo) ?? Infinity
    if (a < b) best.set(universe, card)
    else if (a === b && sameSet(card, held)) {
      // Same number in the same set. A card beats a sticker (Joe, 9 Dec).
      // After that it is usually one card showing two characters, and the
      // lead takes it: a Dalek held Doctor Who on the Doctor's own card only
      // because its entry came first in the file (20 Dec).
      const lead = UNIVERSE_LEAD[universe]
      if (!!card.sticker !== !!held.sticker) {
        if (held.sticker) best.set(universe, card)
      } else if (lead && card.character === lead) best.set(universe, card)
    }
  }
  return [...best.values()]
}

/** Kept to stand in for another entry, so never a first in its own right. */
const isStandIn = (c: Card) =>
  c.categories.includes('related-only') ||
  c.categories.includes('pokemon-tcg') ||
  c.categories.includes('cards-only') ||
  c.categories.includes('ordinary-only') ||
  c.categories.includes('starring-only')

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
  cameos?: boolean
}

const isHidden = (c: Card, hide: Hidden): boolean =>
  (!!hide.stickers && !!c.sticker) || (!!hide.oddballs && !!c.oddball) || (!!hide.cameos && !!c.cameo)

/**
 * The same character's first card of a kind the reader does want. A sticker
 * can give way to a telephone card and that to an ordinary card, so this
 * follows the links until one is allowed.
 */
function standInFor(card: Card, hide: Hidden): Card | undefined {
  let at: Card | undefined = card
  for (let step = 0; at && isHidden(at, hide) && step < 4; step++) {
    const next: string | undefined =
      at.sticker && hide.stickers
        ? at.cardInstead
        : at.oddball && hide.oddballs
          ? at.ordinaryInstead
          : at.cameo && hide.cameos
            ? at.starringInstead
            : undefined
    at = cards.find((x) => x.id === next)
  }
  return at && !isHidden(at, hide) ? at : undefined
}

const firstsByHidden = new Map<string, Card[]>()

/** The franchise list with kinds hidden: the earliest card of the rest. */
function universeFirstsWithout(hide: Hidden): Card[] {
  const key = `${!!hide.stickers}/${!!hide.oddballs}/${!!hide.cameos}`
  const held = firstsByHidden.get(key)
  if (held) return held
  /* Every character's card after the swaps. A hidden card with nothing to
     swap in does not compete: the franchise's next allowed card takes over,
     whoever it belongs to. Only a franchise with no other card keeps it
     (Joe, 13 Dec). */
  const swapped = [...new Set(cards.filter((c) => !isStandIn(c)).map((c) => standInFor(c, hide) ?? c))]
  const allowed = firstPerUniverse(swapped.filter((c) => !isHidden(c, hide)))
  const covered = new Set(allowed.map((c) => firstsUniverse(c.franchise)))
  const list = [
    ...allowed,
    ...firstPerUniverse(swapped.filter((c) => isHidden(c, hide))).filter((c) => !covered.has(firstsUniverse(c.franchise))),
  ]
  firstsByHidden.set(key, list)
  return list
}

const UNIVERSE_FIRST_IDS = new Set(universeFirsts.map((c) => c.id))
setFranchiseFirstIds(UNIVERSE_FIRST_IDS)

/** The franchise firsts for the current hide boxes, for the tiles' label. */
export function franchiseFirstIds(hide: Hidden = {}): Set<string> {
  const list = hide.stickers || hide.oddballs || hide.cameos ? universeFirstsWithout(hide) : universeFirsts
  return new Set(list.map((c) => c.id))
}

/** The cards a tab shows. Only `universe` is computed rather than tagged. */
export function cardsInTab(tab: Tab, hide: Hidden = {}): Card[] {
  if (tab === 'universe') {
    return hide.stickers || hide.oddballs || hide.cameos ? universeFirstsWithout(hide) : universeFirsts
  }
  if (tab === 'pokemon') return hide.stickers || hide.oddballs || hide.cameos ? pokemonListWithout(hide) : pokemonList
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
 * Whether a stand-in takes the place of an entry that would itself be shown
 * with "No picture" off. If neither has a photograph, the character is out
 * of the list either way, so ticking a hide box never adds a card: Jibanyan
 * appeared only with "Hide oddballs" ticked, 753 against 754 (Joe, 13 Dec).
 */
function standsInForPictured(c: Card, depth = 0): boolean {
  if (depth > 4) return false
  return cards.some(
    (o) =>
      (o.cardInstead === c.id || o.ordinaryInstead === c.id || o.starringInstead === c.id) &&
      (hasPicture(o) || standsInForPictured(o, depth + 1)),
  )
}

/**
 * "Hide cards without pictures": a sticker or oddball with no photograph gives
 * way to the same character's next card of the other kind if that one has
 * been photographed,
 * so the character stays in the list. A card swapped in by one of the other
 * boxes stays too, photographed or not, for the same reason.
 */
export function withPictures(list: Card[], hide: Hidden = {}): Card[] {
  return list.flatMap((c) => {
    if (hasPicture(c) || (isStandIn(c) && !c.dex && standsInForPictured(c))) return [c]
    /* An oddball with no photograph gives way the same way a sticker does.
       It used to just drop out, so Dorothy (1925 arcade card, no photo yet)
       was in the list only with "Hide oddballs" ticked (Joe, 12 Dec 2026). */
    const next = c.sticker ? c.cardInstead : c.oddball ? c.ordinaryInstead : c.cameo ? c.starringInstead : undefined
    const instead = next ? cards.find((x) => x.id === next) : undefined
    if (instead && isHidden(instead, hide)) {
      const replacement = standInFor(instead, hide) ?? instead
      return [c.dex ? { ...replacement, dex: c.dex } : replacement]
    }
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
  nameWords: string[]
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
  /* Typos are forgiven only in names: a character's and a franchise's.
     Against the whole set description, "iron" was a typo away from "wrong"
     and "front", which put Porky Pig and Mario under it (Joe, 13 Dec). */
  const named = normalise([card.character, card.franchise, getUniverse(card.franchise)].join(' '))
  const built = {
    plain,
    compact: plain.replace(/ /g, ''),
    words: [...new Set(plain.split(' '))],
    nameWords: [...new Set(named.split(' '))],
  }
  HAYSTACKS.set(card.id, built)
  return built
}

/* "spiderman" finds "Spider-Man": the query run together, matched against
   the text with optional spaces between letters, but only from the start of
   a word, so letters from the ends of neighbouring words never join up. */
const RUN_TOGETHER = new Map<string, RegExp>()
function runTogether(plain: string, compact: string): boolean {
  let re = RUN_TOGETHER.get(compact)
  if (!re) {
    re = new RegExp('(?:^| )' + [...compact].map((ch) => ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join(' ?'))
    RUN_TOGETHER.set(compact, re)
  }
  return re.test(plain)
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

function wordMatches(token: string, word: string, fuzzy = true): boolean {
  if (word.startsWith(token)) return true
  // A typo rarely changes the first letter, and allowing it lets almost any
  // short word match: "iron" and "wrong".
  if (!fuzzy || token.length < 4 || token[0] !== word[0]) return false
  const limit = token.length >= 8 ? 2 : 1
  // Against the whole word, and against its start, so a typo still matches
  // while the rest of the word has not been typed yet.
  return (
    distance(token, word, limit) <= limit ||
    (word.length > token.length && distance(token, word.slice(0, token.length), limit) <= limit)
  )
}

/**
 * A small vocabulary for searching by idea rather than by name: "jedi"
 * finds Luke and Yoda, "villain" finds Darth Vader and the Joker, "spidey"
 * finds Spider-Man (Joe, 13 Dec). Written by hand in search-concepts.json,
 * so it works offline and says exactly what it will find.
 */
/* A name starting with "@" stands for every character of that franchise,
   so a studio ("naughty dog": "@Uncharted", "@The Last of Us"...) takes in
   new entries without being edited. */
const FRANCHISE_PEOPLE = new Map<string, string[]>()
for (const c of cards) {
  const list = FRANCHISE_PEOPLE.get(c.franchise) ?? []
  if (!list.includes(c.character)) list.push(c.character)
  FRANCHISE_PEOPLE.set(c.franchise, list)
}
const CONCEPT_MAP: Map<string, Set<string>> = new Map(
  Object.entries(CONCEPTS as Record<string, string[]>).map(([k, v]) => [
    normalise(k),
    new Set(v.flatMap((n) => (n.startsWith('@') ? (FRANCHISE_PEOPLE.get(n.slice(1)) ?? []) : [n]))),
  ]),
)
const CONCEPT_CACHE = new Map<string, Map<string, number> | null>()

/**
 * The characters an idea stands for. Takes a plural or a singular
 * ("villains", "avenger"), and the start or end of a group's name, so
 * "rebel" finds the Rebel Alliance and "stark" finds House Stark.
 */
function conceptFor(q: string): Map<string, number> | null {
  if (CONCEPT_CACHE.has(q)) return CONCEPT_CACHE.get(q)!
  const forms = new Set([q, q.replace(/es$/, ''), q.replace(/s$/, ''), q.replace(/ies$/, 'y'), `${q}s`])
  // Each name with its place in the list, which is written most relevant first.
  let hit: Map<string, number> | null = null
  if (q.length >= 3) {
    for (const [key, names] of CONCEPT_MAP) {
      const words = key.split(' ')
      const match = [...forms].some(
        (f) => key === f || (words.length > 1 && f.length >= 4 && (key.startsWith(`${f} `) || key.endsWith(` ${f}`))),
      )
      if (match) {
        hit ??= new Map()
        for (const n of names) if (!hit.has(n)) hit.set(n, hit.size)
      }
    }
  }
  CONCEPT_CACHE.set(q, hit)
  return hit
}

/** Whether a card matches what was typed. */
export function matchesSearch(card: Card, query: string): boolean {
  const q = normalise(query)
  if (!q) return true
  if (conceptFor(q)?.has(card.character)) return true
  const h = haystack(card)
  /* A number is matched as a whole number. Compacting the text runs numbers
     together, so "025" was finding Dewott, whose "502 502" squeezes to
     "502502". "25" and "025" both find Pikachu. */
  if (/^[0-9]+$/.test(q)) {
    const n = String(Number(q))
    return h.words.some((w) => w === q || (/^[0-9]+$/.test(w) && String(Number(w)) === n))
  }
  // Anywhere in a name ("chu" finds Pikachu); elsewhere only from the start
  // of a word, so "iron" does not find "environment" in a set description.
  if (normalise(card.character).includes(q) || ` ${h.plain}`.includes(` ${q}`)) return true
  const compact = q.replace(/ /g, '')
  if (compact.length >= 2 && runTogether(h.plain, compact)) return true
  const exact = q.split(' ').every((token) => h.words.some((word) => wordMatches(token, word, false)))
  if (exact) return true
  /* The hard rule (Joe, 13 Dec): allowing for a typo is a fallback. It runs
     only when nothing in the collection holds the words as typed, so a real
     word never brings in look-alikes ("iron" found "wrong" and "front"). */
  if (anyExact(q)) return false
  return q.split(' ').every(
    (token) => h.words.some((word) => wordMatches(token, word, false)) || h.nameWords.some((word) => wordMatches(token, word)),
  )
}

/** Whether any card matches the query without allowing for a typo. */
const EXACT_CACHE = new Map<string, boolean>()
function anyExact(q: string): boolean {
  const known = EXACT_CACHE.get(q)
  if (known !== undefined) return known
  const tokens = q.split(' ')
  const compact = q.replace(/ /g, '')
  const concept = conceptFor(q)
  const hit = cards.some((card) => {
    if (concept?.has(card.character)) return true
    const h = haystack(card)
    if (normalise(card.character).includes(q) || ` ${h.plain}`.includes(` ${q}`)) return true
    if (compact.length >= 2 && runTogether(h.plain, compact)) return true
    return tokens.every((token) => h.words.some((word) => wordMatches(token, word, false)))
  })
  if (EXACT_CACHE.size > 500) EXACT_CACHE.clear()
  EXACT_CACHE.set(q, hit)
  return hit
}

/**
 * How well a card matches, for ordering search suggestions. Lower is better;
 * -1 is no match. A card found only by the typo-tolerant comparison comes
 * last (Joe, 13 Dec), after every card that holds the words as typed.
 *   0 the whole name, 0.5 whole words of it, 1 the start of the name,
 *   1.5 the start of a word in it, 2 anywhere in it, 2.5 a character the
 *   vocabulary lists for that idea, 3 the franchise, set or Pokédex
 *   details hold it, 4 found only by allowing for a typo.
 */
export function searchTier(card: Card, query: string): number {
  if (!matchesSearch(card, query)) return -1
  const q = normalise(query)
  const name = normalise(card.character)
  const words = name.split(' ')
  if (name === q) return 0
  // A whole word beats the start of one: "zoro" is Roronoa Zoro, not Zoroark.
  if (name.startsWith(`${q} `) || words.includes(q)) return 0.5
  if (name.startsWith(q)) return 1
  if (words.some((w) => w.startsWith(q))) return 1.5
  if (name.includes(q) || name.replace(/ /g, '').includes(q.replace(/ /g, ''))) return 2
  // An idea's characters come after names that hold the words, in the
  // order the vocabulary lists them.
  const place = conceptFor(q)?.get(card.character)
  if (place !== undefined) return 2.5 + place / 1000
  const h = haystack(card)
  if (/^[0-9]+$/.test(q) || ` ${h.plain}`.includes(` ${q}`)) return 3
  const compact = q.replace(/ /g, '')
  if (compact.length >= 2 && runTogether(h.plain, compact)) return 3
  if (q.split(' ').every((t) => h.words.some((w) => w.startsWith(t)))) return 3
  return 4
}

/**
 * How iconic a card is: would most people recognise the character? Built by
 * scripts/fame/score.mjs from how many Wikipedia languages cover the
 * character, how often the article is read, and how famous the franchise is
 * (Joe, 13 Dec). Orders the "Most iconic" sort and breaks ties in search.
 *
 * A character added since the scores were last built gets an estimate from
 * their franchise alone, scored as a character without an article of their
 * own would be. The famous characters are already on the site, so a new one
 * is most likely lesser known, and lands in the lower half; re-running
 * scripts/fame/build.mjs and score.mjs gives them a real score.
 */
export function iconicScore(card: Card): number {
  const s = fameData.cards[card.id as keyof typeof fameData.cards] as number | undefined
  if (s !== undefined) return s
  const f = universeFame(getUniverse(card.franchise))
  return Math.min(3.2, 0.42 * f) + 0.25 * f
}

/** How famous a franchise is by its own article, for the Trading Card
    Games list, where each entry stands for its game. */
export function franchiseFame(franchise: string): number {
  return (fameData.franchises[franchise as keyof typeof fameData.franchises] as number | undefined) ?? 0
}

/** How famous a franchise or universe is, for the Franchise Firsts list. */
export function universeFame(universe: string): number {
  return (fameData.universes[universe as keyof typeof fameData.universes] as number | undefined) ?? 0
}

/**
 * The "Most iconic" order.
 *
 * Franchise Firsts ranks the franchise, Trading Card Games ranks the game,
 * and the other lists rank the character. A tie goes to the earlier card.
 * The Hall of Fame is the first 100 cards in this order, so the two cannot
 * drift apart.
 */
export function compareMostIconic(a: Card, b: Card, tab: Tab): number {
  return (
    (tab === 'universe' ? universeFame(getUniverse(b.franchise)) - universeFame(getUniverse(a.franchise)) : 0) ||
    (tab === 'tcg' ? franchiseFame(b.franchise) - franchiseFame(a.franchise) : 0) ||
    iconicScore(b) - iconicScore(a) ||
    compareChronologically(a, b)
  )
}

export { getUniverse }

/** Search text in the same normal form the matcher uses. */
export const normaliseQuery = normalise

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
  rookies: 'The first card ever printed, for every character.',
  universe: 'The rookie card of each franchise ("Star Wars Rookie Card").',
  tcg: 'The first card of each trading card game.',
  pokemon: 'The first card of all 1,025 Pokémon.',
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
  'related-only': 'Related card',
  'starring-only': 'First card they are the subject of',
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
  'related-only': 'Related card',
  'starring-only': 'First card they are the subject of',
  media: 'Media',
  tcg: 'Card Games',
  rookies: 'Rookies',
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

/* ---------------------------------------------------------------------------
   Headshots
   --------------------------------------------------------------------------- */


const HEADS = new Set<string>(HEAD_IDS)

/**
 * Which file a face is served from. Cards of one character often carry the
 * same picture, so the build keeps one copy of each and the rest point at it:
 * head-shares.json pairs positions in heads.json, and is written before every
 * build by scripts/split-details.mjs. In development every card has its own.
 */
const SHARED = new Map<string, string>(
  import.meta.env.PROD
    ? Object.entries(HEAD_SHARES as Record<string, number>).map(([from, to]) => [
        HEAD_IDS[Number(from)],
        HEAD_IDS[to],
      ])
    : [],
)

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
  return id && HEADS.has(id) ? `${import.meta.env.BASE_URL}cards/heads/${SHARED.get(id) ?? id}.webp` : null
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
export const isPokemonTcg = (c: Pick<Card, 'setInfo'>) => !/^(Bandai|Amada|Meiji|Topsun|Top Seika|Nintendo|Topps|Nissui)\b/.test(c.setInfo)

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
  const key = `${!!hide.stickers}/${!!hide.oddballs}/${!!hide.cameos}`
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

// Keep former selections reachable without scanning the whole catalogue for each tile.
const historicalCards = cards.filter((c) => c.categories.includes('related-only'))

/**
 * The other entries for the same character, for the entry's own page: a
 * sticker points at the first card that is not one, an oddball at the first
 * ordinary card, and each of those back at what it stands in for.
 */
export function cardPairs(card: Card): { label: string; card: Card }[] {
  const out: { label: string; card: Card }[] = []
  const add = (label: string, other?: Card) => {
    /* A card that is both an oddball and a cameo often has one stand-in for
       both. Name it once. */
    if (other && !out.some((o) => o.card.id === other.id)) out.push({ label, card: other })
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
  if (card.cameo) {
    add('First card they are the subject of', cards.find((c) => c.id === card.starringInstead))
  }
  if (card.categories.includes('starring-only')) {
    add('Earlier, a cameo', cards.find((c) => c.starringInstead === card.id && !c.categories.includes('related-only')))
  }
  if (card.categories.includes('ordinary-only')) {
    const earlier = cards.filter((c) => c.ordinaryInstead === card.id && !c.categories.includes('related-only'))
    const odd = earlier.find((c) => !isStandIn(c)) ?? earlier[0]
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
  // Keep provisional Pokémon entries linked to their first game cards.
  if (card.estimatedYear && card.categories.includes('pokemon')) {
    add('First Pokémon Card Game card', cards.find((c) => c.character === card.character && c.categories.includes('pokemon-tcg')))
  } else if (card.categories.includes('pokemon-tcg')) {
    add('Provisional first card', cards.find((c) => c.estimatedYear && c.character === card.character && c.categories.includes('pokemon')))
  }
  const related = card.categories.includes('related-only')
  if (related || card.categories.includes('rookies') || card.categories.includes('pokemon')) {
    for (const other of related ? cards : historicalCards) {
      if (other.id === card.id || other.franchise !== card.franchise || other.character !== card.character) continue
      if (other.categories.includes('related-only')) add('Related card', other)
      else if (related && !isStandIn(other)) add('First of any kind', other)
    }
  }
  return out
}

/** Whether the entry's note is an open question rather than an explanation. */
export const hasOpenQuestion = (c: Pick<Card, 'note' | 'noteKind'>) =>
  Boolean(c.note) && c.noteKind !== 'info'


/** "#025", the way the Pokédex prints it. */
export const dexNumber = (d: DexEntry) => `#${String(d.no).padStart(3, '0')}`
