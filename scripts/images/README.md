# Card image pipeline

Every card image on the site is produced by one command from one source of
truth, so the grid stays uniform and any change can be redone from scratch.

- **Source of truth:** `.image-originals/` (gitignored). One file per card,
  named exactly as `cards.json` names it. Never edited in place.
- **Output:** `apps/web/public/cards/`. Always 800×1000, always portrait.

```bash
cd scripts/images && ./build.sh          # compile the four tools
./reprocess.sh <list-of-filenames>       # rebuild those images from originals
./extras.sh <dir> <id> <slug>...         # supporting photographs, not cards
```

## Two pipelines, because there are two kinds of picture

`reprocess.sh` is for the card: crop to it, stand it upright, pad it onto one
5:7 canvas so every tile in the grid is the same shape.

`extras.sh` is for the pictures that come *with* a card and are referenced by
`extraImages` — the back of a presentation folder, a magazine giveaway page,
the thing still sealed in its bag. None of the card steps are right for those:
cropping "to the card" in a photograph with no card in it finds whatever is
brightest, rotating a wide magazine scan lays its text on its side. They are
resized and thumbnailed, and keep the shape they were shot at; the viewer
letterboxes them into the same fixed frame, so stepping through them never
moves the page.

## What the pipeline does, and why

1. **Crop to the card.** Photographs arrive with the card floating in carpet,
   wood or a desk. Two detectors are needed, because one is not enough: a
   background-colour test finds the card against a plain surface, but calls the
   whole frame "content" when the surface is textured. Where that happens a
   saturation test takes over — cards are saturated and bright, carpet is not.
   Either refuses when the result looks wrong, because a bad crop is worse than
   no crop.

2. **Rotate if the card is landscape.** Decided *after* the crop, on the card's
   own shape — not on whether it is in a slab. A portrait card photographed in
   a wide frame must not rotate; a genuinely landscape card should, so it fills
   the vertical frame rather than sitting in a letterboxed strip.

   This rule was wrong twice before it was right. First everything landscape was
   rotated, which turned correctly-shot portrait cards on their side. Then only
   slabs were rotated, which left the Foldees and the 1977 Topps run lying flat.
   The card's own shape is the thing that decides it.

3. **Fit and pad** to 800×1000 in `#16161a`, the site's surface colour, so the
   padding disappears into the page.

## The tools

| | |
|---|---|
| `autocrop` | crop to the card; skips rather than guess |
| `croprect` | crop an explicit rectangle, as fractions — for photographs holding more than one card |
| `inspect` | measure how much of each frame the card fills, and how straight it sits |
| `grid` | contact sheet, 5 across, for reviewing every card at a glance |

`croprect` exists because **`sips --cropOffset` is silently ignored on this
machine** — it crops from the centre instead, which is how a "top-left quadrant"
crop once quietly became a centre crop. CoreGraphics does what it is told.

`grid` exists because no measurement catches every problem. Dora's photograph
scored above average on fill, because four sticker packets filled the frame
nicely. Only looking at it showed the fault.

## Checking the result

```bash
./contact-sheets.sh      # 13 sheets covering every card
```

Fill ratios, for reference: the median card occupies about 85% of its frame and
none is below 55%. Where a card looks small it is almost always a narrow card at
full height, which is correct and cannot be improved without cropping into the
card itself.
