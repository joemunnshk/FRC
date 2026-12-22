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
  ['history', '/history/'], ['method', '/method/'], ['contribute', '/contribute/'], ['my-cards', '/my-cards/'],
  ['privacy', '/privacy/'], ['terms', '/terms/'],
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
{
  // My cards, offline throughout. In a browser, Preferences keeps to localStorage.
  const KEY = 'CapacitorStorage.my-cards'
  const p = await phone(PHONES.iphone, true)
  const button = (name) => p.page.getByRole('button', { name, exact: true })
  const lit = async (name) => (await button(name).getAttribute('aria-pressed')) === 'true'
  const stored = () => p.page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? '[]').map((e) => `${e.list}:${e.id}`).sort().join(), KEY)
  const S = 'superman-1940-leader-novelty-1', M = 'mickey-mouse-1935-gum-inc'
  const text = () => p.page.locator('main').innerText()

  await p.go('/my-cards/')
  check('my cards starts empty', /Nothing saved yet/.test(await text()))
  await p.go(`/cards/${S}/`)
  await button('I own it').tap()
  await p.page.waitForTimeout(200)
  check('own is lit and stored', (await lit('I own it')) && (await stored()) === `own:${S}`, await stored())
  const box = await button('I own it').boundingBox()
  check('buttons are big enough to tap', box.height >= 44, `${box.height}px`)
  if (shots) await p.page.locator('.my-card-actions').scrollIntoViewIfNeeded().then(() => p.page.screenshot({ path: join(shots, 'my-card-buttons.png') }))
  await p.go(`/cards/${S}/`)
  check('still lit after a restart', await lit('I own it'))
  await button('I want it').tap()
  await p.page.waitForTimeout(200)
  check('want replaces own', !(await lit('I own it')) && (await stored()) === `want:${S}`, await stored())
  await p.go(`/cards/${M}/`)
  await button('I own it').tap()
  await p.page.waitForTimeout(200)
  await p.page.getByRole('button', { name: 'Menu' }).tap()
  await p.page.locator('#mast-menu').getByRole('link', { name: 'My cards' }).tap()
  await p.page.waitForTimeout(900)
  const page = await text()
  check('my cards shows both lists', /Cards I own[\s\S]*Mickey Mouse[\s\S]*Cards I want[\s\S]*Superman/i.test(page))
  await p.go(`/cards/${M}/`)
  await button('I own it').tap()
  await p.page.waitForTimeout(200)
  check('tapping again takes it off', (await stored()) === `want:${S}`, await stored())

  // Two quick taps on different buttons: the last one wins, on screen and in storage.
  await p.page.evaluate(() => { const [own, want] = document.querySelectorAll('.my-card-btn'); own.click(); want.click() })
  await p.page.waitForTimeout(300)
  check('quick taps keep the last choice', (await lit('I want it')) && (await stored()) === `want:${M},want:${S}`, await stored())

  // A card research has since replaced.
  await p.page.evaluate((k) => localStorage.setItem(k, JSON.stringify([{ id: 'gone-1950', list: 'own', at: 1, character: 'Old Card', year: 1950, setInfo: 'Some set #1' }])), KEY)
  await p.go('/my-cards/')
  check('a card that left the database is still shown', /Old Card, 1950[\s\S]*no longer listed/.test(await text()))
  if (shots) await p.page.screenshot({ path: join(shots, 'my-cards-gone.png') })
  await button('Remove').tap()
  await p.page.waitForTimeout(200)
  check('and can be removed', (await stored()) === '')

  await p.page.evaluate((k) => localStorage.setItem(k, '[{"id":'), KEY)
  await p.go('/my-cards/')
  check('damaged data is kept aside, not lost', (await p.page.evaluate((k) => localStorage.getItem(`${k}-unreadable`), KEY)) === '[{"id":')

  await p.go(`/cards/${S}/`)
  await p.page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error('full') } })
  await button('I own it').tap()
  await p.page.waitForTimeout(300)
  check('a failed save says so and unlights', /That did not save/.test(await text()) && !(await lit('I own it')))
  check('my cards has no script errors', !p.errors.length, p.errors.join(' | '))
  await p.ctx.close()
}
{
  // The timeline, from the menu, offline: its photos and fonts ship in the app.
  const p = await phone(PHONES.iphone, true)
  await p.go('/')
  await p.page.getByRole('button', { name: 'Menu' }).tap()
  await p.page.locator('#mast-menu').getByRole('link', { name: 'Timeline' }).tap()
  await p.page.waitForSelector('.c')
  await p.page.waitForTimeout(500)
  if (shots) await p.page.screenshot({ path: join(shots, 'timeline-top.png') })
  const t = await p.page.evaluate(async () => {
    await document.fonts.ready
    const imgs = [...document.querySelectorAll('img')]
    imgs.forEach((i) => (i.loading = 'eager'))
    await Promise.all(imgs.map((i) => i.decode().catch(() => {})))
    return {
      cards: document.querySelectorAll('.c').length,
      broken: imgs.filter((i) => !i.naturalWidth).length,
      wide: document.documentElement.scrollWidth - innerWidth,
      away: [...document.querySelectorAll('a')].filter((a) => a.origin !== location.origin).length,
      fonts: [...document.fonts].every((f) => f.status !== 'error'),
      sum: [...document.querySelectorAll('#bars b')].reduce((n, b) => n + Number(b.textContent), 0),
    }
  })
  check('timeline shows its cards and photos offline', t.cards > 50 && !t.broken && t.fonts && t.wide <= 0, JSON.stringify(t))
  check('timeline links stay in the app', t.away === 0)
  await p.page.locator('.c').nth(12).scrollIntoViewIfNeeded()
  await p.page.waitForTimeout(900)
  const was = await p.page.evaluate(() => scrollY)
  if (shots) await p.page.screenshot({ path: join(shots, 'timeline-card.png') })
  await p.page.locator('.c .p').nth(12).tap()
  await p.page.waitForURL(/\/cards\//)
  await p.page.waitForFunction(() => document.querySelector('main')?.innerText.length > 300)
  check('a timeline card opens its page in the app', !(await p.page.locator('main').innerText()).includes('That card isn'))
  await p.page.goBack()
  await p.page.waitForSelector('.c')
  await p.page.waitForTimeout(500)
  const back = await p.page.evaluate(() => scrollY)
  check('going back returns to the same place', Math.abs(back - was) < 300, `${was} then ${back}`)
  await p.page.evaluate(() => scrollTo(0, document.body.scrollHeight))
  await p.page.waitForTimeout(700)
  if (shots) await p.page.screenshot({ path: join(shots, 'timeline-end.png') })
  await p.page.locator('.app-back').tap()
  await p.page.waitForSelector('a.card-tile')
  check('the timeline leads back to all cards', new URL(p.page.url()).pathname === '/')
  check('timeline has no script errors', !p.errors.length && !p.missing.size, [...p.errors, ...p.missing].join(' | '))
  await p.ctx.close()
}
if (shots) {
  const p = await phone(PHONES.android)
  await p.go('/my-cards/')
  await p.page.evaluate(() => localStorage.setItem('CapacitorStorage.my-cards', JSON.stringify([['superman-1940-leader-novelty-1', 'own'], ['mario-1981-amada-donkey-kong-menko', 'own'], ['yugioh-bandai-1998', 'want']].map(([id, list], at) => ({ id, list, at })))))
  await p.go('/my-cards/')
  await p.page.screenshot({ path: join(shots, 'my-cards-full.png') })
  await p.ctx.close()
}
await browser.close()
server.close()
console.log(failed ? `${failed} failed` : 'all passed')
process.exit(failed ? 1 : 0)
