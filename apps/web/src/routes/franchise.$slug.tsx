import { createFileRoute, Link, notFound } from '@tanstack/react-router'
import { MEDIA_BASE } from '../lib/platform'
import { franchiseTitle, usePageTitle } from '../lib/pageTitle'
import type { Card } from '../lib/cards'
import { headSrc } from '../lib/cards'

export const Route = createFileRoute('/franchise/$slug')({
  // Imported inside the loader so the collection stays out of the script
  // every page loads (the route table is in that script).
  loader: async ({ params }) => {
    const { franchiseBySlug } = await import('../lib/franchises')
    const page = franchiseBySlug(params.slug)
    if (!page) throw notFound()
    return page
  },
  component: FranchisePageView,
})

const thumbSrc = (image: string) =>
  `${MEDIA_BASE}cards/thumbs/${image.replace(/\.jpg$/, '.webp')}`

/**
 * One franchise's first cards, oldest first: every Marvel character's first
 * card on one page. The gallery's Franchise filter shows the same cards, but
 * a filter is not a page anyone can link to or a search engine can find.
 */
function FranchisePageView() {
  const page = Route.useLoaderData()
  usePageTitle(franchiseTitle(page.name))
  const first = page.cards[0]
  const pictured = page.cards.filter((c: Card) => c.image).length
  return (
    <div className="new-page franchise-page">
      <Link to="/franchises/" className="back-link">
        ← All franchises
      </Link>
      <h1>{page.name}: every character’s first card</h1>
      <p className="new-lede">
        {page.cards.length} characters, oldest card first. The earliest is {first.character}’s, from {first.year}.
        {pictured < page.cards.length && ` ${page.cards.length - pictured} have no photograph yet.`}
      </p>
      <div className="card-grid">
        {page.cards.map((card: Card) => (
          <Link key={card.id} to="/cards/$cardId/" params={{ cardId: card.id }} className="card-tile">
            <div className="tile-thumb">
              {card.image ? (
                <img src={thumbSrc(card.image)} alt={card.character} width={480} height={672} loading="lazy" decoding="async" />
              ) : (
                <span className="related-blank" aria-hidden="true">?</span>
              )}
            </div>
            <div className="card-tile-info">
              <div className="franchise">
                <span className="franchise-name">{card.franchise}</span>
                <span className="tile-year tabular">{card.year}</span>
              </div>
              <h2 className="tile-name">
                {headSrc(card) && (
                  <img className="head" src={headSrc(card)!} alt="" aria-hidden="true" width={34} height={34} loading="lazy" decoding="async" />
                )}
                <span title={card.character}>{card.character}</span>
              </h2>
              <div className="tile-set" translate="no">
                {card.setInfo}
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
