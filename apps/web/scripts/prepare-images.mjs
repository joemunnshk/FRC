import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { catalog, imageOrigin, root } from './image-catalog.mjs'
import { imagePlan } from './image-plan.mjs'

const dev = process.argv.includes('--dev')
const { aliases, version, unique } = dev ? { aliases: {}, version: '', unique: new Map() } : catalog()
mkdirSync(join(root, 'node_modules/.tmp'), { recursive: true })
if (!dev) writeFileSync(join(root, 'node_modules/.tmp/image-files.json'), JSON.stringify([...unique]))
let origin = ''
let local = {}
if (!dev && (process.env.CF_PAGES_BRANCH === 'main' || process.env.FRC_REMOTE_IMAGES === '1')) {
  for (const host of [imageOrigin, 'https://frc-card-images.pages.dev']) {
    try {
      const response = await fetch(host + '/image-version.txt', { signal: AbortSignal.timeout(10000) })
      if (!response.ok) continue
      const live = (await response.text()).trim()
      if (live !== version) {
        const index = await fetch(host + '/image-index.json', { signal: AbortSignal.timeout(15000) })
        if (!index.ok) continue
        const { version: revision, files } = await index.json()
        if (revision !== live || !Array.isArray(files)) continue
        const plan = imagePlan(unique, aliases, files)
        if (!plan) continue
        local = plan
      }
      origin = host
      break
    } catch {
      console.warn('Image host unavailable:', host)
    }
  }
  if (!origin) console.warn('No verified image catalogue. Keeping deduplicated images on this site.')
}
console.log('Card image source:', origin || 'local', 'pending paths:', Object.keys(local).length)
writeFileSync(join(root, 'src/data/image-paths.json'), JSON.stringify({ origin, aliases, version, local }) + '\n')
