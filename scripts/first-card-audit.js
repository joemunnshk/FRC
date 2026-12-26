// Does each "first" actually sit on the first card of its set?
//
// The Universe Firsts tab picks the earliest card of each universe, breaking
// ties within a year on the lowest printed number. That is only as good as
// what the collection holds: if the set's own #1 is not in the data, the tab
// shows whichever card is, and quietly claims it was first.
//
// This finds those. A card above #1 is not automatically wrong — Mickey's
// 1931 Wills card is #24 of a general film-star set, and the PlayStation
// cards are multi-game sets where #1 belongs to another franchise entirely.
// It is wrong when the set is dedicated to that universe, because then #1 is
// by definition the earlier card.
//
// Run: node scripts/first-card-audit.js
const fs = require('fs')
const details = require(__dirname + '/../apps/web/src/data/card-details.json')
const cards = require(__dirname + '/../apps/web/src/data/cards.json')
  .map((c) => ({ ...c, ...details[c.id] }))
const src = fs.readFileSync(__dirname + '/../apps/web/src/lib/universes.ts', 'utf8')
const map = {}
for (const line of src.split('UNIVERSE_LEAD')[0].split('\n')) {
  const g = line.match(/^\s*'([^']+)':\s*'([^']+)',/)
  if (g) map[g[1]] = g[2]
}
const U = (f) => map[f.trim()] || f.trim()
const num = (s) => {
  // Same parser as lib/cards.ts: a number after "Comic" is a magazine issue,
  // and card numbers come lettered as often as not (#OP01-001, #G4-01).
  const t = s.replace(/\bComic\s*#\s*\d+/gi, '')
  const a =
    t.match(/#\s*[A-Z0-9]+\/[A-Z]{1,3}\d+-0*(\d{1,3})(?=[A-Z]?\b)/) ||
    t.match(/#\s*[A-Z]{1,4}\d*[-\s]0*(\d{1,3})\b/) ||
    t.match(/#\s*[A-Z]{1,4}0*(\d{1,3})\b/) ||
    t.match(/\b[A-Z]{2,4}\d{1,2}-0*(\d{1,3})\b/) ||
    t.match(/#\s*0*(\d{1,3})(?=[A-Za-z]\d)/) ||
    t.match(/#\s*0*(\d{1,3})\b/) ||
    t.match(/\bNo\.?\s*0*(\d{1,3})\b/i) ||
    t.match(/\b0*(\d{1,3})\/\d{2,4}\b/) ||
    t.match(/\b[A-Z]{3}(\d{2,3})\b/) ||
    t.match(/\bcard\s+\S{1,6}-0*(\d{1,3})\b/i)
  return a ? Number(a[1]) : null
}
const setKey = (s) => s.split(/[#—\-–(]/)[0].trim().toLowerCase()

// the computed universe first, same rule as lib/cards.ts
// release month: `released`, else a month named in the set line (lib/cards.ts releaseKey)
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December']
const rel = (c) => {
  if (c.released) return c.released
  const m = c.setInfo.match(new RegExp(`\\b(${MONTHS.join('|')})\\b,?\\s+(\\d{4})\\b`))
  return m && +m[2] === c.year ? `${m[2]}-${String(MONTHS.indexOf(m[1]) + 1).padStart(2, '0')}` : null
}
// stand-ins are never firsts (lib/cards.ts isStandIn)
const standIn = (c) => ['pokemon-tcg', 'cards-only', 'ordinary-only', 'starring-only', 'related-only'].some((k) => c.categories.includes(k))
const best = new Map()
const undecided = []
const LEAD = {}
for (const m of src.split('UNIVERSE_LEAD')[1].matchAll(/^\s*'((?:[^'\\]|\\.)+)': '((?:[^'\\]|\\.)+)',/gm)) LEAD[m[1].replace(/\\'/g, "'")] = m[2].replace(/\\'/g, "'")
const tieKey = (c) => c.setInfo.split(/[#(—–'‘’"“”]/)[0].split(/[,;]/)[0].replace(/^\s*(?:c\.\s*)?\d{4}s?\b[\s:-]*/i, '').replace(/\s*\bstickers?\b/gi, '').trim()
for (const c of cards) {
  if (standIn(c) || c.setInfo.match(/^(No trading card release|No card identified)/)) continue
  const u = U(c.franchise)
  const h = best.get(u)
  if (!h) { best.set(u, c); continue }
  if (c.year !== h.year) { if (c.year < h.year) best.set(u, c); continue }
  const ra = rel(c), rb = rel(h)
  if (ra && rb) { const n = Math.min(ra.length, rb.length); if (ra.slice(0, n) !== rb.slice(0, n)) { if (ra.slice(0, n) < rb.slice(0, n)) best.set(u, c); continue } }
  const nc = num(c.setInfo) ?? Infinity, nh = num(h.setInfo) ?? Infinity
  if (nc < nh) best.set(u, c)
  else if (nc === nh && tieKey(c) === tieKey(h)) {
    // Same card, or one unnumbered set: card over sticker, then the lead.
    if (!!c.sticker !== !!h.sticker) { if (h.sticker) best.set(u, c) }
    else if (LEAD[u] === c.character) best.set(u, c)
    // Two characters on one photo and nobody named as the lead: file order
    // decides, which is how a Dalek came to hold Doctor Who.
    else if (c.image && c.image === h.image && !LEAD[u]) undecided.push(`${u}: ${h.character} or ${c.character}`)
  }
}

const rows = []
for (const [u, c] of best) {
  const n = num(c.setInfo)
  if (n === null) { rows.push([u, c.id, c.year, 'no number', c.setInfo.slice(0, 60)]); continue }
  if (n > 1) rows.push([u, c.id, c.year, '#' + n, c.setInfo.slice(0, 60)])
}
rows.sort((a, b) => a[0].localeCompare(b[0]))

console.log('=== UNIVERSE FIRSTS NOT ON #1 OR #0 ===')
console.log(rows.filter((r) => r[3] !== 'no number').length, 'numbered above 1 |',
  rows.filter((r) => r[3] === 'no number').length, 'with no readable number')
console.log()
for (const r of rows.filter((x) => x[3] !== 'no number')) {
  console.log('  ' + r[3].padEnd(6), r[0].padEnd(26), r[2], r[4])
}

// Does a lower-numbered card of the SAME set already exist in the data?
console.log()
console.log('=== A LOWER CARD OF THE SAME SET IS ALREADY IN THE DATA ===')
let fixable = 0
for (const [u, c] of best) {
  const n = num(c.setInfo) ?? Infinity
  if (n <= 1) continue
  const k = setKey(c.setInfo)
  const lower = cards.filter(
    (x) => !x.setInfo.match(/^(No trading card release|No card identified)/) && U(x.franchise) === u && x.year === c.year &&
      setKey(x.setInfo) === k && (num(x.setInfo) ?? Infinity) < n,
  )
  if (lower.length) {
    fixable++
    console.log('  ' + u + ': showing ' + c.character + ' #' + n +
      ' but ' + lower.map((x) => x.character + ' #' + num(x.setInfo)).join(', ') + ' is lower')
  }
}
console.log(fixable === 0 ? '  none — the rule already picks the lowest we hold' : '')

// TCG tab: same question
console.log()
console.log('=== TRADING CARD GAMES NOT ON #1 OR #0 ===')
for (const c of cards.filter((x) => x.categories.includes('tcg'))) {
  const n = num(c.setInfo)
  const label = n === null ? 'no number' : '#' + n
  if (n === null || n > 1) console.log('  ' + label.padEnd(10), c.franchise.padEnd(26), c.character)
}
if (undecided.length) console.log(`\nOne card, two characters, no lead named in UNIVERSE_LEAD (file order decides):\n  ${undecided.join('\n  ')}`)
