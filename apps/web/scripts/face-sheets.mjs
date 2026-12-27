import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const digest = data => createHash('sha256').update(data).digest('hex')

// Small groups limit overfetch when a page shows only one portrait. A named
// SVG view clips the sheet to one square, preserving the original WebP bytes.
export function faceSheets(dir, ids, emit) {
  const unique = new Map()
  const positions = ids.map(id => {
    const bytes = readFileSync(join(dir, id + '.webp'))
    const hash = digest(bytes)
    if (!unique.has(hash)) unique.set(hash, { bytes })
    return unique.get(hash)
  })
  const faces = [...unique.values()]
  for (let i = 0; i < faces.length; i += 6) {
    const group = faces.slice(i, i + 6)
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="160" height="160" viewBox="0 0 160 160">' +
      group.map(({ bytes }, j) =>
        `<view id="f${j}" viewBox="${160*j} 0 160 160"/><image x="${160*j}" width="160" height="160" xlink:href="data:image/webp;base64,${bytes.toString('base64')}"/>`
      ).join('') + '</svg>'
    const file = digest(svg).slice(0, 16) + '.svg'
    emit?.(file, svg)
    group.forEach((face, j) => { face.src = file + '#f' + j })
  }
  return positions.map(face => face.src)
}
