import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const digest = data => createHash('sha256').update(data).digest('hex')

// Small groups limit overfetch when a page shows only one portrait. A named
// SVG view clips the sheet to one square, preserving the original WebP bytes.
export function faceSheets(dir, ids, emit, { width = 160, height = width, count = 6 } = {}) {
  const unique = new Map()
  const positions = ids.map(id => {
    const bytes = readFileSync(join(dir, id + '.webp'))
    const hash = digest(bytes)
    if (!unique.has(hash)) unique.set(hash, { bytes })
    return unique.get(hash)
  })
  const faces = [...unique.values()]
  for (let i = 0; i < faces.length; i += count) {
    const group = faces.slice(i, i + count)
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
      group.map(({ bytes }, j) =>
        `<view id="f${j}" viewBox="${width*j} 0 ${width} ${height}"/><image x="${width*j}" width="${width}" height="${height}" xlink:href="data:image/webp;base64,${bytes.toString('base64')}"/>`
      ).join('') + '</svg>'
    const file = digest(svg).slice(0, 16) + '.svg'
    emit?.(file, svg)
    group.forEach((face, j) => { face.src = file + '#f' + j })
  }
  return positions.map(face => face.src)
}
