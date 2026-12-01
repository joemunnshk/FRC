#!/bin/bash
# Replaces entries' slab photos with the grader's own full-size scans.
#
#   ./slab-photos.sh <urls-file>
#
# <urls-file> is slab-urls.js's output: "<grader> <cert> <front> <back>" per
# line. Each cert is matched to every entry whose exampleCert names it (in
# card-details.json). For each, the front becomes the entry's main photo and
# the back is added as its second photo, both through reprocess.sh, saved to
# .image-originals as <id>-<grader>.jpg and <id>-<grader>-back.jpg.
#
# It changes cards.json only by editing those entries' "image" lines, so the
# diff stays reviewable. Afterwards: look at a contact sheet (grid), run
# node scripts/audit.js, delete any photos it lists as orphans from
# apps/web/public/cards (the originals stay), and build.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HERE/../.." && pwd)"
ORIG="$REPO/.image-originals"
LIST="${TMPDIR:-/tmp}/frc-slab-photos.txt"
: > "$LIST"
MAP=$(node -e '
  const c = require(process.argv[1] + "/apps/web/src/data/cards.json")
  const d = require(process.argv[1] + "/apps/web/src/data/card-details.json")
  for (const x of c) { const e = d[x.id]?.exampleCert; if (e?.cert) console.log(e.grader + " " + String(e.cert).replace(/\D/g, "") + " " + x.id) }
' "$REPO")
while read -r grader cert front back; do
  [[ -z "${grader:-}" || "$grader" == \#* || "$front" == none ]] && continue
  g=$(echo "$grader" | tr 'A-Z' 'a-z')
  for id in $(echo "$MAP" | awk -v g="$grader" -v c="$cert" '$1 == g && $2 == c { print $3 }'); do
    curl -sf -m 60 -o "$ORIG/$id-$g.jpg" "$front"
    [ -n "${back:-}" ] && curl -sf -m 60 -o "$ORIG/$id-$g-back.jpg" "$back"
    echo "$id-$g.jpg" >> "$LIST"
    [ -n "${back:-}" ] && echo "$id-$g-back.jpg" >> "$LIST"
    python3 - "$REPO/apps/web/src/data/cards.json" "$id" "$g" "${back:+1}" "$grader" <<'PY'
import sys
p, cid, g, has_back, grader = sys.argv[1:6]
s = open(p).read()
i = s.index('"id": "%s"' % cid); j = s.index('"image": "', i); k = s.index('\n', j)
new = '"image": "%s-%s.jpg",' % (cid, g)
if has_back and ('%s-%s-back.jpg' % (cid, g)) not in s:
    nxt = s.find('"extraImages": [', k)
    end = s.find('\n  }', k)
    back = '{\n        "file": "%s-%s-back.jpg",\n        "caption": "The back, in the same %s holder."\n      }' % (cid, g, grader)
    if nxt != -1 and nxt < end:
        s = s[:nxt] + '"extraImages": [\n      ' + back + ',' + s[nxt + len('"extraImages": ['):]
        i = s.index('"id": "%s"' % cid); j = s.index('"image": "', i); k = s.index('\n', j)
    else:
        new += '\n    "extraImages": [\n      ' + back + '\n    ],'
s = s[:j] + new + s[k:]
open(p, 'w').write(s)
PY
  done
  sleep 0.5
done < "$1"
"$HERE/reprocess.sh" "$LIST"
