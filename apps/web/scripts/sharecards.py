#!/usr/bin/env python3
"""Draws the 1200x630 share image for every card with a line in hooks.json.

  python3 scripts/sharecards.py          all of them
  python3 scripts/sharecards.py <id>...  just these

Run it after changing a hook, a year, a price or a photo of one of these
cards. Needs the sharecard tool (scripts/images/build.sh), so Mac only; the
images are committed. prerender.mjs uses public/share/<id>.jpg when there is
one and puts a hash of the file on its address, so link previews fetch a
changed image again.
"""
import json, os, subprocess, sys
web = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
load = lambda n: json.load(open(f'{web}/src/data/{n}.json'))
hooks, cards = load('hooks'), {c['id']: c for c in load('cards')}
out = f'{web}/public/share'
os.makedirs(out, exist_ok=True)
LABEL = {'raw': 'ungraded', 'mixed': 'all grades', 'graded': 'graded', 'sealed': 'sealed', 'set': 'full set', 'asking': 'asking price'}

def price(c):
    p = c.get('rawPriceUsd')
    if not p or p == '—' or c['priceBasis'] not in LABEL: return ''
    if c['priceBasis'] not in ('graded', 'sealed'): p = c.get('rawMedian') or p
    return f"{p} {LABEL[c['priceBasis']]}"

rows = []
for i in (sys.argv[1:] or hooks):
    c = cards.get(i)
    if not c or not c.get('image') or i not in hooks:
        print('skipped', i); continue
    rows.append('\t'.join([f'{out}/{i}.jpg', f"{web}/public/cards/{c['image']}", c['character'], str(c['year']), price(c), hooks[i]]))
subprocess.run([f'{web}/../../scripts/images/sharecard'], input='\n'.join(rows), text=True, check=True)
