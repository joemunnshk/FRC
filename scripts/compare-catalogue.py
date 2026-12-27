"""Compare authorised CSV checklists to current FRC picks without importing any records."""
import argparse
import calendar
import csv
import datetime
import json
import re
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def key(text):
    return ''.join(c for c in unicodedata.normalize('NFKD', text.casefold()) if c.isalnum() or c in '♀♂')


def bounds(value):
    """Partial dates span their entire period. Never give an unknown month priority."""
    value = str(value or '').strip()
    if ' to ' in value:
        start, end = value.split(' to ', 1)
        return bounds(start)[0], bounds(end)[1]
    if not re.fullmatch(r'\d{4}(-\d\d(-\d\d)?)?', value):
        return None, None
    parts = list(map(int, value.split('-')))
    y = parts[0]
    m = parts[1] if len(parts) > 1 else 12
    return (datetime.date(*(parts + [1] * (3 - len(parts)))),
            datetime.date(y, m, parts[2] if len(parts) == 3 else calendar.monthrange(y, m)[1]))


def compare(candidate, card):
    low, high = bounds(candidate)
    year = card.get('year')
    release = card.get('released') or ''
    # FRC also uses inferred dates for sorting. Only use a day confirmed in the set line.
    if release and re.fullmatch(r'\d{4}-\d\d-\d\d', release):
        d = datetime.date.fromisoformat(release)
        if f'{d.day} {d:%B %Y}' in card['setInfo'] and d.year == year:
            year = release
    first, last = bounds(year)
    if not first or card.get('estimatedYear') or not (low and high):
        return 'uncertain date'
    if high < first:
        return 'candidate earlier'
    if low > last:
        return 'FRC earlier'
    return 'overlap'


def run(source, output):
    cards = json.loads((ROOT / 'apps/web/src/data/cards.json').read_text())
    by_name = defaultdict(list)
    for c in cards:
        if {'rookies', 'pokemon', 'media', 'tcg'}.intersection(c['categories']) and not c.get('virtual'):
            by_name[key(c['character'])].append(c)
    output.mkdir(exist_ok=True, parents=True)
    counts = Counter()
    reviewed = set()
    with source.open(encoding='utf-8-sig', newline='') as f, (output / 'comparisons.csv').open('w', newline='') as out:
        reader = csv.DictReader(f)
        columns = set(reader.fieldnames or [])
        local = {'Species', 'Candidate date', 'Position', 'Set', 'Sources'} <= columns
        if not local and not {'Character', 'Date', 'Set', 'Source'} <= columns:
            raise ValueError('Expected Character,Date,Set,Source and optional Franchise,Position,FRC ID')
        writer = csv.writer(out)
        writer.writerow(['Row', 'Character', 'Franchise', 'Date', 'Set', 'Position', 'Source', 'Result', 'FRC ID', 'FRC year', 'FRC selection'])
        for n, row in enumerate(reader, 2):
            name = row['Species' if local else 'Character'].strip()
            date = row['Candidate date' if local else 'Date']
            source_id = row['Sources' if local else 'Source']
            franchise = 'Pokémon' if local else row.get('Franchise', '')
            if not name or not source_id.strip():
                raise ValueError(f'Missing name or source on row {n}')
            choices = by_name[key(name)]
            if local:
                choices = [c for c in choices if 'pokemon' in c['categories']]
            elif row.get('FRC ID'):
                choices = [c for group in by_name.values() for c in group if c['id'] == row['FRC ID']]
                if len(choices) != 1:
                    raise ValueError(f'Invalid FRC ID on row {n}')
            elif franchise:
                choices = [c for c in choices if key(c['franchise']) == key(franchise)]
            card = choices[0] if len(choices) == 1 else {}
            if card:
                reviewed.add(card['id'])
                result = compare(date, card)
            else:
                result = 'ambiguous' if choices else 'check alias or missing'
            counts[result] += 1
            writer.writerow([n, name, franchise, date, row['Set'], row.get('Position', ''), source_id,
                             result, card.get('id'), card.get('year'), card.get('setInfo')])
    with (output / 'unmatched-frc.csv').open('w', newline='') as out:
        writer = csv.writer(out)
        writer.writerow(['FRC ID', 'Character', 'Franchise', 'Year', 'Set'])
        for group in by_name.values():
            for c in group:
                if c['id'] not in reviewed:
                    writer.writerow([c['id'], c['character'], c['franchise'], c['year'], c['setInfo']])
    print(sum(counts.values()), 'rows,', len(reviewed), 'distinct FRC matches', dict(counts))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    run(args.source, args.output)
