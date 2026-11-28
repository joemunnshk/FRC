#!/bin/bash
set -u
CARDS=/Users/joemunns/Documents/FRC/apps/web/public/cards
OUT="${TMPDIR:-/tmp}/frc-contact-sheets"
GRID="$(dirname "$0")/grid"
rm -rf "$OUT"; mkdir -p "$OUT/work"
cd "$CARDS"
ls *.jpg | sort > "$OUT/work/all.txt"
split -l 20 "$OUT/work/all.txt" "$OUT/work/g-"
i=0
for ch in "$OUT"/work/g-*; do
  i=$((i+1)); n=$(printf "%02d" "$i")
  "$GRID" "$OUT/grid-$n.jpg" $(cat "$ch") > "$OUT/index-$n.txt" 2>/dev/null
done
echo "grids: $(find "$OUT" -maxdepth 1 -name 'grid-*.jpg' | wc -l | tr -d ' ')  covering $(wc -l < "$OUT/work/all.txt" | tr -d ' ') cards"
