#!/bin/bash
# Contact sheets of every card image, 20 to a sheet.
#
# No measurement catches every problem — Dora's photograph scored above average
# on fill because four sticker packets filled the frame nicely. Looking is the
# only way to find that, and looking at 250 images one at a time is not looking.
set -euo pipefail

# Resolve everything before changing directory: a relative path to the tool
# breaks the moment we cd into the image folder.
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HERE/../.." && pwd)"
CARDS="$REPO/apps/web/public/cards"
GRID="$HERE/grid"
OUT="${1:-${TMPDIR:-/tmp}/frc-contact-sheets}"

[ -x "$GRID" ] || { echo "grid not built — run ./build.sh first" >&2; exit 1; }

rm -rf "$OUT"
mkdir -p "$OUT/work"
cd "$CARDS"
ls -- *.jpg | sort > "$OUT/work/all.txt"
split -l 20 "$OUT/work/all.txt" "$OUT/work/g-"

i=0
for ch in "$OUT"/work/g-*; do
  i=$((i + 1))
  n=$(printf "%02d" "$i")
  # shellcheck disable=SC2046
  "$GRID" "$OUT/grid-$n.jpg" $(cat "$ch") > "$OUT/index-$n.txt" 2>/dev/null
done

echo "grids: $(find "$OUT" -maxdepth 1 -name 'grid-*.jpg' | wc -l | tr -d ' ')  covering $(wc -l < "$OUT/work/all.txt" | tr -d ' ') cards"
echo "       $OUT"
