// Run with node apps/web/scripts/thumbnail-benchmark.mjs after prebuild.
// Compare cold transfer bytes, assuming gzip for SVG and one fetch per sheet.
// This favours sheets: no manifest overhead, and gallery neighbours packed together.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { runnerImport } from 'vite'
import { faceSheets } from './face-sheets.mjs'

const { module: { cardsInTab, compareMostIconic, withPictures } } =
  await runnerImport(fileURLToPath(new URL('../src/lib/cards.ts', import.meta.url)))
const dir = fileURLToPath(new URL('../public/cards/thumbs', import.meta.url))
const rookies = withPictures(cardsInTab('rookies')).sort((a,b) => compareMostIconic(a,b,'rookies'))
const dex = withPictures(cardsInTab('pokemon'))
const iconic = dex.toSorted((a,b) => compareMostIconic(a,b,'pokemon'))
const ids = list => list.filter(c => c.image).map(c => c.image.replace(/\.jpg$/, ''))
const order = [...new Set([...ids(rookies), ...ids(dex)])]
const bytes = new Map(order.map(id => [id, readFileSync(join(dir, id + '.webp')).length]))
const sum = values => values.reduce((a,b) => a + b, 0)
for (const count of [2,4]) {
  const sizes = new Map()
  const paths = faceSheets(dir, order, (name, svg) => sizes.set(name, gzipSync(svg).length),
    {width: 343, height: 480, count})
  const files = new Map(order.map((id,i) => [id, paths[i].split('#')[0]]))
  const rows = []
  function measure(name, samples) {
    const plain = samples.map(sample => sum(sample.map(id => bytes.get(id))))
    const packed = samples.map(sample => sum([...new Set(sample.map(id => files.get(id)))].map(file => sizes.get(file))))
    const mean = values => Math.round(sum(values) / values.length)
    rows.push({name, webpBytes: mean(plain), gzipSheetBytes: mean(packed),
      ratio: (sum(packed) / sum(plain)).toFixed(2),
      extraMsAt5Mbps: Math.round((mean(packed) - mean(plain)) / 625)})
  }
  measure('Single thumbnail (mean)', order.map(id => [id]))
  for (const [name,list] of Object.entries({Rookies: rookies, Pokédex: dex, 'Most iconic Pokémon': iconic,
    'Rookies A-Z': rookies.toSorted((a,b) => a.character.localeCompare(b.character))})) {
    measure(name + ' first 18', [[...new Set(ids(list).slice(0,18))]])
  }
  console.log(count, 'thumbnails per sheet')
  console.table(rows)
}
