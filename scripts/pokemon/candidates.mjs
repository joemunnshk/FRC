// Step 1 of POKEMON-PROCESS.md: the earliest Japanese card for every Pokémon.
//
// Reads a local clone of github.com/tcgdex/cards-database (MIT) at
// .audit/pokemon/cards-database and writes .audit/pokemon/candidates.json.
// No network, no AI: plain parsing of TCGdex's card files.
//
//   git clone --depth 1 https://github.com/tcgdex/cards-database .audit/pokemon/cards-database
//   node scripts/pokemon/candidates.mjs
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

const ROOT = new URL('../../', import.meta.url).pathname
const DB = join(ROOT, '.audit/pokemon/cards-database/data-asia')
const OUT = join(ROOT, '.audit/pokemon/candidates.json')

const walk = (d) =>
  readdirSync(d).flatMap((f) => {
    const p = join(d, f)
    return statSync(p).isDirectory() ? walk(p) : p.endsWith('.ts') ? [p] : []
  })

const files = walk(DB)
const str = (src, key) => src.match(new RegExp(`\\b${key}:\\s*['"]([^'"]+)['"]`))?.[1]

// Sets: data-asia/<serie>/<set>.ts
const sets = {}
for (const f of files) {
  const parts = relative(DB, f).split(sep)
  if (parts.length !== 2) continue
  const src = readFileSync(f, 'utf8')
  const id = str(src, 'id') ?? parts[1].replace(/\.ts$/, '')
  const ja = src.match(/name:\s*\{[^}]*\bja:\s*['"]([^'"]+)['"]/)?.[1]
  sets[`${parts[0]}/${parts[1].replace(/\.ts$/, '')}`] = {
    id,
    serie: parts[0],
    folder: parts[1].replace(/\.ts$/, ''),
    nameJa: ja ?? null,
    releaseDate: str(src, 'releaseDate') ?? null,
    official: Number(src.match(/official:\s*(\d+)/)?.[1] ?? 0) || null,
  }
}

// Cards: data-asia/<serie>/<set>/<localId>.ts
const byDex = {}
let cardsRead = 0
for (const f of files) {
  const parts = relative(DB, f).split(sep)
  if (parts.length !== 3) continue
  const src = readFileSync(f, 'utf8')
  const dex = src.match(/dexId:\s*\[([^\]]*)\]/)?.[1]
  if (!dex) continue
  const nameJa = src.match(/name:\s*\{[^}]*\bja:\s*['"]([^'"]+)['"]/)?.[1]
  if (!nameJa) continue // not a Japanese printing
  const set = sets[`${parts[0]}/${parts[1]}`]
  if (!set?.releaseDate) continue
  cardsRead++
  const localId = parts[2].replace(/\.ts$/, '')
  const card = {
    set: set.id,
    setName: set.nameJa,
    serie: set.serie,
    setFolder: set.folder,
    localId,
    name: nameJa,
    date: set.releaseDate,
    rarity: str(src, 'rarity') ?? null,
    illustrator: str(src, 'illustrator') ?? null,
    dexIds: dex.split(',').map((x) => Number(x.trim())).filter(Boolean),
    image: `https://assets.tcgdex.net/ja/${set.serie}/${set.folder}/${localId}/high.webp`,
  }
  for (const d of card.dexIds) (byDex[d] ??= []).push(card)
}

const num = (s) => {
  const m = String(s).match(/\d+/)
  return m ? Number(m[0]) : 1e9
}
const rows = []
for (let d = 1; d <= 1025; d++) {
  const list = (byDex[d] ?? []).sort(
    (a, b) => a.date.localeCompare(b.date) || num(a.localId) - num(b.localId),
  )
  if (!list.length) {
    rows.push({ dex: d, confidence: 'missing' })
    continue
  }
  const first = list[0]
  const sameDay = list.filter((c) => c.date === first.date && c.set === first.set)
  const otherSetSameDay = list.filter((c) => c.date === first.date && c.set !== first.set)
  // Shared cards (two Pokémon on one card) are flagged: the rule wants the
  // Pokémon in the artwork, which a shared card satisfies, but it is noted.
  const shared = first.dexIds.length > 1
  let confidence = 'high'
  if (otherSetSameDay.length) confidence = 'check-tie'
  if (/promo|プロモ|P$|-P/i.test(first.set + (first.setName ?? ''))) confidence = 'check-promo'
  rows.push({
    dex: d,
    confidence,
    shared,
    first,
    sameSetOthers: sameDay.slice(1, 4).map((c) => `${c.set} ${c.localId}`),
    sameDayOtherSets: otherSetSameDay.slice(0, 4).map((c) => `${c.set} ${c.localId}`),
    next: list.slice(1, 4).map((c) => `${c.date} ${c.set} ${c.localId}`),
    total: list.length,
  })
}

writeFileSync(OUT, JSON.stringify(rows, null, 1))
const tally = rows.reduce((t, r) => ((t[r.confidence] = (t[r.confidence] ?? 0) + 1), t), {})
console.log(`sets ${Object.keys(sets).length}, Japanese Pokémon cards ${cardsRead}`)
console.log('confidence', tally)
