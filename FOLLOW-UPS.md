# Follow-ups

Design work found during the copy-and-design cleanup that was deliberately not
done at the time, because it changes how the site looks or reads rather than
what it says. Each item records what is wrong, the evidence, and what the fix
would be. Nothing here is urgent and nothing here is a bug in the data.

The locked constraints still apply: the Collector Crypt identity in
`.brand-collector-crypt.md` and `DESIGN.md`, no new colours, fonts or gradients,
and no change to any card fact in `cards.json`.

Last updated 29 Nov 2026, after Step 2 of the cleanup.

---

## 1. The detail image is 4:5; everything else is 5:7

**Where:** `apps/web/src/index.css` — `.detail-layout` grid and the image's
`aspect-ratio`.

**What is wrong:** `DESIGN.md` states a 5:7 mount, and the gallery tiles use
5:7. The card's own page uses `aspect-ratio: 4 / 5`, so the one page where the
card is the subject frames it differently from every thumbnail of it.

**Measured:** `grid-template-columns: minmax(220px, 340px) 1fr` plus 1.5rem of
padding renders a card at roughly **180×290 real pixels on a 1440px screen**,
while the text column beside it runs 556px. The full-size 800×1120 file is
already loaded, so the page downloads a large image and then shows it small.

**What the fix is:**
- switch the detail image to 5:7, matching the tiles and `DESIGN.md`
- widen the left column to about `minmax(320px, 460px)`
- make the image a plain link to the full file, so a collector can actually
  look at the card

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

## 3. A 289-item chronological wall with no chronological wayfinding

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

**What the fix is:** under the chronological sorts only, insert `.year-line` as
a full-bleed `grid-column: 1 / -1` row whenever the decade changes. Zero new
design language.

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
- The page has no `<main>` landmark and no skip link (see the accessibility
  list from Step 1, which is a separate piece of work).

**Why it was not finished:** laying the lede beside the tests is a two-column
layout decision on the one page that is pure long-form reading, and it is worth
deciding deliberately rather than as a side effect of a copy pass.

---

## Not in this file

The accessibility failures, the 869 kB entry chunk, the image resolution work,
the missing per-page `<title>` and share metadata, and the gallery state not
surviving the back button are all from the Step 1 critique and audit. They are
larger than design follow-ups and are tracked in that findings list rather than
here.

The wrong meta-description count that used to sit here is **fixed**. The home
page no longer carries a typed-in number: `prerender.mjs` counts the entries
that name a card (`!c.noCardReason`) at build time, which is 311 today.
