# Scope: a first card for every Pokémon

Not started. This is what it would take to give each of the 1,025 Pokémon in the list a real first card, the way the other 333 entries have one. Today 8 have one; 1,017 say "First card not yet identified".

## What "first card" means here

The same rule as the rest of the site: the earliest card ever printed of that Pokémon, from any maker, not just the earliest card in the Pokémon Trading Card Game. That distinction decides most of the hard cases:

- **Generation I (151).** Many first appeared before the TCG on non-game cards: Bandai Carddass (vending machines, from September 1996, already used for Gengar and Mew here) and possibly Topsun and other Japanese candy and gum cards. The TCG base set came out 20 October 1996.
- **Generation II onward.** New Pokémon were routinely shown on promos, magazine inserts and movie cards months before the expansion that "introduced" them. Lugia and Ho-Oh are the famous cases.
- **Every generation.** The Japanese printing almost always comes first; English sets follow months later.

So the answer is usually a Japanese card, and often not one from a main expansion.

## What data exists

**TCGdex** has a free API covering Japanese sets, checked 30 November 2026:

- 204 Japanese sets, 19,268 cards, each set with a release date and each card with its National Pokédex number. A script could find the earliest main-set card for every Pokémon.
- **It is incomplete in exactly the places that matter.** No Japanese promos before Scarlet and Violet (no CoroCoro, vending, movie or Pokémon Center promos), no Diamond and Pearl era sets (roughly 2006 to 2009), and no card images for the early sets.
- No Carddass, Topsun or other non-TCG cards at all.

English data (pokemontcg.io) is fuller but English cards are almost never first.

**Bulbapedia** records each species' TCG history and is the best source for promos and early reveals, but it is prose and tables, not an API. It would be read species by species.

## The work, in three phases

**Phase 1: first main-set card per Pokémon (automated, about a day).**
A script walks TCGdex's Japanese sets in release order and records the first card per Pokédex number, cross-checked against English data. Output: 1,025 candidates with set, card number and date, each marked as a candidate, not a finding. Roughly 20,000 API calls at a polite pace.

**Phase 2: correct the candidates (manual research, the real work).**
Three sweeps, each replacing a candidate where an earlier card exists:
1. **Generation I against Carddass, Topsun and other pre-TCG cards.** 151 species, the slowest and most disputed part. Estimate: several days.
2. **Every generation against promos and early reveals**, from Bulbapedia's species pages. Concentrated in the legendaries, mythicals and each generation's starters and mascots: perhaps 100 to 200 species where the answer changes.
3. **Diamond and Pearl era (Generation IV, 107 species)**, which TCGdex lacks, filled from Bulbapedia's set lists.

Estimate: one to two weeks of research, done generation by generation so each one can ship as it is finished.

**Phase 3: photographs and prices (manual, open-ended).**
Each entry ideally gets the best graded photograph, a sold-price range and a PSA population, as the existing entries do. For 1,017 cards that is the bulk of the effort. eBay already rate-limits the research after about a dozen lookups, so this would run over weeks.

Realistically, most Pokémon would launch with their first card **named and dated** but no photograph and no price, shown as "photograph still to come", the same honest state Uncharted is in. Photographs would follow, starting with the Pokémon collectors care about most.

## What changes on the site

- The 1,017 uncarded tiles become real entries, each with its own page. This touches the data model (they stop being generated from the Pokédex at runtime) and the prerender (1,000 more pages).
- **Bundle size.** Every page currently loads all of `cards.json`; adding 1,017 full entries roughly quadruples it. The fix the SEO review already recommended, splitting `cards.json` so a page loads only what it needs, would have to come first.
- **SEO.** 1,000 pages without photographs are thin pages to a search engine. They would be kept out of the sitemap until each has a photograph, or until there is enough written about the card to stand on its own.
- **Rookies and Universe Firsts are unaffected.** Pokémon stay on their own list, as now.

## Recommendation

Do it by generation, not all at once. Generation I first: it is the most collected, the most disputed, and the one where non-TCG cards most often change the answer, so it tests the method where it is weakest. Each later generation then ships as its research is done, and the list fills in visibly rather than staying uncarded until the last of 1,017 is finished.

Prerequisite before any of it: split `cards.json`, so 1,000 more entries do not slow every page on the site.
