import assert from 'node:assert/strict'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { runnerImport } from 'vite'

const { module: { DEFAULT_SORT, SORT_KEYS, TABS, gallerySearch, withoutDefaults } } =
  await runnerImport(fileURLToPath(new URL('../src/lib/gallerySearch.ts', import.meta.url)))

test('gallery sorts survive URL validation and filter changes on each list', () => {
  for (const tab of TABS) {
    for (const sort of SORT_KEYS) {
      const search = withoutDefaults({ sort, q: 'pi' }, tab)
      assert.equal(search.tab, undefined)
      assert.equal(search.sort, sort === DEFAULT_SORT[tab] ? undefined : sort)
      const updated = withoutDefaults({ ...gallerySearch(search), cards: true }, tab)
      assert.equal(gallerySearch(updated).sort ?? DEFAULT_SORT[tab], sort, tab)
      assert.equal(updated.q, 'pi')
    }
  }
})

test('Pokémon accepts Most iconic from direct and legacy links', () => {
  assert.deepEqual(gallerySearch({ sort: 'iconic' }), { sort: 'iconic' })
  assert.deepEqual(gallerySearch({ tab: 'pokemon', sort: 'iconic' }), { tab: 'pokemon', sort: 'iconic' })
  assert.deepEqual(gallerySearch({ sort: 'unknown' }), {})
})

test('Pokémon ranking uses species scores when a new card lacks a score', async () => {
  const { module: { compareMostIconic, iconicScore, pokemonList, pokemonListTcg } } =
    await runnerImport(fileURLToPath(new URL('../src/lib/cards.ts', import.meta.url)))
  for (const list of [pokemonList, pokemonListTcg]) {
    const ranked = list.toSorted((a, b) => compareMostIconic(a, b, 'pokemon'))
    assert.equal(ranked[0].character, 'Pikachu')
    const unscored = { ...ranked[0], id: 'new-card' }
    assert.equal(iconicScore(unscored), iconicScore({ ...unscored, id: 'pokedex-0025' }))
  }
})

test('indexed Pokédex lookup keeps the original first match for every species', async () => {
  const { module: { cards, pokemonList, pokemonListTcg, fold, isPokemonTcg } } =
    await runnerImport(fileURLToPath(new URL('../src/lib/cards.ts', import.meta.url)))
  for (const [i, entry] of pokemonList.entries()) {
    const name = fold(entry.dex.name)
    const original = category => cards.find(c => c.categories.includes(category) && fold(c.character) === name)
    assert.equal(entry.virtual ? undefined : entry.id, original('pokemon')?.id, name)
    const expected = entry.virtual || isPokemonTcg(entry) ? entry : original('pokemon-tcg')
    assert.equal(pokemonListTcg[i].id, expected?.id ?? 'pokedex-' + String(entry.dex.no).padStart(4, '0'), name)
  }
})

test('Franchise Firsts keeps the All cards order and Shakespeare remains searchable in both', async () => {
  const { module: { cardsInTab, compareMostIconic, matchesSearch } } =
    await runnerImport(fileURLToPath(new URL('../src/lib/cards.ts', import.meta.url)))
  const rank = tab => cardsInTab(tab).toSorted((a, b) => compareMostIconic(a, b, tab))
  const all = rank('rookies')
  const firsts = rank('universe')
  const ids = list => list.map(c => c.id)
  const allIds = new Set(ids(all))
  const firstIds = new Set(ids(firsts))
  assert.deepEqual(ids(firsts).filter(id => allIds.has(id)), ids(all).filter(id => firstIds.has(id)))
  for (const list of [all, firsts]) {
    assert.equal(list[0].character, 'Mickey Mouse')
    assert.ok(list.some(c => c.character === 'Hamlet' && matchesSearch(c, 'william shakespeare')))
  }
})
