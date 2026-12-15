import { cardsInTab, compareMostIconic, type Card, type Tab } from './cards'

/** How many cards the Hall of Fame shows. */
export const HALL_OF_FAME_LIMIT = 100

/**
 * The Hall of Fame for one list.
 *
 * The first 100 cards in the same order as Most iconic, read from the
 * cards on that list before any hide switch or the picture filter. A card
 * in this hundred still shows when those controls would swap it or leave
 * it out. Adding a card, or a score that moves one in or out of the
 * hundred, changes the set on the next load. There is no separate file of
 * ids.
 */
export function hallOfFameCards(tab: Tab): Card[] {
  return [...cardsInTab(tab)].sort((a, b) => compareMostIconic(a, b, tab)).slice(0, HALL_OF_FAME_LIMIT)
}
