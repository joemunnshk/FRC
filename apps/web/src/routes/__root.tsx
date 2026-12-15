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
 * Phones: keep the search on the visual bottom, and on iPhone Safari draw
 * the glass through the URL bar.
 *
 * iOS 26 clips position:fixed at the visual viewport. That edge sits a
 * little above the URL, and the strip under it is not painted for fixed
 * boxes. A negative bottom therefore never shows. env(safe-area-inset-top)
 * is 0 in a Safari tab, so screen.height minus the visual height is the
 * status bar plus the URL bar, about 160px when the controls are expanded.
 * The old check only accepted 44px to 120px and, with a zero top inset,
 * threw 160px away. --chrome-outside stayed 0 and the bar did not move.
 *
 * The scrolling page does paint in that strip. The cards around the URL
 * are that paint. On iPhone Safari the bar leaves the fixed layer and is
 * translated, still in the scrolling layer, so the search meets the URL
 * and the same glass continues to the bottom of the screen.
 *
 * --chrome-bottom is chrome that covers the layout viewport on other
 * phones, such as the keyboard. A pinch keeps the last inset, because a
 * zoom changes the same numbers for a different reason.
 */
function PhoneChromeInset() {
  useEffect(() => {
    const rootEl = document.documentElement
    const phone = window.matchMedia('(max-width: 640px)')
    let frame = 0
    let last = ''

    const readPad = (side: 'top' | 'bottom') => {
      const el = document.getElementById('root')
      if (!el) return 0
      const value = parseFloat(getComputedStyle(el).getPropertyValue(`padding-${side}`))
      return Number.isFinite(value) ? value : 0
    }

    /* screen.height is CSS pixels on current iOS, and device pixels on some
       older builds. A value about one device pixel ratio above the viewport
       is the CSS height. */
    const screenSpan = () => {
      const landscape = window.matchMedia('(orientation: landscape)').matches
      let span = landscape
        ? Math.min(window.screen.width, window.screen.height)
        : Math.max(window.screen.width, window.screen.height)
      const dpr = window.devicePixelRatio || 1
      if (dpr > 1 && span > window.innerHeight * 1.8) {
        const scaled = span / dpr
        if (scaled > window.innerHeight - 20 && scaled < window.innerHeight + 220) span = scaled
      }
      return span
    }

    const iosSafari = () => {
      const ua = navigator.userAgent
      return /iPhone/.test(ua) && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua)
    }

    /* A Home Screen icon has no URL bar. The home indicator comes back
       through the safe area, and the fixed bar already clears it. */
    const standalone = () => {
      const nav = navigator as Navigator & { standalone?: boolean }
      return nav.standalone === true
        || window.matchMedia('(display-mode: standalone)').matches
        || window.matchMedia('(display-mode: fullscreen)').matches
    }

    const probe = document.createElement('div')
    probe.setAttribute('aria-hidden', 'true')
    probe.style.cssText = 'position:absolute;left:0;top:0;width:0;visibility:hidden;pointer-events:none;'
    document.body.appendChild(probe)
    let svh = 0
    let lvh = 0
    const readViewports = () => {
      probe.style.height = '100svh'
      svh = probe.getBoundingClientRect().height
      probe.style.height = '100lvh'
      lvh = probe.getBoundingClientRect().height
      probe.style.height = '0'
    }

    const clearBar = () => {
      rootEl.classList.remove('ios-safari-bar')
      const bar = document.querySelector<HTMLElement>('.bottombar')
      if (bar) bar.style.removeProperty('transform')
    }

    const apply = () => {
      frame = 0
      const vv = window.visualViewport
      const root = document.getElementById('root')
      const bar = document.querySelector<HTMLElement>('.bottombar')
      if (!phone.matches || !vv || !root || !bar) {
        clearBar()
        rootEl.style.removeProperty('--chrome-bottom')
        rootEl.style.removeProperty('--chrome-outside')
        rootEl.style.removeProperty('--url-lip')
        last = ''
        return
      }
      if (vv.scale > 1.01) return

      const covered = window.innerHeight - vv.height - vv.offsetTop
      const keyboard = covered > 120
      let bottom = 0
      let outside = 0
      let lip = 12
      const ios = iosSafari() && !standalone()

      if (!ios && covered > 1.5) bottom = Math.round(covered)

      if (ios && !keyboard) {
        const safeTop = readPad('top')
        const safeBottom = readPad('bottom')
        /* safe-area-inset-bottom is 0 while the URL bar is up, so a
           positive value means the bar is not there. */
        if (safeBottom < 1) {
          const raw = screenSpan() - safeTop - (vv.offsetTop + vv.height)
          /* About 120px collapsed and 160px expanded on a current iPhone.
             The extra above the URL bar is the status bar, which safe area
             does not report in a tab. The glass runs past the screen by
             that much and the search still meets the URL. */
          if (raw >= 44 && raw <= 260) outside = Math.round(raw)
        }
        if (outside > 0) {
          if (svh === 0) readViewports()
          const span = lvh - svh
          if (span > 16) {
            const t = Math.min(1, Math.max(0, (vv.height - svh) / span))
            /* 17px to the expanded controls, 12px to the collapsed pill.
               Measured on the 15 and 16 Dec 2026 screenshots. */
            lip = Math.round(17 - t * 5)
          }
        }
      }

      const pin = ios && (outside > 0 || keyboard)
      if (pin) rootEl.classList.add('ios-safari-bar')
      else clearBar()

      rootEl.style.setProperty('--chrome-bottom', `${bottom}px`)
      rootEl.style.setProperty('--chrome-outside', `${outside}px`)
      rootEl.style.setProperty('--url-lip', `${lip}px`)

      if (!pin) {
        const key = `off|${bottom}|${outside}`
        if (key === last) return
        last = key
        return
      }

      const barH = bar.offsetHeight
      const visualBottom = window.scrollY + vv.offsetTop + vv.height
      const rootTop = root.getBoundingClientRect().top + window.scrollY + vv.offsetTop
      const y = Math.round(visualBottom + outside - barH - rootTop)
      const key = `${bottom}|${outside}|${lip}|${y}|${barH}`
      if (key === last) return
      last = key
      bar.style.transform = `translateY(${y}px)`
    }

    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(apply)
    }

    const onBarResize = () => {
      schedule()
    }
    const resizeObserver = new ResizeObserver(onBarResize)
    const watchBar = () => {
      const bar = document.querySelector('.bottombar')
      if (bar) resizeObserver.observe(bar)
    }

    const onResize = () => {
      svh = 0
      schedule()
    }

    apply()
    watchBar()
    phone.addEventListener('change', onResize)
    window.visualViewport?.addEventListener('resize', onResize)
    window.visualViewport?.addEventListener('scroll', schedule)
    window.addEventListener('resize', onResize)
    window.addEventListener('scroll', schedule, { passive: true })
    return () => {
      if (frame) window.cancelAnimationFrame(frame)
      resizeObserver.disconnect()
      probe.remove()
      phone.removeEventListener('change', onResize)
      window.visualViewport?.removeEventListener('resize', onResize)
      window.visualViewport?.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('scroll', schedule)
      clearBar()
      rootEl.style.removeProperty('--chrome-bottom')
      rootEl.style.removeProperty('--chrome-outside')
      rootEl.style.removeProperty('--url-lip')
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
            {SUBMISSIONS_OPEN && (
              <Link
                to="/contribute/"
                search={cardId ? { card: cardId, kind: 'correction' } : {}}
                className="fix-link"
                activeProps={{ 'aria-current': 'page' }}
              >
                Suggest Changes
              </Link>
            )}
          </nav>
          <MastMenu cardId={cardId} />
        </div>
        <TopRandom />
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
      <BackToTop />
      <footer className="site-foot">
        {/* Laid out after octagon.cards (Joe, 13 Dec): the panel colour the
            lists sit on, the brand ramp along the top edge, the name and a
            line on what the site is, five labelled columns, then the small
            print. */}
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
            </nav>
            <nav className="foot-col" aria-label="Famous firsts">
              <h2>Famous firsts</h2>
              <Link to="/cards/$cardId/" params={{ cardId: 'mickey-mouse-1935-gum-inc' }}>Mickey Mouse</Link>
              <Link to="/cards/$cardId/" params={{ cardId: 'superman-1940-gum-inc' }}>Superman</Link>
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
           button that has just faded out. Without preventScroll the focus
           scrolled to <main> itself and cut the smooth scroll short, so the
           first press only went part of the way (Joe, 13 Dec). */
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
