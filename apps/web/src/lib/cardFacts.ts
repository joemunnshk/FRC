import type { Card } from './cardBasics'

// Only use explicit identifiers. Dates used for sorting can be approximate,
// and an issue number on a magazine is not a card number.
// Explicit catalogue values take precedence over parsing the printed set line.
// Use null for a field that must be suppressed on a particular issue.
type Fields = 'Maker' | 'Set' | 'Number' | 'Country' | 'Format' | 'Language'
const catalogue: Record<string, Partial<Record<Fields, string | null>>> = {
  'tails-1993-topps': { Maker: 'Ralston Purina', Set: 'Cookie Crisp Sonic the Hedgehog Game Tips', Format: 'Lenticular card', Language: 'English' },
  'dragon-ball-1988-carddass': { Maker: 'Shueisha', Set: 'Weekly Shōnen Jump No. 5 prizes', Language: 'Japanese' },
  'mario-1981-amada-donkey-kong-menko': { Set: 'Donkey Kong', Format: 'Rectangular menko' },
  'mickey-mouse-1935-gum-inc': { Maker: 'Evaristo Juncosa', Set: 'Mickey en la Casa de los Duendes, Serie B', Format: 'Chocolate card', Language: 'Spanish' },
  'mickey-mouse-1931-wills-24': { Set: 'Cinema Stars, 3rd Series', Format: 'Cigarette card' },
  'superman-1940-leader-novelty-1': { Set: 'Superman (R146)', Format: 'Candy box panel' },
  'pikachu-1996-club': { Language: 'Japanese' },
  'spiderman-1966-donruss': { Set: 'Marvel Super Heroes', Format: 'Trading card' },
  'batman-1966-topps': { Set: 'Batman “Black Bat”', Format: 'Trading card' },
}

const makers = /^(Pauls Ice Cream|W\.D\. & H\.O\. Wills|Leader Novelty Candy Co\.|Amada \/ Nintendo|Upper Deck Entertainment|Upper Deck|Topps|Bandai|Mattel|Nintendo|Amada|Top Seika|Donruss|Fleer|Panini|Impel|Comic Images|Wizards of the Coast|Primrose Confectionery|Fantasy Flight Games|Decipher|Kakawow|SkyBox|Nissui)(?=\s|,|$)/i
const country = /\((Japan|USA|UK|Britain|Brazil|Spain|Italy|France|Canada|Australia|Germany|Mexico|Hong Kong|Argentina|Portugal|South Korea|Netherlands|Belgium|Sweden|Finland|Denmark|China|Taiwan)(?=[,)])/
const formats = /\b(telephone card|phone card|menko|playing cards?|board game|card game|sticker sheet|sticker|trading card game|TCG|CCG|gum card|cigarette card)\b/i

export function cardFacts(card: Card) {
  const line = card.setInfo
  if (/^No (trading card release|card identified)/.test(line)) return []
  const numbers = [...line.matchAll(/(?:^|[ ,])(#\d+[ab]|#(?:[A-Z]+ )?(?:[A-Z0-9]+[-/])*[A-Z0-9]+)(?=[ ,)’“‘".]|$)/g)]
  const printed = /\b(?:comic|magazine|issue|volume|vol\.|sheet|box)\s*#|\bunnumbered\b/i.test(line)
    ? undefined : numbers.length === 1 ? numbers[0][1] : undefined
  const pokemon = line.startsWith('Pokémon Card Game')
  const number = printed ?? (pokemon ? line.match(/\b\d{2,3}\/[\dA-Z-]+\b/)?.[0] : undefined)
    ?? (/\bunnumbered\b/i.test(line) && !numbers.length ? 'Unnumbered' : undefined)
  const format = /sticker sheet/i.test(line) ? 'Sticker sheet'
    : card.sticker ? 'Sticker' : pokemon ? 'Trading card game' : line.match(formats)?.[1]
  const prefix = printed ? line.slice(0, line.indexOf(printed)).trim() : ''
  const set = line.match(/^Pokémon Card Game (?:[^‘,]* )?‘([^’]+)’ \d+\//)?.[1]
    ?? line.match(/^(?:Bandai |Top Seika )(Pokémon (?:Club Part \d+|Snack|GBA Card Gum))\b/)?.[1]
    ?? line.match(/^Mattel (Mystery at Hogwarts) board game/)?.[1]
    ?? (prefix && !prefix.includes(',') ? prefix.replace(makers, '').trim() : undefined)
  const date = line.match(/\b(\d{1,2} (?:January|February|March|April|May|June|July|August|September|October|November|December) \d{4})\)/)?.[1]
  const release = date && !card.estimatedYear && date.endsWith(String(card.year)) ? date : undefined
  const facts = {
    [release ? 'Released' : 'Year']: release ?? (card.year ? String(card.year) + (card.estimatedYear ? ' (estimated)' : '') : undefined),
    Set: set && set.length < 90 && !/^(?:card|sticker|promo)$/i.test(set) ? set : undefined,
    Maker: line.startsWith('Pepys ‘Snow White') ? 'Castell Brothers' : line.match(makers)?.[1],
    Number: number,
    Country: line.includes('(Castell Brothers, UK,') ? 'UK' : line.match(country)?.[1] ?? (line.endsWith(', Japan') ? 'Japan' : undefined),
    Format: format && format[0].toUpperCase() + format.slice(1),
    Language: line.match(/\b(English|Japanese|French|German|Spanish|Italian|Portuguese|Swedish) (?:edition|captions|text)\b/)?.[1],
    ...catalogue[card.id],
    ...(line.startsWith('Showa Note Dragon Ball Karuta') && {
      Maker: 'Showa Note', Set: 'Dragon Ball Karuta', Number: 'Unnumbered', Format: 'Karuta picture card', Language: 'Japanese',
    }),
  }
  return Object.entries(facts).filter(([, value]) => value)
}
