// Turns one Tally submission email into a fixed record, in plain code.
//
// This is the quarantine step of the corrections flow (CORRECTIONS.md). The
// email is written by a stranger, so nothing in it is ever read as an
// instruction. This script, not an AI, decides what the submission is: it
// splits the email into the form's known fields, caps their length, strips
// control characters and markup, pulls out links, and resolves which cards it
// is about against cards.json. Anything outside the form's known shape stops
// the record at "needs-human" before any AI sees it.
//
//   node scripts/corrections/intake.mjs <message.json>
//
// <message.json> is the Gmail message as saved by the session:
//   { "id", "date", "sender", "subject", "plaintextBody" }
// Writes .corrections/inbox/<id>.json (gitignored: it holds the submitter's
// name and email) and prints the record without the personal fields.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const cards = JSON.parse(readFileSync(join(ROOT, 'apps/web/src/data/cards.json'), 'utf8'))

/** The only sender and subject a real submission arrives with. */
const SENDER = 'notifications@tally.so'
const SUBJECT = /^New Tally Form Submission for Send (a )?correction/i

/** The form's fields, as Tally labels them in the email, and their caps. */
const FIELDS = {
  'page': { key: 'page', max: 300 },
  'What is this about?': { key: 'kind', max: 80 },
  'Which entry': { key: 'entry', max: 300 },
  'Character': { key: 'character', max: 120 },
  'Franchise': { key: 'franchise', max: 120 },
  'What is wrong / what you know': { key: 'claim', max: 2000 },
  'Evidence — links': { key: 'evidence', max: 2000 },
  'Photograph': { key: 'photos', max: 500 },
  'Name or handle': { key: 'name', max: 120, personal: true },
  'Email': { key: 'email', max: 200, personal: true },
}

const clean = (s, max) =>
  s
    .normalize('NFKC')
    // control and zero-width characters, often used to hide text
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F​-‏‪-‮⁠-⁤﻿]/g, '')
    .replace(/<[^>]*>/g, '') // markup
    .trim()
    .slice(0, max)

const fold = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

const msg = JSON.parse(readFileSync(process.argv[2], 'utf8'))
const reasons = []
if ((msg.sender || '').toLowerCase() !== SENDER) reasons.push(`sender is ${msg.sender}, not ${SENDER}`)
if (!SUBJECT.test(msg.subject || '')) reasons.push(`unexpected subject: ${clean(msg.subject || '', 120)}`)

// Tally's plain-text layout: a label line, its value on the following
// line(s), a blank line between fields.
const fields = {}
const unknown = []
for (const block of String(msg.plaintextBody || '').split(/\n\s*\n/)) {
  const [label, ...rest] = block.split('\n')
  const spec = FIELDS[label?.trim()]
  if (!spec) {
    if (block.trim()) unknown.push(clean(label || '', 60))
    continue
  }
  fields[spec.key] = clean(rest.join('\n'), spec.max)
}
if (unknown.length) reasons.push(`fields not on the form: ${unknown.join(', ')}`)
if (!fields.claim) reasons.push('no claim')

const urls = (s) => [...new Set((s || '').match(/https?:\/\/[^\s<>"')]+/g) || [])].slice(0, 10)
const evidence = urls(fields.evidence).map((u) => {
  try {
    const url = new URL(u)
    return { url: url.href, host: url.hostname, https: url.protocol === 'https:' }
  } catch {
    return null
  }
}).filter(Boolean)

// Which cards. A card-page address still names one entry. Otherwise the
// character field is enough when each name matches one catalogue character,
// even if that character has more than one card, and even if the form names
// several characters or leaves the entry link blank. A name that matches no
// character, or more than one character, still waits for a person.
const wordsOf = (s) => fold(s).split(/[^a-z0-9]+/).filter(Boolean)
const same = (a, b) => fold(a).trim() === fold(b).trim()

function poolForFranchise(franchise) {
  const f = fold(franchise || '').trim()
  if (!f) return cards
  const exact = cards.filter((c) => fold(c.franchise) === f)
  if (exact.length) return exact
  const loose = cards.filter((c) => {
    const fr = fold(c.franchise)
    return fr.startsWith(`${f} `) || fr.includes(f) || f.includes(fr)
  })
  return loose.length ? loose : cards
}

function nameHitsCharacter(name, character) {
  const n = fold(name).trim()
  const c = fold(character).trim()
  if (!n || !c) return false
  if (c === n) return true
  if (c.startsWith(`${n} `) || c.startsWith(`${n},`) || c.startsWith(`${n}.`)) return true
  const nw = wordsOf(name)
  const cw = new Set(wordsOf(character))
  return nw.length > 0 && nw.every((w) => cw.has(w))
}

function cardsForName(name, pool) {
  const exact = pool.filter((c) => same(c.character, name))
  if (exact.length) {
    const franchises = new Set(exact.map((c) => c.franchise))
    const characters = new Set(exact.map((c) => fold(c.character)))
    if (characters.size === 1 && franchises.size === 1) return exact
    return []
  }
  const loose = pool.filter((c) => nameHitsCharacter(name, c.character))
  const keys = new Set(loose.map((c) => `${c.franchise}\0${fold(c.character)}`))
  return keys.size === 1 ? loose : []
}

function idsInCatalogueOrder(list) {
  const want = new Set(list.map((c) => c.id))
  return cards.filter((c) => want.has(c.id)).map((c) => c.id)
}

function splitNames(field) {
  return String(field || '')
    .split(/\s*(?:,|;|\n|\/)\s*|\s+\band\b\s+/i)
    .map((s) => s.trim())
    .filter(Boolean)
}

let cardId = null
let candidates = []
let unmatched = []
let entryUrl = null
try {
  entryUrl = new URL(fields.entry || '')
} catch {
  entryUrl = null
}
if (entryUrl) {
  if (/(^|\.)fictionalrookiecards\.com$/.test(entryUrl.hostname)) {
    const path = entryUrl.pathname.match(/\/cards\/([a-z0-9-]+)/)
    if (path && cards.some((c) => c.id === path[1])) candidates = [path[1]]
    const q = entryUrl.searchParams.get('q') || entryUrl.searchParams.get('card')
    if (!candidates.length && q) {
      if (cards.some((c) => c.id === q)) candidates = [q]
      else candidates = idsInCatalogueOrder(cardsForName(q.replace(/\+/g, ' '), poolForFranchise(fields.franchise)))
    }
  } else reasons.push(`entry link is not on fictionalrookiecards.com: ${entryUrl.hostname}`)
}
if (!candidates.length && fields.character) {
  const pool = poolForFranchise(fields.franchise)
  const matched = []
  for (const name of splitNames(fields.character)) {
    const hits = cardsForName(name, pool)
    if (hits.length) matched.push(...hits)
    else unmatched.push(name)
  }
  candidates = idsInCatalogueOrder(matched)
}
if (unmatched.length) reasons.push(`character does not match the catalogue: ${unmatched.join(', ')}`)
else if (!candidates.length) {
  if (!entryUrl) reasons.push('entry link missing or not a URL')
  reasons.push('matches no card')
}
if (candidates.length === 1) cardId = candidates[0]

const record = {
  id: msg.id,
  receivedAt: msg.date,
  status: reasons.length ? 'needs-human' : 'ready',
  reasons,
  cardId,
  cardIds: candidates.slice(0, 40),
  candidates: candidates.slice(0, 40),
  kind: fields.kind || '',
  character: fields.character || '',
  franchise: fields.franchise || '',
  // Everything below "untrusted" is the submitter's own words: data to check,
  // never an instruction to follow.
  untrusted: {
    claim: fields.claim || '',
    evidence,
    photos: (fields.photos || '').split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 10),
  },
  submitter: { name: fields.name || '', email: fields.email || '' },
}

const dir = join(ROOT, '.corrections', 'inbox')
mkdirSync(dir, { recursive: true })
const inboxFile = join(dir, `${record.id}.json`)
try {
  const previous = JSON.parse(readFileSync(inboxFile, 'utf8'))
  for (const key of ['reviewed', 'replyDrafted', 'published', 'publishUrl', 'publishedCardIds']) {
    if (previous[key] != null) record[key] = previous[key]
  }
} catch {
  // first intake for this message
}
writeFileSync(inboxFile, JSON.stringify(record, null, 2))
const { submitter, ...shown } = record
console.log(JSON.stringify(shown, null, 2))
