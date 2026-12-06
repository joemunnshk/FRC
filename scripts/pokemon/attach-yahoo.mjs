// Attach Yahoo! Auctions sold-listing photos chosen by eye from .audit/pokemon/review.html.
// node scripts/pokemon/attach-yahoo.mjs '<json: {index: candidate}>'
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const A = '.audit/pokemon';
const m = JSON.parse(fs.readFileSync(`${A}/${process.env.MATCHES || 'yahoo-matches.json'}`, 'utf8'));
const choice = JSON.parse(process.argv[2]);
const keys = Object.keys(m).filter((k) => m[k].cands.length);
const CJ = 'apps/web/src/data/cards.json', DJ = 'apps/web/src/data/card-details.json';
const cards = JSON.parse(fs.readFileSync(CJ, 'utf8'));
const details = JSON.parse(fs.readFileSync(DJ, 'utf8'));
const used = new Set(cards.flatMap((c) => [c.image, ...(c.extraImages || []).map((e) => e.file)]));
const list = [];
for (const [i, ci] of Object.entries(choice)) {
  const id = keys[+i]; const c = cards.find((x) => x.id === id); const cand = m[id].cands[ci];
  if (!c || c.image || !cand) { console.log('skip', i, id); continue; }
  const slug = c.character.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  let file = `pk-${slug}-${c.year}.jpg`; if (used.has(file)) file = `pk-${c.id}.jpg`;
  execFileSync('cp', [`${A}/ya-img/${id}--${process.env.PFX || ""}${ci}.jpg`, `.image-originals/${file}`]);
  c.image = file; c.noCardReason = ''; used.add(file);
  const d = details[id];
  d.description = d.description.replace(/ The picture is [^.]*\./, '') + ' The photograph is of a copy sold on Yahoo! Auctions Japan.';
  d.sources.push({ label: `Yahoo! Auctions Japan — sold listing ${cand.id} (photograph)`, url: `https://auctions.yahoo.co.jp/jp/auction/${cand.id}` });
  list.push(file);
}
fs.writeFileSync(`${A}/apply-images.txt`, list.join('\n') + '\n');
fs.writeFileSync(CJ, JSON.stringify(cards, null, 2) + '\n');
fs.writeFileSync(DJ, JSON.stringify(details, null, 2) + '\n');
console.log('attached', list.length);
