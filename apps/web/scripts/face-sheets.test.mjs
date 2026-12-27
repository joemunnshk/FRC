import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import ids from '../src/data/heads.json' with { type: 'json' }
import { faceSheets } from './face-sheets.mjs'

test('every production view references the original portrait bytes', () => {
  const dir = fileURLToPath(new URL('../public/cards/heads', import.meta.url))
  const sheets = new Map()
  const paths = faceSheets(dir, ids, (file, svg) => sheets.set(file, svg))
  assert.ok(sheets.size < ids.length / 4)
  ids.forEach((id, index) => {
    const [file, view] = paths[index].split('#')
    const position = Number(view.slice(1)) * 160
    const bytes = readFileSync(dir + '/' + id + '.webp').toString('base64')
    assert.ok(sheets.get(file).includes(`<view id="${view}" viewBox="${position} 0 160 160"/><image x="${position}" width="160" height="160" xlink:href="data:image/webp;base64,${bytes}"`), id)
  })
})

test('every Pokémon view preserves the 240px artwork, including the final partial sheet', () => {
  const dir = fileURLToPath(new URL('../public/cards/pokemon', import.meta.url))
  const numbers = JSON.parse(readFileSync(new URL('../src/data/pokedex.json', import.meta.url))).map(d => d.no)
  const sheets = new Map()
  const paths = faceSheets(dir, numbers, (file, svg) => sheets.set(file, svg), { width: 240 })
  assert.ok(sheets.size <= Math.ceil(numbers.length / 6))
  numbers.forEach((no, i) => {
    const [file, view] = paths[i].split('#')
    const x = Number(view.slice(1)) * 240
    const bytes = readFileSync(dir + '/' + no + '.webp').toString('base64')
    assert.ok(sheets.get(file).includes(`<view id="${view}" viewBox="${x} 0 240 240"/><image x="${x}" width="240" height="240" xlink:href="data:image/webp;base64,${bytes}"`), String(no))
  })
})
