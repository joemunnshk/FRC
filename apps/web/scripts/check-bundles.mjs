// Run after npm run build:web. Check the actual deployed files against the source data.
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { runnerImport } from 'vite'
import cards from '../src/data/cards.json' with { type: 'json' }
import dex from '../src/data/pokedex.json' with { type: 'json' }

const root = fileURLToPath(new URL('../', import.meta.url))
const read = path => readFileSync(join(root, path), 'utf8')
const { module: { cardBundle } } = await runnerImport(join(root, 'src/lib/cardBundle.ts'))
const names = readdirSync(join(root, 'dist/card-data')).filter(name => name.endsWith('.json'))
assert.equal(names.length, 256)
const hashes = JSON.parse(read('src/data/bundle-hashes.json'))
for (const name of names) {
  const digest = createHash('sha256').update(read('dist/card-data/' + name)).digest('hex').slice(0, 16)
  assert.equal(hashes[parseInt(name, 10)], digest, name)
}
const bundles = new Map(names.map(name => [name, JSON.parse(read('dist/card-data/' + name))]))
for (const { id } of cards) {
  const name = cardBundle(id) + '.json'
  const entry = bundles.get(name)?.[id]
  assert.equal(entry?.card?.id, id, name + ' missing ' + id)
  assert.equal(typeof entry.description, 'string', id)
  assert.ok(entry.context, id)
  assert.ok(read('dist/cards/' + id + '/index.html').includes('/card-data/' + name + '?v=' + hashes[cardBundle(id)]), id)
}

console.log(`Verified ${cards.length} card pages in ${names.length} bundles.`)

function verifySheets(folder, ids, paths, size) {
  const sheets = new Map()
  const dir = 'dist/cards/' + folder
  assert.equal(paths.length, ids.length)
  ids.forEach((id, i) => {
    const [file, view] = paths[i].split('#')
    if (!sheets.has(file)) {
      const svg = read(dir + '/' + file)
      // The immutable cache rule is safe only for content-hashed filenames.
      assert.equal(file, createHash('sha256').update(svg).digest('hex').slice(0, 16) + '.svg')
      sheets.set(file, svg)
    }
    const x = Number(view.slice(1)) * size
    const bytes = readFileSync(join(root, 'public/cards', folder, id + '.webp')).toString('base64')
    const expected = `<view id="${view}" viewBox="${x} 0 ${size} ${size}"/><image x="${x}" width="${size}" height="${size}" xlink:href="data:image/webp;base64,${bytes}"`
    assert.ok(sheets.get(file).includes(expected), folder + '/' + id)
  })
  assert.equal(readdirSync(join(root, dir)).length, sheets.size)
  console.log(`Verified ${ids.length} ${folder} images in ${sheets.size} sheets.`)
}

const artwork = JSON.parse(read('src/data/pokemon-shares.json'))
verifySheets('pokemon', dex.map(d => d.no), dex.map(d => artwork[d.no]), 240)
verifySheets('heads', JSON.parse(read('src/data/heads.json')), JSON.parse(read('src/data/head-shares.json')), 160)
