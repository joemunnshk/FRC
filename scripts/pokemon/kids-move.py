#!/usr/bin/env python3
"""Make a Bandai Pokémon Kids card the main (first-card) entry for a Pokémon.

Usage: python3 scripts/pokemon/kids-move.py moves.json

moves.json is a list of objects:
  {"name": "Hoothoot", "ja": "ホーホー", "dex": 163, "no": 156,
   "wave": "s2-1" | "s2-2" | "p96" | "p99",
   "photo": "<yahoo id>", "image": "pk-hoothoot-1999.jpg",
   "back": "<yahoo id showing the card back, optional>", "extra": "optional note sentence"}

The Pokémon's current main entry (category pokemon) becomes its
"Pokémon TCG only" entry (category pokemon-tcg). Joe ruled on 6 Dec 2026 that
Pokémon Kids cards count.
"""
import json, re, sys

CARDS = 'apps/web/src/data/cards.json'
DETAILS = 'apps/web/src/data/card-details.json'

WAVES = {
    's2-1': dict(label='Pokémon Kids Series II (1)', year=1999, when='September 1999',
                 back='its card backs list six cards, NO.152 to NO.157 (“カード全6種類”)'),
    's2-2': dict(label='Pokémon Kids Series II (2)', year=1999, when='December 1999',
                 back='its card backs list fourteen cards, NO.152 to NO.165 (“カード全14種類”)'),
    'p96': dict(label='Pokémon Kids Series II (3)', year=2000, when='March 2000',
                back='its card backs read “カード全96種類”, a pool of 96 cards that carried on into New Series II (1) in May 2000'),
    'p96x': dict(label='Pokémon Kids Series II (3) or New Series II (1)', year=2000, when='March–May 2000',
                 back='its card backs read “カード全96種類”, the 96-card pool sold with Series II (3) from March 2000 and New Series II (1) from May 2000'),
    'may96': dict(label='Pokémon Kids New Series II (1)', year=2000, when='May 2000',
                  back='that series’ card backs read “カード全96種類”, and its figures include this Pokémon, so its card was in the pool'),
    'p99': dict(label='Pokémon Kids New Series II (2)', year=2000, when='August 2000',
                back='its card backs read “カード全99種類”'),
}

SRC_COMMON = [
    {"label": "Bulbapedia — Pokémon Kids (series and release months)",
     "url": "https://bulbapedia.bulbagarden.net/wiki/Pok%C3%A9mon_Kids"},
    {"label": "murasaki-labs.org — Pokémon Kids standard series list",
     "url": "http://murasaki-labs.org/index/kids-standerd.htm"},
]


def slug(name):
    return re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')


def main(path):
    moves = json.load(open(path))
    cards = json.load(open(CARDS))
    det = json.load(open(DETAILS))
    for m in moves:
        name = m['name']
        w = WAVES[m['wave']]
        old = [c for c in cards if c.get('character') == name and 'pokemon' in (c.get('categories') or [])]
        assert len(old) == 1, (name, len(old))
        old = old[0]
        new_id = f"{slug(name)}-{w['year']}-pokemon-kids"
        assert not any(c['id'] == new_id for c in cards), new_id
        old_set = old['setInfo']
        set_info = f"Bandai {w['label']}, Pokémon Kids card NO.{m['no']} ‘{m['ja']}’ ({name}) (Japan, {w['when']})"
        note = (f"Bandai sold {w['label']} in {w['when']}; only the month is known, not the day. "
                f"The year printed on a Pokémon Kids card is the copyright year, so the date comes from the series: {w['back']}.")
        if m.get('extra'):
            note += ' ' + m['extra']
        new = {
            "id": new_id, "franchise": "Pokémon", "character": name, "year": w['year'],
            "setInfo": set_info, "rawPriceUsd": "—", "priceBasis": "none",
            "image": m['image'], "noCardReason": "", "mediaRank": None, "revenueBillions": None,
            "categories": ["pokemon"], "note": note, "noteKind": "info",
        }
        idx = cards.index(old)
        cards.insert(idx, new)
        # old entry → TCG-only
        old['categories'] = ['pokemon-tcg']
        old['note'] = ''
        old.pop('noteKind', None)
        od = det.get(old['id'])
        game_when = re.search(r'\(Japan, ([^)]*)\)', old_set)
        game_when = game_when.group(1) if game_when else str(old.get('year'))
        if od:
            d = od['description']
            d = re.sub(rf"^{re.escape(name)}’s first card is", f"{name}’s first Pokémon Card Game card is", d)
            d = d.replace(f"{name}’s first card", f"{name}’s first Pokémon Card Game card", 1) if 'first Pokémon Card Game card' not in d else d
            d = d.rstrip() + f" Its first card of any kind came earlier and is the main entry on this site: {set_info}."
            od['description'] = d
        desc = (f"{name}’s first card is NO.{m['no']}, ‘{m['ja']}’, from {w['label']}, the cards Bandai packed one to a box with its Pokémon Kids "
                f"finger-puppet figures. The series went on sale in Japan in {w['when']}. "
                f"{name}’s first Pokémon Card Game card came later ({game_when}) and shows on this site with the “Pokémon TCG only” box ticked. "
                f"Pokémon Kids cards are a little smaller than game cards and show the Pokémon inside a round “POKEMON KIDS” badge, "
                f"with its type, height and weight below. The photograph is of a copy sold on Yahoo! Auctions Japan.")
        srcs = list(SRC_COMMON)
        if m.get('back'):
            srcs.append({"label": f"Yahoo! Auctions Japan — sold listing {m['back']} (card back showing the series card count)",
                         "url": f"https://auctions.yahoo.co.jp/jp/auction/{m['back']}"})
        srcs.append({"label": f"Yahoo! Auctions Japan — sold listing {m['photo']} (photograph)",
                     "url": f"https://auctions.yahoo.co.jp/jp/auction/{m['photo']}"})
        det[new_id] = {
            "description": desc,
            "funFacts": [
                f"NO.{m['no']} is Bandai’s own Pokémon Kids card number, not the Pokédex number ({m['dex']})",
                "Each Pokémon Kids box held one soft vinyl finger puppet, one card and a sweet",
                f"A Generation II Pokémon from the Johto region, number {m['dex']} in the National Pokédex",
            ],
            "estimatedValue": "No sold data has been gathered for this card yet.",
            "gradedPrices": [], "exampleCert": None, "sources": srcs,
        }
        print('moved', name, '->', new_id, '| old', old['id'])
    json.dump(cards, open(CARDS, 'w'), ensure_ascii=False, indent=2); open(CARDS, 'a').write('\n')
    json.dump(det, open(DETAILS, 'w'), ensure_ascii=False, indent=2); open(DETAILS, 'a').write('\n')


if __name__ == '__main__':
    main(sys.argv[1])
