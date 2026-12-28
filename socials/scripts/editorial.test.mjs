import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { eligible, priorities, screenHook } from './editorial.mjs'

const cards = JSON.parse(readFileSync(new URL('../../apps/web/src/data/cards.json', import.meta.url)))
const winter = '2026-12-28'
const summer = '2027-07-01'
const find = id => cards.find(c => c.id === id)

test('open, estimated and disputed releases stay out even during a screen tie-in', () => {
  for (const id of ['doctor-doom-1975-topps', 'black-panther-1975-cropan-56', 'deadpool-1991-impel-x-force-3', 'superman-1940-leader-novelty-1']) {
    assert.ok(find(id))
    assert.equal(eligible(find(id), summer), false)
  }
  const gambit = find('gambit-1990-impel-marvel-universe-139')
  assert.ok(eligible(gambit, winter))
  assert.equal(eligible({...gambit, estimatedYear:true}, winter), false)
  assert.equal(eligible(find('gambit-1991-impel-marvel-universe-ii-17'), winter), false)
})

test('summer and winter priorities expire', () => {
  const spider = find('spiderman-1966-donruss')
  assert.equal(eligible(spider, winter), false)
  assert.ok(eligible(spider, summer))
  assert.ok(priorities(summer).includes(spider.id))
  for (const id of priorities(winter)) {
    assert.ok(eligible(find(id), winter))
    assert.ok(screenHook(id, winter))
    assert.equal(screenHook(id, '2027-02-01'), undefined)
  }
})
