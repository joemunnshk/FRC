import { franchiseLabel } from './franchiseLabel'
import type { Tab } from './cards'
import { getUniverse } from './universes'

interface CardLike {
  franchise: string
  character: string
}

/**
 * Every card reads the same way: a purple label above, the card's name as the
 * white headline below. Franchises named after their own character (Hello
 * Kitty, Garfield, Godzilla) repeat the name across both lines — that
 * repetition is intentional, so the grid stays visually consistent.
 *
 * Icons is a shelf of characters and Universe Firsts is a shelf of universes,
 * so both label the universe. TCG labels the exact franchise instead, because
 * there the product name is the whole point — badging both Darth Vader entries
 * "Star Wars" would hide that one is the 1995 CCG and the other 2024's
 * Unlimited.
 */
export function getCardDisplay(card: CardLike, tab?: Tab): { title: string; badge: string } {
  const universe = getUniverse(card.franchise)
  // Universe Firsts answers "what is the first Marvel card", so Marvel is the
  // headline and the character is the caption. Everywhere else the character
  // is what a reader came for.
  if (tab === 'universe') return { title: franchiseLabel(universe), badge: card.character.trim() }
  return {
    title: card.character.trim(),
    badge: franchiseLabel(tab === 'rookies' ? universe : card.franchise.trim()),
  }
}
