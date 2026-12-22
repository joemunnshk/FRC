#!/usr/bin/env python3
"""Writes apps/web/src/data/sideways.json: the pictures whose artwork lies on
its side in the gallery, and which way one press of the tile's rotate button
turns each so it reads the right way up.

Run it after adding a 90 or -90 line to rotate.tsv. A file listed there was
turned to stand upright, so the button turns it back. The lists below are
what the eye caught that rotate.tsv cannot say (every picture was checked on
20 Dec 2026).
"""
import json, os
here = os.path.dirname(os.path.abspath(__file__))
# Sideways inside an upright slab or photo. 1 = clockwise, -1 = anticlockwise.
EXTRA = {
    'ridley-1989-opc-metroid-6': 1, 'alex-kidd-1996-sega-freaks-97': -1,
    "spiderman-1966-donruss-psa.jpg": 1,
    "avengers-1966-donruss-psa.jpg": 1,
    "superman-1940-gum-inc-psa.jpg": 1,
    "superman-1940-leader-novelty-1-cgc.jpg": 1,
    "catwoman-1966-topps-psa.jpg": 1,
    "lisa-simpson-1990-topps-psa.jpg": 1,
    "buzz-lightyear-1995-skybox-psa.jpg": 1,
    "sailormoon.jpg": 1,
    "lex-luthor-1940-gum-inc-psa.jpg": 1,
    "miss-piggy-1978-hai-v2.jpg": 1,
    "fozzie-bear-1978-hai-psa.jpg": 1,
    "dc-kidflash.jpg": 1,
    "dc-atom.jpg": 1,
    "dc-alfred.jpg": 1,
    "dc-metamorpho.jpg": 1,
    "dc-spectre.jpg": 1,
    "south-park-1998-comic-images-1-psa.jpg": 1,
    "bill-rizer-1988-konami-contra.jpg": 1,
    "scorpion-1966-donruss-38.jpg": 1,
    "eleven-2017-loot-crate.jpg": -1,
    "lucas-sinclair-2017-loot-crate.jpg": -1,
    "dustin-henderson-2017-loot-crate.jpg": -1,
    "max-mayfield-2017-loot-crate.jpg": -1,
    "powerpuff-2000-artbox-1.jpg": -1,
    "mother-brain-1989-opc-metroid-9.jpg": 1,
    "mai-shiranui-1992-yuu-fatal-fury-2-8.jpg": 1,
    "dee-jay-1994-bandai-carddass-ssf2-6.jpg": -1,
    "t-hawk-1994-bandai-carddass-ssf2-4.jpg": -1,
    "carbuncle-1994-bandai-carddass-7.jpg": 1
}
# In rotate.tsv, but the artwork is upright as shown.
UPRIGHT = ["sp-kyle.jpg", "alan-grant-1993-topps-jurassic-19.jpg"]
out = dict(EXTRA)
for line in open(f'{here}/rotate.tsv'):
    if line.startswith('#') or '\t' not in line: continue
    name, turn = line.strip().split('\t')[:2]
    if turn in ('90', '-90') and name not in UPRIGHT: out[name] = -1 if turn == '90' else 1
cards = json.load(open(f'{here}/../../apps/web/src/data/cards.json'))
used = {c.get('image') for c in cards}
out = {k: out[k] for k in sorted(out) if k in used}
with open(f'{here}/../../apps/web/src/data/sideways.json', 'w') as f:
    json.dump(out, f, indent=0)
    f.write('\n')
print(len(out), 'sideways pictures')
