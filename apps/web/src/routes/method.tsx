import { createFileRoute, Link } from '@tanstack/react-router'
import { cards } from '../lib/cards'
import { cardDetails } from '../lib/cardDetails'
import { METHOD_TITLE, usePageTitle } from '../lib/pageTitle'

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
  usePageTitle(METHOD_TITLE)
  const withNote = cards.filter((c) => c.note).length
  const measured = cards.filter((c) => c.priceBasis === 'raw').length
  const noPrice = cards.filter((c) => c.priceBasis === 'none').length
  const thin = cards.filter((c) => /too (few|thin)/i.test(cardDetails[c.id].estimatedValue)).length
  const certs = cards.filter((c) => cardDetails[c.id].exampleCert).length
  const certNumbers = cards.filter((c) => cardDetails[c.id].exampleCert?.cert).length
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

      <h2 id="rookie">What counts as a rookie card</h2>
      {/* The masthead link lands on this heading, so the four tests follow it
          immediately. They used to sit under two paragraphs of background,
          which put the thing the link promised below the fold. The background
          is still here — it just comes after the answer now. */}
      <p>
        Fictional characters have no rookie season to anchor the term, so this collection uses four
        tests. An entry has to pass all four.
      </p>
      <ol className="rule-list">
        <li>
          <strong>It has to be a card.</strong> Something PSA or CGC would put in a holder:
          licensed cardboard, printed to be kept. Stickers, menko, promos, telephone cards and
          playing-card decks all count, and all are graded. Tattoos, transfers, pogs and tokens do
          not — nothing you stick to your arm or stack on a table. Where the line is arguable the
          entry says so out loud.
        </li>
        <li>
          <strong>It has to be officially licensed.</strong> Printed under licence from whoever owns
          the character. Custom cards, fantasy issues and unlicensed reprints are not firsts, however
          old they look.
        </li>
        <li>
          <strong>It has to be the earliest set.</strong> An earlier set beats a lower number every
          time. Wolverine’s 1984 Leaf sticker comes before his 1986 Comic Images one.
        </li>
        <li>
          <strong>Within that set, the lowest-numbered card that shows the character in the
          artwork.</strong> Shows, not names. A character on the card is on the card whether or not
          the caption mentions them, and the scene card collectors chase usually sits far above the
          one that comes first. Genie is #6 of the 1993 SkyBox Aladdin set, not the #43
          scene card this collection named for months.
        </li>
      </ol>
      <p>
        The first test used to be narrower: telephone cards and playing-card decks were excluded on
        the grounds that you use them rather than collect them. That line never survived contact
        with the collection. Donald Duck’s 1938 first card is from a card game, Winnie-the-Pooh’s
        1965 first card is from a card game, and Hello Kitty’s 1976 first card is an ordinary
        playing deck. Japanese telephone cards are catalogued, traded and graded exactly like
        trading cards, and through the 1980s they were often the only licensed card a character
        had. So the rule now asks what it should have asked from the start: was it printed on card
        stock, under licence, with the character on it.
      </p>
      <p>
        The fourth test assumes a number, and plenty of sets never printed one. Magic’s 1993 Alpha
        has 295 cards and no collector numbers; Decipher’s Star Wars and Lord of the Rings sets,
        Sorcery, and most album stickers are the same. Where a set numbers nothing, the rule cannot
        pick a card, so the entry names the one the set is known by — Black Lotus, Darth Vader, the
        One Ring — and says in its own set line that no number exists. That is a judgement, not a
        measurement, and it is marked as one rather than dressed up as a checklist position.
      </p>
      <p>
        The fourth test is the one this collection keeps getting wrong, and it has a tell: when a
        set’s title character is indexed at anything other than its first card, the number is
        probably wrong. Every such entry is now flagged and re-checked.
      </p>
      <p>
        There is no agreed definition to borrow, even in sports cards where the term comes from.
        PSA’s own glossary is loose: a player’s first year of cards, and a player may have several
        rookie cards. Other collectors insist on the first widely distributed card in a licensed
        manufacturer’s base set, which is why Mickey Mantle’s 1952 Topps is called his rookie by
        almost everyone although his 1951 Bowman came first.
      </p>

      <h2>Where the prices come from</h2>
      <p>
        Sold listings, measured on the card the entry names, never on the set, and never on the
        character’s other cards. {measured} entries carry a figure measured that way. It is the{' '}
        <strong>middle half of sold singles</strong>: the cheapest and dearest quarter are trimmed,
        because a 1966 card’s price is mostly its condition and the tails are not a market.
      </p>
      <p>
        Sealed packs, boxes, lots and “you pick” listings are excluded. Each of them inflates the
        top of a band. Certified figures are the median per grade, and every one shows how many
        sales it rests on, because one auction is an anecdote and five are a price.
      </p>
      <p>
        A graded ladder only runs one way: the same card in a better holder is not worth less. Where
        one went backwards the culprit was always a rung resting on a single sale: a damaged copy,
        an auction nobody bid on, a mis-titled listing. Those rungs were removed. A rung with a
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
        {withNote} entries carry a note saying what is open: a card number that may not be the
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
        card from the one indexed, and each says which. The right card has not been found to
        photograph yet.
      </p>

      <h2>Where it is still wrong</h2>
      <p>
        Probably in places nobody has checked. Every entry was re-checked against set checklists and
        sold listings, and more than half were found to name the wrong card, so the sensible
        assumption is that some still do. If you own a card that contradicts an entry, the entry is
        wrong and the card is right.
      </p>

      <Link to="/" className="not-found-link">
        Browse all {cards.length} cards
      </Link>
    </div>
  )
}
