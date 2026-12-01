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

## Slab photos from PSA and CGC

A graded card's best photograph is the grader's own scan of its slab: PSA
and CGC both photograph the slabs they grade, front and back, at 1,400 to
3,500 pixels wide. Every entry whose photo is a slab should use it. The
entry's `exampleCert` in card-details.json names the slab.

1. **Collect the photo URLs** (needs a browser). psacard.com and
   cgccards.com are behind Cloudflare's bot check; a script cannot read the
   cert pages and must not try to get past the check. Open a cert page in
   Chrome and run `slab-urls.js` in that tab with the certs filled in. On
   PSA it reads the whole list from one tab; on CGC, open each cert page and
   run it with an empty list. Keep to about one cert every 5 seconds;
   Cloudflare challenges after ~15 quick requests, and the snippet stops
   when it sees a challenge. `slab-todo.txt` lists the certs not done yet.
   PSA's API (`api.psacard.com/publicapi`, key in `.psa-token`) would do
   this without a browser, but the key currently answers "limited to
   approved customers".
2. **Download and install**: `./slab-photos.sh <urls-file>`. The images
   live on PSA's CloudFront and CGC's S3, which are open. The script saves
   the originals as `<id>-psa.jpg` / `<id>-psa-back.jpg` (or `-cgc`), makes
   the front the main photo, adds the back as the second photo, and runs
   them through `reprocess.sh`. It edits only those entries' lines in
   cards.json.
3. **Check**: a contact sheet with `./grid`, then `node scripts/audit.js`.
   Delete the photos it lists as orphans from `apps/web/public/cards` (the
   originals stay in `.image-originals`). Build.

URL shapes, for reference. PSA: the cert page lists
`d1htnxwo4o0jhw.cloudfront.net/cert/<internal id>/<hash>.jpg`, front first;
the full-size file is the one with no `small/`, `medium/` or `large/` folder.
PSA only photographs slabs graded in roughly the last five years. CGC:
`ccg-imaging-<line>-production.s3.amazonaws.com/<uuid>/<prefix><cert>_OBV.jpg`
(front) and `_REV.jpg` (back); drop the `@500x834` suffix and the `TN_` prefix
for full size. The uuid is not derivable from the cert, so the page is needed.

A slab photo whose entry has no `exampleCert` needs the cert read off the
label first, then recorded in card-details.json.

### Finding a newer slab when the cert on file has no photo

PSA only photographs slabs graded in roughly the last five years (certs
below about 60 million never have photos; above about 70 million nearly
always do). For an old slab, or a raw card, find a recently graded copy:

1. Open the old cert's page (`/cert/<cert>/psa`): it links the card's spec,
   `/spec/psa/<specId>`. Or search `/auctionprices/search?q=...`.
2. In a psacard.com tab signed in to a PSA account, call
   `/api/psa/trpc/researchJourney.getSalesBySpecId?batch=1&input=` with
   `{"0": base64(JSON {"json": {specId, grade: "10", gradingType: "ALL",
   qualifiers: "NON_QUALIFIERS", pageSize: 5, timeRange: 0, cursor: 1,
   direction: "forward"}})}`. Each graded sale carries its `certNumber`.
   Walk grades from 10 down (highest grade preferred), newest certs first,
   and take the first cert whose page has photos.
3. The spec page also holds PSA's reference scan of the raw card
   (`d1htnxwo4o0jhw.cloudfront.net/spec/<specId>/<hash>.jpg`). It goes in
   as the entry's second photo, before the slab's back.
4. Update the entry's `exampleCert` (grade and cert), and any grade named in
   its set line, then run `slab-photos.sh` as above.
