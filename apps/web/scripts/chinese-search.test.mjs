import assert from 'node:assert/strict'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { runnerImport } from 'vite'

const { module: { createSearch } } =
  await runnerImport(fileURLToPath(new URL('../src/lib/search.ts', import.meta.url)))

test('short Chinese aliases match whole names and franchises', () => {
  const cards = ['Xiao', 'Ganyu', 'Ao Bing'].map((character, index) => ({
    id: character, character, franchise: index < 2 ? 'Genshin Impact' : 'Ne Zha',
    setInfo: '', year: 2025, image: '', categories: ['rookies'],
  }))
  const { matchesSearch } = createSearch(cards)
  const names = q => cards.filter(c => matchesSearch(c, q)).map(c => c.character)
  assert.deepEqual(names('魈'), ['Xiao'])
  assert.deepEqual(names('敖丙'), ['Ao Bing'])
  assert.deepEqual(names('原神'), ['Xiao', 'Ganyu'])
  assert.deepEqual(names('敖'), [])
})

test('native titles are searchable without changing the franchise key', async () => {
  const { module: { franchiseLabel } } = await runnerImport(fileURLToPath(new URL('../src/lib/franchiseLabel.ts', import.meta.url)))
  const cases = [['Squid Game', '오징어 게임'], ['Dragon Ball', 'ドラゴンボール'], ['Water Margin', '水滸傳']]
  const rows = cases.map(([franchise], i) => ({
    id: String(i), franchise, character: 'Test', setInfo: '', year: 2025, image: '', categories: ['rookies'],
  }))
  const { matchesSearch } = createSearch(rows)
  for (const [name, native] of cases) {
    assert.equal(franchiseLabel(name), name + ' (' + native + ')')
    assert.deepEqual(rows.filter(c => matchesSearch(c, native)).map(c => c.franchise), [name])
  }
  assert.equal(franchiseLabel('Star Wars'), 'Star Wars')
})
