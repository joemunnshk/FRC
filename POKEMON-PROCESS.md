# Getting a first card for all 1,025 Pokémon

Where we are (5 December 2026): 1,025 Pokémon in the Pokédex list, 154 with a
first card named (almost all Gen 1 Bandai Carddass), 8 with a photograph,
6 priced, 2 with a PSA population. About 870 still say "No card identified yet".

The aim is a named, dated, sourced first card for every Pokémon, then photos
and prices on top. Doing them one by one the way the rest of the site was
done would take months. The process below gets a machine to do the bulk work,
and keeps people for the parts that need judgement.

## The rule we are applying

Same four tests as every other entry (see the method page):

1. **A card.** Gradeable cardboard. Postcards, round discs, stickers on sheets
   too big to slab, tazos and pogs do not count; mention them in the note.
2. **Licensed.** Official Pokémon product (Nintendo / Creatures / Game Freak /
   The Pokémon Company, or their licensees such as Bandai, Topsun, Meiji).
3. **Earliest set**, worldwide. Japanese releases nearly always come first.
4. **Lowest-numbered card in that set that shows the Pokémon in the artwork.**
   A Pokémon's own card is the default. A cameo in another card's art only
   counts if it is clearly visible, and is always flagged in the note.

## The three eras, because they need different methods

| Era | Pokédex | What comes first | How hard |
|---|---|---|---|
| **A. 1996–1998** | #001–151 | Bandai Carddass Parts 1–3 (Sept–Nov 1996), CoroCoro and other promos, then the Japanese TCG | Mostly done. Fix what's left by hand |
| **B. 1997–2000** | #152–251 (Gen 2) | Pre-release promos (movies, CoroCoro, Gold/Silver game promos), then Japanese Neo sets. Some Gen 2 Pokémon appeared on cards before their games came out | Hardest. Research each one |
| **C. 2002 onward** | #252–1025 (Gen 3–9) | Usually the Japanese TCG set that launched the generation, sometimes a promo a few weeks earlier | Mostly automatic. Check promos only |

Do them in the order **C, then B, then A**. C is about 770 Pokémon and almost
all of it can be generated, so it moves the total fastest.

## Step 1. Build a candidate list automatically (one script, one run)

`scripts/pokemon/candidates.mjs` (to be written) does this, with no AI:

1. For every Pokédex number, ask TCGdex for every Japanese card of that Pokémon:
   `https://api.tcgdex.net/v2/ja/cards?dexId=eq:<number>`
2. Join each card to its set's release date (`/v2/ja/sets/<id>`).
3. Keep the earliest; on a tie, the lowest card number. Record the runners-up
   from the same month too.
4. Write `.audit/pokemon/candidates.csv`: dex no., name, set, card no., date,
   TCGdex image link, runners-up, and a **confidence** column:
   - `high`: only one card in the earliest set and no promo set within 60 days before it
   - `check-promo`: a promo set was released in the 60 days before
   - `check-tie`: two or more cards on the same earliest date
   - `missing`: TCGdex has no Japanese card (fall back to English, flag it)

TCGdex has gaps, especially promos and some launch sets (for #906 Sprigatito
its earliest card is from SV1a, missing the launch sets released before it),
so this list is a starting point, never the answer on its own.

## Step 2. Check each candidate against a second source

For every row, compare with Bulbapedia's card list for that Pokémon (each
species page has a "Trading Card Game" section listing every card by date,
including Japanese-only promos). The script can fetch these too.

- Both sources agree, confidence `high` → **auto-accept**.
- They disagree, or the row was flagged → goes to the **review queue**.

Expect roughly 80% auto-accepted in era C, far less in era B.

## Step 3. Work the review queue (people, or an AI with a browser)

For each queued Pokémon, in batches of 25:

1. Read Bulbapedia's list and the promo pages for the 3 months before the
   candidate (CoroCoro, movie, Pokémon Center, World Championship, pre-release
   game promos).
2. Look for anything licensed and earlier that isn't from the TCG: Bandai
   Carddass, Topsun (1997, Gen 1 only), Meiji chocolate cards, Jumbo Carddass,
   Pokémon Battle Carddass.
3. Decide, and write one line of reasoning and the sources.
4. Anything not settled after about 10 minutes: keep the best candidate and
   write a "Still unresolved" note saying exactly what is open. Don't stall.

Decisions that change a rule, or that would move a well-known card, go to Joe
(see the "Joe's calls" tab below).

## Step 4. Load into the site in batches

`scripts/pokemon/apply.mjs` (to be written) reads accepted rows and writes the
entries into `cards.json` and `card-details.json`: setInfo, year, released
date, sources, the note when there is one, and `noteKind: "info"` when the note
only explains a settled choice. One commit per batch of about 100, after
`npm run build:web` and the audit scripts pass.

Pages without a photo stay out of Google automatically (`isThinPokemon` in the
prerender), so loading names first is safe.

## Step 5. Photos

The site's rule is a photograph of the real card. In order of preference:

1. PSA's own reference scan for the card (through the PSA token already set up).
2. A sold listing: eBay, Mercari, Yahoo! Auctions, Suruga-ya. Suruga-ya's
   catalogue images are the cleanest for Japanese cards.
3. The TCGdex scan, only if Joe agrees it's acceptable (it's a digital
   scan, not a photo of a copy).

Each image goes into `.image-originals/` and through
`scripts/images/reprocess.sh`, exactly like every other card. Do photos in
batches of 50, most popular Pokémon first, since those pages get searched.

## Step 6. Prices and population

- **Population:** PSA pop report per card through the PSA API (already wired
  up as `psaPop` on two entries). Fully automatic once the card is named.
- **Prices:** sold listings only (eBay sold, PriceCharting where it lists
  Japanese sets). Same rule as the rest of the site: at least 6 sales or say
  so, and never a price for the wrong card.

## Step 7. Quality checks on every batch

- The existing `scripts/audit.js` and `scripts/first-card-audit.js` must pass.
- Spot-check 1 in 10 auto-accepted rows by hand.
- No duplicate card used for two different Pokémon unless the note says it is
  a shared card.
- After each batch is live, check two pages on a phone.

## The Google Sheet

One sheet, four tabs:

- **Progress:** one row per Pokémon, with status columns: named / sourced / photo / priced / live.
- **Review queue:** the flagged rows from step 2, with the decision and reasoning.
- **Joe's calls:** anything that needs his decision. Kept short.
- **Sources:** which source each decision came from, so it can be re-checked.

## Rough timings

| Stage | Who | Time |
|---|---|---|
| Steps 1–2 scripts written and run | Claude | 1 session |
| Era C review queue (~150 rows) | Claude with a browser | 3–4 sessions |
| Era B (100 Gen 2) research | Claude with a browser, Joe for calls | 3–5 sessions |
| Era A clean-up | Claude | 1 session |
| Photos (~870) | Claude, in batches of 50 | 10–15 sessions |
| PSA population | script | 1 session |
| Prices | Claude, most popular first | ongoing |

Names and dates for every Pokémon could be live in about 2 weeks of regular
sessions. Photos and prices take longer and can follow in popularity order.

## What Joe needs to decide before starting

1. Are TCGdex scans acceptable as a fallback photo, or only photos of real copies?
2. Do cameo appearances count (a Pokémon in the background of another card's art)?
   Recommended: only if it's clearly visible, and always say so in the note.
3. Should the Pokémon tab keep showing the Pokémon still without a card, or hide them until named?
