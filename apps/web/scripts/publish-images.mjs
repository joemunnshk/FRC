import { readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { root, folders, rewrites } from './image-catalog.mjs'

export function imageRules(existing, { origin, aliases }) {
  // Static rules must precede all placeholders, including the existing checklist rules.
  const lines = existing.split('\n')
  const first = lines.findIndex(line => /^\/\S*[:*]/.test(line))
  const extra = origin
    ? `/cards/thumbs/* ${origin}/cards/thumbs/:splat 302\n/cards/:file.jpg ${origin}/cards/:file.jpg 302\n`
    : rewrites(aliases)
  lines.splice(first < 0 ? lines.length : first, 0, extra.trimEnd())
  const rules = lines.join('\n')
  const sources = rules.split('\n').filter(line => line.startsWith('/')).map(line => line.split(/\s+/)[0])
  const dynamic = sources.filter(src => /[:*]/.test(src)).length
  if (dynamic > 100 || sources.length - dynamic > 2000 || new Set(sources).size !== sources.length)
    throw new Error('Check Pages image redirect limits and duplicate rules')
  return rules
}

export async function publishImages(dist, paths) {
  if (paths.origin) {
    const response = await fetch(paths.origin + '/image-version.txt', { signal: AbortSignal.timeout(15000) })
    if (!response.ok || (await response.text()).trim() !== paths.version)
      throw new Error('The image deployment changed during the site build. Rebuild before publishing.')
  }
  const redirects = join(dist, '_redirects')
  writeFileSync(redirects, imageRules(readFileSync(redirects, 'utf8'), paths))
  for (const [alias, target] of Object.entries(paths.aliases)) {
    if (!readFileSync(join(dist, alias)).equals(readFileSync(join(dist, target))))
      throw new Error('Image changed during build: ' + alias)
  }
  const keep = new Map(JSON.parse(readFileSync(join(root, 'node_modules/.tmp/image-files.json'), 'utf8')))
  if (!keep.size) throw new Error('Empty image catalogue')
  let removed = 0
  for (const [dir, ext] of folders) {
    for (const name of readdirSync(join(dist, dir))) {
      const path = dir + '/' + name
      if (name.endsWith(ext) && (paths.origin || !keep.has(path))) {
        rmSync(join(dist, path))
        removed++
      }
    }
  }
  console.log(`Shared ${Object.keys(paths.aliases).length} duplicate images. Removed ${removed} local files.`)
  return removed
}
