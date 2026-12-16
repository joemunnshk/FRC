---
name: Fictional Rookie Cards
description: A ruled catalogue of first trading cards, built on Collector Crypt's identity.
colors:
  page-black: "#101010"
  surface: "#16161a"
  surface-subtle: "#1b1b1d"
  line: "rgba(117, 117, 117, 0.3)"
  line-strong: "#44444b"
  ink: "#ffffff"
  ink-soft: "#b4b4bd"
  ink-faint: "#8a8a94"
  label-amber: "#f7b70d"
  label-amber-soft: "rgba(247, 183, 13, 0.1)"
  value-mint: "#2ef098"
typography:
  display:
    fontFamily: "'Instrument Serif', Georgia, 'Times New Roman', serif"
    fontWeight: 400
    letterSpacing: "-0.02em"
  body:
    fontFamily: "'Inter', system-ui, -apple-system, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "'Space Mono', ui-monospace, 'SFMono-Regular', Menlo, monospace"
    letterSpacing: "0.08em"
rounded:
  xs: "2px"
  sm: "3px"
  md: "4px"
  lg: "6px"
  xl: "8px"
  pill: "999px"
components:
  tile:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
  tab-active:
    backgroundColor: "{colors.label-amber-soft}"
    textColor: "{colors.label-amber}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
  price:
    textColor: "{colors.value-mint}"
    typography: "{typography.label}"
---

# Design

## Overview

A ruled catalogue, not a storefront. The design's organising idea is that this
is a **database**: sections divide on 1px lines rather than shadows, the gallery
reads as a table rather than a float of cards, and the recurring device is a
year followed by a hairline running to the edge.

Everything derives from the Collector Crypt brand system recorded in
`.brand-collector-crypt.md`. Nothing here was invented for this file: colours
were sampled from the brand deck and from collectorcrypt.com, and the applied
rationale is in the header comment of `apps/web/src/index.css`.

Mood: dry, editorial, archival. The deck's own words for the voice are
"nostalgic yet forward-thinking". On screen that reads as restraint — the cards
themselves are the only colour the page needs.

Anti-reference: a marketplace. This is not selling anything, and should not
borrow a shop's affordances — no badges, no urgency, no floating product cards.

## Colors

Dark throughout; `color-scheme: dark` is declared, not simulated.

| Role | Token | Value | Source |
|---|---|---|---|
| Page | `--bg-page` | `#101010` | Brand deck background, sampled |
| Surface | `--bg-surface` | `#16161a` | collectorcrypt.com raised surface |
| Subtle surface | `--bg-subtle` | `#1b1b1d` | collectorcrypt.com panel |
| Line | `--border` | `rgba(117,117,117,0.3)` | Live site hairlines |
| Strong line | `--border-strong` | `#44444b` | Live site |
| Ink | `--ink` | `#ffffff` | — |
| Soft ink | `--ink-soft` | `#b4b4bd` | Body text |
| Faint ink | `--ink-faint` | `#8a8a94` | Catalogue furniture |
| Label amber | `--accent` | `#f7b70d` | Sampled from the deck's own gradient |
| Value mint | `--value` | `#2ef098` | The marketplace's price colour |

**Amber is for labels and active states. Mint is for values — prices and
counts — and nothing else.** Links take amber.

### The signature gradient

`--brand-ramp`, the deck's blue→red ramp, declared once and used **once**: as a
single hairline rule under the masthead. It is the identity's loudest asset and
the catalogue's quietest surface; one rule is the whole budget. Do not add a
second instance.

## Typography

Three faces, each with one job.

- **Instrument Serif** (`--display`) — headings only, weight 400,
  `letter-spacing: -0.02em`. Stands in for the licensed Perfectly Nineties.
- **Inter** (`--sans`) — body, 16px/1.6. The deck calls it "the workhorse
  behind every word".
- **Space Mono** (`--mono`) — **capitals only**, for catalogue furniture:
  labels, tags, meta lines, years, grades. Stands in for the licensed PP Supply
  Mono. The deck is explicit that the accent mono is "used exclusively in
  capitals"; lowercase mono is off-system.

Numbers that need to line up — years, counts, grades — take `.tabular`
(`font-variant-numeric: tabular-nums`).

Perfectly Nineties and PP Supply Mono are commercial Pangram Pangram faces
requiring a webfont licence. Instrument Serif and Space Mono are the free
stand-ins that collectorcrypt.com itself loads.

## Layout

- Single column, centred, with the gallery as a responsive grid of tiles.
- Breakpoints in use: `720px` and `640px`. Plus a coarse-pointer query
  (`(hover: none) and (pointer: coarse)`) so hover affordances do not strand
  touch users.
- Tile order, from the brand deck: **image → uppercase mono meta line → title →
  mono price**.
- Section divisions are 1px lines. The grid separates tiles with hairlines so
  the gallery reads as a ruled table.
- Phone is a first-class target, not a fallback: tab labels have short variants
  because the full ones push the third tab off a 375px screen.

## Elevation & Depth

**Flat by policy.** Depth comes from tonal layering (`#101010` → `#16161a` →
`#1b1b1d`) and from hairlines, not shadows. The five `box-shadow` declarations
in the stylesheet are incidental, not a system; do not grow them into one.

The one piece of movement in the grid: hovering a card tile turns its hairline
amber, turns the character's name amber, and lifts the card itself 3px with a
0.6-degree tilt, deepening the drop-shadow the card art already casts. That is
the existing shadow following the lift, not a new depth layer — a coloured
glow under the tile would be the thing this section forbids. Pointer devices
only, so a tap on a phone does not strand a tile looking hovered, and the lift
is removed outright under `prefers-reduced-motion`.

One atmospheric layer: a fixed, non-interactive SVG turbulence grain at 0.35
opacity over the whole page, because the deck prints everything over a fine
paper grain. It is `pointer-events: none` and must stay that way.

## Shapes

Radii, by frequency in the stylesheet: **6px** (dominant), 999px pills, 8px,
2px, 3px, 4px. The brand deck's own dominant radius is 4px; this site runs
slightly softer at 6px for tiles.

Card images are mounted at **5:7** with real margin around them rather than
cropped to fill, because the cards themselves vary wildly in shape — graded
slabs, raw cards, landscape promos, boxed sets. A landscape card is letterboxed
upright, never rotated to fill the frame.

## Components

- **Tile** — surface `#16161a`, 6px radius, 5:7 image area, 8px inner padding.
  480px thumbnails, not full-size images.
- **Tab** — pill. Active state is amber text on `rgba(247,183,13,0.1)`. Carries
  both a full and a short label; the short one shows below 640px.
- **Year line** — a year, then a hairline flexing to the edge. The catalogue
  device the whole design hangs off; used on tiles and on the detail page.
- **Price** — mono, mint, with the basis and sale count beside it.
- **Focus ring** — `2px solid` amber at `2px` offset, 2px radius. Global, on
  `:focus-visible`. Never remove it.
- **404** — explains what happened and links back to the gallery with a live
  card count. A dead end is the one page a visitor cannot recover from alone.

## Do's and Don'ts

**Do**
- Divide with 1px lines.
- Keep mono in capitals, and only for catalogue furniture.
- Mount card images with margin; letterbox landscape cards upright.
- Use mint for values and amber for labels, consistently.
- Give phone layouts their own labels where the full ones do not fit.

**Don't**
- Add a second instance of the signature gradient.
- Introduce shadows as a depth system.
- Add colours, faces or a new layout system. The identity is locked to
  `.brand-collector-crypt.md`.
- Crop a card image to fill a frame, or rotate a landscape card to fill it.
- Borrow marketplace affordances — badges, urgency, floating product cards.
- Use lowercase in the mono face.
- Make a button translucent. Every button, pill, chip and switch has a
  solid fill (`--ctl-solid`, `--ctl-solid-hover`, `--ctl-solid-on`), so the
  eye mesh and the cards never show through a control (Joe, 16 Dec 2026).
  The one exception is the phone's bottom search bar: Joe asked for the
  whole strip to stay glass, its search box and buttons included, and only
  blurred cards show through it, never the mesh. Joe confirmed this after
  comparing it with solid buttons (16 Dec).

## Opening a card

Two mechanisms, for two different things people do with a catalogue.

**Reading one card** is a navigation. A card page is two screens on a
desktop and three and a half on a phone — a description, fun facts, a prose
valuation, a graded ladder, a population table, sources — which is an
article, not a panel. It keeps its own URL, stays prerendered and shareable,
and the thumbnail you clicked grows into the photograph on the page you land
on so the cut does not read as leaving. Scroll position on the way back was
already restored and still is.

**Reading one without leaving** is the overlay. On a desktop, opening a full
entry from the peek puts it over the grid at `?card=<id>`, and the grid stays
mounted underneath — so closing lands exactly where you were with no scroll
restoration involved, and the prev/next pager swaps the card under the
overlay rather than navigating. Back undoes it for free. The card's own page
is still the canonical URL and still prerendered; a `?card=` link opened on a
phone resolves to it.

**Deciding which card to read** is not a navigation, and the gallery had no
answer for it. The peek panel is that answer: click a tile — or a checklist
row, where it matters more, because the checklist is the view you scan when
you are comparing — and a summary opens beside the grid — the set line in full rather than clamped,
the price, the population, whether the entry has an open question, and a way
in. It is not modal. The grid stays live, so clicking another tile swaps the
panel, and you can go through twenty cards without leaving.

The panel is the one surface here with vibrancy on it — a translucent
background over a real blur — and it is deliberate rather than drift. It
sits over the thing it describes, and the grid staying faintly visible
behind it is the same argument as the grid staying live: you have not gone
anywhere. Nothing else on the site blurs.

Its way out is an arrow pointing right, not a cross, in two places — the top
of the panel and the foot of it. The panel came in from the right, so the
arrow sends it back; a cross says destroy, which is the wrong verb for
putting something away. Two of them because the panel is tall and the way
out should never be a scroll away.

The card takes whatever height the panel has spare, so a tall window gets a
big photograph rather than a big gap. That is the answer to dead space in a
panel about an object: show the object.

What the peek must never become is the card page in a drawer — two screens
of reading in a 360px column is a scroll trap inside a scroll. The overlay
is where a whole entry goes, and it renders `components/CardDetail`, the
same component the card's own page renders. One implementation of an entry
in two places. The moment there are two they drift, which is how four pages
here ended up describing photographs that had been replaced.

Below 1024px there is no panel: a drawer wide enough to say anything is the
whole screen, which is the page that already exists. A modifier click, a
middle click or a keyboard-modified click is the browser's and is left
alone.

## Easter eggs

The reference database has one piece of play in it, and it is kept on a short
lead. Typed words set off an effect for a second or two: `mario`, `007`,
`drake`, `joel`, `yugioh`, `pokemon`, `disney`, `dc`, `marvel`, `first`,
`shiny`, `psa 10`, `sold`, `menko`, `carddass`, `corocoro`, `black lotus`,
`1931`, `centering`, `misprint`, `unnumbered`, `wax`, `xyzzy`, `tattoo`,
`konami`, `holy grail`, `batman`, `the force`, `barrel roll`, `upside down`,
`sticker`, `rookie` and `joe`. The eggs page lists them all from
`src/lib/eggs.ts`. Each rests on something true about the collection —
Mario's ramp is the overworld because his first card is two years older than
the game those colours come from; `dc` folds a tile down the middle because
DC's strangest entry here is a Comic Book Foldee.

Four rules hold them in place.

**They fire on Enter, or on typing with nothing focused.** The gallery
filters as you type, so Enter has never done anything — which makes it free.
That matters because seven of these words are among the most common real
searches on the site, and an animation that fired every time somebody looked
for Marvel would be a tax rather than a delight. Typing into the search box
never sets one off.

**Nothing moves layout.** Transform, filter, colour and opacity only — no
widths, heights or margins. A tile cannot reflow or slide out from under a
cursor mid-click, and the results underneath stay exactly where they were.

**One at a time, and they clean up after themselves.** An egg is a class on
`<html>` with a timer; starting a second removes the first's class rather
than stacking.

**Reduced motion keeps the words and drops the movement.** The toast is the
part that says anything, so it stays; the fireflies, the iris and every
animation go.

See `src/lib/eggs.ts` for the trigger table and `src/eggs.css` for the
effects.

## Deliberate deviations from external guidelines

Recorded so a later review does not flag them again as defects.

**Sentence case for headings, labels and buttons.** Vercel's Web Interface
Guidelines call for Title Case (Chicago style). This site uses sentence case
throughout, and keeps it. Two reasons: it matches the dry catalogue register
PRODUCT.md records, and it is what the unslop rule set used on this copy
requires (rule 17). The two guidelines genuinely contradict each other; this
one wins here. `Estimated value`, `Find one`, `The card`, `Notes`, `Sources`
are correct as written.

Every other Vercel rule is either followed or tracked as a real finding.
