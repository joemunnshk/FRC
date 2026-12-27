import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { imageRules } from './publish-images.mjs'
import { imageOrigin } from './image-catalog.mjs'

const existing = readFileSync(new URL('../public/_redirects', import.meta.url), 'utf8')
const aliases = { 'cards/b.jpg': 'cards/a.jpg', 'cards/thumbs/b.webp': 'cards/thumbs/a.webp' }

test('local deployment rewrites duplicate images before dynamic rules', () => {
  const rules = imageRules(existing, { aliases })
  assert.ok(rules.includes('/cards/b.jpg /cards/a.jpg 200'))
  assert.ok(rules.indexOf('/cards/thumbs/b.webp') < rules.indexOf('/:list/checklist'))
  for (const line of existing.split('\n')) assert.ok(rules.includes(line))
})

test('offloaded images keep old links without redirecting card pages or artwork', () => {
  const rules = imageRules(existing, { aliases, origin: imageOrigin })
  assert.ok(rules.includes(`/cards/:file.jpg ${imageOrigin}/cards/:file.jpg 302`))
  assert.ok(rules.includes(`/cards/thumbs/* ${imageOrigin}/cards/thumbs/:splat 302`))
  assert.ok(!rules.includes('/cards/* '))
})

test('ambiguous rules and oversized redirect lists stop the build', () => {
  assert.throws(() => imageRules('/cards/b.jpg /other 301', { aliases }))
  const many = Object.fromEntries(Array.from({ length: 2001 }, (_, i) => ['cards/' + i + '.jpg', 'cards/a.jpg']))
  assert.throws(() => imageRules(existing, { aliases: many }))
})
