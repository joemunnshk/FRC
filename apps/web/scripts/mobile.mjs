import sharp from 'sharp'
import { runnerImport } from 'vite'
import { createHash } from 'node:crypto'
import { mkdirSync, rmSync, writeFileSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { root } from './image-catalog.mjs'

const { module: lib } = await runnerImport(join(root, 'src/lib/cards.ts'))
const images = new Set()
// Limit additional files to the first screens, even as the collection grows.
for (const tab of ['rookies','pokemon','universe','tcg']) {
  const list = [...lib.withPictures(lib.cardsInTab(tab))]
  if (tab === 'rookies') list.sort((a,b) => lib.compareMostIconic(a,b,tab))
  else if (tab !== 'pokemon') list.sort((a,b) => lib.compareChronologically(a,b))
  for (const c of list.slice(0,36)) if (c.image) images.add(c.image)
}
const out = join(root, 'node_modules/.tmp/mobile')
rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })
const manifest = {}
let before = 0, after = 0
// Keep originals for zoom, social cards and any image that fails either
// the fidelity threshold or a minimum ten percent transfer saving.
async function variant(input, width, minimum) {
  const image = sharp(input).rotate().removeAlpha().toColourspace('srgb')
  if (width) image.resize(width)
  const { data:original, info } = await image.raw().toBuffer({resolveWithObject:true})
  const raw = { width:info.width, height:info.height, channels:info.channels }
  for (const quality of [74,82,90]) {
    const data = await sharp(original,{raw}).webp({quality}).toBuffer()
    if (data.length >= input.length * 0.90) continue
    const pixels = await sharp(data).raw().toBuffer()
    if (pixels.length !== original.length) continue
    let error = 0
    for (let i=0;i<pixels.length;i++) error += (pixels[i]-original[i]) ** 2
    const psnr = 10*Math.log10(255**2*pixels.length/error)
    if (psnr < minimum) continue
    const name = createHash('sha256').update(data).digest('hex').slice(0,16)+'.webp'
    writeFileSync(join(out,name),data)
    before += input.length
    after += data.length
    return name
  }
}
for (const image of images) {
  const input = readFileSync(join(root,'public/cards/thumbs',image.replace(/\.jpg$/,'.webp')))
  if ((await sharp(input).metadata()).hasAlpha) continue
  const name = await variant(input,320,32)
  if (!name) continue
  const tiny = await sharp(input).resize(8,11).webp({quality:30}).toBuffer()
  manifest[image] = { name, preview:tiny.toString('base64') }
}
writeFileSync(join(out,'../mobile.json'),JSON.stringify(manifest))
console.log('Mobile thumbnails:',Object.keys(manifest).length,'of',images.size,'accepted;',before,'to',after,'bytes')
for (const size of [192,512]) {
  await sharp(join(root,'public/favicon.svg'),{density:576}).resize(size,size).png().toFile(join(out,'icon-'+size+'.png'))
}

const {module:{SLIDES}} = await runnerImport(join(root,'src/lib/slides.ts'))
const featured = {}
before = after = 0
for (const {id} of SLIDES) {
  const file = lib.cardsById.get(id)?.image
  if (!file) continue
  const name = await variant(readFileSync(join(root,'public/cards',file)),null,35)
  if (name) featured[file] = '/mobile/'+name
}
writeFileSync(join(out,'../featured.json'),JSON.stringify(featured))
console.log('Featured photos:',Object.keys(featured).length,'accepted;',before,'to',after,'bytes')
