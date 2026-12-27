import { thumbSrc } from '../lib/cardImages'
import {
  Link,
  useNavigate,
  useRouterState,
  useSearch,
} from '@tanstack/react-router'
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import RULES from '../data/method-rules.json'
import SIDEWAYS from '../data/sideways.json'
import { headlinePrice } from '../lib/cardBasics'
import { createPortal, flushSync } from 'react-dom'
import {
  cards,
  cardsInTab,
  franchiseFirstIds,
  withPictures,
  pokemonListTcg,
  cardStatus,
  TAB_LABELS,
  TAB_BLURBS,
  compareChronologically,
  compareMostIconic,
  priceValue,
  listPrice,
  headSrc,
  popValue,
  isUniverseFirst,
  listFromPath,
  listPath,
  GENERATIONS,
  REGIONS,
  TYPES,
  dexArt,
  dexNumber,
  fold,
  matchesSearch,
  searchTier,
  iconicScore,
  type Tab,
  type View,
  type Card,
  type CardStatus,
} from '../lib/cards'
import { useEasterEggs, type Egg } from '../lib/eggs'
import { hallOfFameCards } from '../lib/hallOfFame'
import { cardContext, ref as cardRef } from '../lib/cardContext'
import {
  DEFAULT_SORT,
  DEFAULT_TAB,
  SORT_KEYS,
  TABS,
  oneOf,
  withoutDefaults,
  type GallerySearch,
  type SortKey,
} from '../lib/gallerySearch'
import { CardDetail } from './CardDetail'
import { Hero } from './Hero'
import { retryImage } from '../lib/retryImage'
import type { FullCard } from '../lib/cardDetails'

/**
 * The first rows of another list's pictures, fetched before they are needed.
 *
 * Switching to Pokémon used to show a grid of empty frames for a moment
 * while its pictures loaded (Joe, 13 Dec). Every list page is prerendered, so
 * its HTML already names the pictures at the top of the list in order: read
 * the first ones from there and load them into the browser's cache, once,
 * while the reader is still looking at the current list. A switch then waits
 * for them (briefly, never more than a third of a second) so the new list
 * arrives with its pictures already in place.
 */
/** How many characters each universe has on Rookies, for ordering Franchise Firsts. */
const ROOKIES_PER_UNIVERSE = new Map<string, number>()
for (const c of cards) {
  if (!c.categories.includes('rookies')) continue
  const u = getUniverse(c.franchise)
  ROOKIES_PER_UNIVERSE.set(u, (ROOKIES_PER_UNIVERSE.get(u) ?? 0) + 1)
}

const WARM_TILES = 18
const warmed = new Map<string, Promise<void>>()
function warmList(path: string): Promise<void> {
  let job = warmed.get(path)
  if (job) return job
  job = fetch(path)
    .then((r) => (r.ok ? r.text() : ''))
    .then((html) => {
      const at = html.indexOf('class="card-tile')
      if (at < 0) return
      const srcs = [...html.slice(at).matchAll(/<img[^>]*?src="([^"]+)"/g)]
        .map((m) => m[1].replace(/&amp;/g, '&'))
        .filter((src) => src.includes('/cards/thumbs/') || src.includes('/cards/pokemon/'))
        .slice(0, WARM_TILES)
      return Promise.all(
        srcs.map(
          (src) =>
            new Promise<void>((done) => {
              const img = new Image()
              img.onload = img.onerror = () => done()
              img.src = src
            }),
        ),
      ).then(() => undefined)
    })
    .catch(() => undefined)
  warmed.set(path, job)
  return job
}

/**
 * A list draws its first cards and a Show more button, rather than all 1,100
 * at once (Joe, 20 Dec 2026). Both numbers fill whole rows at 2, 3, 4, 5 and
 * 6 across.
 */
const FIRST_TILES = 60
const MORE_TILES = 120
const SHOWN_KEY = 'frc-shown'
/** How far each list has been opened, so Back finds the card you left. */
let shownByList: Record<string, number> = {}

const NO_CARD_LABEL: Record<CardStatus, string> = {
  named: 'Photograph still to come',
  unidentified: 'No card identified yet',
  none: 'No card ever released',
}

import { getCardDisplay } from '../lib/cardDisplay'
import { firstsUniverse, getUniverse } from '../lib/universes'
import { listTitle, NOT_FOUND_TITLE, usePageTitle } from '../lib/pageTitle'
import { rememberList } from '../lib/backToList'
import { phoneJump } from '../lib/phoneJump'

/* Three absences, and saying the wrong one is a lie about the franchise.
   Knuckles has a 1994 Panini sticker named in his own set line; what he has
   not got is a photograph of it. Totoro has neither — but Ghibli did licence
   telephone cards, so "never released" would be false of him too. Calvin and
   Hobbes is the only kind this collection can state flatly. */
/**
 * A Pokémon whose first card has not been found yet.
 *
 * It is in the list so the list is the whole Pokédex, and it has to look
 * like it belongs there without pretending to be a card. So the frame shows
 * the official artwork, not a photograph, and says outright that no card has
 * been identified; the line that carries a set name on every other tile
 * carries its region and types instead, and the price reads as nothing.
 *
 * There is no page to open, so on a desktop it opens the big view and
 * on a phone it does nothing: everything it knows is already on the tile.
 */
function DexTile({
  card,
  onOpen,
}: {
  card: Card
  onOpen: () => void
}) {
  const d = card.dex!
  return (
    <button
      type="button"
      className="card-tile dex-tile"
      onClick={() => {
        if (window.matchMedia('(min-width: 1024px)').matches) onOpen()
      }}
    >
      <div className="tile-thumb">
        <img
          className="dex-art"
          src={dexArt(card)!}
          alt={d.name}
          width={240}
          height={240}
          loading="lazy"
          decoding="async"
        />
        <span className="dex-uncarded">First card not yet identified</span>
      </div>
      <div className="card-tile-info">
        <div className="franchise">
          <span className="franchise-name">{dexNumber(d)}</span>
          <span className="tile-year">Gen {d.gen}</span>
        </div>
        <h2 className="tile-name">
          <span>{d.name}</span>
        </h2>
        <div className="tile-set">
          {d.region} · {d.types.join(' / ')}
        </div>
        <div className="tile-value">
          <span className="price-none">No recorded sales</span>
        </div>
      </div>
    </button>
  )
}

/**
 * The round headshot before a character's name.
 *
 * Decorative: the name beside it says who it is, so it is hidden from
 * assistive tech and carries an empty alt. Lazy and async, and sized in the
 * markup, because there are up to 294 of them on one page and none of them
 * is the reason the page exists.
 */
function Head({ card, reserve = false }: { card: Card; reserve?: boolean }) {
  const src = headSrc(card)
  if (!src) return reserve ? <span className="head head-empty" aria-hidden="true" /> : null
  return (
    <img
      className="head"
      src={src}
      alt=""
      aria-hidden="true"
      width={28}
      height={28}
      loading="lazy"
      decoding="async"
    />
  )
}

/**
 * Whatever an easter egg needs on the page: a line of text, a swarm of
 * fireflies, or one card that is not a card.
 */
function EggStage({ egg }: { egg: Egg | null }) {
  if (!egg) return null
  return (
    <>
      {egg.cls === 'egg-joel' && (
        <div aria-hidden="true">
          {Array.from({ length: 16 }, (_, i) => (
            <span
              key={i}
              className="egg-firefly"
              style={
                {
                  left: `${6 + ((i * 97) % 88)}%`,
                  animationDelay: `${(i % 8) * 170}ms`,
                  '--drift': `${((i % 5) - 2) * 26}px`,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}

      {egg.panel === 'joe' && (
        <div className="egg-joe-card" role="img" aria-label="Joe Munns, rookie card">
          <div className="egg-joe-art">
            <span className="egg-joe-mark">FRC</span>
            <span className="egg-joe-sub">One of one</span>
          </div>
          <div className="egg-joe-info">
            <div className="franchise">
              <span>Fictional Rookie Cards</span>
              <span>2026</span>
            </div>
            <h2>Joe Munns</h2>
            <p>
              Built this because nobody had written down which card came first. Hong Kong, by way of
              London. No print run, no grader, no population report.
            </p>
            <span className="tile-value">No comparable sale</span>
          </div>
        </div>
      )}

      {egg.say && (
        <div className="egg-toast" role="status">
          <span>{egg.say}</span>
          {egg.link && <Link to={egg.link.to}>{egg.link.label} →</Link>}
        </div>
      )}
    </>
  )
}

/** A tickbox with an (i) that explains it, in the definition page's words. */
function TickRow({
  id,
  label,
  open,
  onToggle,
  children,
  body,
  rowClass,
}: {
  id: string
  label: string
  open: boolean
  onToggle: (id: string | null) => void
  children: React.ReactNode
  /** Text in place of the method page's filter rule, as on Collections. */
  body?: React.ReactNode
  rowClass?: string
}) {
  const help = RULES.filters.find((f) => f.id === id) ?? { body: '', link: undefined as string | undefined }
  /* Shown while the pointer is over the (i) or the text, and kept open by a
     click until the next click elsewhere (Joe, 13 Dec). The text is placed
     against the window, not the row: the switch strip folds away by
     clipping its overflow, and a box hanging below it was clipped with it,
     so pressing the (i) appeared to do nothing. */
  const [hover, setHover] = useState(false)
  const leaveTimer = useRef<number | undefined>(undefined)
  const btnRef = useRef<HTMLButtonElement>(null)
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null)
  const shown = open || hover
  useLayoutEffect(() => {
    if (!shown) return
    const place = () => {
      const b = btnRef.current?.getBoundingClientRect()
      if (!b) return
      const width = Math.min(304, window.innerWidth - 16)
      const left = Math.max(8, Math.min(b.left + b.width / 2 - width / 2, window.innerWidth - width - 8))
      setPos({ top: b.bottom + 8, left })
    }
    place()
    window.addEventListener('scroll', place, { passive: true })
    window.addEventListener('resize', place)
    return () => {
      window.removeEventListener('scroll', place)
      window.removeEventListener('resize', place)
    }
  }, [shown])
  const enter = () => {
    window.clearTimeout(leaveTimer.current)
    if (window.matchMedia('(hover: hover)').matches) setHover(true)
  }
  const leave = () => {
    window.clearTimeout(leaveTimer.current)
    leaveTimer.current = window.setTimeout(() => setHover(false), 120)
  }
  return (
    <div className={rowClass ?? `tick-row${id === 'tcg' ? ' tick-row-apart' : ''}`} data-tick={id}>
      {children}
      <button
        ref={btnRef}
        type="button"
        className={`tick-info${open ? ' is-pinned' : ''}`}
        aria-label={`About “${label}”`}
        aria-expanded={shown}
        aria-controls={`tick-tip-${id}`}
        onPointerEnter={enter}
        onPointerLeave={leave}
        onFocus={enter}
        onBlur={leave}
        onClick={() => {
          setHover(false)
          onToggle(open ? null : id)
        }}
      >
        <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
          <circle cx="8" cy="8" r="6.6" fill="none" stroke="currentColor" strokeWidth="1.3" />
          <path d="M8 7.2v4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="8" cy="4.9" r="0.95" fill="currentColor" />
        </svg>
      </button>
      <div
        id={`tick-tip-${id}`}
        role="tooltip"
        className="tick-tip"
        hidden={!shown || !pos}
        style={pos ? { position: 'fixed', top: pos.top, left: pos.left, right: 'auto' } : undefined}
        onPointerEnter={enter}
        onPointerLeave={leave}
      >
        {body ?? help.body}
        {!body && help.link && (
          <Link to="/contribute/" className="tick-tip-link">
            {help.link}
          </Link>
        )}
      </div>
    </div>
  )
}


/* A ?card= link is going to need the prose chunk, and asking for it from
   React's first effect put the request 60ms after the page was already
   interactive — long enough to watch the sheet open empty and then fill.
   Asked for here it goes out with the other chunks. Nothing is fetched on
   an ordinary visit, which is the whole reason the prose is a separate
   file. */
if (typeof window !== 'undefined') {
  const linked = new URLSearchParams(window.location.search).get('card')
  if (linked) void import('../lib/cardDetails').then((m) => m.loadDetail(linked).catch(() => {}))
}

/**
 * The router's navigate options, with `to` and `search` loosened.
 *
 * This page is the component for four routes, so the literal-union types the
 * router infers from a single `from` do not describe it. The runtime shape is
 * unchanged: these are the same strings and the same reducer.
 */
type Navigate = ReturnType<typeof useNavigate>
type NavArgs = Parameters<Navigate>[0]

/** The path without the site's base, whether or not the base is on it. */
function stripBase(pathname: string): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '')
  return base && pathname.startsWith(base) ? pathname.slice(base.length) || '/' : pathname
}

/**
 * What the search box suggests, per list. Nobody types Mario into the
 * Pokemon list, so each one offers names that are actually in it.
 */
const SEARCH_EXAMPLES: Record<Tab, string> = {
  rookies: 'Mario, Popeye…',
  universe: 'Disney, Marvel…',
  tcg: 'Magic, Yu-Gi-Oh!…',
  pokemon: 'Pikachu, Mewtwo…',
}


export function HomePage() {
  /* Not Route.useSearch(): this component is the page for four routes now
     (/, /$list, /$list/checklist and the legacy query-string form), and a
     route-bound hook throws on every match that is not its own. They all
     validate with the same gallerySearch, so the shape is the same. */
  const params = useSearch({ strict: false }) as GallerySearch
  const navigate = useNavigate()

  /**
   * Every value is re-checked here rather than trusted. The router calls
   * validateSearch, but the object it hands the component still carries the
   * raw query string, so `?tab=nonsense` would otherwise leave the gallery
   * with no list selected, no sort, and nothing in it.
   */
  /* Which list, and how to look at it, are the path. See listFromPath. */
  /* The router reports the path with the site's base already removed, so
     this is "/universe", not "/FRC/universe". The base is stripped anyway
     when it is there, because a prerendered page hydrates from the real
     document location before the router has normalised it. */
  /* The list comes from the page the router is actually drawing, never from
     the address bar. The address runs ahead of the page or lags behind it
     while a page change is under way: leaving for a card it already said
     /cards/..., and arriving from the Definition page it still said
     /method/, and both times this drew "No list by that name" for a frame
     (Joe, 13 Dec). The rendered match is the page on screen, always. */
  const pathname = useRouterState({ select: (s) => s.matches[s.matches.length - 1]?.pathname ?? '/' })
  const fromPath = listFromPath(stripBase(pathname))
  /* A name that is not a list: /FRC/nonsense matched the /$list route. This
     was the route's loader until the loader cost the page its server-rendered
     markup; the check is the same, it just happens during render. */
  const unknownList = fromPath === null
  const tab = fromPath?.tab ?? DEFAULT_TAB
  const view: View = 'gallery'
  usePageTitle(unknownList ? NOT_FOUND_TITLE : listTitle(tab, view))
  const sort = oneOf(params.sort, SORT_KEYS) ?? DEFAULT_SORT[tab]
  const urlQuery = typeof params.q === 'string' ? params.q.slice(0, 100) : ''
  /* Super Mario was folded into Nintendo (13 Dec); old links still land. */
  const requestedUniverse =
    typeof params.universe === 'string' ? (params.universe === 'Super Mario' ? 'Nintendo' : params.universe) : 'All'
  const gen = oneOf(params.gen, GENERATIONS)
  const region = oneOf(params.region, REGIONS)
  const dexType = oneOf(params.type, TYPES)
  const isPokemon = tab === 'pokemon'
  /* "Pokémon TCG only": game cards only. A Pokémon whose first card was a
     Bandai Carddass shows its first game card instead (Joe, 6 Dec 2026). */
  const tcgOnly = isPokemon && params.tcg === true
  /* "Hide stickers" (Joe, 9 Dec 2026). Pokémon TCG only already has none. */
  const cardsOnly = params.cards === true
  /* "Hide menko and phone cards" (Joe, 9 Dec 2026). */
  const noOddballs = params.odd === true
  /* "Hide cameos" (Joe, 12 Dec 2026). */
  const noCameos = params.cameo === true
  /* Hall of Fame: this list's first 100 cards in Most iconic order. */
  const hallOn = params.hall === true
  const hide = useMemo(
    () => ({ stickers: cardsOnly, oddballs: noOddballs, cameos: noCameos }),
    [cardsOnly, noOddballs, noCameos],
  )
  /* Entries with no photograph are hidden until a reader asks for them
     (Joe, 9 Dec 2026). Their pages and search-engine listings are unchanged. */
  const picturesOnly = params.nopics !== true
  const openCardId = typeof params.card === 'string' ? params.card : undefined
  const firstIds = useMemo(() => franchiseFirstIds(hide), [hide])

  /* How many tiles of this exact list are drawn. Each combination of filters
     keeps its own count, so a new search starts from its first cards. */
  const listKey = JSON.stringify([tab, { ...params, card: undefined }])
  const [shownMap, setShownMap] = useState(shownByList)
  const shown = shownMap[listKey] ?? FIRST_TILES
  const openTo = (count: number) => {
    shownByList = { ...shownByList, [listKey]: count }
    setShownMap(shownByList)
    try {
      sessionStorage.setItem(SHOWN_KEY, JSON.stringify(shownByList))
    } catch {
      /* Private mode: a reload starts from the first cards. */
    }
  }
  /* After a reload the count comes back before the first paint, so the
     browser's own scroll position still has a page long enough to land on. */
  useLayoutEffect(() => {
    if (Object.keys(shownByList).length) return
    try {
      const saved = JSON.parse(sessionStorage.getItem(SHOWN_KEY) ?? 'null')
      if (saved && typeof saved === 'object') {
        shownByList = saved
        setShownMap(saved)
      }
    } catch {
      /* Nothing saved. */
    }
  }, [])

  /* A link made before the lists became paths. Resolve it to the path it
     means and replace the URL, so the old form never shows in the bar and
     never gets shared on again. */
  useEffect(() => {
    if (!params.tab && !params.view) return
    const legacyTab = oneOf(params.tab, TABS) ?? DEFAULT_TAB
    const legacyView: View = 'gallery'
    navigate({
      to: listPath(legacyTab, legacyView),
      search: () => withoutDefaults({ ...params, tab: undefined, view: undefined }, legacyTab),
      replace: true,
      resetScroll: false,
    } as unknown as NavArgs)
  }, [params, navigate])

  /**
   * One writer for the whole toolbar.
   *
   * `replace` keeps a change out of the history stack: right for a keystroke,
   * wrong for a deliberate press of a tab, which back should undo. Every call
   * passes resetScroll: false, because a router navigation jumps to the top by
   * default — which would throw a reader up there on every letter they type.
   */
  function update(next: GallerySearch, opts?: { replace?: boolean }) {
    navigate({
      to: '.',
      search: (prev: GallerySearch) => withoutDefaults({ ...prev, ...next }, tab),
      replace: opts?.replace,
      resetScroll: false,
    } as unknown as NavArgs)
  }

  /**
   * The search box types against local state and writes to the URL a beat
   * later. A controlled input reading straight off the router drops
   * characters when the typing outruns the navigation.
   */
  const [search, setSearch] = useState(urlQuery)
  const searchRef = useRef<HTMLInputElement>(null)

  /**
   * Phones only: the dropdowns and tickboxes stay put away until the Filters
   * button opens them (Joe, 9 Dec 2026). Above 640px they always show, and
   * this does nothing.
   */
  const [showFilters, setShowFilters] = useState(false)
  /* The phone bottom bar's slot (routes/__root.tsx), for Filters and Random. */
  const [bottomSlot, setBottomSlot] = useState<HTMLElement | null>(null)
  useEffect(() => {
    setBottomSlot(document.getElementById('bottombar-slot'))
  }, [])

  /* On a phone the tickboxes are a dropdown beside Sort: stacked on the page
     they pushed the cards down by a row each. */
  const [showTicks, setShowTicks] = useState(false)
  const ticksRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!showTicks) return
    const away = (e: PointerEvent) => {
      if (!ticksRef.current?.contains(e.target as Node)) setShowTicks(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setShowTicks(false)
      ticksRef.current?.querySelector('button')?.focus()
    }
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('keydown', onKey)
    }
  }, [showTicks])


  /* The explanation opened by the (i) beside a tickbox. It holds a link, so
     it opens on a press and stays until the next one. */
  const [tickTip, setTickTip] = useState<string | null>(null)
  useEffect(() => {
    if (!tickTip) return
    const away = (e: PointerEvent) => {
      if (!(e.target as Element).closest?.('.tick-info, .tick-tip')) setTickTip(null)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setTickTip(null)
    }
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('keydown', onKey)
    }
  }, [tickTip])

  /* A search typed while scrolled far down shortens the list under you and
     leaves its results above the screen. Bring the top of the list up under
     the bars whenever the query changes and the list starts above view. */
  const prevQuery = useRef(urlQuery)
  useEffect(() => {
    if (prevQuery.current === urlQuery) return
    prevQuery.current = urlQuery
    const grid = document.querySelector<HTMLElement>('.card-grid:not(.is-hidden)') ?? document.querySelector<HTMLElement>('.empty-state')
    const bar = toolbarRef.current
    if (!grid || !bar) return
    const pinned = bar.getBoundingClientRect().bottom
    if (grid.getBoundingClientRect().top < pinned) {
      window.scrollTo({ top: grid.getBoundingClientRect().top + window.scrollY - pinned - 8 })
    }
  }, [urlQuery])

  // The URL changed from somewhere other than the box itself: back, forward,
  // a pasted link, or Reset all filters.
  useEffect(() => {
    setSearch(urlQuery)
  }, [urlQuery])

  useEffect(() => {
    if (search === urlQuery) return
    const timer = setTimeout(() => update({ q: search || undefined }, { replace: true }), 200)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, urlQuery])

  // "/" jumps to the search box, the way it does in every database UI.
  // "/" focuses the search box in the top bar (routes/__root.tsx).

  /* The checklist's column headers are sticky at the top of the viewport,
     which on a desktop is behind the sticky toolbar: scroll two rows and
     YEAR / CHARACTER / UNIVERSE / SET / VALUE disappear under it, in a
     328-row table where the whole point is knowing which column is which.
     The toolbar's height is not a constant — it reflows with the window and
     grows a line when a filter narrows the list — so it is measured rather
     than guessed, and published as a custom property the stylesheet reads.
     On a phone the toolbar is not sticky and the media query sets it back
     to zero. */
  const toolbarRef = useRef<HTMLDivElement>(null)
  const toolbarAnchor = useRef<HTMLDivElement>(null)
  /* The list definition opened by a tap on a pill's "i" (touch screens). */
  const [tipOpen, setTipOpen] = useState<Tab | null>(null)
  useEffect(() => {
    if (!tipOpen) return
    // Any other tap, or a scroll, puts it away.
    const close = (e: Event) => {
      if (e.type === 'pointerdown' && (e.target as Element).closest?.('.tab-info-hit')) return
      setTipOpen(null)
    }
    document.addEventListener('pointerdown', close)
    window.addEventListener('scroll', close, { passive: true })
    return () => {
      document.removeEventListener('pointerdown', close)
      window.removeEventListener('scroll', close)
    }
  }, [tipOpen])
  useEffect(() => {
    const el = toolbarRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const publish = () =>
      document.documentElement.style.setProperty(
        '--toolbar-h',
        `${Math.ceil(el.getBoundingClientRect().height)}px`,
      )
    publish()
    const ro = new ResizeObserver(publish)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  /* Easter eggs. Typed with nothing focused, or typed into the search box
     and entered — see lib/eggs.ts for why Enter rather than the typing. */
  const egg = useEasterEggs({
    scrollToCard: (id) => {
      const at = filtered.findIndex((c) => c.id === id)
      if (at >= shown) flushSync(() => openTo(FIRST_TILES + Math.ceil((at + 1 - FIRST_TILES) / MORE_TILES) * MORE_TILES))
      const el = document.querySelector<HTMLElement>(`a.card-tile[href$="/cards/${id}/"]`)
      if (!el) return
      el.scrollIntoView({ block: 'center', behavior: 'smooth' })
      el.classList.add('egg-found')
      setTimeout(() => el.classList.remove('egg-found'), 1800)
    },
    setSort: (next) => update({ sort: next as SortKey }),
    dearestCardId: () =>
      cards.reduce<{ id: string | null; v: number }>(
        (best, c) => {
          const v = priceValue(c) ?? -1
          return v > best.v ? { id: c.id, v } : best
        },
        { id: null, v: -1 },
      ).id,
  })

  /**
   * Random: one card from the list on screen, every entry equally likely,
   * and blind to the search box and filters, because Random is for finding
   * something you were not looking for. It never hands back the card already
   * open. On a desktop it opens the card's big view, which has its own URL
   * (?card=), so the browser's Back button walks back through the rolls.
   * On a phone it opens the card's page; a Pokémon with no first card has
   * no page, so the phone draw skips those.
   */
  /* Full entries already fetched, by id. The big view switches card only
     once the next one's full entry is here, so it draws in one go: switching
     first and filling in after drew a bare card that jumped a few frames
     later, which read as a flash (Joe, 13 Dec). A slow fetch falls back to
     switching anyway after 400ms. */
  const fullCache = useRef(new Map<string, FullCard>())
  const showToken = useRef(0)
  const showCard = useCallback(
    (id: string) => {
      const token = ++showToken.current
      if (fullCache.current.has(id)) {
        update({ card: id })
        return
      }
      const card = cards.find((c) => c.id === id)
      let done = false
      const go = () => {
        if (done || token !== showToken.current) return
        done = true
        update({ card: id })
      }
      if (card) {
        import('../lib/cardDetails')
          .then(({ loadFullCard }) => loadFullCard(card))
          .then((full) => {
            fullCache.current.set(id, full)
            go()
          })
          .catch(go)
      }
      setTimeout(go, card ? 400 : 0)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  const openRandom = useCallback(() => {
    const wide = window.matchMedia('(min-width: 1024px)').matches
    const all = cardsInTab(tab, hide)
    const list = picturesOnly ? withPictures(all, hide) : all
    /* Pokémon are left out unless the reader is looking at them: with a
       thousand of them, a roll would land on one most of the time (Joe,
       13 Dec). */
    const pokemonWanted = tab === 'pokemon' || requestedUniverse === 'Pokémon'
    const pool = (wide ? list : list.filter((c) => !c.virtual)).filter(
      (c) => pokemonWanted || (c.franchise !== 'Pokémon' && !c.categories.includes('pokemon')),
    )
    if (!pool.length) return
    let card = pool[Math.floor(Math.random() * pool.length)]
    if (openCardId && pool.length > 1) {
      while (card.id === openCardId) card = pool[Math.floor(Math.random() * pool.length)]
    }
    if (!wide) {
      rememberList()
      navigate({ to: '/cards/$cardId/', params: { cardId: card.id } })
      return
    }
    showCard(card.id)
  }, [openCardId, navigate, tab, requestedUniverse, hide, picturesOnly, showCard])

  /* The overlay: a whole card entry, over the grid, without leaving it.

     The grid stays mounted, so closing lands exactly where you were with no
     scroll restoration involved, and the pager inside swaps the card under
     the overlay instead of navigating. The content is components/CardDetail
     — the same component the card's own page renders, not a copy of it.

     The detail data is asked for here rather than imported, for the reason
     the card route asks for it: a static import would put 130KB of prose
     back into the home page's first load. */
  const [openCard, setOpenCard] = useState<FullCard | null>(null)
  useEffect(() => {
    if (!openCardId) {
      setOpenCard(null)
      return
    }
    const card = cards.find((c) => c.id === openCardId)
    /* A link to a card that is not in the database would leave an empty,
       dimmed screen. Drop the stale id and show the list. */
    if (!card) {
      update({ card: undefined }, { replace: true })
      return
    }
    /* A ?card= link shared to a phone would otherwise land on the gallery
       with the overlay suppressed and no sign of what was meant. Below the
       width where the overlay exists, the link resolves to the card's own
       page — which is the canonical URL for it anyway. */
    if (!window.matchMedia('(min-width: 1024px)').matches) {
      navigate({ to: '/cards/$cardId/', params: { cardId: card.id }, replace: true })
      return
    }
    let live = true
    import('../lib/cardDetails')
      .then(({ loadFullCard }) => loadFullCard(card))
      .then((full) => {
        fullCache.current.set(full.id, full)
        if (live) setOpenCard(full)
      })
      .catch(() => {
        // The standalone route offers a retry if the overlay cannot load.
        if (live) navigate({ to: '/cards/$cardId/', params: { cardId: card.id }, replace: true })
      })
    return () => {
      live = false
    }
  }, [openCardId, navigate])

  const closeCard = useCallback(() => {
    update({ card: undefined })
  }, [])

  /* Once the toolbar pins under the header, the Include switches and an
     empty count slot fold away below 1280px wide: pinned, they took up to
     41% of a 1024 x 768 window. They come back at the top of the list. */
  /* The list titles scroll away with the page; only the filters stay
     pinned (Joe, 13 Dec). The toolbar's sticky offset is lifted by the
     titles' height, so they pass under the header and the filters pin. */
  const tabsRowRef = useRef<HTMLDivElement | null>(null)
  useLayoutEffect(() => {
    const row = tabsRowRef.current
    const bar = toolbarRef.current
    if (!row || !bar) return
    const set = () => bar.style.setProperty('--tabs-h', `${row.offsetHeight}px`)
    set()
    const ro = new ResizeObserver(set)
    ro.observe(row)
    return () => ro.disconnect()
  }, [])

  /* A click anywhere in a dropdown's pill, its label included, opens the
     list, not only a click on the value (Joe, 13 Dec). */
  useEffect(() => {
    const bar = toolbarRef.current
    if (!bar) return
    const onClick = (e: MouseEvent) => {
      const t = e.target as Element
      if (t.closest('select')) return
      /* The switches too: a click in the box's own padding, outside the
         label, flips it, as a click on the word does. Not the (i). */
      const row = t.closest('.ticks .tick-row')
      if (row && !t.closest('.tick-info, .tick-tip, label')) {
        row.querySelector<HTMLInputElement>('input[type="checkbox"]')?.click()
        return
      }
      const pill = t.closest('.pill-select')
      const sel = pill?.querySelector('select')
      if (!sel) return
      e.preventDefault()
      sel.focus()
      try {
        sel.showPicker?.()
      } catch {
        /* Older browsers: the focus above is the fallback. */
      }
    }
    bar.addEventListener('click', onClick)
    return () => bar.removeEventListener('click', onClick)
  }, [])

  const sentinelRef = useRef<HTMLDivElement | null>(null)
  const [stuck, setStuck] = useState(false)
  useEffect(() => {
    const el = sentinelRef.current
    const bar = toolbarRef.current
    if (!el || !bar) return
    let frame = 0
    const check = () => {
      frame = 0
      /* Pinned once the toolbar has reached its sticky offset, the
         header's height, which is what its own `top` resolves to. */
      const pinAt = parseFloat(getComputedStyle(bar).top) || 0
      setStuck(el.getBoundingClientRect().top < pinAt - 1)
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(check)
    }
    check()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [])

  /* Keyboard focus belongs to the open entry: Tab must not walk the grid
     behind it (and scroll the hidden page), and closing returns focus to
     the tile that opened it. */
  const returnFocus = useRef<HTMLElement | null>(null)
  const sheetRef = useRef<HTMLDivElement | null>(null)
  const overlayOpen = Boolean(openCardId)
  useEffect(() => {
    if (!overlayOpen) return
    const active = document.activeElement
    returnFocus.current = active instanceof HTMLElement && active !== document.body ? active : null
    const behind = document.querySelectorAll<HTMLElement>('.skip-link, .topbar, .hero, .toolbar, .card-grid, .show-more, .site-foot, .back-top, .bottombar')
    behind.forEach((el) => el.setAttribute('inert', ''))
    sheetRef.current?.focus({ preventScroll: true })
    return () => {
      behind.forEach((el) => el.removeAttribute('inert'))
      const id = lastOpenId.current
      const tile = returnFocus.current?.closest('a.card-tile') ? returnFocus.current : null
      const target =
        (id && document.querySelector<HTMLElement>(`a.card-tile[href="/cards/${CSS.escape(id)}/"]`)) || tile || returnFocus.current
      target?.focus({ preventScroll: true })
    }
  }, [overlayOpen])

  /* A new card in the open sheet starts at its top, not at the scroll
     position the last one was left at. */
  const lastOpenId = useRef<string | undefined>(undefined)
  useEffect(() => {
    if (openCardId) {
      if (lastOpenId.current && lastOpenId.current !== openCardId) {
        document.querySelector('.overlay-scrim')?.scrollTo({ top: 0 })
      }
      lastOpenId.current = openCardId
    }
  }, [openCardId])

  useEffect(() => {
    if (!openCardId) return
    const c = cards.find((x) => x.id === openCardId)
    if (!c) return
    const before = document.title
    document.title = `${c.character} (${c.year}) | Fictional Rookie Cards`
    return () => {
      document.title = before
    }
  }, [openCardId])

  useEffect(() => {
    if (!openCardId) return
    document.documentElement.classList.add('has-overlay')
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeCard()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.documentElement.classList.remove('has-overlay')
      window.removeEventListener('keydown', onKey)
    }
  }, [openCardId, closeCard])

  const everyInTab = useMemo(
    () => (tcgOnly ? pokemonListTcg : cardsInTab(tab, hide)),
    [tab, tcgOnly, hide],
  )
  const inTab = useMemo(
    () => (picturesOnly ? withPictures(everyInTab, hide) : everyInTab),
    [everyInTab, hide, picturesOnly],
  )
  /* Before hide switches and before cards without pictures are dropped,
     so a card in the hundred is not swapped out or left out of it. */
  const hallCards = useMemo(() => hallOfFameCards(tab), [tab])
  /* A list with no stickers in it has no use for the box that hides them. */
  const hasStickers = useMemo(() => cardsInTab(tab).some((c) => c.sticker), [tab])
  const hasOddballs = useMemo(() => cardsInTab(tab).some((c) => c.oddball), [tab])
  const hasCameos = useMemo(() => cardsInTab(tab).some((c) => c.cameo), [tab])


  /**
   * How many cards sit behind each filter. These are three constants over a
   * fixed dataset, but they were being recomputed inside the render loop:
   * three passes over 320 cards on every render, including every keystroke in
   * the search box, for numbers that can never change.
   */
  const tabCounts = useMemo(
    () =>
      Object.fromEntries(
        TABS.map((t) => {
          const list = cardsInTab(t, hide)
          return [t, (picturesOnly ? withPictures(list, hide) : list).length]
        }),
      ) as Record<Tab, number>,
    [hide, picturesOnly],
  )

  /** How many cards sit in each universe, so the dropdown can show its size. */
  const universes = useMemo(() => {
    const counts = new Map<string, number>()
    for (const card of inTab) {
      const name = getUniverse(card.franchise)
      counts.set(name, (counts.get(name) ?? 0) + 1)
    }
    /* Biggest universes first, so Marvel and DC lead rather than hiding in
       the A-Z. On Franchise Firsts every franchise has exactly one card, so
       there the size is how many characters the franchise has on Rookies
       (Joe, 13 Dec). */
    const size = (name: string) => (tab === 'universe' ? (ROOKIES_PER_UNIVERSE.get(name) ?? 0) : counts.get(name)!)
    return [...counts.entries()].sort(
      ([aName], [bName]) => size(bName) - size(aName) || aName.localeCompare(bName),
    )
  }, [inTab, tab])

  /**
   * A universe that is not on this tab's own list — a stale link, a value
   * typed by hand, a franchise that only appears under Icons — falls back to
   * All instead of rendering an empty gallery.
   */
  const universe =
    requestedUniverse !== 'All' && universes.some(([name]) => name === requestedUniverse)
      ? requestedUniverse
      : 'All'

  /** Whether anything inside the collapsed drawer is actually doing work. */
  const ticksChanged = tcgOnly || cardsOnly || noOddballs || noCameos || !picturesOnly
  const filtersChanged =
    universe !== 'All' || !!gen || !!region || !!dexType || tcgOnly || cardsOnly || noOddballs || noCameos || !picturesOnly || sort !== DEFAULT_SORT[tab] || hallOn

  const matches = useCallback(
    (card: Card) => {
      // Folded, so "pokemon" finds Pokémon and "pepe" finds Pepé Le Pew.
      const query = fold(search.trim())
      const matchesQuery = query === '' || matchesSearch(card, query)
      /* The Pokémon list is all one universe, so its filters are the
         Pokédex's own: generation, region and type. A type matches either
         of a Pokémon's two. */
      if (isPokemon) {
        const d = card.dex
        if (!d) return false
        return (
          matchesQuery &&
          (!gen || d.gen === gen) &&
          (!region || d.region === region) &&
          (!dexType || d.types.includes(dexType))
        )
      }
      return matchesQuery && (universe === 'All' || getUniverse(card.franchise) === universe)
    },
    [search, universe, isPokemon, gen, region, dexType],
  )

  /* Search and the franchise or Pokédex dropdowns can still narrow the
     Hall of Fame. Hide switches and the picture filter cannot: the hundred
     was taken before either of them runs. */
  const matchesHall = useCallback(
    (card: Card) => {
      const query = fold(search.trim())
      if (query !== '' && !matchesSearch(card, query)) return false
      if (isPokemon && (gen || region || dexType)) {
        const d = card.dex
        if (!d) return false
        return (!gen || d.gen === gen) && (!region || d.region === region) && (!dexType || d.types.includes(dexType))
      }
      if (!isPokemon && universe !== 'All' && getUniverse(card.franchise) !== universe) return false
      return true
    },
    [search, isPokemon, gen, region, dexType, universe],
  )

  /* Outside the Pokédex a search looks in every list, not only the one on screen (Joe, 20 Dec):
     Pikachu typed on Rookies is on Pokémon. A franchise, Pokédex or Hall of
     Fame filter is a choice to look in one place, so it stays in charge. */
  const searching = fold(search.trim()) !== ''
  const narrowed = isPokemon || hallOn || universe !== 'All' || !!gen || !!region || !!dexType
  const findElsewhere = useCallback(
    (found: Card[], pictured: boolean) => {
      const query = fold(search.trim())
      if (query === '') return []
      const ids = new Set(found.map((c) => c.id))
      const names = new Set(found.map((c) => fold(c.character)))
      const out: Card[] = []
      for (const t of ['rookies', 'pokemon', 'tcg'] as const) {
        if (t === tab) continue
        const all = cardsInTab(t, hide)
        for (const c of pictured ? withPictures(all, hide) : all) {
          const name = fold(c.character)
          if (ids.has(c.id) || names.has(name) || !matchesSearch(c, query)) continue
          ids.add(c.id)
          names.add(name)
          out.push(c)
        }
      }
      return out
    },
    [search, tab, hide],
  )

  const filtered = useMemo(() => {
    /* Most iconic order, the same comparison as that sort. Not reshuffled. */
    if (hallOn) return hallCards.filter(matchesHall)

    const here = inTab.filter(matches)
    const result = searching && !narrowed ? [...here, ...findElsewhere(here, picturesOnly)] : here

    /* Best match first, then the most famous, unless a sort was picked. */
    if (searching && sort === DEFAULT_SORT[tab]) {
      const query = fold(search.trim())
      const tier = new Map(result.map((c) => [c.id, searchTier(c, query)]))
      return result.sort((a, b) => tier.get(a.id)! - tier.get(b.id)! || iconicScore(b) - iconicScore(a) || compareChronologically(a, b))
    }

    const by = shownSort(sort, universe)

    return result.sort((a, b) => {
      /* Inside one franchise, the ranked order below; across franchises,
         one score that also weighs how big each franchise is. Rough by
         design: there is no single measure of fame. */
      if (by === 'iconic' || by === 'iconic-low') {
        const d = compareMostIconic(a, b, tab)
        return by === 'iconic' ? d : -d
      }
      if (sort === 'dex') return (a.dex?.no ?? 9999) - (b.dex?.no ?? 9999)
      if (sort === 'name') return getCardDisplay(a).title.localeCompare(getCardDisplay(b).title)
      if (sort === 'pop-high' || sort === 'pop-low') {
        const aPop = popValue(a)
        const bPop = popValue(b)
        // Most cards have no figure yet — PSA's report has to be read one set
        // at a time. Those sort last either way rather than reading as a
        // population of nothing.
        if (aPop === null && bPop === null) return compareChronologically(a, b)
        if (aPop === null) return 1
        if (bPop === null) return -1
        if (aPop === bPop) return compareChronologically(a, b)
        return sort === 'pop-high' ? bPop - aPop : aPop - bPop
      }
      if (sort === 'price-high' || sort === 'price-low') {
        const aValue = priceValue(a)
        const bValue = priceValue(b)
        // 42 entries carry no figure at all — a character with no card, or a
        // card with no sales to read. They sort last whichever way the list
        // points, rather than stacking up at the cheap end as if they were
        // worth nothing.
        if (aValue === null && bValue === null) return compareChronologically(a, b)
        if (aValue === null) return 1
        if (bValue === null) return -1
        if (aValue === bValue) return compareChronologically(a, b)
        return sort === 'price-high' ? bValue - aValue : aValue - bValue
      }
      if (by === 'revenue') {
        // TCG-only entries have no media revenue figure — sort those last.
        if (a.revenueBillions === null && b.revenueBillions === null) return compareChronologically(a, b)
        if (a.revenueBillions === null) return 1
        if (b.revenueBillions === null) return -1
        return b.revenueBillions - a.revenueBillions
      }
      if (by === 'oldest') return compareChronologically(a, b)
      return compareChronologically(a, b, sort === 'newest')
    })
  }, [hallOn, hallCards, matchesHall, inTab, matches, sort, universe, tab, searching, narrowed, findElsewhere, picturesOnly, search])

  /* The open entry's Previous and Next walk the list on screen (this tab,
     these filters, this order), so the pager count matches the tab count
     and Next from the last Marvel card does not leave Marvel. A card opened
     from outside the list (a shared link, Random) falls back to its own
     list. */
  /* The full entry only once it is this card's: while the next one loads,
     the list card stands in. Showing the previous card's full entry under
     the new id was the flash of the wrong card on Random and Next. */
  const overlayCard =
    openCard && openCard.id === openCardId
      ? openCard
      : openCardId
        ? (fullCache.current.get(openCardId) ?? cards.find((c) => c.id === openCardId))
        : undefined
  const overlayContext = useMemo(() => {
    if (!overlayCard) return null
    const base = cardContext(overlayCard)
    const i = filtered.findIndex((c) => c.id === overlayCard.id)
    if (i < 0) return base
    return {
      ...base,
      prev: i > 0 ? cardRef(filtered[i - 1]) : undefined,
      next: i < filtered.length - 1 ? cardRef(filtered[i + 1]) : undefined,
      position: i + 1,
      total: filtered.length,
    }
  }, [overlayCard, filtered])

  /* A search that only finds entries with no photograph says so, rather than
     claiming the character is not here. */
  const hiddenMatches = useMemo(() => {
    if (hallOn || filtered.length > 0 || !picturesOnly) return 0
    const here = everyInTab.filter(matches)
    return here.length + (narrowed ? 0 : findElsewhere(here, false).length)
  }, [hallOn, filtered.length, picturesOnly, everyInTab, matches, narrowed, findElsewhere])
  /* Nothing under the current filter, but the search finds something without
     it: offer that rather than a dead end. */
  const unfilteredMatches = useMemo(() => {
    if (!searching || !narrowed || filtered.length > 0) return 0
    const here = inTab.filter((c) => matchesSearch(c, fold(search.trim())))
    return here.length + findElsewhere(here, picturesOnly).length
  }, [searching, narrowed, filtered.length, inTab, search, findElsewhere, picturesOnly])

  /* Said only when a filter has actually narrowed the list; the tab pill
     already gives the full count. Empty otherwise, in a slot that stays. */
  const countBase = hallOn ? hallCards.length : inTab.length
  const countText =
    searching && !narrowed ? (
      `${filtered.length} ${filtered.length === 1 ? 'match' : 'matches'}`
    ) : filtered.length !== countBase ? (
      <>
        {/* Dropped on a phone, where the slot beside Sort is narrow. */}
        <span className="rc-word">Showing </span>
        {filtered.length} of {countBase}
        <span className="rc-cards"> cards</span>
      </>
    ) : null

  /**
   * Go to another list, or another view of this one.
   *
   * These two are the path now, so they navigate rather than rewrite the
   * query string. The filters that survive the move travel with it: a
   * search you have typed still applies, a universe that only exists on the
   * list you are leaving does not.
   */
  function goTo(nextTab: Tab, nextView: View, keep?: GallerySearch) {
    navigate({
      to: listPath(nextTab, nextView),
      search: () => withoutDefaults({ q: params.q, card: params.card, cards: params.cards, odd: params.odd, cameo: params.cameo, nopics: params.nopics, hall: params.hall, ...keep }, nextTab),
      resetScroll: false,
    } as unknown as NavArgs)
  }

  /* Once the page has settled, quietly load the top of the other lists. */
  useEffect(() => {
    // Not for a reader who has asked their browser to save data.
    if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return
    const go = () => TABS.forEach((t) => t !== tab && warmList(listPath(t, 'gallery')))
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback
    const handle = idle ? idle(go) : window.setTimeout(go, 1500)
    return () => {
      if (!idle) window.clearTimeout(handle)
    }
  }, [tab])

  const switching = useRef(0)
  function switchTab(next: Tab) {
    /* Wait for the new list's first pictures, or a third of a second,
       whichever comes first. A second press in the meantime wins. */
    const turn = ++switching.current
    Promise.race([warmList(listPath(next, 'gallery')), new Promise((r) => setTimeout(r, 320))]).then(() => {
      if (turn === switching.current) moveToTab(next)
    })
  }

  function moveToTab(next: Tab) {
    // A deliberate press, so it goes on the history stack and back undoes it.
    // The Pokédex opens in full, even from a search or Hall of Fame.
    if (next === 'pokemon' || isPokemon) {
      setSearch('')
      setShowTicks(false)
      navigate({ to: listPath(next, view), search: {}, resetScroll: false } as unknown as NavArgs)
    } else {
      goTo(next, view, { sort: DEFAULT_SORT[next] })
    }
    /* The page stays where it is. It used to scroll to the very top, which on
       a phone meant back past the hero, away from the tabs just pressed.
       Only if the reader is already down inside a list does it come back, to
       the start of the new one, with the toolbar still pinned under the
       header and the pressed tab still under their finger. Instantly: the
       content underneath has changed anyway, and a smooth scroll over a long
       list is the motion that triggers vestibular symptoms. */
    const anchor = toolbarAnchor.current
    if (anchor) {
      // The pinned bar, plus the strip it keeps clear of an iPhone's Dynamic
      // Island (#root's top padding, which is 0 elsewhere).
      const root = document.getElementById('root')
      const header =
        (Number.parseFloat(
          getComputedStyle(document.documentElement).getPropertyValue('--hc'),
        ) || 0) + (root ? Number.parseFloat(getComputedStyle(root).paddingTop) || 0 : 0)
      const listTop = anchor.getBoundingClientRect().top + window.scrollY - header
      if (window.scrollY > listTop) window.scrollTo({ top: listTop, behavior: 'auto' })
    }
  }

  function resetFilters() {
    setSearch('')
    update({
      q: undefined,
      universe: undefined,
      gen: undefined,
      region: undefined,
      type: undefined,
      tcg: undefined,
      cards: undefined,
      odd: undefined,
      nopics: undefined,
      hall: undefined,
      sort: DEFAULT_SORT[tab],
    })
  }

  // The Random box beside the top bar asks the list to roll.
  useEffect(() => {
    const onRoll = (e: Event) => {
      e.preventDefault()
      openRandom()
    }
    window.addEventListener('frc-random', onRoll)
    return () => window.removeEventListener('frc-random', onRoll)
  }, [openRandom])

  /* Every list opens with the same introduction now (Joe, 13 Dec), so
     moving between lists changes only the list. */
  const showHero = view === 'gallery'

  /* The list group: All returns to Rookies. Hall of Fame narrows the current list. */
  const hasFirsts = tab === 'rookies' || tab === 'universe' || isPokemon
  const allOn = !isPokemon && !hallOn && tab !== 'universe'
  const showAll = () => {
    if (isPokemon) switchTab('rookies')
    else if (tab === 'universe') goTo('rookies', view, { sort: DEFAULT_SORT.rookies, hall: undefined })
    else update({ hall: undefined })
  }
  const listButtons = (
    <>
      <button type="button" className={allOn ? 'on' : undefined} aria-pressed={allOn} onClick={showAll}>
        All
      </button>
      <button
        type="button"
        className={hallOn ? 'on' : undefined}
        aria-pressed={hallOn}
        onClick={() => update({ hall: hallOn ? undefined : true })}
      >
        Hall of Fame
      </button>
      {hasFirsts && (
        <button
          type="button"
          className={tab === 'universe' ? 'on' : undefined}
          aria-pressed={tab === 'universe'}
          onClick={() => switchTab(tab === 'universe' ? 'rookies' : 'universe')}
        >
          Franchise firsts
        </button>
      )}
      {hasFirsts && (
        <button
          type="button"
          className={isPokemon ? 'on' : undefined}
          aria-pressed={isPokemon}
          onClick={() => switchTab('pokemon')}
        >
          Pokémon
        </button>
      )}
    </>
  )


  if (unknownList) {
    return (
      <div className="not-found">
        <p className="not-found-code">404</p>
        <h1>No list by that name</h1>
        <p className="not-found-note">
          The collection comes in four lists: rookies, franchise firsts, trading card games and
          Pokémon.
        </p>
        <Link to="/" className="not-found-link">
          Browse all {cards.length} cards
        </Link>
      </div>
    )
  }

  return (
    <>
      {/* The introduction belongs to the front page only: the rookies,
          as a gallery. On the other lists and in the checklist a reader is
          already working, and a hero above the controls is in the way. */}
      {showHero && <Hero onRandom={openRandom} heading={tab === 'rookies' ? undefined : TAB_LABELS[tab]} searching={searching} />}
      {/* Off the front page, the list names itself in a big condensed title
          with its count under it, as octagon.cards heads its pages (Joe,
          13 Dec). */}
      {!showHero && (
        <header className="list-head">
          <h1 className="page-title">{TAB_LABELS[tab]}</h1>
          <p className="page-sub">
            {TAB_BLURBS[tab].includes(tabCounts[tab].toLocaleString('en-GB'))
              ? TAB_BLURBS[tab]
              : `${tabCounts[tab].toLocaleString('en-GB')} cards. ${TAB_BLURBS[tab]}`}
          </p>
        </header>
      )}
      {/* Where the toolbar sits in the page before it sticks. Switching list
          scrolls back to here, and no further. */}
      <div ref={toolbarAnchor} aria-hidden="true" />
      <div className="toolbar-sentinel" ref={sentinelRef} aria-hidden="true" />
      <div className={`toolbar${stuck ? ' is-stuck' : ''}`} ref={toolbarRef}>
        {/* These were role="tablist" / role="tab" / aria-selected, but the
            pattern was only half built: no tabpanel, no aria-controls, no
            roving tabindex and no arrow-key handler, so a screen reader
            announced "tab, 1 of 3" pointing at nothing and the keys a tablist
            promises did nothing. They are three filter buttons, so they are
            marked as three filter buttons, matching the view toggle below. */}
        {/* Which list, and how to look at it, on one line. The view toggle
            used to sit at the bottom of the controls, two rows below the
            thing it changes. */}
        <div className="tabs-row" ref={tabsRowRef}>
        <div className="tabs-row-end">
        {/* The filter count on wide windows: in the free run of the list
            row, left of Random, taking no space in the flow. The controls
            row has no room to spare on Pokemon, where three filters stand
            in for Universe. Only one of the two copies is ever displayed,
            so a reader hears it once. */}
        <div className="result-count result-count-tabs" role="status">
          {countText}
        </div>
        {/* Sits beside the view toggle rather than inside it: the toggle is a
            two-state control and this is an action, so it gets its own box. */}
        <button type="button" className="random-btn" onClick={openRandom}>
          <span aria-hidden="true" className="random-die">
            {/* Five pips, so it reads as a die at 14px rather than as a
                generic square. */}
            <svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor">
              <rect x="0.75" y="0.75" width="14.5" height="14.5" rx="3.5" fill="none"
                    stroke="currentColor" strokeWidth="1.5" />
              <circle cx="4.6" cy="4.6" r="1.25" />
              <circle cx="11.4" cy="4.6" r="1.25" />
              <circle cx="8" cy="8" r="1.25" />
              <circle cx="4.6" cy="11.4" r="1.25" />
              <circle cx="11.4" cy="11.4" r="1.25" />
            </svg>
          </span>
          Random
        </button>

        {/* A segmented control. data-view drives the sliding thumb behind
            the two labels, so the selection moves rather than blinks. */}
        <div
          className={`view-toggle${showFilters ? ' filters-open' : ''}`}
          role="group"
          aria-label="Filters"
        >
          {/* Phones only: one button that opens and closes the filters.
              It shared a switch with a Gallery button until the checklist
              view was removed (Joe, 12 Dec 2026). */}
          <button
            type="button"
            className="filters-btn"
            aria-expanded={showFilters}
            aria-controls="list-controls"
            onClick={() => setShowFilters((open) => !open)}
          >
            <svg className="filters-icon" viewBox="0 0 16 16" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
              <path d="M2 4.5h6M11 4.5h3M2 11.5h2M7 11.5h7" />
              <circle cx="9.5" cy="4.5" r="1.5" />
              <circle cx="5.5" cy="11.5" r="1.5" />
            </svg>
            Filters
            {/* Says a filter is on while they are put away. */}
            {!showFilters && filtersChanged && <span className="filters-dot" aria-hidden="true" />}
            {!showFilters && filtersChanged && <span className="sr-only"> (filters applied)</span>}
          </button>
        </div>
        </div>
        </div>

        {/* Phones hide the (i) on each tab, so the list on screen says what
            it is in one line under them. */}
        <p className="tab-caption">{TAB_BLURBS[tab]}</p>

        <div id="list-controls" className={`controls${showFilters ? '' : ' is-collapsed'}`}>
          {/* Universe and Sort carry visible mono labels; search carried only
              a placeholder, which vanishes on the first keystroke and gave the
              control no accessible name at all. Same label as its neighbours
              now, and the placeholder drops to the example it should always
              have been. */}
          <label className="control search-control">
            {/* Still the accessible name; no longer a visible word above the
                field. The magnifier and the placeholder say what it is. */}
            <span className="sr-only">Search</span>
            <span className="search-field">
              <svg className="search-icon" viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
                <circle cx="7" cy="7" r="4.75" fill="none" stroke="currentColor" strokeWidth="1.6" />
                <path d="M10.6 10.6 14 14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
              <input
                ref={searchRef}
                type="search"
                name="q"
                className="search-input"
                /* Nothing here is worth a browser or password manager
                   remembering, and a dropdown of past searches would cover
                   the first row of cards. */
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                placeholder={SEARCH_EXAMPLES[tab]}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search ? (
                /* Clearing by hand meant selecting the text and deleting it.
                   The browser's own clear button on type="search" is hidden
                   by the reset stylesheet, so this is drawn. */
                <button
                  type="button"
                  className="search-clear"
                  aria-label="Clear search"
                  onClick={() => {
                    setSearch('')
                    searchRef.current?.focus()
                  }}
                >
                  <svg viewBox="0 0 16 16" width="10" height="10" aria-hidden="true">
                    <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                  </svg>
                </button>
              ) : (
                <kbd className="search-hint" aria-hidden="true">
                  /
                </kbd>
              )}
            </span>
          </label>

          {/* The control filters by universe — Disney, Marvel — not by the
              franchise field, so the label says universe. */}
          {isPokemon ? (
            /* Three filters in place of Universe: the whole list is one
               universe, and these are the three ways players actually sort
               the Pokédex. Each is the width the Universe pill was not, but
               fixed, so moving between lists moves nothing else. */
            <>
              <label className="control pill-select w-dex">
                <span className="pill-label">Gen</span>
                <select value={gen ?? ''} onChange={(e) => update({ gen: e.target.value || undefined })}>
                  <option value="">All</option>
                  {GENERATIONS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </label>
              <label className="control pill-select w-dex">
                <span className="pill-label">Region</span>
                <select value={region ?? ''} onChange={(e) => update({ region: e.target.value || undefined })}>
                  <option value="">All</option>
                  {REGIONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>
              <label className="control pill-select w-dex">
                <span className="pill-label">Type</span>
                <select value={dexType ?? ''} onChange={(e) => update({ type: e.target.value || undefined })}>
                  <option value="">All</option>
                  {TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
            </>
          ) : (
            <label className="control pill-select w-universe">
              <span className="pill-label">Franchise</span>
              <select value={universe} onChange={(e) => update({ universe: e.target.value })}>
                <option value="All">All ({inTab.length})</option>
                {universes.map(([name, count]) => (
                  <option key={name} value={name}>
                    {/* Every franchise has one first, so a count there says nothing. */}
                    {tab === 'universe' ? name : `${name} (${count})`}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="control pill-select w-sort">
            <span className="pill-label">Sort</span>
            <select value={shownSort(sort, universe)} onChange={(e) => update({ sort: e.target.value as SortKey })}>
              {isPokemon && <option value="dex">Pokédex order</option>}
              <option value="iconic">Most iconic</option>
              <option value="iconic-low">Least iconic</option>
              <option value="oldest">Oldest first</option>
              <option value="newest">Newest first</option>
              <option value="name">Name (A–Z)</option>
              {/* Short enough to survive a 375px select, which "Price (high
                  to low)" was not, and paired they read unambiguously. */}
              <option value="price-high">Highest price</option>
              <option value="price-low">Lowest price</option>
              <option value="pop-high">Most PSA graded</option>
              <option value="pop-low">Fewest PSA graded</option>
            </select>
          </label>

          {/* Desktop: which list, as one group. Phones use the Options list below. */}
          <div className="list-seg" role="group" aria-label="List">
            {listButtons}
          </div>

          {/* The switches: their own row under the dropdowns on a desktop,
              an "Include" list in a dropdown on a phone. Each one says what
              is shown, so on means "in the list". The URL still records the
              hide flags, so old links keep working. */}
          <div className="ticks-wrap" ref={ticksRef}>
          <button
            type="button"
            className="ticks-toggle"
            aria-expanded={showTicks}
            aria-controls="tick-options"
            onClick={() => setShowTicks((open) => !open)}
          >
            Options
            {ticksChanged && <span className="filters-dot" aria-hidden="true" />}
            {ticksChanged && <span className="sr-only"> (changed)</span>}
            <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
              <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          {/* Same box as the switches beside it. On, the grid is this list's
              first 100 cards in Most iconic order. */}
          <button
            type="button"
            className={`hof-btn${hallOn ? ' on' : ''}`}
            aria-pressed={hallOn}
            onClick={() => update({ hall: hallOn ? undefined : true })}
          >
            <span>Hall of Fame</span>
          </button>
          <div id="tick-options" className={`ticks${showTicks ? ' is-open' : ''}`} role="group" aria-labelledby="ticks-label">
            <span id="ticks-label" className="ticks-label">Show</span>
            {/* Franchise firsts narrows Rookies to each franchise's first
                card. It was a list of its own in the Collections menu; the
                list and its address are unchanged, the switch moves between
                the two (Joe, 13 Dec). */}
            {hasFirsts && (
              <TickRow id="firsts" label="Franchise firsts" open={tickTip === 'firsts'} onToggle={setTickTip} body={TAB_BLURBS.universe}>
                <label className="control tick">
                  <input
                    type="checkbox"
                    role="switch"
                    checked={tab === 'universe'}
                    onChange={(e) => switchTab(e.target.checked ? 'universe' : 'rookies')}
                  />
                  <span>Franchise firsts</span>
                </label>
              </TickRow>
            )}
            {hasFirsts && (
              <TickRow id="pokemon" label="Pokémon" open={tickTip === 'pokemon'} onToggle={setTickTip} body={TAB_BLURBS.pokemon}>
                <label className="control tick">
                  <input
                    type="checkbox"
                    role="switch"
                    checked={isPokemon}
                    onChange={(e) => switchTab(e.target.checked ? 'pokemon' : 'rookies')}
                  />
                  <span>Pokémon</span>
                </label>
              </TickRow>
            )}
            {/* Stickers are graded and count as firsts here, but some
                collectors want cardboard only. */}
            {hasStickers && (
              <TickRow id="stickers" label="Stickers" open={tickTip === 'stickers'} onToggle={setTickTip}>
                <label className="control tick">
                  <input
                    type="checkbox"
                    role="switch"
                    checked={!cardsOnly}
                    onChange={(e) => update({ cards: e.target.checked ? undefined : true })}
                  />
                  <span>Stickers</span>
                </label>
              </TickRow>
            )}
            {hasOddballs && (
              <TickRow id="oddballs" label="Oddballs" open={tickTip === 'oddballs'} onToggle={setTickTip}>
                <label className="control tick">
                  <input
                    type="checkbox"
                    role="switch"
                    checked={!noOddballs}
                    onChange={(e) => update({ odd: e.target.checked ? undefined : true })}
                  />
                  <span>Oddballs</span>
                </label>
              </TickRow>
            )}
            {hasCameos && (
              <TickRow id="cameos" label="Cameos" open={tickTip === 'cameos'} onToggle={setTickTip}>
                <label className="control tick">
                  <input
                    type="checkbox"
                    role="switch"
                    checked={!noCameos}
                    onChange={(e) => update({ cameo: e.target.checked ? undefined : true })}
                  />
                  <span>Cameos</span>
                </label>
              </TickRow>
            )}
            <TickRow id="pictures" label="No picture" open={tickTip === 'pictures'} onToggle={setTickTip}>
              <label className="control tick">
                <input
                  type="checkbox"
                  role="switch"
                  checked={!picturesOnly}
                  onChange={(e) => update({ nopics: e.target.checked ? true : undefined })}
                />
                <span>No picture</span>
              </label>
            </TickRow>
            {/* Not an include: it swaps each Pokémon's card for its first
                game card, so it sits apart at the end of the row. */}
            {isPokemon && (
              <TickRow id="tcg" label="Pokémon TCG only" open={tickTip === 'tcg'} onToggle={setTickTip}>
                <label className="control tick tick-apart">
                  <input
                    type="checkbox"
                    role="switch"
                    checked={tcgOnly}
                    onChange={(e) => update({ tcg: e.target.checked ? true : undefined })}
                  />
                  {/* "Pokémon" drops on narrower screens, so the Pokémon
                      list's filters keep to one line (Joe, 13 Dec). */}
                  <span>
                    <span className="tcg-full">Pokémon </span>TCG only
                  </span>
                </label>
              </TickRow>
            )}
          </div>
          </div>


          {/* Three counts used to sit on screen at once: this one, the active
              tab's own count two rows above, and the footer total — two of
              them labelled "indexed" and showing different numbers. The tab
              pill already says how big the list is, so this line now appears
              only when a filter has actually narrowed it, and says so. It is
              also width-reserved, because it used to be wider than the idle
              text and shunted the whole grid down on the first keystroke. */}
          {/* Always in the DOM now, empty until a filter narrows the list.
              Appearing used to cost a row: on Pokemon at 1280px the controls
              already fill one line, so the first keystroke wrapped the count
              onto a second and dropped the grid 34px, and on a phone it took
              130px from the Sort pill beside it. A slot that is always there
              is a slot nothing has to make room for, and a status region
              that exists before it changes is one a screen reader announces.
              Wide windows show the copy in the list row instead (below). */}
          <div className="result-count result-count-controls" role="status">
            {countText}
          </div>
        </div>
      </div>

      {/* The gallery's own heading. Hidden, because the masthead above already
          says it in type — but a screen reader and a search engine both need
          one h1 per page, and on this page the collection is the subject. */}
      {/* The hero carries the page's h1 where it is shown. Everywhere else
          this does, so every list page still has exactly one. */}

      {/* The caption that sat here restated the masthead tagline almost word
          for word, and the two together pushed the first card to 68% down a
          phone screen. The tab a reader just pressed says which list they are
          looking at; a paragraph repeating it is layout debt. */}

      {/* The empty state used to live inside .card-grid, which carries
          is-hidden (display:none) in checklist view — so searching for
          something with no matches in that view rendered a blank page, and
          the one escape hatch the design provides was unreachable at exactly
          the moment it was needed. It sits outside both views now. */}
      {filtered.length === 0 && (
        <div className="empty-state">
          <p>
            {hiddenMatches > 0
              ? `${hiddenMatches === 1 ? '1 match has' : `${hiddenMatches} matches have`} no picture yet.`
              : 'No cards match your search.'}
          </p>
          {unfilteredMatches > 0 && (
            <button
              className="reset-filters"
              onClick={() => update({ universe: undefined, gen: undefined, region: undefined, type: undefined, hall: undefined })}
            >
              {unfilteredMatches === 1 ? '1 match' : `${unfilteredMatches} matches`} in the whole collection →
            </button>
          )}
          {hiddenMatches > 0 && (
            <button className="reset-filters" onClick={() => update({ nopics: true })}>
              Show cards without pictures
            </button>
          )}
          <button className="reset-filters" onClick={resetFilters}>
            Reset all filters
          </button>
        </div>
      )}


      {openCardId && (
        <div className="overlay-scrim" onClick={closeCard}>
          <div
            className="overlay-sheet"
            ref={sheetRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={openCard ? `${openCard.character}, full entry` : 'Loading entry'}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="overlay-actions">
            <button type="button" className="overlay-random topbar-random" onClick={openRandom}>
              <svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true">
                <rect x="0.75" y="0.75" width="14.5" height="14.5" rx="3.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
                <circle cx="4.6" cy="4.6" r="1.25" /><circle cx="11.4" cy="4.6" r="1.25" /><circle cx="8" cy="8" r="1.25" /><circle cx="4.6" cy="11.4" r="1.25" /><circle cx="11.4" cy="11.4" r="1.25" />
              </svg>
              <span className="topbar-random-text">Random FRC</span>
            </button>
            <button
              type="button"
              className="overlay-close"
              onClick={closeCard}
              aria-label="Close entry"
            >
              <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" fill="none" />
              </svg>
            </button>
            </div>
            {/* The list card draws the sheet immediately — photograph, name,
                set line, open question, price — and the prose fills in under
                it when its chunk lands. An empty sheet that fills a beat
                later is the flicker; this has nothing empty in it. */}
            {overlayCard && (
              <CardDetail
                card={overlayCard}
                context={overlayContext!}
                onOpenCard={(id) => showCard(id)}
              />
            )}
          </div>
        </div>
      )}

      {bottomSlot &&
        createPortal(
          <>
            <button
              type="button"
              className={`bottombar-btn${showFilters ? ' on' : ''}`}
              aria-expanded={showFilters}
              aria-controls="list-controls"
              aria-label={filtersChanged ? 'Filters (filters applied)' : 'Filters'}
              onClick={() => {
                const open = !showFilters
                setShowFilters(open)
                if (open) {
                  // The panel opens in the toolbar: bring it into view.
                  requestAnimationFrame(() => {
                    const bar = toolbarRef.current
                    if (bar) window.scrollTo({ top: Math.max(0, bar.getBoundingClientRect().top + window.scrollY - 70) })
                  })
                }
              }}
            >
              <svg viewBox="0 0 16 16" width="19" height="19" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
                <path d="M2 4.5h6M11 4.5h3M2 11.5h2M7 11.5h7" />
                <circle cx="9.5" cy="4.5" r="1.5" />
                <circle cx="5.5" cy="11.5" r="1.5" />
              </svg>
              {filtersChanged && <span className="bottombar-dot" aria-hidden="true" />}
            </button>
            <button type="button" className="bottombar-btn bottombar-random" onClick={openRandom}>
              <svg viewBox="0 0 16 16" width="17" height="17" fill="currentColor" aria-hidden="true">
                <rect x="0.75" y="0.75" width="14.5" height="14.5" rx="3.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
                <circle cx="4.6" cy="4.6" r="1.25" /><circle cx="11.4" cy="4.6" r="1.25" /><circle cx="8" cy="8" r="1.25" /><circle cx="4.6" cy="11.4" r="1.25" /><circle cx="11.4" cy="11.4" r="1.25" />
              </svg>
              Random
            </button>
          </>,
          bottomSlot,
        )}

      <EggStage egg={egg} />

      {/* With no matches the grid would still draw its top and bottom rules,
          stacking two stray hairlines under the empty state. The jump stays,
          so the way down to the footer does not vanish with the cards. */}
      <div
        className={
          filtered.length === 0 ? 'card-grid is-empty' : 'card-grid'
        }
      >
        {filtered.slice(0, shown).map((card) => {
          if (card.virtual) {
            return (
              <DexTile
                key={card.id}
                card={card}
                onOpen={() => showCard(card.id)}
              />
            )
          }
          /* Franchise Firsts headlines the franchise; a card a search brought in
             from another list is headed by its character. */
          const display = getCardDisplay(card, tab === 'universe' && !firstIds.has(card.id) ? 'rookies' : tab)
          const price = listPrice(card) ? headlinePrice(card) : null
          return (
            <div className="tile-cell" key={card.id}>
            <Link
              to="/cards/$cardId/"
              params={{ cardId: card.id }}
              /* Only read by the "first" easter egg, which stamps them. */
              data-first={isUniverseFirst(card) ? '' : undefined}
              /* The thumbnail you click grows into the card page's photograph
                 rather than the page simply being replaced. A view-transition
                 name has to be unique on the page, and there are 331 tiles, so
                 exactly one carries it: the one being opened. The class comes
                 off on the way back. */
              viewTransition
              className="card-tile"
              onClick={(e) => {
                /* Anything that means "open this somewhere else" is left
                   alone: a modifier click, a middle click, a click with the
                   keyboard's own meaning. Those are the browser's, not
                   ours. */
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
                if (window.matchMedia('(min-width: 1024px)').matches) {
                  /* Straight to the big view, which has its own URL. */
                  e.preventDefault()
                  showCard(card.id)
                  return
                }
                rememberList()
                document
                  .querySelectorAll('.card-tile.is-opening')
                  .forEach((el) => el.classList.remove('is-opening'))
                e.currentTarget.classList.add('is-opening')
              }}
            >
              <div className="tile-thumb">
                {/* The gallery draws these at about 300px wide, so it loads the
                    480px thumbnail rather than the 800px original — a third of
                    the bytes for a tile nobody can tell apart. The card's own
                    page still shows the full-size file. */}
                {card.image ? (
                  <img
                    /* The thumbnails are WebP, the full-size cards are not.
                        The gallery loads a few hundred of these and a card
                        page loads one, so the format that halves the bytes
                        goes where the bytes are. The full-size files stay
                        JPEG because they are also the social preview image,
                        and X will not render a WebP one. cards.json names
                        the JPEG; the extension is swapped here rather than
                        stored twice. */
                      src={thumbSrc(card.image)}
                    onError={retryImage}
                    alt={card.character}
                    /* Every thumbnail is generated at 480x672 by
                       scripts/images/reprocess.sh, so the ratio is known and
                       fixed. .tile-thumb already reserves the box with
                       aspect-ratio, but the attributes make the reservation
                       survive a stylesheet that has not loaded yet. */
                    width={480}
                    height={672}
                    loading="lazy"
                    decoding="async"
                  />
                ) : (
                  card.dex ? (
                    /* A Pokémon whose first card is named but not yet
                       photographed: the official artwork, saying so, rather
                       than a question mark that suggests nothing is known. */
                    <>
                      <img
                        className="dex-art"
                        src={dexArt(card)!}
                        alt={card.character}
                        width={240}
                        height={240}
                        loading="lazy"
                        decoding="async"
                      />
                      <span className="dex-uncarded">Photograph still to come</span>
                    </>
                  ) : (
                  <div className="no-card-art">
                    <span className="no-card-mark">?</span>
                    <span className="no-card-label">{NO_CARD_LABEL[cardStatus(card)]}</span>
                  </div>
                  )
                )}
              </div>
              <div className="card-tile-info">
                {/* Franchise, year, and the money when that is what we sorted by
                    — one mono line, the way a listing reads.

                    The open-question flag rides on the end of this line. It
                    used to be a bordered UNRESOLVED chip under the set, but it
                    appears on 116 of 289 tiles: at 40% density it read as
                    texture rather than a flag, and spent the brand accent
                    across most of the grid. The card's own page still carries
                    the full note, where there is room to say what is open. */}
                {/* Two halves, not one run of text: the name truncates and
                    the year holds the right edge, so a long franchise can
                    never push the line onto a second row. */}
                <div className="franchise">
                  {/* A dot used to sit here on every tile whose entry had
                      an open question. That is 155 of 333 tiles, so it marked
                      nothing: it read as decoration, in the one colour the
                      page uses for things that matter. The open question is
                      still on the entry, where it can be read. */}
                  <span className="franchise-name">{display.badge}</span>
                  {/* Universe Firsts is a shelf of universes, and the
                      universe is the headline there; the year is detail that
                      belongs on the card's own page. */}
                  {tab !== 'universe' && (
                    <span className="tile-year tabular">
                      {card.year}{card.estimatedYear ? '?' : ''}
                    </span>
                  )}
                </div>
                {/* The face beside the name, so a glance at the grid says
                    which character a card is of before the eye reaches the
                    set line. See headSrc for why 98 cards have none. */}
                <h2 className="tile-name">
                  <Head card={card} />
                  <span title={display.title}>{display.title}</span>
                </h2>
                <div className="tile-set" translate="no">
                  {card.setInfo}
                </div>
                {/* One kind of number in a list. See listPrice: a graded or
                    sealed figure is left to the entry, where it can say which
                    grade it is. */}
                <div className="tile-value">
                  {price ? (
                    <>
                      {price.figure} <span className="tile-basis">{price.label}</span>
                    </>
                  ) : (
                    <span className="price-none">No recorded sales</span>
                  )}
                </div>
              </div>
            </Link>
            <TileTags card={card} firstIds={firstIds} />
            {card.image && <TileTurn image={card.image} name={display.title} />}
            </div>
          )
        })}
      </div>
      {filtered.length > shown && (
        <div className="show-more">
          <button
            type="button"
            onClick={(e) => {
              flushSync(() => openTo(shown + MORE_TILES))
              /* From the keyboard, carry on at the first new card. */
              if (e.detail === 0)
                document.querySelectorAll<HTMLElement>('.card-grid .card-tile')[shown]?.focus({ preventScroll: true })
            }}
          >
            Show more
          </button>
          <p className="tabular">
            {shown} of {filtered.length} cards
          </p>
        </div>
      )}
      <FootJump />
    </>
  )
}

/**
 * Turns a card in the gallery without opening it (Joe, 20 Dec 2026).
 *
 * It sits beside the tile's link, not in it, because a button cannot live
 * inside a link. Where the artwork lies on its side the button always shows
 * and the first press turns it the right way up; on any other card it appears
 * under a mouse. The turn is a CSS variable on the cell, so nothing re-renders.
 */
function TileTurn({ image, name }: { image: string; name: string }) {
  const way = (SIDEWAYS as Record<string, number>)[image]
  return (
    <button
      type="button"
      className={way ? 'tile-turn is-sideways' : 'tile-turn'}
      aria-label={`Rotate ${name}`}
      title="Rotate"
      onClick={(e) => {
        const cell = e.currentTarget.parentElement!
        const turns = Number(cell.dataset.turns ?? 0) + (way ?? 1)
        cell.dataset.turns = String(turns)
        cell.style.setProperty('--turn', `${turns * 90}deg`)
        cell.style.setProperty('--turn-fit', turns % 2 ? '0.714' : '1')
      }}
    />
  )
}

/** Down to footer. The opposite of Back to top: the same bubble with
    the arrow turned down (Joe, 16 Dec). It floats near the bottom of the
    window, centred on the same line across the page as Back to top, and a
    click scrolls just far enough to put Back to top exactly where it was,
    so a second click without moving the pointer goes back up. Phones keep
    the round button in the corner, where Back to top takes its place. It
    goes once the footer is on screen. */
function FootJump() {
  const [footInView, setFootInView] = useState(false)
  const [x, setX] = useState<number | null>(null)
  const btnRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const foot = document.querySelector('.site-foot')
    if (!foot || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([e]) => setFootInView(e.isIntersecting))
    io.observe(foot)
    return () => io.disconnect()
  }, [])
  useEffect(() => {
    /* Back to top's centre across the page. It sits in the footer, so
       scrolling never moves it sideways; only the window's width does. */
    const place = () => {
      const top = document.querySelector('.to-top')
      if (!top) return
      const r = top.getBoundingClientRect()
      if (r.width) setX(Math.round(r.left + r.width / 2))
    }
    place()
    window.addEventListener('resize', place)
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(place) : null
    ro?.observe(document.body)
    return () => {
      window.removeEventListener('resize', place)
      ro?.disconnect()
    }
  }, [])
  const go = () => {
    const top = document.querySelector('.to-top')
    const me = btnRef.current
    if (!top || !me || window.matchMedia('(max-width: 640px)').matches) {
      scrollToFooter()
      return
    }
    /* Where Back to top's centre is now, measured against this button's. */
    const m = me.getBoundingClientRect()
    const aimY = m.top + m.height / 2
    const gap = () => {
      const t = top.getBoundingClientRect()
      return t.top + t.height / 2 - aimY
    }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollBy({ top: gap(), behavior: reduced ? 'auto' : 'smooth' })
    /* Pictures above load on the way down and push the footer further, so
       check again once the scroll settles and close what is left. */
    let tries = 0
    const finish = () => {
      const d = gap()
      if (Math.abs(d) > 1 && tries++ < 5) {
        window.scrollBy({ top: d, behavior: reduced ? 'auto' : 'smooth' })
        window.setTimeout(finish, 500)
      }
    }
    window.setTimeout(finish, 900)
  }
  return (
    <button
      ref={btnRef}
      type="button"
      className={`to-foot foot-jump${footInView ? ' is-away' : ''}`}
      style={x === null ? undefined : ({ '--jump-x': `${x}px` } as React.CSSProperties)}
      onClick={go}
      aria-label="Down to footer"
      tabIndex={footInView ? -1 : undefined}
    >
      <svg className="to-top-arrow" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 5v14M5.5 12.5 12 19l6.5-6.5" fill="none" stroke="currentColor"
              strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="to-top-label">Down to footer</span>
    </button>
  )
}

/** The footer jump on a phone. Same motion as Back to top: smooth, unless
    the reader has asked for less motion. */
function scrollToFooter() {
  const foot = document.querySelector('.site-foot')
  if (foot) phoneJump(foot.getBoundingClientRect().top + window.scrollY)
}

/** Franchise revenue was taken out as a sort (Joe, 13 Dec); old links
    that ask for it get oldest first. Most and least iconic work on every
    list, across franchises too (Joe, 13 Dec). */
function shownSort(sort: SortKey, _universe: string): SortKey {
  if (sort === 'revenue') return 'oldest'
  return sort
}

/** "First Disney card", or "First card from The Boys" where the name already
 *  starts with an article. */
const firstLabel = (name: string) => (/^(The|A) /.test(name) ? `First card from ${name}` : `First ${name} card`)

/**
 * What kind of entry a tile is, in small labels on the photo's corner: the
 * first card of its franchise, a sticker, an oddball or a cameo.
 *
 * Each label explains itself under a mouse, a tap or the keyboard (Joe, 20
 * Dec 2026). They sit beside the tile's link, because a button cannot live
 * inside one.
 */
function TileTags({ card, firstIds }: { card: Card; firstIds: Set<string> }) {
  const [open, setOpen] = useState<string | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  const tipId = useId()
  useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(null)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(null)
    }
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const tags: { kind: string; label: string; tip: string; lifts: boolean }[] = []
  /* Every franchise first carries its label on every list, and the set follows
     the hide boxes: hiding an oddball first passes the label to the
     franchise's next card (Joe, 13 Dec). `lifts`: the entry has a stand-in of
     the other kind, so hovering the card lifts the matching switch in the
     toolbar a little (Joe, 13 Dec). */
  if (firstIds.has(card.id)) {
    const name = firstsUniverse(card.franchise)
    const article = /^(The|A) /.test(name)
    tags.push({
      kind: 'first',
      label: firstLabel(name),
      tip: `The earliest ${article ? `card from ${name}` : `${name} card`} ${isUniverseFirst(card) ? 'found so far.' : 'left with your switches off.'}`,
      lifts: true,
    })
  }
  if (card.sticker)
    tags.push({ kind: 'sticker', label: 'Sticker', tip: 'A peel-off sticker. Stickers count as rookie cards here.', lifts: !!card.cardInstead })
  if (card.oddball)
    tags.push({
      kind: 'oddball',
      label: 'Oddball',
      tip: 'Not a standard trading card. It may be a menko, a phone card, a playing card or a giveaway. It still counts.',
      lifts: !!card.ordinaryInstead,
    })
  if (card.cameo)
    tags.push({ kind: 'cameo', label: 'Cameo', tip: 'The character is on the card, but the card is not about them.', lifts: !!card.starringInstead })
  if (!tags.length) return null
  const shown = tags.find((t) => t.kind === open)
  return (
    <div className="tile-tags" ref={ref} onPointerLeave={(e) => e.pointerType === 'mouse' && setOpen(null)}>
      {/* One line, always (Joe, 20 Dec). With three labels on a phone the
          franchise one drops its last word; a long franchise name is cut. */}
      <div className={tags.length > 2 ? 'tile-tag-row is-full' : 'tile-tag-row'}>
      {tags.map((t) => (
        <button
          key={t.kind}
          type="button"
          className={`tile-tag tag-${t.kind}${t.lifts ? ' tag-lifts' : ''}`}
          aria-expanded={open === t.kind}
          aria-controls={open === t.kind ? tipId : undefined}
          onPointerEnter={(e) => e.pointerType === 'mouse' && setOpen(t.kind)}
          onClick={(e) => {
            /* A mouse has already opened it by arriving. */
            const mouse = (e.nativeEvent as PointerEvent).pointerType === 'mouse'
            setOpen(!mouse && open === t.kind ? null : t.kind)
          }}
        >
          <span>
            {t.label.endsWith(' card') ? (
              <>
                {t.label.slice(0, -5)}
                <span className="tag-card"> card</span>
              </>
            ) : (
              t.label
            )}
          </span>
        </button>
      ))}
      </div>
      {shown && (
        <p className="tile-tip" id={tipId} role="status">
          {shown.tip}
        </p>
      )}
    </div>
  )
}
