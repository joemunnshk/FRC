// Editorial windows affect draft selection only. They never schedule a post.
const winter = [
  'rubeus-hagrid-2000-mystery-at-hogwarts',
  'avengers-1966-donruss',
  'albus-dumbledore-2000-mystery-at-hogwarts',
]
const summer = ['spiderman-1966-donruss', 'superman-1940-leader-novelty-1']

export function priorities(date) {
  if (date >= '2026-12-25' && date <= '2027-01-31') return winter
  return isSummer(date) ? summer : []
}

function isSummer(date) {
  return ['06', '07', '08'].includes(date.slice(5,7))
}

export function eligible(card, date) {
  if (!card?.categories?.includes('rookies') || card.noteKind === 'open' || card.estimatedYear) return false
  if (['Spider-Man', 'Superman'].includes(card.character) && !isSummer(date)) return false
  // The Cropan and Topps sets both date to 1975. Hold the affected sets for review.
  if (Number(card.year) === 1975 && /cropan|topps.*comic book heroes/i.test(card.id+' '+card.setInfo)) return false
  if (card.id === 'superman-1940-leader-novelty-1') return false // disputed order versus Gum Inc.
  // Some catalogue entries document a competing issue without an open flag.
  if (/whether .{0,100}(?:came before|came first|predates?).{0,50}(?:not known|unknown|unclear)|may be earlier than|may predate|might have come first/i.test(card.note || '')) return false
  return !/could have come first|may have come first|order (?:is |remains )?(?:unclear|unknown|uncertain)|release order|possibly earlier|date disputed|no confirmed|not confirmed|tentative|unresolved|unclear which|might predate|unable to verify/i.test(card.note || '')
}

const screenHooks = {
  'rubeus-hagrid-2000-mystery-at-hogwarts': "Before Nick Frost played Hagrid on HBO, Mattel gave him a lantern and the power to swap two players on the board.",
  'avengers-1966-donruss': "Long before Avengers: Doomsday, Captain America opened the 1966 Donruss set with a joke about class parties.",
  'albus-dumbledore-2000-mystery-at-hogwarts': "Before John Lithgow played Dumbledore on HBO, his first card was a hall pass.",
}

export function screenHook(id, date) {
  return priorities(date).includes(id) ? screenHooks[id] : undefined
}
