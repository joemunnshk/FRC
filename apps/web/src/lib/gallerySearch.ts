import { TAB_IDS, type Tab, type View } from './cardBasics'

/*
 * The gallery's query string: what it may hold, and its defaults.
 *
 * Kept apart from the gallery page because the route table imports this to
 * validate every URL, and anything the route table imports is in the script
 * every page loads. In the old routes/index.tsx it pulled the whole collection into
 * card pages that never show a list. Nothing here needs card data. The
 * Pokédex filters are only length-checked here; the page checks them
 * against the Pokédex itself before using them.
 */

const shortString = (v: unknown): string | undefined =>
  typeof v === 'string' && v.length <= 40 ? v : undefined

export type SortKey =
  | 'oldest'
  | 'newest'
  | 'revenue'
  | 'iconic'
  | 'iconic-low'
  | 'name'
  | 'price-high'
  | 'price-low'
  | 'pop-high'
  | 'pop-low'
  | 'dex'

export const TABS: Tab[] = TAB_IDS
export const SORT_KEYS: SortKey[] = [
  'oldest',
  'newest',
  'revenue',
  'iconic',
  'iconic-low',
  'name',
  'price-high',
  'price-low',
  'pop-high',
  'pop-low',
  'dex',
]

export const VIEWS: View[] = ['gallery', 'checklist']

/** The tab the site opens on. Must be a member of TABS. */
export const DEFAULT_TAB: Tab = 'rookies'

/** Rookies open on the characters everyone knows (Joe, 20 Dec 2026). */
export const DEFAULT_SORT: Record<Tab, SortKey> = {
  universe: 'oldest',
  tcg: 'oldest',
  rookies: 'iconic',
  // The Pokédex's own order is the one every player already knows.
  pokemon: 'dex',
}


/**
 * The gallery's state lives in the URL.
 *
 * Every control on this page was useState, so the list a reader was looking
 * at had no address. Opening a card and pressing back returned them to the
 * default tab on the default sort — still scrolled to where their own list
 * had been, now showing somebody else's. A filtered list could not be
 * linked, bookmarked or reopened in a second tab either.
 *
 * Defaults are never written to the query string, so the bare URL stays bare.
 */
export type GallerySearch = {
  tab?: Tab
  q?: string
  universe?: string
  sort?: SortKey
  view?: View
  /** The card open over the grid, if one is. */
  card?: string
  /** Pokémon only: generation, region and type, in place of universe. */
  gen?: string
  region?: string
  type?: string
  /** Pokémon only: true shows each Pokémon's first Pokémon Card Game card. */
  tcg?: true
  /** Every list: true swaps each sticker for the first card that is not one. */
  cards?: true
  /** Every list: true swaps each menko or telephone card for an ordinary one. */
  odd?: true
  /** Every list: true swaps each cameo for the first card the character stars on. */
  cameo?: true
  /** Every list: true also shows entries with no photograph, hidden by default. */
  nopics?: true
  /** Every list: true shows only the Hall of Fame set. */
  hall?: true
}

/** A tickbox in the query string. */
export const isOn = (v: unknown): true | undefined =>
  v === true || v === 'true' || v === '1' || v === 1 ? true : undefined

/** A query string is user input: take a value only if it is one we issue. */
export function oneOf<T extends string>(value: unknown, allowed: readonly T[]): T | undefined {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : undefined
}

/**
 * Drops anything sitting at its default, so the query string carries only
 * what a reader actually changed. The default sort depends on the tab, so the
 * shared route validator must preserve valid sorts until the path is known.
 */
export function withoutDefaults(s: GallerySearch, pathTab?: Tab): GallerySearch {
  const tab = s.tab ?? pathTab
  const out: GallerySearch = {}
  if (s.tab && s.tab !== DEFAULT_TAB) out.tab = s.tab
  if (s.q) out.q = s.q
  if (s.universe && s.universe !== 'All') out.universe = s.universe
  if (s.gen) out.gen = s.gen
  if (s.region) out.region = s.region
  if (s.type) out.type = s.type
  if (s.tcg) out.tcg = true
  if (s.cards) out.cards = true
  if (s.odd) out.odd = true
  if (s.cameo) out.cameo = true
  if (s.nopics) out.nopics = true
  if (s.hall) out.hall = true
  if (s.sort && (!tab || s.sort !== DEFAULT_SORT[tab])) out.sort = s.sort
  if (s.view && s.view !== 'gallery') out.view = s.view
  if (s.card) out.card = s.card
  return out
}


/** Shared by this route and the /$list routes, which render the same page. */
export const gallerySearch = (search: Record<string, unknown>): GallerySearch =>
  withoutDefaults({
    /* Kept only so a link made before the lists became paths still
       resolves. The component reads the path, sees a legacy parameter and
       replaces the URL with the path it means. */
    tab: oneOf(search.tab, TABS),
    // Longer than the longest set name in the database.
    q: typeof search.q === 'string' ? search.q.slice(0, 100) : undefined,
    universe: typeof search.universe === 'string' ? search.universe : undefined,
    gen: shortString(search.gen),
    region: shortString(search.region),
    type: shortString(search.type),
    tcg: isOn(search.tcg),
    cards: isOn(search.cards),
    odd: isOn(search.odd),
    cameo: isOn(search.cameo),
    nopics: isOn(search.nopics),
    hall: isOn(search.hall),
    sort: oneOf(search.sort, SORT_KEYS),
    view: oneOf(search.view, VIEWS),
    /* The card being read without leaving the gallery. It is a search
       param rather than a route because the grid has to stay mounted
       underneath — that is the whole feature — and because it makes the
       state shareable and undoable with the back button for free. The
       card's own page at /cards/<id> is still the canonical URL, still
       prerendered, and is what the overlay's own link offers. */
    card: typeof search.card === 'string' ? search.card.slice(0, 80) : undefined,
  })


