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
  const read = name => JSON.parse(readFileSync(join(data, name + '.json'), 'utf8'))
  const details = read('card-details')
  const known = new Set()
  for (const card of read('cards')) {
    if (card.image) {
      known.add('cards/' + card.image)
      known.add('cards/thumbs/' + card.image.replace(/\.jpg$/, '.webp'))
    }
    for (const photo of [...(card.extraImages ?? []), ...(details[card.id]?.extraImages ?? [])])
      known.add('cards/' + photo.file)
  }
  for (const stop of read('timeline')) if (stop.image?.startsWith('cards/')) known.add(stop.image)
  const history = readFileSync(join(root, 'src/routes/history.tsx'), 'utf8')
  for (const [path] of history.matchAll(/cards\/[\w.-]+\.jpg/g)) known.add(path)
  const aliases = {}
  const unique = new Map()
  for (const [dir, ext] of folders) {
    const seen = new Map()
    for (const name of readdirSync(join(root, 'public', dir)).sort()) {
      if (!name.endsWith(ext) || !known.delete(dir + '/' + name)) continue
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
  if (known.size) throw new Error('Missing card photos: ' + [...known].slice(0, 10).join(', '))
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
  if (!unique.size || unique.size + 5 > 20000 || count > 2000) throw new Error('Check image project limits')
  rmSync(out, { recursive: true, force: true })
  mkdirSync(join(out, 'cards/thumbs'), { recursive: true })
  for (const [path, hash] of unique) {
    copyFileSync(join(root, 'public', path), join(out, path))
    if (digest(readFileSync(join(out, path))) !== hash) throw new Error('Image changed: ' + path)
  }
  writeFileSync(join(out, '_redirects'), rewrites(aliases))
  writeFileSync(join(out, '_headers'), '/cards/*\n  Cache-Control: public, max-age=86400\n  X-Content-Type-Options: nosniff\n/image-*\n  Cache-Control: no-store\n')
  writeFileSync(join(out, '404.html'), 'Image not found')
  writeFileSync(join(out, 'image-version.txt'), version)
  writeFileSync(join(out, 'image-index.json'), JSON.stringify({ version, files: [...unique] }))
  console.log(`Verified ${unique.size} images and ${count} original URLs for duplicate images. Version ${version}`)
}
