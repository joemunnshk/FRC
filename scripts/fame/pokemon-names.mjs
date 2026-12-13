// Fixes pokemon-views.json for species whose plain name is also something
// else (Golem the folklore creature, Volbeat the band, Persian the people):
// the plain name's page only counts when it leads to Pokémon. Otherwise the
// views are re-read from "<Name> (Pokémon)" alone.
//
//   node scripts/fame/pokemon-names.mjs
import fs from 'node:fs'

const ROOT = new URL('../../', import.meta.url).pathname
const FILE = ROOT + 'scripts/fame/pokemon-views.json'
const UA = 'FRC-site-builder/1.0 (https://fictionalrookiecards.com)'
const POKEDEX = JSON.parse(fs.readFileSync(ROOT + 'apps/web/src/data/pokedex.json', 'utf8'))
const views = JSON.parse(fs.readFileSync(FILE, 'utf8'))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function get(url) {
  for (let i = 0; i < 8; i++) {
    const r = await fetch(url, { headers: { 'User-Agent': UA, 'Api-User-Agent': UA } })
    if (r.status === 404) return null
    if (r.ok) return r.json()
    await sleep((Number(r.headers.get('retry-after')) || 5 * (i + 1)) * 1000)
  }
  throw new Error('gave up on ' + url)
}

const about = /pok[eé]mon/i
const foreign = []
for (let i = 0; i < POKEDEX.length; i += 50) {
  const batch = POKEDEX.slice(i, i + 50)
  const j = await get(
    'https://en.wikipedia.org/w/api.php?' +
      new URLSearchParams({
        action: 'query', format: 'json', formatversion: '2', redirects: '1', prop: 'description',
        titles: batch.map((d) => d.name).join('|'),
      }),
  )
  const norm = new Map((j.query.normalized ?? []).map((n) => [n.from, n.to]))
  const redir = new Map((j.query.redirects ?? []).map((r) => [r.from, r.to]))
  const pages = new Map(j.query.pages.map((p) => [p.title, p]))
  for (const d of batch) {
    const t0 = norm.get(d.name) ?? d.name
    const t = redir.get(t0) ?? t0
    const p = pages.get(t)
    const ok = p && !p.missing && (about.test(t) || about.test(p.description ?? ''))
    if (!ok) foreign.push(d)
  }
  await sleep(300)
}
console.log(foreign.length, 'plain names that are not about Pokémon:', foreign.map((d) => d.name).join(', '))

for (const d of foreign) {
  const t = encodeURIComponent(`${d.name} (Pokémon)`.replace(/ /g, '_'))
  const j = await get(
    `https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/${t}/monthly/2023120100/2026113000`,
  )
  views[d.no] = (j?.items ?? []).reduce((n, x) => n + x.views, 0)
  await sleep(120)
}
fs.writeFileSync(FILE, JSON.stringify(views))
console.log('fixed', foreign.length)
