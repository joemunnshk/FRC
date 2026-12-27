import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { catalog, imageOrigin, root } from './image-catalog.mjs'

const dev = process.argv.includes('--dev')
const { aliases, version, unique } = dev ? { aliases: {}, version: '', unique: new Map() } : catalog()
mkdirSync(join(root, 'node_modules/.tmp'), { recursive: true })
if (!dev) writeFileSync(join(root, 'node_modules/.tmp/image-files.json'), JSON.stringify([...unique]))
let origin = ''
// Preview branches may have photographs that have never been published.
// The main site can always ship its own images if a separate build is late.
if (!dev && (process.env.CF_PAGES_BRANCH === 'main' || process.env.FRC_REMOTE_IMAGES === '1')) {
  for (const host of [imageOrigin, 'https://frc-card-images.pages.dev']) {
    try {
      const response = await fetch(host + '/image-version.txt', { signal: AbortSignal.timeout(10000) })
      if (response.ok && (await response.text()).trim() === version) {
        origin = host
        break
      }
    } catch {
      console.warn('Image host unavailable:', host)
    }
  }
  if (!origin) console.warn('Image catalogue not live yet. Keeping deduplicated images on this site.')
}
console.log('Card image source:', origin || 'local')
writeFileSync(join(root, 'src/data/image-paths.json'), JSON.stringify({ origin, aliases, version }) + '\n')
