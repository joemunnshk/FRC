#!/usr/bin/env python3
"""Writes src/data/timeline.json for the history page (/history/).

The page is one timeline: the oldest cards that survive (history.json, none
of them anyone's rookie card), then the first cards of the characters
everyone knows, from Don Quixote in 1819 to now (Joe, 22 Dec 2026).

To add a stop, put the card's id in FEATURED. The line under the name is the
card's hook from hooks.json; TEXT holds a line for a card without a hook.
Run it again after adding a card, a hook or a history entry.
"""
import json, os, re, subprocess

WEB = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
data = lambda f: json.load(open(os.path.join(WEB, 'src/data', f)))

FEATURED = """
don-quixote-1819-cartes-a-rire-knave-diamonds sherlock-holmes-1902-ogdens-432
peter-pan-1911-international-card-co dorothy-gale-1925-exhibit-w404 mickey-mouse-1935-gum-inc
popeye-1933-orbit tarzan-1934-schutter-johnson-isis-1 donald-duck-1938-castell snow-white-1937-pepys-1
superman-1940-leader-novelty-1 lex-luthor-1940-gum-inc frankenstein-1947-hollywood-starstamps-u4
woody-1953-carnation godzilla-1950s-menko bugs-bunny-1964-primrose james-bond-1965-philadelphia
avengers-1966-donruss spiderman-1966-donruss mcu-1966-donruss-ironman hulk-1966-donruss batman-1966-topps
wonderwoman-1966-foldees doctor-doom-1975-topps hello-kitty-1976-sanrio star-wars-1977-topps
darth-vader-1977-topps space-invaders-1978-amada wolverine-1979-ping-pong yoda-1980-topps
mario-1981-amada-donkey-kong-menko palpatine-1983-topps thanos-1984-ultra-figus-183
transformers-1985-action-cards bowser-1989-topps dragon-ball-1988-carddass venom-1988-comicimages
barbie-1990-mattel homer-simpson-1990-topps deadpool-1991-impel-x-force-3 harleyquinn-1993-topps
lion-king-1994-skybox toy-story-1995-skybox pikachu-1996-club charizard-1996-club
harry-potter-2000-mystery-at-hogwarts naruto-2002-bandai spongebob-2003-upper-deck daenerys-targaryen-2003-fantasy-flight-56 potc-2004-sparrow
walter-white-2013-cryptozoic-breaking-p1 frozen-2014-topps minecraft-2015-steve
grogu-2019-topps-now-11 tanjiro-kamado-2020-wafer-1-1 lorcana-2023-first-chapter rachel-green-2025-kakawow-phantom-pfr-b-02
""".split()

TEXT = {
    'don-quixote-1819-cartes-a-rire-knave-diamonds': 'He is the Knave of Diamonds in a joke deck printed in Paris.',
    'dorothy-gale-1925-exhibit-w404': 'Her first card is from a silent film, 14 years before Judy Garland.',
    'tarzan-1934-schutter-johnson-isis-1': 'On his first card he is wearing evening dress.',
}


def size(path):
    out = subprocess.run(['sips', '-g', 'pixelWidth', '-g', 'pixelHeight', path], capture_output=True, text=True).stdout
    w, h = (int(n) for n in re.findall(r'pixel\w+: (\d+)', out))
    return w, h


cards = {c['id']: c for c in data('cards.json')}
hooks = data('hooks.json')
sideways = data('sideways.json')
stops = []

for h in data('history.json'):
    year = int(re.search(r'\d{3,4}', h['date']).group())
    stop = {'kind': 'old', 'year': year, 'date': h['date'], 'name': h['title'], 'text': h['text'], 'credit': h['credit']}
    if h['image']:
        w, t = size(os.path.join(WEB, 'public/history', h['image']))
        stop.update(image=f"history/{h['image']}", w=w, h=t)
    stops.append(stop)

for id in FEATURED:
    c = cards[id]
    text = hooks.get(id) or TEXT.get(id)
    assert text, f'{id} needs a line in TEXT'
    assert c.get('image'), f'{id} has no picture'
    stops.append({
        'kind': 'first', 'id': id, 'year': c['year'], 'date': str(c['year']), 'name': c['character'],
        'text': text, 'set': c['setInfo'], 'credit': c.get('credit'),
        'image': f"cards/{c['image']}", 'w': 800, 'h': 1120,
        # Turned upright for the gallery; the timeline shows it as printed.
        'turn': sideways.get(c['image'], 0),
    })

with open(os.path.join(WEB, 'src/data/timeline.json'), 'w') as f:
    json.dump(stops, f, ensure_ascii=False, indent=1)
    f.write('\n')
print(len(stops), 'stops')
