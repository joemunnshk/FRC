import { cards, compareChronologically, type Card } from './cards'
import { getUniverse } from './universes'

/**
 * A page per franchise: every character's first card from Marvel, from
 * Star Wars, from Disney, in the order they were printed.
 *
 * Grouped by universe, the same grouping as the gallery's Franchise filter,
 * so "Marvel" holds Spider-Man and the X-Men rather than splitting them. Only
 * franchises with a few characters get a page; a page of one card says
 * nothing its card page does not.
 */
export const MIN_FRANCHISE_CARDS = 3

export function franchiseSlug(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

export interface FranchisePage {
  name: string
  slug: string
  cards: Card[]
}

const byUniverse = new Map<string, Card[]>()
for (const c of cards) {
  if (!c.categories.includes('rookies')) continue
  const u = getUniverse(c.franchise)
  byUniverse.set(u, [...(byUniverse.get(u) ?? []), c])
}

export const franchisePages: FranchisePage[] = [...byUniverse.entries()]
  .filter(([, list]) => list.length >= MIN_FRANCHISE_CARDS)
  .map(([name, list]) => ({ name, slug: franchiseSlug(name), cards: list.sort((a, b) => compareChronologically(a, b)) }))
  .sort((a, b) => b.cards.length - a.cards.length || a.name.localeCompare(b.name))

export const franchiseBySlug = (slug: string) => franchisePages.find((f) => f.slug === slug)
