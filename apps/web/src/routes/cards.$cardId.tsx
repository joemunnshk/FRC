import { createFileRoute, notFound } from '@tanstack/react-router'
import { cards } from '../lib/cards'
import { CardDetail } from '../components/CardDetail'
import { cardTitle, usePageTitle } from '../lib/pageTitle'

export const Route = createFileRoute('/cards/$cardId')({
  loader: async ({ params }) => {
    const card = cards.find((c) => c.id === params.cardId)
    if (!card) throw notFound()
    /* Imported here rather than at the top of the file, and that is the whole
       point of it: the module is small, and it fetches only this card's own
       detail file (public/card-data/<id>.json), never the whole collection's
       prose. */
    const { loadFullCard } = await import('../lib/cardDetails')
    return loadFullCard(card)
  },
  component: CardDetailPage,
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
  const card = Route.useLoaderData()
  usePageTitle(cardTitle(card.character, card.year))
  return <CardDetail card={card} />
}
