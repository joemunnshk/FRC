// Writes a real HTML file for every card.
//
// Why: this is a single-page app on GitHub Pages, so /cards/<id> had no file
// behind it. The 404.html fallback made it RENDER for a person, but the server
// still answered 404 — so every one of the card pages was invisible to search
// engines, and sharing a link anywhere produced a blank preview. For a site
// whose whole value is its individual card pages, that is the difference
// between being findable and not existing.
//
// Each file carries the app exactly as the built index.html does, plus a head
// written for that card and a <noscript> copy of its facts so there is
// something to read without JavaScript. The app takes over on load.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')
const dist = join(root, 'dist')
const SITE = 'https://joemunnshk.github.io/FRC'

// The collection is stored in two files so the gallery does not have to
// download a card page's worth of prose for all 328 of them. Here they go
// back together: a prerendered page carries the whole entry.
const details = JSON.parse(readFileSync(join(root, 'src/data/card-details.json'), 'utf8'))
// The method page renders these too, from the same file.
const rules = JSON.parse(readFileSync(join(root, 'src/data/method-rules.json'), 'utf8'))
const cards = JSON.parse(readFileSync(join(root, 'src/data/cards.json'), 'utf8')).map((c) => ({
  ...c,
  ...details[c.id],
}))
const shell = readFileSync(join(dist, 'index.html'), 'utf8')

const esc = (s) =>
  String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;')

/** One sentence a search result or a link preview can show. */
function describe(c) {
  const bits = [`${c.character}'s first trading card`]
  if (c.setInfo) bits.push(c.setInfo.split(/\s+[—-]\s+/)[0].trim())
  if (c.year) bits.push(String(c.year))
  let s = bits.join(' · ')
  if (c.rawPriceUsd && c.rawPriceUsd !== '—') s += ` · ${c.rawPriceUsd}`
  return s.length > 180 ? s.slice(0, 177) + '…' : s
}

function head(c) {
  const title = `${c.character} (${c.year}) | Fictional Rookie Cards`
  const desc = describe(c)
  // Trailing slash: GitHub Pages serves cards/<id>/index.html and 301s the
  // slashless form to it. The canonical has to name the URL that answers 200,
  // not the one that redirects.
  const url = `${SITE}/cards/${c.id}/`
  /* The card's own photograph where there is one. The old fallback was
     favicon.svg, which almost no platform will render as a preview — the
     eleven entries without a photograph were being shared with no image at
     all. They get the site card instead.

     The card photographs are 5:7. Every platform crops an og:image to about
     1.91:1, which through a portrait card is a horizontal slice of its
     middle, so those pages ask for the square summary layout rather than the
     wide one. Only the site card, which is drawn at 1200x630, asks for wide. */
  const hasPhoto = Boolean(c.image)
  const img = hasPhoto ? `${SITE}/cards/${encodeURIComponent(c.image)}` : `${SITE}/og.jpg`
  const dims = hasPhoto
    ? [`<meta property="og:image:width" content="800" />`,
       `<meta property="og:image:height" content="1120" />`]
    : [`<meta property="og:image:width" content="1200" />`,
       `<meta property="og:image:height" content="630" />`]
  return [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(desc)}" />`,
    `<link rel="canonical" href="${esc(url)}" />`,
    `<meta property="og:type" content="article" />`,
    `<meta property="og:site_name" content="Fictional Rookie Cards" />`,
    `<meta property="og:title" content="${esc(title)}" />`,
    `<meta property="og:description" content="${esc(desc)}" />`,
    `<meta property="og:url" content="${esc(url)}" />`,
    `<meta property="og:image" content="${esc(img)}" />`,
    ...dims,
    `<meta property="og:image:alt" content="${esc(c.setInfo.slice(0, 120))}" />`,
    `<meta name="twitter:card" content="${hasPhoto ? 'summary' : 'summary_large_image'}" />`,
    `<meta name="twitter:title" content="${esc(title)}" />`,
    `<meta name="twitter:description" content="${esc(desc)}" />`,
    `<meta name="twitter:image" content="${esc(img)}" />`,
  ].join('\n    ')
}

/** Readable without JavaScript, and something for a crawler to index. */
function noscript(c) {
  const facts = (c.funFacts || []).map((f) => `<li>${esc(f)}</li>`).join('')
  return [
    '<noscript>',
    `<h1>${esc(c.character)}</h1>`,
    `<p>${esc(c.franchise)} · ${esc(c.year)}</p>`,
    `<p>${esc(c.setInfo)}</p>`,
    c.image ? `<img src="${SITE}/cards/${encodeURIComponent(c.image)}" alt="${esc(c.character)}" width="400" />` : '',
    `<p>${esc(c.description)}</p>`,
    facts ? `<ul>${facts}</ul>` : '',
    c.rawPriceUsd && c.rawPriceUsd !== '—' ? `<p>Estimated value: ${esc(c.rawPriceUsd)}</p>` : '',
    `<p>${esc(c.estimatedValue)}</p>`,
    '</noscript>',
  ].filter(Boolean).join('\n')
}

let written = 0
for (const c of cards) {
  const html = shell
    .replace(/<title>[^<]*<\/title>/, head(c))
    .replace('<div id="root"></div>', `<div id="root"></div>\n    ${noscript(c)}`)
  const dir = join(dist, 'cards', c.id)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'index.html'), html)
  written++
}

// The home page gets the same treatment, and a sitemap so the card pages are
// discoverable rather than merely reachable.
// Counted from the data at build time rather than typed in. It had been a
// hard-coded 245 for long enough that it shipped 75 short. This counts the
// entries that actually name a card, so the characters indexed with no card
// ever released are excluded from the claim.
//
// The test is setInfo, not noCardReason. noCardReason carries two different
// facts — "no card was ever made" and "a card exists but we have no
// photograph of it" — and testing it here under-counted the collection by
// six, because Knuckles, Shadow, Amy Rose, Paddington, Chloe and Sullivan
// all have cards named in their own set lines. Same rule as cardExists() in
// src/lib/cards.ts, which this script cannot import.
const NAMES_A_CARD = (c) => !/^(No trading card release|No card identified)/.test(c.setInfo)
const indexed = cards.filter(NAMES_A_CARD).length
const homeDesc =
  `The first trading card ever printed for ${indexed} fictional characters. Dated, sourced, priced from sold listings, and shown as it was printed.`
const homeHead = [
  `<title>Fictional Rookie Cards | The first card for every character</title>`,
  `<meta name="description" content="${esc(homeDesc)}" />`,
  `<link rel="canonical" href="${SITE}/" />`,
  `<meta property="og:type" content="website" />`,
  `<meta property="og:site_name" content="Fictional Rookie Cards" />`,
  `<meta property="og:title" content="Fictional Rookie Cards" />`,
  `<meta property="og:description" content="${esc(homeDesc)}" />`,
  `<meta property="og:url" content="${SITE}/" />`,
  `<meta property="og:image" content="${SITE}/og.jpg" />`,
  `<meta property="og:image:width" content="1200" />`,
  `<meta property="og:image:height" content="630" />`,
  `<meta property="og:image:alt" content="Fictional Rookie Cards — Mickey Mouse 1931, Popeye 1933, Superman 1940 and Charizard 1996" />`,
  `<meta name="twitter:card" content="summary_large_image" />`,
  `<meta name="twitter:title" content="Fictional Rookie Cards" />`,
  `<meta name="twitter:description" content="${esc(homeDesc)}" />`,
  `<meta name="twitter:image" content="${SITE}/og.jpg" />`,
].join('\n    ')

const home = shell.replace(/<title>[^<]*<\/title>/, homeHead)
writeFileSync(join(dist, 'index.html'), home)
writeFileSync(join(dist, '404.html'), home)

/* The three lists are paths now, not query strings, so each needs a real file
   on disk. GitHub Pages serves static files: a direct hit on /universe with
   nothing there answers 404, and the 404.html fallback renders the app for a
   person while still telling a crawler the page does not exist. Each gets its
   own title and description too, because "the first card in each universe" and
   "the first card of each game" are different pages and were competing for
   the same one before. */
const LISTS = [
  {
    path: '/universe',
    title: 'Universe firsts | Fictional Rookie Cards',
    desc: 'The single earliest trading card in each universe. One card for Disney, one for Marvel, one for Star Wars, dated and sourced.',
  },
  {
    path: '/tcg',
    title: 'First cards of every trading card game | Fictional Rookie Cards',
    desc: 'The first card printed for each trading card game, from Magic and Pokemon to Yu-Gi-Oh and Digimon, with dates and sold prices.',
  },
  {
    path: '/pokemon',
    title: 'Every Pokemon card first | Fictional Rookie Cards',
    desc: 'The first card for each Pokemon in the database, from the 1996 CoroCoro Pikachu onward, with dates and sold prices.',
  },
  {
    path: '/rookies',
    title: 'Rookie cards | Fictional Rookie Cards',
    desc: `The first trading card ever printed for ${indexed} fictional characters, dated, sourced and shown as it was printed.`,
    canonical: '/',
  },
]

for (const list of LISTS) {
  for (const view of ['', '/checklist']) {
    const url = `${list.path}${view}`
    const title = view ? list.title.replace(' | ', ' checklist | ') : list.title
    const canonical = view ? url : (list.canonical ?? url)
    const head = [
      `<title>${esc(title)}</title>`,
      `<meta name="description" content="${esc(list.desc)}" />`,
      `<link rel="canonical" href="${SITE}${canonical}${canonical === '/' ? '' : '/'}" />`,
      `<meta property="og:type" content="website" />`,
      `<meta property="og:site_name" content="Fictional Rookie Cards" />`,
      `<meta property="og:title" content="${esc(title)}" />`,
      `<meta property="og:description" content="${esc(list.desc)}" />`,
      `<meta property="og:url" content="${SITE}${url}/" />`,
      `<meta property="og:image" content="${SITE}/og.jpg" />`,
      `<meta name="twitter:card" content="summary_large_image" />`,
      `<meta name="twitter:title" content="${esc(title)}" />`,
      `<meta name="twitter:description" content="${esc(list.desc)}" />`,
      `<meta name="twitter:image" content="${SITE}/og.jpg" />`,
    ].join('\n    ')
    mkdirSync(join(dist, url.slice(1)), { recursive: true })
    writeFileSync(join(dist, url.slice(1), 'index.html'), shell.replace(/<title>[^<]*<\/title>/, head))
  }
}
/* The home page is the rookies gallery, so /checklist is its checklist. */
mkdirSync(join(dist, 'checklist'), { recursive: true })
writeFileSync(
  join(dist, 'checklist', 'index.html'),
  shell.replace(
    /<title>[^<]*<\/title>/,
    [
      `<title>Rookie cards checklist | Fictional Rookie Cards</title>`,
      `<meta name="description" content="${esc(homeDesc)}" />`,
      `<link rel="canonical" href="${SITE}/checklist/" />`,
    ].join('\n    '),
  ),
)

// The method page explains how the collection was built; it is the page that
// makes the "Still unresolved" notes read as rigour rather than confusion, so
// it gets a real head of its own too.
const methodDesc =
  'How Fictional Rookie Cards decides what counts as a first card, where the prices come from, and what it is still unsure about.'
const methodHead = [
  `<title>How this was built | Fictional Rookie Cards</title>`,
  `<meta name="description" content="${esc(methodDesc)}" />`,
  `<link rel="canonical" href="${SITE}/method/" />`,
  `<meta property="og:type" content="article" />`,
  `<meta property="og:site_name" content="Fictional Rookie Cards" />`,
  `<meta property="og:title" content="How this was built" />`,
  `<meta property="og:description" content="${esc(methodDesc)}" />`,
  `<meta property="og:url" content="${SITE}/method/" />`,
  `<meta property="og:image" content="${SITE}/og.jpg" />`,
  `<meta property="og:image:width" content="1200" />`,
  `<meta property="og:image:height" content="630" />`,
  `<meta property="og:image:alt" content="Fictional Rookie Cards — Mickey Mouse 1931, Popeye 1933, Superman 1940 and Charizard 1996" />`,
  `<meta name="twitter:card" content="summary_large_image" />`,
  `<meta name="twitter:title" content="How this was built" />`,
  `<meta name="twitter:description" content="${esc(methodDesc)}" />`,
  `<meta name="twitter:image" content="${SITE}/og.jpg" />`,
].join('\n    ')
mkdirSync(join(dist, 'method'), { recursive: true })
/* The method page is the one page that justifies the rest, and until now it
   shipped nothing at all without JavaScript — every card page carries a
   noscript copy of its facts and this one carried none. The four tests are
   what the masthead link promises and what a crawler most wants, so they go
   in, read from the same method-rules.json the page itself renders rather
   than transcribed beside it. The surrounding prose is still JavaScript-only. */
const methodNoscript = [
  '<noscript>',
  '<h1>How this was built</h1>',
  `<p>${esc(rules.lede)}</p>`,
  '<h2>What counts as a rookie card</h2>',
  `<p>${esc(rules.intro)}</p>`,
  '<ol>',
  ...rules.tests.map((t) => `<li><strong>${esc(t.title)}</strong> ${esc(t.body)}</li>`),
  '</ol>',
  `<p><a href="${SITE}/">Browse all ${cards.length} cards</a></p>`,
  '</noscript>',
].join('\n    ')

writeFileSync(
  join(dist, 'method', 'index.html'),
  shell
    .replace(/<title>[^<]*<\/title>/, methodHead)
    .replace('<div id="root"></div>', `<div id="root"></div>\n    ${methodNoscript}`),
)

/* The contribute page only exists when there is somewhere for a submission to
   go, and that is decided by one constant in src/lib/submit.ts. Read it here
   rather than keeping a second switch in sync: a prerendered page for a route
   that renders "not open yet" is a dead end for a crawler to find. */
const submitSrc = readFileSync(join(root, 'src/lib/submit.ts'), 'utf8')
const submissionsOpen = [/TALLY_FORM_ID\s*:\s*string\s*=\s*'([^']*)'/, /SUBMIT_ENDPOINT\s*:\s*string\s*=\s*'([^']*)'/]
  .some((re) => (submitSrc.match(re)?.[1] ?? '') !== '')

if (submissionsOpen) {
  const contributeDesc =
    'Send a correction, a missing card, or a photograph. Evidence required: a link, a scan, or the card in your hand.'
  const contributeHead = [
    '<title>Send a correction | Fictional Rookie Cards</title>',
    `<meta name="description" content="${esc(contributeDesc)}" />`,
    `<link rel="canonical" href="${SITE}/contribute/" />`,
    '<meta property="og:type" content="website" />',
    '<meta property="og:title" content="Send a correction | Fictional Rookie Cards" />',
    `<meta property="og:description" content="${esc(contributeDesc)}" />`,
    `<meta property="og:url" content="${SITE}/contribute/" />`,
    `<meta property="og:image" content="${SITE}/og.jpg" />`,
    '<meta name="twitter:card" content="summary_large_image" />',
    '<meta name="twitter:title" content="Send a correction | Fictional Rookie Cards" />',
    `<meta name="twitter:description" content="${esc(contributeDesc)}" />`,
  ].join('\n    ')
  mkdirSync(join(dist, 'contribute'), { recursive: true })
  writeFileSync(
    join(dist, 'contribute', 'index.html'),
    shell.replace(/<title>[^<]*<\/title>/, contributeHead),
  )
}

const today = new Date().toISOString().slice(0, 10)
const urls = [
  `  <url><loc>${SITE}/</loc><lastmod>${today}</lastmod><priority>1.0</priority></url>`,
  `  <url><loc>${SITE}/method/</loc><lastmod>${today}</lastmod><priority>0.8</priority></url>`,
  // The lists. Checklist views are the same cards in a table, so they are
  // left out rather than offered to a crawler as separate pages.
  `  <url><loc>${SITE}/universe/</loc><lastmod>${today}</lastmod><priority>0.9</priority></url>`,
  `  <url><loc>${SITE}/tcg/</loc><lastmod>${today}</lastmod><priority>0.9</priority></url>`,
  `  <url><loc>${SITE}/pokemon/</loc><lastmod>${today}</lastmod><priority>0.9</priority></url>`,
]
  .concat(
    submissionsOpen
      ? [`  <url><loc>${SITE}/contribute/</loc><lastmod>${today}</lastmod><priority>0.5</priority></url>`]
      : [],
  )
  .concat(cards.map((c) => `  <url><loc>${SITE}/cards/${c.id}/</loc><lastmod>${today}</lastmod></url>`))
writeFileSync(join(dist, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`)
writeFileSync(join(dist, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`)

console.log(
  `prerendered ${written} card pages, home page, sitemap (${urls.length} urls) and robots.txt`,
)
