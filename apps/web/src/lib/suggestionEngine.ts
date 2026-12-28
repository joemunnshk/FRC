import { franchiseLabel } from './franchiseLabel'
import { createSearch, normaliseQuery, type SearchCard as Card } from './search'
import { getUniverse } from './universes'

export type Row = Card & { score:number }
export function engine(cards: Row[], pokemon: Row[]) {
  const { searchTier, conceptFor } = createSearch(cards)
  const iconicScore = (card:Card) => (card as Row).score
  // Numeric searches must match a complete token. Index those separately.
  function index(rows: Row[]) {
    const numbers = new Map<number,Row[]>()
    for (const card of rows) {
      const text = [card.character,card.franchise,getUniverse(card.franchise),card.setInfo,
        card.dex?.no,card.dex?.region,...card.dex?.types ?? []].join(' ')
      for (const n of new Set(normaliseQuery(text).split(' ').filter(t=>/^\d+$/.test(t)).map(Number))) {
        const group = numbers.get(n) ?? []
        group.push(card)
        numbers.set(n,group)
      }
    }
    return numbers
  }
  const allNumbers = index(cards)
  const dexNumbers = index(pokemon)
  return (query:string, inPokedex:boolean) => {
    const candidates = /^\d+$/.test(query) && !conceptFor(query)
      ? (inPokedex ? dexNumbers : allNumbers).get(Number(query)) ?? []
      : inPokedex ? pokemon : cards
    const scored: { card: Card; tier: number }[] = []
    const byUniverse = new Map<string, number>()
    for (const c of candidates) {
      // Only the cards the lists show by default: stand-ins (the first
      // non-sticker, ordinary or starring card) appear when a switch is off.
      if (!c.categories.some((k) => k === 'rookies' || k === 'media' || k === 'tcg' || k === 'pokemon')) continue
      const tier = searchTier(c, query)
      if (tier < 0) continue
      scored.push({ card: c, tier })
      if (inPokedex) continue
      const u = getUniverse(c.franchise)
      byUniverse.set(u, (byUniverse.get(u) ?? 0) + 1)
    }
    scored.sort((a, b) => a.tier - b.tier || iconicScore(b.card) - iconicScore(a.card) || a.card.year - b.card.year)
    /* A franchise whose name holds what was typed gets its own row on top,
       which opens that franchise's list: "marvel" wants Marvel, not the
       oldest card that mentions it. */
    const q = normaliseQuery(query)
    const groups = [...byUniverse.entries()]
      .filter(([u]) => {
        const n = normaliseQuery(franchiseLabel(u))
        return n.startsWith(q) || n.split(' ').some((w) => w.startsWith(q))
      })
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([name, count]) => ({ name, count }))
    // One row per character: a few have a card in two lists.
    const names = new Set<string>()
    const unique = scored.filter((x) => !names.has(x.card.character) && !!names.add(x.card.character))
    return { list: unique.slice(0, groups.length ? 5 : 6).map((x) => x.card), total: unique.length, groups }
  }
}
export type Results = ReturnType<ReturnType<typeof engine>>
