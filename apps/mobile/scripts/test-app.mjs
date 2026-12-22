// Opens the apps' web build at phone size and checks what a build alone cannot.
//   npm run web && node scripts/test-app.mjs [folder for pictures]
// Needs Google Chrome. Nothing reaches the internet: pictures the app asks the
// website for are answered from apps/web/public, everything else is refused and
// listed. It cannot cover the real share sheet, safe areas or the back button.
import { createServer } from 'node:http'
import { createReadStream, existsSync, mkdirSync } from 'node:fs'
import { extname, join } from 'node:path'
import { chromium } from 'playwright-core'

const DIST = '../web/dist-app'
const PUBLIC = '../web/public'
const SITE = 'https://fictionalrookiecards.com'
const shots = process.argv[2]
if (shots) mkdirSync(shots, { recursive: true })
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' }

// Paths without an extension get index.html, as Capacitor does on both phones.
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  const file = extname(path) ? join(DIST, path) : join(DIST, 'index.html')
  if (!existsSync(file)) return res.writeHead(404).end()
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })
  createReadStream(file).pipe(res)
})
await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
const at = `http://127.0.0.1:${server.address().port}`

let failed = 0
const check = (name, ok, more = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${more ? `  (${more})` : ''}`)
}

const browser = await chromium.launch({ channel: 'chrome' })
const PHONES = {
  iphone: { viewport: { width: 402, height: 874 }, deviceScaleFactor: 3 },
  android: { viewport: { width: 360, height: 800 }, deviceScaleFactor: 3 },
}
const PAGES = [
  ['home', '/'], ['pokemon', '/pokemon/'], ['search', '/rookies/?q=mario'],
  ['card', '/cards/superman-1940-leader-novelty-1/'], ['franchises', '/franchises/'],
  ['franchise', '/franchise/breaking-bad/'], ['daily', '/daily/'], ['new', '/new/'],
  ['history', '/history/'], ['method', '/method/'], ['contribute', '/contribute/'],
]

async function phone(size, offline = false) {
  const ctx = await browser.newContext({ ...size, isMobile: true, hasTouch: true })
  const outside = new Set(), missing = new Set(), errors = []
  await ctx.route((u) => u.origin !== at, (route) => {
    const u = new URL(route.request().url())
    if (offline) return route.abort('internetdisconnected')
    if (u.origin === SITE && u.pathname.startsWith('/cards/')) {
      const file = join(PUBLIC, decodeURIComponent(u.pathname))
      if (existsSync(file)) return route.fulfill({ path: file })
      missing.add(u.pathname)
      return route.abort()
    }
    outside.add(u.origin)
    return route.abort()
  })
  await ctx.addInitScript(() => {
    window.shared = []
    navigator.share = async (x) => void window.shared.push(x)
    navigator.canShare = () => true
  })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('response', (r) => r.url().startsWith(at) && r.status() >= 400 && missing.add(new URL(r.url()).pathname))
  const go = async (path) => {
    await page.goto(at + path)
    await page.waitForFunction(() => document.querySelector('main')?.innerText.trim().length > 40)
    await page.waitForTimeout(700)
  }
  return { ctx, page, go, outside, missing, errors }
}

await Promise.all(Object.entries(PHONES).map(async ([name, size]) => {
  const p = await phone(size)
  for (const [label, path] of PAGES) {
    await p.go(path)
    const s = await p.page.evaluate(() => ({ wide: document.documentElement.scrollWidth - innerWidth, lost: /That card isn/.test(document.body.innerText), lifted: parseFloat(document.documentElement.style.getPropertyValue('--chrome-bottom')) || 0 }))
    check(`${name} ${label}`, s.wide <= 0 && !s.lost && !s.lifted, s.lifted ? `search bar ${s.lifted}px too high` : s.wide > 0 ? `${s.wide}px too wide` : s.lost ? 'not found page' : '')
    if (shots) await p.page.screenshot({ path: join(shots, `${name}-${label}.png`) })
  }
  check(`${name} no script errors`, !p.errors.length, p.errors.slice(0, 3).join(' | '))
  check(`${name} no missing files`, !p.missing.size, [...p.missing].slice(0, 5).join(', '))
  const odd = [...p.outside].filter((o) => o !== 'https://tally.so')
  check(`${name} contacts only the site and the form`, !odd.length, odd.join(', '))
  await p.ctx.close()
}))

{
  const p = await phone(PHONES.iphone)
  await p.go('/')
  await p.page.locator('a.card-tile').first().tap()
  await p.page.waitForTimeout(900)
  check('tapping a card opens it', /cards\/|card=/.test(p.page.url()), p.page.url().replace(at, ''))
  await p.go('/cards/superman-1940-leader-novelty-1/')
  await p.page.locator('.share-btn').first().tap()
  await p.page.waitForTimeout(500)
  const url = await p.page.evaluate(() => window.shared[0]?.url)
  check('sharing gives the public address', url === `${SITE}/cards/superman-1940-leader-novelty-1/`, url)
  const fonts = await p.page.evaluate(async () => { await document.fonts.ready; return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/"/g, '')) })
  check('fonts come from inside the app', fonts.includes('Inter'), [...new Set(fonts)].join(', '))
  await p.ctx.close()
}
{
  const p = await phone(PHONES.iphone, true)
  await p.go('/rookies/?q=mario')
  check('offline search finds cards', (await p.page.locator('a.card-tile').count()) > 0)
  if (shots) await p.page.screenshot({ path: join(shots, 'offline-search.png') })
  await p.go('/cards/superman-1940-leader-novelty-1/')
  check('offline card page has its text', (await p.page.locator('main').innerText()).length > 600)
  if (shots) await p.page.screenshot({ path: join(shots, 'offline-card.png') })
  await p.ctx.close()
}
await browser.close()
server.close()
console.log(failed ? `${failed} failed` : 'all passed')
process.exit(failed ? 1 : 0)
