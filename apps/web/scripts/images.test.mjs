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

test('a late image build keeps just new and replaced pictures and their aliases local', async () => {
  const { imagePlan } = await import('./image-plan.mjs')
  const unique = new Map([['cards/a.jpg','new'], ['cards/c.jpg','same'], ['cards/d.jpg','added']])
  const plan = imagePlan(unique, {'cards/b.jpg':'cards/a.jpg'}, [['cards/a.jpg','old'], ['cards/c.jpg','same']])
  assert.deepEqual({...plan}, {
    'cards/a.jpg':'recent/cards/a.jpg', 'cards/b.jpg':'recent/cards/a.jpg', 'cards/d.jpg':'recent/cards/d.jpg',
  })
  const rules = imageRules(existing, { aliases, origin: imageOrigin, local: plan })
  assert.ok(rules.includes('/cards/b.jpg /recent/cards/a.jpg 200'))
  assert.ok(rules.indexOf('/cards/b.jpg') < rules.indexOf('/cards/:file.jpg'))
  assert.equal(imagePlan(unique, {}, [], 2), null)
  assert.equal(Object.keys(imagePlan(unique, {}, [...unique])).length, 0)
})

test('delayed image deployment preserves bytes and legacy paths in the published directory', async t => {
  const { mkdtempSync, writeFileSync, rmSync, mkdirSync, existsSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const { publishImages } = await import('./publish-images.mjs')
  const { imagePlan } = await import('./image-plan.mjs')
  const dir = mkdtempSync(join(tmpdir(), 'frc-publish-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  mkdirSync(join(dir, 'cards/thumbs'), { recursive: true })
  writeFileSync(join(dir, '_redirects'), existing)
  for (const name of ['a', 'b', 'c']) writeFileSync(join(dir, 'cards', name + '.jpg'), name === 'c' ? 'same' : 'new')
  const keep = new Map([['cards/a.jpg','new'], ['cards/c.jpg','same']])
  const aliases = { 'cards/b.jpg': 'cards/a.jpg' }
  const files = [['cards/c.jpg','same']]
  const local = imagePlan(keep, aliases, files)
  t.mock.method(globalThis, 'fetch', async url => url.endsWith('.txt')
    ? new Response('previous') : Response.json({version:'previous', files}))
  await publishImages(dir, { origin: imageOrigin, version:'next', local, aliases }, keep)
  assert.equal(readFileSync(join(dir, 'recent/cards/a.jpg'), 'utf8'), 'new')
  assert.ok(!existsSync(join(dir, 'cards/c.jpg')))
  assert.match(readFileSync(join(dir, '_redirects'), 'utf8'), /\/cards\/b.jpg \/recent\/cards\/a.jpg 200/)
})
