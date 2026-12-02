// Turns one Tally submission email into a fixed record, in plain code.
//
// This is the quarantine step of the corrections flow (CORRECTIONS.md). The
// email is written by a stranger, so nothing in it is ever read as an
// instruction. This script, not an AI, decides what the submission is: it
// splits the email into the form's known fields, caps their length, strips
// control characters and markup, pulls out links, and resolves which card it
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

// Which card. Only a deterministic match counts: the entry's own address, or
// a search that names exactly one card. Anything else waits for a person.
let cardId = null
let candidates = []
try {
  const entry = new URL(fields.entry || '')
  if (/(^|\.)fictionalrookiecards\.com$/.test(entry.hostname)) {
    const path = entry.pathname.match(/\/cards\/([a-z0-9-]+)/)
    if (path && cards.some((c) => c.id === path[1])) candidates = [path[1]]
    const q = entry.searchParams.get('q') || entry.searchParams.get('card')
    if (!candidates.length && q) {
      if (cards.some((c) => c.id === q)) candidates = [q]
      else {
        const words = fold(q).split(/\s+/).filter(Boolean)
        candidates = cards.filter((c) => words.every((w) => fold(c.character).includes(w))).map((c) => c.id)
      }
    }
  } else reasons.push(`entry link is not on fictionalrookiecards.com: ${entry.hostname}`)
} catch {
  reasons.push('entry link missing or not a URL')
}
if (!candidates.length && fields.character) {
  const words = fold(fields.character).split(/\s+/).filter(Boolean)
  candidates = cards.filter((c) => words.length && words.every((w) => fold(c.character).includes(w))).map((c) => c.id)
}
if (candidates.length === 1) cardId = candidates[0]
else reasons.push(candidates.length ? `matches ${candidates.length} cards` : 'matches no card')

const record = {
  id: msg.id,
  receivedAt: msg.date,
  status: reasons.length ? 'needs-human' : 'ready',
  reasons,
  cardId,
  candidates: candidates.slice(0, 10),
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
writeFileSync(join(dir, `${record.id}.json`), JSON.stringify(record, null, 2))
const { submitter, ...shown } = record
console.log(JSON.stringify(shown, null, 2))
