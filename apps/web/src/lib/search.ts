import { franchiseLabel } from './franchiseLabel'
import CONCEPTS from '../data/search-concepts.json'
import { getUniverse } from './universes'
import type { Card } from './cardBasics'

export type SearchCard = Pick<Card, 'id' | 'character' | 'franchise' | 'setInfo' | 'year' | 'estimatedYear' | 'image' | 'dex' | 'categories'>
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
    .normalize('NFC')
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
    .replace(/[^a-z0-9\u3040-\u30ff\u4e00-\u9fff\uac00-\ud7a3]+/g, ' ')
    .trim()

export const normaliseQuery = normalise

export function createSearch(cards: SearchCard[]) {
  interface Haystack {
    plain: string
    compact: string
    nameWords: string[]
    words: string[]
  }

  const HAYSTACKS = new Map<string, Haystack>()

  /** Built once per card, the first time it is searched. */
  function haystack(card: SearchCard): Haystack {
    // A printed card and its Pokédex view share an id but have different tokens.
    const key = card.dex ? 'dex:' + card.id : card.id
    const cached = HAYSTACKS.get(key)
    if (cached) return cached
    const parts = [card.character, franchiseLabel(card.franchise), franchiseLabel(getUniverse(card.franchise)), card.setInfo]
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
    HAYSTACKS.set(key, built)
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
    // A complete Chinese name can be one or two characters, e.g. 魈 or 敖丙.
    if (q.length < 3 && /^[\u4e00-\u9fff\uac00-\ud7a3]+$/.test(q)) {
      const names = CONCEPT_MAP.get(q)
      if (names) hit = new Map([...names].map((name, index) => [name, index]))
    } else if (q.length >= 3) {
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
  function matchesSearch(card: SearchCard, query: string): boolean {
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
  function searchTier(card: SearchCard, query: string): number {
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

  return { matchesSearch, searchTier, conceptFor }
}
