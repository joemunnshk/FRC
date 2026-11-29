import raw from '../data/card-details.json'
import type { Card, ExampleCert, GradedPrice, Source } from './cards'

/**
 * Everything about a card that only its own page shows.
 *
 * Kept out of cards.json on purpose. These six fields are 85% of the
 * collection by weight — 521KB against 218KB — and the gallery reads none of
 * them, so bundling them together meant every visitor downloaded all 328
 * descriptions, fun facts and source lists before the first tile could be
 * drawn. Importing this module is what pulls them in, and only the card page
 * and the method page do.
 */
export interface CardDetail {
  description: string
  funFacts: string[]
  /** The full prose valuation, shown on the card's own page. */
  estimatedValue: string
  /**
   * Sold prices for certified copies, cheapest grade first. Empty until the
   * card has been through a comps pass — most entries have none, which is why
   * this is a block on the card's own page and not a column in the grid.
   */
  gradedPrices: GradedPrice[]
  /**
   * The slab actually pictured on this card's page, read off its label. Null
   * when the photograph is of a raw card.
   */
  exampleCert: ExampleCert | null
  /** References for this entry's claims. */
  sources: Source[]
}

export const cardDetails = raw as unknown as Record<string, CardDetail>

/** A card with its detail folded back in, as a card's own page wants it. */
export type FullCard = Card & CardDetail

export function fullCard(card: Card): FullCard {
  return { ...card, ...cardDetails[card.id] }
}
