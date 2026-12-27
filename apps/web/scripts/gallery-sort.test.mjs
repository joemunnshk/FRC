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
