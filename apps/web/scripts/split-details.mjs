// Development uses individual files. Production writes versioned bundles
// before Vite runs so HTML preloads and the client request the same URL.
import { createHash } from 'node:crypto'
import { runnerImport } from 'vite'
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { faceSheets } from './face-sheets.mjs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const details = JSON.parse(readFileSync(join(root, 'src/data/card-details.json'), 'utf8'))
const hooks = JSON.parse(readFileSync(join(root, 'src/data/hooks.json'), 'utf8'))
const out = join(root, 'public/card-data')

const cards = JSON.parse(readFileSync(join(root, 'src/data/cards.json'), 'utf8'))
const dev = process.argv.includes('--dev')

const all = Object.values(details)
const stats = {
  thin: all.filter((d) => /too (few|thin)/i.test(d.estimatedValue ?? '')).length,
  certs: all.filter((d) => d.exampleCert).length,
  certNumbers: all.filter((d) => d.exampleCert?.cert).length,
}
writeFileSync(join(root, 'src/data/detail-stats.json'), JSON.stringify(stats, null, 2) + '\n')
console.log(`card-data: ${all.length} records; stats ${JSON.stringify(stats)}`)

// The header and footer show the collection's size and the past week's
// additions. Written here, small, so those two numbers do not make every
// page import the whole of cards.json.
{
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

const hashes = []
if (dev) {
  rmSync(out, { recursive: true, force: true })
  mkdirSync(out, { recursive: true })
} else {
  // Keep production output separate from the live development server.
  mkdirSync(join(root, 'node_modules/.tmp/card-data'), { recursive: true })
}
const buckets = new Map()
const load = async name => (await runnerImport(join(root, 'src/lib', name + '.ts'))).module
const { cardPagePayload } = dev ? {} : await load('cardContext')
const { cardBundle } = await load('cardBundle')
for (const { id } of cards) {
  if (!/^[a-z0-9-]+$/.test(id) || !details[id]) throw new Error('Invalid or missing card: ' + id)
  const entry = hooks[id] ? { ...details[id], hook: hooks[id] } : details[id]
  if (dev) {
    writeFileSync(join(out, id + '.json'), JSON.stringify(entry))
    continue
  }
  const n = cardBundle(id)
  if (!buckets.has(n)) buckets.set(n, {})
  buckets.get(n)[id] = { ...entry, ...cardPagePayload(id) }
}
for (const [n, entries] of buckets) {
  const json = JSON.stringify(entries)
  hashes[n] = createHash('sha256').update(json).digest('hex').slice(0, 16)
  writeFileSync(join(root, 'node_modules/.tmp/card-data', n + '.json'), json)
}
writeFileSync(join(root, 'src/data/bundle-hashes.json'), JSON.stringify(hashes) + '\n')

// Reuse production scoring and keep private detail fields out of suggestions.
const { iconicScore } = await load('cards')
const rows = cards.map(c => [c.id, c.character, c.franchise, c.year, c.setInfo, c.image,
  c.categories, !!c.estimatedYear, iconicScore(c)])
mkdirSync(join(root, 'node_modules/.tmp'), { recursive: true })
writeFileSync(join(root, 'node_modules/.tmp/suggestions.json'), JSON.stringify(rows))

const questions = cards.filter(c => c.note && c.noteKind !== 'info').map(c => [c.id, c.note])
writeFileSync(join(root, 'node_modules/.tmp/questions.json'), JSON.stringify(Object.fromEntries(questions)))

const { franchisePages } = await load('franchises')
const index = franchisePages.map(({ slug, name, cards }) => ({ slug, name, count: cards.length, pack: cards.length > 24 ? slug : "group-" + cardBundle(slug) % 16 }))
  .sort((a, b) => a.name.localeCompare(b.name, 'en'))
writeFileSync(join(root, 'node_modules/.tmp/franchise-index.json'), JSON.stringify(index))
