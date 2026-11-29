# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Collectors of trading cards, arriving mostly to browse and discover rather than
to look something up. The confirmed primary job is **browse and discover** —
finding first cards, and characters, they did not know existed. Citation and
fact-settling happen, but they are not what brings people in.

The reader is assumed to know what a trading card is and roughly what "rookie
card" means in sports. They are not assumed to know menko, Carddass, Primrose
Confectionery, or any of the non-English issues the collection leans on.

## Product Purpose

A reference database of fictional characters' first trading cards: for each
character, the earliest card that exists, with the set, the year, the card
number, what the card shows, what it sells for, and the evidence behind the
claim.

It exists because that first card is genuinely hard to establish. Sellers,
graders and price guides routinely disagree, and the answer is often an obscure
foreign food-issue set rather than the American set the hobby assumes. Success
is a reader trusting an entry enough to repeat it, and finding something they
did not expect on the way.

## Positioning

The mechanism a neighbouring site could not truthfully copy is the **stated
rule plus the disclosed working**:

- One published test for what counts (see `/method`), applied consistently.
- Every card number read off the card or its graded label, not taken from a
  seller's title.
- Prices measured on the named card only, with the number of sales shown.
- Disagreements with the market written down rather than smoothed over, and
  gaps stated as gaps ("Still unresolved…") rather than filled with a guess.

## Operating Context

- Read on desktop and phone. Phone matters: the gallery is browsed in idle
  moments.
- Content is maintained by one person through a local-only admin app
  (`apps/admin`), which writes `apps/web/src/data/cards.json`.
- Deployed as a static build to GitHub Pages on push to `main`.
- Pre-public-launch at time of writing.

## Capabilities and Constraints

- A gallery of all cards, filterable by three overlapping categories
  (Media / Card Games / Icons), searchable by character and set.
- A page per card: image, set and year, description, fun facts, price, sources,
  and an optional "Still unresolved" note.
- A `/method` page stating the four tests a card must pass.
- Outbound search links to eBay, and to Mercari for Japanese issues.
- Static site: no accounts, no server, no database, no personalisation.
- **Facts in `cards.json` are locked.** Names, years, sets, card numbers,
  prices, graders, grades, cert numbers, dates and attributions are not
  editorial material. Only wording may change.
- Cards vary wildly in shape — graded slabs, raw cards, landscape promos, boxed
  sets — so every image is mounted with margin rather than cropped to fill.

### Terminology

- **Rookie card** — the first card a character appears on, by the site's own
  four tests, which are published on `/method`.
- **Menko** — Japanese thick-paper game cards; mostly unnumbered, which is why
  several entries say so instead of giving a number.
- **Price basis** — how a figure was measured: raw, graded, mixed, sealed, set,
  asking, or none.
- **Still unresolved** — a disclosed gap or doubt on an entry.

## Brand Commitments

Collector Crypt's identity, as recorded in `.brand-collector-crypt.md` and
applied in the header comment of `apps/web/src/index.css`. Binding, and not to
be reinterpreted: page black, Inter for text, a monospace used only in capitals
for catalogue furniture, and the blue-to-red signature gradient used sparingly
as a single hairline rule.

Voice, from the brand deck verbatim: *"bridges retro tech enthusiasts and modern
collectors… nostalgic yet forward-thinking, with the mix of inovation and
passion for collecting."*

The site's own voice, as written: dry, factual, catalogue register. It states
what a card is and what is known about it, and says plainly when something is
not known. It does not sell.

## Evidence on Hand

- 320 indexed cards in `apps/web/src/data/cards.json`.
- Card images in `apps/web/public/cards/`, sourced from listings and graded
  slabs; originals kept out of the repo.
- `MARKET-DISAGREEMENTS.md` — every case where the site's rule and the market
  disagree, with the ruling.
- `RELEASE-AUDIT.md`, `CONTENT-AUDIT.md` — what was checked and what is left.
- `scripts/audit.js` — mechanical self-checks over the data.

## Accessibility

**WCAG 2.1 AA as an internal quality target.** Recorded as the bar to build to:
contrast, visible focus, keyboard operability, and sensible screen-reader
output.

**Do not publish an accessibility conformance statement on the site.** The
commitment above is an internal standard, not a public claim. There is no
statutory obligation for a non-commercial personal site of this kind; a
published conformance claim would create one where none exists.

Revisit if the buy links ever become affiliate revenue and the site serves EU
customers, which changes the European Accessibility Act calculation.

## Open Product Decisions

- **Whether the eBay and Mercari links are monetised.** Undecided. They are
  currently plain searches with no affiliate tags. Not to be resolved by
  assumption in either direction.
