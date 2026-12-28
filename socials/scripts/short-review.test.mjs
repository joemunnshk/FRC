import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cta, reviewShort, reviewTiming } from './short-review.mjs'

const card = { id:'thor', year:1966, image:'thor.jpg', setInfo:'Donruss' }
const brief = { card, sources:[{url:'https://example.org/set'}] }
const script = 'Thor’s first card is about soap. Donruss rewrote the dialogue. ' + cta
const check = (line, text = '') => reviewShort(brief, {youtubeShorts:{script:line},x:{text}}, card)

test('rejects search prompts, pronunciation traps and duplicated lines across draft copy', () => {
  assert.deepEqual(check(script), [])
  for (const line of ['Spot Norbert in the crate.', 'Look between his legs.', 'Read the speech bubble.',
    'Thor got the final cards.', 'Channing Tatum plays Gambit in Avengers Doomsday.', 'Donruss rewrote the dialogue.'])
    assert.ok(check(line + ' ' + script).length, line)
  assert.ok(check(script, 'Can you spot Gambit?').length)
  assert.ok(check(script, 'https://fictionalrookiecards.com/cards/gambit/').length)
  assert.ok(check(script.replace(cta, '')).length)
})

test('holds stale briefs, missing sources and disputed rookies', () => {
  const copy = {youtubeShorts:{script}}
  for (const change of [{year:1965}, {noteKind:'open'}, {estimatedYear:true}, {image:'other.jpg'}])
    assert.ok(reviewShort(brief,copy,{...card,...change}).length)
  assert.ok(reviewShort({card},copy,card).length)
})

test('checks karaoke timing and shot lengths', () => {
  const words = [[{start:0,end:1},{start:1,end:2}]]
  reviewTiming(words,2,[1,1])
  assert.throws(()=>reviewTiming(words,1,[1]))
  assert.throws(()=>reviewTiming(words,2,[0]))
  assert.throws(()=>reviewTiming([],2,[2]))
  assert.throws(()=>reviewTiming([[{start:1,end:0}]],2,[2]))
})
