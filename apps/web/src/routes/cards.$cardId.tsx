import { createFileRoute, notFound } from '@tanstack/react-router'
import { cards } from '../lib/cards'
import { CardDetail } from '../components/CardDetail'
import { cardTitle, usePageTitle } from '../lib/pageTitle'

export const Route = createFileRoute('/cards/$cardId')({
  loader: async ({ params }) => {
    const card = cards.find((c) => c.id === params.cardId)
    if (!card) throw notFound()
    /* Imported here rather than at the top of the file, and that is the whole
       point of it. A static import makes card-details.json a dependency of
       this route's chunk, and Vite then preloads it from index.html — so the
       home page fetched 130KB of descriptions and source lists it never
       draws. Asked for at the moment a card is opened, it is fetched when it
       is wanted and not before. */
    const { fullCard } = await import('../lib/cardDetails')
    return fullCard(card)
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
