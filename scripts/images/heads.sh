#!/bin/bash
# Builds the round headshot beside every character's name.
#
# One per card, keyed by card id rather than by image: two entries sometimes
# share a photograph (Mario and Donkey Kong are on the same 1981 menko), and
# the right face for one is the wrong face for the other.
#
# headshot finds a face, an animal face or the most salient region of the
# card. It is right most of the time and confidently wrong the rest: on a
# card with several figures it picks the largest face, which on Mickey
# Mouse's first card is Walt Disney's. So nothing it produces is trusted
# blind. heads.tsv lists, per card id, either a hand-measured rectangle or
# the word "none":
#
#   mickey-mouse-1935-gum-inc   none
#   spock-1967-leaf             0.12 0.31 0.24 0.17
#   pluto-1935-gum-inc-1        0.10 0.05 0.30 0.21 90
#
# An optional fifth number turns the crop clockwise by that many degrees,
# for a landscape card stored upright whose figures lie on their side.
#
# A rectangle is fractions of the 800x1120 card file, x y w h, the same
# convention as crops.tsv. "none" means no headshot is shown, and the site
# draws nothing rather than the wrong person.
#
#   ./heads.sh            every card
#   ./heads.sh <id>...    just these
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HERE/../.." && pwd)"
CARDS="$REPO/apps/web/public/cards"
OUT="$CARDS/heads"
TOOL="$HERE/headshot"
TSV="$HERE/heads.tsv"
TMP="${TMPDIR:-/tmp}/frc-heads"

[ -x "$TOOL" ] || { echo "headshot not built — run ./build.sh first" >&2; exit 1; }
mkdir -p "$OUT" "$TMP"
touch "$TSV"

# id <tab> image, for every card that has a photograph. Cards whose headshot
# came from the character's Wikipedia lead image or was supplied by hand
# (head-sources.json) are left
# alone: that picture is the recognisable one, and the card crop is the
# fallback, not the other way round.
node -e '
  const fs = require("fs");
  const cards = require("'"$REPO"'/apps/web/src/data/cards.json");
  const srcPath = "'"$HERE"'/head-sources.json";
  const sources = fs.existsSync(srcPath) ? JSON.parse(fs.readFileSync(srcPath, "utf8")) : {};
  const want = process.argv.slice(1);
  for (const c of cards) {
    if (!c.image) continue;
    if (sources[c.id]?.source === "wikipedia" || sources[c.id]?.source === "supplied") continue;
    if (want.length && !want.includes(c.id)) continue;
    console.log(c.id + "\t" + c.image);
  }
' "$@" > "$TMP/list.tsv"

made=0; skipped=0; manual=0; failed=0
while IFS=$'\t' read -r id image; do
  rule=$(awk -F'\t' -v n="$id" '$1 == n { $1=""; print; exit }' "$TSV" | sed 's/^ *//')
  out="$OUT/$id.webp"
  rm -f "$out"

  if [ "$rule" = "none" ]; then
    skipped=$((skipped + 1))
    continue
  fi

  if [ -n "$rule" ]; then
    # Hand-measured: crop the rectangle, then let headshot round it off by
    # treating the crop as the whole frame. Its face detector re-runs on a
    # picture that is now only the face, which is harmless.
    read -r rx ry rw rh rot <<< "$rule"
    "$HERE/croprect" "$CARDS/$image" "$TMP/$id.jpg" "$rx" "$ry" "$rw" "$rh" >/dev/null 2>&1
    [ -n "${rot:-}" ] && sips -r "$rot" "$TMP/$id.jpg" >/dev/null 2>&1
    src="$TMP/$id.jpg"
    manual=$((manual + 1))
  else
    src="$CARDS/$image"
  fi

  mode=""
  [ -n "$rule" ] && mode="whole"
  # shellcheck disable=SC2086
  if "$TOOL" "$src" "$TMP/$id.png" 160 $mode >/dev/null 2>&1; then
    cwebp -q 82 -alpha_q 90 -quiet "$TMP/$id.png" -o "$out" >/dev/null 2>&1
    made=$((made + 1))
  else
    failed=$((failed + 1))
  fi
done < "$TMP/list.tsv"

echo "headshots $made  |  hand-measured $manual  |  ruled out $skipped  |  no subject found $failed"

# Which cards have a headshot, for the site to read at build time. A tile
# cannot discover a missing file without requesting it, and 98 cards
# deliberately have none: requesting those would be 98 404s per page load.
node -e '
  const fs = require("fs");
  const ids = fs.readdirSync(process.argv[1]).filter((f) => f.endsWith(".webp")).map((f) => f.slice(0, -5)).sort();
  fs.writeFileSync(process.argv[2], JSON.stringify(ids, null, 2) + "\n");
  console.log("manifest", ids.length);
' "$OUT" "$REPO/apps/web/src/data/heads.json"
