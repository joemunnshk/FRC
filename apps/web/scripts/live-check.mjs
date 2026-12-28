// Read-only probes. Follow only links belonging to the production site.
import assert from 'node:assert/strict'
import { gzipSync } from 'node:zlib'
const site = 'https://fictionalrookiecards.com'
const images = 'https://images.fictionalrookiecards.com'
async function get(path, type) {
  const url = new URL(path, site)
  assert.ok([site,images,'https://frc-card-images.pages.dev'].includes(url.origin))
  const response = await fetch(url,{signal:AbortSignal.timeout(15000),redirect:'error'})
  assert.equal(response.status,200,url.href)
  assert.match(response.headers.get('content-type') ?? '',type,url.href)
  const bytes = Buffer.from(await response.arrayBuffer())
  assert.ok(bytes.length,url.href)
  return bytes
}
if (process.env.IMAGES_ONLY) {
  const {files} = JSON.parse(await get(images+'/image-index.json',/json/))
  for (const [file] of [files[0],files.at(-1)]) await get(images+'/'+file,/^image\//)
} else {
  const home = (await get('/',/html/)).toString()
  assert.ok(gzipSync(home).length<35000,'Homepage grew beyond its budget')
  const js = home.match(/src="(\/assets\/index-[^"]+\.js)"/)?.[1]
  assert.ok(js)
  assert.ok(gzipSync(await get(js,/javascript/)).length < 125000,'Entry script grew beyond its budget')
  await get('/directory/',/html/)
  await get('/offline.js',/javascript/)
  const manifest = JSON.parse(await get('/manifest.webmanifest',/json|manifest/))
  for (const icon of manifest.icons) await get(icon.src,/image\/png/)
  const lists = JSON.parse(await get('/first-images.json',/json/))
  for (const path of ['/','/pokemon/','/franchise/','/tcg/']) {
    assert.ok(lists[path]?.length,path)
    await get(lists[path][0],/^image\//)
  }
  const card = (await get('/cards/pikachu-1996-club/',/html/)).toString()
  const data = card.match(/href="(\/card-data\/[^"]+)"/)?.[1]
  assert.ok(data)
  assert.ok(JSON.parse(await get(data,/json/))['pikachu-1996-club']?.card)
}
console.log('Live release checks passed.')
