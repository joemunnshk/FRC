/**
 * A card's `franchise` is the precise entity the card belongs to — and on the
 * Media tab it is load-bearing, because those names and their revenue figures
 * come straight from Wikipedia's highest-grossing franchises list. "Marvel
 * Cinematic Universe" ($35.2B) and "Spider-Man" ($26.8B) are two separate rows
 * there, so neither name can be rewritten without making the ranking lie.
 *
 * A universe is the broader world a character actually lives in. Iron Man's
 * first card is 1966 Donruss, decades before the MCU existed, so on the Icons
 * tab he belongs under "Marvel". This map is the only place that grouping is
 * defined: a franchise missing from it is its own universe.
 */
const FRANCHISE_UNIVERSE: Record<string, string> = {
  // Marvel — split across five ranked franchises plus the comics line itself.
  'Marvel Cinematic Universe': 'Marvel',
  'Spider-Man': 'Marvel',
  'X-Men': 'Marvel',
  'Avengers': 'Marvel',
  'Fantastic Four': 'Marvel',
  'Venom': 'Marvel',

  // DC — Superman is ranked twice on the media list, as himself and as the DCEU.
  'Batman': 'DC',
  'Superman': 'DC',
  'DC Extended Universe': 'DC',
  'Wonder Woman': 'DC',
  'Aquaman': 'DC',
  'The Flash': 'DC',
  'Green Lantern': 'DC',
  'Metal Men': 'DC',
  'Watchmen': 'DC',

  // Walt Disney Animation and Pixar, the Princess line and the Lorcana cards.
  'Disney Princess': 'Disney',
  'Aladdin': 'Disney',
  'Beauty and the Beast': 'Disney',
  'Frozen': 'Disney',
  'The Lion King': 'Disney',
  'Winnie-the-Pooh': 'Disney',
  'Disney Lorcana': 'Disney',
  'Toy Story': 'Disney',
  'Cars': 'Disney',
  'Monsters, Inc.': 'Disney',
  'Finding Nemo': 'Disney',
  'The Incredibles': 'Disney',
  'Pirates of the Caribbean': 'Disney',
  'Lilo & Stitch': 'Disney',
  'The Nightmare Before Christmas': 'Disney',
  'The Little Mermaid': 'Disney',
  'Mulan': 'Disney',
  'Moana': 'Disney',
  'Sleeping Beauty': 'Disney',
  'Cinderella': 'Disney',
  'Tangled': 'Disney',
  'Pocahontas': 'Disney',
  'Brave': 'Disney',
  'The Princess and the Frog': 'Disney',
  'Wreck-It Ralph': 'Disney',
  'Up': 'Disney',
  'WALL·E': 'Disney',
  'Ratatouille': 'Disney',
  'Inside Out': 'Disney',
  'Coco': 'Disney',
  'Dumbo': 'Disney',
  'Bambi': 'Disney',
  'The Jungle Book': 'Disney',
  '101 Dalmatians': 'Disney',
  'Encanto': 'Disney',
  'Zootopia': 'Disney',
  'Big Hero 6': 'Disney',
  'Hercules': 'Disney',
  'DuckTales': 'Disney',

  // Nintendo. Pokémon stands on its own: it is bigger than most of the
  // companies on this list, and burying Pikachu in a Nintendo list makes the
  // one thing a visitor came for harder to find. Super Mario used to be the
  // second exception, and a Mario shelf beside a Nintendo shelf confused more
  // than it helped (Joe, 13 Dec), so Mario is folded in. A search for
  // "mario" still brings up the whole Mario world, Donkey Kong included,
  // through the search vocabulary.
  'Super Mario': 'Nintendo',
  'Donkey Kong': 'Nintendo',
  'The Legend of Zelda': 'Nintendo',
  'Kirby': 'Nintendo',
  'Metroid': 'Nintendo',
  'Animal Crossing': 'Nintendo',
  'Star Fox': 'Nintendo',
  'Fire Emblem': 'Nintendo',
  'Kid Icarus': 'Nintendo',
  'Pikmin': 'Nintendo',
  'Splatoon': 'Nintendo',
  'EarthBound / Mother': 'Nintendo',
  'Game & Watch': 'Nintendo',
  'Ice Climber': 'Nintendo',
  'F-Zero': 'Nintendo',

  'Wizarding World': 'Harry Potter',

  // The Avatar world's later series belong with the first (Joe, 12 Dec 2026).
  'The Legend of Korra': 'Avatar: The Last Airbender',
  'Avatar: Seven Havens': 'Avatar: The Last Airbender',

  // Card games named after the world they draw on — Luffy is an icon of One
  // Piece, not of the card game that happens to hold his first card.
  'Star Wars CCG': 'Star Wars',
  'Star Wars: Unlimited': 'Star Wars',
  'One Piece Card Game': 'One Piece',

  'Harry Potter TCG': 'Harry Potter',
  'Gundam Card Game': 'Mobile Suit Gundam',
  'Transformers TCG': 'Transformers',
  // Spin-offs merged into their parent (Joe, 17 Dec 2026), so the parent's
  // cast counts when picking the franchise first: Saul's BCS1 and Optimus
  // Prime's 2007 film #1 are already filed under the parent.
  'Better Call Saul': 'Breaking Bad',
  'Transformers (film)': 'Transformers',
  // Wednesday herself is filed under The Addams Family (1964).
  'Wednesday': 'The Addams Family',
  'VS System': 'Marvel',
  'OverPower': 'Marvel',
  'Dragon Ball Super Card Game': 'Dragon Ball',

  'Middle-earth': 'The Lord of the Rings',
  'The Lord of the Rings TCG': 'The Lord of the Rings',
}

/**
 * The universe a franchise counts under when picking each universe's first
 * card. Pokémon Characters (Ash, Misty, Team Rocket...) is its own shelf in
 * the Franchise filter (Joe, 13 Dec), but they are the Pokémon world's
 * people, so Pokémon keeps a single franchise first.
 */
export function firstsUniverse(franchise: string): string {
  return franchise.trim() === 'Pokémon Characters' ? 'Pokémon' : getUniverse(franchise)
}

/** The universe a franchise sits in. Unmapped franchises stand on their own. */
export function getUniverse(franchise: string): string {
  const name = franchise.trim()
  return FRANCHISE_UNIVERSE[name] ?? name
}

/**
 * Who the franchise is about. Used only to break an exact tie for the
 * franchise first: two characters on the same card, or on cards of one set
 * that print no number. It never beats an earlier date or a lower number.
 */
export const UNIVERSE_LEAD: Record<string, string> = {
  'Avatar: The Last Airbender': 'Aang',
  'Breaking Bad': 'Walter White',
  'Danny Phantom': 'Danny Phantom',
  'Doctor Who': 'The Doctor',
  'Don Quixote': 'Don Quixote',
  'Dragon Ball': 'Son Goku',
  'Family Guy': 'Peter Griffin',
  'Gremlins': 'Gizmo',
  'Harry Potter': 'Harry Potter',
  'Ice Climber': 'Ice Climbers',
  'Jak and Daxter': 'Jak',
  'Kingdom Hearts': 'Sora',
  'Lost': 'Jack Shephard',
  'Minecraft': 'Steve',
  'Mobile Suit Gundam': 'RX-78-2 Gundam',
  'Nintendo': 'Mario',
  'One Piece': 'Monkey D. Luffy',
  'Peaky Blinders': 'Thomas Shelby',
  'Pokémon': 'Pikachu',
  'Portal': 'Chell',
  'Power Rangers': 'Akaranger',
  'Ratchet & Clank': 'Ratchet',
  'Rick and Morty': 'Rick Sanchez',
  'Seinfeld': 'Jerry Seinfeld',
  'Shrek': 'Shrek',
  'Squid Game': 'Seong Gi-hun',
  'Star Trek': 'Spock',
  'Studio Ghibli': 'Totoro',
  'Stranger Things': 'Eleven',
  'The Big Bang Theory': 'Sheldon Cooper',
  'The Flintstones': 'Fred Flintstone',
  'The Goonies': 'Mikey',
  'The Muppets': 'Miss Piggy',
  'The Powerpuff Girls': 'Blossom',
  'The Sopranos': 'Tony Soprano',
  'The Walking Dead': 'Rick Grimes',
  'Uncharted': 'Nathan Drake',
}
