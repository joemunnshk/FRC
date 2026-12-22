// Copies the public files the iPhone and Android apps carry into dist-app.
// A named list, so a folder added to the website does not end up in the apps
// unnoticed. cards/ is over 800MB and is loaded from the website instead.
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
for (const name of ['card-data', 'history', 'favicon.svg', 'apple-touch-icon.png']) {
  cpSync(join(root, 'public', name), join(root, 'dist-app', name), { recursive: true })
}

/* The timeline is a page of its own (public/timeline), written for the website.
   The apps take that same file with these changes, so an edit to it reaches
   them too. If the page changes so that one no longer fits, the build stops. */
const timeline = join(root, 'dist-app/timeline')
cpSync(join(root, 'public/timeline'), timeline, { recursive: true })
let html = readFileSync(join(timeline, 'index.html'), 'utf8')
function change(what, find, put) {
  const parts = html.split(find)
  if (parts.length !== 2) throw new Error(`Timeline page: expected one ${what}, found ${parts.length - 1}`)
  html = parts.join(put)
}

const fonts = join(root, '../../node_modules/@fontsource')
mkdirSync(join(timeline, 'fonts'), { recursive: true })
const faces = [['instrument-serif', 'Instrument Serif', 400], ['inter', 'Inter', 400], ['inter', 'Inter', 600]].map(([dir, family, weight]) => {
  const file = `${dir}-latin-${weight}-normal.woff2`
  cpSync(join(fonts, dir, 'files', file), join(timeline, 'fonts', file))
  return `@font-face{font-family:"${family}";font-weight:${weight};font-display:block;src:url(fonts/${file}) format("woff2")}`
})
change('Google Fonts link', html.match(/<link[^>]*fonts\.googleapis\.com[^>]*>/)?.[0] ?? 'Google Fonts link', `<style>${faces.join('')}
.app-back{position:fixed;z-index:5;left:calc(12px + env(safe-area-inset-left,0px));top:calc(10px + env(safe-area-inset-top,0px));display:flex;align-items:center;min-height:44px;padding:0 18px;border-radius:999px;background:#2a2a30;color:#fff;font:500 15px/1 Inter,system-ui,sans-serif;text-decoration:none}
.app-back:active{transform:scale(.96)}
body::before{content:"";position:fixed;z-index:4;inset:0 0 auto;height:env(safe-area-inset-top,0px);background:#0b0b0d}
</style>`)
change('viewport', 'width=device-width,initial-scale=1"', 'width=device-width,initial-scale=1,viewport-fit=cover"')
change('start of the page', '</head><body>', '</head><body><a class="app-back" href="/">← All cards</a>')
// Links stay inside the app instead of opening the website in a browser.
change('card link', 'https://fictionalrookiecards.com/cards/${encodeURIComponent(c.id)}', '/cards/${encodeURIComponent(c.id)}/')
change('link to all cards', '<a href="https://fictionalrookiecards.com">', '<a href="/">')

// The chart counts the entries this app carries, not those on the day the page was made.
const cards = JSON.parse(readFileSync(join(root, 'src/data/cards.json'), 'utf8'))
const decades = {}
for (const c of cards) {
  const year = String(c.year).match(/^\d{4}/)?.[0]
  if (year) decades[year.slice(0, 3) + '0'] = (decades[year.slice(0, 3) + '0'] ?? 0) + 1
}
change('decade chart', html.match(/"dec": \{[^}]*\}/)?.[0] ?? 'decade chart', `"dec": ${JSON.stringify(decades)}`)

const ids = new Set(cards.map((c) => c.id))
const lost = [...html.matchAll(/\{"id": "([^"]+)"/g)].map((m) => m[1]).filter((id) => !ids.has(id))
if (lost.length) throw new Error(`Timeline page: these cards have left the database: ${lost.join(', ')}`)
writeFileSync(join(timeline, 'index.html'), html)
