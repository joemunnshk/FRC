import { useEffect } from 'react'
import { saveOffline } from '../lib/offline'
import { createFileRoute, notFound } from '@tanstack/react-router'
import { CardDetail } from '../components/CardDetail'
import { cardTitle, usePageTitle } from '../lib/pageTitle'

export const Route = createFileRoute('/cards/$cardId')({
  loader: async ({ params }) => {
    /* Imported here rather than at the top of the file, and that is the whole
       point of it: the page fetches one small file, public/card-data/<id>.json,
       which holds the card, its prose and the cards it links to. It used to
       look the card up in the whole collection first, which made every card
       page download all 1,900 entries to draw one. */
    const { loadCardPage } = await import('../lib/cardDetails')
    const page = await loadCardPage(params.cardId)
    if (!page) throw notFound()
    return page
  },
  component: CardDetailPage,
  errorComponent: function CardLoadError() {
    usePageTitle('Card unavailable')
    return (
      <div className="not-found" role="alert">
        <h1>We couldn’t load this card</h1>
        <p className="not-found-note">Check your connection and try again.</p>
        <button type="button" className="not-found-link" onClick={() => window.location.reload()}>
          Try again
        </button>
      </div>
    )
  },
})

/**
 * The card's own page.
 *
 * Everything it shows lives in components/CardDetail, because the gallery's
 * overlay shows the same thing without leaving the grid. One implementation
 * of a card entry, rendered in two places — the alternative is two copies of
 * the same text, which is how four pages here once ended up describing
 * photographs that had been replaced.
 */
function CardDetailPage() {
  const { card, context } = Route.useLoaderData()
  useEffect(() => {
    if (!import.meta.env.PROD || !('caches' in window) || !('serviceWorker' in navigator)) return
    void saveOffline(card).catch(() => {}) // Private browsing or storage full
  }, [card])
  usePageTitle(cardTitle(card.character, card.year))
  return <CardDetail card={card} context={context} />
}
