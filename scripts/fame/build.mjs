// How famous each character is, read from a year of English Wikipedia
// pageviews for the character's own article. Feeds the "Most iconic" sort.
//
//   node scripts/fame/build.mjs            fetch what is missing
//   node scripts/fame/build.mjs --refresh  fetch everything again
//
// Writes apps/web/src/data/fame.json: { cardId: { title, views } }. A card
// whose character has no article of their own (a redirect to a list, or a
// search that only finds the franchise) gets views 0 and title null.
// Hand fixes go in scripts/fame/titles.tsv as `cardId<TAB>Article title`
// (or `-` for "no article").
import fs from 'node:fs'

const ROOT = new URL('../../', import.meta.url).pathname
const OUT = ROOT + 'scripts/fame/raw.json'
const UA = 'FRC-site-builder/1.0 (https://fictionalrookiecards.com)'
const cards = JSON.parse(fs.readFileSync(ROOT + 'apps/web/src/data/cards.json', 'utf8'))
const heads = JSON.parse(fs.readFileSync(ROOT + 'scripts/images/head-sources.json', 'utf8'))
const fixes = new Map(
  fs.existsSync(ROOT + 'scripts/fame/titles.tsv')
    ? fs.readFileSync(ROOT + 'scripts/fame/titles.tsv', 'utf8').split('\n').filter((l) => l && !l.startsWith('#')).map((l) => l.split('\t'))
    : [],
)
const refresh = process.argv.includes('--refresh')
const prev = fs.existsSync(OUT) && !refresh ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
/* Polite: one request at a time per worker, a short gap between them, and a
   429 is waited out (never recorded as "no article"). */
let gate = Promise.resolve()
async function get(url) {
  for (let i = 0; i < 12; i++) {
    gate = gate.then(() => sleep(120))
    await gate
    const r = await fetch(url, { headers: { 'User-Agent': UA, 'Api-User-Agent': UA } })
    if (r.status === 404) return null
    if (r.ok) return r.json()
    const wait = Number(r.headers.get('retry-after')) || 10 * (i + 1)
    await sleep(wait * 1000)
  }
  throw new Error('gave up on ' + url)
}
const api = (params) =>
  get('https://en.wikipedia.org/w/api.php?' + new URLSearchParams({ format: 'json', formatversion: '2', origin: '*', ...params }))

const norm = (s) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const isList = (t) => /^(list of|lists of)\b/i.test(t) || /\(disambiguation\)$/.test(t)

/** Follow redirects; null when the page is missing, a list, a
    disambiguation page, or (when `want` is set) a page whose short
    description does not match it. Returns { title, langs }. */
async function resolve(title, want) {
  const j = await api({
    action: 'query', titles: title, redirects: '1',
    prop: 'pageprops|description|langlinks', ppprop: 'disambiguation', lllimit: 'max',
  })
  const p = j?.query?.pages?.[0]
  if (!p || p.missing || p.invalid) return null
  if (p.pageprops && 'disambiguation' in p.pageprops) return null
  if (isList(p.title)) return null
  // A redirect into a section of a bigger page (a list, the franchise) is not
  // an article of the character's own.
  const r = j.query.redirects?.[0]
  if (r?.tofragment) return null
  if (want && !want.test(p.description ?? '')) return null
  return { title: p.title, langs: (p.langlinks ?? []).length, description: p.description ?? '' }
}

/* What a character's page calls itself in its one-line description. */
const CHARACTER = /character|fictional|superhero|supervillain|villain|hero|mascot|protagonist|antagonist|creature|monster|kaiju|pok[eé]mon|species|robot|android|cyborg|alien|mouse|duck|dog|cat|bear|rabbit|princess|doll|toy|puppet|muppet|mecha|dragon|card|wizard|knight|spy|detective|mutant|team|ninja|droid|starship/i

function nameOk(title, character) {
  const t = norm(title)
  const words = norm(character).split(' ').filter((w) => w.length > 2 && !['the', 'and', 'mr', 'mrs', 'dr'].includes(w))
  if (!words.length) return t.includes(norm(character))
  return words.some((w) => t.includes(w))
}

async function findTitle(card) {
  if (fixes.has(card.id)) {
    const f = fixes.get(card.id)
    return f === '-' ? null : resolve(f)
  }
  const h = heads[card.id]
  if (h?.source === 'wikipedia' && h.article) {
    const t = await resolve(h.article)
    if (t && nameOk(t.title, card.character)) return t
  }
  const ch = card.character.replace(/\s*\((?:black suit|[^)]*version|[^)]*costume)\)\s*$/i, '')
  const fr = card.franchise
  const pk = card.franchise === 'Pokémon' || card.dex
  const tries = pk ? [`${ch} (Pokémon)`, ch] : [ch, `${ch} (character)`, `${ch} (${fr})`, `${ch} (${fr} character)`]
  for (const t of tries) {
    const r = await resolve(t, CHARACTER)
    if (r && nameOk(r.title, ch) && norm(r.title) !== norm(fr)) return r
  }
  const s = await api({ action: 'query', list: 'search', srsearch: `${ch} ${fr} character`, srlimit: '3', srnamespace: '0' })
  for (const hit of s?.query?.search ?? []) {
    if (isList(hit.title) || norm(hit.title) === norm(fr) || !nameOk(hit.title, ch)) continue
    const r = await resolve(hit.title, CHARACTER)
    if (r && norm(r.title) !== norm(fr)) return r
  }
  return null
}

async function views(title) {
  const t = encodeURIComponent(title.replace(/ /g, '_'))
  const j = await get(
    `https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/${t}/monthly/2023120100/2026113000`,
  )
  return (j?.items ?? []).reduce((n, i) => n + i.views, 0)
}

const out = { ...prev }
const todo = cards.filter((c) => !(c.id in out) || fixes.has(c.id))
delete out._franchise
console.log(`${todo.length} to fetch`)
let done = 0
async function worker() {
  while (todo.length) {
    const c = todo.shift()
    try {
      const t = await findTitle(c)
      out[c.id] = t ? { title: t.title, langs: t.langs, views: await views(t.title) } : { title: null, langs: 0, views: 0 }
    } catch (e) {
      console.error(c.id, e.message)
    }
    if (++done % 100 === 0) {
      console.log(done)
      fs.writeFileSync(OUT, JSON.stringify(out, null, 0))
    }
  }
}
await Promise.all(Array.from({ length: 4 }, worker))
// The franchise's own article, for the second, smaller weight.
const fr = process.argv.includes('--franchises') ? {} : { ...(prev._franchise ?? {}) }
// Universes too (Marvel, DC, Disney), read from the grouping in universes.ts.
const UNI = [...fs.readFileSync(ROOT + 'apps/web/src/lib/universes.ts', 'utf8').matchAll(/^\s*'([^']+)': '([^']+)',/gm)].map((m) => m[2])
/* Names that mean something else on their own (Wednesday the day, Cars
   the vehicle), and ones whose plain title is a disambiguation page. */
const FR_TITLE = {
  Marvel: 'Marvel Comics', DC: 'DC Comics', Disney: 'The Walt Disney Company',
  Cars: 'Cars (franchise)', Wednesday: 'Wednesday (TV series)', Horizon: 'Horizon (video game series)',
  Halloween: 'Halloween (franchise)', Avengers: 'Avengers (comics)', 'Demon Slayer': 'Demon Slayer: Kimetsu no Yaiba',
  'Flesh and Blood': 'Flesh and Blood (card game)', 'Gundam Card Game': 'Gundam', ALF: 'ALF (TV series)',
  Spawn: 'Spawn (character)', Lost: 'Lost (TV series)', Dexter: 'Dexter (TV series)', Persona: 'Persona (franchise)',
  Portal: 'Portal (series)', Contra: 'Contra (series)', 'EarthBound / Mother': 'Mother (video game series)',
  'Pokémon Characters': 'Pokémon (TV series)', 'Peter Pan': 'Peter Pan (character)', Overwatch: 'Overwatch 2',
}
/* Where FR_TITLE names the page, only that page counts. */
const names = [...new Set([...cards.map((c) => c.franchise), ...UNI])].filter((n) => !(n in fr) || (FR_TITLE[n] && fr[n]?.title !== (fr[n]?.want ?? null) && process.argv.includes('--fix')))
async function fworker() {
  while (names.length) {
    const n = names.shift()
    /* Every candidate article, keeping the best known: "The Simpsons
       (franchise)" is a small page, "The Simpsons" is the show. */
    let best = { title: null, langs: 0, views: 0 }
    const seen = new Set()
    for (const cand of FR_TITLE[n] ? [FR_TITLE[n]] : [n, `${n} (franchise)`, `${n} (media franchise)`]) {
      const t = await resolve(cand)
      if (!t || seen.has(t.title)) continue
      seen.add(t.title)
      const v = { title: t.title, langs: t.langs, views: await views(t.title) }
      const f = (x) => 0.55 * Math.log10(x.views / 3 + 1) + 1.6 * Math.log10(x.langs + 1)
      if (f(v) > f(best)) best = v
    }
    fr[n] = best
  }
}
await Promise.all(Array.from({ length: 3 }, fworker))
out._franchise = fr
// Drop cards that have left the site.
const ids = new Set(cards.map((c) => c.id))
for (const k of Object.keys(out)) if (k !== '_franchise' && !ids.has(k)) delete out[k]
fs.writeFileSync(OUT, JSON.stringify(out, null, 0))
console.log('wrote', Object.keys(out).length, 'with an article:', cards.filter((c) => out[c.id]?.title).length)
