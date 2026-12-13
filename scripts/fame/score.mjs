// Turns scripts/fame/raw.json (from build.mjs) into one iconic score per
// card, apps/web/src/data/fame.json, which the "Most iconic" sort and the
// search tie-break read.
//
// The question it answers is the reader's: would most people recognise this
// character? In order of weight:
//   1. Reach: how many Wikipedia languages have an article on the character.
//      The steadiest sign of a household name.
//   2. Interest: average yearly reads of the English article over three years
//      (three, so one film's hype does not decide it).
//   3. The franchise, at about a quarter weight, so a minor Marvel character
//      does not outrank a famous one from a smaller franchise.
// A character with no article of their own is treated as minor: their score
// comes from the franchise alone and sits below most characters who have one.
// Small extras: the site's own list of the most famous characters, the
// original 151 Pokémon, and PSA population as a last tie-break.
//
//   node scripts/fame/score.mjs [--show]
import fs from 'node:fs'

const ROOT = new URL('../../', import.meta.url).pathname
const raw = JSON.parse(fs.readFileSync(ROOT + 'scripts/fame/raw.json', 'utf8'))
const cards = JSON.parse(fs.readFileSync(ROOT + 'apps/web/src/data/cards.json', 'utf8'))
const fr = raw._franchise ?? {}

const UNI = Object.fromEntries(
  [...fs.readFileSync(ROOT + 'apps/web/src/lib/universes.ts', 'utf8').matchAll(/^\s*'([^']+)': '([^']+)',/gm)].map((m) => [m[1], m[2]]),
)
/* Ash, Misty and Team Rocket's shelf belongs to Pokémon. */
const universe = (f) => (f === 'Pokémon Characters' ? 'Pokémon' : (UNI[f] ?? f))
const fame = (v) => (v && v.title ? 0.55 * Math.log10(v.views / 3 + 1) + 1.6 * Math.log10(v.langs + 1) : 0)

/* Pokémon: most have no English article, so reach comes from how many
   Wikipedia editions cover the species (Wikidata sitelinks, by National
   Pokédex number, from scripts/fame/pokemon-links.json). Without an English
   article, reads are estimated from that reach. */
const pkLinks = JSON.parse(fs.readFileSync(ROOT + 'scripts/fame/pokemon-links.json', 'utf8'))
const POKEDEX = JSON.parse(fs.readFileSync(ROOT + 'apps/web/src/data/pokedex.json', 'utf8'))
const dexByName = new Map(POKEDEX.map((d) => [d.name, d.no]))
const dexNo = (c) => (c.franchise === 'Pokémon' ? dexByName.get(c.character) : undefined)
/* And how often each is looked up by name on English Wikipedia
   (scripts/fame/pokemon-views.json), which tracks what readers care about
   now rather than how long a species has existed: it lifts Greninja and
   Garchomp above Kakuna, whom the language count alone favoured. */
const pkViews = JSON.parse(fs.readFileSync(ROOT + 'scripts/fame/pokemon-views.json', 'utf8'))
function pokemonFame(no, v) {
  const links = Math.max(pkLinks[no] ?? 0, v?.langs ?? 0)
  const reads = Math.max(v?.title ? v.views : 0, pkViews[no] ?? 0) / 3
  return 1.1 * Math.log10(links + 1) + 0.75 * Math.log10(reads + 1)
}

const pop = (card) => card.psaPop?.total ?? 0

/* A franchise's fame: its own article or its universe's, whichever is
   better known (Spider-Man's franchise is Marvel's). */
const uniFame = {}
for (const c of cards) {
  const u = universe(c.franchise)
  uniFame[u] = Math.max(uniFame[u] ?? 0, fame(fr[c.franchise]), fame(fr[u]))
}
const franchiseFame = (c) => Math.max(fame(fr[c.franchise]), uniFame[universe(c.franchise)] ?? 0)

const out = {}
const rows = []
for (const c of cards) {
  const f = franchiseFame(c)
  /* A film named after the character is the film's fame, not theirs
     (Hoopa, Diancie and Genesect each matched their movie). */
  const v0 = raw[c.id]
  const none = { title: null, langs: 0, views: 0 }
  const no = dexNo(c)
  /* And a Pokémon only owns an article with its own name in the title
     (Mime Jr. had borrowed Mr. Mime's). */
  const flat = (t) => t.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '')
  const v = !v0?.title ? v0
    : /\b(movie|film)\b/i.test(v0.title) ? none
    : no && !flat(v0.title).includes(flat(c.character)) ? none
    : v0
  let ch = fame(v)
  if (no) ch = Math.max(ch, pokemonFame(no, v))
  else if (!v?.title) ch = Math.min(3.2, 0.42 * f)
  let s = ch + 0.25 * f
  if (c.mediaRank != null) s += 1.2 - (c.mediaRank - 1) * 0.02
  if (no && no <= 151) s += 0.2
  s += 0.04 * Math.log10(pop(c) + 1)
  out[c.id] = Math.round(s * 100) / 100
  rows.push([out[c.id], c, v])
}
/* The Pokédex's placeholders, for species with no card on the site yet. */
const pkFr = uniFame['Pokémon'] ?? 0
for (const d of POKEDEX) {
  const id = `pokedex-${String(d.no).padStart(4, '0')}`
  if (id in out) continue
  out[id] = Math.round((pokemonFame(d.no) + 0.25 * pkFr + (d.no <= 151 ? 0.2 : 0)) * 100) / 100
}
const universes = Object.fromEntries(Object.entries(uniFame).map(([k, v]) => [k, Math.round(v * 100) / 100]))
/* Each franchise's own article, for the Trading Card Games list, where the
   entry stands for the game: Magic is ranked as Magic, not as Black Lotus. */
/* A card game drawn from a bigger world (One Piece, Lorcana's Disney) is
   half its own fame and half that world's: their own pages are new and
   small, but nobody has to be told what One Piece is. */
const franchises = Object.fromEntries(
  Object.entries(fr).map(([k, v]) => {
    const u = universe(k)
    const own = fame(v)
    const blended = u !== k && uniFame[u] ? 0.5 * own + 0.5 * uniFame[u] : own
    return [k, Math.round(blended * 100) / 100]
  }),
)
fs.writeFileSync(ROOT + 'apps/web/src/data/fame.json', JSON.stringify({ cards: out, universes, franchises }))

if (process.argv.includes('--show')) {
  const lists = {
    rookies: (c) => c.categories?.includes('rookies'),
    pokemon: (c) => c.categories?.includes('pokemon'),
  }
  const t = rows.filter(([, c]) => c.categories?.includes('tcg')).sort((a, b) => (franchises[b[1].franchise] ?? 0) - (franchises[a[1].franchise] ?? 0))
  console.log('\n== tcg (by game)'); t.forEach(([, c], i) => console.log(String(i + 1).padStart(3), (franchises[c.franchise] ?? 0).toFixed(2), c.franchise, '->', fr[c.franchise]?.title))
  const n = Number(process.argv[process.argv.indexOf('--show') + 1]) || 50
  for (const [name, test] of Object.entries(lists)) {
    const r = rows.filter(([, c]) => test(c)).sort((a, b) => b[0] - a[0])
    const line = ([s, c, v]) => `${s.toFixed(2)}  ${c.character} | ${c.franchise} -> ${v?.title ?? '(none)'} ${v?.langs ?? ''}`
    console.log(`\n== ${name} top ${n}`)
    r.slice(0, n).forEach((x, i) => console.log(String(i + 1).padStart(3), line(x)))
    console.log(`\n== ${name} bottom ${n}`)
    r.slice(-n).forEach((x, i) => console.log(String(r.length - n + i + 1).padStart(4), line(x)))
  }
  const u = Object.entries(universes).sort((a, b) => b[1] - a[1])
  console.log('\n== universes top ' + n); u.slice(0, n).forEach(([k, v], i) => console.log(String(i + 1).padStart(3), v.toFixed(2), k))
  console.log('\n== universes bottom ' + n); u.slice(-n).forEach(([k, v], i) => console.log(String(u.length - n + i + 1).padStart(4), v.toFixed(2), k))
}
