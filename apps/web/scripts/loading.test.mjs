import { runnerImport } from 'vite'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import assert from 'node:assert/strict'
const { module: { picturesIn } } = await runnerImport(fileURLToPath(new URL('../src/lib/warmPage.ts', import.meta.url)))
const image = src => `<img src="${src}">`
test('preloading targets only the chosen grid and limits the first row to six images', () => {
  const thumbs = Array.from({length: 18}, (_, i) => `https://images.fictionalrookiecards.com/cards/thumbs/${i}.webp`)
  const html = image('/hero.jpg') + '<div class="card-grid">' +
    image('https://example.org/cards/thumbs/ignored.webp') + image(thumbs[0]) + thumbs.map(image).join('')
  assert.deepEqual(picturesIn(html), thumbs.slice(0, 6))
})
test('card preload uses the image host, local fallback or pending asset exactly once', () => {
  const src = 'https://images.fictionalrookiecards.com/cards/card.jpg'
  assert.deepEqual(picturesIn(`<link rel="preload" as="image" href="${src}"><main>` +
    image(src) + image('/cards/a.jpg') + image('/recent/cards/b.jpg')), [src, '/cards/a.jpg', '/recent/cards/b.jpg'])
})
