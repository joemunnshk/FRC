// Splits card-details.json into one small file per card.
//
// The card page used to import the whole of card-details.json: every
// description, fun fact and source list in the collection, about 150KB
// compressed, to draw one card. On a phone that was most of the page's
// download. Each page now fetches public/card-data/<id>.json, a few KB.
//
// The method page only needs three counts from the details, so they are
// written to src/data/detail-stats.json rather than shipping the file to it.
//
// Both outputs are generated, not edited: card-details.json stays the one
// place the prose lives. Runs before every dev and build (see package.json).
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { faceSheets } from './face-sheets.mjs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const details = JSON.parse(readFileSync(join(root, 'src/data/card-details.json'), 'utf8'))
const hooks = JSON.parse(readFileSync(join(root, 'src/data/hooks.json'), 'utf8'))
const out = join(root, 'public/card-data')

rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })
for (const [id, d] of Object.entries(details)) {
  if (!/^[a-z0-9-]+$/.test(id)) throw new Error(`Unsafe card id for a file name: ${id}`)
  writeFileSync(join(out, `${id}.json`), JSON.stringify(hooks[id] ? { ...d, hook: hooks[id] } : d))
}

const all = Object.values(details)
const stats = {
  thin: all.filter((d) => /too (few|thin)/i.test(d.estimatedValue ?? '')).length,
  certs: all.filter((d) => d.exampleCert).length,
  certNumbers: all.filter((d) => d.exampleCert?.cert).length,
}
writeFileSync(join(root, 'src/data/detail-stats.json'), JSON.stringify(stats, null, 2) + '\n')
console.log(`card-data: ${all.length} files; stats ${JSON.stringify(stats)}`)

// The header and footer show the collection's size and the past week's
// additions. Written here, small, so those two numbers do not make every
// page import the whole of cards.json.
{
  const cards = JSON.parse(readFileSync(join(root, 'src/data/cards.json'), 'utf8'))
  const added = JSON.parse(readFileSync(join(root, 'src/data/added.json'), 'utf8'))
  const shown = cards
    // The same cards the New page lists: characters with a photograph.
    .filter((c) => !c.virtual && c.image && (c.categories || []).some((k) => k === 'rookies' || k === 'pokemon'))
    .map((c) => added[c.id])
    .filter(Boolean)
  const latest = shown.reduce((a, b) => (b > a ? b : a), '')
  // New counts the last seven days, up to the day of the build (Joe, 13 Dec).
  const since = new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10)
  const site = { total: cards.length, latest, since, latestCount: shown.filter((d) => d >= since).length }
  writeFileSync(join(root, 'src/data/site-stats.json'), JSON.stringify(site) + '\n')
}

// The production renderer writes the sheets from these same source images.
const ids = JSON.parse(readFileSync(join(root, 'src/data/heads.json'), 'utf8'))
const sources = faceSheets(join(root, 'public/cards/heads'), ids)
writeFileSync(join(root, 'src/data/head-shares.json'), JSON.stringify(sources) + '\n')

const numbers = JSON.parse(readFileSync(join(root, 'src/data/pokedex.json'), 'utf8')).map(d => d.no)
const artwork = faceSheets(join(root, 'public/cards/pokemon'), numbers, undefined, { width: 240 })
const byNumber = Object.fromEntries(numbers.map((no, i) => [no, artwork[i]]))
writeFileSync(join(root, 'src/data/pokemon-shares.json'), JSON.stringify(byNumber) + '\n')
