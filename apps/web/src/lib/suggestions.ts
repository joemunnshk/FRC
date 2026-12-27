import rows from '../../node_modules/.tmp/suggestions.json?raw'
import { createSearch, type SearchCard } from './search'
export { normaliseQuery } from './search'
export { getUniverse } from './universes'

// Pokémon searches always run in the already loaded Pokédex gallery.
export const pokemonList: SearchCard[] = []
const scores = new Map<string, number>()
export const cards: SearchCard[] = JSON.parse(rows).map(
  ([id, character, franchise, year, setInfo, image, categories, estimatedYear, score]:
    [string, string, string, number, string, string, SearchCard['categories'], boolean, number]) => {
    scores.set(id, score)
    return { id, character, franchise, year, setInfo, image, categories, estimatedYear }
  })
export const iconicScore = (card: SearchCard) => scores.get(card.id) ?? 0
export const { searchTier } = createSearch(cards)
