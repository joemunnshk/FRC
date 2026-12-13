import { createRootRoute, Link, Outlet, useNavigate, useRouterState } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { LogoMark } from '../components/Logo'
import { ViewCounter } from '../components/ViewCounter'
import { EBAY_DISCLOSURE } from '../lib/cardBasics'
import { SUBMISSIONS_OPEN } from '../lib/submit'
import { LEGAL_READY } from '../lib/legal'
import SITE_STATS from '../data/site-stats.json'
import { NOT_FOUND_TITLE, usePageTitle } from '../lib/pageTitle'

export const Route = createRootRoute({
  component: RootLayout,
  notFoundComponent: NotFound,
})

/**
 * A mistyped URL or a stale link used to land on the words "Not Found" and
 * nothing else — no explanation and no way back to the collection. A dead end
 * is the one page a visitor cannot recover from on their own.
 */
function NotFound() {
  usePageTitle(NOT_FOUND_TITLE)
  return (
    <div className="not-found">
      <p className="not-found-code">404</p>
      <h1>That card isn’t here</h1>
      <p className="not-found-note">
        The link may be mistyped, or it points at an entry that now names a different card.
        Everything in the collection is reachable from the gallery.
      </p>
      <Link to="/" className="not-found-link">
        Browse all {SITE_STATS.total} cards
      </Link>
    </div>
  )
}

function RootLayout() {
  const path = useRouterState({ select: (state) => state.location.pathname })
  /* On a card page the bar's correction link carries the card, so the form
     opens already knowing which entry is being questioned. */
  const cardId = useRouterState({
    select: (state) => state.location.pathname.match(/\/cards\/([^/]+)/)?.[1],
  })

  /* The header, and the one continuous movement it makes.

     It used to be two lockups swapped at a scroll threshold: a 143px header
     with the curved logo, then at 4px of scroll an 89px header with the
     wordmark. One frame to the next, the logo changed, the height changed
     and everything under it moved. That was the jump.

     Now the header's box never changes height. It is sticky with a negative
     top, so as the page scrolls it slides up under its own edge until only
     its bottom strip is showing, and that strip is the compact bar. One logo,
     laid out large and centred, is moved and scaled into the bar's left end
     at exactly the rate the page scrolls: half way down the slide, it is half
     way there. Nothing reflows, so nothing can jump, and it runs backwards
     just as smoothly. It is driven by transform alone.

     Without JavaScript the logo simply sits large and centred and scrolls
     away with the header, which is a perfectly good page too. */

  return (
    <>
      {/* Every interactive control on this site sits above the content: the
          masthead link, three tabs, search, two selects and a view toggle. A
          keyboard user met all of them before the first card, on every visit.
          The skip link is the standard escape and the first thing in the tab
          order. */}
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      {/* One floating bar on every page: the logo, a search box that is
          always there, and the links. On a list page the box searches that
          list as you type; anywhere else Enter takes the search to Rookies.
          (Joe, 12 Dec 2026, layout 4C.) */}
      <header className="topbar">
        <div className="topbar-inner">
          <Link to="/" className="topbar-logo" aria-label="Fictional Rookie Cards, home">
            <LogoMark className="topbar-mark" />
            <span className="topbar-wordmark">Fictional Rookie Cards</span>
          </Link>
          <SiteSearch />
          <nav className="topbar-links" aria-label="Site">
            <Link to="/method/" className="rule-link" activeProps={{ 'aria-current': 'page' }}>
              Definition →
            </Link>
            <Link to="/new/" className="rule-link new-link" activeProps={{ 'aria-current': 'page' }}>
              New <span className="new-count-badge">{SITE_STATS.latestCount}</span>
            </Link>
            {SUBMISSIONS_OPEN && (
              <Link
                to="/contribute/"
                search={cardId ? { card: cardId, kind: 'correction' } : {}}
                className="fix-link"
                activeProps={{ 'aria-current': 'page' }}
              >
                Send correction
              </Link>
            )}
          </nav>
          <MastMenu cardId={cardId} />
        </div>
      </header>
      {/* The gallery, the toolbar, the h1 and all 320 card pages used to sit
          outside every landmark: the page had only a header and a footer. */}
      <main id="main" tabIndex={-1}>
        {/* Phones: a search box at the top of the page that scrolls away
            with it, as well as the one pinned at the bottom (Joe, 13 Dec,
            after octagon.cards). Hidden above 640px, where the top bar has
            its own. */}
        <div className="top-search-m">
          <SiteSearch id="site-search-top" placeholder="Search characters, franchises, sets" shortcut={false} />
        </div>
        <Outlet />
      </main>
      {/* Phones: search, and on a list Filters and Random, pinned to the
          bottom of the screen under the thumb (Joe, 12 Dec 2026, option A).
          The list puts its two buttons into the slot. */}
      <div className="bottombar">
        <div className="bottombar-pill">
          <SiteSearch id="site-search-m" placeholder="Search cards" shortcut={false} />
          <div id="bottombar-slot" className="bottombar-slot" />
        </div>
      </div>
      <BackToTop />
      <footer className="site-foot">
        {/* Laid out after octagon.cards: the name and what the site is, then
            the links in labelled columns, then one quiet line of small print. */}
        <div className="foot-top">
          <div className="foot-brand">
            <Link to="/" className="foot-home" aria-label="Fictional Rookie Cards, all cards">
              <LogoMark className="foot-mark" />
              <span>Fictional Rookie Cards</span>
            </Link>
            <p>The database of every fictional character's rookie card.</p>
            <p className="foot-total">{SITE_STATS.total.toLocaleString('en-GB')} cards in all</p>
          </div>
          <nav className="foot-cols" aria-label="Footer">
            <div className="foot-col">
              <h2>Lists</h2>
              <Link to="/">All cards</Link>
              <Link to="/$list/" params={{ list: 'rookies' }}>Rookies</Link>
              <Link to="/$list/" params={{ list: 'franchise' }}>Franchise Firsts</Link>
              <Link to="/$list/" params={{ list: 'pokemon' }}>Pokémon</Link>
              <Link to="/$list/" params={{ list: 'tcg' }}>Trading card games</Link>
              <Link to="/new/">New additions</Link>
            </div>
            <div className="foot-col">
              <h2>Learn</h2>
              <Link to="/method/">Definition of a rookie card</Link>
              <Link to="/franchises/">Franchises</Link>
              <Link to="/history/">History of cards</Link>
              {/* The only link to it anywhere. */}
              <Link to="/eggs/">Hidden things</Link>
            </div>
            <div className="foot-col">
              <h2>Help</h2>
              {SUBMISSIONS_OPEN && <Link to="/contribute/">Suggest an edit</Link>}
              {LEGAL_READY && <Link to="/terms/">Terms</Link>}
              {LEGAL_READY && <Link to="/privacy/">Privacy</Link>}
            </div>
          </nav>
        </div>
        <div className="foot-base">
          <span>© {new Date().getFullYear()} Fictional Rookie Cards</span>
          <ViewCounter path={path} />
        </div>
        {/* Affiliate disclosure (eBay Partner Network terms, FTC guidance).
            Also printed under every eBay button. */}
        <p className="foot-fine">{EBAY_DISCLOSURE}</p>
      </footer>
    </>
  )
}

/**
 * Back to the top.
 *
 * The gallery is 333 tiles and a card entry runs to several screens of
 * prose, so the way back up was a long scroll or a keyboard shortcut not
 * everyone knows. It appears once there is enough page behind you to make it
 * worth having, and stays out of the way until then.
 */
function BackToTop() {
  const [shown, setShown] = useState(false)

  useEffect(() => {
    /* Two viewport heights, not a fixed pixel count: on a phone 600px is
       most of a screen and on a desktop it is a third of one. */
    const check = () => setShown(window.scrollY > window.innerHeight * 2)
    check()
    window.addEventListener('scroll', check, { passive: true })
    window.addEventListener('resize', check)
    return () => {
      window.removeEventListener('scroll', check)
      window.removeEventListener('resize', check)
    }
  }, [])

  return (
    <button
      type="button"
      className={`to-top${shown ? ' is-shown' : ''}`}
      /* Hidden from everything, not just from view: a button that cannot be
         seen must not be reachable by tab either. */
      aria-hidden={!shown}
      tabIndex={shown ? 0 : -1}
      onClick={() => {
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
        /* Send focus where the page now is, rather than leaving it on a
           button that has just faded out. */
        document.getElementById('main')?.focus()
      }}
    >
      <svg className="to-top-arrow" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" fill="none" stroke="currentColor"
              strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="to-top-label">Back to top</span>
    </button>
  )
}

/** The lists the gallery serves, as paths. */
const LIST_PATH = /^\/(?:(?:rookies|franchise|universe|tcg|pokemon)\/?)?$/

/**
 * Search from anywhere.
 *
 * The gallery's own search box sits under the hero, a screen and a half down
 * a phone, and card pages had none at all (UI review, 12 Dec 2026). This one
 * lives in the header bar on every page. It searches the list you are on, or
 * the Rookies list from anywhere else; a name on another list is offered from
 * there. It needs no card data of its own, so it adds nothing to a card page.
 */
/**
 * Phones only: the links that do not fit the bar, behind a menu button
 * (Joe, 12 Dec 2026: "use a burger menu on mobile to have suggest edit
 * there"). It closes on a choice, on Escape and on a tap outside.
 */
function MastMenu({ cardId }: { cardId?: string }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false)
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('keydown', key)
    }
  }, [open])
  const close = () => setOpen(false)
  /* Once the page is scrolled the toolbar is far above, and the compact bar
     has no room for a search box. This takes you to the list's own search,
     going to the home page first on a page that has none. */
  const search = () => {
    close()
    document.querySelector<HTMLInputElement>(window.matchMedia('(max-width: 640px)').matches ? '#site-search-m' : '#site-search-input')?.focus()
  }
  return (
    <div className="mast-menu-wrap" ref={box}>
      <button
        type="button"
        className={`mast-burger${open ? ' on' : ''}`}
        aria-label={open ? 'Close menu' : 'Menu'}
        aria-expanded={open}
        aria-controls="mast-menu"
        onClick={() => setOpen((o) => !o)}
      >
        <svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
          {open ? <path d="M4 4l10 10M14 4L4 14" /> : <path d="M3 5h12M3 9h12M3 13h12" />}
        </svg>
      </button>
      {open && (
        <nav id="mast-menu" className="mast-menu" aria-label="Menu">
          <button type="button" className="mast-menu-search" onClick={search}>
            Search cards
            <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
              <circle cx="7" cy="7" r="4.6" />
              <path d="M10.5 10.5L14 14" />
            </svg>
          </button>
          <div className="mast-menu-lists">
            <Link to="/" onClick={close}>Rookies</Link>
            <Link to="/$list/" params={{ list: 'franchise' }} onClick={close}>Franchise Firsts</Link>
            <Link to="/$list/" params={{ list: 'tcg' }} onClick={close}>TCGs</Link>
            <Link to="/$list/" params={{ list: 'pokemon' }} onClick={close}>Pokémon</Link>
          </div>
          {SUBMISSIONS_OPEN && (
            <Link to="/contribute/" search={cardId ? { card: cardId, kind: 'correction' } : {}} onClick={close}>
              Suggest an edit
            </Link>
          )}
          <Link to="/method/" onClick={close}>
            Definition of a rookie card
          </Link>
          <Link to="/new/" onClick={close}>
            New additions <span className="new-count-badge">{SITE_STATS.latestCount}</span>
          </Link>
          <Link to="/franchises/" onClick={close}>
            Franchises
          </Link>
          <Link to="/history/" onClick={close}>
            History of cards
          </Link>
        </nav>
      )}
    </div>
  )
}

function SiteSearch({
  id = 'site-search-input',
  placeholder = 'Search characters, franchises, sets',
  shortcut = true,
}: {
  id?: string
  placeholder?: string
  shortcut?: boolean
}) {
  const navigate = useNavigate()
  const path = useRouterState({ select: (state) => state.location.pathname })
  const urlQ = useRouterState({
    select: (state) => {
      const q = (state.location.search as Record<string, unknown>).q
      return typeof q === 'string' ? q.slice(0, 100) : ''
    },
  })
  const onList = LIST_PATH.test(path)
  const [q, setQ] = useState(onList ? urlQ : '')
  const input = useRef<HTMLInputElement>(null)

  // Back, forward, a pasted link or Reset all filters changed the query.
  useEffect(() => {
    setQ(onList ? urlQ : '')
  }, [urlQ, onList])

  // On a list, the list filters as you type.
  useEffect(() => {
    if (!onList || q === urlQ) return
    const timer = setTimeout(() => {
      navigate({
        to: path,
        search: (prev: Record<string, unknown>) => ({ ...prev, q: q.trim() ? q.slice(0, 100) : undefined, card: undefined }),
        replace: true,
        resetScroll: false,
      } as never)
    }, 200)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q])

  // "/" jumps to the box, the way it does in every database UI.
  useEffect(() => {
    if (!shortcut) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return
      const el = document.activeElement
      if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) return
      if (el instanceof HTMLElement && el.isContentEditable) return
      e.preventDefault()
      input.current?.focus()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [shortcut])

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const query = q.trim().slice(0, 100)
    if (onList) {
      // Bring the results up under the bar.
      const grid = document.querySelector<HTMLElement>('.card-grid')
      const pin = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--toolbar-h')) || 0
      if (grid && grid.getBoundingClientRect().top > window.innerHeight * 0.6) {
        window.scrollTo({ top: grid.getBoundingClientRect().top + window.scrollY - pin - 90 })
      }
      input.current?.blur()
      return
    }
    if (!query) return
    void navigate({ to: '/', search: { q: query } } as never).then(() =>
      setTimeout(() => {
        // No Rookies match but another list has some: go to that list.
        if (!document.querySelector('a.card-tile')) {
          document.querySelector<HTMLButtonElement>('.empty-state button.reset-filters')?.click()
        }
        setTimeout(() => {
          const bar = document.querySelector<HTMLElement>('.toolbar')
          const top = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 76
          if (bar) window.scrollTo({ top: bar.getBoundingClientRect().top + window.scrollY - top })
        }, 80)
      }, 60),
    )
  }

  return (
    <form className="topbar-search" role="search" onSubmit={submit}>
      <label className="sr-only" htmlFor={id}>
        Search the collection
      </label>
      <svg className="topbar-search-icon" viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
        <circle cx="7" cy="7" r="4.75" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <path d="M10.6 10.6 14 14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      <input
        id={id}
        ref={input}
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        placeholder={placeholder}
        value={q}
        maxLength={100}
        onChange={(e) => setQ(e.target.value)}
      />
      {q ? (
        <button
          type="button"
          className="topbar-search-clear"
          aria-label="Clear search"
          onClick={() => {
            setQ('')
            input.current?.focus()
          }}
        >
          <svg viewBox="0 0 16 16" width="10" height="10" aria-hidden="true">
            <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </button>
      ) : (
        /* A bare "/" read as decoration (Joe, 13 Dec): the word says it is a
           key to press, the way octagon.cards labels its own shortcut. */
        <span className="topbar-search-hint" aria-hidden="true" title="Press / to search">
          <span className="topbar-search-hint-label">Press</span>
          <kbd>/</kbd>
        </span>
      )}
    </form>
  )
}
