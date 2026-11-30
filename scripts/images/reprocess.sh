#!/bin/bash
# Rebuilds card images from their originals, through one consistent pipeline:
#
#   1. crop to the card, so it fills the frame instead of floating in carpet
#   2. fit and pad to one 800x1120 canvas - 5:7, a card's own proportion
#
# Nothing is rotated. Step 2 used to turn any card wider than it is tall so
# that it filled the frame, and that is how 51 cards ended up on their side:
# Spock, Chewbacca, Jabba the Hutt, every Lion King card, the whole Dragon
# Ball Carddass set. A genuinely landscape card is centred on the portrait
# canvas instead. See README for the three wrong versions of this rule that
# came before.
#
# Any step that cannot be done safely is skipped rather than forced: a bad crop
# is worse than no crop.
#
#   ./reprocess.sh <file-with-one-image-filename-per-line>
#   ./reprocess.sh --all
set -euo pipefail

# Resolve before any cd: the loop changes directory, so a relative path to the
# tool would break from the second file onward.
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HERE/../.." && pwd)"
ORIG="$REPO/.image-originals"
CARDS="$REPO/apps/web/public/cards"
AC="$HERE/autocrop"
CR="$HERE/croprect"
TMP="${TMPDIR:-/tmp}/frc-image-reprocess"

[ -x "$AC" ] || { echo "autocrop not built — run ./build.sh first" >&2; exit 1; }
[ $# -ge 1 ] || { echo "usage: reprocess.sh <list-file> | --all" >&2; exit 2; }

LIST="$TMP/list.txt"
rm -rf "$TMP"
mkdir -p "$TMP"
if [ "$1" = "--all" ]; then
  # Only the photographs an entry actually uses. .image-originals holds more
  # than the site publishes: the shots an entry used before it was re-pointed
  # or re-graded are kept there as the evidence for what it used to claim.
  # Listing the directory published 64 of those into public/cards, including
  # photographs of cards that are no longer in the collection at all.
  node -e '
    const cards = require("'"$REPO"'/apps/web/src/data/cards.json");
    const files = new Set();
    for (const c of cards) {
      if (c.image) files.add(c.image);
      for (const e of c.extraImages ?? []) files.add(e.file);
    }
    process.stdout.write([...files].join("\n") + "\n");
  ' > "$LIST"
else
  cp "$1" "$LIST"
fi

cropped=0
landscape=0
turned=0
total=0

while read -r f; do
  [ -n "$f" ] || continue
  [ -f "$ORIG/$f" ] || { echo "  no original: $f" >&2; continue; }
  total=$((total + 1))

  # A hand-measured rectangle wins over the detector. crops.tsv exists
  # because autocrop refuses on the photographs that need it most — a card on
  # carpet, a slab on a decorative backdrop — and a refusal leaves the card
  # floating in the corner of a 5:7 tile.
  rect=$(awk -F'\t' -v n="$f" '$1 == n { print $2, $3, $4, $5; exit }' "$HERE/crops.tsv")
  # crops.tsv's fifth column used to carry "norotate" for a card that must not
  # be turned. Nothing is turned now, so the column is inert; it is left in
  # the file rather than stripped out of 33 rows for no gain.
  if [ -n "$rect" ]; then
    # shellcheck disable=SC2086
    "$CR" "$ORIG/$f" "$TMP/$f" $rect >/dev/null 2>&1
    cropped=$((cropped + 1))
  elif "$AC" "$ORIG/$f" "$TMP/$f" 0.04 >/dev/null 2>&1; then
    cropped=$((cropped + 1))
  else
    cp "$ORIG/$f" "$TMP/$f"
  fi

  # Landscape cards are NOT turned upright. This step used to rotate any card
  # wider than it is tall, so that it filled the 5:7 frame instead of sitting
  # in a letterboxed strip, and it turned 51 of them on their side: Spock,
  # Chewbacca, every Lion King card, the whole Dragon Ball Carddass set. A
  # card photographed as it was printed is the one thing this site promises,
  # and a reader tilting their head to read Jabba the Hutt is not that.
  #
  # They are centred on the portrait canvas instead, which is what the padding
  # step below already does for anything that does not fill it.
  # A portrait card photographed lying on its side is turned upright, but only
  # because rotate.tsv names it. See that file for why this is a list and not
  # a rule.
  turn=$(awk -F'\t' -v n="$f" '$1 == n { print $2; exit }' "$HERE/rotate.tsv")
  if [ -n "$turn" ]; then
    sips -r "$turn" "$TMP/$f" --out "$TMP/$f" >/dev/null 2>&1
    turned=$((turned + 1))
  fi

  read -r w h < <(sips -g pixelWidth -g pixelHeight "$TMP/$f" 2>/dev/null \
    | awk '/pixelWidth/{w=$2}/pixelHeight/{h=$2}END{print w, h}')
  if [ -n "${w:-}" ] && [ "$w" -gt "$h" ]; then
    landscape=$((landscape + 1))
  fi

  # 800x1120 is 5:7, the proportion of a trading card. A portrait card fills
  # it edge to edge instead of floating between two bars of padding, which is
  # what let the grid be tightened. The tile's CSS aspect-ratio matches.
  sips -Z 1120 "$TMP/$f" --out "$TMP/$f" >/dev/null 2>&1
  w2=$(sips -g pixelWidth "$TMP/$f" | awk '/pixelWidth/{print $2}')
  [ "${w2:-0}" -gt 800 ] && sips --resampleWidth 800 "$TMP/$f" --out "$TMP/$f" >/dev/null 2>&1
  sips -p 1120 800 --padColor 16161a "$TMP/$f" --out "$TMP/$f" >/dev/null 2>&1

  cp "$TMP/$f" "$CARDS/$f"

  # The gallery draws its tiles at about 300px wide. Serving the 800px file
  # there costs three times the bytes for a picture nobody can tell apart, so
  # a 480px thumbnail is written alongside it and the grid loads that instead.
  # WebP, and only here. The gallery loads hundreds of thumbnails and a card
  # page loads one full-size image, so the format that halves the bytes goes
  # where the bytes are. The full-size files stay JPEG because they are also
  # the og:image for a card page, and X will not render a WebP one.
  mkdir -p "$CARDS/thumbs"
  sips -Z 480 "$CARDS/$f" --out "$TMP/thumb-$f" >/dev/null 2>&1
  cwebp -q 80 -quiet "$TMP/thumb-$f" -o "$CARDS/thumbs/${f%.jpg}.webp" >/dev/null 2>&1 \
    || sips -Z 480 "$CARDS/$f" --out "$CARDS/thumbs/$f" >/dev/null 2>&1
done < "$LIST"

echo "processed $total  |  cropped to the card $cropped  |  turned upright $turned  |  landscape cards centred $landscape"
