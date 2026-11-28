#!/bin/bash
# Rebuilds every card image from its original, in one consistent pipeline:
#
#   1. crop to the card, so it fills the frame instead of floating in carpet
#   2. rotate ONLY a landscape slab, so the grader's label reads upright;
#      a raw landscape card keeps its printed orientation
#   3. fit and pad to one 800x1000 canvas
#
# Any step that cannot be done safely is skipped rather than forced - a bad
# crop is worse than no crop.
set -u
ROOT=/Users/joemunns/Documents/FRC
ORIG="$ROOT/.image-originals"
CARDS="$ROOT/apps/web/public/cards"
AC="$(dirname "$0")/autocrop"
TMP="${TMPDIR:-/tmp}/frc-image-reprocess"

rm -rf "$TMP"; mkdir -p "$TMP"
cropped=0; rotated=0; total=0

while read -r f; do
  [ -f "$ORIG/$f" ] || continue
  total=$((total+1))
  if "$AC" "$ORIG/$f" "$TMP/$f" 0.04 >/dev/null 2>&1; then
    cropped=$((cropped+1))
  else
    cp "$ORIG/$f" "$TMP/$f"
  fi
  # Orientation is decided AFTER the crop, on the card's own shape.
  #
  # The earlier rule - rotate slabs, leave raw cards - was wrong. What matters
  # is whether the CARD is landscape, not whether it is in a holder. A portrait
  # card photographed in a wide frame (Angry Birds) must not rotate; a genuinely
  # landscape card (a Foldee, a 1977 Topps Star Wars) should, so it fills the
  # vertical frame instead of sitting in a thin letterboxed strip.
  read -r w h < <(sips -g pixelWidth -g pixelHeight "$TMP/$f" 2>/dev/null \
    | awk '/pixelWidth/{w=$2}/pixelHeight/{h=$2}END{print w, h}')
  if [ -n "${w:-}" ] && [ "$w" -gt "$h" ]; then
    sips -r -90 "$TMP/$f" --out "$TMP/$f" >/dev/null 2>&1
    rotated=$((rotated+1))
  fi
  sips -Z 1000 "$TMP/$f" --out "$TMP/$f" >/dev/null 2>&1
  w2=$(sips -g pixelWidth "$TMP/$f" | awk '/pixelWidth/{print $2}')
  [ "${w2:-0}" -gt 800 ] && sips --resampleWidth 800 "$TMP/$f" --out "$TMP/$f" >/dev/null 2>&1
  sips -p 1000 800 --padColor 16161a "$TMP/$f" --out "$TMP/$f" >/dev/null 2>&1
  cp "$TMP/$f" "$CARDS/$f"
done < "$1"

echo "processed $total  |  cropped to the card $cropped  |  landscape cards rotated $rotated"
