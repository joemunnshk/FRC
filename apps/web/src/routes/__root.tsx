import { createRootRoute, Link, Outlet, useNavigate, useRouterState } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { Mesh } from '../components/Mesh'
import { LogoMark } from '../components/Logo'
import { SiteSearch } from '../components/SiteSearch'
import { ViewCounter } from '../components/ViewCounter'
import { EBAY_DISCLOSURE } from '../lib/cardBasics'
import { SUBMISSIONS_OPEN } from '../lib/submit'
import { LEGAL_READY } from '../lib/legal'
import { SOCIAL } from '../lib/social'
import SITE_STATS from '../data/site-stats.json'
import { NOT_FOUND_TITLE, usePageTitle } from '../lib/pageTitle'
import { warmBeforeLeaving } from '../lib/warmPage'
import { isPhone, phoneJump } from '../lib/phoneJump'

/* The address shown last. A page change waits for the next page's first
   pictures (lib/warmPage.ts), so no page arrives as empty boxes; a change
   to the query string alone, a filter or a card panel, never waits. */
let shownPath: string | null = null

export const Route = createRootRoute({
  beforeLoad: async ({ location, cause }) => {
    if (typeof window === 'undefined' || cause === 'preload') return
    const from = shownPath
    shownPath = location.pathname
    if (from === null || from === location.pathname) return
    await warmBeforeLeaving(location.pathname)
  },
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

/**
 * Phones: keep the search above chrome that covers the page, such as the
 * keyboard.
 *
 * The bar is position:fixed everywhere, so the browser pins it while it
 * scrolls. On iPhone Safari it used to leave the fixed layer and be moved
 * by a script on every scroll event, so the glass could run on under the
 * URL bar. Those events arrive behind Safari's own scrolling, so the bar
 * shook (Joe, 16 Dec). Now the glass stops at the edge of the visual
 * viewport, just above the URL.
 *
 * --chrome-bottom is how much of the layout viewport the keyboard or other
 * chrome covers. The row sits on top of that. A pinch keeps the last value,
 * because a zoom changes the same numbers for a different reason.
 */
function PhoneChromeInset() {
  useEffect(() => {
    const rootEl = document.documentElement
    const phone = window.matchMedia('(max-width: 640px)')
    let frame = 0
    let last = -1

    const iosSafari = () => {
      const ua = navigator.userAgent
      return /iPhone/.test(ua) && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua)
    }

    const apply = () => {
      frame = 0
      const vv = window.visualViewport
      if (!phone.matches || !vv) {
        rootEl.style.removeProperty('--chrome-bottom')
        last = -1
        return
      }
      if (vv.scale > 1.01) return
      const covered = window.innerHeight - vv.height - vv.offsetTop
      /* On iPhone Safari the URL bar changes these numbers as it grows and
         shrinks, and the fixed bar already sits above it. Only the
         keyboard counts there. */
      const keyboard = covered > 120
      const bottom = covered > 1.5 && (keyboard || !iosSafari()) ? Math.round(covered) : 0
      if (bottom === last) return
      last = bottom
      rootEl.style.setProperty('--chrome-bottom', `${bottom}px`)
    }

    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(apply)
    }

    apply()
    phone.addEventListener('change', schedule)
    window.visualViewport?.addEventListener('resize', schedule)
    window.visualViewport?.addEventListener('scroll', schedule)
    window.addEventListener('resize', schedule)
    /* A long title in its stand-in font can be wider than the screen, which
       stretches the layout viewport and reads as something covering the page.
       It shrinks back once the real font arrives, and no resize event says so. */
    document.fonts?.addEventListener('loadingdone', schedule)
    return () => {
      document.fonts?.removeEventListener('loadingdone', schedule)
      if (frame) window.cancelAnimationFrame(frame)
      phone.removeEventListener('change', schedule)
      window.visualViewport?.removeEventListener('resize', schedule)
      window.visualViewport?.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      rootEl.style.removeProperty('--chrome-bottom')
    }
  }, [])

  return null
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
      <Mesh />
      <header className="topbar">
        <Mesh className="mesh mesh-header" scroll={false} />
        <div className="topbar-inner">
          <Link to="/" className="topbar-logo" aria-label="Fictional Rookie Cards, home">
            <LogoMark className="topbar-mark" />
            <span className="topbar-wordmark">Fictional Rookie Cards</span>
          </Link>
          <SiteSearch />
          <nav className="topbar-links" aria-label="Site">
            <Link to="/daily/" className="topbar-link" activeProps={{ 'aria-current': 'page' }}>
              Daily Game
            </Link>
            {SUBMISSIONS_OPEN && (
              <Link
                to="/contribute/"
                search={cardId ? { card: cardId, kind: 'correction' } : {}}
                className="topbar-link"
                activeProps={{ 'aria-current': 'page' }}
              >
                Suggest Changes
              </Link>
            )}
            <TopRandom />
          </nav>
          <MastMenu cardId={cardId} />
        </div>
      </header>
      {/* The gallery, the toolbar, the h1 and all 320 card pages used to sit
          outside every landmark: the page had only a header and a footer. */}
      <main id="main" tabIndex={-1}>
        <Outlet />
      </main>
      {/* Phones: the only search, with Filters and Random, pinned under the
          thumb (Joe, 12 Dec 2026, option A; the field under the header
          removed 15 Dec). A list page puts its two buttons into the slot.
          Matches open above this field. */}
      <PhoneChromeInset />
      <div className="bottombar">
        <div className="bottombar-pill">
          <SiteSearch id="site-search-m" placeholder="Search cards" shortcut={false} />
          <div id="bottombar-slot" className="bottombar-slot" />
        </div>
      </div>
      <footer className="site-foot">
        {/* Laid out after octagon.cards (Joe, 13 Dec): the panel colour the
            lists sit on, the brand ramp along the top edge, the name and a
            line on what the site is, five labelled columns, then the small
            print. Back to top straddles that ramp. */}
        <BackToTop />
        <div className="foot-inner">
          <div className="foot-top">
            <div className="foot-brand">
              <Link to="/" className="foot-home" aria-label="Fictional Rookie Cards, all cards">
                <LogoMark className="foot-mark" />
                <span>Fictional Rookie Cards</span>
              </Link>
              <p>The database of every fictional character&rsquo;s rookie card.</p>
              <p className="foot-total">{SITE_STATS.total.toLocaleString('en-GB')} cards in all</p>
            </div>
            <nav className="foot-col" aria-label="Lists">
              <h2>Lists</h2>
              <Link to="/$list/" params={{ list: 'rookies' }}>Rookies</Link>
              <Link to="/$list/" params={{ list: 'franchise' }}>Franchise Firsts</Link>
              <Link to="/$list/" params={{ list: 'tcg' }}>Trading Card Games</Link>
              <Link to="/$list/" params={{ list: 'pokemon' }}>Pokémon</Link>
              <Link to="/new/">What&rsquo;s New</Link>
              <Link to="/daily/">Daily Game</Link>
            </nav>
            <nav className="foot-col" aria-label="Famous firsts">
              <h2>Famous firsts</h2>
              <Link to="/cards/$cardId/" params={{ cardId: 'mickey-mouse-1935-gum-inc' }}>Mickey Mouse</Link>
              <Link to="/cards/$cardId/" params={{ cardId: 'superman-1940-leader-novelty-1' }}>Superman</Link>
              <Link to="/cards/$cardId/" params={{ cardId: 'star-wars-1977-topps' }}>Luke Skywalker</Link>
              <Link to="/cards/$cardId/" params={{ cardId: 'mario-1981-amada-donkey-kong-menko' }}>Mario</Link>
              <Link to="/cards/$cardId/" params={{ cardId: 'yugioh-bandai-1998' }}>Blue-Eyes White Dragon</Link>
            </nav>
            <nav className="foot-col" aria-label="Learn">
              <h2>Learn</h2>
              <Link to="/method/">Definition of a rookie card</Link>
              <Link to="/franchises/">Franchises</Link>
              <Link to="/history/">History of cards</Link>
              {/* The only link to it anywhere. */}
              <Link to="/eggs/">Hidden things</Link>
            </nav>
            <nav className="foot-col" aria-label="Help">
              <h2>Help</h2>
              {SUBMISSIONS_OPEN && <Link to="/contribute/">Suggest Changes</Link>}
              {LEGAL_READY && <Link to="/terms/">Terms</Link>}
              {LEGAL_READY && <Link to="/privacy/">Privacy</Link>}
            </nav>
            <nav className="foot-col" aria-label="Follow">
              <h2>Follow</h2>
              {SOCIAL.map(([name, url]) => (
                <a key={name} href={url} rel="me noopener" target="_blank">{name}</a>
              ))}
            </nav>
          </div>
          <div className="foot-base">
            <div className="foot-base-row">
              <span>
                © {new Date().getFullYear()} Fictional Rookie Cards <ViewCounter path={path} />
              </span>
              {/* Affiliate disclosure (eBay Partner Network terms, FTC guidance).
                  Also printed under every eBay button. */}
              <p className="foot-fine">{EBAY_DISCLOSURE}</p>
            </div>
            <p className="foot-owner">The site owner works in trading cards and owns multiple Fictional Rookie Cards.</p>
          </div>
        </div>
      </footer>
    </>
  )
}

/**
 * Back to the top.
 *
 * It sits on the rainbow line at the top of the footer, halfway above
 * that line and halfway below it, in the same spot across the page as
 * Down to footer (the middle of the last card column). The bubble is
 * that same one: arrow, then the words. This arrow points up.
 */
function BackToTop() {
  /* On a phone it is instead a copy of Down to footer's round button, in
     the same corner, shown once the footer is on screen, which is when
     Down to footer goes (Joe, 16 Dec). */
  const [footInView, setFootInView] = useState(false)
  useEffect(() => {
    const foot = document.querySelector('.site-foot')
    if (!foot || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([e]) => setFootInView(e.isIntersecting))
    io.observe(foot)
    return () => io.disconnect()
  }, [])
  return (
    <div className="to-top-align">
      <div className="to-foot-slot">
        <button
          type="button"
          className={`to-foot to-top${footInView ? ' is-near' : ''}`}
          aria-label="Back to top"
          onClick={() => {
            const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
            if (isPhone()) phoneJump(0)
            else window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
            /* Send focus where the page now is, rather than leaving it on
               this button. Without preventScroll the focus scrolled to
               <main> itself and cut the smooth scroll short, so the first
               press only went part of the way (Joe, 13 Dec). */
            document.getElementById('main')?.focus({ preventScroll: true })
            /* Anything else that interrupts the scroll (pictures loading above,
               the header changing size) gets another go once it settles. */
            let tries = 0
            const finish = () => {
              if (window.scrollY > 2 && tries++ < 3) {
                window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
                window.setTimeout(finish, 700)
              }
            }
            window.setTimeout(finish, 900)
          }}
        >
          <svg className="to-top-arrow" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" fill="none" stroke="currentColor"
                  strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="to-top-label">Back to top</span>
        </button>
      </div>
    </div>
  )
}

/**
 * Phones only: the links that do not fit the bar, behind a menu button
 * (Joe, 12 Dec 2026: "use a burger menu on mobile to have suggest edit
 * there"). It closes on a choice, on Escape and on a tap outside.
 */
/* Random FRC, in its own small bubble just after the bar on a desktop
   (Joe, 13 Dec). On a
   list it opens a card over the list, as the list's own button did; on any
   other page it goes to a random card's page. */
function TopRandom() {
  const navigate = useNavigate()
  async function roll() {
    const unhandled = window.dispatchEvent(new CustomEvent('frc-random', { cancelable: true }))
    if (!unhandled) return
    const { cards, hasPicture } = await import('../lib/cards')
    const pool = cards.filter((c) => hasPicture(c) && c.franchise !== 'Pokémon' && !c.categories.includes('pokemon'))
    const card = pool[Math.floor(Math.random() * pool.length)]
    navigate({ to: '/cards/$cardId/', params: { cardId: card.id } } as never)
  }
  return (
    <button type="button" className="topbar-random" onClick={roll}>
      <svg viewBox="0 0 16 16" width="15" height="15" fill="currentColor" aria-hidden="true">
        <rect x="0.75" y="0.75" width="14.5" height="14.5" rx="3.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="4.6" cy="4.6" r="1.25" />
        <circle cx="11.4" cy="4.6" r="1.25" />
        <circle cx="8" cy="8" r="1.25" />
        <circle cx="4.6" cy="11.4" r="1.25" />
        <circle cx="11.4" cy="11.4" r="1.25" />
      </svg>
      <span className="topbar-random-text">Random FRC</span>
    </button>
  )
}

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
          {import.meta.env.MODE === 'app' && (
            <Link to="/my-cards/" onClick={close}>
              My cards
            </Link>
          )}
          {/* A page of its own, not a route: scripts/app-files.mjs. */}
          {import.meta.env.MODE === 'app' && <a href="/timeline/index.html">Timeline</a>}
          <Link to="/daily/" onClick={close}>
            Daily Game
          </Link>
          {SUBMISSIONS_OPEN && (
            <Link to="/contribute/" search={cardId ? { card: cardId, kind: 'correction' } : {}} onClick={close}>
              Suggest Changes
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
