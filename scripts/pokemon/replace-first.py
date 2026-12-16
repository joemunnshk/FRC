#!/usr/bin/env python3
"""Replace a Pokémon's main (first-card) entry with an earlier card.

Usage: python3 scripts/pokemon/replace-first.py spec.json

Each spec item: {"old": "<current id>", "id": "<new id>", "year": 2013, "released": "2013-11-15",
  "setInfo": "...", "description": "...", "sources": [...], "note": "", "noteKind": "info",
  "image": "<file in .image-originals or ''>", "funFacts": [...optional]}
The old entry is replaced in place (the earlier set card is described in the new text) and a
301 redirect from the old address to the new one is added to apps/web/public/_redirects.
"""
import json, sys
C = 'apps/web/src/data/cards.json'; D = 'apps/web/src/data/card-details.json'; R = 'apps/web/public/_redirects'
spec = json.load(open(sys.argv[1]))
c = json.load(open(C)); d = json.load(open(D))
red = open(R).read()
for s in spec:
    x = next(x for x in c if x['id'] == s['old'])
    old = dict(x); od = d.pop(s['old'])
    x.update({k: s[k] for k in ('id', 'year', 'setInfo', 'released') if k in s})
    x['image'] = s.get('image', '')
    x['noCardReason'] = '' if x['image'] else 'A card exists; this entry has no photograph yet.'
    x['note'] = s.get('note', '')
    if x['note'] and s.get('noteKind', 'info'): x['noteKind'] = s.get('noteKind', 'info')
    else: x.pop('noteKind', None)
    ff = s.get('funFacts') or [f for f in od['funFacts'] if 'National Pokédex' in f or 'Bulbapedia lists' in f]
    d[x['id']] = {**od, 'description': s['description'], 'funFacts': ff, 'sources': s['sources'],
                  'estimatedValue': 'No sold data has been gathered for this card yet.', 'gradedPrices': [], 'exampleCert': None}
    if s['old'] != x['id']:
        for a in (f"/cards/{s['old']}", f"/cards/{s['old']}/"):
            if a + ' ' not in red:
                # Static rules go above the dynamic block at the end of the
                # file, or Cloudflare counts them as dynamic and drops them.
                rule = f"{a}  /cards/{x['id']}/  301\n"
                cut = red.find('\n# Dynamic rules')
                red = red[:cut + 1] + rule + red[cut + 1:] if cut >= 0 else red + rule
    print(s['old'], '->', x['id'])
json.dump(c, open(C, 'w'), ensure_ascii=False, indent=2); open(C, 'a').write('\n')
json.dump(d, open(D, 'w'), ensure_ascii=False, indent=2); open(D, 'a').write('\n')
open(R, 'w').write(red)
