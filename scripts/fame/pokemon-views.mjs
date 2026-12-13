// How often each Pokémon is looked up by name on English Wikipedia: three
// years of pageviews of the page titled with its name, which for most species
// is a redirect to a list. Counts what readers type, so it tracks interest
// rather than age. Writes scripts/fame/pokemon-views.json { dexNo: views }.
//
//   node scripts/fame/pokemon-views.mjs
import fs from 'node:fs'

const ROOT = new URL('../../', import.meta.url).pathname
const OUT = ROOT + 'scripts/fame/pokemon-views.json'
const UA = 'FRC-site-builder/1.0 (https://fictionalrookiecards.com)'
const POKEDEX = JSON.parse(fs.readFileSync(ROOT + 'apps/web/src/data/pokedex.json', 'utf8'))
const out = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function views(title) {
  const t = encodeURIComponent(title.replace(/ /g, '_'))
  const url = `https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/${t}/monthly/2023120100/2026113000`
  for (let i = 0; i < 8; i++) {
    const r = await fetch(url, { headers: { 'User-Agent': UA, 'Api-User-Agent': UA } })
    if (r.status === 404) return 0
    if (r.ok) return (await r.json()).items.reduce((n, x) => n + x.views, 0)
    await sleep((Number(r.headers.get('retry-after')) || 5 * (i + 1)) * 1000)
  }
  throw new Error('gave up on ' + title)
}

const todo = POKEDEX.filter((d) => !(d.no in out))
async function worker() {
  while (todo.length) {
    const d = todo.shift()
    // The bare name, and "(Pokémon)" where the bare name means something else.
    const v = Math.max(await views(d.name), await views(`${d.name} (Pokémon)`))
    out[d.no] = v
    await sleep(100)
  }
}
await Promise.all(Array.from({ length: 4 }, worker))
fs.writeFileSync(OUT, JSON.stringify(out))
console.log('wrote', Object.keys(out).length)
