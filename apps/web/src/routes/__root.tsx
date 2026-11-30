import { createRootRoute, Link, Outlet, useRouterState } from '@tanstack/react-router'
import { Logo, LogoMark } from '../components/Logo'
import { cards } from '../lib/cards'
import { SUBMISSIONS_OPEN } from '../lib/submit'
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
      <header className="site-header">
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
            {/* Says what the site is, for someone who has arrived on it for
                the first time and has no idea. It was cut in the layout pass
                for the room it took on a phone; it reads smaller and tighter
                there now rather than not at all. */}
            <p className="subtitle">
              The first-ever trading card for every character you grew up with. Dated, sourced, and
              shown as it was printed.
            </p>
            {/* What counts as a rookie card is genuinely disputed, and this
                whole collection is one long answer to it. The rule belongs
                where a first-time visitor will see it, not only in a footer
                link they have to go looking for.

                It used to be named "What counts as a rookie card" here and
                "How this was built" in the footer: two names for one page.
                One name now.

                It used to carry hash="rookie" so it landed on the section
                answering the question. On a phone that section is most of a
                screen down, so following the link dropped you into the middle
                of a page you had never seen the top of. A link to a page goes
                to the page. */}
            <Link to="/method" className="rule-link" activeProps={{ 'aria-current': 'page' }}>
              How this was built →
            </Link>
          </div>
        </div>
      </header>
      {/* The gallery, the toolbar, the h1 and all 320 card pages used to sit
          outside every landmark: the page had only a header and a footer. */}
      <main id="main" tabIndex={-1}>
        <Outlet />
      </main>
      <footer className="site-foot">
        <span>Fictional Rookie Cards {new Date().getFullYear()}</span>
        {onMethod ? (
          <Link to="/" className="foot-link">
            Back to all cards
          </Link>
        ) : (
          <Link to="/method" className="foot-link">
            How this was built
          </Link>
        )}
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
