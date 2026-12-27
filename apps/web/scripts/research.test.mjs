import assert from 'node:assert/strict'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { runnerImport } from 'vite'
import cards from '../src/data/cards.json' with { type: 'json' }
import changes from '../src/data/changes.json' with { type: 'json' }

const load = async name => (await runnerImport(fileURLToPath(new URL('../src/lib/' + name + '.ts', import.meta.url)))).module
const { leadsFor } = await load('research')
const { cardFacts } = await load('cardFacts')
const find = id => cards.find(c => c.id === id)

test('only primary entries need photos and an informational note does not open a question', () => {
  const card = { ...find('pikachu-1996-club'), noteKind: 'info', note: 'Confirmed' }
  assert.deepEqual(leadsFor(card), [])
  assert.deepEqual(leadsFor({ ...card, image: '' }).map(x => x.topic), ['photos'])
  assert.deepEqual(leadsFor({ ...card, image: '', categories: ['cards-only'] }), [])
  assert.deepEqual(leadsFor({ ...card, image: '', setInfo: 'No trading card release' }), [])
  assert.equal(leadsFor({ ...card, estimatedYear: true })[0].topic, 'dates')
})

test('every change links to a current entry and appears newest first', () => {
  for (const [i, change] of changes.entries()) {
    assert.ok(find(change.id), change.id)
    if (i) assert.ok(change.date <= changes[i - 1].date)
  }
})

test('card facts preserve printed identifiers and avoid ambiguous numbers and sorting dates', () => {
  const facts = setInfo => Object.fromEntries(cardFacts({ setInfo, year: 1996, released: '1996-05-21' }))
  assert.equal(facts('Topps #AA-000').Number, '#AA-000')
  assert.equal(facts('Secret Lair #SLD 2202 ‘Abby’').Number, '#SLD 2202')
  assert.equal(facts('CoroCoro Comic #223').Number, undefined)
  assert.equal(facts('Topps #4 or #5').Number, undefined)
  assert.equal(facts('Bandai sticker (Japan, late May 1996)').Released, undefined)
  assert.equal(Object.fromEntries(cardFacts(find('volbeat-2003-miracle-of-the-desert'))).Number, '004/053')
  assert.equal(Object.fromEntries(cardFacts(find('corphish-2003-top-seika-gba-097'))).Year, '2003 (estimated)')
})

test('estimated cereal and karuta picks each keep one standard alternative', async () => {
  const { cardsInTab } = await load('cards')
  const primary = cardsInTab('rookies')
  const ordinary = cardsInTab('rookies', { oddballs: true, stickers: true })
  for (const character of ['Tails', 'Chi-Chi', 'Krillin', 'Master Roshi', 'Shenron', 'Android 8']) {
    const matches = primary.filter(c => c.character === character)
    assert.equal(matches.length, 1)
    const [card] = matches
    const facts = Object.fromEntries(cardFacts(card))
    assert.equal(facts.Year, character === 'Tails' ? '1992 (estimated)' : '1987 (estimated)')
    assert.equal(facts.Format, character === 'Tails' ? 'Lenticular card' : 'Karuta picture card')
    assert.equal(facts.Number, 'Unnumbered')
    assert.deepEqual(ordinary.filter(c => c.character === character).map(c => c.id), [card.ordinaryInstead])
  }
})

test('explicit open questions keep their context and are searchable alongside photos', () => {
  const card = { ...find('pikachu-1996-club'), estimatedYear: false, noteKind: 'open', note: 'Is there an earlier card?', image: '' }
  const leads = leadsFor(card)
  assert.deepEqual(leads.map(l => l.topic), ['earlier', 'photos'])
  assert.equal(leads[0].context, card.note)
  for (const c of cards) {
    if (c.noteKind === 'open' && c.note && c.categories.includes('rookies') && !c.virtual
        && !c.setInfo.startsWith('No trading card release')) {
      assert.ok(leadsFor(c).some(l => l.topic !== 'photos'), c.id)
    }
  }
})

test('earlier rookies keep game milestones, solo portraits and sales on the right cards', async () => {
  const { cardsInTab } = await load('cards')
  const picks = (name, hide = {}) => cardsInTab('rookies', hide).filter(c => c.character === name)
  assert.deepEqual(picks('Kuriboh').map(c => c.year), [1998])
  assert.deepEqual(picks('Kuriboh', { stickers: true }).map(c => c.year), [2000])
  assert.equal(picks('Megatron')[0].priceBasis, 'none')
  assert.equal(find('transformers-1985-megatron-97').priceBasis, 'raw')
  for (const [name, year, gameYear] of [['Cliffjumper', 1985, 2018], ['MetalGreymon', 1998, 1999]]) {
    assert.deepEqual(picks(name).map(c => c.year), [year])
    assert.ok(cardsInTab('tcg').some(c => c.character === name && c.year === gameYear))
  }
  for (const name of ['Snake Eyes', 'Scarlett', 'Cobra Commander']) {
    assert.deepEqual(picks(name).map(c => c.year), [1982])
    assert.equal(picks(name)[0].priceBasis, 'none')
    assert.deepEqual(picks(name, { oddballs: true }).map(c => c.year), [1986])
  }
  for (const name of ['Garurumon', 'Greymon', 'Angemon', 'Agumon', 'Gabumon', 'MetalTyrannomon', 'Megadramon']) {
    const [group] = picks(name)
    assert.ok(group.cameo, name)
    assert.deepEqual(picks(name, { cameos: true }).map(c => c.id), [group.starringInstead])
  }
})

test('album cards keep one rookie per character and preserve later sales and filter choices', async () => {
  const { cardsInTab } = await load('cards')
  const franchise = { Robin: 'Batman', Dracula: 'Dracula', 'Mickey Mouse': 'Disney', 'Charlie Brown': 'Peanuts', Snoopy: 'Peanuts' }
  const picks = (name, hide = {}) => cardsInTab('rookies', hide).filter(c =>
    c.character === name && c.franchise === (franchise[name] ?? 'Frozen'))
  for (const [name, year] of [['Charlie Brown', 1971], ['Snoopy', 1971], ['Robin', 1949], ['Dracula', 1954], ['Mickey Mouse', 1930]]) {
    assert.deepEqual(picks(name).map(c => c.year), [year])
    assert.equal(picks(name)[0].priceBasis, 'none')
  }
  assert.equal(picks('Mickey Mouse')[0].estimatedYear, true)
  assert.equal(find('robin-1966-topps-2').priceBasis, 'raw')
  assert.equal(find('peanuts-1991-tuff-stuff-preview').priceBasis, 'set')
  for (const name of ['Anna', 'Elsa', 'Olaf', 'Hans']) {
    const [first] = picks(name)
    assert.equal(first.year, 2013)
    assert.deepEqual(picks(name, { stickers: true }).map(c => c.year), [2014])
    if (first.cameo) assert.deepEqual(picks(name, { cameos: true }).map(c => c.id), [first.starringInstead])
  }
})

test('paired sticker names share one pick and keep their printed suffixes', async () => {
  const { cardsInTab, matchesSearch, universeFirsts } = await load('cards')
  const kids = cardsInTab('rookies').filter(c => c.franchise === 'Garbage Pail Kids')
  assert.equal(kids.length, 89)
  assert.equal(universeFirsts.find(c => c.franchise === 'Garbage Pail Kids').character, 'Nasty Nick')
  for (const card of kids) {
    const number = Object.fromEntries(cardFacts(card)).Number
    assert.match(number, /^#\d+a$/)
    assert.ok(card.extraImages.some(image => image.caption.startsWith(number.replace(/a$/, 'b'))))
  }
  for (const [alias, name] of [['Evil Eddie', 'Nasty Nick'], ['Blasted Billy', 'Adam Bomb'], ['Fran Fran', 'Double Heather'], ['Valerie Vomit', "Barfin' Barbara"]]) {
    assert.ok(matchesSearch(kids.find(c => c.character === name), alias))
  }
  assert.equal(kids.filter(c => matchesSearch(c, 'Spacey Stacy')).length, 2)
  assert.equal(Object.fromEntries(cardFacts(find('mickey-mouse-1935-gum-inc'))).Maker, 'Evaristo Juncosa')
})
