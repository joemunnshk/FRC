// Pre-release self-audit. Everything here is mechanical: it checks the data
// against itself and against the files on disk. It cannot tell you whether a
// claim is TRUE — that is the separate, per-card content pass.
const fs = require('fs')
const ROOT = require('path').join(__dirname, '..', 'apps', 'web')
const details = JSON.parse(fs.readFileSync(ROOT + '/src/data/card-details.json', 'utf8'))
const cards = JSON.parse(fs.readFileSync(ROOT + '/src/data/cards.json', 'utf8'))
  .map((c) => ({ ...c, ...details[c.id] }))
const onDisk = new Set(fs.readdirSync(ROOT + '/public/cards'))

const F = {}
const add = (k, l) => { (F[k] = F[k] || []).push(l) }
const money = (s) => [...String(s).matchAll(/\$([\d,]+(?:\.\d+)?)/g)].map((m) => +m[1].replace(/,/g, ''))

// The same rule lib/cards.ts uses for the Universe Firsts tab: earliest year
// per universe, lowest printed number inside a year.
const universeFirstIds = (() => {
  const src = fs.readFileSync(ROOT + '/src/lib/universes.ts', 'utf8')
  const map = {}
  for (const line of src.split('\n')) {
    const g = line.match(/^\s*'([^']+)':\s*'([^']+)',/)
    if (g) map[g[1]] = g[2]
  }
  const universeOf = (f) => map[f.trim()] || f.trim()
  const num = (s) => {
    const a = s.match(/#\s*(\d{1,3})\b/) || s.match(/\bNo\.?\s*(\d{1,3})\b/i)
    return a ? Number(a[1]) : Infinity
  }
  const best = new Map()
  for (const c of cards) {
    // Only entries where no card was ever printed are ineligible. An entry
    // that names a set but has no photograph yet is still that universe's
    // first card. See cardExists() in apps/web/src/lib/cards.ts.
    if (c.setInfo.match(/^(No trading card release|No card identified)/)) continue
    const u = universeOf(c.franchise)
    const held = best.get(u)
    if (!held) { best.set(u, c); continue }
    if (c.year !== held.year) { if (c.year < held.year) best.set(u, c); continue }
    if (num(c.setInfo) < num(held.setInfo)) best.set(u, c)
  }
  return new Set([...best.values()].map((c) => c.id))
})()

const ids = new Set()
const imgs = {}

for (const c of cards) {
  const id = c.id

  // ---- schema ----
  const req = ['id', 'franchise', 'character', 'year', 'setInfo', 'description', 'funFacts',
    'estimatedValue', 'rawPriceUsd', 'priceBasis', 'gradedPrices', 'exampleCert', 'image',
    'noCardReason', 'mediaRank', 'revenueBillions', 'categories', 'sources']
  req.forEach((k) => { if (!(k in c)) add('A. missing field', `${id} — no "${k}"`) })
  if (ids.has(id)) add('A. duplicate id', id)
  ids.add(id)
  // An entry with no category is normally unreachable — it would appear on no
  // tab. The exception is a card that reaches the site through Universe
  // Firsts, which is computed rather than tagged: a set's title card is the
  // first thing its universe printed without being an icon or a game.
  if (!Array.isArray(c.categories) || (!c.categories.length && !universeFirstIds.has(id))) {
    add('A. no category', id)
  }

  // ---- images ----
  if (c.image) {
    if (!onDisk.has(c.image)) add('B. image file missing', `${id} -> ${c.image}`)
    // The grid and search load the small WebP, not the photo. Seven cards had
    // a photo and no WebP, and showed a broken picture (20 December 2026).
    else if (!fs.existsSync(require('path').join(__dirname, '../apps/web/public/cards/thumbs', c.image.replace(/\.jpg$/, '.webp'))))
      add('B. thumbnail missing (run scripts/images/reprocess.sh)', `${id} -> ${c.image}`)
    ;(imgs[c.image] = imgs[c.image] || []).push(id)
  } else if (!c.noCardReason) {
    add('B. no image and no reason', id)
  }
  if (c.image && c.noCardReason) add('B. has image but also noCardReason', id)

  // ---- text ----
  if (!c.description || c.description.length < 80) add('C. thin description', `${id} — ${(c.description || '').length} chars`)
  if (!c.funFacts || c.funFacts.length < 2) add('C. under 2 fun facts', `${id} — ${(c.funFacts || []).length}`)
  // "placeholder" is legitimate prose on at least one card — Kirby was pink
  // because his designer drew him as one — so match only real markers.
  if (/\bTODO\b|\bTBC\b|\bXXX\b|\bFIXME\b|lorem ipsum/i.test(JSON.stringify(c))) add('C. placeholder text', id)
  // Mojibake only. A lone £ or € is correct on a foreign-market card; the
  // damage signature is the mis-decoded byte pair, or the replacement glyph.
  if (/Â[ -¿]|â€|�/.test(JSON.stringify(c))) add('C. encoding damage', id)
  // An entry that says the franchise never got a card, and then says in its
  // own prose that it did. Three of them shipped like this: Dungeon Fighter
  // Online (a licensed Korean TCG from 2007), Candy Crush (a Top Trumps deck)
  // and GTA (Panini, plus earlier playing cards and stickers). The tile reads
  // "NO CARD EVER RELEASED" to every visitor while the entry's own text calls
  // that claim wrong. It is the most damaging shape of error this collection
  // can make, so it gets a rule of its own rather than a note somewhere.
  if (c.setInfo.startsWith('No trading card release')) {
    const prose = `${c.description} ${c.estimatedValue} ${c.note || ''} ${c.noCardReason || ''}`
      // "No trading cards exist" is the entry agreeing with itself. Strip the
      // negated form first or every honest entry trips the rule.
      .replace(/\bno (trading )?cards? (ever )?exists?\b/gi, '')
    const claims =
      /\b(does exist|do exist|deck exists|cards exist|is wrong|was wrong|needs rebuilding|premise is wrong|did licence|did license)\b/i
    if (claims.test(prose)) add('C. claims no card, but its own text says one exists', id)
  }

  if (!c.sources || !c.sources.length) add('C. no sources', id)
  ;(c.sources || []).forEach((s) => {
    if (!/^https?:\/\//.test(s.url || '')) add('C. bad source url', `${id} — ${s.url}`)
  })

  // ---- pricing ----
  const basisOK = ['raw', 'mixed', 'graded', 'sealed', 'set', 'asking', 'none']
  if (!basisOK.includes(c.priceBasis)) add('D. bad priceBasis', `${id} — ${c.priceBasis}`)
  // 'none' may carry a short phrase instead of a dash, but never a number.
  if (c.priceBasis === 'none' && /\d/.test(c.rawPriceUsd || '')) add('D. basis none but has a figure', `${id} — ${c.rawPriceUsd}`)
  if (c.priceBasis !== 'none' && (!c.rawPriceUsd || c.rawPriceUsd === '—')) add('D. priced basis but no figure', `${id} — ${c.priceBasis}`)
  if (/[£€¥]/.test(c.rawPriceUsd || '')) add('D. non-USD in tile figure', `${id} — ${c.rawPriceUsd}`)
  // A foreign-market card may keep its original figure, but only in support of
  // a dollar one — never on its own.
  if (/[£€¥]/.test(c.estimatedValue || '') && !/\$/.test(c.estimatedValue || '')) {
    add('D. foreign currency with no dollar figure beside it', id)
  }
  if (c.priceBasis === 'mixed') add('D. still unmeasured ("all grades")', `${id} — ${c.rawPriceUsd}`)

  // A sentence that is only a price, with no verb, is a leftover from an older
  // version of the entry - and it usually contradicts the measured figure that
  // follows it. This caught 48 of them once; it exists so they cannot come back.
  // The signature is a price fragment carrying NO full stop of its own, sitting
  // directly in front of a sentence appended later. A sentence that merely
  // begins with a price ("$15 - $60 for a complete base set.") is fine.
  const stranded = String(c.estimatedValue)
    .match(/\.\s+(\$[^.]{0,90}?)\s+(?=Measured on this card:|Raw copies sell|Certified,|A PSA |Only \d+ ungraded)/)
  if (stranded) add('D. prose carries a bare price fragment', `${id} — "${stranded[1].trim().slice(0, 60)}"`)

  // Does the tile's band appear anywhere in the prose that is meant to explain it?
  const tile = money(c.rawPriceUsd)
  const prose = money(c.estimatedValue)
  if (tile.length && prose.length) {
    const lo = Math.min(...tile), hi = Math.max(...tile)
    if (!prose.some((p) => p >= lo * 0.9 && p <= hi * 1.1)) {
      add('D. tile figure absent from its own prose', `${id} — tile ${c.rawPriceUsd} / prose ${prose.slice(0, 4).join(', ')}`)
    }
  }

  // ---- graded ladder ----
  for (const g of (c.gradedPrices || [])) {
    if (!/^(PSA|CGC|SGC|BGS|GMA|BVG)\s/.test(g.grade)) add('E. malformed grade label', `${id} — "${g.grade}"`)
    if (/#/.test(g.grade)) add('E. card number in grade field', `${id} — "${g.grade}"`)
    if (g.sales === undefined) add('E. rung with no sample size', `${id} — ${g.grade}`)
  }
  const psa = (c.gradedPrices || []).filter((g) => /^PSA/.test(g.grade))
    .map((g) => [parseFloat(g.grade.slice(4)), money(g.price)[0], g.sales])
  for (let i = 1; i < psa.length; i++) {
    if (psa[i][1] < psa[i - 1][1] * 0.6) {
      add('E. ladder goes backwards', `${id} — PSA ${psa[i - 1][0]} $${psa[i - 1][1]}(${psa[i - 1][2]}) then PSA ${psa[i][0]} $${psa[i][1]}(${psa[i][2]})`)
    }
  }

  // ---- the rookie-card rule ----
  // Only a real mismatch when a card number is claimed BEFORE "shown:" and a
  // different one appears after it. "Set — shown: #7" names no other card, so
  // #7 is the card; that is phrasing, not a contradiction.
  /* Replacing a photograph is three changes — the image, the set line and the
     prose — and it is easy to make two of them. Kirk's page opened "Pictured
     is #33" above a picture of #2 and then spent a paragraph describing a
     card that was no longer there; Elsa, Olaf and Anna all did the same on
     the same day. Rule F below catches a set line that admits a mismatch.
     This catches prose that still describes one the set line has stopped
     admitting, which is the same error one step downstream and invisible
     from the tile. */
  const picturedAs = `${c.description} ${(c.funFacts || []).join(' ')} ${c.estimatedValue}`
    .match(/\bPictured is #\s?(\d+)|\bphotograph (?:still )?shows #\s?(\d+)/i)
  if (picturedAs) {
    const claimed = picturedAs[1] || picturedAs[2]
    const indexed = (c.setInfo.split(/shown:/i)[0].match(/#\s?(\d+)/) || [])[1]
    const admitted = /shown:/i.test(c.setInfo)
    if (!admitted || (indexed && claimed === indexed)) {
      add('C. prose describes a photograph that is no longer there', `${id} — prose says #${claimed}, set line does not`)
    }
  }

  const [head, shownTail = ''] = c.setInfo.split(/shown:/i)
  const headNums = [...head.matchAll(/#\s?(\d+)/g)].map((m) => m[1])
  const shownNums = [...shownTail.matchAll(/#\s?(\d+)/g)].map((m) => m[1])
  if (headNums.length && shownNums.length && !shownNums.some((n) => headNums.includes(n))) {
    add('F. photo is a different card than the one indexed', `${id} — indexes #${headNums.join('/#')}, shows #${shownNums.join('/#')}`)
  }
  // ---- does the entry say WHICH card it indexes? ----
  // A number is only one of the ways a card is named. Modern TCGs use
  // alphanumeric codes (OP01-003, WTR041, 1R89, 忍-1); unnumbered sticker sets
  // are identified by their printed caption; and some cards genuinely carry no
  // number at all, which the entry says out loud. Only an entry that does none
  // of these leaves the reader unable to tell which card is on the page.
  const NAMES_A_CARD = [
    /#\s?[A-Za-z]{0,3}\d/,                   // #12, #P1, #BO-01
    /\b\d{1,3}\/\d{2,4}\b/,                  // 034/298
    /\b\d{3}\/[A-Za-z]{1,4}(?:-P)?\b/,         // promo numbers: 030/S-P, 053/XY-P, 019/PLAY
    /\b\d+ of \d+\b/i,                      // 1 of 12
    /\bN(?:o|°)\.?\s?\d/i,                  // No. 5533, N° 60
    /\b[A-Z]{1,4}\d{2,3}(?:-\d+)?\b/,       // OP01-003, WTR041, 1R89, GD01-001
    /\b[A-Z]{1,4}-[A-Z]?\d{2,3}\b/,          // SP-002, C-J09, BO-01, DPT-83
    /[\u4e00-\u9fff]-\s?\d/,                // 忍-1
    /\bMOVIE\s?\d{1,3}\b/,                  // Carddass Anime Collection MOVIE21
    /['"“”‘’][^'"“”‘’]{4,}['"“”‘’]/,         // identified by its printed caption
    /unnumbered|no trading card release|carry no printed date/i,
    /(card|sticker|promo) number (unestablished|could not)|number unestablished/i,
    /prints no collector numbers|carries no number|catalogued by name|identified by name|suits and ranks|was not established/i,
    /#\s?[A-Za-z]{1,4}-[A-Za-z]{0,4}\d/,     // #Bo-1, #SN-SD2006
    /\b[A-Z][a-z]?-\d{1,3}\b/,               // St-1 (Digimon starter)
    /\b[A-Z0-9]{2,8}\/[A-Z]{2,4}-\d{1,2}-\d{3}\b/, // UA01BT/CGH-1-001
    /\b(Ace|King|Queen|Jack|Joker|\d{1,2}) of (Clubs|Diamonds|Hearts|Spades)\b/i, // playing cards
    /\b(red|yellow|green|blue) \d\b/i,       // UNO-style colour and number
    /\bScreen \d{1,2}\b/,                    // Nintendo Game Packs scratch-offs
    /\bcard back\b/i,                        // a deck's shared back is one card
    /\bone of one\b|\bone of \w+ designs\b/i, // sketch cards; pack-in sets of a few designs
    /\bno number on\b|number not (yet )?confirmed/i, // says out loud that it has none, or that it is open
  ]
  if (c.image && !NAMES_A_CARD.some((re) => re.test(c.setInfo))) {
    add('F. entry does not say which card it is', `${id} — ${c.setInfo.slice(0, 74)}`)
  }

  // ---- a price fragment stranded in front of the measured one ----
  // Entries used to open with an unsourced range ("$15 - $50 raw; about") that
  // a later correction left in place when the measured figure was prepended
  // underneath it. The reader then sees two different prices for one card, the
  // stale one first. There must be nothing but prose before "Measured on this
  // card".
  {
    const v = c.estimatedValue || ''
    const stale = v.match(/^[^.]{0,80}?\$[\d,.]+\s*[\u2013-]\s*\$?[\d,.]+[^.]{0,40}?(?=Measured on this card|Raw copies)/)
    if (stale && !/^Measured|^Raw copies/.test(v)) {
      add('D. stale price fragment before the measured one', `${id} — "${stale[0].trim()}"`)
    }
  }

  // ---- a title character indexed at something other than card #1 ----
  // The tell for a wrong card number. If a set is named after the character,
  // the character is almost always on its first card — so Anpanman at No.7 of
  // the Anpanman set, or Sonic at sticker #15 of the Sonic set, is a number
  // that has not been checked rather than a number that is right. It is a
  // suspicion, not a verdict: a few are genuinely correct, and those carry a
  // note saying why.
  {
    const ch = c.character.toLowerCase().replace(/\s*\(.*\)\s*/g, '').trim()
    const fr = c.franchise.toLowerCase()
    const head = c.setInfo.split(/shown:/i)[0]
    // The set must be named for them too, not just the franchise: Venom at
    // #3 of a Spider-Man set or Aquaman at #40 of Foldees is no suspicion.
    const setName = head.split(/#/)[0].toLowerCase()
    const titleCharacter = ch.length > 2 && (fr.includes(ch) || ch.includes(fr)) && setName.includes(ch)
    const first = (head.match(/#\s?([A-Za-z]{0,3})(\d+)/) || [])[2]
    if (titleCharacter && first && Number(first) !== 1 && !c.note) {
      add('G. set’s own character is not on card #1', `${id} — indexes #${first} of a set named for them`)
    }
  }

  // ---- cross-field ----
  // A second year in setInfo is usually legitimate context — a copyright line,
  // a reprint, a dating dispute, an earlier related card — so only flag years
  // that carry none of those markers. (It also used to match card stats: a
  // Beyblade's "defence 2000" is not a year.)
  const CONTEXT = /\u00a9|\(c\)|&copy;|TM|reprint|earlier|predat|labels the set|catalogues it|attack|defen[cs]e|shows him|shows her|\/\s*$/i
  // Anything after "shown:" describes the PHOTOGRAPH, which is often a
  // different card from a different year. That is disclosure, not disagreement.
  // Check both sides of the year: "the 1982 set shows him earlier" puts the
  // qualifying word after the date, not before it.
  // An event named for the next year ("Jump Festa 2001" was held in December
  // 2000) is a name, not a date; the card's own date sits beside it.
  const yearHead = String(c.setInfo).split(/shown:/i)[0].replace(/\bJump Festa \d{4}/g, 'Jump Festa')
  const yrs = [...yearHead.matchAll(/(.{0,40})\b((?:18|19|20)\d\d)\b(.{0,40})/g)]
    .filter((m) => !CONTEXT.test(m[1]) && !CONTEXT.test(m[3]))
    .map((m) => +m[2])
  if (yrs.length && !yrs.includes(c.year)) {
    add('G. year disagrees with setInfo', `${id} — year ${c.year}, setInfo says ${[...new Set(yrs)].join('/')}`)
  }
  const isMedia = c.categories.includes('media')
  if (isMedia && c.mediaRank === null) add('G. media tab entry with no rank', id)
  if (!isMedia && c.mediaRank !== null) add('G. rank but not on media tab', `${id} — rank ${c.mediaRank}`)
}

// Every stand-in must be reachable from its sticker, and every link must land.
cards.forEach((c) => {
  if (c.cardInstead) {
    const to = cards.find((x) => x.id === c.cardInstead)
    if (!c.sticker) add('A. cardInstead on an entry that is not a sticker', c.id)
    if (!to || to.sticker) add('A. cardInstead leads nowhere or to a sticker', c.id)
  }
  // The same for oddballs (menko, Carddass, playing cards and so on) and their own box.
  // Grand Box decks, Carddass Masters, Miracle Battle and IC Carddass packs carry the Carddass name but were sold in shops.
  const named = /^(?:Top[ -]Seika|Top ?Sun|Seika Note)\b|menko|telephone card|carddass|playing cards/i.test(c.setInfo) && !/^No card identified/.test(c.setInfo) && !/Grand Box|Carddass Masters|Miracle Battle Carddass|IC Carddass/i.test(c.setInfo)
  if (named && !c.oddball) add('F. looks like an oddball but is not marked', c.id)
  if (c.oddball) {
    const to = cards.find((x) => x.id === c.ordinaryInstead)
    // With no ordinary card found yet the oddball stays in the list: work to do, not a fault.
    if (!c.ordinaryInstead) add('F. oddball still waiting for an ordinary card', c.id)
    else if (!to || to.oddball || to.sticker) add('A. ordinaryInstead leads nowhere, or to an oddball or sticker', c.id)
    else if (c.image && !to.image) add('A. oddball whose ordinary card has no photograph', `${c.id} — ${to.id}`)
  }
  // Cameos and their "Hide cameos" stand-in: the first card the character is the subject of.
  if (c.cameo) {
    const to = cards.find((x) => x.id === c.starringInstead)
    if (!c.starringInstead) add('F. cameo still waiting for a card they are the subject of', c.id)
    else if (!to || to.cameo) add('A. starringInstead leads nowhere, or to another cameo', c.id)
  }
  if (c.categories.includes('ordinary-only') && !cards.some((x) => x.ordinaryInstead === c.id)) {
    add('A. ordinary card no oddball points to', c.id)
  }
  // "Hide stickers" swaps the character's card in. With no card, or a card with
  // no photograph, the character would drop out of the list instead.
  if (c.sticker && !c.dex && !c.categories.includes('pokemon')) {
    const to = cards.find((x) => x.id === c.cardInstead)
    if (!to) add('A. sticker with no card to show instead', c.id)
    else if (c.image && !to.image) add('A. sticker whose card has no photograph', `${c.id} — ${to.id}`)
  }
  if (c.categories.includes('cards-only') && !cards.some((x) => x.cardInstead === c.id)) {
    add('A. stand-in card no sticker points to', c.id)
  }
})

// ---- set-level ----
// Sharing a photograph is correct when both entries name the same card - Mickey
// and Pluto are both on 1935 Gum, Inc. #1, so one picture serves both.
const sameCard = (ids) => {
  const keys = ids.map((id) => {
    const c = cards.find((x) => x.id === id)
    const head = c.setInfo.split(/shown:/i)[0]
    const number = (head.match(/#\s?([A-Za-z0-9\-\/]+)/) || [])[1]
    if (number) return number
    // Plenty of cards carry no number at all — menko, Carddass promos, the
    // 1976 Topps stickers. Two entries naming the same unnumbered card are
    // still naming one card, so fall back to the set description rather than
    // to the id, which can never match.
    return head.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 48)
  })
  return new Set(keys).size === 1
}
Object.entries(imgs).forEach(([f, who]) => {
  if (who.length > 1 && !sameCard(who)) add('B. image shared by cards that are not the same card', `${f} — ${who.join(', ')}`)
})
// The site builds a card as {...cards.json entry, ...card-details.json entry},
// so a field set in both files silently loses the cards.json value. Harry
// Potter's PSA back photo was hidden that way: the details file's extraImages
// replaced the list in cards.json.
{
  const raw = JSON.parse(fs.readFileSync(ROOT + '/src/data/cards.json', 'utf8'))
  for (const c of raw) {
    const d = details[c.id] || {}
    for (const k of Object.keys(d)) {
      if (k in c && JSON.stringify(c[k]) !== JSON.stringify(d[k])) add('field set in both cards.json and card-details.json (details wins)', `${c.id} — ${k}`)
    }
  }
}
// A card's own photograph, plus any supporting ones — the folder, the
// magazine page, the thing still in its bag. Miss the second kind and every
// one of them reads as an orphan.
const used = new Set(
  cards.flatMap((c) => [c.image, ...(c.extraImages ?? []).map((e) => e.file)]).filter(Boolean),
)
// Kept on purpose: the photographs an entry used before it was re-pointed.
// They are the evidence for what the entry used to claim, so they stay.
// Kept on purpose: photographs an entry used before it was re-pointed or
// re-graded. They are the evidence for what the entry used to claim.
const KEPT = new Set(['mickey.jpg', 'pluto.jpg', 'superman.jpg', 'bart.jpg', 'daredevil.jpg',
  'darthvader.jpg', 'black-widow-1975-topps.jpg', 'red-skull-1976-topps.jpg', 'donkeykong.jpg',
  'avengers.jpg', 'cars.jpg', 'jamesbond.jpg', 'drdoom.jpg', 'wolverine.jpg', 'fred.jpg',
  // entries that were removed; their photographs document what used to be here
  'gizmo.jpg'])
;[...onDisk].filter((f) => /\.(jpg|jpeg|png|webp|avif)$/i.test(f) && !used.has(f) && !KEPT.has(f))
  .forEach((f) => add('B. orphan image on disk', f))

const ranks = cards.filter((c) => c.mediaRank !== null).map((c) => c.mediaRank)
const dupeRanks = [...new Set(ranks.filter((r, i) => ranks.indexOf(r) !== i))]
if (dupeRanks.length) add('G. duplicate media ranks', dupeRanks.join(', '))
for (let r = 1; r <= 50; r++) if (!ranks.includes(r)) add('G. missing media rank', String(r))

// A Pokémon whose first card was a Bandai Carddass also has its first game
// card, shown only with "Pokémon TCG only" ticked (Joe, 6 Dec 2026). The
// two often share a year, so the game cards are counted on their own.
const seen = {}
cards.forEach((c) => {
  // The same goes for the card that stands in for a sticker (9 Dec 2026).
  const cats = c.categories || []
  const tcgAlt = cats.includes('related-only') ? ' | related' : cats.includes('ordinary-only') ? ' | ordinary' : cats.includes('cards-only') ? ' | card' : cats.includes('pokemon-tcg') ? ' | tcg' : cats.includes('starring-only') ? ' | starring' : ''
  const k = c.character.toLowerCase().trim() + ' | ' + c.year + tcgAlt
  ;(seen[k] = seen[k] || []).push(c.id)
})
Object.entries(seen).forEach(([k, v]) => {
  if (v.length > 1) add('A. same character and year twice', `${k} — ${v.join(', ')}`)
})

// A card's main photograph has to fill the 5:7 tile. A landscape card
// centred on the canvas floats as a thin strip in a grid of portrait cards,
// so landscape cards are turned upright (Joe, 1 December 2026): add the file
// to scripts/images/rotate.tsv, 90 for a raw card, whichever way puts the
// label on top for a slab, and run reprocess.sh on it. Measured on the
// content, not the file: every file is padded to 800x1120. A photo that is
// wide only because of its background wants a crop in crops.tsv instead.
{
  const { execFileSync } = require('child_process')
  const inspect = require('path').join(__dirname, 'images', 'inspect')
  if (fs.existsSync(inspect)) {
    const primaries = cards.filter((c) => c.image && onDisk.has(c.image))
    const out = execFileSync(inspect, primaries.map((c) => ROOT + '/public/cards/' + c.image), {
      encoding: 'utf8', maxBuffer: 1 << 24,
    })
    for (const line of out.split('\n')) {
      const m = line.match(/^(\S+)\t.*box=(\d+)x(\d+)/)
      // A landscape card is about 1.4:1. Square items (the 50 mm World Hobby
      // Fair stickers) measure up to ~1.06 with their background and turning
      // them changes nothing, so they stay as they are, like round menko.
      if (!m || +m[2] <= +m[3] * 1.1) continue
      for (const c of primaries.filter((x) => x.image === m[1]))
        add('landscape main photo (turn upright in rotate.tsv, or crop)', `${c.id}  ${m[2]}x${m[3]}`)
    }
  }
}

// ---- shop searches ----
// The eBay and Mercari links are built from the set line, not stored, so no
// field check above ever looks at them. eBay needs every word to match, and a
// search that finds nothing fails silently. The query is the maker, the game
// and the character, plus a year and a short number on a pre-1993 card.
// This checks what the site actually builds, using the compiled buyQuery
// from the last build.
async function shopSearches() {
  const ssr = ROOT + '/dist-ssr/entry-server.js'
  if (!fs.existsSync(ssr)) {
    add('shop search: not checked', 'no build yet (run npm run build:web first)')
    return
  }
  const { buyQuery, shopName } = await import(require('url').pathToFileURL(ssr).href)
  if (!buyQuery) {
    add('shop search: not checked', 'the build does not export buyQuery; rebuild')
    return
  }
  const MONTH = /\b(January|February|March|April|May|June|July|August|September|October|November|December)\b/
  const COUNTRY = /\b(Japan|USA|UK|Britain|Italy|France|Germany|Spain|Argentina)\b/
  const NOISE = /\b(unnumbered|released|PSA \d|CGC \d|BGS \d|cards?\s*$)|[()\[\];…「」]/i
  for (const c of cards) {
    if (c.virtual || !c.setInfo || /^(No trading card release|No card identified)/.test(c.setInfo)) continue
    const q = buyQuery(c)
    const words = q.split(/\s+/).length
    // Pass the franchise: a group card is searched under it, not under every name.
    const name = shopName(c.character.replace(/\s*\(.*?\)/g, '').trim(), c.franchise)
    const why = []
    // Long names are fine (Exodia the Forbidden One); a long set part is not.
    if (words - name.split(/\s+/).length > 6) why.push(`${words} words`)
    if (words < 2) why.push('under 2 words')
    // The character's own name is not a month (May, of Pokémon).
    if (name && MONTH.test(q.replace(new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i'), ''))) why.push('a month')
    if (COUNTRY.test(q)) why.push('a country')
    if (NOISE.test(q) || (q.includes(':') && !name.includes(':'))) why.push('reader-only wording')
    if (!name || !q.toLowerCase().includes(name.toLowerCase())) why.push('no character name')
    // A 1 to 3 digit number on a pre-1993, non-Pokémon card should survive.
    // Fractions, product codes and run ranges are left out on purpose (see buyQuery):
    // sellers do not write them the way the set line does.
    const vintageNum =
      c.year < 1993 &&
      !/Pok[eé]mon/i.test(`${c.setInfo} ${c.franchise}`) &&
      !/shown:/i.test(c.setInfo) &&
      !/cards\s+\d+\s*[–—-]\s*\d+/i.test(c.setInfo)
    const n = vintageNum ? c.setInfo.split(/shown:/i)[0].match(/#\s*0*(\d{1,3})\b|\bNo\.\s*0*(\d{1,3})\b/i) : null
    if (n && !q.includes(`#${n[1] || n[2]}`)) why.push(`card number ${n[0].trim()} dropped`)
    if (why.length) add(`shop search: ${why[0].replace(/^\d+ words$/, 'too long').replace(/^card number .*/, 'card number dropped')}`, `${c.id}  [${why.join(', ')}]  "${q}"`)
  }
}

// ---- the built site ----
// Things that break without any error: a sitemap entry with no page behind
// it, a redirect to a card that was renamed, a link inside a page that leads
// nowhere, a card page with no data file for the client to load. These need
// the last build (dist); they are skipped if there isn't one.
// Cloudflare Pages allows 100 dynamic redirects (a :placeholder or *) and
// counts every rule below the first dynamic one as dynamic too, silently
// dropping whatever is past the limit. Keep dynamic rules at the end.
{
  let dyn = false, counted = 0
  for (const line of fs.readFileSync(ROOT + '/public/_redirects', 'utf8').split('\n')) {
    const src = line.trim().split(/\s+/)[0] || ''
    if (!src.startsWith('/')) continue
    const isDyn = /[:*]/.test(src)
    if (dyn && !isDyn) add('redirect: static rule below a dynamic one (move dynamic rules to the end)', line.trim())
    if (isDyn) dyn = true
    if (dyn) counted++
  }
  if (counted > 100) add('redirect: over the 100 dynamic-rule limit; rules past it are ignored', `${counted} counted as dynamic`)
}

function builtSite() {
  const D = ROOT + '/dist'
  if (!fs.existsSync(D + '/sitemap.xml')) return
  const ids = new Set(cards.map((c) => c.id))
  const page = (u) => fs.existsSync(D + u + (u.endsWith('/') ? 'index.html' : '')) || fs.existsSync(D + u + '/index.html')
  for (const [, u] of fs.readFileSync(D + '/sitemap.xml', 'utf8').matchAll(/<loc>https:\/\/fictionalrookiecards\.com([^<]*)<\/loc>/g))
    if (!page(u)) add('built site: sitemap page missing', u)
  for (const line of fs.readFileSync(ROOT + '/public/_redirects', 'utf8').split('\n')) {
    const to = line.trim().split(/\s+/)[1] || ''
    const m = to.match(/^\/cards\/([^/]+)\//)
    if (m && !ids.has(m[1])) add('built site: redirect to a missing card', line.trim())
  }
  // The same sum as src/lib/cardBundle.ts.
  const bundles = {}
  const inBundle = (id) => {
    let h = 0
    for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0
    const f = `${D}/card-data/${h % 512}.json`
    bundles[f] ??= fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {}
    return !!bundles[f][id]
  }
  for (const c of cards)
    if (!inBundle(c.id)) add('built site: card data file missing', c.id)
  const bad = new Map()
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory()) walk(dir + '/' + e.name)
      else if (e.name === 'index.html')
        for (const [, h] of fs.readFileSync(dir + '/' + e.name, 'utf8').matchAll(/href="(\/[^"#?]*)"/g))
          if (!h.startsWith('/assets') && !/\.\w+$/.test(h) && !page(h)) bad.set(h, dir.slice(D.length) + '/')
    }
  }
  walk(D)
  for (const [h, from] of bad) add('built site: link to a page that does not exist', `${h}  (from ${from})`)
}
builtSite()

// ---- faces ----
// Every card on a list gets the round face beside its name (Joe, 12 Dec
// 2026: "when we add a new addition ... add a new icon"). A new entry is
// flagged until it has one, made with scripts/images/heads.sh and checked by
// eye, or until heads.tsv says "none" because no face in the photo is usable.
// Pokémon are exempt: their face is the official Pokédex artwork.
function faces() {
  const heads = new Set(JSON.parse(fs.readFileSync(ROOT + '/src/data/heads.json', 'utf8')))
  const tsv = require('path').join(__dirname, 'images', 'heads.tsv')
  const none = new Set(
    fs.readFileSync(tsv, 'utf8').split('\n').filter((l) => /\tnone\s*$/.test(l)).map((l) => l.split('\t')[0]),
  )
  const sources = JSON.parse(fs.readFileSync(require('path').join(__dirname, 'images', 'head-sources.json'), 'utf8'))
  for (const c of cards) {
    if (c.virtual || /Pok[eé]mon/i.test(c.franchise) || heads.has(c.id) || none.has(c.id) || sources[c.id]) continue
    add('face: no headshot', `${c.id}${c.image ? '' : '  (no photo yet)'}`)
  }
}
faces()

// ---- search vocabulary (Joe, 13 Dec) ----
// Every franchise with more than five characters gets its teams, families
// and places in src/data/search-concepts.json, so a search for a group finds
// its members. A character in such a franchise that no group names is
// flagged, and so is a name in the vocabulary that no card carries.
function vocabulary() {
  const concepts = JSON.parse(fs.readFileSync(ROOT + '/src/data/search-concepts.json', 'utf8'))
  const named = new Set(
    Object.values(concepts)
      .flat()
      .flatMap((n) => (n.startsWith('@') ? cards.filter((c) => c.franchise === n.slice(1)).map((c) => c.character) : [n])),
  )
  const all = new Set(cards.map((c) => c.character))
  const byFranchise = new Map()
  for (const c of cards) {
    if (!c.categories.some((k) => k === 'rookies' || k === 'media' || k === 'tcg')) continue
    if (!byFranchise.has(c.franchise)) byFranchise.set(c.franchise, new Set())
    byFranchise.get(c.franchise).add(c.character)
  }
  for (const [f, people] of byFranchise) {
    if (people.size <= 5) continue
    for (const p of people) if (!named.has(p)) add('search: character in a big franchise with no group', `${f}: ${p}`)
  }
  for (const [k, v] of Object.entries(concepts)) for (const n of v) {
    // A franchise not on the site yet (Jak and Daxter) is allowed: it is waiting for its cards.
    if (n.startsWith('@')) continue
    if (!all.has(n)) add('search: vocabulary name with no card', `${k}: ${n}`)
  }
}
vocabulary()

/* Pages decide what to draw from the router's rendered match, not from the
   address bar, which runs ahead of or behind the page during a page change
   and flashed the wrong page for a frame (Joe, 13 Dec). Only the search box
   and the header may read the address, for behaviour, not for drawing. */
function addressReads() {
  const path = require('path')
  const ALLOWED = new Set(['components/SiteSearch.tsx', 'routes/__root.tsx'])
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [path.join(dir, e.name)] : [])
  for (const file of walk(ROOT + '/src')) {
    const rel = path.relative(ROOT + '/src', file)
    if (ALLOWED.has(rel)) continue
    const text = fs.readFileSync(file, 'utf8')
    text.split('\n').forEach((line, i) => {
      if (/resolvedLocation|\bs\.location\b|state\.location\b|useLocation\(|window\.location\.pathname/.test(line) && !/^\s*(\/\/|\*|\/\*)/.test(line))
        add('code: page drawn from the address bar', `${rel}:${i + 1}`)
    })
  }
}
addressReads()

// ---- report ----
shopSearches().then(report)
function report() {
let total = 0
for (const k of Object.keys(F).sort()) {
  const v = F[k]
  total += v.length
  console.log(`\n### ${k}  (${v.length})`)
  // AUDIT_ALL=1 lists every finding, not the first twelve.
  const shown = process.env.AUDIT_ALL ? v.length : 12
  v.slice(0, shown).forEach((l) => console.log('   ' + l))
  if (v.length > shown) console.log(`   ...and ${v.length - shown} more`)
}
console.log(`\n==== ${total} findings in ${Object.keys(F).length} categories, across ${cards.length} cards ====`)
}
