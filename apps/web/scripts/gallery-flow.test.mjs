import assert from 'node:assert/strict'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { runnerImport } from 'vite'

const load = async name => (await runnerImport(fileURLToPath(new URL('../src/lib/' + name + '.ts', import.meta.url)))).module
const { cardsInTab, compareMostIconic, cardsById, pokemonListTcg } = await load('cards')
const { cardContext } = await load('cardContext')
const { gallerySearch } = await load('gallerySearch')

test('obsolete gallery controls do not change a shared search', () => {
  assert.deepEqual(gallerySearch({ hall: true, nopics: true, q: 'Spider-Man' }), { q: 'Spider-Man' })
})

test('firsts and the Pokédex retain earlier entries regardless of photo coverage', () => {
  const tin = cardsInTab('universe').find(c => c.character === 'The Tin Man')
  assert.equal(tin.year, 1904)
  const first = cardsInTab('pokemon').find(c => c.character === 'Wobbuffet')
  assert.match(first.setInfo, /Nissui/)
  assert.notEqual(first.id, pokemonListTcg.find(c => c.character === first.character).id)
})

test('rookie neighbours follow the complete Most iconic list', () => {
  const list = cardsInTab('rookies').toSorted((a, b) => compareMostIconic(a, b, 'rookies'))
  const i = list.findIndex(c => !c.image)
  const place = cardContext(list[i]).lists.rookies
  assert.equal(place.total, list.length)
  assert.equal(place.next.id, list[i + 1].id)
  assert.equal(cardContext(list[i + 1]).lists.rookies.prev.id, list[i].id)
})

test('Spider-Man links to his set and franchise without repeating cards', () => {
  const { sameCard, sameSet, related } = cardContext(cardsById.get('spiderman-1966-donruss'))
  assert.ok(sameSet.some(c => c.character === 'Iron Man'))
  for (const c of sameSet) {
    assert.equal(c.year, 1966)
    assert.match(cardsById.get(c.id).setInfo, /Donruss Marvel Super Heroes/)
  }
  assert.equal(cardsById.get(related[0].id).franchise, 'Spider-Man')
  const ids = [...sameCard, ...sameSet, ...related].map(c => c.id)
  assert.equal(new Set(ids).size, ids.length)
})
