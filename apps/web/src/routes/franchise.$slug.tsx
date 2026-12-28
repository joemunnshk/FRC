import { franchiseLabel } from '../lib/franchiseLabel'
import { TileMedia } from '../components/TileMedia'
import { thumbSrc } from '../lib/cardImages'
import { createFileRoute, Link, notFound } from '@tanstack/react-router'
import { franchiseTitle, usePageTitle } from '../lib/pageTitle'
import type { Card } from '../lib/cardBasics'

type Tile = Pick<Card, 'id' | 'character' | 'image' | 'franchise' | 'year' | 'estimatedYear' | 'setInfo'> & { head: string | null }
type Page = { name: string; cards: Tile[] }

export const Route = createFileRoute('/franchise/$slug')({
  // Imported inside the loader so the collection stays out of the script
  // every page loads (the route table is in that script).
  loader: async ({ params }) => {
    if (!import.meta.env.SSR && import.meta.env.PROD) {
      if (!/^[a-z0-9-]+$/.test(params.slug)) throw notFound()
      const { default: index } = await import('../../node_modules/.tmp/franchise-index.json')
      const item = index.find(f => f.slug === params.slug)
      if (!item) throw notFound()
      const response = await fetch('/franchises/' + item.pack + '.json')
      if (response.status === 404 || !response.headers.get('content-type')?.includes('json')) throw notFound()
      if (!response.ok) throw new Error('Franchise unavailable')
      const pages = await response.json() as Record<string, Page>
      if (!Object.hasOwn(pages, params.slug)) throw notFound()
      return pages[params.slug]
    }
    const { headSrc } = await import('../lib/cards')
    const { franchiseBySlug } = await import('../lib/franchises')
    const page = franchiseBySlug(params.slug)
    if (!page) throw notFound()
    return { name: page.name, cards: page.cards.map(c => ({ ...c, head: headSrc(c) })) } as Page
  },
  component: FranchisePageView,
})


/**
 * One franchise's first cards, oldest first: every Marvel character's first
 * card on one page. The gallery's Franchise filter shows the same cards, but
 * a filter is not a page anyone can link to or a search engine can find.
 */
function FranchisePageView() {
  const page = Route.useLoaderData()
  usePageTitle(franchiseTitle(page.name))
  const first = page.cards[0]
  const pictured = page.cards.filter((c: Tile) => c.image).length
  return (
    <div className="new-page franchise-page">
      <Link to="/franchises/" className="back-link">
        ← All franchises
      </Link>
      <h1>{franchiseLabel(page.name)}: every character’s first card</h1>
      <p className="new-lede">
        {page.cards.length} characters, oldest card first. The earliest is {first.character}’s, from {first.estimatedYear ? 'circa ' : ''}{first.year}.
        {pictured < page.cards.length && ` ${page.cards.length - pictured} have no photograph yet.`}
      </p>
      <div className="card-grid">
        {page.cards.map((card: Tile) => (
          <Link key={card.id} to="/cards/$cardId/" params={{ cardId: card.id }} className="card-tile">
            <TileMedia expanded={page.cards.length > 60}>
              {card.image ? (
                <img src={thumbSrc(card.image)} alt={card.character} width={480} height={672} loading="lazy" decoding="async" />
              ) : (
                <span className="related-blank" aria-hidden="true">?</span>
              )}
            </TileMedia>
            <div className="card-tile-info">
              <div className="franchise">
                <span className="franchise-name">{franchiseLabel(card.franchise)}</span>
                <span className="tile-year tabular">{card.year}{card.estimatedYear ? '?' : ''}</span>
              </div>
              <h2 className="tile-name">
                {card.head && (
                  <img className="head" src={card.head!} alt="" aria-hidden="true" width={34} height={34} loading="lazy" decoding="async" />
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
