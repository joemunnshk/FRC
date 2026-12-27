import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Easter eggs, and the two ways to set one off.
 *
 * Type the word into the search box and press Enter, or type it anywhere on
 * the page while nothing is focused. Enter is free: the gallery filters as
 * you type, so pressing it has never done anything, which means nobody can
 * trigger one by accident while searching. That matters here more than it
 * usually would — seven of these words (mario, drake, pokemon, disney, dc,
 * marvel, joel) are among the most common real searches on the site, and an
 * animation that fired every time somebody looked for Marvel would be a tax
 * rather than a delight.
 *
 * Everything an egg does is a class on <html> for a second or two. Nothing
 * blocks, nothing navigates, and the results underneath stay exactly as they
 * were. Under prefers-reduced-motion the movement is dropped and the lines
 * of text are kept.
 */
export interface Egg {
  /** Every spelling that sets it off, already folded. */
  keys: string[]
  /** The class added to <html>. Empty where the egg is only a line of text. */
  cls: string
  /** How long it lasts. 0 means until the next keypress. */
  ms: number
  /** A line shown in the toast. */
  say?: string
  /** A link offered beside the line. */
  link?: { label: string; to: string }
  /** A card to scroll to, by id. */
  card?: string
  /** Sort the gallery, for the one egg that is also a command. */
  sort?: string
  /** The card panel, for the one egg that prints a card. */
  panel?: 'joe'
  /** What it is called on the eggs page. */
  name: string
  /** What it does, for the eggs page. One line, no spoiler needed. */
  what: string
  /** Kept off the eggs page. For the one that is only worth finding. */
  secret?: boolean
}

export const EGGS: Egg[] = [
  {
    // Two years older than the game those colours come from: Luigi's first
    // card is a 1983 Amada menko, Super Mario Bros. is 1985.
    keys: ['mario'],
    cls: 'egg-mario',
    ms: 2600,
    name: 'Mario',
    what: 'The page takes on the colours of a game two years younger than Mario’s first card.',
  },
  {
    keys: ['007', 'bond'],
    cls: 'egg-bond',
    ms: 2200,
    card: 'james-bond-1965-philadelphia',
    say: 'Somportex 1964 #1 — “Sean Connery as James Bond 007 in Goldfinger”.',
    name: '007',
    what: 'A gun barrel, and the page goes to Bond’s first card.',
  },
  {
    // He has spent four games hanging off a ledge that is about to give way.
    keys: ['drake', 'nathan drake'],
    cls: 'egg-drake',
    ms: 2000,
    name: 'Drake',
    what: 'Everything slips, the way it always does under him.',
  },
  {
    keys: ['joel', 'fireflies'],
    cls: 'egg-joel',
    ms: 3200,
    name: 'Joel',
    what: 'Fireflies.',
  },
  {
    keys: ['yugioh', 'yu-gi-oh', 'yu gi oh'],
    cls: 'egg-duel',
    ms: 2800,
    say: 'Bandai, 1998. Konami did not print the first one.',
    name: 'Yu-Gi-Oh!',
    what: 'A duel, and the fact most people get wrong about who printed the first one.',
  },
  {
    keys: ['pokemon', 'pokémon'],
    cls: 'egg-pokemon',
    ms: 3200,
    card: 'charizard-1996-club',
    say: 'A wild CHARIZARD appeared! Bandai Pokémon Club sticker, Japan, May 1996.',
    name: 'Pokémon',
    what: 'A wild Charizard appears, and the page goes to him.',
  },
  {
    keys: ['disney'],
    cls: 'egg-disney',
    ms: 2800,
    name: 'Disney',
    what: 'The whole collection turns black and white.',
  },
  {
    // Refold to make 9 funny pictures.
    keys: ['dc'],
    cls: 'egg-dc',
    ms: 2200,
    name: 'DC',
    what: 'The 1966 sticker strips, refolded.',
  },
  {
    // The 1966 Donruss Marvel cards were printed exactly this cheaply.
    keys: ['marvel'],
    cls: 'egg-marvel',
    ms: 2400,
    name: 'Marvel',
    what: 'Printed as cheaply as Donruss managed in 1966.',
  },
  {
    keys: ['first', 'firsts'],
    cls: 'egg-first',
    ms: 2800,
    say: 'Every first card of its franchise, stamped.',
    name: 'First',
    what: 'Stamps every card that is the first of its franchise.',
  },
  { keys: ['shiny', 'holo', 'prism'], cls: 'egg-shiny', ms: 2600, name: 'Shiny', what: 'Holo.' },
  {
    keys: ['psa 10', 'psa10', 'gem mint'],
    cls: 'egg-slab',
    ms: 2400,
    name: 'Gem mint',
    what: 'Slabs the lot.',
  },
  {
    keys: ['sold'],
    cls: 'egg-sold',
    ms: 2200,
    say: 'Every figure here is a sold listing, not an asking price.',
    name: 'Sold',
    what: 'Says where the prices come from.',
  },
  {
    // Menko was a floor game you won by flipping the other player's card.
    keys: ['menko'],
    cls: 'egg-menko',
    ms: 2000,
    name: 'Menko',
    what: 'Flips the cards, the way the game was won.',
  },
  {
    keys: ['carddass'],
    cls: 'egg-carddass',
    ms: 2600,
    say: 'One hundred yen. Four cards. Out of a machine on the street.',
    name: 'Carddass',
    what: 'The vending machine Bandai sold half this collection out of.',
  },
  {
    keys: ['corocoro', 'coro coro'],
    cls: 'egg-print',
    ms: 2600,
    card: 'pikachu-corocoro-1996',
    say: '15 October 1996. Five days before the game it was advertising.',
    name: 'CoroCoro',
    what: 'Newsprint, and the page goes to the card that came out of the magazine.',
  },
  {
    keys: ['lotus', 'black lotus'],
    cls: 'egg-lotus',
    ms: 2800,
    card: 'magic-1993-alpha',
    say: 'Three mana, free, and banned almost immediately.',
    name: 'Black Lotus',
    what: 'Goes to the card that started trading card games.',
  },
  {
    keys: ['1931'],
    cls: 'egg-sepia',
    ms: 2800,
    card: 'mickey-mouse-1931-wills-24',
    say: 'Walt Disney holds a Mickey Mouse doll on this British cigarette card.',
    name: '1931',
    what: 'Goes to the Wills portrait of Walt Disney and Mickey Mouse.',
  },
  {
    keys: ['oldest'],
    cls: 'egg-sepia',
    ms: 2800,
    card: 'don-quixote-1819-cartes-a-rire-knave-diamonds',
    say: 'Don Quixote and Sancho Panza share a playing card from 1819.',
    name: 'Oldest',
    what: 'Goes to the oldest card in the collection, and ages the page to match.',
  },
  {
    keys: ['centering', 'off centre', 'off center'],
    cls: 'egg-centering',
    ms: 2600,
    say: 'Off-centre. That is most of the difference between a 9 and a 10.',
    name: 'Centering',
    what: 'Knocks every card slightly off-centre.',
  },
  {
    keys: ['misprint', 'error card', 'miscut'],
    cls: 'egg-misprint',
    ms: 2400,
    say: 'The plates have slipped.',
    name: 'Misprint',
    what: 'Misregisters the colours, the way a bad print run does.',
  },
  {
    keys: ['unnumbered'],
    cls: 'egg-unnumbered',
    ms: 3000,
    say: 'Menko carry no numbers. Nor do playing cards. Nor does Alpha. Forty-one entries here name a set rather than a card.',
    name: 'Unnumbered',
    what: 'The reason some entries name a set instead of a card.',
  },
  {
    keys: ['wax', 'rip', 'pack'],
    cls: 'egg-wax',
    ms: 2600,
    say: 'Nothing in this collection was pulled from a pack this century.',
    name: 'Wax',
    what: 'Opens something.',
  },
  { keys: ['xyzzy'], cls: 'egg-xyzzy', ms: 0, say: 'Press any key.', name: 'xyzzy', what: 'Nothing happens.' },
  {
    keys: ['tattoo', 'tattoos', 'pog', 'pogs', 'token', 'transfer'],
    cls: '',
    ms: 4500,
    say: 'Not a card. See rule one.',
    link: { label: 'Definition of a rookie card', to: '/method/' },
    name: 'Not a card',
    what: 'What this collection refuses to count, and where the rule is written down.',
  },
  {
    keys: ['konami'],
    cls: 'egg-konami',
    ms: 2600,
    sort: 'pop-high',
    say: 'Thirty lives. Sorted by how many PSA has graded.',
    name: 'Konami',
    what: 'Thirty lives, and a sort you might actually want.',
  },
  {
    keys: ['holy grail', 'grail'],
    cls: '',
    ms: 2600,
    // This was an empty string, so the egg said "the dearest thing in the
    // collection" and then went nowhere. It is the sealed CoroCoro.
    card: 'pikachu-corocoro-1996',
    say: 'The dearest thing in the collection.',
    name: 'Grail',
    what: 'Goes to the dearest thing here.',
  },
  {
    keys: ['batman'],
    cls: 'egg-batman',
    ms: 2600,
    card: 'batman-1966-topps',
    say: 'Topps, 1966. Card #1, “The Batman”, painted by Norman Saunders.',
    name: 'Batman',
    what: 'The lights go down, a spotlight goes up, and the page goes to his first card.',
  },
  {
    keys: ['may the force be with you', 'the force'],
    cls: 'egg-force',
    ms: 2600,
    card: 'star-wars-1977-topps',
    say: 'Topps, 1977. Luke Skywalker is card #1 of the first 66.',
    name: 'The Force',
    what: 'The grid tips back into the stars.',
  },
  {
    // Star Fox's catchphrase, for a fox whose first card misspells him.
    keys: ['do a barrel roll', 'barrel roll'],
    cls: 'egg-roll',
    ms: 1600,
    say: 'Fox McCloud’s first card is Merlin’s 1993 Nintendo set, #89, where he is spelt Fox McLeod.',
    name: 'Barrel roll',
    what: 'Does what it says.',
  },
  {
    keys: ['upside down', 'the upside down'],
    cls: 'egg-upside',
    ms: 2800,
    card: 'eleven-2017-loot-crate-1',
    say: 'Eleven’s first card came in a Loot Crate wax pack, December 2017.',
    name: 'Upside Down',
    what: 'Hawkins, the other way up.',
  },
  {
    keys: ['sticker', 'stickers', 'peel'],
    cls: 'egg-sticker',
    ms: 2400,
    say: 'Stickers count here. For 58 characters the first thing ever printed was one.',
    name: 'Sticker',
    what: 'Every card starts to peel.',
  },
  {
    keys: ['rookie', 'rookie card'],
    cls: 'egg-rookie',
    ms: 3000,
    say: 'A rookie card is the first card a character ever got. That is the whole rule.',
    link: { label: 'Definition of a rookie card', to: '/method/' },
    name: 'Rookie',
    what: 'Stamps every card RC, and says what that means here.',
  },
  {
    keys: ['joe', 'munnsy', 'joe munns'],
    cls: 'egg-joe',
    ms: 7000,
    panel: 'joe',
    name: 'Joe',
    what: '',
    secret: true,
  },
]

/** Folded once, so a lookup is a map read rather than a scan. */
const BY_KEY = new Map<string, Egg>()
for (const egg of EGGS) for (const k of egg.keys) BY_KEY.set(k, egg)

const LONGEST = Math.max(...[...BY_KEY.keys()].map((k) => k.length))

/**
 * Triggers that are the start of a longer trigger: joe before joel and joe
 * munns, first before firsts, pog before pogs, tattoo before tattoos.
 *
 * Without this, typing "joel" fires the Joe egg on its third letter and
 * swallows the l. A word in this set waits a beat to see whether more is
 * coming, and any further keystroke cancels the wait and re-reads the
 * buffer.
 */
const AMBIGUOUS = new Set(
  [...BY_KEY.keys()].filter((k) => [...BY_KEY.keys()].some((o) => o !== k && o.startsWith(k))),
)

function normalise(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, ' ')
}

function isTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false
  const tag = el.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable
}

export interface EggHooks {
  /** Scroll a card into view in the grid, if it is on screen at all. */
  scrollToCard: (id: string) => void
  /** Change the gallery's sort, for the one egg that is also a command. */
  setSort: (sort: string) => void
  /** The dearest card in the collection, resolved by the caller. */
  dearestCardId: () => string | null
}

export function useEasterEggs(hooks: EggHooks): Egg | null {
  const [active, setActive] = useState<Egg | null>(null)
  const buffer = useRef('')
  const clearAt = useRef<number>(0)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  // The hooks are called from a listener registered once; a ref keeps that
  // listener from going stale without re-registering on every render.
  const hooksRef = useRef(hooks)
  hooksRef.current = hooks

  const pending = useRef<ReturnType<typeof setTimeout> | null>(null)

  const fire = useCallback((egg: Egg) => {
    buffer.current = ''
    if (timer.current) clearTimeout(timer.current)
    // One egg at a time: the class of whatever was running has to come off,
    // or a second egg leaves the first's class behind on <html> forever.
    for (const other of EGGS) if (other.cls) document.documentElement.classList.remove(other.cls)
    setActive(egg)
    if (egg.cls) document.documentElement.classList.add(egg.cls)
    if (egg.sort) hooksRef.current.setSort(egg.sort)
    if (egg.card !== undefined) {
      const id = egg.card || hooksRef.current.dearestCardId()
      // After paint, so a sort or a filter has settled first.
      if (id) requestAnimationFrame(() => hooksRef.current.scrollToCard(id))
    }
    if (egg.ms > 0) {
      timer.current = setTimeout(() => {
        document.documentElement.classList.remove(egg.cls)
        setActive(null)
      }, egg.ms)
    }
  }, [])

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      // An egg that waits is dismissed by anything at all.
      if (active && active.ms === 0) {
        document.documentElement.classList.remove(active.cls)
        setActive(null)
        return
      }

      if (e.key === 'Enter') {
        const el = e.target
        if (el instanceof HTMLInputElement && el.type === 'search') {
          const egg = BY_KEY.get(normalise(el.value))
          if (egg) fire(egg)
        }
        return
      }

      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (isTypingTarget(e.target)) return
      if (e.key.length !== 1) return

      const now = Date.now()
      if (now > clearAt.current) buffer.current = ''
      clearAt.current = now + 1500
      buffer.current = (buffer.current + e.key.toLowerCase()).slice(-LONGEST)
      if (pending.current) clearTimeout(pending.current)

      // Longest match first, so "joe munns" beats "joe" when both are there.
      for (let n = Math.min(LONGEST, buffer.current.length); n > 0; n--) {
        const key = buffer.current.slice(-n)
        const egg = BY_KEY.get(key)
        if (!egg) continue
        if (AMBIGUOUS.has(key)) {
          pending.current = setTimeout(() => fire(egg), 450)
        } else {
          fire(egg)
        }
        return
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [active, fire])

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
      if (pending.current) clearTimeout(pending.current)
      for (const egg of EGGS) if (egg.cls) document.documentElement.classList.remove(egg.cls)
    },
    [],
  )

  return active
}
