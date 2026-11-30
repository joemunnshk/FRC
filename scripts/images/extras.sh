#!/bin/bash
# Supporting photographs — the ones that are not the card.
#
# A card photograph goes through reprocess.sh, which crops to the card,
# rotates it upright and pads it onto one 800x1120 canvas so every tile in
# the grid is the same shape. None of that is right for the pictures that
# come WITH a card: the back of a presentation folder, a magazine giveaway
# ad, the thing still sealed in its bag. Cropping "to the card" in a photo
# with no card in it finds whatever is brightest; rotating a wide magazine
# scan lays its text on its side; padding to 5:7 is the one step that would
# be harmless and is also unnecessary, because the viewer letterboxes them
# into a fixed frame anyway.
#
# So this does the two things that are actually needed: bring the file down
# to a sane size, and write the thumbnail the gallery loads. Shape is left
# exactly as shot.
#
#   ./extras.sh <source-dir> <id-prefix> <slug>...
#
# Reads <source-dir>/<n>-<anything>.jpg in the order the slugs are given and
# writes apps/web/public/cards/<id-prefix>-<slug>.jpg plus its thumbnail.
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HERE/../.." && pwd)"
CARDS="$REPO/apps/web/public/cards"
ORIG="$REPO/.image-originals"
TMP="${TMPDIR:-/tmp}/frc-extras"

[ $# -ge 3 ] || { echo "usage: extras.sh <source-dir> <id-prefix> <slug>..." >&2; exit 2; }
SRC="$1"; shift
PREFIX="$1"; shift

rm -rf "$TMP"; mkdir -p "$TMP" "$CARDS/thumbs"

n=0
for slug in "$@"; do
  n=$((n + 1))
  in=$(ls "$SRC"/"$n"-*.jpg 2>/dev/null | head -1)
  [ -n "$in" ] || { echo "  no source numbered $n in $SRC" >&2; continue; }
  out="$PREFIX-$slug.jpg"

  # Kept alongside the card's own original so the whole entry can be rebuilt
  # from one directory.
  cp "$in" "$ORIG/$out"

  # Longest side to 1120, matching the height a card file is generated at, so
  # a supporting photo is never the heaviest thing on the page.
  sips -Z 1120 "$in" --out "$TMP/$out" >/dev/null 2>&1
  cp "$TMP/$out" "$CARDS/$out"

  sips -Z 480 "$CARDS/$out" --out "$TMP/thumb-$out" >/dev/null 2>&1
  cwebp -q 80 -quiet "$TMP/thumb-$out" -o "$CARDS/thumbs/${out%.jpg}.webp" >/dev/null 2>&1 \
    || sips -Z 480 "$CARDS/$out" --out "$CARDS/thumbs/$out" >/dev/null 2>&1

  echo "  $out"
done

echo "wrote $# supporting photographs for $PREFIX"
