#!/bin/bash
# Rebuilds card images from their originals, through one consistent pipeline:
#
#   1. crop to the card, so it fills the frame instead of floating in carpet
#   2. rotate if the CARD is landscape, so it fills the vertical frame rather
#      than sitting in a letterboxed strip
#   3. fit and pad to one 800x1120 canvas - 5:7, a card's own proportion
#
# Orientation is decided AFTER the crop, on the card's own shape — not on
# whether it sits in a slab. A portrait card photographed in a wide frame must
# not rotate; a genuinely landscape card should. See README for the two wrong
# versions of this rule that came before.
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
  (cd "$ORIG" && ls -- *.jpg) > "$LIST"
else
  cp "$1" "$LIST"
fi

cropped=0
rotated=0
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
  # A fifth column saying "norotate" keeps a landscape card lying flat. It is
  # for the card whose artwork stands upright inside a wide frame — the 1984
  # Leaf stickers — where turning the card would lay the figure on its side.
  keepflat=$(awk -F'\t' -v n="$f" '$1 == n { print $6; exit }' "$HERE/crops.tsv")
  if [ -n "$rect" ]; then
    # shellcheck disable=SC2086
    "$CR" "$ORIG/$f" "$TMP/$f" $rect >/dev/null 2>&1
    cropped=$((cropped + 1))
  elif "$AC" "$ORIG/$f" "$TMP/$f" 0.04 >/dev/null 2>&1; then
    cropped=$((cropped + 1))
  else
    cp "$ORIG/$f" "$TMP/$f"
  fi

  read -r w h < <(sips -g pixelWidth -g pixelHeight "$TMP/$f" 2>/dev/null \
    | awk '/pixelWidth/{w=$2}/pixelHeight/{h=$2}END{print w, h}')
  if [ -n "${w:-}" ] && [ "$w" -gt "$h" ] && [ "$keepflat" != "norotate" ]; then
    sips -r -90 "$TMP/$f" --out "$TMP/$f" >/dev/null 2>&1
    rotated=$((rotated + 1))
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

echo "processed $total  |  cropped to the card $cropped  |  landscape cards rotated $rotated"
