import JA from '../data/pokemon-ja.json'
import { buyQuery, type Card } from './cardBasics'

const JA_NAMES = JA as Record<string, string>

/**
 * The Mercari Japan search for a card.
 *
 * Mercari Japan sellers title listings in Japanese, so the English eBay
 * search finds little there (seen on a collector's walk-through, 12 Dec
 * 2026: Charizard's Mercari link searched "Bandai Pokemon Club Part 1 sticker
 * Charizard"). For a Pokémon the search is in Japanese: the kind of card, the
 * Pokémon's Japanese name, and the card number where there is one. Old-back
 * cards (1996 to 2001) are listed as 旧裏. Names are from PokéAPI's open
 * species data (src/data/pokemon-ja.json). Everything else keeps the eBay
 * search.
 */
export function mercariQuery(card: Card): string {
  const ja = JA_NAMES[card.character]
  if (!ja || !/Pok[eé]mon/i.test(`${card.franchise} ${card.setInfo}`)) return buyQuery(card)
  const s = card.setInfo
  if (/carddass/i.test(s)) return `ポケモン カードダス ${ja}`
  if (/sticker|seal/i.test(s)) return `ポケモン シール ${ja}`
  const number = s.match(/\b\d{2,3}\/[\w-]+/)?.[0]
  if (number) return `ポケモンカード ${ja} ${number}`
  if (/Card Game/i.test(s) && card.year <= 2001) return `ポケモンカード 旧裏 ${ja}`
  return `ポケモンカード ${ja}`
}
