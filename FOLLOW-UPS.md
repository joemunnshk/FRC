# Follow-ups

Design work found during the copy-and-design cleanup that was deliberately not
done at the time, because it changes how the site looks or reads rather than
what it says. Each item records what is wrong, the evidence, and what the fix
would be. Nothing here is urgent and nothing here is a bug in the data.

The locked constraints still apply: the Collector Crypt identity in
`.brand-collector-crypt.md` and `DESIGN.md`, no new colours, fonts or gradients,
and no change to any card fact in `cards.json`.

Last updated 29 Nov 2026, after the Step 4 fix pass.

---

## 1. ~~The detail image is 4:5; everything else is 5:7~~ — DONE

**Where:** `apps/web/src/index.css` — `.detail-layout` grid and the image's
`aspect-ratio`.

**What is wrong:** `DESIGN.md` states a 5:7 mount, and the gallery tiles use
5:7. The card's own page uses `aspect-ratio: 4 / 5`, so the one page where the
card is the subject frames it differently from every thumbnail of it.

**Measured:** `grid-template-columns: minmax(220px, 340px) 1fr` plus 1.5rem of
padding renders a card at roughly **180×290 real pixels on a 1440px screen**,
while the text column beside it runs 556px. The full-size 800×1120 file is
already loaded, so the page downloads a large image and then shows it small.

**Done**, and it was worse than this entry knew. The mount is now 5:7, but
the ratio was not even being applied: the `width`/`height` attributes added
for layout stability act as a CSS height when none is set, and `aspect-ratio`
only governs while one dimension is auto. The box was 350px wide and **1120px
tall** on a phone with the card floating in the middle of it. `height: auto`
is what lets the ratio work.

Still open from this item: widening the desktop column, and making the image
a link to the full file.

**Why it was not done in Step 2:** it is a design change, not copy carrying the
layout's weight. On a phone the image is already the hero and reads well, so
this only affects desktop.

---

## 2. Price is the loudest thing in the gallery; the set is third

**Where:** `apps/web/src/index.css` — `.tile-value` (mint, `--value`) and
`.tile-set` (0.78rem, `--ink-soft`, clamped to two lines).

**What is wrong:** `DESIGN.md` names a marketplace as the **anti-reference**,
and `PRODUCT.md` records the primary job as **browse and discover**. The mint
price is the highest-contrast element on all 289 tiles, while the set — the
surprising part, the 1931 cigarette card, the Primrose confectionery issue, the
Belgian chocolate chromo — is third in the stack and truncated.

The grid currently sells. It should reveal.

**What the fix is:** swap the two existing tokens' jobs on the tile only —
demote the tile price to `--ink-soft` mono, promote `.tile-set` to the weight
the price holds now. Keep mint for the headline figure on the card's own page,
where `DESIGN.md`'s "mint is for values" still applies. No new colours; two
tokens trade places.

**Worth noting:** this is the single change most likely to alter how the site
feels, so it deserves looking at before it is kept.

---

## 3. ~~A 289-item chronological wall with no chronological wayfinding~~ — DONE

**Where:** `apps/web/src/routes/index.tsx` — the gallery grid; the device
already exists as `.year-line` in `apps/web/src/index.css`.

**What is wrong:** the Icons tab opens sorted oldest-first and runs **1931 to
2024 in one uninterrupted grid**, 24,387px tall. The year appears only as faint
10.4px mono inside each tile. There is no sense of moving through time and no
way to jump to a decade.

**The device is already built and already used.** `.year-line` — a year
followed by a hairline running to the edge — is described in `DESIGN.md` as
"the catalogue device the whole design hangs off". It is used on the detail
page and **not** in the gallery, which is where it would do the most work.

**Done**, as described: under the chronological sorts only, `.year-line` is
inserted as a full-bleed `grid-column: 1 / -1` row whenever the decade turns.
Ten rules from the 1930s to the 2020s, and none at all under the name and
price sorts, where a rule saying "1930s" would be a lie. Zero new design
language.

---

## 4. The method page reorder — partly done, the rest is open

**Where:** `apps/web/src/routes/method.tsx`.

**Already done in Step 2** (commit `6317447`): the four tests now follow the
`#rookie` heading immediately instead of sitting under two paragraphs of
background, the background paragraph moved after them, and the body prose moved
from `--ink-faint` at ~80 characters to `--ink-soft` at 65ch, matching the card
pages. Measured 5.57:1 → 9.25:1.

**What is still open:**
- The lede was meant to become a **standfirst set beside the tests**, not a
  paragraph above them. It is still stacked above, so the page reads as
  heading → lede → heading → tests.
- `h1` is "How this was built" while the masthead link, the footer link and the
  anchor all now say the same thing — but the page's own `h1` is the odd one
  out in the sense that a reader arriving at `#rookie` never sees it.
**Why it was not finished:** laying the lede beside the tests is a two-column
layout decision on the one page that is pure long-form reading, and it is worth
deciding deliberately rather than as a side effect of a copy pass.

---

## 5. The entry chunk ships the whole database on every route

**Where:** `apps/web/src/lib/cards.ts:1` imports `cards.json` synchronously, so
Vite inlines it into the entry chunk.

**Measured:** the entry chunk is **869,186 bytes** (243 kB gzipped), over Vite's
500 kB warning, and the build prints that warning on every run. The dataset
starts at character 329,600 of 862,782, so roughly **533 kB — 61% of the
chunk — is card data**. Route splitting already works (`method` 6.13 kB,
`cards.$cardId` 5.30 kB) but is defeated: `/method` needs six counts and
downloads all 320 records to get them.

**What the fix is:** move `cards.json` behind an async route loader so each
route fetches it rather than inlining it, or precompute the handful of counts
`/method` needs at build time and let only the gallery pull the full set.

**Why it is not in the fix pass:** it is an architecture change across
`lib/cards.ts` and all four routes, not a defect to patch. Every consumer of
`cards` is currently synchronous. Worth doing deliberately, with its own
before/after measurement.

---

## 6. Gallery thumbnails are under-resolved on retina

**Where:** `apps/web/public/cards/thumbs/` (480px) and
`apps/web/src/routes/index.tsx`.

**Measured:** at a 1440px viewport a tile renders **233×326 CSS px**, and the
thumbnail is **343×480 natural**. At DPR 2 that is **0.74× of the 466 device
pixels needed**, so every tile is slightly soft on a modern screen. At 375px it
is 187×262 rendered against 343×480 natural, which also falls short.

**What the fix is:** regenerate thumbnails at roughly 720px and add a `srcset`
so 1× screens keep the small file. The pipeline that makes them already exists
(`scripts/images/reprocess.sh`).

**Why it is not in the fix pass:** it is a bytes-versus-sharpness trade, and
the gallery already loads lazily and correctly. Worth deciding rather than
assuming sharper is better.

---

---

## 7. Typographic polish the external guidelines ask for and this pass skipped

**Where:** `apps/web/src/index.css` (headings), and the mono lines that pair a
grader with a grade or a figure with a unit.

**What is open:**
- **`text-wrap: balance` on headings.** Card titles run long — *Leonardo,
  Michelangelo, Donatello & Raphael* — and at the gallery's tile width they
  break with a one-word last line. One declaration on `h1`/`h2` fixes the
  widows with no layout change.
- **Non-breaking spaces inside identifiers.** `PSA 8`, `$188`, `No.006` can
  all wrap between the two halves at a narrow width, which splits one token
  across two lines. The pairs are generated from data, so this means a helper
  rather than typing `&nbsp;` into prose.

**Why it is not in the fix pass:** neither is a defect — nothing is unreadable
or wrong, and both change where text falls on every page at once. They belong
to a deliberate typography pass, alongside items 1 to 3 above, not to a bug
list.

**Deliberately not done, and recorded in `DESIGN.md`:** Title Case for
headings and buttons. The guidelines call for it; this site is sentence case
and stays that way. It is written down so a later review does not raise it
again.

## Resolved since this file was written

- **The meta-description count.** The home page no longer carries a typed-in
  number: `prerender.mjs` counts entries that name a card (`!c.noCardReason`)
  at build time, 311 today. It had shipped "245" publicly.
- **`<main>`, the skip link, heading hierarchy, image dimensions, reduced
  motion, control contrast, the half-built ARIA tablist, the search input's
  attributes, two unused font families and the touch and safe-area defaults**
  were all listed here or in the Step 1 findings and have since been fixed in
  the Step 4 pass. See the commits on `copy-cleanup`.
- **The gallery's state is in the URL**, and a back from a card now restores
  the list the reader left — tab, search, universe, sort, view and scroll
  position. Step 1 ranked this its highest-impact finding.
- **The tab title follows the page** during in-app navigation, instead of
  keeping whichever page was loaded first.
- **Set lines, grades and cert numbers carry `translate="no"`**, so a reader
  browsing in another language still sees the identifier that names the card.
