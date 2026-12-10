import RULES from '../data/method-rules.json'
import {
  createFileRoute,
  Link,
  useNavigate,
  useRouterState,
  useSearch,
} from '@tanstack/react-router'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  cards,
  cardsInTab,
  withPictures,
  pokemonListTcg,
  cardStatus,
  TAB_LABELS,
  TAB_LABELS_SHORT,
  TAB_BLURBS,
  compareChronologically,
  PRICE_BASIS_LABEL,
  CATEGORY_LABELS_SHORT,
  priceValue,
  listPrice,
  headSrc,
  popValue,
  isUniverseFirst,
  listFromPath,
  listPath,
  TAB_IDS,
  GENERATIONS,
  REGIONS,
  TYPES,
  dexArt,
  dexNumber,
  fold,
  matchesSearch,
  buyQuery,
  EBAY_SEARCH,
  EBAY_DISCLOSURE,
  MERCARI_SEARCH,
  isJapaneseIssue,
  hasOpenQuestion,
  type Tab,
  type View,
  type Card,
  type CardStatus,
} from '../lib/cards'
import { useEasterEggs, type Egg } from '../lib/eggs'
import { CardDetail } from '../components/CardDetail'
import { Hero } from '../components/Hero'
import { PriceLadder } from '../components/PriceLadder'
import { retryImage } from '../lib/retryImage'
import type { CardDetail as CardDetailData, FullCard } from '../lib/cardDetails'
import { getCardDisplay } from '../lib/cardDisplay'
import { getUniverse } from '../lib/universes'
import { listTitle, NOT_FOUND_TITLE, usePageTitle } from '../lib/pageTitle'

/* Three absences, and saying the wrong one is a lie about the franchise.
   Knuckles has a 1994 Panini sticker named in his own set line; what he has
   not got is a photograph of it. Totoro has neither — but Ghibli did licence
   telephone cards, so "never released" would be false of him too. Calvin and
   Hobbes is the only kind this collection can state flatly. */
/** How far Random can be walked back. Longer than anyone reaches for. */
const MAX_TRAIL = 30

/** The thumbnail the peek panel shows. */
const thumbSrc = (image: string) =>
  `${import.meta.env.BASE_URL}cards/thumbs/${image.replace(/\.jpg$/, '.webp')}`

/**
 * Resolves once an image is decoded and ready to paint in the same frame it
 * is assigned — or after `cap` ms, whichever comes first.
 *
 * The cap is the point. Waiting on the network before honouring a click is a
 * trade: a few frames buys a clean swap, half a second buys a button that
 * feels broken. A cached thumbnail resolves immediately; a cold one on a bad
 * line gives up and swaps anyway, which is no worse than before.
 */
function decoded(src: string, cap = 260): Promise<void> {
  return new Promise((resolve) => {
    const img = new Image()
    const done = () => resolve()
    const timer = setTimeout(done, cap)
    const finish = () => {
      clearTimeout(timer)
      done()
    }
    img.src = src
    img.decode().then(finish, finish)
  })
}

const NO_CARD_LABEL: Record<CardStatus, string> = {
  named: 'Photograph still to come',
  unidentified: 'No card identified yet',
  none: 'No card ever released',
}

/**
 * The handful of facts you want before deciding whether to open a card.
 *
 * Not the card page in a drawer: that is an article. This is the year, the
 * set line in full rather than clamped to two lines, what it sells for, and
 * whether the entry has an open question — then a way in.
 */
/* One card's prose, fetched on its own (see lib/cardDetails). The panel asks
   for it the moment it opens, so it usually arrives before anyone reads that
   far, and every card already opened is cached for the rest of the visit. */
function usePeekDetail(id: string | undefined): CardDetailData | undefined {
  const [detail, setDetail] = useState<CardDetailData | undefined>(undefined)
  useEffect(() => {
    if (!id) {
      setDetail(undefined)
      return
    }
    let live = true
    void import('../lib/cardDetails').then(async (m) => {
      const hit = m.cachedDetail(id)
      if (hit) {
        if (live) setDetail(hit)
        return
      }
      if (live) setDetail(undefined)
      try {
        const d = await m.loadDetail(id)
        if (live) setDetail(d)
      } catch {
        /* The panel still has everything from cards.json; only the prose is missing. */
      }
    })
    return () => {
      live = false
    }
  }, [id])
  return detail
}

function PeekPanel({
  card,
  onClose,
  onOpenFull,
  onBack,
}: {
  card: Card | null
  onClose: () => void
  onOpenFull?: (id: string) => void
  /** Only passed once Random has somewhere to go back to. */
  onBack?: () => void
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (card) heading.current?.focus()
  }, [card])
  const detail = usePeekDetail(card?.virtual ? undefined : card?.id)

  if (!card) return null
  const pop = popValue(card)
  const first = isUniverseFirst(card)

  /* The panel came in from the right, so what sends it back is an arrow
     pointing right — not a cross, which says "destroy" rather than "put
     away". There are two because the panel is tall: one where you arrived
     and one where you finish reading, so the way out is never a scroll
     away. */
  const dismiss = (where: string) => (
    <button
      type="button"
      className={`peek-dismiss peek-dismiss-${where}`}
      onClick={onClose}
      aria-label="Close summary"
    >
      <span aria-hidden="true">→</span>
    </button>
  )

  return (
    <aside className="peek" aria-label={`${card.character}, summary`}>
      <header className="peek-bar">
        {dismiss('top')}
        {first && <span className="peek-badge">Franchise first</span>}
      </header>

      <div className="peek-stage">
        {/* The strip this sits in is reserved whether the button is there or
            not, so the photo does not move the first time Random is rolled
            twice. It is above the art rather than on it: on a slab scan the
            top of the picture is the PSA label, which is the part of the
            photograph a reader most wants unobstructed. */}
        {onBack && (
          <button type="button" className="peek-back" onClick={onBack}>
            <span aria-hidden="true">←</span> Back
          </button>
        )}
        {/* The peek does not step through photographs — it has one arrow for
            Back already, and a second pair on the picture would read as a
            card pager. It says how many there are, which is the thing a
            reader needs in order to know the full entry is worth opening. */}
        {card.extraImages && card.extraImages.length > 0 && (
          <span className="peek-photo-count">{card.extraImages.length + 1} photographs</span>
        )}
        {card.virtual ? (
          <div className="peek-art dex-peek-art">
            <img src={dexArt(card)!} alt={card.character} width={240} height={240} />
            <span className="dex-uncarded">First card not yet identified</span>
          </div>
        ) : card.image ? (
          <img
            className="peek-art"
            src={thumbSrc(card.image)}
                    onError={retryImage}
            alt={card.character}
            width={480}
            height={672}
          />
        ) : (
card.dex ? (
          <div className="peek-art dex-peek-art">
            <img src={dexArt(card)!} alt={card.character} width={240} height={240} />
            <span className="dex-uncarded">Photograph still to come</span>
          </div>
        ) : (
                    <div className="peek-art no-card-art">
            <span className="no-card-mark">?</span>
            <span className="no-card-label">{NO_CARD_LABEL[cardStatus(card)]}</span>
          </div>
        )
        )}
      </div>

      <div className="peek-body">
        <div className="franchise">
          <span className="franchise-name">
            {card.dex ? `Pokémon ${dexNumber(card.dex)}` : getUniverse(card.franchise)}
          </span>
          <span className="tile-year">{card.virtual ? `Gen ${card.dex!.gen}` : card.year}</span>
        </div>
        <h2 tabIndex={-1} ref={heading}>
          {card.character}
        </h2>
        <p className="peek-set" translate="no">
          {card.virtual ? 'No card identified yet.' : card.setInfo}
        </p>

        {/* Everything measurable about the card, on its own rules. The panel
            used to end after the button and leave a third of itself empty;
            these are the facts a reader was opening the entry to check. */}
        <dl className="peek-facts">
          {card.dex && (
            <>
              <div>
                <dt>Region</dt>
                <dd>{card.dex.region}</dd>
              </div>
              <div>
                <dt>Type</dt>
                <dd>{card.dex.types.join(' / ')}</dd>
              </div>
            </>
          )}
          <div>
            <dt>{listPrice(card) ? PRICE_BASIS_LABEL[card.priceBasis] || 'Value' : 'Value'}</dt>
            <dd className="peek-price">{listPrice(card) ?? '—'}</dd>
          </div>
          {pop !== null && (
            <div>
              <dt>PSA graded</dt>
              <dd>{pop.toLocaleString()}</dd>
            </div>
          )}
          {/* The franchise's place on Wikipedia's list of the highest-grossing
              media franchises, with the lifetime revenue that puts it there.
              "Franchise rank" alone read as a rank within this site. */}
          {card.mediaRank !== null && (
            <div>
              <dt>Highest-grossing franchises</dt>
              <dd>
                #{card.mediaRank} of all time
                {card.revenueBillions !== null && (
                  <span className="peek-sub">
                    {' '}
                    · ${card.revenueBillions >= 10 ? Math.round(card.revenueBillions) : card.revenueBillions.toFixed(1)}bn
                  </span>
                )}
              </dd>
            </div>
          )}
          <div>
            <dt>Appears in</dt>
            <dd className="peek-lists">
              {[
                ...card.categories.map((c) => CATEGORY_LABELS_SHORT[c]),
                ...(first ? ['Franchise firsts'] : []),
              ].join(' · ') || '—'}
            </dd>
          </div>
          {hasOpenQuestion(card) && (
            <div className="peek-fact-wide">
              <dt>Still unresolved</dt>
              <dd className="peek-open-question">This entry has an open question</dd>
            </div>
          )}
        </dl>

        {/* The rest of what a reader opens the entry for, in the room the
            panel had left over: what is on the card, where to find one, and
            where the claims come from. The full entry still has the notes,
            the graded prices and the pager. */}
        {!card.virtual && (card.rawMedian || (detail?.gradedPrices?.length ?? 0) > 0) && (
          <section className="peek-section">
            <h3 className="field-label">Price by grade</h3>
            <PriceLadder card={card} graded={detail?.gradedPrices} />
          </section>
        )}

        {detail?.description && (
          <section className="peek-section">
            <h3 className="field-label">The card</h3>
            {detail.description.split('\n\n').map((para, i) => (
              <p key={i} className="peek-prose">
                {para}
              </p>
            ))}
          </section>
        )}

        {card.image && !card.virtual && (
          <section className="peek-section">
            <h3 className="field-label">Find one</h3>
            <p className="buy-row">
              <a className="buy-link" href={EBAY_SEARCH(buyQuery(card), 'frc-peek')} target="_blank" rel="sponsored noreferrer nofollow">
                Search eBay
              </a>
              {isJapaneseIssue(card) && (
                <a className="buy-link" href={MERCARI_SEARCH(buyQuery(card))} target="_blank" rel="noreferrer nofollow">
                  Search Mercari Japan
                </a>
              )}
            </p>
            <p className="buy-disclosure">{EBAY_DISCLOSURE}</p>
          </section>
        )}

        {detail?.credit && (
          <section className="peek-section">
            <h3 className="field-label">Credit</h3>
            <p className="peek-prose">
              {detail.credit.what}{' '}
              <a href={detail.credit.url} target="_blank" rel="noreferrer">
                {detail.credit.name}
              </a>
              , used with permission.
            </p>
          </section>
        )}

        {detail?.sources && detail.sources.length > 0 && (
          <section className="peek-section">
            <h3 className="field-label">Sources</h3>
            <ul className="source-list">
              {detail.sources.map((source) => (
                <li key={source.url}>
                  <a href={source.url} target="_blank" rel="noreferrer">
                    {source.label}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <footer className="peek-foot">
        {dismiss('bottom')}
        {card.virtual ? (
          <span className="peek-open peek-open-none">No entry yet</span>
        ) : (
        <Link
          to="/cards/$cardId"
          params={{ cardId: card.id }}
          className="peek-open"
          viewTransition
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
            if (!onOpenFull) return
            e.preventDefault()
            onOpenFull(card.id)
          }}
        >
          Open full entry
        </Link>
        )}
      </footer>
    </aside>
  )
}

/**
 * A Pokémon whose first card has not been found yet.
 *
 * It is in the list so the list is the whole Pokédex, and it has to look
 * like it belongs there without pretending to be a card. So the frame shows
 * the official artwork, not a photograph, and says outright that no card has
 * been identified; the line that carries a set name on every other tile
 * carries its region and types instead, and the price reads as nothing.
 *
 * There is no page to open, so on a desktop it opens the summary panel and
 * on a phone it does nothing: everything it knows is already on the tile.
 */
function DexTile({
  card,
  peeked,
  onOpen,
}: {
  card: Card
  peeked: boolean
  onOpen: (el: HTMLElement) => void
}) {
  const d = card.dex!
  return (
    <button
      type="button"
      className={`card-tile dex-tile${peeked ? ' is-peeked' : ''}`}
      onClick={(e) => {
        if (window.matchMedia('(min-width: 1024px)').matches) onOpen(e.currentTarget)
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
          <span className="price-none">—</span>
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

type SortKey =
  | 'oldest'
  | 'newest'
  | 'revenue'
  | 'name'
  | 'price-high'
  | 'price-low'
  | 'pop-high'
  | 'pop-low'
  | 'dex'

const TABS: Tab[] = TAB_IDS
const SORT_KEYS: SortKey[] = [
  'oldest',
  'newest',
  'revenue',
  'name',
  'price-high',
  'price-low',
  'pop-high',
  'pop-low',
  'dex',
]
/** A tickbox with an (i) that explains it, in the definition page's words. */
function TickRow({
  id,
  open,
  onToggle,
  children,
}: {
  id: string
  open: boolean
  onToggle: (id: string | null) => void
  children: React.ReactNode
}) {
  const help = RULES.filters.find((f) => f.id === id)!
  /* The text hangs from the row's right edge, unless the tickboxes have
     wrapped to the left of the window and it would run off the screen. */
  const [fromLeft, setFromLeft] = useState(false)
  return (
    <div className="tick-row">
      {children}
      <button
        type="button"
        className="tick-info"
        aria-label={`About “${help.term}”`}
        aria-expanded={open}
        aria-controls={`tick-tip-${id}`}
        onClick={(e) => {
          const row = e.currentTarget.parentElement!.getBoundingClientRect()
          setFromLeft(row.right < 330)
          onToggle(open ? null : id)
        }}
      >
        <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
          <circle cx="8" cy="8" r="6.6" fill="none" stroke="currentColor" strokeWidth="1.3" />
          <path d="M8 7.2v4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="8" cy="4.9" r="0.95" fill="currentColor" />
        </svg>
      </button>
      <div id={`tick-tip-${id}`} className={`tick-tip${fromLeft ? ' from-left' : ''}`} hidden={!open}>
        {help.body}
        {help.link && (
          <Link to="/contribute" className="tick-tip-link">
            {help.link}
          </Link>
        )}
      </div>
    </div>
  )
}

const VIEWS: View[] = ['gallery', 'checklist']

/** The tab the site opens on. Must be a member of TABS. */
const DEFAULT_TAB: Tab = 'rookies'

/** Every list reads best in the order it happened. */
const DEFAULT_SORT: Record<Tab, SortKey> = {
  universe: 'oldest',
  tcg: 'oldest',
  rookies: 'oldest',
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
type GallerySearch = {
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
  /** Every list: true also shows entries with no photograph, hidden by default. */
  nopics?: true
}

/** A tickbox in the query string. */
const isOn = (v: unknown): true | undefined =>
  v === true || v === 'true' || v === '1' || v === 1 ? true : undefined

/** A query string is user input: take a value only if it is one we issue. */
function oneOf<T extends string>(value: unknown, allowed: readonly T[]): T | undefined {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : undefined
}

/**
 * Drops anything sitting at its default, so the query string carries only
 * what a reader actually changed. The default sort depends on the tab, so the
 * tab has to be resolved first.
 */
function withoutDefaults(s: GallerySearch): GallerySearch {
  const tab = s.tab ?? DEFAULT_TAB
  const out: GallerySearch = {}
  if (tab !== DEFAULT_TAB) out.tab = tab
  if (s.q) out.q = s.q
  if (s.universe && s.universe !== 'All') out.universe = s.universe
  if (s.gen) out.gen = s.gen
  if (s.region) out.region = s.region
  if (s.type) out.type = s.type
  if (s.tcg) out.tcg = true
  if (s.cards) out.cards = true
  if (s.odd) out.odd = true
  if (s.nopics) out.nopics = true
  if (s.sort && s.sort !== DEFAULT_SORT[tab]) out.sort = s.sort
  if (s.view && s.view !== 'gallery') out.view = s.view
  if (s.card) out.card = s.card
  return out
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
  rookies: 'Mario, Scooby-Doo, SpongeBob…',
  universe: 'Disney, Star Wars, Marvel…',
  tcg: 'Magic, Yu-Gi-Oh!, One Piece…',
  pokemon: 'Pikachu, Charizard, Mewtwo…',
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
    gen: oneOf(search.gen, GENERATIONS),
    region: oneOf(search.region, REGIONS),
    type: oneOf(search.type, TYPES),
    tcg: isOn(search.tcg),
    cards: isOn(search.cards),
    odd: isOn(search.odd),
    nopics: isOn(search.nopics),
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

export const Route = createFileRoute('/')({
  validateSearch: gallerySearch,
  component: HomePage,
})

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
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const fromPath = listFromPath(stripBase(pathname))
  /* A name that is not a list: /FRC/nonsense matched the /$list route. This
     was the route's loader until the loader cost the page its server-rendered
     markup; the check is the same, it just happens during render. */
  const unknownList = fromPath === null
  const tab = fromPath?.tab ?? DEFAULT_TAB
  const view: View = fromPath?.view ?? 'gallery'
  usePageTitle(unknownList ? NOT_FOUND_TITLE : listTitle(tab, view))
  const sort = oneOf(params.sort, SORT_KEYS) ?? DEFAULT_SORT[tab]
  const urlQuery = typeof params.q === 'string' ? params.q.slice(0, 100) : ''
  const requestedUniverse = typeof params.universe === 'string' ? params.universe : 'All'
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
  const hide = useMemo(
    () => ({ stickers: cardsOnly, oddballs: noOddballs }),
    [cardsOnly, noOddballs],
  )
  /* Entries with no photograph are hidden until a reader asks for them
     (Joe, 9 Dec 2026). Their pages and search-engine listings are unchanged. */
  const picturesOnly = params.nopics !== true
  const openCardId = typeof params.card === 'string' ? params.card : undefined

  /* Phones have no checklist (Joe, 9 Dec 2026), so a link to one, or a window
     narrowed to phone width, shows the same list as a gallery. */
  useEffect(() => {
    if (view !== 'checklist') return
    const phone = window.matchMedia('(max-width: 640px)')
    const toGallery = () => {
      if (!phone.matches) return
      navigate({
        to: listPath(tab, 'gallery'),
        search: (prev: GallerySearch) => prev,
        replace: true,
        resetScroll: false,
      } as unknown as NavArgs)
    }
    toGallery()
    phone.addEventListener('change', toGallery)
    return () => phone.removeEventListener('change', toGallery)
  }, [view, tab, navigate])

  /* A link made before the lists became paths. Resolve it to the path it
     means and replace the URL, so the old form never shows in the bar and
     never gets shared on again. */
  useEffect(() => {
    if (!params.tab && !params.view) return
    const legacyTab = oneOf(params.tab, TABS) ?? DEFAULT_TAB
    const legacyView: View = oneOf(params.view, VIEWS) ?? 'gallery'
    navigate({
      to: listPath(legacyTab, legacyView),
      search: () => withoutDefaults({ ...params, tab: undefined, view: undefined }),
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
      search: (prev: GallerySearch) => withoutDefaults({ ...prev, ...next }),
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
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return
      const el = document.activeElement
      if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) return
      // A single-character shortcut must not fire while the user is typing.
      // The three element checks above miss contenteditable, which is the
      // remaining way to be typing without being in a form control.
      if (el instanceof HTMLElement && el.isContentEditable) return
      e.preventDefault()
      searchRef.current?.focus()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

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
      const el = document.querySelector<HTMLElement>(`a.card-tile[href$="/cards/${id}"]`)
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

  /* The peek panel. See eggs.ts for the other keyboard listener on this page.

     A card page is two screens of reading on a desktop and three and a half
     on a phone, so it is an article and does not belong in a panel. This is
     deliberately not that: the handful of facts you want when deciding
     whether to open a card at all. Clicking another tile swaps it, which is
     the thing the gallery could not do before — you can go through twenty
     cards without leaving the grid.

     Desktop only, and not modal. The grid stays live behind it and the page
     simply narrows, so nothing is covered. Below 1024px a tile navigates the
     way it always has, because a panel holding anything useful would be the
     whole screen, which is the page we already have. */
  const [peek, setPeek] = useState<Card | null>(null)
  const peekedTile = useRef<HTMLElement | null>(null)

  /* Where Random has been, newest last. Only Random fills it: clicking a tile
     is a deliberate move somewhere else, so it starts the trail again. */
  const [trail, setTrail] = useState<Card[]>([])

  /* Clicks come faster than images decode. Without this, three quick rolls
     can resolve out of order and leave the panel on the second card. */
  const roll = useRef(0)

  /** A tile or checklist row opening the panel, which is not a roll. */
  const showPeek = useCallback((card: Card, from: HTMLElement | null) => {
    roll.current++
    peekedTile.current = from
    setTrail([])
    setPeek(card)
  }, [])

  /**
   * Random: one card out of the whole database, every entry equally likely.
   *
   * Deliberately NOT drawn from the tab you are looking at, and not weighted
   * by how many lists a card belongs to. Mario sits in Icons, Universe Firsts
   * and Media; if the draw ran over the lists he would come up three times as
   * often as a card that sits in one. The pool is the card table itself, so
   * each entry is one ticket. It is also the only way to reach the handful of
   * entries that no tab currently lists.
   *
   * Re-rolling with the panel open never hands back the card already open —
   * a button that looks like it did nothing reads as broken.
   */
  const openRandom = useCallback(async () => {
    const open = peek?.id ?? openCardId
    /* The list on screen, not the whole table. On Pokemon a roll is a
       Pokemon; on trading card games it is a game's first card. Still one
       ticket per entry in that list, and deliberately blind to the search
       box and the filters: Random is for finding something you were not
       looking for, so narrowing it to what you typed would defeat it. */
    /* On a phone a roll opens the card's own page rather than the side
       panel, and a Pokémon with no first card identified has no page: drawing
       one led to a 404. There, the draw is from the entries that have one. */
    const wide = window.matchMedia('(min-width: 1024px)').matches
    const all = cardsInTab(tab, hide)
    const list = picturesOnly ? withPictures(all, hide) : all
    const pool = wide ? list : list.filter((c) => !c.virtual)
    let card = pool[Math.floor(Math.random() * pool.length)]
    if (open && pool.length > 1) {
      while (card.id === open) card = pool[Math.floor(Math.random() * pool.length)]
    }
    if (!wide) {
      navigate({ to: '/cards/$cardId', params: { cardId: card.id } })
      return
    }
    const token = ++roll.current
    /* The <img> element survives the swap, so changing its src re-lays the
       panel out at once while the pixels still show the old card: you watch
       the card you were reading jump to the next one's size and only then
       become the next one. Decoding first makes the change a single frame.
       It is capped, so a cold image on a slow line delays the click by a
       quarter second rather than swallowing it. */
    if (card.image) await decoded(thumbSrc(card.image))
    /* A later click already won. Drop this one rather than overwriting it. */
    if (token !== roll.current) return
    /* No tile to come back to — focus stays on the button, so you can hit it
       again and again without reaching for the mouse. */
    peekedTile.current = null
    if (peek) setTrail((t) => [...t, peek].slice(-MAX_TRAIL))
    setPeek(card)
  }, [peek, openCardId, navigate, tab, hide, picturesOnly])

  /** Back to the card the last roll replaced. Already decoded, so instant. */
  const goBack = useCallback(() => {
    roll.current++
    const previous = trail[trail.length - 1]
    if (!previous) return
    setTrail((t) => t.slice(0, -1))
    setPeek(previous)
  }, [trail])

  const closePeek = useCallback(() => {
    roll.current++
    setPeek(null)
    setTrail([])
    peekedTile.current?.focus()
    peekedTile.current = null
  }, [])

  useEffect(() => {
    if (!peek) return
    /* The entry this panel is summarising is the one most likely to be
       opened next, and its prose is a separate 130KB chunk. Fetching it now
       means the overlay has nothing to wait for later. */
    void import('../lib/cardDetails').then((m) => m.loadDetail(peek.id).catch(() => {}))
    document.documentElement.classList.add('has-peek')
    const onKey = (e: KeyboardEvent) => {
      // The overlay is on top, so Escape belongs to it first.
      if (e.key === 'Escape' && !document.querySelector('.overlay-sheet')) closePeek()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.documentElement.classList.remove('has-peek')
      window.removeEventListener('keydown', onKey)
    }
  }, [peek, closePeek])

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
    if (!card) return
    /* A ?card= link shared to a phone would otherwise land on the gallery
       with the overlay suppressed and no sign of what was meant. Below the
       width where the overlay exists, the link resolves to the card's own
       page — which is the canonical URL for it anyway. */
    if (!window.matchMedia('(min-width: 1024px)').matches) {
      navigate({ to: '/cards/$cardId', params: { cardId: card.id }, replace: true })
      return
    }
    let live = true
    import('../lib/cardDetails')
      .then(({ loadFullCard }) => loadFullCard(card))
      .then((full) => {
        if (live) setOpenCard(full)
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [openCardId, navigate])

  const closeCard = useCallback(() => {
    update({ card: undefined })
  }, [])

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
  /* A list with no stickers in it has no use for the box that hides them. */
  const hasStickers = useMemo(() => cardsInTab(tab).some((c) => c.sticker), [tab])
  const hasOddballs = useMemo(() => cardsInTab(tab).some((c) => c.oddball), [tab])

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
    return [...counts.entries()].sort(
      // Biggest universes first, so Marvel and DC lead rather than hiding in the A-Z.
      ([aName, aCount], [bName, bCount]) => bCount - aCount || aName.localeCompare(bName),
    )
  }, [inTab])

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
  const ticksChanged = tcgOnly || cardsOnly || noOddballs || !picturesOnly
  const filtersChanged =
    universe !== 'All' || !!gen || !!region || !!dexType || tcgOnly || cardsOnly || noOddballs || !picturesOnly || sort !== DEFAULT_SORT[tab]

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

  const filtered = useMemo(() => {
    const result = inTab.filter(matches)

    return result.sort((a, b) => {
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
      if (sort === 'revenue') {
        // TCG-only entries have no media revenue figure — sort those last.
        if (a.revenueBillions === null && b.revenueBillions === null) return compareChronologically(a, b)
        if (a.revenueBillions === null) return 1
        if (b.revenueBillions === null) return -1
        return b.revenueBillions - a.revenueBillions
      }
      return compareChronologically(a, b, sort === 'newest')
    })
  }, [inTab, matches, sort])

  /* A search that only finds entries with no photograph says so, rather than
     claiming the character is not here. */
  const hiddenMatches = filtered.length === 0 && picturesOnly ? everyInTab.filter(matches).length : 0

  /* Said only when a filter has actually narrowed the list; the tab pill
     already gives the full count. Empty otherwise, in a slot that stays. */
  const countText =
    filtered.length !== inTab.length ? (
      <>
        {/* Dropped on a phone, where the slot beside Sort is narrow. */}
        <span className="rc-word">Showing </span>
        {filtered.length} of {inTab.length}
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
      search: () => withoutDefaults({ q: params.q, card: params.card, cards: params.cards, odd: params.odd, nopics: params.nopics, ...keep }),
      resetScroll: false,
    } as unknown as NavArgs)
  }

  function switchTab(next: Tab) {
    // A deliberate press, so it goes on the history stack and back undoes it.
    goTo(next, view, { sort: DEFAULT_SORT[next] })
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
      sort: DEFAULT_SORT[tab],
    })
  }

  const showHero = tab === 'rookies' && view === 'gallery'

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
      {showHero && <Hero />}
      {/* Where the toolbar sits in the page before it sticks. Switching list
          scrolls back to here, and no further. */}
      <div ref={toolbarAnchor} aria-hidden="true" />
      <div className="toolbar" ref={toolbarRef}>
        {/* These were role="tablist" / role="tab" / aria-selected, but the
            pattern was only half built: no tabpanel, no aria-controls, no
            roving tabindex and no arrow-key handler, so a screen reader
            announced "tab, 1 of 3" pointing at nothing and the keys a tablist
            promises did nothing. They are three filter buttons, so they are
            marked as three filter buttons, matching the view toggle below. */}
        {/* Which list, and how to look at it, on one line. The view toggle
            used to sit at the bottom of the controls, two rows below the
            thing it changes. */}
        <div className="tabs-row">
        <div className="tabs" role="group" aria-label="Card lists">
          {TABS.map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={tab === c}
              /* A drawn tooltip, not the browser's title attribute. The
                 title tooltip waits about a second, is the size of the
                 system font and never appears on a touch screen, so in
                 practice nobody saw it. This shows on hover and on keyboard
                 focus, and the same element is the button's accessible
                 description. */
              aria-describedby={`tab-blurb-${c}`}
              className={`tab${tab === c ? ' active' : ''}`}
              onClick={(e) => {
                /* A touch screen has no hover, so there the "i" is its own
                   target: a tap on it opens the definition and leaves the
                   list alone. Anywhere else on the pill switches list. */
                if (
                  (e.target as Element).closest('.tab-info-hit') &&
                  window.matchMedia('(hover: none)').matches
                ) {
                  setTipOpen((open) => (open === c ? null : c))
                  return
                }
                setTipOpen(null)
                switchTab(c)
              }}
            >
              <span
                id={`tab-blurb-${c}`}
                className={`tab-tip${tipOpen === c ? ' is-open' : ''}`}
                role="tooltip"
              >
                {TAB_BLURBS[c]}
              </span>
              <span className="tab-label-full">{TAB_LABELS[c]}</span>
              <span className="tab-label-short">{TAB_LABELS_SHORT[c]}</span>
              <span className="tab-count">{tabCounts[c]}</span>
              {/* Says there is something to hover for. Drawn, not a letter
                  in a font, so it sits on the same stroke as the other
                  icons in the bar. */}
              <span className="tab-info-hit">
                <svg className="tab-info" viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
                  <circle cx="8" cy="8" r="6.6" fill="none" stroke="currentColor" strokeWidth="1.3" />
                  <path d="M8 7.2v4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                  <circle cx="8" cy="4.9" r="0.95" fill="currentColor" />
                </svg>
              </span>
            </button>
          ))}
        </div>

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
          aria-label="View"
          data-view={view}
        >
          <button
            type="button"
            className={view === 'gallery' ? 'on' : ''}
            aria-pressed={view === 'gallery'}
            onClick={() => {
              setShowFilters(false)
              if (view !== 'gallery') goTo(tab, 'gallery')
            }}
          >
            Gallery
          </button>
          <button
            type="button"
            className={`checklist-btn${view === 'checklist' ? ' on' : ''}`}
            aria-pressed={view === 'checklist'}
            onClick={() => goTo(tab, 'checklist')}
          >
            Checklist
          </button>
          {/* Phones have no checklist; this takes its place. */}
          <button
            type="button"
            className="filters-btn"
            aria-expanded={showFilters}
            aria-controls="list-controls"
            onClick={() => setShowFilters((open) => !open)}
          >
            Filters
            {/* Says a filter is on while they are put away. */}
            {!showFilters && filtersChanged && <span className="filters-dot" aria-hidden="true" />}
            {!showFilters && filtersChanged && <span className="sr-only"> (filters applied)</span>}
          </button>
        </div>
        </div>
        </div>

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
                    {name} ({count})
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="control pill-select w-sort">
            <span className="pill-label">Sort</span>
            <select value={sort} onChange={(e) => update({ sort: e.target.value as SortKey })}>
              {isPokemon && <option value="dex">Pokédex order</option>}
              <option value="revenue">Franchise revenue</option>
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

          {/* The tickboxes, one above another at the end of the row, so the
              dropdowns before them line up from list to list. On a phone the
              button shows them as a dropdown. */}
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
          <div id="tick-options" className={`ticks${showTicks ? ' is-open' : ''}`}>
            {isPokemon && (
              <TickRow id="tcg" open={tickTip === 'tcg'} onToggle={setTickTip}>
                <label className="control tick">
                  <input
                    type="checkbox"
                    checked={tcgOnly}
                    onChange={(e) => update({ tcg: e.target.checked ? true : undefined })}
                  />
                  <span>Pokémon TCG only</span>
                </label>
              </TickRow>
            )}
            {/* Stickers are graded and count as firsts here, but some
                collectors want cardboard only. */}
            {hasStickers && (
              <TickRow id="stickers" open={tickTip === 'stickers'} onToggle={setTickTip}>
                <label className="control tick">
                  <input
                    type="checkbox"
                    checked={cardsOnly}
                    onChange={(e) => update({ cards: e.target.checked ? true : undefined })}
                  />
                  <span>Hide stickers</span>
                </label>
              </TickRow>
            )}
            {hasOddballs && (
              <TickRow id="oddballs" open={tickTip === 'oddballs'} onToggle={setTickTip}>
                <label className="control tick">
                  <input
                    type="checkbox"
                    checked={noOddballs}
                    onChange={(e) => update({ odd: e.target.checked ? true : undefined })}
                  />
                  <span>Hide oddballs</span>
                </label>
              </TickRow>
            )}
            <TickRow id="pictures" open={tickTip === 'pictures'} onToggle={setTickTip}>
              <label className="control tick">
                <input
                  type="checkbox"
                  checked={picturesOnly}
                  onChange={(e) => update({ nopics: e.target.checked ? undefined : true })}
                />
                <span>Hide cards without pictures</span>
              </label>
            </TickRow>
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
      {!showHero && <h1 className="sr-only">Fictional Rookie Cards, {TAB_LABELS[tab]}</h1>}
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

      {view === 'checklist' && filtered.length > 0 && (
        <div className="checklist-wrap">
          <table className="checklist">
            {/* Fixed widths, so flicking between lists does not re-lay the
                table out around whichever name or set line is longest. */}
            <colgroup>
              <col className="w-year" />
              <col className="w-name" />
              <col className="w-universe" />
              <col />
              <col className="w-value" />
            </colgroup>
            <thead>
              <tr>
                <th className="col-year">{isPokemon ? 'No.' : 'Year'}</th>
                {/* On Franchise firsts a row is named by its franchise, so the
                    two columns swap: the header said Character over a column
                    of Disney, DC and Marvel, beside a second Franchise column
                    saying the same thing again. */}
                <th>{tab === 'universe' ? 'Franchise' : 'Character'}</th>
                <th>{isPokemon ? 'Type' : tab === 'universe' ? 'Character' : 'Franchise'}</th>
                {/* Revenue belongs to a ranked media franchise, and only some
                    universes have one, so the column would be mostly dashes.
                    The figure is still on the card's own page. */}
                <th>Set</th>
                {/* The column a collector scans for. The gallery shows it on
                    every tile; leaving it out of the checklist made the denser
                    view the less useful one. */}
                <th className="col-value">Value</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((card) => {
                const display = getCardDisplay(card, tab)
                return (
                  <tr key={card.id} className={peek?.id === card.id ? 'is-peeked' : undefined}>
                    {/* On the Pokémon list the first column is the Pokédex
                        number: an uncarded Pokémon has no card year to show. */}
                    <td className="col-year">{isPokemon && card.dex ? dexNumber(card.dex) : card.year}</td>
                    <td>
                      {/* The link stretches over the whole row, so the row is
                          clickable without giving up a real keyboard target.

                          It opens the summary panel on a desktop, exactly as
                          a tile does. The checklist is the denser of the two
                          views and the one you scan when you are comparing,
                          so being able to look at an entry without losing the
                          row you were on matters more here, not less. */}
                      {card.virtual ? (
                        <button
                          type="button"
                          className="row-link row-link-plain"
                          onClick={(e) => {
                            if (window.matchMedia('(min-width: 1024px)').matches) showPeek(card, e.currentTarget)
                          }}
                        >
                          <Head card={card} reserve />
                          {card.character}
                        </button>
                      ) : (
                      <Link
                        to="/cards/$cardId"
                        params={{ cardId: card.id }}
                        className="row-link"
                        onClick={(e) => {
                          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
                          if (!window.matchMedia('(min-width: 1024px)').matches) return
                          e.preventDefault()
                          showPeek(card, e.currentTarget)
                        }}
                      >
                        {/* A column of names reads as a column only if they
                            share a left edge. Without the gap, the 98 with no
                            headshot started 32px left of the rest. */}
                        <Head card={card} reserve />
                        {display.title}
                      </Link>
                      )}
                    </td>
                    {/* Same column, same width: on the Pokémon list it is the
                        types, since every row would otherwise say Pokémon. */}
                    <td className="col-franchise">
                      {isPokemon && card.dex
                        ? card.dex.types.join(' / ')
                        : tab === 'universe'
                          ? card.character
                          : getUniverse(card.franchise)}
                    </td>
                    {/* An identifier, not prose — see the card page. */}
                    <td className="col-set" translate="no">
                      {/* The span is load-bearing: a td cannot carry the
                          line clamp, because a table cell's display is
                          blockified whatever it is set to. */}
                      <span className="set-clamp">{card.setInfo}</span>
                    </td>
                    <td className="col-value">
                      {listPrice(card) ? (
                        <>
                          {PRICE_BASIS_LABEL[card.priceBasis] && (
                            <span className="price-basis">{PRICE_BASIS_LABEL[card.priceBasis]}</span>
                          )}
                          {listPrice(card)}
                        </>
                      ) : (
                        <span className="price-none" title="On the entry: this card's figure is a graded sale">
                          —
                        </span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      <PeekPanel
        card={peek}
        onBack={trail.length > 0 ? goBack : undefined}
        onClose={closePeek}
        /* The peek is deliberately left open. Closing it first took the
           360px back off the page, which re-columned all 298 tiles a frame
           before the overlay arrived to cover them — the flash. It sits
           under the scrim instead, and is still there when the overlay
           closes, which is also where you were. */
        onOpenFull={(id) => update({ card: id })}
      />

      {openCardId && (
        <div className="overlay-scrim" onClick={closeCard}>
          <div
            className="overlay-sheet"
            role="dialog"
            aria-modal="true"
            aria-label={openCard ? `${openCard.character}, full entry` : 'Loading entry'}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="overlay-close"
              onClick={closeCard}
              aria-label="Close entry"
            >
              ✕
            </button>
            {/* The list card draws the sheet immediately — photograph, name,
                set line, open question, price — and the prose fills in under
                it when its chunk lands. An empty sheet that fills a beat
                later is the flicker; this has nothing empty in it. */}
            {(openCard ?? cards.find((c) => c.id === openCardId)) && (
              <CardDetail
                card={openCard ?? cards.find((c) => c.id === openCardId)!}
                onOpenCard={(id) => update({ card: id })}
              />
            )}
          </div>
        </div>
      )}

      <EggStage egg={egg} />

      {/* With no matches the grid would still draw its top and bottom rules,
          stacking two stray hairlines under the empty state. */}
      <div
        className={
          view === 'checklist' || filtered.length === 0 ? 'card-grid is-hidden' : 'card-grid'
        }
      >
        {filtered.map((card) => {
          if (card.virtual) {
            return (
              <DexTile
                key={card.id}
                card={card}
                peeked={peek?.id === card.id}
                onOpen={(el) => showPeek(card, el)}
              />
            )
          }
          const display = getCardDisplay(card, tab)
          return (
            <Link
              key={card.id}
              to="/cards/$cardId"
              params={{ cardId: card.id }}
              /* Only read by the "first" easter egg, which stamps them. */
              data-first={isUniverseFirst(card) ? '' : undefined}
              /* The thumbnail you click grows into the card page's photograph
                 rather than the page simply being replaced. A view-transition
                 name has to be unique on the page, and there are 331 tiles, so
                 exactly one carries it: the one being opened. The class comes
                 off on the way back. */
              viewTransition
              className={`card-tile${peek?.id === card.id ? ' is-peeked' : ''}`}
              onClick={(e) => {
                /* Anything that means "open this somewhere else" is left
                   alone: a modifier click, a middle click, a click with the
                   keyboard's own meaning. Those are the browser's, not
                   ours. */
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
                if (window.matchMedia('(min-width: 1024px)').matches) {
                  e.preventDefault()
                  showPeek(card, e.currentTarget)
                  return
                }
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
                      {sort === 'revenue' && card.revenueBillions !== null
                        ? `$${card.revenueBillions}B`
                        : card.year}
                    </span>
                  )}
                </div>
                {/* The face beside the name, so a glance at the grid says
                    which character a card is of before the eye reaches the
                    set line. See headSrc for why 98 cards have none. */}
                <h2 className="tile-name">
                  <Head card={card} />
                  <span>{display.title}</span>
                </h2>
                <div className="tile-set" translate="no">
                  {card.setInfo}
                </div>
                {/* One kind of number in a list. See listPrice: a graded or
                    sealed figure is left to the entry, where it can say which
                    grade it is. */}
                <div className="tile-value">
                  {listPrice(card) ? (
                    <>
                      {PRICE_BASIS_LABEL[card.priceBasis] && (
                        <span className="price-basis">{PRICE_BASIS_LABEL[card.priceBasis]}</span>
                      )}
                      {listPrice(card)}
                    </>
                  ) : (
                    <span className="price-none">—</span>
                  )}
                </div>
              </div>
            </Link>
          )
        })}
      </div>
    </>
  )
}
