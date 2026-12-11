// Checks that a correction changes one card and nothing else.
//
// The AI that works on a submission has read text a stranger wrote, so its
// output is checked by code it cannot talk to. A correction may change the
// named card's data, its photographs and its icon. It may not touch another
// card, any code, the build, the workflows, or this file; it may not add
// markup or script to any text; and every link it adds must be https on a
// domain the collection already cites. Anything else fails, and a person
// decides.
//
//   node scripts/corrections/validate-change.mjs --card <id> [--base origin/main]
//
// Runs on every pull request from a correction/* branch
// (.github/workflows/correction-check.yml), and locally before a push.
import { execFileSync } from 'node:child_process'

const arg = (name, fallback) => {
  const i = process.argv.indexOf(name)
  return i > -1 ? process.argv[i + 1] : fallback
}
const card = arg('--card')
const base = arg('--base', 'origin/main')
if (!card || !/^[a-z0-9-]+$/.test(card)) {
  console.error('usage: validate-change.mjs --card <card-id> [--base <ref>]')
  process.exit(2)
}

const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 28 })
const at = (ref, path) => {
  try {
    return git('show', `${ref}:${path}`)
  } catch {
    return null
  }
}
const failures = []
const fail = (m) => failures.push(m)

const CARDS = 'apps/web/src/data/cards.json'
const DETAILS = 'apps/web/src/data/card-details.json'
const HEADS = 'apps/web/src/data/heads.json'

const oldCards = JSON.parse(at(base, CARDS))
const newCards = JSON.parse(at('HEAD', CARDS))
const oldDetails = JSON.parse(at(base, DETAILS))
const newDetails = JSON.parse(at('HEAD', DETAILS))

// --- which files changed ------------------------------------------------------
const changed = git('diff', '--name-only', `${base}...HEAD`).split('\n').filter(Boolean)
const target = newCards.find((c) => c.id === card) || oldCards.find((c) => c.id === card)
if (!target) fail(`no card with id ${card}`)
const files = new Set()
for (const c of [oldCards.find((x) => x.id === card), newCards.find((x) => x.id === card)]) {
  if (!c) continue
  if (c.image) files.add(c.image)
  for (const e of c.extraImages || []) files.add(e.file)
}
const imageOk = (p) => {
  const m = p.match(/^apps\/web\/public\/cards\/(?:thumbs\/)?(.+)$/)
  if (m) {
    const name = m[1]
    return [...files].some((f) => name === f || name === f.replace(/\.jpg$/, '.webp'))
  }
  return p === `apps/web/public/cards/heads/${card}.webp`
}
for (const p of changed) {
  if ([CARDS, DETAILS, HEADS].includes(p)) continue
  if (imageOk(p)) continue
  fail(`changes a file a correction may not touch: ${p}`)
}

// --- every other card is byte-for-byte the same -------------------------------
const byId = (list) => new Map(list.map((c) => [c.id, JSON.stringify(c)]))
const before = byId(oldCards)
const after = byId(newCards)
if (before.size !== after.size) fail(`card count changed: ${before.size} to ${after.size}`)
for (const [id, v] of before) if (id !== card && after.get(id) !== v) fail(`changes another card: ${id}`)
for (const id of Object.keys(oldDetails))
  if (id !== card && JSON.stringify(oldDetails[id]) !== JSON.stringify(newDetails[id]))
    fail(`changes another card's details: ${id}`)
for (const id of Object.keys(newDetails)) if (!(id in oldDetails)) fail(`adds details for another card: ${id}`)

// --- which fields of the card may change ---------------------------------------
const CARD_FIELDS = new Set(['image', 'extraImages', 'setInfo', 'year', 'rawPriceUsd', 'rawMedian', 'rawSales',
  'rawMedianFromRange', 'priceBasis', 'note', 'noCardReason', 'psaPop'])
const DETAIL_FIELDS = new Set(['description', 'funFacts', 'estimatedValue', 'gradedPrices', 'exampleCert', 'sources'])
const diffKeys = (a = {}, b = {}) =>
  [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]))
const oc = oldCards.find((c) => c.id === card)
const nc = newCards.find((c) => c.id === card)
if (oc && nc) for (const k of diffKeys(oc, nc)) if (!CARD_FIELDS.has(k)) fail(`changes ${k}, which needs a person`)
for (const k of diffKeys(oldDetails[card], newDetails[card]))
  if (!DETAIL_FIELDS.has(k)) fail(`changes details field ${k}, which needs a person`)

// --- what the new text may contain ---------------------------------------------
const strings = (v, out = []) => {
  if (typeof v === 'string') out.push(v)
  else if (v && typeof v === 'object') for (const x of Object.values(v)) strings(x, out)
  return out
}
const BAD = [/<\s*\/?\s*[a-z!]/i, /javascript:/i, /data:text\/html/i, /\bon[a-z]+\s*=/i, /[​-‏‪-‮⁠-⁤﻿]/]
for (const s of strings([nc, newDetails[card]])) {
  // Browsers drop tabs and newlines inside a URL, so java\tscript: is javascript:.
  const flat = s.replace(/[\t\n\r]/g, '')
  for (const re of BAD) if (re.test(s) || re.test(flat)) fail(`text contains something that is not plain text: ${s.slice(0, 80)}`)
  if (s.length > 4000) fail(`a text field is over 4,000 characters`)
}

// --- links: https, on a domain the collection already cites ---------------------
const hostOf = (u) => {
  try {
    return new URL(u).hostname.replace(/^www\./, '')
  } catch {
    return null
  }
}
const known = new Set()
for (const d of Object.values(oldDetails)) for (const s of d.sources || []) known.add(hostOf(s.url))
const oldUrls = new Set(strings(oldDetails[card]).concat(strings(oc)).flatMap((s) => s.match(/https?:\/\/\S+/g) || []))
// Every url-like value, whatever its case or scheme: HTTPS://x and //x both
// open in a browser, so they are checked like any other link.
for (const s of strings([nc, newDetails[card]]))
  for (const u of s.match(/(?:[a-z][a-z0-9+.-]*:)?\/\/[^\s"')]+/gi) || []) {
    if (oldUrls.has(u)) continue
    if (!/^https:\/\//.test(u)) fail(`new link is not https: ${u}`)
    else if (!known.has(hostOf(u))) fail(`new link to a domain the collection has never cited: ${hostOf(u)}`)
  }

if (failures.length) {
  console.error(`correction check FAILED for ${card}:\n- ` + failures.join('\n- '))
  process.exit(1)
}
console.log(`correction check passed for ${card}: ${changed.length} file(s), one card, plain text, known sources`)
