#!/usr/bin/env node
/**
 * Picks the next unposted card for today's social pillar and writes
 * socials/queue/YYYY-MM-DD_<cardId>/brief.json (plus a default copy.json scaffold).
 *
 * Usage:
 *   node socials/scripts/pick-card.mjs
 *   node socials/scripts/pick-card.mjs --pillar daily-catalogue|market-disagreement|newsjack
 *   node socials/scripts/pick-card.mjs --card <cardId>
 *   node socials/scripts/pick-card.mjs --date YYYY-MM-DD
 */

import { eligible, priorities, screenHook } from './editorial.mjs'
import { cta } from './short-review.mjs'
import { shortIntro } from './short-intro.mjs'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '../..')
const SOCIALS_DIR = path.join(ROOT, 'socials')

const config = JSON.parse(fs.readFileSync(path.join(SOCIALS_DIR, 'config.json'), 'utf8'))
const published = JSON.parse(fs.readFileSync(path.join(SOCIALS_DIR, 'published.json'), 'utf8'))
const cards = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps/web/src/data/cards.json'), 'utf8'))
const details = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps/web/src/data/card-details.json'), 'utf8'))
const hooks = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps/web/src/data/hooks.json'), 'utf8'))
const dailyPool = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps/web/src/data/daily-pool.json'), 'utf8'))
const disagreementsMd = fs.readFileSync(path.join(ROOT, 'MARKET-DISAGREEMENTS.md'), 'utf8')

// Curated card IDs that have explicit rulings in MARKET-DISAGREEMENTS.md
const MARKET_DISAGREEMENT_IDS = [
  'wonderwoman-1966-foldees',
  'bugs-bunny-1964-primrose',
  'spiderman-1966-donruss',
  'batman-1966-topps',
  'toy-story-1995-skybox',
  'shrek-2001-dart-flipcards',
  'anakin-skywalker-1999-topps',
  'daffy-duck-1964-primrose',
  'sylvester-1964-primrose',
  'elmer-fudd-1964-primrose',
  'yosemite-sam-1964-primrose',
  'mario-1981-amada-donkey-kong-menko',
  'wolverine-1979-ping-pong',
  'thanos-1984-ultra-figus-183',
]

function parseArgs(argv) {
  const args = {}
  for (let i = 2; i < argv.length; i++) {
    if (argv[i].startsWith('--')) {
      const key = argv[i].slice(2)
      const val = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true
      args[key] = val
    }
  }
  return args
}

function localDateString(d = new Date()) {
  const yyyy = d.getFullYear()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

function cardHasImage(card) {
  if (!card?.image || card.noCardReason) return false
  return fs.existsSync(path.join(ROOT, 'apps/web/public/cards', card.image))
}

function findDisagreementExcerpt(character) {
  if (!character) return null
  const lines = disagreementsMd.split('\n')
  const lower = character.toLowerCase()
  const idx = lines.findIndex((l) => l.toLowerCase().includes(lower))
  if (idx === -1) return null
  const start = Math.max(0, idx - 3)
  const end = Math.min(lines.length, idx + 12)
  return lines.slice(start, end).join('\n').trim()
}

function main() {
  const args = parseArgs(process.argv)
  const dateStr = typeof args.date === 'string' ? args.date : localDateString()
  const weekday = String(new Date(`${dateStr}T12:00:00`).getDay())
  const requested = typeof args.pillar === 'string'
    ? args.pillar
    : (config.weeklyPillarRotation[weekday] || 'daily-catalogue')

  const defaultPillar = requested === 'unresolved' ? 'daily-catalogue' : requested
  const cardsById = new Map(cards.map((c) => [c.id, c]))
  const usedIds = new Set(published.entries.map((e) => e.cardId))

  // Also avoid cards already sitting in socials/queue/
  const queueDir = path.join(SOCIALS_DIR, 'queue')
  if (fs.existsSync(queueDir)) {
    for (const dir of fs.readdirSync(queueDir)) {
      const m = dir.match(/^\d{4}-\d{2}-\d{2}_(.+)$/)
      if (m) usedIds.add(m[1])
    }
  }

  // Video drafts can also be made outside the daily queue.
  const drafted = JSON.parse(fs.readFileSync(path.join(SOCIALS_DIR, 'drafted-cards.json'), 'utf8'))
  for (const id of drafted) usedIds.add(id)
  const available = c => eligible(c, dateStr) && !usedIds.has(c.id) && cardHasImage(c) &&
    details[c.id]?.sources?.length >= 2
  let chosen
  if (typeof args.card === 'string') {
    chosen = cardsById.get(args.card)
    if (!eligible(chosen, dateStr) || !cardHasImage(chosen) || !(details[chosen.id]?.sources?.length >= 2)) {
      console.error('Card needs editorial review or is outside its seasonal window: ' + args.card)
      process.exit(1)
    }
  } else {
    const pool = [...priorities(dateStr),
      ...(defaultPillar === 'market-disagreement' ? MARKET_DISAGREEMENT_IDS : []), ...dailyPool]
    chosen = pool.map(id => cardsById.get(id)).find(available) ||
      cards.find(c => available(c) && hooks[c.id]) || cards.find(available)
  }

  if (!chosen) {
    console.error('No eligible unposted card found.')
    process.exit(1)
  }

  const pillar = screenHook(chosen.id, dateStr) ? 'newsjack' : defaultPillar
  if (args['preview-selection']) {
    console.log(JSON.stringify({ cardId: chosen.id, pillar }))
    return
  }
  const detail = details[chosen.id] || {}
  const hook = screenHook(chosen.id, dateStr) || hooks[chosen.id] || detail.funFacts?.[0] || detail.description || ''
  const imagePath = path.join(ROOT, 'apps/web/public/cards', chosen.image)
  const cardUrl = `${config.siteUrl}/cards/${chosen.id}/`
  const disagreementExcerpt = findDisagreementExcerpt(chosen.character)

  const bundleName = `${dateStr}_${chosen.id}`
  const bundleDir = path.join(queueDir, bundleName)
  fs.mkdirSync(bundleDir, { recursive: true })

  const brief = {
    bundleName,
    date: dateStr,
    pillar,
    status: 'draft',
    card: {
      id: chosen.id,
      character: chosen.character,
      franchise: chosen.franchise,
      year: chosen.year,
      estimatedYear: Boolean(chosen.estimatedYear),
      setInfo: chosen.setInfo,
      rawPriceUsd: chosen.rawPriceUsd || '—',
      rawMedian: chosen.rawMedian || null,
      rawSales: chosen.rawSales || null,
      priceBasis: chosen.priceBasis || 'none',
      psaPop: chosen.psaPop || null,
      note: chosen.note || '',
      noteKind: chosen.noteKind || 'none',
      mention: chosen.mention || null,
      credit: chosen.credit || null,
      image: chosen.image,
      imagePath,
      extraImages: (chosen.extraImages || []).map((ex) => ({
        file: ex.file,
        caption: ex.caption || '',
        path: path.join(ROOT, 'apps/web/public/cards', ex.file),
      })),
      cardUrl,
    },
    hook,
    description: detail.description || '',
    funFacts: detail.funFacts || [],
    estimatedValue: detail.estimatedValue || '',
    sources: detail.sources || [],
    disagreementExcerpt,
  }

  fs.writeFileSync(path.join(bundleDir, 'brief.json'), JSON.stringify(brief, null, 2) + '\n')

  const straight = (s) => String(s ?? '').replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/\u2014/g, ', ')
  const cleanHook = straight(hook)
  const cleanDesc = straight(detail.description || '')
  const cleanSet = straight(chosen.setInfo)

  // Build optional PSA pop scarcity line (e.g., "PSA has graded 1,903 copies, with 13 PSA 9s and zero PSA 10s.")
  let popLine = ''
  if (chosen.psaPop?.total) {
    const total = Number(chosen.psaPop.total).toLocaleString('en-US')
    const byGrade = chosen.psaPop.byGrade || {}
    const n10 = Number(byGrade['10'] || 0)
    const n9 = Number(byGrade['9'] || 0)
    if (n10 === 0 && n9 > 0) {
      popLine = `PSA has graded ${total} copies: ${n9} PSA 9s, zero PSA 10s.`
    } else if (n10 > 0) {
      popLine = `PSA has graded ${total} copies, with ${n10} PSA 10s.`
    } else {
      popLine = `PSA has graded ${total} copies.`
    }
  }

  // Generate clean baseline copy obeying .claude/skills/unslop/SKILL.md
  const yearLabel = chosen.estimatedYear ? `c. ${chosen.year}` : String(chosen.year)
  const priceLine = chosen.rawPriceUsd && chosen.rawPriceUsd !== '—'
    ? `Raw sales: ${chosen.rawPriceUsd.replace('–', 'to')}${chosen.rawSales ? ` across ${chosen.rawSales} sales` : ''}.`
    : 'No confirmed raw sale range is recorded yet.'

  // Lead directly with the hook (no dry filing label first)
  const xPost = [
    cleanHook,
    `${chosen.character}'s first card (${yearLabel}): ${cleanSet}.`,
    popLine || (chosen.noteKind === 'open' ? 'Still unresolved. Do you have a dated earlier issue?' : ''),
    cardUrl,
  ].filter(Boolean).join('\n\n')

  const igCaption = [
    cleanHook,
    '',
    `Card: ${cleanSet} (${yearLabel}).`,
    priceLine,
    popLine,
    chosen.noteKind === 'open' && chosen.note ? `\nStill unresolved: ${straight(chosen.note)}` : '',
    '',
    `Full record and sources: ${cardUrl}`,
  ].filter((l) => l !== null && l !== undefined && l !== '').join('\n').replace(/\n{3,}/g, '\n\n')

  // Lead with the card, then give priority to competing issues and collector evidence.
  const shortParts = [shortIntro(chosen)]
  const evidence = straight(chosen.mention?.text || chosen.note).split(/(?<=[.!?])\s+/)[0]
  const market = popLine || (chosen.rawSales && chosen.rawPriceUsd && chosen.rawPriceUsd !== '—'
    ? `Raw copies sold from ${chosen.rawPriceUsd.replace('–', 'to')}.` : '')
  for (const fact of [cleanHook, evidence, market, straight(detail.funFacts?.[0])]) {
    if (!fact || shortParts.length >= 4) continue
    const line = /[.!?]$/.test(fact) ? fact : fact + '.'
    if (shortParts.includes(line)) continue
    if ([...shortParts, line, cta].join(' ').split(/\s+/).length <= 60) shortParts.push(line)
  }
  shortParts.push(cta)
  const shortsScript = shortParts.join(' ')

  const redditTitle = chosen.noteKind === 'open'
    ? `Still unresolved: is this ${yearLabel} ${chosen.character} card the earliest licensed issue?`
    : `${chosen.character}'s earliest confirmed trading card, ${yearLabel}: ${cleanSet}`

  const redditBody = [
    `${cleanHook}`,
    '',
    `Card: ${cleanSet} (${yearLabel}).`,
    cleanDesc ? `Notes: ${cleanDesc}` : '',
    priceLine,
    popLine,
    chosen.noteKind === 'open' && chosen.note ? `\nOpen question: ${straight(chosen.note)}` : '',
    detail.sources?.length
      ? `\nSources:\n${detail.sources.map((s) => `- ${straight(s.label)}: ${s.url}`).join('\n')}`
      : '',
    `\nFull catalogue entry: ${cardUrl}`,
  ].filter(Boolean).join('\n')

  const copy = {
    x: {
      text: xPost,
      altText: `${chosen.character} first trading card: ${chosen.setInfo} (${yearLabel}).`,
    },
    instagram: {
      caption: igCaption,
      slides: [
        {
          kicker: `CATALOGUE ENTRY · ${yearLabel.toUpperCase()}`,
          headline: chosen.character,
          subline: hook,
        },
        {
          kicker: 'THE FIRST CARD',
          headline: chosen.setInfo,
          body: detail.description || hook,
        },
        {
          kicker: chosen.noteKind === 'open' ? 'STILL UNRESOLVED' : 'RECORD & MARKET',
          headline: chosen.noteKind === 'open'
            ? 'Open catalogue question'
            : (chosen.rawPriceUsd && chosen.rawPriceUsd !== '—' ? chosen.rawPriceUsd : 'UNPRICED'),
          body: chosen.noteKind === 'open' && chosen.note
            ? chosen.note
            : (detail.funFacts?.[0] || detail.estimatedValue || priceLine),
        },
        {
          kicker: 'THE RULE',
          headline: 'One published test. Disclosed working.',
          body: `Read the full entry, sources, and four-test rookie method at fictionalrookiecards.com/cards/${chosen.id}/`,
        },
      ],
    },
    youtubeShorts: {
      title: `${chosen.character}'s actual first trading card (${yearLabel})`,
      script: shortsScript,
    },
    reddit: {
      title: redditTitle,
      body: redditBody,
      autoPublish: false,
    },
  }

  fs.writeFileSync(path.join(bundleDir, 'copy.json'), JSON.stringify(copy, null, 2) + '\n')

  const postMd = [
    `# ${chosen.character} (${yearLabel}) — ${pillar}`,
    '',
    `- **Bundle:** \`${bundleName}\``,
    `- **Card ID:** \`${chosen.id}\``,
    `- **URL:** ${cardUrl}`,
    `- **Set:** ${chosen.setInfo}`,
    `- **Price:** ${chosen.rawPriceUsd || '—'}`,
    '',
    '## X Post',
    '```',
    copy.x.text,
    '```',
    '',
    '## Instagram Caption',
    '```',
    copy.instagram.caption,
    '```',
    '',
    '## YouTube Shorts Script',
    '```',
    copy.youtubeShorts.script,
    '```',
    '',
    '## Reddit Draft (Manual Post)',
    `**Title:** ${copy.reddit.title}`,
    '',
    copy.reddit.body,
    '',
  ].join('\n')

  fs.writeFileSync(path.join(bundleDir, 'post.md'), postMd)

  console.log(JSON.stringify({ bundleDir, bundleName, cardId: chosen.id, character: chosen.character, pillar }, null, 2))
}

main()
