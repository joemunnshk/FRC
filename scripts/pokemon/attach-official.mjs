// Attach matched pokemon-card.com images (from official-scans.mjs) to entries that have no picture.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const A = '.audit/pokemon';
const m = JSON.parse(fs.readFileSync(`${A}/official-matches.json`, 'utf8'));
const CJ = 'apps/web/src/data/cards.json', DJ = 'apps/web/src/data/card-details.json';
const cards = JSON.parse(fs.readFileSync(CJ, 'utf8'));
const details = JSON.parse(fs.readFileSync(DJ, 'utf8'));
const used = new Set(cards.flatMap((c) => [c.image, ...(c.extraImages || []).map((e) => e.file)]));
const list = [];
for (const c of cards) {
  const h = m[c.id]?.hit;
  if (!h || c.image) continue;
  const slug = c.character.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/♀/g, '-f').replace(/♂/g, '-m').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  let file = `pk-${slug}-${c.year}.jpg`;
  if (used.has(file)) file = `pk-${c.id}.jpg`;
  const out = `.image-originals/${file}`;
  const ext = h.img.split('.').pop();
  const tmp = `${process.env.TMPDIR || '/tmp'}/frc-off.${ext}`;
  try {
    execFileSync('curl', ['-sf', '-m', '60', '-A', 'Mozilla/5.0', '-o', tmp, h.img]);
    execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '92', tmp, '--out', out], { stdio: 'ignore' });
  } catch { console.log('failed', c.id); continue; }
  c.image = file; c.noCardReason = '';
  used.add(file);
  const d = details[c.id];
  d.description = d.description.replace(/ The picture is TCGdex’s scan[^.]*\./, '') + ' The picture is the card’s official image from the Pokémon Card Game’s own card database, not a photograph of a copy.';
  d.sources.push({ label: 'Pokémon Card Game official card database (pokemon-card.com)', url: `https://www.pokemon-card.com/card-search/details.php/card/${h.cardID}/regu/all` });
  list.push(file);
}
fs.writeFileSync(`${A}/apply-images.txt`, list.join('\n') + '\n');
fs.writeFileSync(CJ, JSON.stringify(cards, null, 2) + '\n');
fs.writeFileSync(DJ, JSON.stringify(details, null, 2) + '\n');
console.log('attached', list.length);
