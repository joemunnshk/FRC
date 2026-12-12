import { createFileRoute, Link } from '@tanstack/react-router'
import HISTORY from '../data/history.json'
import { HISTORY_TITLE, usePageTitle } from '../lib/pageTitle'

export const Route = createFileRoute('/history')({
  component: HistoryPage,
})

type Credit = { what: string; name: string; url: string }
type Item = { id: string; date: string; title: string; text: string; image: string; credit: Credit | null }

/**
 * The cards before the cards on this site: one of each kind, up to the 1700s
 * (Joe, 12 Dec 2026). None is anyone's rookie card. Most show suit signs,
 * real people or allegories, and the site's oldest fictional character's
 * card is the 1819 Don Quixote, which this page ends by pointing to.
 */
function HistoryPage() {
  usePageTitle(HISTORY_TITLE)
  const base = import.meta.env.BASE_URL
  return (
    <div className="new-page history-page">
      <Link to="/" className="back-link">
        ← Back to all cards
      </Link>
      <h1>Before the first rookie card</h1>
      <p className="new-lede">
        The oldest cards that survive, one of each kind, up to the 1700s. None of them is a rookie card: they show suit
        signs, real people and allegories. They are here because every card on this site descends from them.
      </p>
      <ol className="history-list">
        {(HISTORY as Item[]).map((h) => (
          <li key={h.id} className="history-item">
            <div className="history-art">
              {h.image ? (
                <img src={`${base}history/${h.image}`} alt={h.title} loading="lazy" decoding="async" />
              ) : (
                <span className="history-none">No picture survives</span>
              )}
            </div>
            <div className="history-body">
              <p className="history-date">{h.date}</p>
              <h2>{h.title}</h2>
              <p>{h.text}</p>
              {h.credit && (
                <p className="history-credit">
                  {h.credit.what}{' '}
                  <a href={h.credit.url} target="_blank" rel="noreferrer">
                    {h.credit.name}
                  </a>
                </p>
              )}
            </div>
          </li>
        ))}
      </ol>
      <p className="history-next">
        A card on this site has to picture a fictional character. These show suit signs, real people and allegories.
        The oldest card here that pictures a fictional character is{' '}
        <Link to="/cards/$cardId/" params={{ cardId: 'don-quixote-1819-cartes-a-rire-knave-diamonds' }}>
          Don Quixote on an 1819 French playing card
        </Link>
        .
      </p>
    </div>
  )
}
