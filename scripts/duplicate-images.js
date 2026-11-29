// Which card photographs are the same picture used twice.
//
// Not all of them are faults: Sylvester and Tweety share Primrose #1, R2-D2
// and C-3PO share Topps #2, and Donkey Kong, Mario and Pauline all appear on
// the one 1981 Amada menko. A duplicate is a fault only when the entries
// claim different cards — which is what this prints, so it can be read.
//
// Run: node scripts/duplicate-images.js
const fs = require('fs')
const crypto = require('crypto')
const path = __dirname + '/../apps/web/public/cards/'
const cards = require(__dirname + '/../apps/web/src/data/cards.json')

const byHash = new Map()
for (const f of fs.readdirSync(path).filter((f) => f.endsWith('.jpg'))) {
  const h = crypto.createHash('md5').update(fs.readFileSync(path + f)).digest('hex')
  if (!byHash.has(h)) byHash.set(h, [])
  byHash.get(h).push(f)
}

const owner = new Map()
// Compare the card, not the sentence describing it: two entries can word the
// same card differently ("sticker #1" and "sticker #1 'Sonic / Tails'") and
// that is not a fault.
const printedNumber = (t) => {
  const x = t.replace(/\bComic\s*#\s*\d+/gi, '')
  const m =
    x.match(/#\s*[A-Z]{1,4}\d*[-\s]?0*(\d{1,3})\b/) ||
    x.match(/#\s*0*(\d{1,3})\b/) ||
    x.match(/\bNo\.?\s*0*(\d{1,3})\b/i)
  return m ? m[1] : '?'
}
const cardKey = (c) =>
  c.year + '|' + c.setInfo.split(/[#\u2014\u2013(]/)[0].trim().toLowerCase().slice(0, 28) + '|' + printedNumber(c.setInfo)

const setOf = new Map()
for (const c of cards) if (c.image) {
  owner.set(c.image, c.character + ' (' + c.id + ')')
  setOf.set(c.image, cardKey(c))
}

let n = 0
for (const [h, files] of byHash) {
  if (files.length < 2) continue
  n++
  console.log('\nsame picture, ' + files.length + ' entries:')
  for (const f of files) console.log('   ' + f.padEnd(34) + ' -> ' + (owner.get(f) || 'unused file'))
  const sets = new Set(files.map((f) => setOf.get(f)).filter(Boolean))
  console.log(sets.size === 1 ? '   same card, so one photograph is right' : '   DIFFERENT CARDS — one of these photographs is wrong')
}
console.log('\n' + n + ' pictures used more than once, across ' + byHash.size + ' distinct images')
