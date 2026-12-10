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
   A sticker counts if the whole uncut piece fits PSA's standard card holder.
   Set `sticker: true` and `cardInstead: <id>` on it, and keep the first
   non-sticker card as a `cards-only` entry for the "Hide stickers" box.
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

## Joe's decisions (5 December 2026)

1. **TCGdex scans are acceptable** as the photo when no photo of a real copy
   is to hand. Photos stop being the slow part: every candidate card comes
   with a high-resolution scan (`https://assets.tcgdex.net/ja/<series>/<set>/<no>/high.webp`).
   A photo of a real copy can still replace a scan later.
2. **Cameos count** when the Pokémon is clearly visible in the artwork, and
   the note always says it is a cameo.
3. **Pokémon without a card stay visible** on the Pokémon tab.

## The fast route (replaces the timings above)

The slow version assumed looking things up a page at a time. It doesn't have
to be done that way:

- **Download the whole database once.** TCGdex's full card database is
  open source (MIT licence) at github.com/tcgdex/cards-database, updated
  daily. Cloned locally, finding the earliest card for all 1,025 Pokémon is a
  script that runs in seconds, with no rate limits and no browsing.
- **Bulbapedia in bulk.** Its MediaWiki API returns each Pokémon's card list
  as text, so the second-source check is a script too, not reading pages.
- **Scans come with the data**, so step 5 is a download-and-process loop.
- **PSA population** is already scripted.

What is left for people (or Claude with a browser) is only the review queue:
the rows where the two sources disagree, plus Gen 2. That is the real work,
probably 150 to 250 Pokémon.

Revised timings:

| Stage | Time |
|---|---|
| Steps 1–2 and scans for every Pokémon | 1 session |
| Load the agreed rows (most of Gen 3–9) to the site | same session |
| Review queue and Gen 2 | 3–5 sessions |
| Prices | ongoing, most popular first |

Ways to make the review queue faster still, outside Claude:

- **Ask collectors.** Publish the review queue as a public Google Sheet and post
  it to the Japanese-card communities (Elite Fourum, PokeBeach, r/PokemonTCG).
  Gen 2 promos are exactly what those collectors know by heart. Their answers
  come in through the existing correction form.
- **Pay for an expert pass.** A Japanese-Pokémon specialist on Upwork could
  check the Gen 2 list in a few days. It costs money, but it's quicker than research.
- **Prices:** PriceCharting sells API access that covers Japanese sets. It
  would price every card that has sales in one run, instead of searching
  eBay card by card.

## Status after the fast route (6 December 2026)

Done in one session, all scripted in `scripts/pokemon/`:

1. `bulbapedia-fetch.mjs`: every Pokémon's full card list from Bulbapedia
   (1,025 pages, 14,418 cards, 20 batched requests).
2. `jp-set-dates.mjs` and `bp-set-fetch.mjs`: a release date for 514 of the 526
   Japanese sets and decks those cards appear in.
3. `promo-dates.mjs`: a date for each promo card from Bulbapedia's promo set
   pages. Where a promo has no date, its number places it between dated neighbours.
4. `pick.mjs`: the earliest Japanese card per Pokémon, with a confidence flag.
   TCGdex never disagreed where it had the set.
5. `apply.mjs`: loads accepted rows into the site.

**On the site:** 543 Pokémon from Gen III–IX now name their first card, with
date and sources. 110 of them (Sun & Moon onward) have TCGdex's scan as the
photo. TCGdex has no scans for Japanese sets before 2016, so the other 433 are
names only. Those pages stay out of Google until they get a picture.

**Review queue** (Google Sheet "FRC Pokémon review queue"), 331 rows:
- 189 where a promo may have come first
- 83 same-day ties (a starter deck and a booster set on one day, or an
  unnumbered DP-era set with two cards of the Pokémon)
- 100 Gen 2, by hand as planned (59 of them look clean on paper)

**Next:** work the queue. Find photos for the 433 pre-2016 cards (Suruga-ya,
eBay, PSA scans). Then pull PSA population for everything named.

## Joe's decision (6 December 2026)

4. **A promo out the same day as a set or deck doesn't beat it.** The set or
   deck card counts and the note mentions the promo (22 entries so far).

**Claude's call, extending decision 4 (Joe can overrule):** when a booster set
and a deck share a release day, the booster set card counts and the note names
the deck card (51 entries, mostly 2003 ADV launch-day starter decks).

## Status, end of 6 December 2026

**799 of 1,025 Pokémon have a first card named; 512 have a picture.**

| Gen | Named | Picture | Total |
|---|---|---|---|
| I | 151 | 5 | 151 |
| II | 2 | 2 | 100 |
| III | 113 | 1 | 135 |
| IV | 88 | 75 | 107 |
| V | 108 | 105 | 156 |
| VI | 59 | 58 | 72 |
| VII | 69 | 67 | 88 |
| VIII | 91 | 82 | 96 |
| IX | 118 | 117 | 120 |

Pictures come from the Pokémon Card Game's own database (pokemon-card.com,
2006 onward): `official-scans.mjs` matches on the card number, and
`official-dp.mjs` matches unnumbered DP-era cards on name and set code. TCGdex
scans cover the rest from 2016 on. `resolve-promos.mjs` dates promos from
Bulbapedia's card release notes, and settled 40 queued rows.

**Still to do:**
- Gen III pictures (2003–05): no database has Japanese scans for that era, so
  these need sold listings (Suruga-ya, Yahoo, eBay).
- Gen I pictures: the Carddass cards.
- About 100 Gen III–IX rows in the review queue: undated promos and
  unnumbered DP ties.
- Gen II research.

## Overnight, 6–7 December 2026

**799 Pokémon named; 682 with a picture** (was 512).

| Gen | Named | Picture |
|---|---|---|
| I | 151 | 103 |
| II | 2 | 2 |
| III | 113 | 66 |
| IV | 88 | 77 |
| V | 108 | 106 |
| VI | 59 | 59 |
| VII | 69 | 67 |
| VIII | 91 | 85 |
| IX | 118 | 117 |

- Gen III: 72 photographs of real copies from Yahoo! Auctions Japan sold
  listings (`yahoo-photos.mjs`, chosen by eye, weak ones dropped).
- Gen I: 98 Carddass photographs, same route (`yahoo-carddass.mjs`). Each was
  checked by eye for the 1996 "MONSTERS COLLECTION" front of the right
  Pokémon. The later "POCKET MONSTERS" FILE-design cards, lots, slabs too
  small to read and photos where the card fills too little of the frame were
  left out (18 dropped after processing). 48 Gen I entries still need a photo.

**Still to do:** the other 48 Gen I and about 47 Gen III photos (Suruga-ya
has clean scans but sits behind a Cloudflare check that only Joe can pass);
undated promos and unnumbered DP ties in the review queue; Gen II research.

## 7 December 2026

**818 named; 745 with a picture.**

- 26 more Gen I Carddass photos, and 46 Carddass photos cropped so the card fills
  the tile (a light card on a darker surface is found automatically; each crop
  checked by eye). Gen I: 129 of 151 with a photo.
- 10 more Gen III photos from a wider Yahoo! Auctions search.
- 20 official card images for 2010–2019 starter-set, booster and promo cards that
  the first matcher missed (`official-direct.mjs` opens every search result).
- 19 review-queue rows settled: a possible earlier promo is ruled out when its
  number comes after promo cards released on or after the set card's day
  (promo numbers are given out in order). 3 of them were same-day promos.
  69 rows remain, all needing a real date for a promo.

## 6 December 2026 (afternoon): Gen V complete

**On the site:** all 156 Gen V Pokémon, 143 with photographs. 857 Pokémon named in all.

- **Journey Partners Collection Sheets** (18 September 2010) count as cards (Joe's ruling). The "sheet" is only the holder; inside are three standard-size holo cards, 001–009/009. These are the first cards of Snivy, Tepig, Oshawott, Munna, Pidove, Blitzle, Sandile and Klink.
- **Design-contest prize cards count** (Joe's ruling). Illusion's Zorua and Illusion's Zoroark (L-P, about 27 July 2010) are the first cards of Zorua and Zoroark.
- **Beginning Set dates fixed.** `jp-set-dates.json` had Beginning Set + and Beginning Set Pikachu Version on 29 October 2010. Bulbapedia gives 5 August 2011 and 18 November 2011. That bad date made 22 Pokémon look like same-day ties. The standard Beginning Set print (NNN/037) is first for all 22.
- **Jumbo cards count** (Joe's ruling, which overturned Claude's earlier exclusion). Every jumbo on Bulbapedia's promo lists was checked against the site's picks. Two are earlier: Zorua and Celebi, and Zoroark and Legendary Pokémon, given with two Clash at the Summit packs from 8 July 2010. They are now the first cards of Zorua and Zoroark, and the contest cards are in the notes. All the other jumbos come after the site's current card.
- **Rolycoly and Hatenna:** the 29 February 2020 date in the resolutions was the date Gym events were cancelled, not a release date. Rebellion Crash (6 March 2020) is first for both.
- **Pokémon Franchise First is the CoroCoro Pikachu again.** It had no `released` date, so the tie-break fell to the printed number (No.025 against Carddass #1). It now has 1996-09-10 (estimated).
- **`apply.mjs` changes:** a resolution can now carry `jpset`, `jpsetlink`, `kind`, `approx` and `note`.

## 6 December 2026 (evening): Gen II and the "Pokémon TCG only" tickbox

**Gen II is done.** 100 Pokémon have a first card. Lugia and Ho-Oh were already on the site; the other 98 are new.

**The tickbox.** Joe asked for a "Pokémon TCG only" tickbox on the Pokémon list. It appears only on that list. When it is ticked:
- Every Bandai, Meiji, Topsun and Top Seika card is hidden.
- A Pokémon whose first card was one of those shows its first Pokémon Card Game card instead, even when that card came later.

How it works:
- The game cards are separate entries in the `pokemon-tcg` category. There are 153 of them: most of Gen I, plus Togepi, Elekid and Bellossom.
- They appear only through `pokemonListTcg` in `lib/cards.ts`. Franchise Firsts skips them.
- The URL is `/pokemon?tcg=true`.
- To make them, run `node scripts/pokemon/apply.mjs --gens I,II --tcg-alt`.
- Audit check A counts them separately from the main entries, because the two often share a year.
- Until an entry has a photo, `isThinPokemon` keeps it out of the sitemap.

**Photos for the game cards.** These come from Yahoo! Auctions Japan, because TCGdex has no Japanese scans of the original sets or neo.
- Search with `scripts/pokemon/yahoo-tcg-alt.mjs`, which writes `.audit/pokemon/tcg-alt-matches.json`.
- The six promo and neo cards were picked by hand; they are in `.audit/pokemon/tcg-alt-special.json`.
- Attach with `MATCHES=tcg-alt-matches.json PFX=t node scripts/pokemon/attach-yahoo.mjs '{…}'`.
- The file name falls back to `pk-<id>.jpg` because `pk-<name>-<year>.jpg` is usually taken by the Carddass photo.

**Decided since:** Lugia moved to Anime Collection MOVIE21 (1999). Joe ruled that Pokémon Kids cards count.

## 7 December 2026: Pokémon Kids and Meiji Get Cards

**How to date a Kids card.** The year printed on the front is the copyright year. The back tells you the wave:
- "カード全6種類": Series II (1), Sep 1999 (NO.152–157)
- "カード全14種類": Series II (2), Dec 1999 (NO.152–165)
- "カード全96種類": Series II (3) from Mar 2000 (its back lists figures 166–173), then New Series II (1) from May 2000 (figures 174–185)
- "カード全99種類": Aug 2000
- "カード全105種類": Nov/Dec 2000, and the 2001 reprints

Months come from Bulbapedia and murasaki-labs.org. No source gives a day. Card numbers are Bandai's own and are not grouped by wave: Tyranitar NO.250 has a March 2000 back. Gen I Kids (Oct 1996) never beats Carddass Part 1 (Sep 1996).

**Moved to Kids (23):** Hoothoot, Heracross, Spinarak, Stantler, Quagsire, Sentret (1999); Crobat, Magcargo, Unown, Tyranitar, Corsola, Blissey, Smeargle, Scizor, Yanma, Dunsparce, Ho-Oh, Espeon, Hitmontop, Pineco, Qwilfish, Raikou, Slugma (2000).
- Smeargle and Scizor have figures in the March 2000 wave itself. Espeon, Hitmontop and Pineco have figures in the May 2000 wave. Their cards are dated by that, because the copies photographed so far have later backs.
- `scripts/pokemon/kids-move.py moves.json` does a move. It makes the Kids entry and turns the old entry into `pokemon-tcg`. Name Kids photos `pk-<name>-kids.jpg`: `pk-<name>-2000.jpg` is already the game card.
- Kept: Chikorita, Cyndaquil and Totodile. Their Kids cards are December 1999, the same month as the Premium File (10 Dec), and have no day.

**Still open (notes on each entry):**
- Kids backs not yet seen early enough: Politoed, Teddiursa, Houndoom, Tyrogue (99); Ursaring, Houndour, Larvitar, Pupitar, Igglybuff, Umbreon (105).
- Kids cards not yet checked: Wobbuffet, Forretress, Misdreavus, Remoraid, Octillery, Delibird, Porygon2.
- Meiji Get Cards in 2000: gold is April (cardcheckbox); silver is May (dream-hobby, western Japan) or August (cardcheckbox); blue metallic is October (dream-hobby) or November (cardcheckbox, Suruga-ya).
  - Smoochum's silver card beats Awakening Legends either way, but no photo has been found. A Carddass MOVIE31 (June 2000, one source) competes with it.
  - Suicune's blue metallic card is too close to call.

## 7 December 2026 (evening): every Pokémon has an entry

**All 1,025 Pokémon now have a first card on the site; 962 have a picture.**

| Gen | Named | Picture |
|---|---|---|
| I | 151 | 129 |
| II | 100 | 100 |
| III | 135 | 97 |
| IV | 107 | 104 |
| V–IX | 532 | 532 |

**The last 60 review-queue rows** were settled from each promo's Bulbapedia release notes
(`.audit/pokemon/bpcard/`), written into `promo-resolutions.json` and loaded with `apply.mjs`:
- 19 promos came first. Examples: Kecleon's movie card (7 July 2001, before Ruby and Sapphire), CoroCoro
  inserts for Kyogre ex, Groudon ex, Jirachi and Armaldo ex, the 2003 Players Club Regis, Meiji
  chocolate cards for Deoxys, Buizel, Chatot, Mantyke and Manaphy, and the Champions League Gimmighoul.
- 21 promos came out the same day as the set card (Joe's rule: the set card counts, the note names the promo).
- 9 ties inside unnumbered DP sets: the lowest English number counts.
- "7 Illustrators" and "Online Illustration Exhibition" cards are exhibition art, never printed; they don't count.
- 6 left open with "Still unresolved" notes: Plusle and Minun (Players Club EXP rewards), Latias and
  Latios (the 002/J jumbo may have come with advance tickets), Heatran (visual book, same month), Darkrai (007/PPP).
- `apply.mjs` now takes `month: 'year'` for a date known only to the year.

**Pictures:** 40 official images (`official-direct.mjs`), 21 DP-era official images matched by HP and
attack damage against the English card (two prints share a name in those sets), 22 Yahoo! Auctions photos.

**Two data errors found and fixed:**
- TCGdex files its Violet ex (SV1V) scans under the wrong numbers, so 10 entries showed the
  pre-evolution (Pawmo showed Pawmi). They now use official images. Every other TCGdex scan on the
  site was checked against TCGdex's Japanese card names and is right.
- Bulbapedia sometimes gives the English number as the Japanese one: Poltchageist is 008/066, not 020/066.

**Still to do:** 63 pictures (22 Gen I Carddass, 41 Gen III/IV cards from 2003–05). Yahoo searches by
number have found nothing usable for these; Suruga-ya has clean scans but sits behind a Cloudflare check
only Joe can pass.

## Pokémon Snack sticker sheets (9 December 2026)

Bandai's Pokémon Snack (late August 1996) came out before Carddass (21 September), so its sticker
sheets are the first for 141 of the original 151. The other ten were in Pokémon Club Part 1 (late May).

- **Which sheets count:** plain dark grey top with "DOT MATRIX WITH STEREO SOUND", flat colours, "BANDAI
  1996", two Pokémon, uncut. The later set (1996–97, Blastoise box) has gradient tops and patterned
  backgrounds. CGC labels that one "Snack Blue Stickers (1997)". A single sticker is half a sheet.
- **Size:** CGC grades the uncut sheet in its ordinary card holder, so it meets the sticker size rule.
- **Photos:** 133 Pokémon have one. Not yet seen in the first design: Tentacool, Grimer, Onix, Goldeen,
  Electabuzz, Jolteon, Flareon, Dragonair. Those eight are listed from Bandai's count of 151 and the
  later set's pairs, and their notes say so.
- **Club Part 2 month:** still unknown. It has Charmeleon, Ivysaur, Wartortle, Mew, Psyduck, Seel, Chansey,
  Eevee, Porygon and Kabutops. On the Snack sheets seen, only Pokémon from Club Part 1 or 2 get a captioned
  line drawing, which hints that Part 2 was also out first.
- `scripts/images/flatten` squares up an angled photo of a flat card and crops to it.
