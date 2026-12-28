import assert from 'node:assert/strict'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { runnerImport } from 'vite'
import { checkFileBudget } from './file-budget.mjs'

const { module: { requestCard, MissingEntry } } =
  await runnerImport(fileURLToPath(new URL('../src/lib/cardRequest.ts', import.meta.url)))
const entry = { card: { id: 'one' }, description: 'First', context: {} }

test('warn at 18,500, allow 20,000, fail above the limit', t => {
  const warnings = t.mock.method(console, 'warn', () => {})
  checkFileBudget(18499)
  assert.equal(warnings.mock.callCount(), 0)
  checkFileBudget(18500)
  assert.match(warnings.mock.calls[0].arguments[0], /1500 file slots/)
  checkFileBudget(20000)
  assert.equal(warnings.mock.callCount(), 2)
  assert.throws(() => checkFileBudget(20001), /Too many files/)
})

test('retry a transient error once and bypass the cached response', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ one: entry }))
  fetch.mock.mockImplementationOnce(async () => new Response(null, { status: 503 }))
  assert.deepEqual(await requestCard('/test', 'one', true), entry)
  assert.deepEqual(fetch.mock.calls.map(c => c.arguments[1].cache), ['default', 'reload'])
})

test('only an absent entry in a readable bundle is a possible unknown card', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ one: entry }))
  await assert.rejects(requestCard('/test', 'two', true), MissingEntry)
  assert.equal(fetch.mock.callCount(), 1)
})

for (const [reason, fail] of [
  ['offline', () => { throw new TypeError('offline') }],
  ['missing bundle', () => new Response(null, { status: 404 })],
  ['invalid JSON', () => new Response('<html>')],
  ['wrong card', () => Response.json({ one: { ...entry, card: { id: 'other' } } })],
]) {
  test(reason + ' does not become a missing card', async t => {
    const fetch = t.mock.method(globalThis, 'fetch', fail)
    await assert.rejects(requestCard('/test', 'one', true), e => !(e instanceof MissingEntry))
    assert.equal(fetch.mock.callCount(), 2)
  })
}

test('concurrent requests share a bundle and respect the next revision', async t => {
  const two = { ...entry, card: {id:'two'} }
  const fetch = t.mock.method(globalThis,'fetch',async () => Response.json({one:entry,two}))
  const load = id => requestCard('/test.json?v=first',id,true)
  assert.deepEqual(await Promise.all([load('one'),load('two')]),[entry,two])
  await load('two')
  assert.equal(fetch.mock.calls.length,1)
  await requestCard('/test.json?v=next','one',true)
  assert.equal(fetch.mock.calls.length,2)
})

test('background suggestions preserve aliases, typos and Pokédex numbers after a global query', async () => {
  const load = async file => (await runnerImport(fileURLToPath(new URL('../src/lib/' + file + '.ts', import.meta.url)))).module
  const { cards, pokemonList, iconicScore } = await load('cards')
  const { engine } = await load('suggestionEngine')
  const row = c => ({...c, score:iconicScore(c)})
  const search = engine(cards.map(row),pokemonList.map(row))
  const names = (q,dex=false) => search(q,dex).list.map(c=>c.character)
  assert.ok(names('007').includes('James Bond'))
  assert.ok(names('charzard').includes('Charizard'))
  assert.ok(names('025',true).includes('Pikachu'))
  assert.ok(names('pikachu',true).includes('Pikachu'))
})
