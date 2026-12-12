#!/usr/bin/env python3
"""Write apps/web/src/data/added.json: the date each card entry first appeared.

Read from git history, so a card keeps its date for good. Entries already in the
file keep their date; a new entry with no commit yet gets today's date. Run it
before committing new entries (it is quick on later runs).
"""
import json, subprocess, datetime, os
os.chdir(os.path.join(os.path.dirname(__file__), '..'))
P = 'apps/web/src/data/cards.json'; OUT = 'apps/web/src/data/added.json'
have = json.load(open(OUT)) if os.path.exists(OUT) else {}
ids = [c['id'] for c in json.load(open(P))]
missing = [i for i in ids if i not in have]
if missing and not have:
    log = subprocess.run(['git', 'log', '--reverse', '--format=%H %ad', '--date=short', '--', P], capture_output=True, text=True).stdout.split('\n')
    seen = {}
    for line in filter(None, log):
        sha, day = line.split()
        try: data = json.loads(subprocess.run(['git', 'show', f'{sha}:{P}'], capture_output=True, text=True).stdout)
        except Exception: continue
        for c in data:
            seen.setdefault(c.get('id'), day)
    for i in missing:
        if i in seen: have[i] = seen[i]
today = datetime.date.today().isoformat()
for i in ids:
    have.setdefault(i, today)
have = {i: have[i] for i in ids}
json.dump(have, open(OUT, 'w'), indent=1); open(OUT, 'a').write('\n')
# The header's New link shows the latest day and how many were added on it.
# A separate tiny file, so every page does not carry the whole date list.
import collections
cats = {c['id']: c.get('categories') or [] for c in json.load(open(P))}
shown = [d for i, d in have.items() if any(k in ('rookies', 'pokemon') for k in cats.get(i, []))]
latest = max(shown) if shown else today
json.dump({'date': latest, 'count': sum(1 for d in shown if d == latest)}, open(os.path.join(os.path.dirname(OUT), 'added-latest.json'), 'w'))
print(len(have), 'entries;', sum(1 for v in have.values() if v == today), 'dated today')
