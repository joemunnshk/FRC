import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, copyFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

export const root = join(dirname(fileURLToPath(import.meta.url)), '..')
export const imageOrigin = 'https://images.fictionalrookiecards.com'
export const folders = [['cards', '.jpg'], ['cards/thumbs', '.webp']]
const digest = bytes => createHash('sha256').update(bytes).digest('hex')

// Use the same inputs on both Pages projects, even on a clean checkout.
export function catalog() {
  const data = join(root, 'src/data')
  const known = readdirSync(data).filter(f => f.endsWith('.json') &&
    !['image-paths.json', 'head-shares.json', 'pokemon-shares.json', 'detail-stats.json'].includes(f))
    .map(f => readFileSync(join(data, f), 'utf8')).join('\n')
  const aliases = {}
  const unique = new Map()
  for (const [dir, ext] of folders) {
    const seen = new Map()
    for (const name of readdirSync(join(root, 'public', dir)).sort()) {
      if (!name.endsWith(ext) || !known.includes(name.slice(0, -ext.length))) continue
      const path = dir + '/' + name
      if (!/^[a-zA-Z0-9_./-]+$/.test(path)) throw new Error('Unsafe image URL: ' + path)
      const bytes = readFileSync(join(root, 'public', path))
      const hash = digest(bytes)
      const first = seen.get(hash)
      if (first) {
        if (!bytes.equals(readFileSync(join(root, 'public', first)))) throw new Error('Image digest collision')
        aliases[path] = first
      } else {
        seen.set(hash, path)
        unique.set(path, hash)
      }
    }
  }
  const version = digest(JSON.stringify([[...unique], aliases]))
  return { unique, aliases, version }
}

export function rewrites(aliases) {
  return Object.entries(aliases).map(([from, to]) => `/${from} /${to} 200\n`).join('')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { unique, aliases, version } = catalog()
  const out = join(root, 'dist-images')
  const count = Object.keys(aliases).length
  if (!unique.size || unique.size + 4 > 20000 || count > 2000) throw new Error('Check image project limits')
  rmSync(out, { recursive: true, force: true })
  mkdirSync(join(out, 'cards/thumbs'), { recursive: true })
  for (const [path, hash] of unique) {
    copyFileSync(join(root, 'public', path), join(out, path))
    if (digest(readFileSync(join(out, path))) !== hash) throw new Error('Image changed: ' + path)
  }
  writeFileSync(join(out, '_redirects'), rewrites(aliases))
  writeFileSync(join(out, '_headers'), '/cards/*\n  Cache-Control: public, max-age=86400\n  X-Content-Type-Options: nosniff\n/image-version.txt\n  Cache-Control: no-store\n')
  writeFileSync(join(out, '404.html'), 'Image not found')
  writeFileSync(join(out, 'image-version.txt'), version)
  console.log(`Verified ${unique.size} images and ${count} original URLs for duplicate images. Version ${version}`)
}
