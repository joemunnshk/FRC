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
  const headRef = useRef<HTMLElement>(null)
  const logoRef = useRef<HTMLAnchorElement>(null)
  const descRef = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    const head = headRef.current
    const logo = logoRef.current
    const desc = descRef.current
    if (!head || !logo || !desc) return

    /* Where the browser can, the movement is a CSS scroll-driven animation:
       it runs on the compositor, in the same frame as the scroll itself. The
       JavaScript version below paints in a requestAnimationFrame after the
       scroll event, and on a phone, where scrolling happens off the main
       thread, that put the logo a frame behind the page on every frame,
       which read as a stutter. JavaScript now only measures, and hands the
       numbers to the stylesheet as custom properties. The rAF painter stays
       for browsers without scroll-driven animations. */
    const driven = typeof CSS !== 'undefined' && CSS.supports('animation-timeline: scroll()')
    head.classList.toggle('is-driven', driven)
    const link = head.querySelector<HTMLElement>('.mast-bar .rule-link')

    let geometry = { travel: 1, dx: 0, dy: 0, k: 1 }
    const measure = () => {
      const styles = getComputedStyle(head)
      const expanded = head.offsetHeight
      const compact = Number.parseFloat(styles.getPropertyValue('--hc')) || 60
      const target = Number.parseFloat(styles.getPropertyValue('--logo-compact')) || 30
      const inner = head.querySelector<HTMLElement>('.mast-inner')!
      // The logo's laid-out box: large and centred. Transforms do not move
      // offsets, so this is stable however far the page has scrolled.
      const k = target / logo.offsetHeight
      geometry = {
        travel: Math.max(1, expanded - compact),
        k,
        // Both offsets are inside .mast-inner, which is the logo's offset
        // parent. Adding the inner box's own offset as well put the logo 40px
        // right of the toolbar's first pill on a wide screen.
        dx: Number.parseFloat(getComputedStyle(inner).paddingLeft) - logo.offsetLeft,
        dy: expanded - compact + (compact - logo.offsetHeight * k) / 2 - logo.offsetTop,
      }
      head.style.setProperty('--travel', String(geometry.travel))
      head.style.setProperty('--mx', geometry.dx.toFixed(2))
      head.style.setProperty('--my', geometry.dy.toFixed(2))
      head.style.setProperty('--mk', geometry.k.toFixed(4))
      if (!driven) paint()
    }

    let queued = false
    const paint = () => {
      queued = false
      const p = Math.min(1, Math.max(0, window.scrollY / geometry.travel))
      const { dx, dy, k } = geometry
      logo.style.transform = `translate(${dx * p}px, ${dy * p}px) scale(${1 - (1 - k) * p})`
      // The definition is for the top of the page. It is gone by the time the
      // logo is a third of the way to the bar, so the two never overlap.
      const fade = Math.max(0, 1 - p * 2.6)
      desc.style.opacity = String(fade)
      desc.style.transform = `translateY(${-10 * p}px)`
      desc.style.visibility = fade === 0 ? 'hidden' : ''
      // On a phone the bar is too narrow for the arriving logo and the link
      // side by side, so the link gives way as the logo comes in, at the same
      // rate. It is in the footer of every page as well.
      if (link) {
        const narrow = window.innerWidth <= 640
        const lf = narrow ? Math.max(0, 1 - p * 1.7) : 1
        link.style.opacity = String(lf)
        link.style.visibility = lf === 0 ? 'hidden' : ''
      }
    }
    const onScroll = () => {
      if (driven || queued) return
      queued = true
      requestAnimationFrame(paint)
    }

    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(head)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', onScroll)
    }
  }, [])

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
      <header className="site-header" ref={headRef}>
        <div className="mast-inner">
          {/* One lockup, large and centred at the top of the page, carried
              into the bar's left end as the page scrolls. See the effect
              above. */}
          <Link to="/" className="mast-logo" ref={logoRef}>
            <LogoMark className="mast-mark" />
            <span className="mast-wordmark">Fictional Rookie Cards</span>
          </Link>
          <p className="mast-desc" ref={descRef}>
            The database of every fictional character's rookie card.
          </p>
          {/* The bar: the strip of the header that stays on screen. */}
          <div className="mast-bar">
            <Link to="/method/" className="rule-link" activeProps={{ 'aria-current': 'page' }}>
              <span className="rule-long">Definition of a rookie card →</span>
              <span className="rule-short">Definition →</span>
            </Link>
            <HeaderSearch />
            <Link to="/new/" className="rule-link new-link" activeProps={{ 'aria-current': 'page' }}>
              {/* The latest day's additions, so a returning reader sees there
                  is something new without opening the page. */}
              New <span className="new-count-badge">{SITE_STATS.latestCount}</span>
            </Link>
            {SUBMISSIONS_OPEN && (
              <Link
                to="/contribute/"
                search={cardId ? { card: cardId, kind: 'correction' } : {}}
                className="fix-link"
                activeProps={{ 'aria-current': 'page' }}
              >
                <span className="fix-long">Send correction/suggestion</span>
                <span className="fix-short">Suggest edit</span>
              </Link>
            )}
            <MastMenu cardId={cardId} />
          </div>
        </div>
      </header>
      {/* The gallery, the toolbar, the h1 and all 320 card pages used to sit
          outside every landmark: the page had only a header and a footer. */}
      <main id="main" tabIndex={-1}>
        <Outlet />
      </main>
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
  const navigate = useNavigate()
  /* Once the page is scrolled the toolbar is far above, and the compact bar
     has no room for a search box. This takes you to the list's own search,
     going to the home page first on a page that has none. */
  const search = () => {
    close()
    const focus = () => {
      const input = document.querySelector<HTMLInputElement>('.toolbar .search-input')
      if (!input) return false
      const top = input.getBoundingClientRect().top + window.scrollY - 140
      window.scrollTo({ top: Math.max(0, top) })
      input.focus({ preventScroll: true })
      return true
    }
    if (!focus()) {
      void navigate({ to: '/' }).then(() => setTimeout(focus, 50))
    }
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

function HeaderSearch() {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()
  const path = useRouterState({ select: (state) => state.location.pathname })

  useEffect(() => {
    if (open) input.current?.focus()
  }, [open])

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const query = q.trim().slice(0, 100)
    if (!query) return
    const onList = LIST_PATH.test(path)
    navigate({
      to: onList ? path : '/',
      search: (prev: Record<string, unknown>) => (onList ? { ...prev, q: query, card: undefined } : { q: query }),
    } as never)
    setOpen(false)
    setQ('')
    // Bring the results up: the gallery's search box, with the grid under it.
    setTimeout(() => document.querySelector('.search-control')?.scrollIntoView({ block: 'center' }), 400)
  }

  return (
    <>
      <button
        type="button"
        className={`mast-search-btn${open ? ' on' : ''}`}
        aria-label={open ? 'Close search' : 'Search'}
        aria-expanded={open}
        aria-controls="mast-search"
        onClick={() => {
          /* On a list page the list already has a search box. Opening a
             second one put two on the first screen, so the button goes to
             the list's own box instead. */
          const own = document.querySelector<HTMLInputElement>('.toolbar .search-input')
          if (!open && own) {
            const top = own.getBoundingClientRect().top + window.scrollY - 140
            window.scrollTo({ top: Math.max(0, top) })
            own.focus({ preventScroll: true })
            return
          }
          setOpen((o) => !o)
        }}
      >
        <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
          <circle cx="7" cy="7" r="4.75" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <path d="M10.6 10.6 14 14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </button>
      {open && (
        <form id="mast-search" className="mast-search" role="search" onSubmit={submit}>
          <label className="sr-only" htmlFor="mast-search-input">
            Search the collection
          </label>
          <input
            id="mast-search-input"
            ref={input}
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            placeholder="A character, franchise or set…"
            value={q}
            maxLength={100}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setOpen(false)
            }}
          />
          <button type="submit">Search</button>
        </form>
      )}
    </>
  )
}
