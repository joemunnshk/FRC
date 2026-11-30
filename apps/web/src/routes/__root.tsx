import { createRootRoute, Link, Outlet, useRouterState } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { Logo, LogoMark } from '../components/Logo'
import { cards } from '../lib/cards'
import { SUBMISSIONS_OPEN } from '../lib/submit'
import { LEGAL_READY } from '../lib/legal'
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
        Browse all {cards.length} cards
      </Link>
    </div>
  )
}

function RootLayout() {
  /* The footer used to offer "How this was built" on every page including
     that page, where it is a link to where you already are — and the method
     page's own way back was a single button at the end of a long read. The
     footer now always points at the other one of the two. */
  const onMethod = useRouterState({
    select: (state) => state.location.pathname.replace(/\/$/, '').endsWith('/method'),
  })

  /* The header is fixed, so everything that pins itself below it needs to
     know how tall it is: the gallery toolbar, and the checklist's own sticky
     column headings under that. It is not a constant. It reflows with the
     viewport, and card and method pages give it different padding. Measured
     and published, the same way the toolbar publishes its own height. */
  const headRef = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = headRef.current
    if (!el) return
    const publish = () =>
      document.documentElement.style.setProperty('--header-h', `${el.offsetHeight}px`)
    publish()
    const observer = new ResizeObserver(publish)
    observer.observe(el)

    /* Compacted once the page has moved at all.
    
       At full size the lockup makes the header 143px tall. Fixed, that is
       143px taken from every screen of every page for a logo the reader
       looked at once. The full lockup keeps the top of the page, where it is
       the first thing seen; past that the compact wordmark says the same
       thing in a third of the height. */
    const onScroll = () => el.classList.toggle('is-stuck', window.scrollY > 4)
    onScroll()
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
        <div className="masthead-row">
          <Link to="/" className="masthead">
            {/* Not a heading: this masthead sits on every page, and on a
                card's own page the card is the subject, so the card name is
                the h1. Two h1s on one page tells a screen reader and a search
                engine that the page is about two things. */}
            <span className="masthead-title">
              {/* The full lockup on the front page; on a card's own page the
                  masthead shrinks, and the curved lettering stops being legible,
                  so the eye pairs with a plain wordmark instead. */}
              <Logo className="masthead-full" plural />
              <span className="masthead-compact">
                <LogoMark className="masthead-mark" />
                <span className="masthead-wordmark">Fictional Rookie Cards</span>
              </span>
              <span className="sr-only">Fictional Rookie Cards</span>
            </span>
          </Link>
          <div className="masthead-copy">
            {/* The tagline that sat here said what the site is to a
                first-time visitor, and then went on saying it on all 333 card
                pages to people who had worked it out several pages ago. The
                header is fixed now, so every line in it is paid for on every
                scroll of every page. The one link survives; the sentence does
                not. */}
            <Link to="/method" className="rule-link" activeProps={{ 'aria-current': 'page' }}>
              Definition of a rookie card →
            </Link>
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
        <span>Fictional Rookie Cards {new Date().getFullYear()}</span>
        {onMethod ? (
          <Link to="/" className="foot-link">
            Back to all cards
          </Link>
        ) : (
          <Link to="/method" className="foot-link">
            Definition of a rookie card
          </Link>
        )}
        {LEGAL_READY && (
          <>
            <Link to="/terms" className="foot-link">
              Terms
            </Link>
            <Link to="/privacy" className="foot-link">
              Privacy
            </Link>
          </>
        )}
        {/* The only link to it anywhere. */}
        <Link to="/eggs" className="foot-link">
          Hidden things
        </Link>
        {SUBMISSIONS_OPEN && (
          <Link to="/contribute" className="foot-link">
            Send a correction
          </Link>
        )}
        {/* The one collection total. The toolbar used to print a second,
            different number under the same word. */}
        <span>{cards.length} cards in all</span>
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
      <span aria-hidden="true">↑</span>
      <span className="to-top-label">Top</span>
    </button>
  )
}
