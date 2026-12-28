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
  const html = read('dist/cards/' + id + '/index.html')
  assert.ok(html.includes('data-path="/cards/' + id + '/"'), id)
  assert.equal(html.includes('class="detail-hook"'), Boolean(entry.hook), id)
  assert.ok(html.includes('/card-data/' + name + '?v=' + hashes[cardBundle(id)]), id)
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

// Enforce transfer budgets on the actual production chunks, including
// dependencies that Vite preloads before the first route renders.
const { gzipSync } = await import('node:zlib')
const assets = readdirSync(join(root, 'dist/assets')).filter(name => name.endsWith('.js'))
const size = name => gzipSync(readFileSync(join(root, 'dist/assets', name))).length
const shell = read('dist/index.html').split('</head>')[0]
const entry = new Set([...shell.matchAll(/(?:src|href)="\/assets\/([^"]+\.js)"/g)].map(m => m[1]))
function budget(label, files, max) {
  assert.ok(files.length, 'Missing ' + label)
  const bytes = files.reduce((sum, name) => sum + size(name), 0)
  console.log(label, bytes, 'gzip bytes of', max)
  assert.ok(bytes <= max, label + ' exceeded its transfer budget')
}
budget('Initial JS', [...entry], 160000)
budget('Suggestions', assets.filter(n => /^(suggestions|search)-/.test(n)), 280000)
budget('Gallery data', assets.filter(n => /^(cards|search)-/.test(n)), 525000)
assert.ok(read('dist/first-images.json').length < 12000)

const directory = JSON.parse(read('node_modules/.tmp/franchise-index.json'))
const originals = new Map(cards.map(card => [card.id, card]))
for (const { slug, count, name, pack } of directory) {
  const page = JSON.parse(read('dist/franchises/' + pack + '.json'))[slug]
  assert.equal(page.name, name)
  assert.equal(page.cards.length, count)
  for (const tile of page.cards) {
    for (const key of ['character', 'franchise', 'image', 'year', 'setInfo'])
      assert.equal(tile[key], originals.get(tile.id)[key], tile.id)
  }
}
console.log('Verified', directory.length, 'franchise datasets.')

// A lighter index must keep suggestion order and matching behaviour intact.
const { module: compact } = await runnerImport(join(root, 'src/lib/suggestions.ts'))
const { module: gallery } = await runnerImport(join(root, 'src/lib/cards.ts'))
assert.equal(compact.cards.length, cards.length)
cards.forEach((card, i) => {
  const result = compact.cards[i]
  assert.equal(result.id, card.id)
  assert.equal(compact.iconicScore(result), gallery.iconicScore(card), card.id)
})
for (const query of ['spidey', 'charzard', 'pokémon', 'marvel', 'Bandai', 'ピカチュウ', '007', 'jedi']) {
  assert.deepEqual(compact.cards.map(c => compact.searchTier(c, query)),
    gallery.cards.map(c => gallery.searchTier(c, query)), query)
}
console.log('Verified compact search scores and matching against the full catalogue.')

const sitemap = read('dist/sitemap.xml')
const paths = [...sitemap.matchAll(/<loc>https:\/\/fictionalrookiecards.com(\/directory\/[^<]*)<\/loc>/g)].map(m=>m[1])
assert.ok(paths.length && shell.length)
const directoryIds = []
for (const path of paths) {
  const html = read('dist'+path+'index.html')
  assert.ok(html.includes('rel="canonical" href="https://fictionalrookiecards.com'+path+'"'))
  for (const page of paths) assert.ok(page===path || html.includes('href="'+page+'"'))
  directoryIds.push(...[...html.matchAll(/href="\/cards\/([^/]+)\/"/g)].map(m=>m[1]))
}
assert.deepEqual(directoryIds.sort(),cards.map(c=>c.id).sort())
const home = read('dist/index.html')
assert.ok(home.includes('href="/directory/"'))
assert.ok(!home.includes('fonts.googleapis.com'))
assert.ok(gzipSync(home).length < 35000, 'Homepage exceeds 35 KB compressed')
for (const { src } of JSON.parse(read('dist/manifest.webmanifest')).icons) {
  assert.ok(readFileSync(join(root,'dist',src)).length)
}
const mobile = JSON.parse(read('node_modules/.tmp/mobile.json'))
for (const {name} of Object.values(mobile)) {
  const bytes = readFileSync(join(root,'dist/mobile',name))
  assert.equal(createHash('sha256').update(bytes).digest('hex').slice(0,16)+'.webp',name)
}
console.log('Directory verified', directoryIds.length, 'links on',paths.length,'pages. Homepage gzip bytes',gzipSync(home).length)

budget('Search worker', assets.filter(name=>name.startsWith('suggestion.worker-')), 35000)
for (const file of Object.values(JSON.parse(read('node_modules/.tmp/featured.json')))) {
  const bytes = readFileSync(join(root,'dist',file))
  assert.equal('/mobile/'+createHash('sha256').update(bytes).digest('hex').slice(0,16)+'.webp',file)
}
