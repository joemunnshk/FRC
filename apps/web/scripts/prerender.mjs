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
import { copyFileSync, readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, rmSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { publishImages } from './publish-images.mjs'
import { checkFileBudget } from './file-budget.mjs'
import { faceSheets } from './face-sheets.mjs'
import { createHash } from 'node:crypto'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')
const dist = join(root, 'dist')
const SITE = 'https://fictionalrookiecards.com'
const hashes = JSON.parse(readFileSync(join(root, 'src/data/bundle-hashes.json'), 'utf8'))
const imagePaths = JSON.parse(readFileSync(join(root, 'src/data/image-paths.json'), 'utf8'))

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
/** The site's base path, as vite.config.ts sets it. */
const BASE = ''

const shell = readFileSync(join(dist, 'index.html'), 'utf8')
/* The renderer is a browser build (see vite.ssg.config.ts), so it expects a
   window to exist. It only reads window.origin, and only to decide what a
   relative URL resolves against. Nothing else in the app touches the DOM
   while rendering: effects do not run under renderToString. `document` is
   deliberately left undefined, which is what keeps the router from reaching
   for browser history instead of the memory history it is handed. */
globalThis.window ??= {
  origin: SITE,
  // The gallery reads this at module scope to start fetching the prose chunk
  // early when a ?card= link is opened. There is no such link here.
  location: { search: '', href: `${SITE}/`, pathname: '/' },
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  addEventListener() {},
  removeEventListener() {},
}

/* The app, compiled for the server by `vite build --ssr`. Every page below
   is rendered through this and written into the shell, so a deployed page is
   the real page rather than an empty div waiting for 132KB of JavaScript.
   The browser hydrates what is already there. */
const { render, cardBundle, franchisePages, headSrc, picturesIn } = await import(pathToFileURL(join(root, 'dist-ssr/entry-server.js')).href)

/**
 * The rendered app, in the shell, with the page's own head.
 *
 * The URL passed in is the site-relative one. The router is built with
 * basepath from vite.config.ts, so the memory history it reads has to carry it
 * or nothing matches and the render comes back as an empty string with no
 * error of any kind.
 */
// Cache only React markup. Rebuild document metadata, script URLs and
// bundle versions every time, even when a card's content is unchanged.
const cacheDir = join(root, 'node_modules/.tmp/card-markup')
mkdirSync(cacheDir, { recursive: true })
const digest = data => createHash('sha256').update(data).digest('hex')
const inputs = readdirSync(join(root, 'src'), { recursive: true }).filter(name =>
  /\.tsx?$/.test(name) || (/\.json$/.test(name) && !/\/(cards|card-details|hooks|bundle-hashes)\.json$/.test(name)))
const revision = digest([...inputs.sort(), '../../../package-lock.json', '../package.json', '../vite.ssg.config.ts', '../vite.config.ts', '../scripts/prerender.mjs']
  .map(name => digest(readFileSync(join(root, 'src', name)))).join('') + process.version)
const entries = Object.assign({}, ...hashes.map((_, i) =>
  JSON.parse(readFileSync(join(root, 'node_modules/.tmp/card-data', i + '.json'), 'utf8'))))
let reused = 0
const firstImages = {}
async function page(url, head, id) {
  /* The router serves every page at its trailing-slash address and
     redirects the bare one. A redirect renders as an empty string, so
     /cards/x (no slash) shipped 1,898 card pages with nothing in them for a
     day before anyone looked (12 Dec 2026). Always ask for the slash form. */
  const path = url.split('?')[0]
  const slashed = path.endsWith('/') ? url : url.replace(path, path + '/')
  const file = id && join(cacheDir, id + '.json')
  const key = id && digest(revision + JSON.stringify(entries[id]))
  let html
  if (file && !process.env.FRC_NO_CACHE && existsSync(file)) {
    try {
      const cached = JSON.parse(readFileSync(file, 'utf8'))
      if (cached.key === key && digest(cached.html) === cached.hash) {
        html = cached.html
        reused++
      }
    } catch { /* Rebuild interrupted writes. */ }
  }
  const hit = !!html
  if (!html) html = await render(`${BASE}${slashed}`.replace(/\/{2,}/g, '/'))
  if (html.length < 2000) throw new Error(`prerender: ${url} rendered almost nothing (${html.length} chars)`)
  if (!hit && file && !process.env.FRC_NO_CACHE && !html.includes('<!--$!-->')) {
    const value = JSON.stringify({ key, html, hash: digest(html) })
    writeFileSync(file, value)
  }
  if (/^\/(?:rookies\/|franchise\/|universe\/|tcg\/|pokemon\/)?$/.test(slashed)) firstImages[slashed] = picturesIn(html)
  // Every head here brings its own <title>. The shell's placeholder title,
  // which sits under the marker, came along as well, so every page had two
  // and a crawler could take the generic one.
  return shell
    .replace(/\s*<title>[^<]*<\/title>/, '')
    .replace('<!--head-->', head)
    .replace('<div id="root"></div>', `<div id="root" data-path="${slashed}">${html}</div>`)
}

/* The shell is read from dist/index.html and then that same file is
   overwritten with the home page's full head. Every injection below replaces
   only the <title> element, so running this script twice over an
   already-prerendered dist leaves the home page's canonical, description and
   twelve og tags in place underneath the new ones: two canonicals on all 333
   card pages, each half-claiming to be the home page. vite build empties the
   directory first, which is the only reason this has never happened. Fail
   loudly rather than corrupt quietly. */
if (shell.includes('rel="canonical"')) {
  throw new Error('dist/index.html is already prerendered. Run vite build first.')
}

const esc = (s) =>
  String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;')

/** The set name on its own, without the caption, grade and country. */
const setName = (c) => (c.setInfo || '').split(/\s+[—-]\s+/)[0].trim()

/** Whether this entry names a card at all. */
const NAMES_A_CARD = (c) => !/^(No trading card release|No card identified)/.test(c.setInfo || '')

/** Cut at a word, never mid-token, and never mid-price. */
function clip(s, limit) {
  if (s.length <= limit) return s
  const cut = s.slice(0, limit)
  return cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:·]$/, '') + '…'
}

/**
 * One sentence a search result or a link preview can show.
 *
 * This used to be the record's fields joined with middle dots: no verb, a
 * shape Google discards and rewrites from the page text, which pre-JavaScript
 * was a noscript block. It also produced two descriptions that contradicted
 * their own page, promising a first trading card and then saying none exists.
 * A sentence now, leading with the character and the set, because that is the
 * vocabulary of the search that should find this page.
 */
function describe(c) {
  if (!NAMES_A_CARD(c)) {
    return clip(`${c.character} has no identified first trading card. ${c.noCardReason || ''}`.trim(), 155)
  }
  // A stand-in is not the character's first card, so its page must not say so:
  // ordinary-only cards stand in for an oddball, cards-only ones for a sticker.
  if (c.estimatedYear) return clip(`${c.character}’s provisional first card is ${setName(c)}. The release wave is unconfirmed.`, 155)
  if (c.categories?.includes('pokemon-tcg')) return clip(`${c.character}’s first Pokémon Card Game card is ${setName(c)}.`, 155)
  if (c.categories?.includes('related-only') || (c.franchise === 'Pokémon' && c.categories?.includes('starring-only'))) return clip(`${c.character} appears on ${setName(c)}.`, 155)
  const kind = (c.categories || []).includes('ordinary-only')
    ? 'first standard trading card'
    : (c.categories || []).includes('cards-only') && !(c.categories || []).includes('rookies')
      ? 'first card that is not a sticker'
      : 'first trading card'
  // Most set lines already carry the year; saying it twice read as a typo.
  const set = setName(c)
  const lead = `${c.character}'s ${kind}: ${set}${set.includes(String(c.year)) ? '' : `, ${c.year}`}.`
  const price = c.rawPriceUsd && c.rawPriceUsd !== '—' ? ` Sold copies ${c.rawPriceUsd}.` : ''
  // The entry's own opening sentence, where there is room for it. It is
  // written prose; the two facts above are a list.
  const first = (c.description || '').match(/^.*?[.!?](?=\s|$)/)?.[0] ?? ''
  const base = lead + price
  return base.length + 1 + first.length <= 155 ? `${base} ${first}` : clip(base, 155)
}

/** A Pokémon entry with a named first card but no photograph yet. */
const isThinPokemon = (c) => (c.categories || []).some((k) => k === 'pokemon' || k === 'pokemon-tcg') && !c.image

/** The card's own wide link preview (scripts/sharecards.py), or null. The hash
    changes when the image does, so link previews fetch it again. */
function shareImage(id) {
  const file = join(dist, 'share', `${id}.jpg`)
  if (!existsSync(file)) return null
  return `${SITE}/share/${id}.jpg?v=${createHash('md5').update(readFileSync(file)).digest('hex').slice(0, 8)}`
}

function head(c) {
  /* Character and year first: that is what the page is about and what gets
     read in a tab. The set earns the next slot, because "1931 Wills Cinema
     Stars Mickey Mouse" is how a collector types this card and none of those
     words were in the title. The old form is the fallback where the set
     pushes it past the length a result shows. */
  const yearLabel = c.estimatedYear ? `${c.year}?` : c.year
  const withSet = `${c.character} (${yearLabel}) — ${setName(c)} | FRC`
  const title =
    NAMES_A_CARD(c) && withSet.length <= 62
      ? withSet
      : `${c.character} (${yearLabel}) | Fictional Rookie Cards`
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
  /* What the picture shows, not which set it belongs to. This was setInfo
     sliced to 120 characters, which on Mickey read as a catalogue line and
     described nothing. It was also the one unguarded field access in here,
     and would have taken the whole build down on a card without a setInfo. */
  const share = shareImage(c.id)
  const imgAlt = hasPhoto
    ? `${c.character}'s card: ${setName(c)}, ${c.year}`
    : 'Fictional Rookie Cards'
  const path = 'cards/' + c.image
  const photo = imagePaths.local[path] ? SITE + '/' + imagePaths.local[path]
    : (imagePaths.origin || SITE) + '/' + (imagePaths.aliases[path] ?? path)
  const img = share ?? (hasPhoto ? photo : `${SITE}/og.jpg?v=2`)
  const dims = hasPhoto && !share
    ? [`<meta property="og:image:width" content="800" />`,
       `<meta property="og:image:height" content="1120" />`]
    : [`<meta property="og:image:width" content="1200" />`,
       `<meta property="og:image:height" content="630" />`]
  return [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(desc)}" />`,
    `<link rel="canonical" href="${esc(url)}" />`,
    /* The page fetches its own detail file before it can draw (see
       src/lib/cardDetails.ts). Asked for here, it downloads alongside the
       scripts instead of after them. crossorigin matches fetch()'s mode, or
       the browser fetches it twice. */
    `<link rel="preload" href="${BASE}/card-data/${cardBundle(c.id)}.json?v=${hashes[cardBundle(c.id)]}" as="fetch" crossorigin="anonymous" />`,
    `<meta property="og:type" content="article" />`,
    `<meta property="og:site_name" content="Fictional Rookie Cards" />`,
    `<meta property="og:title" content="${esc(title)}" />`,
    `<meta property="og:description" content="${esc(desc)}" />`,
    `<meta property="og:url" content="${esc(url)}" />`,
    `<meta property="og:image" content="${esc(img)}" />`,
    ...dims,
    `<meta property="og:image:alt" content="${esc(imgAlt)}" />`,
    `<meta name="twitter:card" content="${hasPhoto && !share ? 'summary' : 'summary_large_image'}" />`,
    `<meta name="twitter:title" content="${esc(title)}" />`,
    `<meta name="twitter:description" content="${esc(desc)}" />`,
    `<meta name="twitter:image" content="${esc(img)}" />`,
    `<meta name="twitter:image:alt" content="${esc(imgAlt)}" />`,
    `<meta property="og:locale" content="en_GB" />`,
    `<script type="application/ld+json">${JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Fictional Rookie Cards', item: `${SITE}/` },
        { '@type': 'ListItem', position: 2, name: `${c.character} (${c.year})`, item: url },
      ],
    }).replace(/</g, '\\u003c')}</script>`,
    /* What the page is about, spelled out for search engines and AI answers:
       the character, and the card as a printed work with its year. Without
       it a machine has to infer from the prose which of the names on the
       page is the subject (Joe, 15 Dec 2026). */
    `<script type="application/ld+json">${JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      url,
      name: title,
      description: desc,
      inLanguage: 'en-GB',
      isPartOf: { '@type': 'WebSite', name: 'Fictional Rookie Cards', url: `${SITE}/` },
      about: { '@type': 'Thing', name: c.character, ...(c.franchise ? { description: `A character from ${c.franchise}` } : {}) },
      ...(NAMES_A_CARD(c)
        ? {
            mainEntity: {
              '@type': 'CreativeWork',
              genre: 'Trading card',
              name: setName(c).split(/;\s*shown:/i)[0],
              about: { '@type': 'Thing', name: c.character },
              dateCreated: String(c.year),
              ...(hasPhoto ? { image: img } : {}),
            },
          }
        : {}),
    }).replace(/</g, '\\u003c')}</script>`,
  ].join('\n    ')
}

/* The <noscript> copy of a card's facts that used to live here is gone, and
   so is the one on the method page. Both existed because the deployed page
   was an empty div: a reader with JavaScript off got a black screen, so the
   facts were written out a second time in a block that only they would see.
   Every page is now rendered through entry-server.tsx at build time, so what
   they get is the page. Two copies of the same prose in one document is a
   duplicate-content signal and another thing to keep in step.

   What survives from that arrangement is the thing it was reaching for: the
   home page ships 298 real anchors to card pages, and a card page ships 20,
   without a line of markup written by hand.
*/

let written = 0
for (const c of cards) {
  let html = await page(`/cards/${c.id}`, head(c), c.id)
  /* A Pokémon entry whose first card is named but not yet photographed is a
     thin page to a search engine. It stays reachable and followable, but is
     kept out of the index and the sitemap until it has a photograph. */
  if (isThinPokemon(c))
    html = html.replace(/<meta name="robots" content="[^"]*" \/>/, '<meta name="robots" content="noindex, follow" />')
  const dir = join(dist, 'cards', c.id)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'index.html'), html)
  written++
}

console.log('Reused', reused, 'prerendered card pages')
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
// src/lib/cards.ts, which this script cannot import. NAMES_A_CARD is defined
// once, up beside describe(), rather than a third time here.
// Characters, not entries: the Rookies and Pokémon lists hold one entry per
// character. Stand-ins, TCG-only alternates, games and franchise firsts are
// other cards for something already counted, or not characters at all.
const indexed = cards.filter((c) => NAMES_A_CARD(c) && (c.categories || []).some((k) => k === 'rookies' || k === 'pokemon')).length
const homeDesc =
  `The first trading card ever printed for ${indexed} fictional characters. Dated, sourced, priced from sold listings, and shown as it was printed.`
/* The site's own accounts, read from src/lib/social.ts so there is one list. */
const sameAs = [...readFileSync(join(root, 'src', 'lib', 'social.ts'), 'utf8').matchAll(/'(https:\/\/[^']+)'/g)].map((m) => m[1])
const homeHead = [
  `<title>Fictional Rookie Cards | The first card for every character</title>`,
  `<meta name="description" content="${esc(homeDesc)}" />`,
  `<link rel="canonical" href="${SITE}/" />`,
  `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'WebSite', name: 'Fictional Rookie Cards', url: `${SITE}/`, description: homeDesc })}</script>`,
  `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'Organization', name: 'Fictional Rookie Cards', url: `${SITE}/`, logo: `${SITE}/apple-touch-icon.png`, email: 'joe@fictionalrookiecards.com', sameAs })}</script>`,
  `<meta property="og:type" content="website" />`,
  `<meta property="og:site_name" content="Fictional Rookie Cards" />`,
  `<meta property="og:title" content="Fictional Rookie Cards" />`,
  `<meta property="og:description" content="${esc(homeDesc)}" />`,
  `<meta property="og:url" content="${SITE}/" />`,
  `<meta property="og:image" content="${SITE}/og.jpg?v=2" />`,
  `<meta property="og:image:width" content="1200" />`,
  `<meta property="og:image:height" content="630" />`,
  `<meta property="og:image:alt" content="Fictional Rookie Cards: Mickey Mouse 1931, Superman 1940, Luke Skywalker 1977 and Blue-Eyes White Dragon 1998" />`,
  `<meta name="twitter:card" content="summary_large_image" />`,
  `<meta name="twitter:title" content="Fictional Rookie Cards" />`,
  `<meta name="twitter:description" content="${esc(homeDesc)}" />`,
  `<meta name="twitter:image" content="${SITE}/og.jpg?v=2" />`,
].join('\n    ')

/* A list page draws its first 60 cards and a Show more button. The links to
   the rest go in a noscript block, so a crawler still finds every card and a
   reader without JavaScript can still reach them. */
const withEveryLink = (html, category) => {
  const rest = cards.filter(
    (c) => (c.categories || []).includes(category) && !html.includes(`/cards/${c.id}/"`),
  )
  if (!rest.length) return html
  const links = rest.map((c) => `<li><a href="/cards/${c.id}/">${esc(c.character)} (${c.year})</a></li>`).join('')
  const at = html.lastIndexOf('</body>')
  if (at < 0) throw new Error('prerender: no </body> to put the list links before')
  return `${html.slice(0, at)}<noscript><h2>More first cards</h2><ul>${links}</ul></noscript>${html.slice(at)}`
}

const home = withEveryLink(await page('/', homeHead), 'rookies')
writeFileSync(join(dist, 'index.html'), home)
/* The 404 page is the home page: GitHub Pages serves it with a real 404
   status for any path with no file behind it, so a mistyped URL lands on the
   collection rather than on GitHub's own error page. */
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
    path: '/franchise',
    title: 'Franchise firsts | Fictional Rookie Cards',
    desc: 'The single earliest trading card in each franchise. One card for Disney, one for Marvel, one for Star Wars, dated and sourced.',
  },
  {
    path: '/tcg',
    title: 'First cards of every trading card game | Fictional Rookie Cards',
    desc: 'The first card printed for each trading card game, from Magic and Pokemon to Yu-Gi-Oh and Digimon, with dates and sold prices.',
  },
  {
    path: '/pokemon',
    title: 'The first card of every Pokémon | Fictional Rookie Cards',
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
  // The checklist view was removed (Joe, 12 Dec 2026); _redirects sends its
  // old addresses to the gallery.
  {
    const url = list.path
    const title = list.title
    const desc = list.desc
    const canonical = list.canonical ?? url
    const head = [
      `<title>${esc(title)}</title>`,
      `<meta name="description" content="${esc(desc)}" />`,
      `<link rel="canonical" href="${SITE}${canonical}${canonical === '/' ? '' : '/'}" />`,
      `<meta property="og:type" content="website" />`,
      `<meta property="og:site_name" content="Fictional Rookie Cards" />`,
      `<meta property="og:title" content="${esc(title)}" />`,
      `<meta property="og:description" content="${esc(desc)}" />`,
      `<meta property="og:url" content="${SITE}${url}/" />`,
      `<meta property="og:image" content="${SITE}/og.jpg?v=2" />`,
      `<meta name="twitter:card" content="summary_large_image" />`,
      `<meta name="twitter:title" content="${esc(title)}" />`,
      `<meta name="twitter:description" content="${esc(desc)}" />`,
      `<meta name="twitter:image" content="${SITE}/og.jpg?v=2" />`,
    ].join('\n    ')
    mkdirSync(join(dist, url.slice(1)), { recursive: true })
    writeFileSync(join(dist, url.slice(1), 'index.html'), withEveryLink(await page(url, head), url.slice(1)))
  }
}

// The method page explains how the collection was built; it is the page that
// makes the "Still unresolved" notes read as rigour rather than confusion, so
// it gets a real head of its own too.
const methodDesc =
  'How Fictional Rookie Cards decides what counts as a first card, where the prices come from, and what it is still unsure about.'
const methodHead = [
  `<title>Definition of a rookie card | Fictional Rookie Cards</title>`,
  `<meta name="description" content="${esc(methodDesc)}" />`,
  `<link rel="canonical" href="${SITE}/method/" />`,
  `<meta property="og:type" content="article" />`,
  `<meta property="og:site_name" content="Fictional Rookie Cards" />`,
  `<meta property="og:title" content="Definition of a rookie card" />`,
  `<meta property="og:description" content="${esc(methodDesc)}" />`,
  `<meta property="og:url" content="${SITE}/method/" />`,
  `<meta property="og:image" content="${SITE}/og.jpg?v=2" />`,
  `<meta property="og:image:width" content="1200" />`,
  `<meta property="og:image:height" content="630" />`,
  `<meta property="og:image:alt" content="Fictional Rookie Cards: Mickey Mouse 1931, Superman 1940, Luke Skywalker 1977 and Blue-Eyes White Dragon 1998" />`,
  `<meta name="twitter:card" content="summary_large_image" />`,
  `<meta name="twitter:title" content="Definition of a rookie card" />`,
  `<meta name="twitter:description" content="${esc(methodDesc)}" />`,
  `<meta name="twitter:image" content="${SITE}/og.jpg?v=2" />`,
].join('\n    ')
mkdirSync(join(dist, 'method'), { recursive: true })
/* The method page is the one page that justifies the rest, and until now it
   shipped nothing at all without JavaScript — every card page carries a
   noscript copy of its facts and this one carried none. The four tests are
   what the masthead link promises and what a crawler most wants, so they go
   in, read from the same method-rules.json the page itself renders rather
   than transcribed beside it. The surrounding prose is still JavaScript-only. */
// (method noscript removed; see the note above)

writeFileSync(join(dist, 'method', 'index.html'), await page('/method', methodHead))

/* The contribute page only exists when there is somewhere for a submission to
   go, and that is decided by one constant in src/lib/submit.ts. Read it here
   rather than keeping a second switch in sync: a prerendered page for a route
   that renders "not open yet" is a dead end for a crawler to find. */
const submitSrc = readFileSync(join(root, 'src/lib/submit.ts'), 'utf8')
const submissionsOpen = [/TALLY_FORM_ID\s*:\s*string\s*=\s*'([^']*)'/, /SUBMIT_ENDPOINT\s*:\s*string\s*=\s*'([^']*)'/]
  .some((re) => (submitSrc.match(re)?.[1] ?? '') !== '')

if (submissionsOpen) {
  const contributeDesc =
    'Send a correction or a suggestion: a fix, a missing card, or a photograph. Evidence required: a link, a scan, or the card in your hand.'
  const contributeHead = [
    '<title>Send correction/suggestion | Fictional Rookie Cards</title>',
    `<meta name="description" content="${esc(contributeDesc)}" />`,
    `<link rel="canonical" href="${SITE}/contribute/" />`,
    '<meta property="og:type" content="website" />',
    '<meta property="og:title" content="Send correction/suggestion | Fictional Rookie Cards" />',
    `<meta property="og:description" content="${esc(contributeDesc)}" />`,
    `<meta property="og:url" content="${SITE}/contribute/" />`,
    `<meta property="og:image" content="${SITE}/og.jpg?v=2" />`,
    '<meta name="twitter:card" content="summary_large_image" />',
    '<meta name="twitter:title" content="Send correction/suggestion | Fictional Rookie Cards" />',
    `<meta name="twitter:description" content="${esc(contributeDesc)}" />`,
  ].join('\n    ')
  mkdirSync(join(dist, 'contribute'), { recursive: true })
  writeFileSync(
    join(dist, 'contribute', 'index.html'),
    await page('/contribute', contributeHead),
  )
}

/* Terms and Privacy exist only once the owner's details are filled into the
   two Markdown files, the same test src/lib/legal.ts uses to link them. */
const UNFILLED = /\[(CONTACT EMAIL|OWNER NAME OR HANDLE|JURISDICTION|DATE|RETENTION PERIOD|CORRECTION FORM URL)\]/
const legalReady = ['LEGAL-terms.md', 'LEGAL-privacy.md']
  .every((f) => !UNFILLED.test(readFileSync(join(root, '..', '..', f), 'utf8')))

if (legalReady) {
  for (const [slug, title, desc] of [
    ['terms', 'Terms', 'The terms for using Fictional Rookie Cards: what the site is, how to report an error or a copyright concern, and what it does not promise.'],
    ['privacy', 'Privacy', 'What Fictional Rookie Cards does with information about you: cookie-free page counts, server logs, and the correction form.'],
  ]) {
    const head = [
      `<title>${title} | Fictional Rookie Cards</title>`,
      `<meta name="description" content="${esc(desc)}" />`,
      `<link rel="canonical" href="${SITE}/${slug}/" />`,
      '<meta property="og:type" content="website" />',
      `<meta property="og:title" content="${title} | Fictional Rookie Cards" />`,
      `<meta property="og:description" content="${esc(desc)}" />`,
      `<meta property="og:url" content="${SITE}/${slug}/" />`,
      `<meta property="og:image" content="${SITE}/og.jpg?v=2" />`,
      '<meta name="twitter:card" content="summary_large_image" />',
    ].join('\n    ')
    mkdirSync(join(dist, slug), { recursive: true })
    writeFileSync(join(dist, slug, 'index.html'), await page(`/${slug}`, head))
  }
}

/* The eggs page. Linked from the footer and nowhere else, but it is a real
   page, so it is rendered and indexed like one. */
const eggsDesc =
  'Everything hidden in the gallery and how to set it off. Type a word into the search box and press Enter.'
mkdirSync(join(dist, 'eggs'), { recursive: true })
writeFileSync(
  join(dist, 'eggs', 'index.html'),
  await page(
    '/eggs',
    [
      `<title>What is hidden in here | Fictional Rookie Cards</title>`,
      `<meta name="description" content="${esc(eggsDesc)}" />`,
      `<link rel="canonical" href="${SITE}/eggs/" />`,
      `<meta property="og:type" content="website" />`,
      `<meta property="og:site_name" content="Fictional Rookie Cards" />`,
      `<meta property="og:title" content="What is hidden in here | Fictional Rookie Cards" />`,
      `<meta property="og:description" content="${esc(eggsDesc)}" />`,
      `<meta property="og:url" content="${SITE}/eggs/" />`,
      `<meta property="og:image" content="${SITE}/og.jpg?v=2" />`,
      `<meta name="twitter:card" content="summary_large_image" />`,
      `<meta name="twitter:title" content="What is hidden in here | Fictional Rookie Cards" />`,
      `<meta name="twitter:description" content="${esc(eggsDesc)}" />`,
      `<meta name="twitter:image" content="${SITE}/og.jpg?v=2" />`,
    ].join('\n    '),
  ),
)

/* The daily game. The five pairs are drawn in the browser, for the reader's
   own date, so the page in the build carries no puzzle. */
const dailyTitle = 'Which came first? The daily rookie card game | Fictional Rookie Cards'
const dailyDesc = 'Two famous characters. Which one got a trading card first? Five new pairs every day.'
mkdirSync(join(dist, 'daily'), { recursive: true })
writeFileSync(
  join(dist, 'daily', 'index.html'),
  await page(
    '/daily',
    [
      `<title>${esc(dailyTitle)}</title>`,
      `<meta name="description" content="${esc(dailyDesc)}" />`,
      `<link rel="canonical" href="${SITE}/daily/" />`,
      `<meta property="og:type" content="website" />`,
      `<meta property="og:site_name" content="Fictional Rookie Cards" />`,
      `<meta property="og:title" content="Which came first?" />`,
      `<meta property="og:description" content="${esc(dailyDesc)}" />`,
      `<meta property="og:url" content="${SITE}/daily/" />`,
      `<meta property="og:image" content="${SITE}/og.jpg?v=2" />`,
      `<meta name="twitter:card" content="summary_large_image" />`,
      `<meta name="twitter:title" content="Which came first?" />`,
      `<meta name="twitter:description" content="${esc(dailyDesc)}" />`,
      `<meta name="twitter:image" content="${SITE}/og.jpg?v=2" />`,
    ].join('\n    '),
  ),
)

/* The recently added page: what changed since a visitor last came. */
const newDesc = 'Recent additions, corrections and research updates to Fictional Rookie Cards.'
mkdirSync(join(dist, 'new'), { recursive: true })
writeFileSync(
  join(dist, 'new', 'index.html'),
  await page(
    '/new',
    [
      `<title>What’s New | Fictional Rookie Cards</title>`,
      `<meta name="description" content="${esc(newDesc)}" />`,
      `<link rel="canonical" href="${SITE}/new/" />`,
      `<meta property="og:type" content="website" />`,
      `<meta property="og:site_name" content="Fictional Rookie Cards" />`,
      `<meta property="og:title" content="What’s New | Fictional Rookie Cards" />`,
      `<meta property="og:description" content="${esc(newDesc)}" />`,
      `<meta property="og:url" content="${SITE}/new/" />`,
      `<meta property="og:image" content="${SITE}/og.jpg?v=2" />`,
      `<meta name="twitter:card" content="summary_large_image" />`,
      `<meta name="twitter:title" content="What’s New | Fictional Rookie Cards" />`,
      `<meta name="twitter:description" content="${esc(newDesc)}" />`,
      `<meta name="twitter:image" content="${SITE}/og.jpg?v=2" />`,
    ].join('\n    '),
  ),
)


// Replace any files copied from a running dev server with verified production bundles.
{
  const dataDir = join(dist, 'card-data')
  rmSync(dataDir, { recursive: true, force: true })
  mkdirSync(dataDir, { recursive: true })
  hashes.forEach((hash, i) => {
    if (hash) copyFileSync(join(root, 'node_modules/.tmp/card-data', i + '.json'), join(dataDir, i + '.json'))
  })
}

/* A page per franchise, and the index of them. */
const franchiseHead = (title, desc, url) =>
  [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(desc)}" />`,
    `<link rel="canonical" href="${SITE}${url}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="Fictional Rookie Cards" />`,
    `<meta property="og:title" content="${esc(title)}" />`,
    `<meta property="og:description" content="${esc(desc)}" />`,
    `<meta property="og:url" content="${SITE}${url}" />`,
    `<meta property="og:image" content="${SITE}/og.jpg?v=2" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
  ].join('\n    ')
for (const f of franchisePages) {
  const first = f.cards[0]
  const names = f.cards.slice(0, 4).map((c) => c.character).join(', ')
  const title = `${f.name} first cards: every character’s rookie card | Fictional Rookie Cards`
  const desc = `The first trading card ever printed for ${f.cards.length} ${f.name} characters, oldest first, from ${first.character} in ${first.year}. Including ${names}.`
  const url = `/franchise/${f.slug}/`
  mkdirSync(join(dist, 'franchise', f.slug), { recursive: true })
  const tiles = f.cards.map(c => ({ id: c.id, character: c.character, image: c.image, year: c.year,
    franchise: c.franchise, setInfo: c.setInfo, head: headSrc(c) }))
  writeFileSync(join(dist, 'franchise', f.slug, 'tiles.json'), JSON.stringify({ name: f.name, cards: tiles }))
  writeFileSync(join(dist, 'franchise', f.slug, 'index.html'), await page(url, franchiseHead(title, desc, url)))
}
mkdirSync(join(dist, 'franchises'), { recursive: true })
writeFileSync(
  join(dist, 'franchises', 'index.html'),
  await page(
    '/franchises/',
    franchiseHead(
      'Franchises | Fictional Rookie Cards',
      `First trading cards by franchise: ${franchisePages.length} franchises, from Marvel and Star Wars to Disney, each with every character’s first card.`,
      '/franchises/',
    ),
  ),
)
console.log(`franchise pages: ${franchisePages.length}`)

mkdirSync(join(dist, 'help'), { recursive: true })
writeFileSync(
  join(dist, 'help', 'index.html'),
  await page('/help/', franchiseHead(
    'Help Solve These | Fictional Rookie Cards',
    'Search open questions about fictional rookie cards and share a photograph, checklist or release date.',
    '/help/',
  )),
)

/* The history page: the oldest cards, before any rookie card. */
mkdirSync(join(dist, 'history'), { recursive: true })
writeFileSync(
  join(dist, 'history', 'index.html'),
  await page(
    '/history/',
    franchiseHead(
      'A thousand years of cards | Fictional Rookie Cards',
      'The oldest cards that survive, from a Chinese card of about 1400 to the Cloisters deck, then the first card of famous characters, from Don Quixote in 1819 to Mickey Mouse, Batman and Pikachu.',
      '/history/',
    ),
  ),
)

const today = new Date().toISOString().slice(0, 10)
const urls = [
  `  <url><loc>${SITE}/</loc><lastmod>${today}</lastmod><priority>1.0</priority></url>`,
  `  <url><loc>${SITE}/method/</loc><lastmod>${today}</lastmod><priority>0.8</priority></url>`,
  `  <url><loc>${SITE}/daily/</loc><lastmod>${today}</lastmod><priority>0.7</priority></url>`,
  `  <url><loc>${SITE}/new/</loc><lastmod>${today}</lastmod><priority>0.7</priority></url>`,
  `  <url><loc>${SITE}/help/</loc><lastmod>${today}</lastmod><priority>0.7</priority></url>`,
  // The lists.
  `  <url><loc>${SITE}/franchise/</loc><lastmod>${today}</lastmod><priority>0.9</priority></url>`,
  `  <url><loc>${SITE}/tcg/</loc><lastmod>${today}</lastmod><priority>0.9</priority></url>`,
  `  <url><loc>${SITE}/pokemon/</loc><lastmod>${today}</lastmod><priority>0.9</priority></url>`,
  `  <url><loc>${SITE}/history/</loc><lastmod>${today}</lastmod><priority>0.6</priority></url>`,
  `  <url><loc>${SITE}/franchises/</loc><lastmod>${today}</lastmod><priority>0.7</priority></url>`,
  ...franchisePages.map((f) => `  <url><loc>${SITE}/franchise/${f.slug}/</loc><lastmod>${today}</lastmod><priority>0.7</priority></url>`),
  `  <url><loc>${SITE}/eggs/</loc><lastmod>${today}</lastmod><priority>0.4</priority></url>`,
]
  .concat(
    submissionsOpen
      ? [`  <url><loc>${SITE}/contribute/</loc><lastmod>${today}</lastmod><priority>0.5</priority></url>`]
      : [],
  )
  .concat(
    legalReady
      ? ['terms', 'privacy'].map((s) => `  <url><loc>${SITE}/${s}/</loc><lastmod>${today}</lastmod><priority>0.2</priority></url>`)
      : [],
  )
  .concat(cards.filter((c) => !isThinPokemon(c)).map((c) => `  <url><loc>${SITE}/cards/${c.id}/</loc></url>`))
writeFileSync(join(dist, 'first-images.json'), JSON.stringify(firstImages))
writeFileSync(join(dist, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`)
writeFileSync(join(dist, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`)

/* llms.txt: a plain-text guide to the site for AI tools, and llms-full.txt,
   every character's first card on one line each with its page, so an
   assistant asked "what is X's first card?" can read the answer and cite the
   page rather than guess (Joe, 15 Dec 2026). Built from the same data as the
   pages, so it never drifts from them. */
{
  const onlyCard = (c) => (c.setInfo || '').split(/;\s*shown:/i)[0].trim()
  const entries = cards
    .filter((c) => NAMES_A_CARD(c) && !isThinPokemon(c) && (c.categories || []).some((k) => k === 'rookies' || k === 'pokemon'))
    .sort((a, b) => a.character.localeCompare(b.character, 'en'))
  const guide = [
    '# Fictional Rookie Cards',
    '',
    `> ${homeDesc}`,
    '',
    'A "rookie card" here is the first trading card ever printed for a fictional character, in any country or language. Each entry names the exact card (maker, set, number, country and date), shows a photograph of a real copy where one has been found, and gives a price from sold listings where there are any.',
    '',
    'How entries are judged, in short:',
    '- The earliest card wins, in any language. Within a set, the lowest card number showing the character wins.',
    '- Stickers, oddballs (promotional giveaways, food premiums, phone cards, menko and the like) and cameos count, and are labelled. Each also links to the character\'s first standard card, first card that is not a sticker, or first card where they are the main subject.',
    '- Open questions are stated on the entry rather than hidden.',
    '',
    '## Main pages',
    '',
    `- [Rookie cards](${SITE}/): every character's first card`,
    `- [Pokémon](${SITE}/pokemon/): the first card of every Pokémon`,
    `- [Trading card games](${SITE}/tcg/): first cards from each trading card game`,
    `- [Franchises](${SITE}/franchises/): first cards grouped by franchise`,
    `- [Method](${SITE}/method/): the full rules for choosing and dating each card`,
    '',
    '## Data',
    '',
    `- [Every first card](${SITE}/llms-full.txt): ${entries.length} characters, one line each, with the page for each card`,
    '',
    '## Contact',
    '',
    '- joe@fictionalrookiecards.com',
    '',
  ].join('\n')
  writeFileSync(join(dist, 'llms.txt'), guide)
  const full = [
    '# Fictional Rookie Cards: every first card',
    '',
    `> ${homeDesc} One line per character: name, franchise, first card, year, and the page with sources, photograph and price.`,
    '',
    ...entries.map((c) => `- ${c.character} (${c.franchise}): ${onlyCard(c)}, ${c.year}. ${SITE}/cards/${c.id}/`),
    '',
  ].join('\n')
  writeFileSync(join(dist, 'llms-full.txt'), full)
}

console.log(
  `prerendered ${written} card pages, home page, sitemap (${urls.length} urls) and robots.txt`,
)

/* Cloudflare Pages refuses a deploy of more than 20,000 files, and says so
   only in its own log. Pictures no data file names are left out, and a build
   over the limit fails here, where it can be seen. */
{
  const dataSrc = join(dist, '../src/data')
  let cut = await publishImages(dist, imagePaths)
  const usedShares = new Set(cards.map(c => c.id + '.jpg'))
  for (const file of readdirSync(join(dist, 'share'))) {
    if (file.endsWith('.jpg') && !usedShares.has(file)) {
      rmSync(join(dist, 'share', file))
      cut++
    }
  }
  function packArtwork(folder, ids, manifest, width) {
    const dir = join(dist, 'cards', folder)
    const sources = faceSheets(dir, ids, (name, svg) => writeFileSync(join(dir, name), svg), { width })
    const expected = JSON.parse(readFileSync(join(dataSrc, manifest), 'utf8'))
    if (sources.some((src, i) => src !== expected[Array.isArray(expected) ? i : ids[i]]))
      throw new Error(`${folder} changed during build. Rebuild to refresh the manifest.`)
    for (const f of readdirSync(dir)) {
      if (!f.endsWith('.webp')) continue
      rmSync(join(dir, f))
      cut++
    }
  }
  const headIds = JSON.parse(readFileSync(join(dataSrc, 'heads.json'), 'utf8'))
  packArtwork('heads', headIds, 'head-shares.json', 160)
  const numbers = JSON.parse(readFileSync(join(dataSrc, 'pokedex.json'), 'utf8')).map(d => d.no)
  packArtwork('pokemon', numbers, 'pokemon-shares.json', 240)
  const total = readdirSync(dist, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).length
  console.log(`site files: ${total} of 20000 allowed; ${cut} source images omitted or packed`)
  checkFileBudget(total)
}
