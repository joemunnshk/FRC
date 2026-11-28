import { createFileRoute, Link } from '@tanstack/react-router'
import { cards } from '../lib/cards'

export const Route = createFileRoute('/method')({
  component: MethodPage,
})

/**
 * How the collection was built, and what it is unsure about.
 *
 * Without this page the site's own honesty reads as confusion: fifty-odd
 * entries carry a "Still unresolved" note, prices quote how many sales they
 * rest on, and some cards show no price at all. Each of those is a deliberate
 * choice, and a visitor has no way to tell unless it is written down.
 */
function MethodPage() {
  const withNote = cards.filter((c) => c.note).length
  const measured = cards.filter((c) => c.priceBasis === 'raw').length
  const noPrice = cards.filter((c) => c.priceBasis === 'none').length
  const thin = cards.filter((c) => /too (few|thin)/i.test(c.estimatedValue)).length
  const certs = cards.filter((c) => c.exampleCert).length
  const certNumbers = cards.filter((c) => c.exampleCert?.cert).length
  const mismatched = cards.filter((c) => {
    const [head, tail = ''] = c.setInfo.split(/shown:/i)
    const want = [...head.matchAll(/#\s?(\d+)/g)].map((m) => m[1])
    const have = [...tail.matchAll(/#\s?(\d+)/g)].map((m) => m[1])
    return want.length && have.length && !have.some((n) => want.includes(n))
  }).length

  return (
    <div className="method-page">
      <Link to="/" className="back-link">
        ← Back to all cards
      </Link>

      <h1>How this was built</h1>

      <p className="method-lede">
        Every entry here claims to name a character’s first trading card. That is a stronger claim
        than it sounds, and it is the one this collection has got wrong most often.
      </p>

      <h2>What counts as a first card</h2>
      <p>
        The lowest-numbered card in the earliest set that shows the character. Both halves matter.
        An earlier set beats a lower number — Wolverine’s 1984 Leaf sticker comes before his 1986
        Comic Images one — and within a set, the character’s portrait card usually sits far below
        the dramatic scene card that gets collected. Genie is #6 of the 1993 SkyBox Aladdin set,
        not the #43 scene card this collection named for months.
      </p>
      <p>
        Stickers and promos count. Tattoos, transfers and playing-card decks do not, and where that
        line is arguable the entry says so.
      </p>

      <h2>Where the prices come from</h2>
      <p>
        Sold listings, measured on the card the entry names — never on the set, and never on the
        character’s other cards. {measured} entries carry a figure measured that way. It is the{' '}
        <strong>middle half of sold singles</strong>: the cheapest and dearest quarter are trimmed,
        because a 1966 card’s price is mostly its condition and the tails are not a market.
      </p>
      <p>
        Sealed packs, boxes, lots and “you pick” listings are excluded — each of them inflates the
        top of a band. Certified figures are the median per grade, and every one shows how many
        sales it rests on, because one auction is an anecdote and five are a price.
      </p>
      <p>
        A graded ladder only runs one way: the same card in a better holder is not worth less. Where
        one went backwards the culprit was always a rung resting on a single sale — a damaged copy,
        an auction nobody bid on, a mis-titled listing — so those rungs were removed. A rung with a
        real sample size stays even where the ladder stays bumpy, because then it is the market that
        is bumpy and not the measurement.
      </p>
      <p>
        {thin} entries rest on fewer than six sales and say so. {noPrice} show no price at all:
        either sellers never cite a card number for that set, so only the whole set could be
        measured, or the card could not be isolated from its siblings. A figure for the wrong card
        is worse than no figure.
      </p>

      <h2>What “Still unresolved” means</h2>
      <p>
        {withNote} entries carry a note saying what is open — a card number that may not be the
        lowest, a date resting on a single source, a claim no reachable checklist could settle.
        Those notes are the point, not an embarrassment. A collection of “firsts” that never admits
        doubt is asking to be believed on faith.
      </p>

      <h2>The photographs</h2>
      <p>
        Each card is shown as it was printed. {certs} entries name the grade of the exact copy
        photographed, and {certNumbers} of those give its certification number, so the slab can be
        looked up with the grader. A number is left off where the label could not be read, because
        a lookup that leads nowhere is worse than no lookup. {mismatched} entries show a different
        card from the one indexed, and each says which — the right card has not been found to
        photograph yet.
      </p>

      <h2>Where it is still wrong</h2>
      <p>
        Probably in places nobody has checked. Every entry was re-checked against set checklists and
        sold listings, and more than half were found to name the wrong card — so the sensible
        assumption is that some still do. If you own a card that contradicts an entry, the entry is
        wrong and the card is right.
      </p>

      <Link to="/" className="not-found-link">
        Browse all {cards.length} cards
      </Link>
    </div>
  )
}
